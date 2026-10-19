import { ShieldCheck } from 'lucide-react';

export const Footer: React.FC = () => {
  return (
    <footer className="w-full bg-[#07080b] border-t-2 border-black/90 py-12 px-4 lg:px-8 text-slate-400 font-sans pb-24 md:pb-12 mt-auto">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        
        {/* Brand & Mission */}
        <div className="flex flex-col gap-2 max-w-md">
          <div className="flex items-center gap-2">
            <span className="text-xl font-black tracking-tight text-white font-display">
              SCOOP<span className="text-[#CCFF00] font-black">+</span>
            </span>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            Stream your favorite classic anime and cartoons in Hindi Dub with fast, high-definition playback.
          </p>
        </div>

        {/* Legal & TMDB Attribution */}
        <div className="flex flex-col md:items-end gap-2 text-xs text-slate-400">
          <div className="flex items-center gap-2 text-slate-400">
            <ShieldCheck className="w-4 h-4 text-[#00F5A0]" />
            <span>Hindi Dub Stream Archive</span>
          </div>
          <p className="text-[11px] max-w-sm md:text-right text-slate-400">
            This product uses the TMDB API but is not endorsed or certified by TMDB. All movie & television metadata and imagery are property of their respective copyright owners.
          </p>
          <div className="text-[11px] font-mono text-slate-400 pt-1">
            © {new Date().getFullYear()} SCOOP+. Built with React, TypeScript & Tailwind CSS.
          </div>
        </div>

      </div>
    </footer>
  );
};
