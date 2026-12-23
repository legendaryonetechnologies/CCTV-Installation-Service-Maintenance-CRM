import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { RoleId } from '@/config/roles';

export type ThemeMode = 'light' | 'dark' | 'system';

interface AppState {
  theme: ThemeMode;
  sidebarCollapsed: boolean;
  mobileMenuOpen: boolean;
  activeBranchId: string; // 'all' or branch id
  activeRoleId: RoleId;
  activeUserName: string;
  globalSearchOpen: boolean;
  tableDensity: 'compact' | 'comfortable';
  setTheme: (theme: ThemeMode) => void;
  toggleSidebar: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  setMobileMenuOpen: (open: boolean) => void;
  setActiveBranchId: (branchId: string) => void;
  setActiveRoleId: (roleId: RoleId) => void;
  setGlobalSearchOpen: (open: boolean) => void;
  setTableDensity: (density: 'compact' | 'comfortable') => void;
}

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      theme: 'light',
      sidebarCollapsed: false,
      mobileMenuOpen: false,
      activeBranchId: 'all',
      activeRoleId: 'admin',
      activeUserName: 'Karthik Rajendran',
      globalSearchOpen: false,
      tableDensity: 'compact',
      setTheme: (theme) => set({ theme }),
      toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      setSidebarCollapsed: (collapsed) => set({ sidebarCollapsed: collapsed }),
      setMobileMenuOpen: (open) => set({ mobileMenuOpen: open }),
      setActiveBranchId: (branchId) => set({ activeBranchId: branchId }),
      setActiveRoleId: (roleId) => set({ activeRoleId: roleId }),
      setGlobalSearchOpen: (open) => set({ globalSearchOpen: open }),
      setTableDensity: (density) => set({ tableDensity: density }),
    }),
    {
      name: 'leo-secureops-prefs-v1',
      partialize: (s) => ({
        theme: s.theme,
        sidebarCollapsed: s.sidebarCollapsed,
        activeBranchId: s.activeBranchId,
        activeRoleId: s.activeRoleId,
        tableDensity: s.tableDensity,
      }),
    }
  )
);
