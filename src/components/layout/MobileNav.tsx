import React from 'react';
import { Home, Film, Tv, Search, Bookmark } from 'lucide-react';
import { NavRoute } from './Navbar';

interface MobileNavProps {
  currentRoute: NavRoute;
  onRouteChange: (route: NavRoute) => void;
  watchlistCount: number;
}

export const MobileNav: React.FC<MobileNavProps> = ({
  currentRoute,
  onRouteChange,
  watchlistCount
}) => {
  const navItems: { route: NavRoute; label: string; icon: React.ElementType }[] = [
    { route: 'home', label: 'Home', icon: Home },
    { route: 'movies', label: 'Movies', icon: Film },
    { route: 'tv', label: 'TV', icon: Tv },
    { route: 'search', label: 'Search', icon: Search },
    { route: 'watchlist', label: 'My List', icon: Bookmark },
  ];

  return (
    <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-[#0b0d13]/95 backdrop-blur-xl border-t-2 border-black px-2 py-2 flex items-center justify-around shadow-[0_-4px_12px_rgba(0,0,0,0.6)]">
      {navItems.map((item) => {
        const Icon = item.icon;
        const isActive = currentRoute === item.route;

        return (
          <button
            key={item.route}
            onClick={() => onRouteChange(item.route)}
            className={`flex flex-col items-center justify-center py-1 px-3 rounded-xl transition-all cursor-pointer relative min-h-[48px] ${
              isActive
                ? 'bg-[#CCFF00] text-black font-extrabold border-2 border-black shadow-[2px_2px_0px_#000]'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Icon className="w-5 h-5 mb-0.5" />
            <span className="text-[10px] tracking-tight">{item.label}</span>

            {/* Watchlist Count Pill */}
            {item.route === 'watchlist' && watchlistCount > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#FF5353] text-black text-[9px] font-mono font-bold flex items-center justify-center border border-black">
                {watchlistCount}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );
};
