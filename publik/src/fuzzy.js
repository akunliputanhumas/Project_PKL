const HONORIFIC_RE = /^(?:h|hj|kh|dr|drs|dra|ir|prof|ny|tn|bpk|ibu)\b\s*/i;

const ROMAN_PAIRS = [
  ["komisi i", "komisi 1"],
  ["komisi ii", "komisi 2"],
  ["komisi iii", "komisi 3"],
  ["komisi iv", "komisi 4"],
  ["dapil i", "dapil 1"],
  ["dapil ii", "dapil 2"],
  ["dapil iii", "dapil 3"],
  ["dapil iv", "dapil 4"],
  ["dapil v", "dapil 5"],
  ["dapil vi", "dapil 6"]
];

export function normalizeSearchText(raw) {
  return String(raw ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function expandRomanAliases(norm) {
  if (!norm) return "";
  let extra = "";
  for (const [roman, num] of ROMAN_PAIRS) {
    const rRe = new RegExp(`\\b${roman}\\b`);
    const nRe = new RegExp(`\\b${num}\\b`);
    if (rRe.test(norm)) extra += ` ${num}`;
    if (nRe.test(norm)) extra += ` ${roman}`;
  }
  return extra ? `${norm}${extra}` : norm;
}

function stripLeadingHonorifics(norm) {
  let s = norm;
  for (let i = 0; i < 3; i += 1) {
    const next = s.replace(HONORIFIC_RE, "").trim();
    if (next === s) break;
    s = next;
  }
  return s || norm;
}

function phoneticNormalize(word) {
  return String(word || "")
    .replace(/oe/g, "u")
    .replace(/dj/g, "j")
    .replace(/tj/g, "c")
    .replace(/ch/g, "h")
    .replace(/kh/g, "h")
    .replace(/sy/g, "s")
    .replace(/sh/g, "s")
    .replace(/dh/g, "d")
    .replace(/th/g, "t")
    .replace(/ph/g, "f")
    .replace(/ie/g, "i")
    .replace(/y/g, "i")
    .replace(/q/g, "k")
    .replace(/[fv]/g, "p")
    .replace(/z/g, "s")
    .replace(/([a-z])\1+/g, "$1");
}

function damerauDistance(a, b, maxDist) {
  const al = a.length;
  const bl = b.length;
  if (Math.abs(al - bl) > maxDist) return maxDist + 1;
  if (a === b) return 0;

  const dp = Array.from({ length: al + 1 }, () => new Array(bl + 1).fill(0));
  for (let i = 0; i <= al; i += 1) dp[i][0] = i;
  for (let j = 0; j <= bl; j += 1) dp[0][j] = j;

  for (let i = 1; i <= al; i += 1) {
    let rowMin = maxDist + 1;
    for (let j = 1; j <= bl; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let val = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        val = Math.min(val, dp[i - 2][j - 2] + 1);
      }
      dp[i][j] = val;
      if (val < rowMin) rowMin = val;
    }
    if (rowMin > maxDist) return maxDist + 1;
  }
  return dp[al][bl];
}

function isSubsequence(needle, haystack) {
  if (!needle || !haystack || needle.length > haystack.length) return false;
  let ni = 0;
  for (let hi = 0; hi < haystack.length && ni < needle.length; hi += 1) {
    if (haystack[hi] === needle[ni]) ni += 1;
  }
  return ni === needle.length;
}

function scoreWordList(tok, tokPh, words, phWords, { isPrimary }) {
  let best = 0;
  const maxDist = tok.length >= 6 ? 2 : tok.length >= 3 ? 1 : 0;

  for (let i = 0; i < words.length; i += 1) {
    const w = words[i];
    const pw = phWords[i];
    if (!w) continue;

    if (w.startsWith(tok)) {
      const s = isPrimary ? (i === 0 ? 115 : 100) : 60;
      if (s > best) best = s;
      continue;
    }
    if (tok.length >= 2 && w.includes(tok)) {
      const s = isPrimary ? 82 : 48;
      if (s > best) best = s;
      continue;
    }
    if (tokPh.length >= 2 && pw.startsWith(tokPh)) {
      const s = isPrimary ? (i === 0 ? 95 : 80) : 52;
      if (s > best) best = s;
      continue;
    }
    if (tokPh.length >= 2 && pw.includes(tokPh)) {
      const s = isPrimary ? 70 : 42;
      if (s > best) best = s;
      continue;
    }
    if (maxDist > 0) {
      const prefixSlice = w.length > tok.length ? w.slice(0, tok.length + 1) : w;
      const dRaw = Math.min(damerauDistance(tok, w, maxDist), damerauDistance(tok, prefixSlice, maxDist));
      const phPrefix = pw.length > tokPh.length ? pw.slice(0, tokPh.length + 1) : pw;
      const dPh = tokPh.length >= 3
        ? Math.min(damerauDistance(tokPh, pw, maxDist), damerauDistance(tokPh, phPrefix, maxDist))
        : maxDist + 1;
      const dist = Math.min(dRaw, dPh);
      if (dist <= maxDist) {
        const s = (isPrimary ? 56 : 36) - dist * 10;
        if (s > best) best = s;
        continue;
      }
    }
    if (tok.length >= 2 && isSubsequence(tok, w)) {
      const s = isPrimary ? 34 : 20;
      if (s > best) best = s;
    }
  }
  return best;
}

export function scoreSmartMatch(query, { primary = "", secondary = "" } = {}) {
  const normQ = normalizeSearchText(query);
  if (!normQ) return 1;

  const pNorm = expandRomanAliases(normalizeSearchText(primary));
  const pCore = stripLeadingHonorifics(pNorm);
  const sNorm = expandRomanAliases(normalizeSearchText(secondary));

  const pWords = pCore ? pCore.split(" ") : [];
  const pRawWords = pNorm ? pNorm.split(" ") : [];
  const allPWords = pRawWords.length > pWords.length
    ? [...pWords, ...pRawWords.filter((w) => !pWords.includes(w))]
    : pWords;
  const sWords = sNorm ? sNorm.split(" ") : [];

  if (normQ.length === 1) {
    if (pCore.startsWith(normQ)) return 120;
    if (allPWords.some((w) => w.startsWith(normQ))) return 95;
    if (pCore.includes(normQ)) return 40;
    if (sWords.some((w) => w === normQ)) return 25;
    return 0;
  }

  const tokens = normQ.split(" ").filter(Boolean);
  const pPhWords = allPWords.map(phoneticNormalize);
  const sPhWords = sWords.map(phoneticNormalize);
  const pInitials = allPWords.map((w) => w[0] || "").join("");
  const sInitials = sWords.map((w) => w[0] || "").join("");
  const combinedNorm = `${pNorm} ${sNorm}`.trim();
  const combinedFlat = combinedNorm.replace(/\s+/g, "");

  let totalScore = 0;

  if (pCore.startsWith(normQ)) totalScore += 60;
  else if (pNorm.includes(normQ)) totalScore += 35;
  else if (combinedNorm.includes(normQ)) totalScore += 20;

  for (const tok of tokens) {
    const tokPh = phoneticNormalize(tok);
    let tokenScore = 0;

    if (tok.length === 1) {
      if (allPWords.some((w) => w.startsWith(tok))) tokenScore = 75;
      else if (sWords.some((w) => w.startsWith(tok))) tokenScore = 40;
      else if (pCore.includes(tok)) tokenScore = 25;
    } else {
      const pScore = scoreWordList(tok, tokPh, allPWords, pPhWords, { isPrimary: true });
      const sScore = scoreWordList(tok, tokPh, sWords, sPhWords, { isPrimary: false });
      tokenScore = Math.max(pScore, sScore);

      if (tokenScore === 0 && tok.length >= 2) {
        if (pInitials.startsWith(tok)) tokenScore = 44;
        else if (pInitials.includes(tok)) tokenScore = 34;
        else if (sInitials.includes(tok)) tokenScore = 24;
        else if (combinedFlat.includes(tok)) tokenScore = 28;
      }
    }

    if (tokenScore <= 0) return 0;
    totalScore += tokenScore;
  }

  return totalScore;
}

export function filterAndRankByQuery(list, query, extractor) {
  const q = String(query || "").trim();
  if (!q) return list;

  const ranked = [];
  for (let i = 0; i < list.length; i += 1) {
    const item = list[i];
    const fields = extractor(item);
    const score = scoreSmartMatch(q, fields);
    if (score > 0) {
      ranked.push({ item, score, idx: i });
    }
  }
  ranked.sort((a, b) => (b.score - a.score) || (a.idx - b.idx));
  return ranked.map((r) => r.item);
}

export function getSmartHighlightSegments(text, query) {
  const raw = String(text ?? "");
  const normQ = normalizeSearchText(query);
  if (!normQ || !raw) return raw ? [{ text: raw, match: false }] : [];

  const tokens = Array.from(new Set(normQ.split(" ").filter(Boolean))).sort((a, b) => b.length - a.length);
  const ranges = [];
  const lower = raw.toLowerCase();

  for (const tok of tokens) {
    let start = 0;
    while (start < lower.length) {
      const idx = lower.indexOf(tok, start);
      if (idx === -1) break;
      if (tok.length === 1 && idx > 0 && /[a-z0-9]/i.test(lower[idx - 1])) {
        start = idx + 1;
        continue;
      }
      ranges.push([idx, idx + tok.length]);
      start = idx + tok.length;
    }
  }

  if (ranges.length === 0) return [{ text: raw, match: false }];
  ranges.sort((a, b) => a[0] - b[0] || b[1] - a[1]);

  const merged = [];
  for (const [s, e] of ranges) {
    if (!merged.length || s > merged[merged.length - 1][1]) {
      merged.push([s, e]);
    } else if (e > merged[merged.length - 1][1]) {
      merged[merged.length - 1][1] = e;
    }
  }

  const segments = [];
  let cursor = 0;
  for (const [s, e] of merged) {
    if (s > cursor) segments.push({ text: raw.slice(cursor, s), match: false });
    segments.push({ text: raw.slice(s, e), match: true });
    cursor = e;
  }
  if (cursor < raw.length) segments.push({ text: raw.slice(cursor), match: false });
  return segments;
}

export function highlightSmartMatch(text, query, escapeFn) {
  const segments = getSmartHighlightSegments(text, query);
  return segments
    .map((seg) =>
      seg.match
        ? `<mark class="bg-amber-100 text-[#0B1F3A] rounded px-0.5 font-semibold">${escapeFn(seg.text)}</mark>`
        : escapeFn(seg.text)
    )
    .join("");
}
