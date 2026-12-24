import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { subscribePublicData } from "./firebase.js";
import { initInspectProtection } from "./protect.js";
import {
  initSmoothScroll,
  scrollToTopSmooth,
  refreshPageMotion,
  bindStaticHeaderMotion
} from "./motion.js";
import {
  compareDewanByJabatan,
  findLinkedMeetingForAgenda,
  getPublicPresenceLabel,
  getTodayISO,
  safeHttpUrl
} from "./utils.js";
import Header from "./components/Header.jsx";
import Footer from "./components/Footer.jsx";
import ErrorBanner from "./components/ErrorBanner.jsx";
import PublicSkeleton from "./components/PublicSkeleton.jsx";
import KehadiranPage from "./pages/KehadiranPage.jsx";
import AgendaPage from "./pages/AgendaPage.jsx";

const DewanDetailPage = lazy(() => import("./pages/DewanDetailPage.jsx"));
const AgendaDetailPage = lazy(() => import("./pages/AgendaDetailPage.jsx"));
const SignagePage = lazy(() => import("./pages/SignagePage.jsx"));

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
  if (raw.startsWith("dewan/")) {
    const id = sanitizeRouteSlug(raw.slice("dewan/".length));
    if (id) return { view: "dewan-detail", dewanDetailId: id, agendaDetailId: "" };
  }
  if (raw.startsWith("agenda/")) {
    const id = sanitizeRouteSlug(raw.slice("agenda/".length));
    if (id) return { view: "agenda-detail", dewanDetailId: "", agendaDetailId: id };
  }
  const lower = raw.toLowerCase();
  if (["kehadiran", "agenda", "signage"].includes(lower)) {
    return { view: lower, dewanDetailId: "", agendaDetailId: "" };
  }
  return { view: "kehadiran", dewanDetailId: "", agendaDetailId: "" };
}

function resetDocumentMeta() {
  document.title = "DPRD Kabupaten Brebes — Daftar Hadir & Agenda Publik";
}

const THEME_STORAGE_KEY = "dprd_publik_theme_v1";
const PUBLIC_CACHE_KEY = "dprd_publik_snapshot_v1";

function readCachedSnapshot() {
  try {
    const raw = window.localStorage.getItem(PUBLIC_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    return {
      jadwal: Array.isArray(parsed.jadwal) ? parsed.jadwal : [],
      dewan: Array.isArray(parsed.dewan) ? parsed.dewan : [],
      kehadiran: Array.isArray(parsed.kehadiran) ? parsed.kehadiran : [],
      brandingLogoUrl: typeof parsed.brandingLogoUrl === "string" ? parsed.brandingLogoUrl : "",
      showAgendaPublik: typeof parsed.showAgendaPublik === "boolean" ? parsed.showAgendaPublik : true,
      referensi: parsed.referensi && typeof parsed.referensi === "object"
        ? {
            kategori: Array.isArray(parsed.referensi.kategori) ? parsed.referensi.kategori : [],
            komisi: Array.isArray(parsed.referensi.komisi) ? parsed.referensi.komisi : [],
            fraksi: Array.isArray(parsed.referensi.fraksi) ? parsed.referensi.fraksi : [],
            dapil: Array.isArray(parsed.referensi.dapil) ? parsed.referensi.dapil : []
          }
        : { kategori: [], komisi: [], fraksi: [], dapil: [] },
      lastUpdated: parsed.lastUpdated ? new Date(parsed.lastUpdated) : null
    };
  } catch {
    return null;
  }
}

function writeCachedSnapshot(snapshot) {
  try {
    window.localStorage.setItem(PUBLIC_CACHE_KEY, JSON.stringify({
      ...snapshot,
      lastUpdated: snapshot.lastUpdated instanceof Date ? snapshot.lastUpdated.toISOString() : null
    }));
  } catch {}
}

function readInitialTheme() {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === "dark" || saved === "light") return saved;
  } catch {}
  return "light";
}

export default function App() {
  const initialCache = useMemo(() => readCachedSnapshot(), []);
  const hasCachedData = Boolean(
    initialCache && (initialCache.kehadiran.length > 0 || initialCache.dewan.length > 0 || initialCache.jadwal.length > 0)
  );
  const [theme, setTheme] = useState(readInitialTheme);
  const [route, setRoute] = useState(() => parseRouteFromLocation());
  const [syncStatus, setSyncStatus] = useState(hasCachedData ? "reconnecting" : "syncing");
  const [syncError, setSyncError] = useState("");
  const [isOffline, setIsOffline] = useState(() => typeof navigator !== "undefined" && navigator.onLine === false);
  const [reconnectTick, setReconnectTick] = useState(0);
  const [loaded, setLoaded] = useState(() => ({
    jadwal: Boolean(initialCache?.jadwal?.length),
    dewan: Boolean(initialCache?.dewan?.length),
    kehadiran: Boolean(initialCache?.kehadiran?.length)
  }));
  const [lastUpdated, setLastUpdated] = useState(() => initialCache?.lastUpdated || null);
  const [brandingLogoUrl, setBrandingLogoUrl] = useState(() => initialCache?.brandingLogoUrl || "");
  const [showAgendaPublik, setShowAgendaPublik] = useState(() =>
    initialCache ? initialCache.showAgendaPublik : true
  );
  const [jadwal, setJadwal] = useState(() => initialCache?.jadwal || []);
  const [dewan, setDewan] = useState(() => initialCache?.dewan || []);
  const [kehadiran, setKehadiran] = useState(() => initialCache?.kehadiran || []);
  const [referensi, setReferensi] = useState(
    () => initialCache?.referensi || { kategori: [], komisi: [], fraksi: [], dapil: [] }
  );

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

  const mainRef = useRef(null);
  const retryAttemptRef = useRef(0);

  useEffect(() => {
    initInspectProtection();
    initSmoothScroll();
    bindStaticHeaderMotion();

    const onOnline = () => {
      setIsOffline(false);
      retryAttemptRef.current = 0;
      setSyncStatus((prev) => (prev === "synced" ? prev : "reconnecting"));
      setReconnectTick((n) => n + 1);
    };
    const onOffline = () => {
      setIsOffline(true);
    };
    const onRouteChange = () => {
      setRoute(parseRouteFromLocation());
      scrollToTopSmooth(true);
    };

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    window.addEventListener("popstate", onRouteChange);
    window.addEventListener("hashchange", onRouteChange);

    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("popstate", onRouteChange);
      window.removeEventListener("hashchange", onRouteChange);
    };
  }, []);

  useEffect(() => {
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
        if (status === "synced") {
          retryAttemptRef.current = 0;
        }
        setSyncStatus(status);
        setSyncError(errMsg || "");
      }
    });

    return () => {
      if (typeof unsubscribe === "function") unsubscribe();
    };
  }, [reconnectTick]);

  // Automatic silent recovery when Firestore listener hits transient network error
  useEffect(() => {
    if (isOffline || syncStatus !== "error") return undefined;
    const attempt = Math.min(retryAttemptRef.current, 4);
    const delayMs = [5000, 10000, 15000, 25000, 30000][attempt];
    const timer = setTimeout(() => {
      retryAttemptRef.current = attempt + 1;
      setSyncStatus("reconnecting");
      setReconnectTick((n) => n + 1);
    }, delayMs);
    return () => clearTimeout(timer);
  }, [isOffline, syncStatus]);

  // Persist latest valid snapshot locally so Signage & Portal Publik never go blank on Wi-Fi hiccups
  useEffect(() => {
    if (!loaded.jadwal && !loaded.dewan && !loaded.kehadiran) return;
    const timer = setTimeout(() => {
      writeCachedSnapshot({
        jadwal,
        dewan,
        kehadiran,
        brandingLogoUrl,
        showAgendaPublik,
        referensi,
        lastUpdated
      });
    }, 350);
    return () => clearTimeout(timer);
  }, [jadwal, dewan, kehadiran, brandingLogoUrl, showAgendaPublik, referensi, lastUpdated, loaded]);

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

  const publicAgendas = useMemo(() => {
    if (!showAgendaPublik) return [];
    const byId = new Map();
    jadwal
      .filter((item) => item && item.tampilPublik !== false)
      .forEach((item) => {
        byId.set(item.id, {
          id: item.id,
          judul: String(item.judul || "Agenda DPRD").trim(),
          kategori: String(item.kategori || "Agenda").trim(),
          tanggal: String(item.tanggal || "").trim(),
          waktu: String(item.waktu || "09:00").trim(),
          lokasi: String(item.lokasi || "Gedung DPRD Kabupaten Brebes").trim(),
          linkedMeeting: findLinkedMeetingForAgenda(item, meetings)
        });
      });

    meetings.forEach((m) => {
      if (byId.has(m.id)) return;
      const duplicate = Array.from(byId.values()).some(
        (ag) => ag.linkedMeeting?.id === m.id
      );
      if (duplicate) return;
      byId.set(m.id, {
        id: m.id,
        judul: String(m.judulRapat || "Rapat DPRD").trim(),
        kategori: String(m.jenisRapat || "Rapat Paripurna").trim(),
        tanggal: String(m.tanggal || "").trim(),
        waktu: String(m.waktu || "09:00").trim(),
        lokasi: String(m.lokasi || "Gedung DPRD Kabupaten Brebes").trim(),
        linkedMeeting: m
      });
    });

    const todayIso = getTodayISO();
    return Array.from(byId.values()).sort((a, b) => {
      const aUp = a.tanggal >= todayIso ? 0 : 1;
      const bUp = b.tanggal >= todayIso ? 0 : 1;
      if (aUp !== bUp) return aUp - bUp;
      if (aUp === 0) {
        if (a.tanggal !== b.tanggal) return a.tanggal.localeCompare(b.tanggal);
        return a.waktu.localeCompare(b.waktu);
      }
      if (a.tanggal !== b.tanggal) return b.tanggal.localeCompare(a.tanggal);
      return b.waktu.localeCompare(a.waktu);
    });
  }, [jadwal, meetings, showAgendaPublik]);

  const upcoming = useMemo(() => {
    const todayIso = getTodayISO();
    return publicAgendas.filter((a) => a.tanggal >= todayIso);
  }, [publicAgendas]);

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
    if (route.view !== "signage" && route.view !== "dewan-detail" && route.view !== "agenda-detail") {
      resetDocumentMeta();
    }
  }, [route]);

  useEffect(() => {
    if (mainRef.current && !isSignage) {
      refreshPageMotion(mainRef.current, { isRouteChange: true, isFilterUpdate: false });
    }
  }, [route.view, route.dewanDetailId, route.agendaDetailId, isSignage]);

  const navigate = useCallback((nextView) => {
    const valid = ["kehadiran", "agenda", "signage"];
    const target = valid.includes(nextView) ? nextView : "kehadiran";
    setRoute({ view: target, dewanDetailId: "", agendaDetailId: "" });
    if (window.location.hash !== `#${target}`) history.pushState(null, "", `#${target}`);
    scrollToTopSmooth(true);
  }, []);

  const openAttendanceForMeeting = useCallback((meetingId) => {
    if (meetingId) {
      setAbsensiState((p) => ({ ...p, selectedMeetingId: meetingId }));
    }
    setRoute({ view: "kehadiran", dewanDetailId: "", agendaDetailId: "" });
    if (window.location.hash !== "#kehadiran") history.pushState(null, "", "#kehadiran");
    scrollToTopSmooth(true);
  }, []);

  const openDewanDetailPage = useCallback((dewanId) => {
    setRoute({ view: "dewan-detail", dewanDetailId: dewanId, agendaDetailId: "" });
    const targetHash = `#dewan/${encodeURIComponent(dewanId)}`;
    if (window.location.hash !== targetHash) history.pushState(null, "", targetHash);
    scrollToTopSmooth(true);
  }, []);

  const openAgendaDetailPage = useCallback((agendaId) => {
    setRoute({ view: "agenda-detail", dewanDetailId: "", agendaDetailId: agendaId });
    const targetHash = `#agenda/${encodeURIComponent(agendaId)}`;
    if (window.location.hash !== targetHash) history.pushState(null, "", targetHash);
    scrollToTopSmooth(true);
  }, []);

  if (isSignage) {
    return (
      <div id="public-app">
        <Suspense
          fallback={
            <div className="min-h-[100dvh] bg-[#0B1120] text-slate-200 flex items-center justify-center text-sm font-medium">
              Memuat Layar Ruang Sidang…
            </div>
          }
        >
          <SignagePage
            upcoming={upcoming}
            meetings={meetings}
            dewan={dewan}
            lastUpdated={lastUpdated}
            isOffline={isOffline}
            syncStatus={syncStatus}
            brandingLogoUrl={brandingLogoUrl}
            showAgendaNav={showAgendaPublik}
            signageState={signageState}
            absensiSelectedMeetingId={absensiState.selectedMeetingId}
            buildMeetingAttendanceRows={buildMeetingAttendanceRows}
            theme={theme}
            onChangeSignage={(patch) => setSignageState((p) => ({ ...p, ...patch }))}
            onExit={() => navigate("kehadiran")}
          />
        </Suspense>
      </div>
    );
  }

  const activeNav =
    route.view === "dewan-detail"
      ? "kehadiran"
      : route.view === "agenda-detail"
        ? "agenda"
        : route.view;

  const isInitialLoading =
    syncStatus === "syncing" &&
    !loaded.jadwal &&
    !loaded.kehadiran &&
    ["kehadiran", "agenda"].includes(route.view);

  return (
    <div className="min-h-[100dvh] flex flex-col">
      <Header
        activeNav={activeNav}
        brandingLogoUrl={brandingLogoUrl}
        showAgendaNav={showAgendaPublik}
        theme={theme}
        onToggleTheme={toggleTheme}
        onNavigate={navigate}
      />

      <main
        ref={mainRef}
        id="public-app"
        className="flex-1 w-full max-w-[1220px] mx-auto px-3 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-16 view-enter"
      >
        {isInitialLoading ? (
          <PublicSkeleton />
        ) : (
          <>
            <ErrorBanner isOffline={isOffline} syncStatus={syncStatus} syncError={syncError} />

            {route.view === "dewan-detail" ? (
              <Suspense fallback={<PublicSkeleton />}>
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
              </Suspense>
            ) : route.view === "agenda-detail" ? (
              <Suspense fallback={<PublicSkeleton />}>
                <AgendaDetailPage
                  agendaId={route.agendaDetailId}
                  agendas={publicAgendas}
                  loadedJadwal={loaded.jadwal || loaded.kehadiran}
                  syncStatus={syncStatus}
                  showAgendaNav={showAgendaPublik}
                  buildMeetingAttendanceRows={buildMeetingAttendanceRows}
                  onOpenAttendance={openAttendanceForMeeting}
                  onOpenAgenda={openAgendaDetailPage}
                  onNavigate={navigate}
                />
              </Suspense>
            ) : route.view === "agenda" ? (
              showAgendaPublik ? (
                <AgendaPage
                  agendas={publicAgendas}
                  agendaState={agendaState}
                  buildMeetingAttendanceRows={buildMeetingAttendanceRows}
                  onChangeAgenda={(patch) => setAgendaState((p) => ({ ...p, ...patch }))}
                  onOpenAgenda={openAgendaDetailPage}
                  onOpenAttendance={openAttendanceForMeeting}
                />
              ) : (
                <div className="panel-card p-10 text-center max-w-lg mx-auto">
                  <h1 className="font-serif text-xl font-bold text-[#0F1E33] dark:text-slate-50">Agenda sedang tidak ditampilkan</h1>
                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    Daftar jadwal agenda publik saat ini dinonaktifkan oleh Sekretariat DPRD Kabupaten Brebes.
                  </p>
                  <button type="button" onClick={() => navigate("kehadiran")} className="btn-primary mt-5 text-xs">
                    Kembali ke Daftar Hadir
                  </button>
                </div>
              )
            ) : (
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
