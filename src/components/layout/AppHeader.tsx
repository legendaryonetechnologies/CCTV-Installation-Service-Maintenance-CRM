import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import {
  Bell,
  Menu,
  Moon,
  Plus,
  Search,
  Sun,
  UserCheck,
  Building2,
  ChevronRight,
  UserPlus,
  FileSpreadsheet,
  FolderKanban,
  Headset,
  Receipt,
  ShieldCheck,
} from 'lucide-react';
import { useAppStore } from '@/stores/useAppStore';
import { getNavItemByPath } from '@/config/navigation';
import { ROLE_LIST, ROLES, type RoleId } from '@/config/roles';
import { db } from '@/database/db';
import { BrandLogo } from '@/components/branding/BrandLogo';

export const AppHeader: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const setMobileMenuOpen = useAppStore((s) => s.setMobileMenuOpen);
  const setGlobalSearchOpen = useAppStore((s) => s.setGlobalSearchOpen);
  const theme = useAppStore((s) => s.theme);
  const setTheme = useAppStore((s) => s.setTheme);
  const roleId = useAppStore((s) => s.activeRoleId);
  const setRoleId = useAppStore((s) => s.setActiveRoleId);
  const activeBranchId = useAppStore((s) => s.activeBranchId);
  const activeUserName = useAppStore((s) => s.activeUserName);

  const navItem = getNavItemByPath(location.pathname);
  const activeBranch = useLiveQuery(
    async () => (activeBranchId === 'all' ? undefined : await db.branches.get(activeBranchId)),
    [activeBranchId]
  );
  const unreadCount = useLiveQuery(
    () => db.notifications.filter((n) => !n.read && !n.dismissed).count(),
    []
  ) || 0;

  const isDark = theme === 'dark' || (theme === 'system' && window.matchMedia?.('(prefers-color-scheme: dark)').matches);

  const toggleTheme = () => {
    setTheme(isDark ? 'light' : 'dark');
  };

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b bg-surface px-3 sm:px-5 shrink-0 no-print">
      {/* Left: Mobile toggle + Logo (mobile) + Breadcrumbs */}
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          aria-label="Open navigation menu"
          className="lg:hidden rounded-md p-1.5 text-foreground-secondary hover:bg-surface-secondary hover:text-foreground"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="lg:hidden">
          <BrandLogo size="sm" />
        </div>
        <div className="hidden sm:flex items-center gap-1.5 text-[12.5px] text-muted min-w-0">
          <Link to="/dashboard" className="hover:text-foreground transition-colors font-medium">
            LEO SecureOps
          </Link>
          <ChevronRight className="h-3.5 w-3.5 shrink-0" />
          <span className="font-semibold text-foreground truncate">
            {navItem?.label || 'Operations Workspace'}
          </span>
        </div>
      </div>

      {/* Center/Right Controls */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {/* Global Search Trigger */}
        <button
          type="button"
          onClick={() => setGlobalSearchOpen(true)}
          className="inline-flex h-8 items-center gap-2 rounded-sm border bg-background px-2.5 text-[12.5px] text-muted hover:text-foreground hover:border-primary/40 transition-colors"
          aria-label="Global search"
        >
          <Search className="h-3.5 w-3.5" />
          <span className="hidden md:inline">Search...</span>
          <kbd className="hidden md:inline-flex items-center rounded border bg-surface px-1 text-[10px] font-mono-tech">
            Ctrl K
          </kbd>
        </button>

        {/* Quick Create */}
        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <button
              type="button"
              className="inline-flex h-8 items-center gap-1.5 rounded-sm bg-primary px-2.5 text-[12.5px] font-medium text-white hover:opacity-90 transition-opacity"
            >
              <Plus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Quick Create</span>
            </button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content align="end" sideOffset={6} className="z-50 w-52 rounded-md border bg-surface p-1 shadow-elevated text-[13px]">
              <DropdownMenu.Item onSelect={() => navigate('/leads?new=1')} className="flex items-center gap-2 rounded-sm px-2.5 py-2 cursor-pointer hover:bg-primary-soft outline-none">
                <UserPlus className="h-3.5 w-3.5 text-primary" /> New Lead
              </DropdownMenu.Item>
              <DropdownMenu.Item onSelect={() => navigate('/quotations/new')} className="flex items-center gap-2 rounded-sm px-2.5 py-2 cursor-pointer hover:bg-primary-soft outline-none">
                <FileSpreadsheet className="h-3.5 w-3.5 text-primary" /> New Quotation
              </DropdownMenu.Item>
              <DropdownMenu.Item onSelect={() => navigate('/projects?new=1')} className="flex items-center gap-2 rounded-sm px-2.5 py-2 cursor-pointer hover:bg-primary-soft outline-none">
                <FolderKanban className="h-3.5 w-3.5 text-primary" /> New Installation Project
              </DropdownMenu.Item>
              <DropdownMenu.Item onSelect={() => navigate('/service-requests?new=1')} className="flex items-center gap-2 rounded-sm px-2.5 py-2 cursor-pointer hover:bg-primary-soft outline-none">
                <Headset className="h-3.5 w-3.5 text-primary" /> New Service Request
              </DropdownMenu.Item>
              <DropdownMenu.Item onSelect={() => navigate('/amc-contracts?new=1')} className="flex items-center gap-2 rounded-sm px-2.5 py-2 cursor-pointer hover:bg-primary-soft outline-none">
                <ShieldCheck className="h-3.5 w-3.5 text-primary" /> New AMC Contract
              </DropdownMenu.Item>
              <DropdownMenu.Item onSelect={() => navigate('/invoices?new=1')} className="flex items-center gap-2 rounded-sm px-2.5 py-2 cursor-pointer hover:bg-primary-soft outline-none">
                <Receipt className="h-3.5 w-3.5 text-primary" /> New Invoice
              </DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>

        {/* Branch Pill */}
        <span className="hidden xl:inline-flex items-center gap-1.5 rounded-sm bg-surface-secondary px-2.5 py-1 text-[11.5px] font-medium text-foreground-secondary">
          <Building2 className="h-3.5 w-3.5 text-primary" />
          {activeBranch ? activeBranch.name : 'All Branches'}
        </span>

        {/* Notifications */}
        <button
          type="button"
          onClick={() => navigate('/notifications')}
          aria-label="Notifications"
          className="relative inline-flex h-8 w-8 items-center justify-center rounded-sm border bg-surface text-foreground-secondary hover:bg-surface-secondary hover:text-foreground transition-colors"
        >
          <Bell className="h-4 w-4" />
          {unreadCount > 0 && (
            <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-critical px-1 text-[9.5px] font-bold text-white tabular-nums">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </button>

        {/* Theme Toggle */}
        <button
          type="button"
          onClick={toggleTheme}
          aria-label="Toggle theme"
          title={`Switch to ${isDark ? 'light' : 'dark'} theme`}
          className="inline-flex h-8 w-8 items-center justify-center rounded-sm border bg-surface text-foreground-secondary hover:bg-surface-secondary hover:text-foreground transition-colors"
        >
          {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>

        {/* Simulated Role Switcher */}
        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <button
              type="button"
              className="inline-flex h-8 items-center gap-1.5 rounded-sm border bg-surface px-2.5 text-[12px] font-medium text-foreground hover:bg-surface-secondary transition-colors"
              title="Simulated demo role switcher"
            >
              <UserCheck className="h-3.5 w-3.5 text-cyan" />
              <span className="hidden md:inline">{ROLES[roleId].shortLabel}</span>
            </button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content align="end" sideOffset={6} className="z-50 w-64 rounded-md border bg-surface p-1.5 shadow-elevated text-[12.5px]">
              <div className="px-2 py-1.5 border-b mb-1">
                <p className="font-semibold text-foreground">{activeUserName}</p>
                <p className="text-[11px] text-muted">Simulated Role (Frontend Demo)</p>
              </div>
              {ROLE_LIST.map((r) => (
                <DropdownMenu.Item
                  key={r.id}
                  onSelect={() => setRoleId(r.id as RoleId)}
                  className={`flex items-center justify-between rounded-sm px-2.5 py-1.5 cursor-pointer outline-none ${
                    r.id === roleId ? 'bg-primary-soft text-primary font-semibold' : 'hover:bg-surface-secondary text-foreground'
                  }`}
                >
                  <span>{r.label}</span>
                  {r.id === roleId && <span className="text-[10px] uppercase">Active</span>}
                </DropdownMenu.Item>
              ))}
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </div>
    </header>
  );
};
