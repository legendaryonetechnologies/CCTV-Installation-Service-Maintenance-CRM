import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowLeft, MapPin, FolderKanban, Cctv, Receipt, ShieldCheck, Headset } from 'lucide-react';
import { db } from '@/database/db';
import { PageHeader } from '@/components/common/PageHeader';
import { StatusBadge } from '@/components/common/StatusBadge';
import { formatDate, formatINR } from '@/utils/format';
import { getInvoiceOutstandingPaise } from '@/domain/calculations';

export const CustomerDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [tab, setTab] = useState<'overview' | 'sites' | 'projects' | 'assets' | 'tickets' | 'amc' | 'invoices'>('overview');

  const bundle = useLiveQuery(async () => {
    if (!id) return null;
    const [customer, sites, projects, assets, tickets, amcs, invoices] = await Promise.all([
      db.customers.get(id),
      db.customerSites.where('customerId').equals(id).toArray(),
      db.projects.where('customerId').equals(id).toArray(),
      db.installedAssets.where('customerId').equals(id).toArray(),
      db.serviceRequests.where('customerId').equals(id).toArray(),
      db.amcContracts.where('customerId').equals(id).toArray(),
      db.invoices.where('customerId').equals(id).toArray(),
    ]);
    return { customer, sites, projects, assets, tickets, amcs, invoices };
  }, [id]);

  if (!bundle) return <div className="p-6 text-[13px] text-muted">Loading customer profile...</div>;
  if (!bundle.customer) return <div className="p-6 text-[13px] text-muted">Customer record not found.</div>;

  const { customer, sites, projects, assets, tickets, amcs, invoices } = bundle;
  const totalInvoiced = invoices.reduce((s, i) => s + i.grandTotalPaise, 0);
  const outstanding = invoices.reduce((s, i) => s + getInvoiceOutstandingPaise(i), 0);

  const tabs = [
    { key: 'overview', label: 'Overview', icon: MapPin },
    { key: 'sites', label: `Sites (${sites.length})`, icon: MapPin },
    { key: 'projects', label: `Projects (${projects.length})`, icon: FolderKanban },
    { key: 'assets', label: `Equipment (${assets.length})`, icon: Cctv },
    { key: 'tickets', label: `Service (${tickets.length})`, icon: Headset },
    { key: 'amc', label: `AMC (${amcs.length})`, icon: ShieldCheck },
    { key: 'invoices', label: `Invoices (${invoices.length})`, icon: Receipt },
  ] as const;

  return (
    <div className="space-y-4">
      <button type="button" onClick={() => navigate('/customers')} className="inline-flex items-center gap-1 text-[12.5px] font-medium text-muted hover:text-foreground">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Customers
      </button>

      <PageHeader
        title={customer.displayName}
        description={`${customer.ref} · ${customer.category} · ${customer.city}`}
        badge={<StatusBadge status={customer.status} />}
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-lg border bg-surface p-3"><p className="text-[11.5px] text-muted">Customer Sites</p><p className="text-[20px] font-bold tabular-nums">{sites.length}</p></div>
        <div className="rounded-lg border bg-surface p-3"><p className="text-[11.5px] text-muted">Installed Equipment</p><p className="text-[20px] font-bold tabular-nums">{assets.length}</p></div>
        <div className="rounded-lg border bg-surface p-3"><p className="text-[11.5px] text-muted">Total Invoiced</p><p className="text-[20px] font-bold tabular-nums">{formatINR(totalInvoiced)}</p></div>
        <div className="rounded-lg border bg-surface p-3"><p className="text-[11.5px] text-muted">Outstanding Balance</p><p className={`text-[20px] font-bold tabular-nums ${outstanding > 0 ? 'text-critical' : 'text-success'}`}>{formatINR(outstanding)}</p></div>
      </div>

      <div className="flex flex-wrap gap-1 border-b pb-2">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`inline-flex items-center gap-1.5 rounded-sm px-3 py-1.5 text-[12.5px] font-medium transition-colors ${
              tab === t.key ? 'bg-primary text-white' : 'text-foreground-secondary hover:bg-surface-secondary'
            }`}
          >
            <t.icon className="h-3.5 w-3.5" /> {t.label}
          </button>
        ))}
      </div>

      <div className="rounded-lg border bg-surface p-4 text-[13px]">
        {tab === 'overview' && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div><p className="text-[11px] text-muted uppercase">Contact Person</p><p className="font-medium">{customer.contactPerson}</p></div>
            <div><p className="text-[11px] text-muted uppercase">Phone (Placeholder)</p><p className="font-mono-tech">{customer.phone}</p></div>
            <div><p className="text-[11px] text-muted uppercase">Email</p><p>{customer.email}</p></div>
            <div className="sm:col-span-2"><p className="text-[11px] text-muted uppercase">Billing Address</p><p>{customer.billingAddress}, {customer.city}, {customer.state} {customer.postalCode}</p></div>
            <div><p className="text-[11px] text-muted uppercase">Sample Tax Ref</p><p className="font-mono-tech">{customer.taxRef}</p></div>
          </div>
        )}
        {tab === 'sites' && (
          <div className="divide-y">{sites.map((s) => <div key={s.id} className="py-2.5 flex justify-between"><div><p className="font-medium">{s.siteName}</p><p className="text-[12px] text-muted">{s.ref} · {s.category} · {s.address}</p></div><StatusBadge status={s.status} /></div>)}</div>
        )}
        {tab === 'projects' && (
          <div className="divide-y">{projects.map((p) => <button key={p.id} type="button" onClick={() => navigate(`/projects/${p.id}`)} className="w-full py-2.5 flex justify-between text-left hover:bg-primary-soft/30 px-2 rounded"><div><p className="font-medium text-primary">{p.name}</p><p className="text-[12px] text-muted">{p.ref} · Target {formatDate(p.targetEndDate)}</p></div><StatusBadge status={p.stage} /></button>)}</div>
        )}
        {tab === 'assets' && (
          <div className="divide-y">{assets.map((a) => <div key={a.id} className="py-2 flex justify-between items-center"><div><p className="font-medium">{a.brand} {a.model} <span className="font-mono-tech text-[11.5px] text-muted">({a.serialNumber})</span></p><p className="text-[11.5px] text-muted">{a.ref} · {a.areaLabel} · Warranty exp: {formatDate(a.warrantyExpiryDate)}</p></div><StatusBadge status={a.status} /></div>)}</div>
        )}
        {tab === 'tickets' && (
          <div className="divide-y">{tickets.map((t) => <div key={t.id} className="py-2 flex justify-between items-center"><div><p className="font-medium">{t.ref} — {t.category}</p><p className="text-[11.5px] text-muted">{t.reportedIssue}</p></div><StatusBadge status={t.status} /></div>)}</div>
        )}
        {tab === 'amc' && (
          <div className="divide-y">{amcs.map((a) => <div key={a.id} className="py-2 flex justify-between items-center"><div><p className="font-medium">{a.ref} — {a.planType}</p><p className="text-[11.5px] text-muted">{formatDate(a.startDate)} to {formatDate(a.endDate)} · Visits {a.completedVisits}/{a.includedVisits}</p></div><StatusBadge status={a.status} /></div>)}</div>
        )}
        {tab === 'invoices' && (
          <div className="divide-y">{invoices.map((i) => <div key={i.id} className="py-2 flex justify-between items-center"><div><p className="font-medium font-mono-tech">{i.ref}</p><p className="text-[11.5px] text-muted">Date {formatDate(i.invoiceDate)} · Due {formatDate(i.dueDate)}</p></div><div className="text-right flex items-center gap-3"><span className="font-semibold tabular-nums">{formatINR(i.grandTotalPaise)}</span><StatusBadge status={i.status} /></div></div>)}</div>
        )}
      </div>
    </div>
  );
};
