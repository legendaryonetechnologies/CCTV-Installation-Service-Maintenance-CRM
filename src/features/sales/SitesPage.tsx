import React, { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import type { ColumnDef } from '@tanstack/react-table';
import { Plus } from 'lucide-react';
import { toast } from 'sonner';
import { db, nextRefNumber } from '@/database/db';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable } from '@/components/tables/DataTable';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Modal } from '@/components/common/Modal';
import { nowISO } from '@/utils/format';
import { createId } from '@/utils/id';
import type { CustomerSite, SiteCategory } from '@/types/entities';

const SITE_CATS: SiteCategory[] = ['Residence', 'Retail showroom', 'Office', 'Factory', 'Warehouse', 'Apartment', 'School', 'Commercial complex'];

export const SitesPage: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ customerId: '', siteName: '', category: 'Office' as SiteCategory, city: 'Coimbatore', address: '', areaCount: 4, areaLabels: 'Reception, Main Floor, Perimeter' });

  const data = useLiveQuery(async () => {
    const [sites, customers, assets] = await Promise.all([
      db.customerSites.toArray(),
      db.customers.toArray(),
      db.installedAssets.toArray(),
    ]);
    return { sites, customers, assets };
  }, []);

  const rows = useMemo(() => {
    if (!data) return [];
    const cusMap = new Map(data.customers.map((c) => [c.id, c.displayName]));
    return data.sites.map((s) => ({
      ...s,
      customerName: cusMap.get(s.customerId) || 'Customer',
      assetCount: data.assets.filter((a) => a.siteId === s.id).length,
    }));
  }, [data]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.customerId || !form.siteName.trim()) return;
    const ref = await nextRefNumber('site');
    const now = nowISO();
    await db.customerSites.add({
      id: createId('site'),
      ref,
      customerId: form.customerId,
      siteName: form.siteName.trim(),
      category: form.category,
      address: form.address.trim() || form.city,
      city: form.city.trim(),
      contactPerson: 'Site Contact',
      phone: '+91 98XXX XXXXX',
      areaCount: Number(form.areaCount) || 2,
      accessArrangements: 'Business hours access',
      preferredServiceHours: '10:00 AM - 05:30 PM',
      existingSystemSummary: 'Recorded manually',
      authorizedWorkScope: 'Authorized CCTV installation & maintenance',
      areaLabels: form.areaLabels.split(',').map((s) => s.trim()).filter(Boolean),
      notes: 'No sensitive credentials stored.',
      status: 'Active',
      createdAt: now,
      updatedAt: now,
    });
    toast.success(`Site ${ref} created`);
    setOpen(false);
    setForm({ customerId: '', siteName: '', category: 'Office', city: 'Coimbatore', address: '', areaCount: 4, areaLabels: 'Reception, Main Floor, Perimeter' });
  };

  type Row = CustomerSite & { customerName: string; assetCount: number };
  const columns: ColumnDef<Row>[] = useMemo(() => [
    { accessorKey: 'ref', header: 'Site ID', cell: ({ row }) => <span className="font-mono-tech text-[12px] font-medium text-primary">{row.original.ref}</span> },
    { accessorKey: 'siteName', header: 'Site Name', cell: ({ row }) => <span className="font-medium">{row.original.siteName}</span> },
    { accessorKey: 'customerName', header: 'Customer' },
    { accessorKey: 'category', header: 'Category' },
    { accessorKey: 'city', header: 'City' },
    { accessorKey: 'areaCount', header: 'Areas' },
    { accessorKey: 'assetCount', header: 'Installed Assets', cell: ({ row }) => <span className="tabular-nums font-medium">{row.original.assetCount}</span> },
    { accessorKey: 'status', header: 'Status', cell: ({ row }) => <StatusBadge status={row.original.status} /> },
  ], []);

  return (
    <div>
      <PageHeader
        title="Customer Sites"
        description="Manage independent installation sites and customer-designated area labels."
        actions={
          <button type="button" onClick={() => setOpen(true)} className="inline-flex h-9 items-center gap-1.5 rounded-sm bg-primary px-3 text-[13px] font-medium text-white hover:opacity-90">
            <Plus className="h-4 w-4" /> Add Site
          </button>
        }
      />
      <DataTable data={rows} columns={columns} searchPlaceholder="Search site, customer, city..." exportFileName="leo-customer-sites" />
      <Modal open={open} onOpenChange={setOpen} title="Add Customer Site" size="md">
        <form onSubmit={handleCreate} className="space-y-3 text-[13px]">
          <label className="block space-y-1">
            <span className="text-[12px] font-medium text-foreground-secondary">Customer *</span>
            <select required value={form.customerId} onChange={(e) => setForm({ ...form, customerId: e.target.value })} className="h-9 w-full rounded-sm border bg-background px-2.5">
              <option value="">Select customer...</option>
              {data?.customers.map((c) => <option key={c.id} value={c.id}>{c.displayName}</option>)}
            </select>
          </label>
          <label className="block space-y-1">
            <span className="text-[12px] font-medium text-foreground-secondary">Site Name *</span>
            <input required value={form.siteName} onChange={(e) => setForm({ ...form, siteName: e.target.value })} className="h-9 w-full rounded-sm border bg-background px-2.5" />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="text-[12px] font-medium text-foreground-secondary">Category</span>
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as SiteCategory })} className="h-9 w-full rounded-sm border bg-background px-2.5">
                {SITE_CATS.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-[12px] font-medium text-foreground-secondary">City</span>
              <input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="h-9 w-full rounded-sm border bg-background px-2.5" />
            </label>
          </div>
          <label className="block space-y-1">
            <span className="text-[12px] font-medium text-foreground-secondary">Area Labels (comma separated)</span>
            <input value={form.areaLabels} onChange={(e) => setForm({ ...form, areaLabels: e.target.value })} className="h-9 w-full rounded-sm border bg-background px-2.5" />
          </label>
          <div className="flex justify-end gap-2 pt-2 border-t">
            <button type="button" onClick={() => setOpen(false)} className="h-9 rounded-sm border px-3">Cancel</button>
            <button type="submit" className="h-9 rounded-sm bg-primary px-4 font-medium text-white">Save Site</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
