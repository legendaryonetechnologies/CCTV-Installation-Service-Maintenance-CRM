import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import type { ColumnDef } from '@tanstack/react-table';
import { Plus } from 'lucide-react';
import { toast } from 'sonner';
import { db, logActivity, nextRefNumber } from '@/database/db';
import { useAppStore } from '@/stores/useAppStore';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable } from '@/components/tables/DataTable';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Modal } from '@/components/common/Modal';
import { formatINR, nowISO } from '@/utils/format';
import { createId } from '@/utils/id';
import { getInvoiceOutstandingPaise } from '@/domain/calculations';
import type { Customer, CustomerCategory } from '@/types/entities';
import { ROLES } from '@/config/roles';

const CATEGORIES: CustomerCategory[] = [
  'Residential', 'Retail Store', 'Office', 'Commercial Building', 'Factory',
  'Warehouse', 'Educational Institution', 'Hospital', 'Apartment Association', 'Hospitality Business',
];

export const CustomersPage: React.FC = () => {
  const navigate = useNavigate();
  const branchId = useAppStore((s) => s.activeBranchId);
  const roleId = useAppStore((s) => s.activeRoleId);
  const userName = useAppStore((s) => s.activeUserName);
  const [catFilter, setCatFilter] = useState('all');
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    displayName: '',
    contactPerson: '',
    phone: '',
    email: '',
    city: 'Coimbatore',
    category: 'Commercial Building' as CustomerCategory,
    billingAddress: '',
    paymentTerms: 'Net 15',
  });

  const data = useLiveQuery(async () => {
    const [customers, sites, projects, amcs, invoices] = await Promise.all([
      db.customers.toArray(),
      db.customerSites.toArray(),
      db.projects.toArray(),
      db.amcContracts.toArray(),
      db.invoices.toArray(),
    ]);
    return { customers, sites, projects, amcs, invoices };
  }, []);

  const rows = useMemo(() => {
    if (!data) return [];
    return data.customers
      .filter((c) => (branchId === 'all' || c.branchId === branchId) && (catFilter === 'all' || c.category === catFilter))
      .map((c) => ({
        ...c,
        siteCount: data.sites.filter((s) => s.customerId === c.id).length,
        activeProjects: data.projects.filter((p) => p.customerId === c.id && !['Completed', 'Cancelled'].includes(p.stage)).length,
        activeAmcs: data.amcs.filter((a) => a.customerId === c.id && (a.status === 'Active' || a.status === 'Expiring Soon')).length,
        outstandingPaise: data.invoices.filter((i) => i.customerId === c.id).reduce((s, i) => s + getInvoiceOutstandingPaise(i), 0),
      }));
  }, [data, branchId, catFilter]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.displayName.trim()) return;
    const ref = await nextRefNumber('customer');
    const now = nowISO();
    const id = createId('cus');
    const br = branchId !== 'all' ? branchId : 'br-cbe';
    await db.customers.add({
      id,
      ref,
      displayName: form.displayName.trim(),
      companyName: form.displayName.trim(),
      contactPerson: form.contactPerson.trim() || 'Authorized Contact',
      phone: form.phone.trim() || '+91 98XXX XXXXX',
      email: form.email.trim() || 'customer@example.com',
      billingAddress: form.billingAddress.trim() || form.city,
      city: form.city.trim(),
      state: 'Tamil Nadu',
      postalCode: '641001',
      taxRef: 'Sample Tax Ref',
      category: form.category,
      paymentTerms: form.paymentTerms,
      branchId: br,
      assignedExecutiveId: 'emp-3',
      notes: '',
      status: 'Active',
      createdAt: now,
      updatedAt: now,
    });
    await logActivity({ userName, roleLabel: ROLES[roleId].label, actionType: 'Created', module: 'Customers', recordRef: ref, description: `Added customer ${form.displayName}` });
    toast.success(`Customer ${ref} added`);
    setOpen(false);
    setForm({ displayName: '', contactPerson: '', phone: '', email: '', city: 'Coimbatore', category: 'Commercial Building', billingAddress: '', paymentTerms: 'Net 15' });
  };

  type CustomerRow = Customer & { siteCount: number; activeProjects: number; activeAmcs: number; outstandingPaise: number };

  const columns: ColumnDef<CustomerRow>[] = useMemo(() => [
    { accessorKey: 'ref', header: 'Customer ID', cell: ({ row }) => <span className="font-mono-tech text-[12px] font-medium text-primary">{row.original.ref}</span> },
    { accessorKey: 'displayName', header: 'Customer / Business', cell: ({ row }) => <div><p className="font-medium text-foreground">{row.original.displayName}</p><p className="text-[11.5px] text-muted">{row.original.contactPerson}</p></div> },
    { accessorKey: 'category', header: 'Category' },
    { accessorKey: 'city', header: 'City' },
    { accessorKey: 'siteCount', header: 'Sites', cell: ({ row }) => <span className="tabular-nums">{row.original.siteCount}</span> },
    { accessorKey: 'activeProjects', header: 'Active Projects', cell: ({ row }) => <span className="tabular-nums">{row.original.activeProjects}</span> },
    { accessorKey: 'activeAmcs', header: 'AMC', cell: ({ row }) => <span className="tabular-nums">{row.original.activeAmcs}</span> },
    { accessorKey: 'outstandingPaise', header: 'Outstanding', cell: ({ row }) => <span className={`tabular-nums font-medium ${row.original.outstandingPaise > 0 ? 'text-critical' : 'text-success'}`}>{formatINR(row.original.outstandingPaise)}</span> },
    { accessorKey: 'status', header: 'Status', cell: ({ row }) => <StatusBadge status={row.original.status} /> },
  ], []);

  return (
    <div>
      <PageHeader
        title="Customers"
        description="Complete directory of residential, retail, commercial, and industrial CCTV accounts."
        actions={
          <button type="button" onClick={() => setOpen(true)} className="inline-flex h-9 items-center gap-1.5 rounded-sm bg-primary px-3 text-[13px] font-medium text-white hover:opacity-90">
            <Plus className="h-4 w-4" /> Add Customer
          </button>
        }
      />
      <DataTable
        data={rows}
        columns={columns}
        searchPlaceholder="Search customer ID, name, city..."
        exportFileName="leo-customers"
        onRowClick={(c) => navigate(`/customers/${c.id}`)}
        toolbarExtra={
          <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className="h-8 rounded-sm border bg-background px-2 text-[12px]">
            <option value="all">All Categories</option>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        }
      />

      <Modal open={open} onOpenChange={setOpen} title="Add Customer Account" size="md">
        <form onSubmit={handleCreate} className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[13px]">
          <label className="sm:col-span-2 space-y-1">
            <span className="text-[12px] font-medium text-foreground-secondary">Business / Display Name *</span>
            <input required value={form.displayName} onChange={(e) => setForm({ ...form, displayName: e.target.value })} className="h-9 w-full rounded-sm border bg-background px-2.5" />
          </label>
          <label className="space-y-1">
            <span className="text-[12px] font-medium text-foreground-secondary">Contact Person</span>
            <input value={form.contactPerson} onChange={(e) => setForm({ ...form, contactPerson: e.target.value })} className="h-9 w-full rounded-sm border bg-background px-2.5" />
          </label>
          <label className="space-y-1">
            <span className="text-[12px] font-medium text-foreground-secondary">Category</span>
            <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as CustomerCategory })} className="h-9 w-full rounded-sm border bg-background px-2.5">
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-[12px] font-medium text-foreground-secondary">Phone (Placeholder)</span>
            <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="h-9 w-full rounded-sm border bg-background px-2.5" />
          </label>
          <label className="space-y-1">
            <span className="text-[12px] font-medium text-foreground-secondary">Email</span>
            <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="h-9 w-full rounded-sm border bg-background px-2.5" />
          </label>
          <label className="space-y-1">
            <span className="text-[12px] font-medium text-foreground-secondary">City</span>
            <input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="h-9 w-full rounded-sm border bg-background px-2.5" />
          </label>
          <label className="space-y-1">
            <span className="text-[12px] font-medium text-foreground-secondary">Payment Terms</span>
            <select value={form.paymentTerms} onChange={(e) => setForm({ ...form, paymentTerms: e.target.value })} className="h-9 w-full rounded-sm border bg-background px-2.5">
              <option value="Immediate">Immediate</option>
              <option value="Net 15">Net 15</option>
              <option value="Net 30">Net 30</option>
            </select>
          </label>
          <label className="sm:col-span-2 space-y-1">
            <span className="text-[12px] font-medium text-foreground-secondary">Billing Address</span>
            <input value={form.billingAddress} onChange={(e) => setForm({ ...form, billingAddress: e.target.value })} className="h-9 w-full rounded-sm border bg-background px-2.5" />
          </label>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2 border-t">
            <button type="button" onClick={() => setOpen(false)} className="h-9 rounded-sm border px-3">Cancel</button>
            <button type="submit" className="h-9 rounded-sm bg-primary px-4 font-medium text-white">Create Customer</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
