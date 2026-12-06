import React from 'react';
import { NavLink } from 'react-router-dom';
import { LayoutDashboard, CalendarCheck, AlertTriangle, Users, Menu } from 'lucide-react';
import { useSchool } from '../context/SchoolContext';

interface BottomNavProps {
  onOpenSidebar: () => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({ onOpenSidebar }) => {
  const { dashboardStyle } = useSchool();
  const isGlassy = dashboardStyle === 'glassy' || dashboardStyle === 'premium';

  return (
    <nav
      className={`fixed bottom-0 left-0 right-0 z-30 lg:hidden shadow-lg safe-area-bottom transition-colors ${
        isGlassy
          ? 'bg-white/75 dark:bg-[#121a2e]/75 backdrop-blur-xl border-t border-white/75 dark:border-white/12'
          : 'bg-white dark:bg-[#1c2337] border-t border-slate-200 dark:border-white/10'
      }`}
    >
      <div className="grid grid-cols-5 h-16">
        <NavLink
          to="/"
          className={({ isActive }) =>
            `flex flex-col items-center justify-center min-h-[48px] text-[10px] font-medium transition-colors ${
              isActive
                ? 'text-[#0ea5e9] font-bold'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`
          }
        >
          <LayoutDashboard className="w-5 h-5 mb-1" />
          <span>Utama</span>
        </NavLink>

        <NavLink
          to="/kehadiran"
          className={({ isActive }) =>
            `flex flex-col items-center justify-center min-h-[48px] text-[10px] font-medium transition-colors ${
              isActive
                ? 'text-[#0ea5e9] font-bold'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`
          }
        >
          <CalendarCheck className="w-5 h-5 mb-1" />
          <span>Kehadiran</span>
        </NavLink>

        <NavLink
          to="/risiko-cicir"
          className={({ isActive }) =>
            `flex flex-col items-center justify-center min-h-[48px] text-[10px] font-medium transition-colors ${
              isActive
                ? 'text-rose-500 font-bold'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`
          }
        >
          <AlertTriangle className="w-5 h-5 mb-1" />
          <span>Cicir</span>
        </NavLink>

        <NavLink
          to="/murid"
          className={({ isActive }) =>
            `flex flex-col items-center justify-center min-h-[48px] text-[10px] font-medium transition-colors ${
              isActive
                ? 'text-[#0ea5e9] font-bold'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`
          }
        >
          <Users className="w-5 h-5 mb-1" />
          <span>Murid</span>
        </NavLink>

        <button
          onClick={onOpenSidebar}
          className="flex flex-col items-center justify-center min-h-[48px] text-[10px] font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors"
        >
          <Menu className="w-5 h-5 mb-1" />
          <span>Lagi</span>
        </button>
      </div>
    </nav>
  );
};
