import React, { useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { AppSidebar } from '@/components/layout/AppSidebar';
import { AppHeader } from '@/components/layout/AppHeader';
import { GlobalSearch } from '@/components/common/GlobalSearch';
import { useAppStore } from '@/stores/useAppStore';
import { BRAND } from '@/config/brand';

export const AppLayout: React.FC = () => {
  const theme = useAppStore((s) => s.theme);

  useEffect(() => {
    const root = document.documentElement;
    const apply = () => {
      if (theme === 'dark') {
        root.classList.add('dark');
      } else if (theme === 'light') {
        root.classList.remove('dark');
      } else {
        const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches;
        root.classList.toggle('dark', prefersDark);
      }
    };
    apply();
  }, [theme]);

  return (
    <div className="flex h-screen w-full overflow-hidden bg-background">
      <AppSidebar />
      <div className="flex flex-1 flex-col min-w-0 h-full overflow-hidden">
        <AppHeader />
        {/* Concise Demo Safety Banner */}
        <div className="flex items-center justify-center gap-2 border-b bg-primary-soft/60 px-3 py-1 text-[11px] font-medium text-foreground-secondary shrink-0 no-print">
          <ShieldAlert className="h-3.5 w-3.5 text-primary shrink-0" />
          <span className="truncate">{BRAND.demoNotice}</span>
        </div>
        <main className="flex-1 overflow-y-auto px-3.5 py-4 sm:px-6 sm:py-5">
          <Outlet />
        </main>
      </div>
      <GlobalSearch />
    </div>
  );
};
