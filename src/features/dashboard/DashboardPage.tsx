import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  Legend,
  AreaChart,
  Area,
} from 'recharts';
import {
  UserPlus,
  FileSpreadsheet,
  FolderKanban,
  CalendarDays,
  Headset,
  Wrench,
  ShieldCheck,
  ClockAlert,
  Cctv,
  HardHat,
  Receipt,
  Wallet,
  AlertTriangle,
  ArrowRight,
  Package,
  ClipboardCheck,
  CreditCard,
} from 'lucide-react';
import { format, subMonths, startOfMonth } from 'date-fns';
import { db } from '@/database/db';
import { useAppStore } from '@/stores/useAppStore';
import { PageHeader } from '@/components/common/PageHeader';
import { StatCard } from '@/components/common/StatCard';
import { StatusBadge } from '@/components/common/StatusBadge';
import { formatINR, formatDate, formatDateTime, paiseToRupees } from '@/utils/format';
import {
  getAMCDaysRemaining,
  getAvailableQty,
  getInvoiceOutstandingPaise,
} from '@/domain/calculations';

const PRIORITY_COLORS = {
  Low: '#64748B',
  Normal: '#0369A1',
  High: '#B45309',
  Critical: '#DC2626',
};

const PORTFOLIO_COLORS = ['#2457D6', '#0891B2', '#15803D', '#7C3AED', '#B45309', '#536B89'];

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const branchId = useAppStore((s) => s.activeBranchId);

  const data = useLiveQuery(async () => {
    const [
      leads,
      quotations,
      projects,
      appointments,
      serviceRequests,
      workOrders,
      amcContracts,
      installedAssets,
      employees,
      invoices,
      payments,
      inventoryBalances,
      products,
      purchaseOrders,
      customers,
      activityLogs,
    ] = await Promise.all([
      db.leads.toArray(),
      db.quotations.toArray(),
      db.projects.toArray(),
      db.appointments.toArray(),
      db.serviceRequests.toArray(),
      db.workOrders.toArray(),
      db.amcContracts.toArray(),
      db.installedAssets.toArray(),
      db.employees.toArray(),
      db.invoices.toArray(),
      db.customerPayments.toArray(),
      db.inventoryBalances.toArray(),
      db.products.toArray(),
      db.purchaseOrders.toArray(),
      db.customers.toArray(),
      db.activityLogs.orderBy('timestamp').reverse().limit(8).toArray(),
    ]);
    return {
      leads,
      quotations,
      projects,
      appointments,
      serviceRequests,
      workOrders,
      amcContracts,
      installedAssets,
      employees,
      invoices,
      payments,
      inventoryBalances,
      products,
      purchaseOrders,
      customers,
      activityLogs,
    };
  }, []);

  const computed = useMemo(() => {
    if (!data) return null;
    const matchBranch = <T extends { branchId?: string }>(arr: T[]) =>
      branchId === 'all' ? arr : arr.filter((x) => x.branchId === branchId);

    const leads = matchBranch(data.leads);
    const quotations = matchBranch(data.quotations);
    const projects = matchBranch(data.projects);
    const appointments = matchBranch(data.appointments);
    const tickets = matchBranch(data.serviceRequests);
    const workOrders = matchBranch(data.workOrders);
    const amcs = matchBranch(data.amcContracts);
    const assets = matchBranch(data.installedAssets);
    const employees = matchBranch(data.employees);
    const invoices = matchBranch(data.invoices);
    const payments = matchBranch(data.payments);

    const today = new Date().toISOString().slice(0, 10);
    const thisMonthPrefix = today.slice(0, 7);

    const newEnquiries = leads.filter((l) => ['New', 'Contacted', 'Follow-up Scheduled'].includes(l.status)).length;
    const openQuotations = quotations.filter((q) => ['Draft', 'Issued'].includes(q.status)).length;
    const activeProjects = projects.filter((p) => !['Completed', 'Cancelled'].includes(p.stage)).length;
    const scheduledToday = appointments.filter((a) => a.startDateTime.slice(0, 10) === today && a.status !== 'Cancelled').length;
    const pendingTickets = tickets.filter((t) => !['Resolved', 'Closed', 'Cancelled'].includes(t.status)).length;
    const overdueWorkOrders = workOrders.filter((w) => w.scheduledDate < today && !['Completed', 'Verified', 'Cancelled'].includes(w.status)).length;
    const activeAmcs = amcs.filter((c) => c.status === 'Active' || c.status === 'Expiring Soon').length;
    const amcDue30 = amcs.filter((c) => {
      const days = getAMCDaysRemaining(c.endDate);
      return days >= 0 && days <= 30 && !['Cancelled', 'Renewed'].includes(c.status);
    }).length;
    const totalEquipment = assets.length;
    const availableTechs = employees.filter((e) => e.isTechnician && e.availability === 'Available').length;
    const monthlyRevenuePaise = invoices
      .filter((i) => i.invoiceDate.startsWith(thisMonthPrefix) && i.status !== 'Voided' && i.status !== 'Draft')
      .reduce((sum, i) => sum + i.grandTotalPaise, 0);
    const outstandingPaise = invoices.reduce((sum, i) => sum + getInvoiceOutstandingPaise(i), 0);

    // Project pipeline
    const pipelineStages = [
      'Planning',
      'Material Reservation',
      'Ready for Scheduling',
      'Scheduled',
      'Installation In Progress',
      'Verification Pending',
      'Completed',
    ];
    const pipelineData = pipelineStages.map((stage) => ({
      stage: stage.replace('Installation In Progress', 'In Progress').replace('Ready for Scheduling', 'Ready').replace('Material Reservation', 'Materials').replace('Verification Pending', 'Verification'),
      count: projects.filter((p) => p.stage === stage).length,
    }));

    // Priority distribution
    const openTickets = tickets.filter((t) => !['Resolved', 'Closed', 'Cancelled'].includes(t.status));
    const priorityData = (['Low', 'Normal', 'High', 'Critical'] as const).map((p) => ({
      name: p,
      value: openTickets.filter((t) => t.priority === p).length,
      color: PRIORITY_COLORS[p],
    }));

    // Revenue trend (last 6 months)
    const now = new Date();
    const revenueTrend = Array.from({ length: 6 }, (_, idx) => {
      const m = startOfMonth(subMonths(now, 5 - idx));
      const key = format(m, 'yyyy-MM');
      const label = format(m, 'MMM yy');
      const invoiced = invoices
        .filter((i) => i.invoiceDate.startsWith(key) && i.status !== 'Voided' && i.status !== 'Draft')
        .reduce((s, i) => s + i.grandTotalPaise, 0);
      const collected = payments
        .filter((p) => p.paymentDate.startsWith(key) && !p.reversed)
        .reduce((s, p) => s + p.amountPaise, 0);
      return { month: label, invoiced: Math.round(paiseToRupees(invoiced)), collected: Math.round(paiseToRupees(collected)) };
    });

    // AMC renewal outlook
    const amcOutlook = [
      { label: 'Next 7 days', count: amcs.filter((c) => { const d = getAMCDaysRemaining(c.endDate); return d >= 0 && d <= 7; }).length },
      { label: 'Next 15 days', count: amcs.filter((c) => { const d = getAMCDaysRemaining(c.endDate); return d >= 0 && d <= 15; }).length },
      { label: 'Next 30 days', count: amcs.filter((c) => { const d = getAMCDaysRemaining(c.endDate); return d >= 0 && d <= 30; }).length },
      { label: 'Next 60 days', count: amcs.filter((c) => { const d = getAMCDaysRemaining(c.endDate); return d >= 0 && d <= 60; }).length },
    ];

    // Equipment portfolio by category (top 6)
    const catCount = new Map<string, number>();
    assets.forEach((a) => catCount.set(a.category, (catCount.get(a.category) || 0) + 1));
    const portfolioData = Array.from(catCount.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([name, value], i) => ({ name: name.replace(' Cameras', '').replace(' Systems', ''), value, color: PORTFOLIO_COLORS[i % PORTFOLIO_COLORS.length] }));

    // Inventory attention
    const prodMap = new Map(data.products.map((p) => [p.id, p]));
    const lowStockItems = data.inventoryBalances
      .map((b) => ({ b, p: prodMap.get(b.productId), avail: getAvailableQty(b) }))
      .filter((x) => x.p && !x.p.isService && x.avail <= x.p.reorderLevel)
      .slice(0, 6);
    const pendingPOs = data.purchaseOrders.filter((po) => ['Pending Approval', 'Approved', 'Ordered', 'Partially Received'].includes(po.status)).length;
    const replacementCount = assets.filter((a) => a.status === 'Replacement Pending').length;

    // Today's field ops
    const empMap = new Map(data.employees.map((e) => [e.id, e]));
    const cusMap = new Map(data.customers.map((c) => [c.id, c]));
    const todayOps = appointments
      .filter((a) => a.startDateTime.slice(0, 10) === today && a.status !== 'Cancelled')
      .slice(0, 6)
      .map((a) => ({
        ...a,
        techName: empMap.get(a.technicianId)?.fullName || 'Unassigned',
        customerName: cusMap.get(a.customerId)?.displayName || 'Customer',
      }));

    return {
      newEnquiries,
      openQuotations,
      activeProjects,
      scheduledToday,
      pendingTickets,
      overdueWorkOrders,
      activeAmcs,
      amcDue30,
      totalEquipment,
      availableTechs,
      monthlyRevenuePaise,
      outstandingPaise,
      pipelineData,
      priorityData,
      revenueTrend,
      amcOutlook,
      portfolioData,
      lowStockItems,
      pendingPOs,
      replacementCount,
      todayOps,
      activityLogs: data.activityLogs,
    };
  }, [data, branchId]);

  if (!computed) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-64 rounded bg-surface-secondary animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-24 rounded-lg bg-surface-secondary animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Operations Overview"
        description="Real-time operational command summary calculated from local IndexedDB records."
        actions={
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => navigate('/leads?new=1')} className="inline-flex h-8 items-center gap-1.5 rounded-sm border bg-surface px-2.5 text-[12px] font-medium hover:bg-surface-secondary">
              <UserPlus className="h-3.5 w-3.5 text-primary" /> Add Lead
            </button>
            <button type="button" onClick={() => navigate('/site-surveys?new=1')} className="inline-flex h-8 items-center gap-1.5 rounded-sm border bg-surface px-2.5 text-[12px] font-medium hover:bg-surface-secondary">
              <ClipboardCheck className="h-3.5 w-3.5 text-primary" /> Schedule Survey
            </button>
            <button type="button" onClick={() => navigate('/quotations/new')} className="inline-flex h-8 items-center gap-1.5 rounded-sm border bg-surface px-2.5 text-[12px] font-medium hover:bg-surface-secondary">
              <FileSpreadsheet className="h-3.5 w-3.5 text-primary" /> New Quotation
            </button>
            <button type="button" onClick={() => navigate('/service-requests?new=1')} className="inline-flex h-8 items-center gap-1.5 rounded-sm border bg-surface px-2.5 text-[12px] font-medium hover:bg-surface-secondary">
              <Headset className="h-3.5 w-3.5 text-cyan" /> Service Ticket
            </button>
            <button type="button" onClick={() => navigate('/payments?new=1')} className="inline-flex h-8 items-center gap-1.5 rounded-sm bg-primary px-2.5 text-[12px] font-medium text-white hover:opacity-90">
              <CreditCard className="h-3.5 w-3.5" /> Record Payment
            </button>
          </div>
        }
      />

      {/* Primary KPI Grid — Grouped logically */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard label="New Enquiries" value={computed.newEnquiries} hint="Active leads & follow-ups" icon={<UserPlus className="h-4 w-4" />} tone="primary" onClick={() => navigate('/leads')} />
        <StatCard label="Open Quotations" value={computed.openQuotations} hint="Draft & issued proposals" icon={<FileSpreadsheet className="h-4 w-4" />} tone="cyan" onClick={() => navigate('/quotations')} />
        <StatCard label="Active Installation Projects" value={computed.activeProjects} hint="Across all active stages" icon={<FolderKanban className="h-4 w-4" />} tone="pending" onClick={() => navigate('/projects')} />
        <StatCard label="Installations Scheduled Today" value={computed.scheduledToday} hint="Field appointments today" icon={<CalendarDays className="h-4 w-4" />} tone="primary" onClick={() => navigate('/calendar')} />

        <StatCard label="Pending Service Requests" value={computed.pendingTickets} hint="Open customer tickets" icon={<Headset className="h-4 w-4" />} tone="warning" onClick={() => navigate('/service-requests')} />
        <StatCard label="Overdue Work Orders" value={computed.overdueWorkOrders} hint="Past scheduled date" icon={<Wrench className="h-4 w-4" />} tone="critical" onClick={() => navigate('/work-orders')} />
        <StatCard label="Active AMC Contracts" value={computed.activeAmcs} hint={`${computed.amcDue30} renewals due in 30 days`} icon={<ShieldCheck className="h-4 w-4" />} tone="success" onClick={() => navigate('/amc-contracts')} />
        <StatCard label="Total Installed Equipment" value={computed.totalEquipment} hint="Manually recorded assets" icon={<Cctv className="h-4 w-4" />} tone="cyan" onClick={() => navigate('/installed-equipment')} />

        <StatCard label="Available Technicians" value={computed.availableTechs} hint="Ready for dispatch" icon={<HardHat className="h-4 w-4" />} tone="success" onClick={() => navigate('/dispatch')} />
        <StatCard label="AMC Renewals (30 Days)" value={computed.amcDue30} hint="Upcoming expiries" icon={<ClockAlert className="h-4 w-4" />} tone="warning" onClick={() => navigate('/amc-contracts')} />
        <StatCard label="Monthly Invoiced Revenue" value={formatINR(computed.monthlyRevenuePaise)} hint="Current month issued invoices" icon={<Receipt className="h-4 w-4" />} tone="primary" onClick={() => navigate('/invoices')} />
        <StatCard label="Outstanding Payments" value={formatINR(computed.outstandingPaise)} hint="Total receivables balance" icon={<Wallet className="h-4 w-4" />} tone="critical" onClick={() => navigate('/collections')} />
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="xl:col-span-2 rounded-lg border bg-surface p-4 shadow-card">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="font-heading text-[16px] font-semibold text-foreground">Installation Revenue Trend</h2>
              <p className="text-[12px] text-muted">Issued invoice amounts vs recorded collections (₹)</p>
            </div>
            <button type="button" onClick={() => navigate('/reports')} className="text-[12px] font-medium text-primary hover:underline inline-flex items-center gap-1">
              Reports <ArrowRight className="h-3 w-3" />
            </button>
          </div>
          <div className="h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={computed.revenueTrend} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} />
                <YAxis tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`} />
                <Tooltip formatter={(val: number) => `₹${val.toLocaleString('en-IN')}`} contentStyle={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-color)', fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Area type="monotone" dataKey="invoiced" name="Invoiced" stroke="#2457D6" fill="#2457D6" fillOpacity={0.14} strokeWidth={2} />
                <Area type="monotone" dataKey="collected" name="Collected" stroke="#15803D" fill="#15803D" fillOpacity={0.14} strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-lg border bg-surface p-4 shadow-card">
          <h2 className="font-heading text-[16px] font-semibold text-foreground">Service Request Priority</h2>
          <p className="text-[12px] text-muted mb-2">Open business workflow priority classification</p>
          <div className="h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={computed.priorityData} dataKey="value" nameKey="name" innerRadius={52} outerRadius={80} paddingAngle={3}>
                  {computed.priorityData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-color)', fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="xl:col-span-2 rounded-lg border bg-surface p-4 shadow-card">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="font-heading text-[16px] font-semibold text-foreground">Installation Project Pipeline</h2>
              <p className="text-[12px] text-muted">Projects grouped by current operational stage</p>
            </div>
            <button type="button" onClick={() => navigate('/projects')} className="text-[12px] font-medium text-primary hover:underline inline-flex items-center gap-1">
              View All <ArrowRight className="h-3 w-3" />
            </button>
          </div>
          <div className="h-[230px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={computed.pipelineData} margin={{ top: 6, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                <XAxis dataKey="stage" tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} />
                <Tooltip contentStyle={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-color)', fontSize: 12 }} />
                <Bar dataKey="count" name="Projects" fill="#2457D6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-lg border bg-surface p-4 shadow-card flex flex-col">
          <h2 className="font-heading text-[16px] font-semibold text-foreground">AMC Renewal Outlook</h2>
          <p className="text-[12px] text-muted mb-3">Contracts expiring in upcoming windows</p>
          <div className="space-y-3 flex-1">
            {computed.amcOutlook.map((item) => (
              <div key={item.label} className="space-y-1">
                <div className="flex justify-between text-[12.5px]">
                  <span className="font-medium text-foreground">{item.label}</span>
                  <span className="font-semibold text-foreground tabular-nums">{item.count} contracts</span>
                </div>
                <div className="h-2 rounded-full bg-surface-secondary overflow-hidden">
                  <div
                    className="h-full rounded-full bg-cyan transition-all"
                    style={{ width: `${Math.min(100, item.count * 12)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
          <div className="mt-4 pt-3 border-t">
            <p className="text-[11.5px] font-medium text-foreground-secondary mb-2">Equipment Portfolio (Manual Records)</p>
            <div className="grid grid-cols-2 gap-1.5 text-[11.5px]">
              {computed.portfolioData.map((p) => (
                <div key={p.name} className="flex items-center justify-between gap-1 rounded bg-surface-secondary/70 px-2 py-1">
                  <span className="truncate text-foreground-secondary">{p.name}</span>
                  <span className="font-semibold tabular-nums text-foreground">{p.value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Operational Panels */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        {/* Today's Field Operations */}
        <div className="xl:col-span-2 rounded-lg border bg-surface p-4 shadow-card">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="font-heading text-[16px] font-semibold text-foreground">Today&apos;s Field Operations</h2>
              <p className="text-[12px] text-muted">Scheduled technician appointments ({formatDate(new Date())})</p>
            </div>
            <button type="button" onClick={() => navigate('/dispatch')} className="text-[12px] font-medium text-primary hover:underline inline-flex items-center gap-1">
              Dispatch Board <ArrowRight className="h-3 w-3" />
            </button>
          </div>
          {computed.todayOps.length === 0 ? (
            <p className="py-6 text-center text-[13px] text-muted">No field appointments scheduled for today in this branch filter.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[12.5px]">
                <thead className="border-b text-[11px] uppercase tracking-wider text-muted">
                  <tr>
                    <th className="py-2 pr-3">Technician</th>
                    <th className="py-2 pr-3">Customer</th>
                    <th className="py-2 pr-3">Type</th>
                    <th className="py-2 pr-3">Time</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {computed.todayOps.map((op) => (
                    <tr key={op.id} className="hover:bg-primary-soft/30">
                      <td className="py-2 pr-3 font-medium text-foreground whitespace-nowrap">{op.techName}</td>
                      <td className="py-2 pr-3 text-foreground-secondary max-w-[200px] truncate">{op.customerName}</td>
                      <td className="py-2 pr-3 text-foreground-secondary whitespace-nowrap">{op.type}</td>
                      <td className="py-2 pr-3 font-mono-tech text-[12px] whitespace-nowrap">{formatDateTime(op.startDateTime)}</td>
                      <td className="py-2"><StatusBadge status={op.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Inventory Attention & Activity */}
        <div className="space-y-4">
          <div className="rounded-lg border bg-surface p-4 shadow-card">
            <div className="flex items-center justify-between mb-2.5">
              <h2 className="font-heading text-[15px] font-semibold text-foreground inline-flex items-center gap-1.5">
                <AlertTriangle className="h-4 w-4 text-warning" /> Inventory Attention
              </h2>
              <button type="button" onClick={() => navigate('/inventory')} className="text-[11.5px] font-medium text-primary hover:underline">
                View
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2 mb-3 text-[12px]">
              <div className="rounded bg-surface-secondary/70 p-2">
                <span className="text-muted block">Pending POs</span>
                <span className="font-bold text-[16px] tabular-nums text-foreground">{computed.pendingPOs}</span>
              </div>
              <div className="rounded bg-surface-secondary/70 p-2">
                <span className="text-muted block">Awaiting Replacement</span>
                <span className="font-bold text-[16px] tabular-nums text-foreground">{computed.replacementCount}</span>
              </div>
            </div>
            <div className="space-y-1.5">
              {computed.lowStockItems.map((item) => (
                <div key={item.b.id} className="flex items-center justify-between gap-2 text-[12px] border-t pt-1.5">
                  <span className="inline-flex items-center gap-1.5 truncate text-foreground">
                    <Package className="h-3 w-3 text-warning shrink-0" />
                    <span className="truncate">{item.p?.name}</span>
                  </span>
                  <span className="font-mono-tech font-semibold text-critical shrink-0">{item.avail} avail</span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-lg border bg-surface p-4 shadow-card">
            <div className="flex items-center justify-between mb-2.5">
              <h2 className="font-heading text-[15px] font-semibold text-foreground">Recent Activity</h2>
              <button type="button" onClick={() => navigate('/activity')} className="text-[11.5px] font-medium text-primary hover:underline">
                All Logs
              </button>
            </div>
            <div className="space-y-2.5">
              {computed.activityLogs.slice(0, 5).map((act) => (
                <div key={act.id} className="text-[12px] border-l-2 border-primary/40 pl-2.5">
                  <p className="font-medium text-foreground truncate">{act.description}</p>
                  <p className="text-[11px] text-muted">
                    {act.userName} · <span className="font-mono-tech">{act.recordRef}</span>
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
