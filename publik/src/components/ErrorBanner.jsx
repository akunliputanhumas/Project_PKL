import React from "react";

export default function ErrorBanner({ isOffline, syncStatus, syncError }) {
  if (!isOffline && !(syncStatus === "error" && syncError)) return null;
  return (
    <>
      {isOffline && (
        <div className="mb-5 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-[13px] text-amber-950" role="status">
          <div className="font-semibold">Perangkat sedang offline</div>
          <div className="mt-0.5 text-amber-900">
            Menampilkan data terakhir yang dimuat. Data akan tersinkron otomatis saat koneksi kembali normal.
          </div>
        </div>
      )}
      {syncStatus === "error" && syncError && (
        <div className="mb-5 rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-[13px] text-red-900" role="alert">
          <div className="font-semibold">Koneksi data publik terkendala</div>
          <div className="mt-0.5 text-red-800">{syncError}</div>
        </div>
      )}
    </>
  );
}
