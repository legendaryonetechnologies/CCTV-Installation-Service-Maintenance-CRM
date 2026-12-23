import React, { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { ChevronDown, ChevronRight, PanelLeftClose, PanelLeftOpen, X } from 'lucide-react';
import { BrandLogo } from '@/components/branding/BrandLogo';
import { DeveloperCredit } from '@/components/branding/DeveloperCredit';
import { NAV_GROUPS } from '@/config/navigation';
import { canAccessModule } from '@/config/roles';
import { useAppStore } from '@/stores/useAppStore';
import { db } from '@/database/db';
import { cn } from '@/utils/cn';
import { getAvailableQty } from '@/domain/calculations';

export const AppSidebar: React.FC = () => {
  const location = useLocation();
  const collapsed = useAppStore((s) => s.sidebarCollapsed);
  const toggleSidebar = useAppStore((s) => s.toggleSidebar);
  const mobileOpen = useAppStore((s) => s.mobileMenuOpen);
  const setMobileOpen = useAppStore((s) => s.setMobileMenuOpen);
  const roleId = useAppStore((s) => s.activeRoleId);
  const activeBranchId = useAppStore((s) => s.activeBranchId);
  const setActiveBranchId = useAppStore((s) => s.setActiveBranchId);

  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    operations: true,
    service: true,
    equipment: true,
    procurement: false,
    finance: true,
    workforce: false,
    bi: false,
    system: true,
  });

  const branches = useLiveQuery(() => db.branches.toArray(), []) || [];
  const counts = useLiveQuery(async () => {
    const [leads, tickets, workOrders, amcs, balances, products, invoices, notifs] = await Promise.all([
      db.leads.where('status').anyOf('New', 'Follow-up Scheduled').count(),
      db.serviceRequests.where('status').anyOf('Open', 'Awaiting Assignment', 'In Progress').count(),
      db.workOrders.toArray(),
      db.amcContracts.where('status').equals('Expiring Soon').count(),
      db.inventoryBalances.toArray(),
      db.products.toArray(),
      db.invoices.where('status').equals('Overdue').count(),
      db.notifications.filter((n) => !n.read && !n.dismissed).count(),
    ]);
    const today = new Date().toISOString().slice(0, 10);
    const overdueWo = workOrders.filter((w) => w.scheduledDate < today && !['Completed', 'Verified', 'Cancelled'].includes(w.status)).length;
    const prodMap = new Map(products.map((p) => [p.id, p]));
    const lowStock = balances.filter((b) => {
      const p = prodMap.get(b.productId);
      return p && !p.isService && getAvailableQty(b) <= p.reorderLevel;
    }).length;
    return { leads, tickets, overdueWo, amcExpiring: amcs, lowStock, overdueInv: invoices, unreadNotifs: notifs };
  }, []);

  const toggleGroup = (id: string) => {
    setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const renderSidebarContent = (isMobile = false) => {
    const isCollapsed = !isMobile && collapsed;
    return (
      <div className="flex h-full flex-col bg-sidebar text-slate-200 select-none">
        {/* Brand Header */}
        <div className={cn('flex h-14 items-center border-b border-white/10 shrink-0', isCollapsed ? 'justify-center px-2' : 'justify-between px-4')}>
          <NavLink to="/dashboard" onClick={() => isMobile && setMobileOpen(false)} className="min-w-0">
            <BrandLogo size="md" showText={!isCollapsed} darkSurface />
          </NavLink>
          {isMobile ? (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation menu"
              className="rounded-md p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          ) : !isCollapsed ? (
            <button
              type="button"
              onClick={toggleSidebar}
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
              className="rounded-md p-1.5 text-slate-400 hover:bg-white/10 hover:text-white transition-colors"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          ) : null}
        </div>

        {/* Branch Selector */}
        {!isCollapsed && (
          <div className="px-3 py-2.5 border-b border-white/10 shrink-0">
            <label htmlFor="sidebar-branch" className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
              Active Branch
            </label>
            <select
              id="sidebar-branch"
              value={activeBranchId}
              onChange={(e) => setActiveBranchId(e.target.value)}
              className="h-8 w-full rounded-sm border border-white/15 bg-white/5 px-2 text-[12.5px] text-white focus:outline-none focus:ring-1 focus:ring-cyan"
            >
              <option value="all" className="text-slate-900">All Branches ({branches.length})</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id} className="text-slate-900">
                  {b.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Nav Groups */}
        <nav className="flex-1 overflow-y-auto px-2 py-2.5 space-y-2" aria-label="Main Navigation">
          {NAV_GROUPS.map((group) => {
            const visibleItems = group.items.filter((item) => canAccessModule(roleId, item.key));
            if (visibleItems.length === 0) return null;
            const hasActive = visibleItems.some((item) => location.pathname === item.path || location.pathname.startsWith(item.path + '/'));
            const isOpen = isCollapsed || openGroups[group.id] || hasActive;

            return (
              <div key={group.id}>
                {!isCollapsed && (
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.id)}
                    className="flex w-full items-center justify-between px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 hover:text-slate-200 transition-colors"
                  >
                    <span>{group.label}</span>
                    {isOpen ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                  </button>
                )}
                {isOpen && (
                  <div className="mt-0.5 space-y-0.5">
                    {visibleItems.map((item) => {
                      const Icon = item.icon;
                      const badgeCount = item.badgeKey && counts ? counts[item.badgeKey] : 0;
                      return (
                        <NavLink
                          key={item.key}
                          to={item.path}
                          title={isCollapsed ? item.label : undefined}
                          onClick={() => isMobile && setMobileOpen(false)}
                          className={({ isActive }) =>
                            cn(
                              'flex items-center gap-2.5 rounded-sm px-2.5 py-1.5 text-[12.5px] font-medium transition-colors',
                              isCollapsed && 'justify-center px-0',
                              isActive
                                ? 'bg-primary text-white shadow-sm'
                                : 'text-slate-300 hover:bg-white/10 hover:text-white'
                            )
                          }
                        >
                          <Icon className="h-4 w-4 shrink-0" />
                          {!isCollapsed && (
                            <>
                              <span className="truncate flex-1">{item.label}</span>
                              {badgeCount > 0 && (
                                <span
                                  className={cn(
                                    'ml-auto inline-flex min-w-[18px] items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums',
                                    item.badgeKey === 'overdueInv' || item.badgeKey === 'overdueWo'
                                      ? 'bg-red-500/90 text-white'
                                      : 'bg-white/15 text-slate-100'
                                  )}
                                >
                                  {badgeCount > 99 ? '99+' : badgeCount}
                                </span>
                              )}
                            </>
                          )}
                        </NavLink>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* Footer */}
        <div className="border-t border-white/10 p-3 shrink-0">
          {isCollapsed ? (
            <button
              type="button"
              onClick={toggleSidebar}
              aria-label="Expand sidebar"
              title="Expand sidebar"
              className="mx-auto flex h-8 w-8 items-center justify-center rounded-md text-slate-400 hover:bg-white/10 hover:text-white"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          ) : (
            <div className="space-y-1.5">
              <div className="text-[10.5px] text-slate-400 leading-snug">
                Demo Environment · Local Storage
              </div>
              <DeveloperCredit darkSurface />
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden lg:block shrink-0 border-r border-white/10 transition-[width] duration-200 no-print',
          collapsed ? 'w-[72px]' : 'w-[260px]'
        )}
      >
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div className="fixed inset-0 bg-slate-950/60" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-10 w-[270px] max-w-[85vw] h-full shadow-xl">
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}
    </>
  );
};
