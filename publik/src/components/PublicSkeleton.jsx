import React from "react";

export default function PublicSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Memuat daftar hadir dan agenda DPRD">
      <div className="panel-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-2 flex-1">
            <div className="skeleton-line h-3.5 w-36 rounded" />
            <div className="skeleton-line h-7 w-72 max-w-full rounded" />
          </div>
          <div className="flex gap-2">
            <div className="skeleton-line h-10 w-56 rounded-lg" />
            <div className="skeleton-line h-10 w-32 rounded-lg" />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2">
          <div className="skeleton-line h-10 rounded-lg sm:col-span-2" />
          <div className="skeleton-line h-10 rounded-lg" />
          <div className="skeleton-line h-10 rounded-lg" />
        </div>
      </div>

      <div className="panel-card p-6 sm:p-8 flex flex-col items-center space-y-5">
        <div className="skeleton-line w-44 sm:w-52 aspect-[3/4] rounded-2xl" />
        <div className="space-y-2 w-full max-w-md flex flex-col items-center">
          <div className="skeleton-line h-6 w-64 rounded" />
          <div className="skeleton-line h-4 w-48 rounded" />
          <div className="skeleton-line h-4 w-40 rounded" />
        </div>
      </div>
    </div>
  );
}
