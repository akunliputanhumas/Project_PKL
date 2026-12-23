import React from "react";

export default function PublicSkeleton() {
  return (
    <div className="space-y-8" aria-busy="true" aria-label="Memuat informasi DPRD">
      <div className="pb-3 border-b border-slate-200 flex items-center justify-between gap-4">
        <div className="flex gap-4">
          <div className="skeleton-line h-5 w-16 rounded" />
          <div className="skeleton-line h-5 w-20 rounded" />
          <div className="skeleton-line h-5 w-20 rounded" />
        </div>
        <div className="hidden sm:flex gap-2">
          <div className="skeleton-line h-8 w-48 rounded-md" />
          <div className="skeleton-line h-8 w-32 rounded-md" />
        </div>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 pb-8 border-b border-slate-200 items-center">
        <div className="lg:col-span-7 skeleton-line aspect-[16/10] w-full rounded-lg" />
        <div className="lg:col-span-5 space-y-3">
          <div className="skeleton-line h-3.5 w-32 rounded" />
          <div className="skeleton-line h-8 w-full rounded" />
          <div className="skeleton-line h-8 w-4/5 rounded" />
          <div className="skeleton-line h-4 w-full rounded" />
          <div className="skeleton-line h-4 w-3/4 rounded" />
        </div>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-8 space-y-6">
          {[0, 1].map((i) => (
            <div key={i} className="flex flex-col sm:flex-row gap-5">
              <div className="skeleton-line w-full sm:w-60 aspect-[16/10] rounded-md shrink-0" />
              <div className="flex-1 space-y-2.5">
                <div className="skeleton-line h-3.5 w-28 rounded" />
                <div className="skeleton-line h-6 w-11/12 rounded" />
                <div className="skeleton-line h-4 w-full rounded" />
              </div>
            </div>
          ))}
        </div>
        <div className="lg:col-span-4 lg:pl-8 lg:border-l lg:border-slate-200 space-y-4">
          <div className="skeleton-line h-4 w-32 rounded" />
          <div className="skeleton-line h-12 w-full rounded" />
          <div className="skeleton-line h-12 w-full rounded" />
          <div className="skeleton-line h-12 w-full rounded" />
        </div>
      </div>
    </div>
  );
}
