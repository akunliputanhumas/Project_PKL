import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

import {
  isDewanPimpinan,
  matchesKomisiFilter,
  compareDewanByJabatan,
  getDewanJabatanRank
} from "../admin/src/store/constants.js";
import { inferScopeFromJenisRapat } from "../admin/src/views/participant-scope.js";
import { buildAttendancePdfBytes } from "../admin/src/pdf.js";
import {
  scoreSmartMatch,
  filterAndRankByQuery,
  getSmartHighlightSegments
} from "../publik/src/fuzzy.js";
import adminWorker from "../admin/worker.js";
import publikWorker from "../publik/worker.js";
import { onRequestPost as gowaWebhookPost } from "../admin/functions/api/gowa-webhook.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function walkFiles(dir, exts) {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === "dist" || entry.name.startsWith(".")) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full, exts));
    } else if (exts.some((ext) => entry.name.endsWith(ext))) {
      results.push(full);
    }
  }
  return results;
}

test("Dewan hierarchy ranking & Pimpinan/Komisi filters", () => {
  const ketua = { nama: "Mokhamad Taufiq, S.Sn.", jabatan: "Ketua DPRD", komisi: "Pimpinan DPRD" };
  const wakil = { nama: "Heru Irawanto", jabatan: "Wakil Ketua II", komisi: "Pimpinan DPRD" };
  const ketuaKom1 = { nama: "H. Ahmad Zamroni, S.Ag.", jabatan: "Ketua Komisi I", komisi: "Komisi I (Bidang Hukum & Pemerintahan)" };
  const anggota = { nama: "Nur Bintang", jabatan: "Anggota", komisi: "Komisi I (Bidang Hukum & Pemerintahan)" };

  assert.equal(isDewanPimpinan(ketua), true);
  assert.equal(isDewanPimpinan(wakil), true);
  assert.equal(isDewanPimpinan(ketuaKom1), false);
  assert.equal(isDewanPimpinan(anggota), false);

  assert.ok(getDewanJabatanRank(ketua) < getDewanJabatanRank(wakil));
  assert.ok(getDewanJabatanRank(wakil) < getDewanJabatanRank(ketuaKom1));
  assert.ok(getDewanJabatanRank(ketuaKom1) < getDewanJabatanRank(anggota));

  const sorted = [anggota, ketuaKom1, wakil, ketua].sort(compareDewanByJabatan);
  assert.deepEqual(
    sorted.map((m) => m.nama),
    [ketua.nama, wakil.nama, ketuaKom1.nama, anggota.nama]
  );

  assert.equal(matchesKomisiFilter("Komisi I (Bidang Hukum & Pemerintahan)", "Komisi I"), true);
  assert.equal(matchesKomisiFilter("Komisi II (Bidang Ekonomi & Keuangan)", "Komisi I"), false);
  assert.equal(matchesKomisiFilter("Komisi III (Bidang Pembangunan)", "Semua"), true);
});

test("Participant scope inference maps Jenis Rapat to accurate quorum scope", () => {
  const komisiList = [
    "Komisi I (Bidang Hukum & Pemerintahan)",
    "Komisi II (Bidang Ekonomi & Keuangan)",
    "Komisi III (Bidang Pembangunan)",
    "Komisi IV (Bidang Kesejahteraan Rakyat)"
  ];

  assert.deepEqual(inferScopeFromJenisRapat("Rapat Paripurna", komisiList), { mode: "all", value: "" });
  assert.deepEqual(inferScopeFromJenisRapat("Pimpinan DPRD", komisiList), { mode: "pimpinan", value: "" });
  assert.deepEqual(inferScopeFromJenisRapat("Komisi II", komisiList), {
    mode: "komisi",
    value: "Komisi II (Bidang Ekonomi & Keuangan)"
  });
  assert.deepEqual(inferScopeFromJenisRapat("Rapat Komisi IV", komisiList), {
    mode: "komisi",
    value: "Komisi IV (Bidang Kesejahteraan Rakyat)"
  });
});

test("Kop-free Attendance PDF generates valid PDF-1.4 bytes with signature block", () => {
  const bytes = buildAttendancePdfBytes({
    orgName: "DPRD Kabupaten Brebes",
    verifierName: "Divisi Humas",
    meetingType: "Rapat Paripurna",
    meetingTitle: "Rapat Paripurna Pengesahan APBD 2027",
    meetingDateLabel: "Kamis, 24 Desember 2026 (09:00 WIB)",
    meetingLocation: "Ruang Sidang Paripurna",
    exportDateLabel: "Kamis, 24 Desember 2026",
    summary: { total: 2, hadir: 1, izin: 1, sakit: 0, belumHadir: 0, quorumPct: 50 },
    rows: [
      {
        nama: "Mokhamad Taufiq, S.Sn.",
        jabatan: "Ketua DPRD",
        komisi: "Pimpinan DPRD",
        fraksi: "Fraksi PDI Perjuangan",
        status: "Hadir",
        checkedInLabel: "08:55 WIB",
        catatan: ""
      },
      {
        nama: "H. Ahmad Zamroni, S.Ag.",
        jabatan: "Ketua Komisi I",
        komisi: "Komisi I",
        fraksi: "Fraksi PKB",
        status: "Izin",
        checkedInLabel: "-",
        catatan: "Dinas Luar"
      }
    ]
  });

  assert.ok(bytes instanceof Uint8Array);
  assert.ok(bytes.length > 1500);
  const text = new TextDecoder("latin1").decode(bytes);
  assert.ok(text.startsWith("%PDF-1.4"), "Must begin with %PDF-1.4 header");
  assert.ok(text.includes("xref"), "Must contain xref table");
  assert.ok(text.trimEnd().endsWith("%%EOF"), "Must end with %%EOF");
  assert.ok(text.includes("Sekretaris DPRD Kabupaten Brebes"), "Must include signature block");
  assert.ok(!text.includes("Jl. Gajah Mada No. 102"), "Kop surat must remain omitted");
});

test("Publik fuzzy search handles honorifics, typos, Roman numerals, and safe JSX segments", () => {
  const members = [
    { nama: "H. Ahmad Zamroni, S.Ag.", komisi: "Komisi I", fraksi: "Fraksi PKB" },
    { nama: "Achmad Mafrukhi, S.E.", komisi: "Komisi III", fraksi: "Fraksi Golkar" },
    { nama: "Mokhamad Taufiq, S.Sn.", komisi: "Pimpinan DPRD", fraksi: "Fraksi PDI Perjuangan" }
  ];

  assert.ok(scoreSmartMatch("ahmad", { primary: members[0].nama }) > 0);
  assert.ok(scoreSmartMatch("akhmad", { primary: members[1].nama }) > 0);
  assert.ok(scoreSmartMatch("komisi 1", { primary: members[0].nama, secondary: members[0].komisi }) > 0);

  const ranked = filterAndRankByQuery(members, "taufik", (m) => ({ primary: m.nama, secondary: m.komisi }));
  assert.equal(ranked.length, 1);
  assert.equal(ranked[0].nama, "Mokhamad Taufiq, S.Sn.");

  const segs = getSmartHighlightSegments("Achmad <script> Mafrukhi", "achmad");
  assert.deepEqual(segs, [
    { text: "Achmad", match: true },
    { text: " <script> Mafrukhi", match: false }
  ]);
});

test("Admin Worker enforces API security headers, auth/method guards, and Supabase keep-alive Cron", async () => {
  const mockAssets = {
    fetch: async () => new Response("<html><body>OK</body></html>", {
      status: 200,
      headers: { "Content-Type": "text/html; charset=utf-8" }
    })
  };

  const chatUnauth = await adminWorker.fetch(
    new Request("https://admin.example.com/api/chat", { method: "POST", body: "{}" }),
    { ASSETS: mockAssets }
  );
  assert.equal(chatUnauth.status, 401);
  assert.equal(chatUnauth.headers.get("X-Frame-Options"), "DENY");
  assert.equal(chatUnauth.headers.get("X-Content-Type-Options"), "nosniff");
  assert.ok(chatUnauth.headers.get("Strict-Transport-Security")?.includes("max-age=31536000"));

  const storageUnauth = await adminWorker.fetch(
    new Request("https://admin.example.com/api/storage", { method: "GET" }),
    { ASSETS: mockAssets }
  );
  assert.equal(storageUnauth.status, 401);
  assert.equal(storageUnauth.headers.get("X-Frame-Options"), "DENY");

  const methodBlocked = await adminWorker.fetch(
    new Request("https://admin.example.com/api/chat", { method: "DELETE" }),
    { ASSETS: mockAssets }
  );
  assert.equal(methodBlocked.status, 405);

  const publikAsset = await publikWorker.fetch(new Request("https://publik.example.com/"), { ASSETS: mockAssets });
  assert.equal(publikAsset.status, 200);

  // Verify scheduled() pings both Supabase REST & Storage endpoints with auth header
  const originalFetch = globalThis.fetch;
  const pinged = [];
  globalThis.fetch = async (url, init) => {
    pinged.push({ url: String(url), method: init?.method || "GET", headers: init?.headers || {} });
    return new Response("[]", { status: 200 });
  };
  try {
    await adminWorker.scheduled(
      { cron: "0 2 */3 * *" },
      { SUPABASE_URL: "https://example.supabase.co", SUPABASE_SECRET_KEY: "sb_secret_test_key_12345" }
    );
    assert.equal(pinged.length, 2);
    assert.ok(pinged.some((p) => p.url === "https://example.supabase.co/rest/v1/" && p.headers.apikey === "sb_secret_test_key_12345" && !p.headers.Authorization));
    assert.ok(pinged.some((p) => p.url === "https://example.supabase.co/storage/v1/bucket/foto-dewan" && p.headers.apikey === "sb_secret_test_key_12345" && !p.headers.Authorization));

    pinged.length = 0;
    await adminWorker.scheduled(
      { cron: "0 2 */3 * *" },
      { SUPABASE_URL: "https://example.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "eyJhbGciOiJIUzI1NiJ9.legacy.jwt" }
    );
    assert.equal(pinged.length, 2);
    assert.ok(pinged.some((p) => p.url === "https://example.supabase.co/storage/v1/bucket/foto-dewan" && p.headers.Authorization === "Bearer eyJhbGciOiJIUzI1NiJ9.legacy.jwt"));
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("GOWA webhook rejects forged HMAC signature and accepts valid HMAC-SHA256", async () => {
  const secret = "super-secret-webhook-key-2026";
  const body = JSON.stringify({ event: "status", payload: {} });

  const badReq = new Request("https://admin.example.com/api/gowa-webhook", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Hub-Signature-256": "sha256=0000000000000000000000000000000000000000000000000000000000000000"
    },
    body
  });
  const badRes = await gowaWebhookPost({ request: badReq, env: { GOWA_WEBHOOK_SECRET: secret } });
  assert.equal(badRes.status, 401);

  const validSig = crypto.createHmac("sha256", secret).update(body).digest("hex");
  const goodReq = new Request("https://admin.example.com/api/gowa-webhook", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Hub-Signature-256": `sha256=${validSig}`
    },
    body
  });
  const goodRes = await gowaWebhookPost({ request: goodReq, env: { GOWA_WEBHOOK_SECRET: secret } });
  assert.equal(goodRes.status, 200);
  const goodJson = await goodRes.json();
  assert.equal(goodJson.ignored, true);
});

test("Security & architecture contracts hold across codebase", () => {
  // 1. Zero dangerouslySetInnerHTML anywhere in admin/src or publik/src
  const srcFiles = [
    ...walkFiles(path.join(ROOT, "admin", "src"), [".js", ".jsx"]),
    ...walkFiles(path.join(ROOT, "publik", "src"), [".js", ".jsx"])
  ];
  for (const file of srcFiles) {
    const content = fs.readFileSync(file, "utf8");
    assert.ok(
      !content.includes("dangerouslySetInnerHTML"),
      `Forbidden dangerouslySetInnerHTML found in ${path.relative(ROOT, file)}`
    );
  }

  // 2. Supabase anonKey must NOT be shipped in client config, and proxy must default to /api/storage
  const adminCfg = fs.readFileSync(path.join(ROOT, "admin", "src", "config.js"), "utf8");
  assert.match(adminCfg, /anonKey:\s*""/);
  assert.match(adminCfg, /storageProxyUrl:[^\n]*"\/api\/storage"/);
  assert.ok(!adminCfg.includes("sb_publishable_"), "Client config must not contain Supabase publishable/anon key");

  // 3. Static asset _headers enforce CSP, X-Frame-Options, nosniff on both apps
  for (const app of ["admin", "publik"]) {
    const hdr = fs.readFileSync(path.join(ROOT, app, "public", "_headers"), "utf8");
    assert.ok(hdr.includes("X-Frame-Options: DENY"), `${app}/public/_headers must deny framing`);
    assert.ok(hdr.includes("X-Content-Type-Options: nosniff"), `${app}/public/_headers must set nosniff`);
    assert.ok(hdr.includes("Content-Security-Policy:"), `${app}/public/_headers must set CSP`);
  }

  // 4. Supabase SQL policies must NOT allow public INSERT/UPDATE/DELETE
  const sql = fs.readFileSync(path.join(ROOT, "supabase", "storage-policies.sql"), "utf8");
  assert.ok(!/CREATE POLICY[^\n;]+FOR\s+(INSERT|UPDATE|DELETE)/i.test(sql), "Public write policies must be removed");
  assert.match(sql, /FOR SELECT/i);

  // 5. Firestore rules must enforce Email/Password provider + quorum invariant
  const rules = fs.readFileSync(path.join(ROOT, "firestore.rules"), "utf8");
  assert.ok(rules.includes("sign_in_provider == 'password'"));
  assert.ok(rules.includes("ringkasan.total == peserta.size()"));
  assert.ok(!rules.includes("!= 'anonymous'"), "Permissive anonymous fallback must be removed");

  // 6. Both wrangler.jsonc must preserve dashboard runtime variables; admin defines anti-sleep cron
  for (const app of ["admin", "publik"]) {
    const raw = fs.readFileSync(path.join(ROOT, app, "wrangler.jsonc"), "utf8");
    assert.ok(raw.includes('"keep_vars": true'), `${app}/wrangler.jsonc must set keep_vars: true`);
  }
  const adminWrangler = fs.readFileSync(path.join(ROOT, "admin", "wrangler.jsonc"), "utf8");
  assert.ok(adminWrangler.includes('"crons"'), "admin/wrangler.jsonc must define anti-sleep crons");

  // 7. Legacy backend/ directory must be removed
  assert.equal(fs.existsSync(path.join(ROOT, "backend")), false);
});
