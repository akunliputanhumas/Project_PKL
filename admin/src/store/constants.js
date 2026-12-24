export const SCHEMA_VERSION = 5;

export const STORAGE_KEYS = {
  ITEMS: "dprd_prod_items_v1",
  PELIPUT: "dprd_prod_peliput_v1",
  DRESSCODES: "dprd_prod_dresscodes_v1",
  DEWAN: "dprd_prod_dewan_v1",
  DEWAN_META: "dprd_prod_dewan_meta_v1",
  RAPAT: "dprd_prod_rapat_v1",
  ABSENSI: "dprd_prod_absensi_v1",
  BRANDING: "dprd_prod_branding_v1"
};

export const JENIS_RAPAT_PRESETS = [
  "Rapat Paripurna",
  "Pimpinan DPRD",
  "Komisi I",
  "Komisi II",
  "Komisi III",
  "Komisi IV",
  "Badan Musyawarah (Bamus)",
  "Badan Anggaran (Banggar)",
  "Bapemperda",
  "Badan Kehormatan",
  "Rapat Gabungan Komisi",
  "Lainnya"
];

export const STAGES = ["Terjadwal", "Publikasi"];

export const DEWAN_KOMISI = [
  "Pimpinan DPRD",
  "Komisi I (Bidang Hukum & Pemerintahan)",
  "Komisi II (Bidang Ekonomi & Keuangan)",
  "Komisi III (Bidang Pembangunan)",
  "Komisi IV (Bidang Kesejahteraan Rakyat)"
];

export const DEWAN_FRAKSI = [
  "Fraksi PDI Perjuangan",
  "Fraksi PKB",
  "Fraksi Gerindra",
  "Fraksi Golkar",
  "Fraksi PKS",
  "Fraksi PAN-Demokrat",
  "Fraksi PPP dan NasDem"
];

export const DEWAN_DAPIL = [
  "Dapil I (Brebes, Jatibarang, Songgom)",
  "Dapil II (Bumiayu, Paguyangan, Sirampog, Tonjong)",
  "Dapil III (Bantarkawung, Larangan, Salem)",
  "Dapil IV (Banjarharjo, Ketanggungan)",
  "Dapil V (Kersana, Losari, Tanjung)",
  "Dapil VI (Bulakamba, Wanasari)"
];

export const DEWAN_JABATAN = [
  "Ketua DPRD",
  "Wakil Ketua I",
  "Wakil Ketua II",
  "Wakil Ketua III",
  "Ketua Komisi I",
  "Wakil Ketua Komisi I",
  "Sekretaris Komisi I",
  "Ketua Komisi II",
  "Wakil Ketua Komisi II",
  "Sekretaris Komisi II",
  "Ketua Komisi III",
  "Wakil Ketua Komisi III",
  "Sekretaris Komisi III",
  "Ketua Komisi IV",
  "Wakil Ketua Komisi IV",
  "Sekretaris Komisi IV",
  "Ketua Fraksi",
  "Wakil Ketua Fraksi",
  "Sekretaris Fraksi",
  "Bendahara Fraksi",
  "Anggota"
];

export const DEWAN_META_TYPES = ["komisi", "fraksi", "dapil", "jabatan"];

export const ABSENSI_STATUS = ["Belum Hadir", "Hadir", "Izin", "Sakit"];

export const DEFAULT_CATEGORY_SUGGESTIONS = [
  "Paripurna",
  "Komisi I",
  "Komisi II",
  "Komisi III",
  "Komisi IV",
  "Bamus",
  "Banggar",
  "Bapemperda",
  "Badan Kehormatan",
  "Kunjungan Kerja",
  "Reses",
  "Audiensi",
  "Umum"
];

export const DEFAULT_DRESSCODE_SUGGESTIONS = [
  "PSL (Jas Lengkap)",
  "PSR (Sipil Resmi)",
  "Batik Lengan Panjang",
  "PDH Humas / Khaki",
  "Kemeja Putih & Gelap",
  "Pakaian Lapangan / Bebas Rapi"
];

export function getDewanJabatanRank(member) {
  const j = String(member?.jabatan || "").trim().toLowerCase();
  const k = String(member?.komisi || "").trim().toLowerCase();
  if (/^ketua\s+dprd\b/.test(j) || (j === "ketua" && k.includes("pimpinan"))) return 1;
  if (/wakil\s+ketua\s+(i|1)(\s+dprd)?\b/.test(j)) return 2;
  if (/wakil\s+ketua\s+(ii|2)(\s+dprd)?\b/.test(j)) return 3;
  if (/wakil\s+ketua\s+(iii|3)(\s+dprd)?\b/.test(j)) return 4;
  if (/wakil\s+ketua(\s+dprd)?$/.test(j) && k.includes("pimpinan")) return 5;
  const komMatch = j.match(/^(ketua|wakil\s+ketua|sekretaris)\s+komisi\s+(iv|iii|ii|i|4|3|2|1)\b/);
  if (komMatch) {
    const roleOff = komMatch[1] === "ketua" ? 0 : komMatch[1].startsWith("wakil") ? 1 : 2;
    const komMap = { i: 0, "1": 0, ii: 3, "2": 3, iii: 6, "3": 6, iv: 9, "4": 9 };
    return 10 + (komMap[komMatch[2]] ?? 12) + roleOff;
  }
  if (/^ketua\s+komisi\b/.test(j)) return 22;
  if (/^wakil\s+ketua\s+komisi\b/.test(j)) return 23;
  if (/^sekretaris\s+komisi\b/.test(j)) return 24;
  if (/^ketua\s+fraksi\b/.test(j)) return 30;
  if (/^wakil\s+ketua\s+fraksi\b/.test(j)) return 31;
  if (/^sekretaris\s+fraksi\b/.test(j)) return 32;
  if (/^bendahara\s+fraksi\b/.test(j)) return 33;
  if (j === "anggota" || j === "anggota dprd") return 40;
  return 50;
}

export function isDewanPimpinan(member) {
  if (!member) return false;
  const k = String(member.komisi || "").trim().toLowerCase();
  const j = String(member.jabatan || "").trim().toLowerCase();
  if (k.includes("pimpinan")) return true;
  if (/^ketua\s+dprd\b/.test(j)) return true;
  if (/^wakil\s+ketua(\s+(i|ii|iii|1|2|3|dprd))?(\s+dprd)?$/.test(j)) return true;
  return false;
}

export function matchesKomisiFilter(memberKomisi, targetKomisi) {
  const mk = String(memberKomisi || "").trim().toLowerCase();
  const tk = String(targetKomisi || "").trim().toLowerCase();
  if (!tk || tk === "semua") return true;
  if (mk === tk) return true;
  return mk.startsWith(`${tk} (`) || mk.startsWith(`${tk} -`) || mk.startsWith(`${tk}:`);
}

export function compareDewanByJabatan(a, b) {
  const ra = getDewanJabatanRank(a);
  const rb = getDewanJabatanRank(b);
  if (ra !== rb) return ra - rb;
  return String(a?.nama || "").localeCompare(String(b?.nama || ""), "id");
}
