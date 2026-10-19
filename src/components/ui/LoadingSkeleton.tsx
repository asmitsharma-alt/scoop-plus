import React from 'react';

export const CardSkeleton: React.FC = () => (
  <div className="w-full aspect-[2/3] bg-[#141824] rounded-xl border-2 border-white/10 shadow-[3px_3px_0px_#000] animate-pulse overflow-hidden relative">
    <div className="absolute inset-0 bg-gradient-to-t from-[#0d1017] via-transparent to-transparent opacity-80" />
    <div className="absolute top-2.5 left-2.5 w-10 h-5 bg-white/10 rounded-md" />
    <div className="absolute bottom-3 left-3 right-3 flex flex-col gap-2">
      <div className="h-4 bg-white/20 rounded w-3/4" />
      <div className="h-3 bg-white/10 rounded w-1/2" />
    </div>
  </div>
);

export const RailSkeleton: React.FC = () => (
  <div className="w-full my-8 px-4 lg:px-8 max-w-7xl mx-auto">
    <div className="flex items-center gap-3 mb-4">
      <div className="w-6 h-6 bg-white/20 rounded-md animate-pulse" />
      <div className="h-6 w-48 bg-white/20 rounded-md animate-pulse" />
    </div>
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
      {Array.from({ length: 6 }).map((_, i) => (
        <CardSkeleton key={i} />
      ))}
    </div>
  </div>
);

export const HeroSkeleton: React.FC = () => (
  <div className="w-full aspect-[21/9] min-h-[480px] max-h-[680px] bg-[#121622] rounded-3xl border-2 border-white/15 shadow-[6px_6px_0px_#000] animate-pulse relative overflow-hidden flex flex-col justify-end p-6 md:p-12 mb-10">
    <div className="max-w-2xl flex flex-col gap-4">
      <div className="w-32 h-6 bg-white/20 rounded-md" />
      <div className="w-3/4 h-12 bg-white/20 rounded-lg" />
      <div className="w-full h-16 bg-white/10 rounded-md" />
      <div className="flex gap-3 pt-2">
        <div className="w-32 h-11 bg-white/20 rounded-xl" />
        <div className="w-36 h-11 bg-white/15 rounded-xl" />
      </div>
    </div>
  </div>
);
