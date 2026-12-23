import React, { useCallback, useEffect, useRef, useState } from "react";
import { store } from "./store.js";
import { initInspectProtection } from "./protect.js";
import { getActiveComposerContext } from "./news-composer.js";
import { mountAdminWorkspace } from "./adminController.js";
import { lockScroll, unlockScroll } from "./scrollLock.js";
import AuthLoginScreen from "./components/AuthLoginScreen.jsx";
import Sidebar from "./components/Sidebar.jsx";
import Topbar from "./components/Topbar.jsx";
import InlineStatusBar from "./components/InlineStatusBar.jsx";
import ChatbotDrawer from "./components/ChatbotDrawer.jsx";

const ADMIN_THEME_KEY = "dprd_admin_theme_v1";

function readInitialAdminTheme() {
  try {
    const saved = window.localStorage.getItem(ADMIN_THEME_KEY);
    if (saved === "dark" || saved === "light") return saved;
  } catch {}
  return "light";
}

export default function App() {
  const [theme, setTheme] = useState(readInitialAdminTheme);
  const [authState, setAuthState] = useState(() => store.getCloudStatus().authState || "checking");
  const [operatorEmail, setOperatorEmail] = useState(() => store.getCloudStatus().operatorEmail || "");
  const [branding, setBranding] = useState(() => store.getBranding());
  const [activeNav, setActiveNav] = useState("dashboard");
  const [badges, setBadges] = useState({ jadwal: 0, produksi: 0, arsip: 0, dewan: 0, peliput: 0 });
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [chatbotOpen, setChatbotOpen] = useState(false);
  const [searchPlaceholder, setSearchPlaceholder] = useState("Cari jadwal, berita, lokasi, atau anggota dewan...");
  const [notice, setNotice] = useState(null);

  const noticeTimerRef = useRef(null);
  const controllerRef = useRef(null);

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
      window.localStorage.setItem(ADMIN_THEME_KEY, theme);
    } catch {}
  }, [theme]);

  const clearNotice = useCallback(() => {
    clearTimeout(noticeTimerRef.current);
    setNotice(null);
  }, []);

  const showNotice = useCallback((message, { tone = "warning", autoHideMs = 0 } = {}) => {
    clearTimeout(noticeTimerRef.current);
    if (!message) return;
    setNotice({ message, tone, autoHideMs, key: Date.now() });
    if (autoHideMs > 0) {
      noticeTimerRef.current = setTimeout(() => setNotice(null), autoHideMs);
    }
  }, []);

  useEffect(() => {
    initInspectProtection();

    const unsubConn = store.subscribeConnection((status) => {
      const cloud = status?.cloud || store.getCloudStatus();
      setAuthState(cloud.authState || "unauthenticated");
      setOperatorEmail(cloud.operatorEmail || "");
    });
    const unsubBrand = store.subscribeBranding((b) => setBranding({ ...b }));
    const unsubErr = store.onError((msg) => showNotice(msg, { tone: "warning" }));

    const onOnline = () => {
      clearNotice();
      if (store.isFirebaseLive()) store.syncFromFirebase().catch(() => {});
    };
    const onOffline = () => {
      showNotice("Koneksi terputus. Perubahan akan disinkronkan saat jaringan kembali normal.", { tone: "warning" });
    };
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);

    return () => {
      unsubConn?.();
      unsubBrand?.();
      unsubErr?.();
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, [showNotice, clearNotice]);

  useEffect(() => {
    if (authState !== "authenticated") {
      setSidebarOpen(false);
      setChatbotOpen(false);
      lockScroll("auth");
      document.documentElement.classList.remove("editor-focus-locked", "editor-menu-locked");
      document.body.classList.remove("editor-focus-locked", "editor-menu-locked");
      if (authState === "unauthenticated" && window.location.hash) {
        history.replaceState(null, "", window.location.pathname);
      }
      return () => unlockScroll("auth");
    }

    unlockScroll("auth");

    const ctrl = mountAdminWorkspace({
      onActiveNavChange: setActiveNav,
      onBadgesChange: setBadges,
      onNotice: showNotice,
      onClearNotice: clearNotice,
      onSearchPlaceholderChange: setSearchPlaceholder,
      onCloseSidebar: () => setSidebarOpen(false)
    });
    controllerRef.current = ctrl;

    return () => {
      ctrl.destroy();
      controllerRef.current = null;
    };
  }, [authState, showNotice, clearNotice]);

  useEffect(() => {
    if (sidebarOpen) {
      lockScroll("sidebar");
      const onEsc = (e) => { if (e.key === "Escape") setSidebarOpen(false); };
      document.addEventListener("keydown", onEsc);
      return () => {
        document.removeEventListener("keydown", onEsc);
        unlockScroll("sidebar");
      };
    }
    return undefined;
  }, [sidebarOpen]);

  if (authState !== "authenticated") {
    return (
      <AuthLoginScreen
        authState={authState}
        branding={branding}
        theme={theme}
        onToggleTheme={toggleTheme}
        onSignIn={(email, password) => store.signInFirebaseOperator(email, password)}
      />
    );
  }

  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-3.5 py-2 focus:rounded-md focus:bg-zinc-900 focus:text-white focus:text-xs focus:font-medium focus:shadow-elevated"
      >
        Langsung ke konten utama
      </a>

      <div id="app-shell" className="min-h-screen flex bg-canvas">
        <Sidebar
          isOpen={sidebarOpen}
          activeNav={activeNav}
          badges={badges}
          branding={branding}
          onNavigate={(key) => controllerRef.current?.navigateSafe(key)}
          onOpenSettings={() => controllerRef.current?.openSettingsSafe()}
          onClose={() => setSidebarOpen(false)}
        />

        <div
          id="global-search-backdrop"
          className="hidden fixed inset-0 z-[25] bg-zinc-950/20 backdrop-blur-[1px] transition-opacity touch-none"
          aria-hidden="true"
        />

        <div id="main-column" className="flex-1 flex flex-col min-w-0 lg:pl-60 bg-canvas dark:bg-[#0B1120]">
          <Topbar
            branding={branding}
            operatorEmail={operatorEmail}
            searchPlaceholder={searchPlaceholder}
            theme={theme}
            onToggleTheme={toggleTheme}
            onOpenSidebar={() => setSidebarOpen(true)}
            onToggleChatbot={() => setChatbotOpen((v) => !v)}
            onOpenSettings={() => controllerRef.current?.openSettingsSafe()}
            onLogout={() => controllerRef.current?.logoutSafe()}
          />

          <InlineStatusBar notice={notice} onClose={clearNotice} />

          <main id="main-content" tabIndex={-1} className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 outline-none" />
        </div>
      </div>

      <input id="logo-file-input" type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.jpg,.jpeg,.png,.webp,.heic,.heif" class="hidden" aria-hidden="true" />
      <div id="search-suggest-backdrop" className="hidden fixed inset-0 z-[34] bg-zinc-950/15 backdrop-blur-[1px] transition-opacity touch-none" aria-hidden="true" />
      <div id="search-suggestion-portal" className="hidden fixed z-40 bg-white dark:bg-[#111B2E] border border-[#D4DFEE] dark:border-[#243656] rounded-xl shadow-elevated overflow-hidden overscroll-contain" role="listbox" aria-label="Saran pencarian" />

      <ChatbotDrawer
        isOpen={chatbotOpen}
        onClose={() => setChatbotOpen(false)}
        store={store}
        getComposerContext={() => getActiveComposerContext()}
      />
    </>
  );
}
