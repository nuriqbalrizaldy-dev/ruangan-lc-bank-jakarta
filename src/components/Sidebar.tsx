import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { NavigationMenu } from '../types';

interface SidebarProps {
  currentMenu: NavigationMenu;
  onSelectMenu: (menu: NavigationMenu) => void;
  bookingCount: number;
}

const EASE = [0.22, 1, 0.36, 1] as const;

export const Sidebar: React.FC<SidebarProps> = ({
  currentMenu,
  onSelectMenu,
  bookingCount
}) => {
  const menuItems: { id: NavigationMenu; label: string; iconSrc: string; badge?: number }[] = [
    {
      id: 'dashboard',
      label: 'Jadwal & Dashboard',
      iconSrc: '/assets/icons/calendar.png',
      badge: bookingCount
    },
    {
      id: 'booking',
      label: 'Formulir Peminjaman Ruangan',
      iconSrc: '/assets/icons/checklist.png'
    },
    {
      id: 'timeline',
      label: 'Timeline Ketersediaan',
      iconSrc: '/assets/icons/chart-up.png'
    }
  ];

  return (
    <aside className="lc-sidebar w-full md:w-64 text-white flex flex-col shrink-0 border-r border-white/5 md:sticky md:top-0 md:h-screen">
      {/* Brand Header */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: EASE }}
        className="p-4 border-b border-white/10"
      >
        <div className="flex items-center gap-3 select-none">
          <motion.div
            whileHover={{ rotate: -6, scale: 1.06 }}
            transition={{ type: 'spring', stiffness: 300, damping: 16 }}
            className="w-10 h-10 rounded-xl bg-white p-1.5 flex items-center justify-center shadow-lg shadow-orange-600/30 shrink-0"
          >
            <img
              src="/assets/icons/graduation-cap.png"
              alt="Learning Center"
              className="w-full h-full object-contain"
            />
          </motion.div>
          <div className="min-w-0">
            <h1 className="text-sm font-bold text-white tracking-tight leading-snug">
              Pengelolaan Ruangan
            </h1>
            <p className="text-[11px] font-semibold text-orange-400 truncate">
              Learning Center
            </p>
          </div>
        </div>
      </motion.div>

      {/* Navigation List */}
      <nav className="p-3 space-y-1.5 flex-1 overflow-y-auto" aria-label="Menu utama">
        <p className="px-3 pt-2 pb-1.5 text-[11px] font-semibold text-zinc-500">Menu utama</p>
        {menuItems.map((item, index) => {
          const isActive = currentMenu === item.id;
          return (
            <motion.button
              key={item.id}
              type="button"
              onClick={() => onSelectMenu(item.id)}
              aria-current={isActive ? 'page' : undefined}
              initial={{ opacity: 0, x: -18 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.55, ease: EASE, delay: 0.15 + index * 0.09 }}
              whileHover={{ x: isActive ? 0 : 4 }}
              whileTap={{ scale: 0.97 }}
              className={`relative w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold text-left cursor-pointer transition-colors duration-200 ${
                isActive ? 'text-white' : 'text-zinc-400 hover:text-white hover:bg-white/5'
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="sidebar-active-pill"
                  className="absolute inset-0 rounded-xl bg-gradient-to-r from-red-600 to-orange-600 shadow-lg shadow-red-600/30"
                  transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                />
              )}
              <div className="relative flex items-center gap-2.5 min-w-0">
                <span className="w-7 h-7 rounded-lg bg-white p-1 flex items-center justify-center shrink-0 shadow-sm">
                  <img src={item.iconSrc} alt="" className="w-full h-full object-contain" />
                </span>
                <span className="leading-tight">{item.label}</span>
              </div>
              {item.badge !== undefined && item.badge > 0 && (
                <span className="relative inline-flex">
                  <AnimatePresence mode="popLayout" initial={false}>
                    <motion.span
                      key={item.badge}
                      initial={{ opacity: 0, y: 8, scale: 0.7 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -8, scale: 0.7 }}
                      transition={{ duration: 0.25, ease: EASE }}
                      className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full tabular-nums ${
                        isActive ? 'bg-black/80 text-orange-300' : 'bg-white/10 text-orange-400'
                      }`}
                    >
                      {item.badge}
                    </motion.span>
                  </AnimatePresence>
                </span>
              )}
            </motion.button>
          );
        })}
      </nav>

      {/* Footer Info */}
      <div className="p-4 border-t border-white/10 text-[11px] text-zinc-400 flex items-center justify-between">
        <div className="flex items-center gap-2 font-medium text-zinc-400">
          <span className="w-5 h-5 rounded-md bg-white p-0.5 flex items-center justify-center shrink-0">
            <img
              src="/assets/icons/classroom-training.png"
              alt=""
              className="w-full h-full object-contain"
            />
          </span>
          <span>Learning Center</span>
        </div>
        <span className="text-orange-400 font-bold flex items-center gap-1.5">
          <span className="lc-live-dot w-1.5 h-1.5 rounded-full bg-orange-500 inline-block"></span>
          Ready
        </span>
      </div>
    </aside>
  );
};
