import React from 'react';
import { clsx } from 'clsx';

export type BadgeVariant = 'lime' | 'lavender' | 'yellow' | 'coral' | 'mint' | 'dark' | 'outline';

interface BadgeProps {
  children: React.ReactNode;
  variant?: BadgeVariant;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = 'lime',
  className,
  size = 'md'
}) => {
  const variantStyles: Record<BadgeVariant, string> = {
    lime: 'bg-[#CCFF00] text-black border-2 border-black shadow-[2px_2px_0px_#000000]',
    lavender: 'bg-[#C4B5FD] text-black border-2 border-black shadow-[2px_2px_0px_#000000]',
    yellow: 'bg-[#FFD600] text-black border-2 border-black shadow-[2px_2px_0px_#000000]',
    coral: 'bg-[#FF5353] text-black border-2 border-black shadow-[2px_2px_0px_#000000]',
    mint: 'bg-[#00F5A0] text-black border-2 border-black shadow-[2px_2px_0px_#000000]',
    dark: 'bg-[#151922] text-slate-200 border-2 border-black shadow-[2px_2px_0px_#000000]',
    outline: 'bg-transparent text-white border-2 border-white/30 shadow-[2px_2px_0px_#000000]'
  };

  const sizeStyles = {
    sm: 'text-[10px] px-1.5 py-0.5 font-bold',
    md: 'text-xs px-2.5 py-1 font-bold',
    lg: 'text-sm px-3.5 py-1.5 font-extrabold'
  };

  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1.5 uppercase font-mono tracking-wider rounded-md select-none',
        variantStyles[variant],
        sizeStyles[size],
        className
      )}
    >
      {children}
    </span>
  );
};
