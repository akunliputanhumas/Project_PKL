export const APP_CONFIG = {
  APP: {
    env: "production",
    orgName: "DPRD Kab. Brebes",
    subtitle: "Humas & Publikasi",
    roleLabel: "Admin Sekretariat",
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
    anonKey: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNqbmVpaHhucXhmanNxaGZnaGt3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY4MTg2MjksImV4cCI6MjExMjM5NDYyOX0.h33Dvt8xdANtSdtXIbUUIXAdSq8tRnVaI4hx6wV-wIs",
    bucket: "foto-dewan",
    storageProxyUrl: String(import.meta.env?.VITE_STORAGE_PROXY_URL || "").trim()
  }
};
