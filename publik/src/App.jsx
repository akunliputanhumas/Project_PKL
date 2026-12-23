import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { subscribePublicData } from "./firebase.js";
import { initInspectProtection } from "./protect.js";
import {
  initSmoothScroll,
  scrollToTopSmooth,
  refreshPageMotion,
  bindStaticHeaderMotion
} from "./motion.js";
import {
  buildArticleExcerpt,
  compareDewanByJabatan,
  getPublicPresenceLabel,
  getTodayISO,
  safeHttpUrl,
  safeHttpsUrl
} from "./utils.js";
import Header from "./components/Header.jsx";
import Footer from "./components/Footer.jsx";
import ErrorBanner from "./components/ErrorBanner.jsx";
import PublicSkeleton from "./components/PublicSkeleton.jsx";
import BeritaPage from "./pages/BeritaPage.jsx";
import ArticleDetailPage from "./pages/ArticleDetailPage.jsx";
import KehadiranPage from "./pages/KehadiranPage.jsx";
import AgendaPage from "./pages/AgendaPage.jsx";
import DewanDetailPage from "./pages/DewanDetailPage.jsx";
import AgendaDetailPage from "./pages/AgendaDetailPage.jsx";
import SignagePage from "./pages/SignagePage.jsx";

function sanitizeRouteSlug(raw) {
  let decoded = String(raw || "").trim();
  try {
    decoded = decodeURIComponent(decoded).trim();
  } catch {}
  if (!decoded || decoded.length > 160 || /[\u0000-\u001F\u007F<>]/.test(decoded)) return "";
  return decoded;
}

function parseRouteFromLocation() {
  const raw = window.location.hash.replace(/^#/, "").trim();
  if (!raw) {
    const pathMatch = window.location.pathname.match(/\/berita\/([a-z0-9][a-z0-9_-]{0,127})\/?$/i);
    if (pathMatch?.[1]) {
      const slug = sanitizeRouteSlug(pathMatch[1]);
      if (slug) return { view: "artikel", articleId: slug, dewanDetailId: "", agendaDetailId: "" };
    }
  }
  if (raw.startsWith("berita/")) {
    const slug = sanitizeRouteSlug(raw.slice("berita/".length));
    if (slug) return { view: "artikel", articleId: slug, dewanDetailId: "", agendaDetailId: "" };
  }
  if (raw.startsWith("dewan/")) {
    const id = sanitizeRouteSlug(raw.slice("dewan/".length));
    if (id) return { view: "dewan-detail", articleId: "", dewanDetailId: id, agendaDetailId: "" };
  }
  if (raw.startsWith("agenda/")) {
    const id = sanitizeRouteSlug(raw.slice("agenda/".length));
    if (id) return { view: "agenda-detail", articleId: "", dewanDetailId: "", agendaDetailId: id };
  }
  const lower = raw.toLowerCase();
  if (["kehadiran", "agenda", "berita", "signage"].includes(lower)) {
    return { view: lower, articleId: "", dewanDetailId: "", agendaDetailId: "" };
  }
  return { view: "berita", articleId: "", dewanDetailId: "", agendaDetailId: "" };
}

function updateDocumentMeta(article = null) {
  const setMeta = (prop, val) => {
    const el = document.querySelector(`meta[property="${prop}"]`);
    if (el) el.setAttribute("content", val || "");
  };
  if (article) {
    document.title = `${article.judul} — DPRD Kabupaten Brebes`;
    setMeta("og:type", "article");
    setMeta("og:title", article.judul);
    setMeta("og:description", buildArticleExcerpt(article).slice(0, 220));
    setMeta("og:image", safeHttpsUrl(article.thumbnailUrl));
  } else {
    document.title = "DPRD Kabupaten Brebes — Portal Berita & Informasi Publik";
    setMeta("og:type", "website");
    setMeta("og:title", "DPRD Kabupaten Brebes — Portal Berita & Informasi Publik");
    setMeta("og:description", "Berita resmi kegiatan Rapat Paripurna, Komisi I–IV, jadwal agenda, dan daftar hadir anggota DPRD Kabupaten Brebes.");
    setMeta("og:image", "");
  }
}

const THEME_STORAGE_KEY = "dprd_publik_theme_v1";

function readInitialTheme() {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === "dark" || saved === "light") return saved;
  } catch {}
  return "light";
}

export default function App() {
  const [theme, setTheme] = useState(readInitialTheme);
  const [route, setRoute] = useState(() => parseRouteFromLocation());
  const [syncStatus, setSyncStatus] = useState("syncing");
  const [syncError, setSyncError] = useState("");
  const [isOffline, setIsOffline] = useState(() => typeof navigator !== "undefined" && navigator.onLine === false);
  const [loaded, setLoaded] = useState({ jadwal: false, dewan: false, kehadiran: false });
  const [lastUpdated, setLastUpdated] = useState(null);
  const [brandingLogoUrl, setBrandingLogoUrl] = useState("");
  const [showAgendaPublik, setShowAgendaPublik] = useState(true);
  const [jadwal, setJadwal] = useState([]);
  const [dewan, setDewan] = useState([]);
  const [kehadiran, setKehadiran] = useState([]);
  const [referensi, setReferensi] = useState({ kategori: [], komisi: [], fraksi: [], dapil: [] });

  const [beritaFilter, setBeritaFilter] = useState({
    search: "",
    category: "Semua",
    month: "Semua",
    page: 1,
    pageSize: 12
  });

  const [absensiState, setAbsensiState] = useState({
    selectedMeetingId: "",
    search: "",
    komisi: "Semua",
    fraksi: "Semua",
    dapil: "Semua",
    autoPlay: true,
    cylinderKomisi: "Semua"
  });

  const [agendaState, setAgendaState] = useState({ search: "", status: "Semua" });
  const [signageState, setSignageState] = useState({
    selectedMeetingId: "",
    userPicked: false,
    autoPlay: true,
    cylinderKomisi: "Semua"
  });

  const [readProgress, setReadProgress] = useState(0);
  const mainRef = useRef(null);

  useEffect(() => {
    if (route.view !== "artikel") {
      setReadProgress(0);
      return undefined;
    }
    const updateProgress = () => {
      const doc = document.documentElement;
      const max = Math.max(1, doc.scrollHeight - doc.clientHeight);
      setReadProgress(Math.min(100, Math.max(0, Math.round((window.scrollY / max) * 100))));
    };
    updateProgress();
    window.addEventListener("scroll", updateProgress, { passive: true });
    window.addEventListener("resize", updateProgress, { passive: true });
    return () => {
      window.removeEventListener("scroll", updateProgress);
      window.removeEventListener("resize", updateProgress);
    };
  }, [route.view, route.articleId]);

  useEffect(() => {
    initInspectProtection();
    initSmoothScroll();
    bindStaticHeaderMotion();

    const syncOnline = () => setIsOffline(typeof navigator !== "undefined" && navigator.onLine === false);
    const onRouteChange = () => {
      setRoute(parseRouteFromLocation());
      scrollToTopSmooth(true);
    };

    window.addEventListener("online", syncOnline);
    window.addEventListener("offline", syncOnline);
    window.addEventListener("popstate", onRouteChange);
    window.addEventListener("hashchange", onRouteChange);

    const unsubscribe = subscribePublicData({
      onJadwal: (rows) => {
        setJadwal(rows);
        setLoaded((p) => ({ ...p, jadwal: true }));
        setLastUpdated(new Date());
      },
      onDewan: (rows) => {
        setDewan(rows);
        setLoaded((p) => ({ ...p, dewan: true }));
        setLastUpdated(new Date());
      },
      onKehadiran: (rows) => {
        setKehadiran(rows);
        setLoaded((p) => ({ ...p, kehadiran: true }));
        setLastUpdated(new Date());
      },
      onBranding: (branding) => {
        if (branding?.logoUrl && /^https:\/\//i.test(branding.logoUrl)) {
          setBrandingLogoUrl(branding.logoUrl);
        }
        if (branding && typeof branding.tampilAgendaPublik === "boolean") {
          setShowAgendaPublik(branding.tampilAgendaPublik);
        }
      },
      onReferensi: (tipe, list) => {
        if (tipe && Array.isArray(list)) {
          setReferensi((p) => ({ ...p, [tipe]: list }));
        }
      },
      onStatus: (status, errMsg) => {
        setSyncStatus(status);
        setSyncError(errMsg || "");
      }
    });

    return () => {
      window.removeEventListener("online", syncOnline);
      window.removeEventListener("offline", syncOnline);
      window.removeEventListener("popstate", onRouteChange);
      window.removeEventListener("hashchange", onRouteChange);
      if (typeof unsubscribe === "function") unsubscribe();
    };
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  }, []);

  useEffect(() => {
    const isDark = theme === "dark";
    const root = document.documentElement;
    root.classList.add("theme-switching");
    root.classList.toggle("dark", isDark);
    root.style.colorScheme = isDark ? "dark" : "light";
    void root.offsetHeight;
    requestAnimationFrame(() => root.classList.remove("theme-switching"));
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", isDark ? "#0B1120" : "#0F2942");
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {}
  }, [theme]);

  const isSignage = route.view === "signage";
  useEffect(() => {
    document.body.classList.toggle("signage-mode", isSignage);
  }, [isSignage]);

  const allNews = useMemo(
    () =>
      jadwal
        .filter((item) => String(item.status || "").trim() === "Publikasi")
        .sort((a, b) => {
          const da = String(a.publishedAt || a.tanggal || "");
          const db = String(b.publishedAt || b.tanggal || "");
          if (da !== db) return db.localeCompare(da);
          return String(b.waktu || "").localeCompare(String(a.waktu || ""));
        }),
    [jadwal]
  );

  const upcoming = useMemo(() => {
    if (!showAgendaPublik) return [];
    const todayIso = getTodayISO();
    return jadwal
      .filter(
        (item) =>
          String(item.status || "").trim() === "Terjadwal" &&
          item.tampilPublik !== false &&
          String(item.tanggal || "").trim() >= todayIso
      )
      .sort((a, b) => {
        const da = String(a.tanggal || "9999-99-99");
        const db = String(b.tanggal || "9999-99-99");
        if (da !== db) return da.localeCompare(db);
        return String(a.waktu || "").localeCompare(String(b.waktu || ""));
      });
  }, [jadwal, showAgendaPublik]);

  const meetings = useMemo(
    () =>
      [...kehadiran].sort((a, b) => {
        const da = String(a.tanggal || "");
        const db = String(b.tanggal || "");
        if (da !== db) return db.localeCompare(da);
        const wa = String(a.waktu || "");
        const wb = String(b.waktu || "");
        if (wa !== wb) return wb.localeCompare(wa);
        return String(b.updatedAt || "").localeCompare(String(a.updatedAt || ""));
      }),
    [kehadiran]
  );

  const buildMeetingAttendanceRows = useCallback(
    (meeting) => {
      const pesertaMap = meeting?.peserta && typeof meeting.peserta === "object" ? meeting.peserta : {};
      const dewanById = new Map(dewan.map((m) => [m.id, m]));
      const rows = [];
      Object.keys(pesertaMap).forEach((dewanId) => {
        const rec = pesertaMap[dewanId];
        if (!rec || typeof rec !== "object") return;
        const live = dewanById.get(dewanId);
        rows.push({
          dewanId,
          nama: String(live?.nama || rec.nama || "Anggota Dewan").trim(),
          jabatan: String(live?.jabatan || rec.jabatan || "Anggota DPRD").trim(),
          komisi: String(live?.komisi || rec.komisi || "").trim(),
          fraksi: String(live?.fraksi || rec.fraksi || "").trim(),
          dapil: String(live?.dapil || rec.dapil || "").trim(),
          fotoUrl: safeHttpUrl(live?.fotoUrl || rec.fotoUrl || ""),
          status: getPublicPresenceLabel(rec.status),
          checkedInAt: ""
        });
      });
      return rows.sort(compareDewanByJabatan);
    },
    [dewan]
  );

  useEffect(() => {
    if (route.view === "artikel") {
      const art = jadwal.find((j) => j.id === route.articleId && String(j.status || "") === "Publikasi");
      updateDocumentMeta(art || null);
    } else if (route.view !== "signage" && route.view !== "dewan-detail" && route.view !== "agenda-detail") {
      updateDocumentMeta(null);
    }
  }, [route, jadwal]);

  useEffect(() => {
    if (mainRef.current && !isSignage) {
      refreshPageMotion(mainRef.current, { isRouteChange: true, isFilterUpdate: false });
    }
  }, [route.view, route.articleId, route.dewanDetailId, route.agendaDetailId, isSignage]);

  const navigate = useCallback((nextView) => {
    const valid = ["berita", "kehadiran", "agenda", "signage"];
    const target = valid.includes(nextView) ? nextView : "berita";
    setRoute({ view: target, articleId: "", dewanDetailId: "", agendaDetailId: "" });
    if (window.location.hash !== `#${target}`) history.pushState(null, "", `#${target}`);
    scrollToTopSmooth(true);
  }, []);

  const openArticlePage = useCallback((id) => {
    setRoute({ view: "artikel", articleId: id, dewanDetailId: "", agendaDetailId: "" });
    const targetHash = `#berita/${encodeURIComponent(id)}`;
    if (window.location.hash !== targetHash) history.pushState(null, "", targetHash);
    scrollToTopSmooth(true);
  }, []);

  const openDewanDetailPage = useCallback((dewanId) => {
    setRoute({ view: "dewan-detail", articleId: "", dewanDetailId: dewanId, agendaDetailId: "" });
    const targetHash = `#dewan/${encodeURIComponent(dewanId)}`;
    if (window.location.hash !== targetHash) history.pushState(null, "", targetHash);
    scrollToTopSmooth(true);
  }, []);

  const openAgendaDetailPage = useCallback((agendaId) => {
    setRoute({ view: "agenda-detail", articleId: "", dewanDetailId: "", agendaDetailId: agendaId });
    const targetHash = `#agenda/${encodeURIComponent(agendaId)}`;
    if (window.location.hash !== targetHash) history.pushState(null, "", targetHash);
    scrollToTopSmooth(true);
  }, []);

  if (isSignage) {
    return (
      <div id="public-app">
        <SignagePage
          allNews={allNews}
          upcoming={upcoming}
          meetings={meetings}
          dewan={dewan}
          lastUpdated={lastUpdated}
          brandingLogoUrl={brandingLogoUrl}
          showAgendaNav={showAgendaPublik}
          signageState={signageState}
          absensiSelectedMeetingId={absensiState.selectedMeetingId}
          buildMeetingAttendanceRows={buildMeetingAttendanceRows}
          theme={theme}
          onChangeSignage={(patch) => setSignageState((p) => ({ ...p, ...patch }))}
          onExit={() => navigate("berita")}
        />
      </div>
    );
  }

  const activeNav =
    route.view === "artikel"
      ? "berita"
      : route.view === "dewan-detail"
        ? "kehadiran"
        : route.view === "agenda-detail"
          ? "agenda"
          : route.view;

  const isInitialLoading =
    syncStatus === "syncing" &&
    !loaded.jadwal &&
    !loaded.kehadiran &&
    ["berita", "kehadiran", "agenda"].includes(route.view);

  return (
    <div className="min-h-[100dvh] flex flex-col">
      <Header
        activeNav={activeNav}
        latestNews={allNews[0] || null}
        brandingLogoUrl={brandingLogoUrl}
        showAgendaNav={showAgendaPublik}
        theme={theme}
        readProgress={route.view === "artikel" ? readProgress : null}
        onToggleTheme={toggleTheme}
        onNavigate={navigate}
        onOpenArticle={openArticlePage}
      />

      <main
        ref={mainRef}
        id="public-app"
        className="flex-1 w-full max-w-[1220px] mx-auto px-3 sm:px-6 lg:px-8 pt-5 sm:pt-6 pb-16 view-enter"
      >
        {isInitialLoading ? (
          <PublicSkeleton />
        ) : (
          <>
            <ErrorBanner isOffline={isOffline} syncStatus={syncStatus} syncError={syncError} />

            {route.view === "artikel" ? (
              <ArticleDetailPage
                articleId={route.articleId}
                jadwal={jadwal}
                allNews={allNews}
                upcoming={upcoming}
                dewan={dewan}
                loadedJadwal={loaded.jadwal}
                syncStatus={syncStatus}
                showAgendaNav={showAgendaPublik}
                onOpenArticle={openArticlePage}
                onOpenAgenda={openAgendaDetailPage}
                onOpenDewan={openDewanDetailPage}
                onNavigate={navigate}
              />
            ) : route.view === "dewan-detail" ? (
              <DewanDetailPage
                dewanId={route.dewanDetailId}
                meetings={meetings}
                dewan={dewan}
                selectedMeetingId={absensiState.selectedMeetingId}
                loadedDewan={loaded.dewan}
                syncStatus={syncStatus}
                buildMeetingAttendanceRows={buildMeetingAttendanceRows}
                onNavigate={navigate}
              />
            ) : route.view === "agenda-detail" ? (
              <AgendaDetailPage
                agendaId={route.agendaDetailId}
                jadwal={jadwal}
                allNews={allNews}
                upcoming={upcoming}
                dewan={dewan}
                loadedJadwal={loaded.jadwal}
                syncStatus={syncStatus}
                showAgendaNav={showAgendaPublik}
                onOpenArticle={openArticlePage}
                onOpenAgenda={openAgendaDetailPage}
                onOpenDewan={openDewanDetailPage}
                onNavigate={navigate}
              />
            ) : route.view === "kehadiran" ? (
              <KehadiranPage
                meetings={meetings}
                dewan={dewan}
                referensi={referensi}
                absensiState={absensiState}
                buildMeetingAttendanceRows={buildMeetingAttendanceRows}
                theme={theme}
                onChangeAbsensi={(patch) => setAbsensiState((p) => ({ ...p, ...patch }))}
                onOpenDewan={openDewanDetailPage}
              />
            ) : route.view === "agenda" ? (
              showAgendaPublik ? (
                <AgendaPage
                  upcoming={upcoming}
                  agendaState={agendaState}
                  onChangeAgenda={(patch) => setAgendaState((p) => ({ ...p, ...patch }))}
                  onOpenAgenda={openAgendaDetailPage}
                />
              ) : (
                <div className="panel-card p-10 text-center max-w-lg mx-auto">
                  <h1 className="font-serif text-xl font-bold text-[#0F1E33]">Agenda sedang tidak ditampilkan</h1>
                  <p className="mt-2 text-xs text-slate-500 leading-relaxed">
                    Daftar jadwal agenda publik saat ini dinonaktifkan oleh Sekretariat DPRD Kabupaten Brebes.
                  </p>
                  <button type="button" onClick={() => navigate("berita")} className="btn-primary mt-5 text-xs">
                    Kembali ke Berita
                  </button>
                </div>
              )
            ) : (
              <BeritaPage
                allNews={allNews}
                upcoming={upcoming}
                dewan={dewan}
                remoteCategories={referensi.kategori}
                filterState={beritaFilter}
                showAgendaNav={showAgendaPublik}
                onChangeFilter={(patch) => setBeritaFilter((p) => ({ ...p, ...patch }))}
                onOpenArticle={openArticlePage}
                onOpenAgenda={openAgendaDetailPage}
                onOpenDewan={openDewanDetailPage}
                onNavigate={navigate}
              />
            )}
          </>
        )}
      </main>

      <Footer
        lastUpdated={lastUpdated}
        brandingLogoUrl={brandingLogoUrl}
        showAgendaNav={showAgendaPublik}
        onNavigate={navigate}
      />
    </div>
  );
}
