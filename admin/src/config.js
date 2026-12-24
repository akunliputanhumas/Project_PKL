export const APP_CONFIG = {
  APP: {
    env: "production",
    orgName: "DPRD Kabupaten Brebes",
    subtitle: "Divisi Humas",
    roleLabel: "Divisi Humas",
    publicPortalUrl: String(import.meta.env?.VITE_PUBLIC_PORTAL_URL || "").trim()
  },
  FIREBASE: {
    apiKey: "AIzaSyASkBQ-QIko0gVFhMq2NwgKKP7VV9O1Z1k",
    authDomain: "liputanhumasdandaftarhadir.firebaseapp.com",
    projectId: "liputanhumasdandaftarhadir",
    storageBucket: "liputanhumasdandaftarhadir.firebasestorage.app",
    messagingSenderId: "138743436725",
    appId: "1:138743436725:web:4e9a4e2a1f84aafceef5fc",
    measurementId: "G-RXHY15J2B9",
    databaseId: "(default)"
  },
  SUPABASE: {
    url: "https://cjneihxnqxfjsqhfghkw.supabase.co",
    anonKey: "",
    bucket: "foto-dewan",
    storageProxyUrl: String(import.meta.env?.VITE_STORAGE_PROXY_URL || "/api/storage").trim()
  }
};
