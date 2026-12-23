import React, { useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Bell, CheckCheck, Download, Upload, RotateCcw, FileText, ExternalLink, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { db } from '@/database/db';
import { ensureSeeded } from '@/database/seed/seedData';
import { exportDatabaseBackup, restoreDatabaseBackup, validateBackupPayload, type BackupPayload } from '@/database/backup/backupService';
import { useAppStore } from '@/stores/useAppStore';
import { PageHeader } from '@/components/common/PageHeader';
import { StatusBadge } from '@/components/common/StatusBadge';
import { BrandLogo } from '@/components/branding/BrandLogo';
import { DeveloperCredit } from '@/components/branding/DeveloperCredit';
import { BRAND } from '@/config/brand';
import { formatDate, formatDateTime, formatINR, exportRowsToCSV } from '@/utils/format';
import { exportTableToExcel, exportTableToPDF } from '@/utils/exports';
import { getAvailableQty, getInvoiceOutstandingPaise } from '@/domain/calculations';

export const ReportsPage: React.FC = () => {
  const data = useLiveQuery(async () => {
    const [invoices, projects, tickets, amcs, balances, products] = await Promise.all([
      db.invoices.toArray(), db.projects.toArray(), db.serviceRequests.toArray(),
      db.amcContracts.toArray(), db.inventoryBalances.toArray(), db.products.toArray(),
    ]);
    return { invoices, projects, tickets, amcs, balances, products };
  }, []);

  const exportReport = async (key: string, fmt: 'csv' | 'xlsx' | 'pdf') => {
    if (!data) return;
    let title = 'Report';
    let headers: string[] = [];
    let rows: (string | number)[][] = [];

    if (key === 'sales') {
      title = 'Invoiced Revenue & Receivables';
      headers = ['Invoice #', 'Date', 'Due Date', 'Status', 'Grand Total (INR)', 'Balance (INR)'];
      rows = data.invoices.map((i) => [i.ref, i.invoiceDate, i.dueDate, i.status, (i.grandTotalPaise / 100).toFixed(2), (getInvoiceOutstandingPaise(i) / 100).toFixed(2)]);
    } else if (key === 'projects') {
      title = 'Installation Projects Report';
      headers = ['Project #', 'Name', 'Stage', 'Target Date', 'Contract Value (INR)'];
      rows = data.projects.map((p) => [p.ref, p.name, p.stage, p.targetEndDate, (p.contractValuePaise / 100).toFixed(2)]);
    } else if (key === 'service') {
      title = 'Service Requests Summary';
      headers = ['Ticket #', 'Category', 'Priority', 'Status', 'AMC Covered'];
      rows = data.tickets.map((t) => [t.ref, t.category, t.priority, t.status, t.amcCovered ? 'Yes' : 'No']);
    } else if (key === 'amc') {
      title = 'AMC Contracts Report';
      headers = ['Contract #', 'Plan', 'Start', 'Expiry', 'Visits Used', 'Included', 'Status'];
      rows = data.amcs.map((a) => [a.ref, a.planType, a.startDate, a.endDate, a.completedVisits, a.includedVisits, a.status]);
    } else if (key === 'inventory') {
      title = 'Inventory Valuation Report';
      const prodMap = new Map(data.products.map((p) => [p.id, p]));
      headers = ['SKU', 'Product', 'On Hand', 'Reserved', 'Available', 'Value (INR)'];
      rows = data.balances.map((b) => {
        const p = prodMap.get(b.productId);
        return [p?.sku || '', p?.name || '', b.onHandQty, b.reservedQty, getAvailableQty(b), ((b.onHandQty * b.avgCostPaise) / 100).toFixed(2)];
      });
    }

    if (fmt === 'csv') exportRowsToCSV(`leo-${key}-report`, headers, rows);
    if (fmt === 'xlsx') await exportTableToExcel(`leo-${key}-report`, title, headers, rows);
    if (fmt === 'pdf') exportTableToPDF(`leo-${key}-report`, title, BRAND.demoNotice, headers, rows);
    toast.success(`Exported ${title} as ${fmt.toUpperCase()}`);
  };

  const reports = [
    { key: 'sales', title: 'Financial & Receivables Report', desc: 'All issued invoices, collections, and outstanding balances.', count: data?.invoices.length || 0 },
    { key: 'projects', title: 'Installation Projects Report', desc: 'Project pipeline stages, target dates, and contract values.', count: data?.projects.length || 0 },
    { key: 'service', title: 'Service Requests Report', desc: 'Support tickets grouped by priority, category, and AMC coverage.', count: data?.tickets.length || 0 },
    { key: 'amc', title: 'AMC Contracts & Visits Report', desc: 'Active contracts, renewal windows, and included visit usage.', count: data?.amcs.length || 0 },
    { key: 'inventory', title: 'Inventory Valuation Report', desc: 'Multi-warehouse stock on hand, reserved, available, and weighted value.', count: data?.balances.length || 0 },
  ];

  return (
    <div className="space-y-4">
      <PageHeader title="Reports & Analytics Centre" description="Export live filtered datasets from local IndexedDB to CSV, Excel, or branded A4 PDF." />
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {reports.map((r) => (
          <div key={r.key} className="rounded-lg border bg-surface p-4 shadow-card flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-center justify-between">
                <h3 className="font-heading text-[15px] font-semibold text-foreground">{r.title}</h3>
                <span className="rounded-full bg-primary-soft px-2 py-0.5 text-[11px] font-semibold text-primary tabular-nums">{r.count} rows</span>
              </div>
              <p className="text-[12.5px] text-foreground-secondary mt-1">{r.desc}</p>
            </div>
            <div className="flex items-center gap-2 pt-2 border-t">
              <button type="button" onClick={() => exportReport(r.key, 'csv')} className="flex-1 h-8 rounded-sm border text-[12px] font-medium hover:bg-surface-secondary">CSV</button>
              <button type="button" onClick={() => exportReport(r.key, 'xlsx')} className="flex-1 h-8 rounded-sm border text-[12px] font-medium hover:bg-surface-secondary">Excel</button>
              <button type="button" onClick={() => exportReport(r.key, 'pdf')} className="flex-1 h-8 rounded-sm bg-primary text-white text-[12px] font-medium hover:opacity-90">PDF</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export const NotificationsPage: React.FC = () => {
  const notifs = useLiveQuery(() => db.notifications.orderBy('createdAt').reverse().toArray(), []) || [];
  const markAllRead = async () => {
    await db.notifications.toCollection().modify({ read: true });
    toast.success('All notifications marked read');
  };
  return (
    <div className="space-y-4">
      <PageHeader
        title="Notifications"
        description="Local demonstration operational alerts (no WhatsApp, SMS, or external emails sent)."
        actions={<button type="button" onClick={markAllRead} className="inline-flex h-9 items-center gap-1.5 rounded-sm border bg-surface px-3 text-[12.5px] font-medium hover:bg-surface-secondary"><CheckCheck className="h-4 w-4 text-primary" /> Mark All Read</button>}
      />
      <div className="rounded-lg border bg-surface divide-y shadow-card">
        {notifs.map((n) => (
          <div key={n.id} className={`flex items-start justify-between gap-3 p-4 ${!n.read ? 'bg-primary-soft/30' : ''}`}>
            <div className="flex items-start gap-3">
              <Bell className={`h-4 w-4 mt-0.5 shrink-0 ${!n.read ? 'text-primary' : 'text-muted'}`} />
              <div>
                <p className="font-semibold text-[13.5px] text-foreground">{n.title}</p>
                <p className="text-[12.5px] text-foreground-secondary">{n.message}</p>
                <p className="text-[11px] text-muted mt-0.5">{n.category} · {formatDateTime(n.createdAt)}</p>
              </div>
            </div>
            <StatusBadge status={n.priority} />
          </div>
        ))}
      </div>
    </div>
  );
};

export const DocumentsPage: React.FC = () => {
  const docs = useLiveQuery(() => db.documents.toArray(), []) || [];
  return (
    <div className="space-y-4">
      <PageHeader title="Documents" description="Local demonstration document metadata workspace (never store real surveillance footage or credentials)." />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {docs.map((d) => (
          <div key={d.id} className="rounded-lg border bg-surface p-4 shadow-card space-y-2">
            <div className="flex items-start gap-2.5">
              <FileText className="h-5 w-5 text-primary shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="font-medium text-[13.5px] truncate">{d.title}</p>
                <p className="text-[11.5px] text-muted font-mono-tech">{d.ref} · {d.category}</p>
              </div>
            </div>
            <p className="text-[11.5px] text-muted">Uploaded by {d.uploadedBy} · {formatDate(d.createdAt)}</p>
          </div>
        ))}
      </div>
    </div>
  );
};

export const ActivityHistoryPage: React.FC = () => {
  const logs = useLiveQuery(() => db.activityLogs.orderBy('timestamp').reverse().limit(150).toArray(), []) || [];
  return (
    <div className="space-y-4">
      <PageHeader title="Activity History" description="Local demonstration accountability log (not a tamper-proof production audit trail)." />
      <div className="rounded-lg border bg-surface divide-y shadow-card">
        {logs.map((l) => (
          <div key={l.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3 text-[13px]">
            <div>
              <p className="font-medium text-foreground">{l.description}</p>
              <p className="text-[11.5px] text-muted">{l.userName} ({l.roleLabel}) · {l.module} · <span className="font-mono-tech">{l.recordRef}</span></p>
            </div>
            <span className="text-[11.5px] text-muted font-mono-tech shrink-0">{formatDateTime(l.timestamp)}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

export const SettingsPage: React.FC = () => {
  const settings = useLiveQuery(() => db.settings.get('default'), []);
  const theme = useAppStore((s) => s.theme);
  const setTheme = useAppStore((s) => s.setTheme);
  const tableDensity = useAppStore((s) => s.tableDensity);
  const setTableDensity = useAppStore((s) => s.setTableDensity);
  const [businessName, setBusinessName] = useState('');
  const [address, setAddress] = useState('');
  const [taxRef, setTaxRef] = useState('');
  const [resetText, setResetText] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (settings) {
      setBusinessName(settings.businessName);
      setAddress(settings.address);
      setTaxRef(settings.taxRef);
    }
  }, [settings]);

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    await db.settings.put({ ...settings, businessName: businessName.trim(), address: address.trim(), taxRef: taxRef.trim() });
    toast.success('Business profile saved. Newly generated PDFs will use these details.');
  };

  const handleBackup = async () => {
    await exportDatabaseBackup();
    toast.success('Backup JSON downloaded');
  };

  const handleRestore = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const check = validateBackupPayload(parsed);
      if (!check.valid) {
        toast.error(check.error || 'Invalid backup file');
        return;
      }
      await restoreDatabaseBackup(parsed as BackupPayload);
      toast.success('Backup restored successfully!');
    } catch {
      toast.error('Failed to restore backup. Existing data preserved.');
    }
    e.target.value = '';
  };

  const handleResetDemo = async () => {
    if (resetText.trim() !== 'RESET') {
      toast.error('Type RESET exactly to confirm resetting demonstration data.');
      return;
    }
    await ensureSeeded(true);
    setResetText('');
    toast.success('Demonstration database reset to fresh initial state.');
  };

  return (
    <div className="space-y-5 max-w-4xl">
      <PageHeader title="Settings" description="Configure demonstration business profile, appearance, backup, restore, and data management." />

      <form onSubmit={saveProfile} className="rounded-lg border bg-surface p-5 shadow-card space-y-3 text-[13px]">
        <h2 className="font-heading text-[16px] font-semibold">Business Profile (Used on Generated PDFs)</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="space-y-1">
            <span className="text-[12px] font-medium text-foreground-secondary">Demo Business Name</span>
            <input value={businessName} onChange={(e) => setBusinessName(e.target.value)} className="h-9 w-full rounded-sm border bg-background px-2.5" />
          </label>
          <label className="space-y-1">
            <span className="text-[12px] font-medium text-foreground-secondary">Sample Tax Reference</span>
            <input value={taxRef} onChange={(e) => setTaxRef(e.target.value)} className="h-9 w-full rounded-sm border bg-background px-2.5" />
          </label>
          <label className="sm:col-span-2 space-y-1">
            <span className="text-[12px] font-medium text-foreground-secondary">Address</span>
            <input value={address} onChange={(e) => setAddress(e.target.value)} className="h-9 w-full rounded-sm border bg-background px-2.5" />
          </label>
        </div>
        <button type="submit" className="h-9 rounded-sm bg-primary px-4 font-medium text-white">Save Profile</button>
      </form>

      <div className="rounded-lg border bg-surface p-5 shadow-card space-y-3 text-[13px]">
        <h2 className="font-heading text-[16px] font-semibold">Appearance & Table Density</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="space-y-1">
            <span className="text-[12px] font-medium text-foreground-secondary">Theme Mode</span>
            <select value={theme} onChange={(e) => setTheme(e.target.value as 'light' | 'dark' | 'system')} className="h-9 w-full rounded-sm border bg-background px-2.5">
              <option value="light">Light Theme</option>
              <option value="dark">Dark Theme</option>
              <option value="system">System Preference</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-[12px] font-medium text-foreground-secondary">Table Density</span>
            <select value={tableDensity} onChange={(e) => setTableDensity(e.target.value as 'compact' | 'comfortable')} className="h-9 w-full rounded-sm border bg-background px-2.5">
              <option value="compact">Compact (Enterprise)</option>
              <option value="comfortable">Comfortable</option>
            </select>
          </label>
        </div>
      </div>

      <div className="rounded-lg border bg-surface p-5 shadow-card space-y-4 text-[13px]">
        <h2 className="font-heading text-[16px] font-semibold">Backup, Restore & Demo Reset</h2>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={handleBackup} className="inline-flex h-9 items-center gap-1.5 rounded-sm bg-primary px-3 text-[13px] font-medium text-white">
            <Download className="h-4 w-4" /> Export JSON Backup
          </button>
          <button type="button" onClick={() => fileRef.current?.click()} className="inline-flex h-9 items-center gap-1.5 rounded-sm border px-3 text-[13px] font-medium hover:bg-surface-secondary">
            <Upload className="h-4 w-4" /> Restore Backup
          </button>
          <input ref={fileRef} type="file" accept="application/json" onChange={handleRestore} className="hidden" />
        </div>
        <div className="border-t pt-3 space-y-2">
          <p className="text-[12px] text-critical font-medium">Reset Demonstration Database (Destructive — replaces all local changes)</p>
          <div className="flex flex-wrap gap-2 items-center">
            <input value={resetText} onChange={(e) => setResetText(e.target.value)} placeholder="Type RESET to confirm" className="h-9 w-52 rounded-sm border bg-background px-2.5 font-mono-tech" />
            <button type="button" onClick={handleResetDemo} className="inline-flex h-9 items-center gap-1.5 rounded-sm bg-critical px-3 text-[13px] font-medium text-white">
              <RotateCcw className="h-4 w-4" /> Reset Demo Data
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const AboutPage: React.FC = () => {
  return (
    <div className="max-w-3xl space-y-5">
      <PageHeader title="About LEO SecureOps" description="Official product identity, demonstration scope, and technology overview." />
      <div className="rounded-lg border bg-surface p-6 shadow-card space-y-5">
        <div className="flex items-center gap-4 border-b pb-5">
          <BrandLogo size="xl" />
          <div>
            <h2 className="font-heading text-[22px] font-bold text-foreground">{BRAND.shortName}</h2>
            <p className="text-[13.5px] font-medium text-primary">{BRAND.fullName}</p>
            <p className="text-[12.5px] text-muted mt-0.5">{BRAND.tagline}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-[13px]">
          <div><p className="text-[11px] uppercase text-muted">Version</p><p className="font-mono-tech font-semibold">{BRAND.version}</p></div>
          <div><p className="text-[11px] uppercase text-muted">Company</p><p className="font-semibold">{BRAND.companyName} — {BRAND.companyTagline}</p></div>
          <div>
            <p className="text-[11px] uppercase text-muted">Official Website</p>
            <a href={BRAND.companyWebsite} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline font-medium">
              {BRAND.companyWebsite} <ExternalLink className="h-3 w-3" />
            </a>
          </div>
          <div><p className="text-[11px] uppercase text-muted">Storage Mode</p><p className="font-medium">Local Browser IndexedDB (Dexie.js)</p></div>
        </div>

        <div className="rounded-md border border-primary/20 bg-primary-soft/50 p-4 text-[12.5px] space-y-1.5">
          <p className="font-semibold text-foreground flex items-center gap-1.5"><ShieldCheck className="h-4 w-4 text-primary" /> {BRAND.demoNotice}</p>
          <p className="text-foreground-secondary">
            This software operates strictly as a frontend-only commercial demonstration. All customer accounts, prices, tax figures,
            and equipment conditions are fictional. No live cameras, remote streams, credentials, GPS tracking, payment gateways,
            or external messaging services are connected.
          </p>
        </div>

        <div className="pt-2 border-t flex items-center justify-between">
          <DeveloperCredit />
          <span className="text-[11px] text-muted">React · TypeScript · Vite · Tailwind · Dexie.js</span>
        </div>
      </div>
    </div>
  );
};
