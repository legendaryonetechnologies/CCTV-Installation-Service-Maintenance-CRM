import React, { useMemo, useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import type { ColumnDef } from '@tanstack/react-table';
import { Plus, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { db, nextRefNumber } from '@/database/db';
import { useAppStore } from '@/stores/useAppStore';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable } from '@/components/tables/DataTable';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Modal } from '@/components/common/Modal';
import { formatDate, formatINR, nowISO, rupeesToPaise } from '@/utils/format';
import { createId } from '@/utils/id';
import { deriveAMCStatus, getAMCRemainingVisits } from '@/domain/calculations';
import type { AMCContract, AMCPlanType, MaintenanceFrequency } from '@/types/entities';

const PLANS: Array<{ type: AMCPlanType; price: number; visits: number; freq: MaintenanceFrequency }> = [
  { type: 'Basic Care', price: 4999, visits: 2, freq: 'Half-Yearly' },
  { type: 'Professional Care', price: 9999, visits: 4, freq: 'Quarterly' },
  { type: 'Enterprise Care', price: 24999, visits: 6, freq: 'Every Two Months' },
  { type: 'Custom Multi-Site Care', price: 38000, visits: 12, freq: 'Monthly' },
];

export const AMCContractsPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const branchId = useAppStore((s) => s.activeBranchId);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ customerId: '', planType: 'Professional Care' as AMCPlanType, startDate: new Date().toISOString().slice(0, 10), amount: 9999 });

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      setOpen(true);
      searchParams.delete('new');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const data = useLiveQuery(async () => {
    const [contracts, customers, sites, assets] = await Promise.all([
      db.amcContracts.toArray(),
      db.customers.toArray(),
      db.customerSites.toArray(),
      db.installedAssets.toArray(),
    ]);
    return { contracts, customers, sites, assets };
  }, []);

  const rows = useMemo(() => {
    if (!data) return [];
    const cusMap = new Map(data.customers.map((c) => [c.id, c.displayName]));
    return data.contracts
      .filter((c) => branchId === 'all' || c.branchId === branchId)
      .map((c) => ({
        ...c,
        derivedStatus: deriveAMCStatus(c),
        remainingVisits: getAMCRemainingVisits(c),
        customerName: cusMap.get(c.customerId) || 'Customer',
      }));
  }, [data, branchId]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.customerId) return;
    const plan = PLANS.find((p) => p.type === form.planType) || PLANS[1];
    const cus = data?.customers.find((c) => c.id === form.customerId);
    const ref = await nextRefNumber('amc');
    const now = nowISO();
    const start = new Date(form.startDate);
    const end = new Date(start.getTime() + 365 * 86400000).toISOString().slice(0, 10);
    await db.amcContracts.add({
      id: createId('amc'), ref, customerId: form.customerId, branchId: cus?.branchId || 'br-cbe',
      siteIds: (data?.sites || []).filter((s) => s.customerId === form.customerId).map((s) => s.id),
      coveredAssetIds: (data?.assets || []).filter((a) => a.customerId === form.customerId).map((a) => a.id),
      planType: form.planType, startDate: form.startDate, endDate: end, frequency: plan.freq,
      includedVisits: plan.visits, completedVisits: 0, responseTargetHours: 24,
      labourCovered: plan.type !== 'Basic Care', partsCovered: plan.type === 'Enterprise Care',
      exclusions: 'Physical damage & external surge damage excluded.',
      contractAmountPaise: rupeesToPaise(Number(form.amount) || plan.price), billingFrequency: 'Annual',
      paymentTerms: 'Net 15', renewalReminderDays: 30, coordinatorId: 'emp-9',
      notes: 'Illustrative demonstration AMC contract.', status: 'Active', createdAt: now, updatedAt: now,
    });
    toast.success(`AMC contract ${ref} created`);
    setOpen(false);
  };

  const handleRenew = async (c: AMCContract) => {
    const newRef = await nextRefNumber('amc');
    const now = nowISO();
    const newId = createId('amc');
    const start = new Date(Date.now()).toISOString().slice(0, 10);
    const end = new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10);
    await db.transaction('rw', db.amcContracts, async () => {
      await db.amcContracts.add({
        ...c, id: newId, ref: newRef, startDate: start, endDate: end, completedVisits: 0,
        previousContractId: c.id, renewedContractId: undefined, status: 'Active', createdAt: now, updatedAt: now,
      });
      await db.amcContracts.update(c.id, { status: 'Renewed', renewedContractId: newId, updatedAt: now });
    });
    toast.success(`Renewed ${c.ref} → ${newRef}`);
  };

  type Row = AMCContract & { derivedStatus: AMCContract['status']; remainingVisits: number; customerName: string };
  const columns: ColumnDef<Row>[] = useMemo(() => [
    { accessorKey: 'ref', header: 'Contract #', cell: ({ row }) => <span className="font-mono-tech text-[12px] font-medium text-primary">{row.original.ref}</span> },
    { accessorKey: 'customerName', header: 'Customer' },
    { accessorKey: 'planType', header: 'Plan' },
    { accessorKey: 'endDate', header: 'Expiry', cell: ({ row }) => formatDate(row.original.endDate) },
    { id: 'visits', header: 'Visits', cell: ({ row }) => <span className="tabular-nums">{row.original.completedVisits}/{row.original.includedVisits} ({row.original.remainingVisits} left)</span> },
    { accessorKey: 'contractAmountPaise', header: 'Value', cell: ({ row }) => <span className="tabular-nums font-medium">{formatINR(row.original.contractAmountPaise)}</span> },
    { accessorKey: 'derivedStatus', header: 'Status', cell: ({ row }) => <StatusBadge status={row.original.derivedStatus} /> },
    {
      id: 'actions',
      header: 'Action',
      cell: ({ row }) =>
        ['Expiring Soon', 'Expired'].includes(row.original.derivedStatus) ? (
          <button type="button" onClick={(e) => { e.stopPropagation(); handleRenew(row.original); }} className="inline-flex h-7 items-center gap-1 rounded-sm border px-2 text-[11px] font-medium text-primary hover:bg-primary-soft">
            <RefreshCw className="h-3 w-3" /> Renew
          </button>
        ) : null,
    },
  ], []);

  return (
    <div>
      <PageHeader
        title="AMC Contracts"
        description="Annual Maintenance Contracts with visit allowance tracking and linked renewals. Sample demonstration pricing."
        actions={
          <button type="button" onClick={() => setOpen(true)} className="inline-flex h-9 items-center gap-1.5 rounded-sm bg-primary px-3 text-[13px] font-medium text-white">
            <Plus className="h-4 w-4" /> New AMC Contract
          </button>
        }
      />
      <DataTable data={rows} columns={columns} searchPlaceholder="Search contract #, customer, plan..." exportFileName="leo-amc-contracts" />

      <Modal open={open} onOpenChange={setOpen} title="Create AMC Contract" size="md">
        <form onSubmit={handleCreate} className="space-y-3 text-[13px]">
          <label className="block space-y-1">
            <span className="text-[12px] font-medium text-foreground-secondary">Customer *</span>
            <select required value={form.customerId} onChange={(e) => setForm({ ...form, customerId: e.target.value })} className="h-9 w-full rounded-sm border bg-background px-2.5">
              <option value="">Select customer...</option>
              {data?.customers.map((c) => <option key={c.id} value={c.id}>{c.displayName}</option>)}
            </select>
          </label>
          <label className="block space-y-1">
            <span className="text-[12px] font-medium text-foreground-secondary">AMC Plan</span>
            <select
              value={form.planType}
              onChange={(e) => {
                const p = PLANS.find((x) => x.type === e.target.value);
                setForm({ ...form, planType: e.target.value as AMCPlanType, amount: p?.price || 9999 });
              }}
              className="h-9 w-full rounded-sm border bg-background px-2.5"
            >
              {PLANS.map((p) => <option key={p.type} value={p.type}>{p.type} — ₹{p.price.toLocaleString('en-IN')}/yr ({p.visits} visits)</option>)}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="text-[12px] font-medium text-foreground-secondary">Start Date</span>
              <input type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} className="h-9 w-full rounded-sm border bg-background px-2.5" />
            </label>
            <label className="space-y-1">
              <span className="text-[12px] font-medium text-foreground-secondary">Annual Amount (₹)</span>
              <input type="number" min={0} value={form.amount} onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })} className="h-9 w-full rounded-sm border bg-background px-2.5 tabular-nums" />
            </label>
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t">
            <button type="button" onClick={() => setOpen(false)} className="h-9 rounded-sm border px-3">Cancel</button>
            <button type="submit" className="h-9 rounded-sm bg-primary px-4 font-medium text-white">Activate Contract</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
