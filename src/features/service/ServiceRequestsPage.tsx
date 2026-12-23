import React, { useMemo, useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import type { ColumnDef } from '@tanstack/react-table';
import { Plus, Wrench } from 'lucide-react';
import { toast } from 'sonner';
import { db, logActivity, nextRefNumber } from '@/database/db';
import { useAppStore } from '@/stores/useAppStore';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable } from '@/components/tables/DataTable';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Modal } from '@/components/common/Modal';
import { formatDate, nowISO } from '@/utils/format';
import { createId } from '@/utils/id';
import type { PriorityLevel, ServiceRequest, ServiceRequestCategory, ServiceRequestStatus } from '@/types/entities';
import { ROLES } from '@/config/roles';

const SR_CATS: ServiceRequestCategory[] = [
  'Equipment not functioning as reported by customer', 'Recording issue reported by customer',
  'Display issue', 'Power supply complaint', 'Connectivity complaint', 'Storage-related complaint',
  'Physical equipment damage', 'Preventive maintenance request', 'Equipment replacement request', 'General technical assistance',
];

export const ServiceRequestsPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const branchId = useAppStore((s) => s.activeBranchId);
  const roleId = useAppStore((s) => s.activeRoleId);
  const userName = useAppStore((s) => s.activeUserName);
  const [statusFilter, setStatusFilter] = useState('all');
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<ServiceRequest | null>(null);
  const [form, setForm] = useState({ customerId: '', siteId: '', assetId: '', category: SR_CATS[0], priority: 'Normal' as PriorityLevel, reportedIssue: '' });

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      setOpen(true);
      searchParams.delete('new');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const data = useLiveQuery(async () => {
    const [tickets, customers, sites, assets, amcs] = await Promise.all([
      db.serviceRequests.orderBy('createdAt').reverse().toArray(),
      db.customers.toArray(),
      db.customerSites.toArray(),
      db.installedAssets.toArray(),
      db.amcContracts.toArray(),
    ]);
    return { tickets, customers, sites, assets, amcs };
  }, []);

  const rows = useMemo(() => {
    if (!data) return [];
    const cusMap = new Map(data.customers.map((c) => [c.id, c.displayName]));
    return data.tickets
      .filter((t) => (branchId === 'all' || t.branchId === branchId) && (statusFilter === 'all' || t.status === statusFilter))
      .map((t) => ({ ...t, customerName: cusMap.get(t.customerId) || 'Customer' }));
  }, [data, branchId, statusFilter]);

  const sites = useMemo(() => (data?.sites || []).filter((s) => s.customerId === form.customerId), [data?.sites, form.customerId]);
  const assets = useMemo(() => (data?.assets || []).filter((a) => a.customerId === form.customerId), [data?.assets, form.customerId]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.customerId || !form.reportedIssue.trim()) return;
    const cus = data?.customers.find((c) => c.id === form.customerId);
    const asset = data?.assets.find((a) => a.id === form.assetId);
    const amc = data?.amcs.find((a) => a.customerId === form.customerId && (a.status === 'Active' || a.status === 'Expiring Soon'));
    const ref = await nextRefNumber('service');
    const now = nowISO();
    await db.serviceRequests.add({
      id: createId('srv'),
      ref,
      customerId: form.customerId,
      siteId: form.siteId || sites[0]?.id || 'site-1',
      branchId: cus?.branchId || 'br-cbe',
      assetId: form.assetId || undefined,
      category: form.category,
      reportedIssue: form.reportedIssue.trim(),
      priority: form.priority,
      receivedAt: now,
      coordinatorId: 'emp-8',
      warrantyCovered: asset ? new Date(asset.warrantyExpiryDate) > new Date() : false,
      amcCovered: !!amc,
      amcContractId: amc?.id,
      estimatedChargePaise: amc ? 0 : 65000,
      internalNotes: '',
      status: 'Open',
      timeline: [{ id: createId('tl'), date: now, label: 'Ticket Logged', note: form.reportedIssue.trim(), by: userName }],
      createdAt: now,
      updatedAt: now,
    });
    await logActivity({ userName, roleLabel: ROLES[roleId].label, actionType: 'Created', module: 'Service Requests', recordRef: ref, description: `Logged service ticket ${ref}` });
    toast.success(`Service ticket ${ref} registered`);
    setOpen(false);
    setForm({ customerId: '', siteId: '', assetId: '', category: SR_CATS[0], priority: 'Normal', reportedIssue: '' });
  };

  const handleStatusChange = async (t: ServiceRequest, status: ServiceRequestStatus) => {
    const now = nowISO();
    const timeline = [...t.timeline, { id: createId('tl'), date: now, label: `Status: ${status}`, note: `Updated by ${userName}`, by: userName }];
    await db.serviceRequests.update(t.id, { status, resolvedAt: status === 'Resolved' ? now : t.resolvedAt, timeline, updatedAt: now });
    setSelected({ ...t, status, timeline });
    toast.success(`Ticket updated to ${status}`);
  };

  const createWorkOrder = async (t: ServiceRequest) => {
    const ref = await nextRefNumber('workOrder');
    const now = nowISO();
    await db.workOrders.add({
      id: createId('wo'), ref, sourceType: 'ServiceRequest', sourceId: t.id, customerId: t.customerId, siteId: t.siteId,
      branchId: t.branchId, assetId: t.assetId, type: 'Corrective Maintenance', scheduledDate: now.slice(0, 10),
      appointmentWindow: '10:00 - 12:00', priority: t.priority, workScope: t.reportedIssue, estimatedMinutes: 90,
      accessConfirmed: false, followUpRequired: false, checklist: [{ id: createId('ck'), label: 'Reported complaint reviewed', completed: false }],
      materialsUsed: [], status: 'Created', createdAt: now, updatedAt: now,
    });
    toast.success(`Work order ${ref} created from ${t.ref}`);
  };

  type Row = ServiceRequest & { customerName: string };
  const columns: ColumnDef<Row>[] = useMemo(() => [
    { accessorKey: 'ref', header: 'Ticket #', cell: ({ row }) => <span className="font-mono-tech text-[12px] font-medium text-primary">{row.original.ref}</span> },
    { accessorKey: 'customerName', header: 'Customer' },
    { accessorKey: 'category', header: 'Category', cell: ({ row }) => <span className="max-w-[200px] truncate block">{row.original.category}</span> },
    { accessorKey: 'priority', header: 'Priority', cell: ({ row }) => <StatusBadge status={row.original.priority} /> },
    { accessorKey: 'receivedAt', header: 'Received', cell: ({ row }) => formatDate(row.original.receivedAt) },
    { accessorKey: 'amcCovered', header: 'Coverage', cell: ({ row }) => <span className="text-[11.5px]">{row.original.amcCovered ? 'AMC' : row.original.warrantyCovered ? 'Warranty' : 'Chargeable'}</span> },
    { accessorKey: 'status', header: 'Status', cell: ({ row }) => <StatusBadge status={row.original.status} /> },
  ], []);

  return (
    <div>
      <PageHeader
        title="Service Requests"
        description="Track customer service complaints, contract coverage, and work order generation."
        actions={
          <button type="button" onClick={() => setOpen(true)} className="inline-flex h-9 items-center gap-1.5 rounded-sm bg-primary px-3 text-[13px] font-medium text-white">
            <Plus className="h-4 w-4" /> Register Ticket
          </button>
        }
      />
      <DataTable
        data={rows}
        columns={columns}
        searchPlaceholder="Search ticket #, customer, issue..."
        exportFileName="leo-service-requests"
        onRowClick={(r) => setSelected(r)}
        toolbarExtra={
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="h-8 rounded-sm border bg-background px-2 text-[12px]">
            <option value="all">All Statuses</option>
            {['Open', 'Awaiting Assignment', 'Scheduled', 'In Progress', 'Awaiting Spare Parts', 'Awaiting Customer', 'Resolved', 'Closed', 'Cancelled'].map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        }
      />

      <Modal open={open} onOpenChange={setOpen} title="Register Service Request" size="md">
        <form onSubmit={handleCreate} className="space-y-3 text-[13px]">
          <label className="block space-y-1">
            <span className="text-[12px] font-medium text-foreground-secondary">Customer *</span>
            <select required value={form.customerId} onChange={(e) => setForm({ ...form, customerId: e.target.value, siteId: '', assetId: '' })} className="h-9 w-full rounded-sm border bg-background px-2.5">
              <option value="">Select customer...</option>
              {data?.customers.map((c) => <option key={c.id} value={c.id}>{c.displayName}</option>)}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="text-[12px] font-medium text-foreground-secondary">Site</span>
              <select value={form.siteId} onChange={(e) => setForm({ ...form, siteId: e.target.value })} className="h-9 w-full rounded-sm border bg-background px-2.5">
                <option value="">Default site</option>
                {sites.map((s) => <option key={s.id} value={s.id}>{s.siteName}</option>)}
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-[12px] font-medium text-foreground-secondary">Related Equipment</span>
              <select value={form.assetId} onChange={(e) => setForm({ ...form, assetId: e.target.value })} className="h-9 w-full rounded-sm border bg-background px-2.5">
                <option value="">None / General</option>
                {assets.map((a) => <option key={a.id} value={a.id}>{a.serialNumber} — {a.model}</option>)}
              </select>
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="text-[12px] font-medium text-foreground-secondary">Category</span>
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as ServiceRequestCategory })} className="h-9 w-full rounded-sm border bg-background px-2.5">
                {SR_CATS.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-[12px] font-medium text-foreground-secondary">Priority</span>
              <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value as PriorityLevel })} className="h-9 w-full rounded-sm border bg-background px-2.5">
                {['Low', 'Normal', 'High', 'Critical'].map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </label>
          </div>
          <label className="block space-y-1">
            <span className="text-[12px] font-medium text-foreground-secondary">Reported Issue *</span>
            <textarea required rows={3} value={form.reportedIssue} onChange={(e) => setForm({ ...form, reportedIssue: e.target.value })} className="w-full rounded-sm border bg-background px-2.5 py-1.5" />
          </label>
          <div className="flex justify-end gap-2 pt-2 border-t">
            <button type="button" onClick={() => setOpen(false)} className="h-9 rounded-sm border px-3">Cancel</button>
            <button type="submit" className="h-9 rounded-sm bg-primary px-4 font-medium text-white">Save Ticket</button>
          </div>
        </form>
      </Modal>

      <Modal open={!!selected} onOpenChange={(o) => !o && setSelected(null)} title={selected ? `${selected.ref} — Service Request` : 'Ticket'} size="lg">
        {selected && (
          <div className="space-y-4 text-[13px]">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b">
              <div className="flex items-center gap-2"><StatusBadge status={selected.status} /><StatusBadge status={selected.priority} /></div>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => createWorkOrder(selected)} className="inline-flex h-8 items-center gap-1 rounded-sm border px-2.5 text-[12px] font-medium hover:bg-surface-secondary"><Wrench className="h-3.5 w-3.5 text-primary" /> Create Work Order</button>
                {selected.status !== 'Resolved' && (
                  <button type="button" onClick={() => handleStatusChange(selected, 'Resolved')} className="h-8 rounded-sm bg-success px-3 text-[12px] font-medium text-white">Mark Resolved</button>
                )}
              </div>
            </div>
            <p><strong>Category:</strong> {selected.category}</p>
            <p><strong>Reported Issue:</strong> {selected.reportedIssue}</p>
            <p className="text-[12px] text-muted">Coverage is indicative from local AMC/warranty records.</p>
            <div className="border-t pt-3 space-y-1.5">
              <p className="font-semibold">Status Timeline</p>
              {selected.timeline.map((ev) => (
                <div key={ev.id} className="rounded bg-surface-secondary/60 px-2.5 py-1.5 text-[12px]">
                  <span className="font-medium">{ev.label}</span> — {ev.note} <span className="text-muted">({formatDate(ev.date)} · {ev.by})</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
