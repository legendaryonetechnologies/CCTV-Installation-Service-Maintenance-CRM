import React, { useMemo, useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import type { ColumnDef } from '@tanstack/react-table';
import { Download, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { db, logActivity, nextRefNumber } from '@/database/db';
import { useAppStore } from '@/stores/useAppStore';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable } from '@/components/tables/DataTable';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Modal } from '@/components/common/Modal';
import { formatDate, formatINR, nowISO, rupeesToPaise } from '@/utils/format';
import { generateInvoicePDF } from '@/utils/exports';
import { createId } from '@/utils/id';
import {
  deriveInvoiceStatus,
  getAgingBucket,
  getInvoiceOutstandingPaise,
  getOverdueDays,
  getProjectConsumedMaterialCostPaise,
} from '@/domain/calculations';
import type { CustomerPayment, Expense, ExpenseCategory, Invoice, PaymentMethod } from '@/types/entities';
import { ROLES } from '@/config/roles';

export const InvoicesPage: React.FC = () => {
  const branchId = useAppStore((s) => s.activeBranchId);
  const [statusFilter, setStatusFilter] = useState('all');

  const data = useLiveQuery(async () => {
    const [invoices, customers, settings] = await Promise.all([
      db.invoices.orderBy('createdAt').reverse().toArray(),
      db.customers.toArray(),
      db.settings.get('default'),
    ]);
    return { invoices, customers, settings };
  }, []);

  const rows = useMemo(() => {
    if (!data) return [];
    const cusMap = new Map(data.customers.map((c) => [c.id, c]));
    return data.invoices
      .map((i) => ({
        ...i,
        derivedStatus: deriveInvoiceStatus(i),
        balancePaise: getInvoiceOutstandingPaise(i),
        customerName: cusMap.get(i.customerId)?.displayName || 'Customer',
        customerObj: cusMap.get(i.customerId),
      }))
      .filter((i) => (branchId === 'all' || i.branchId === branchId) && (statusFilter === 'all' || i.derivedStatus === statusFilter));
  }, [data, branchId, statusFilter]);

  type Row = Invoice & { derivedStatus: Invoice['status']; balancePaise: number; customerName: string; customerObj: typeof data extends undefined ? never : NonNullable<typeof data>['customers'][number] | undefined };
  const columns: ColumnDef<Row>[] = useMemo(() => [
    { accessorKey: 'ref', header: 'Invoice #', cell: ({ row }) => <span className="font-mono-tech text-[12px] font-medium text-primary">{row.original.ref}</span> },
    { accessorKey: 'customerName', header: 'Customer' },
    { accessorKey: 'sourceType', header: 'Source' },
    { accessorKey: 'invoiceDate', header: 'Invoice Date', cell: ({ row }) => formatDate(row.original.invoiceDate) },
    { accessorKey: 'dueDate', header: 'Due Date', cell: ({ row }) => formatDate(row.original.dueDate) },
    { accessorKey: 'grandTotalPaise', header: 'Total', cell: ({ row }) => <span className="tabular-nums font-medium">{formatINR(row.original.grandTotalPaise)}</span> },
    { accessorKey: 'paidAmountPaise', header: 'Received', cell: ({ row }) => <span className="tabular-nums text-success">{formatINR(row.original.paidAmountPaise)}</span> },
    { accessorKey: 'balancePaise', header: 'Balance', cell: ({ row }) => <span className={`tabular-nums font-semibold ${row.original.balancePaise > 0 ? 'text-critical' : 'text-success'}`}>{formatINR(row.original.balancePaise)}</span> },
    { accessorKey: 'derivedStatus', header: 'Status', cell: ({ row }) => <StatusBadge status={row.original.derivedStatus} /> },
    {
      id: 'actions',
      header: 'PDF',
      cell: ({ row }) => data?.settings ? (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            generateInvoicePDF(row.original, row.original.customerObj, data.settings!);
            toast.success(`Downloaded ${row.original.ref}.pdf`);
          }}
          className="inline-flex h-7 items-center gap-1 rounded-sm border px-2 text-[11px] font-medium hover:bg-surface-secondary"
        >
          <Download className="h-3 w-3" /> PDF
        </button>
      ) : null,
    },
  ], [data?.settings]);

  return (
    <div>
      <PageHeader
        title="Invoices"
        description="Manage equipment sales, installation, service, and AMC invoices with printable A4 PDF exports."
      />
      <DataTable
        data={rows}
        columns={columns}
        searchPlaceholder="Search invoice #, customer..."
        exportFileName="leo-invoices"
        toolbarExtra={
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="h-8 rounded-sm border bg-background px-2 text-[12px]">
            <option value="all">All Statuses</option>
            {['Draft', 'Unpaid', 'Partially Paid', 'Paid', 'Overdue', 'Voided'].map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        }
      />
    </div>
  );
};

export const PaymentsPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const roleId = useAppStore((s) => s.activeRoleId);
  const userName = useAppStore((s) => s.activeUserName);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ customerId: '', invoiceId: '', amount: 0, method: 'UPI' as PaymentMethod, transactionRef: '' });

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      setOpen(true);
      searchParams.delete('new');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const data = useLiveQuery(async () => {
    const [payments, customers, invoices] = await Promise.all([
      db.customerPayments.orderBy('createdAt').reverse().toArray(),
      db.customers.toArray(),
      db.invoices.toArray(),
    ]);
    return { payments, customers, invoices };
  }, []);

  const rows = useMemo(() => {
    if (!data) return [];
    const cusMap = new Map(data.customers.map((c) => [c.id, c.displayName]));
    return data.payments.map((p) => ({ ...p, customerName: cusMap.get(p.customerId) || 'Customer' }));
  }, [data]);

  const openInvoices = useMemo(() => {
    if (!data || !form.customerId) return [];
    return data.invoices.filter((i) => i.customerId === form.customerId && getInvoiceOutstandingPaise(i) > 0);
  }, [data, form.customerId]);

  const handleRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.customerId || Number(form.amount) <= 0) return;
    const amtPaise = rupeesToPaise(Number(form.amount));
    const inv = form.invoiceId ? data?.invoices.find((i) => i.id === form.invoiceId) : undefined;
    if (inv && amtPaise > getInvoiceOutstandingPaise(inv)) {
      toast.error('Payment amount exceeds remaining invoice balance.');
      return;
    }
    const cus = data?.customers.find((c) => c.id === form.customerId);
    const ref = await nextRefNumber('payment');
    const now = nowISO();
    await db.transaction('rw', [db.customerPayments, db.invoices], async () => {
      await db.customerPayments.add({
        id: createId('pay'), ref, customerId: form.customerId, branchId: cus?.branchId || 'br-cbe',
        paymentDate: now.slice(0, 10), amountPaise: amtPaise, method: form.method,
        transactionRef: form.transactionRef.trim() || `DEMO-${Date.now().toString().slice(-6)}`,
        allocations: inv ? [{ invoiceId: inv.id, amountPaise: amtPaise }] : [],
        unallocatedPaise: inv ? 0 : amtPaise, notes: 'Simulated customer payment.',
        recordedBy: userName, createdAt: now, updatedAt: now,
      });
      if (inv) {
        const nextPaid = inv.paidAmountPaise + amtPaise;
        const nextInv: Invoice = { ...inv, paidAmountPaise: nextPaid };
        await db.invoices.update(inv.id, { paidAmountPaise: nextPaid, status: deriveInvoiceStatus(nextInv), updatedAt: now });
      }
    });
    await logActivity({ userName, roleLabel: ROLES[roleId].label, actionType: 'Payment', module: 'Payments', recordRef: ref, description: `Recorded ${formatINR(amtPaise)} payment from ${cus?.displayName || 'Customer'}` });
    toast.success(`Payment ${ref} recorded`);
    setOpen(false);
    setForm({ customerId: '', invoiceId: '', amount: 0, method: 'UPI', transactionRef: '' });
  };

  type Row = CustomerPayment & { customerName: string };
  const columns: ColumnDef<Row>[] = useMemo(() => [
    { accessorKey: 'ref', header: 'Receipt #', cell: ({ row }) => <span className="font-mono-tech text-[12px] font-medium text-primary">{row.original.ref}</span> },
    { accessorKey: 'customerName', header: 'Customer' },
    { accessorKey: 'paymentDate', header: 'Date', cell: ({ row }) => formatDate(row.original.paymentDate) },
    { accessorKey: 'method', header: 'Method' },
    { accessorKey: 'transactionRef', header: 'Ref', cell: ({ row }) => <span className="font-mono-tech text-[12px]">{row.original.transactionRef}</span> },
    { accessorKey: 'amountPaise', header: 'Amount', cell: ({ row }) => <span className="tabular-nums font-semibold text-success">{formatINR(row.original.amountPaise)}</span> },
    { accessorKey: 'recordedBy', header: 'Recorded By' },
  ], []);

  return (
    <div>
      <PageHeader
        title="Customer Payments"
        description="Simulated payment collection records allocated to customer invoices (no live payment gateway)."
        actions={
          <button type="button" onClick={() => setOpen(true)} className="inline-flex h-9 items-center gap-1.5 rounded-sm bg-primary px-3 text-[13px] font-medium text-white">
            <Plus className="h-4 w-4" /> Record Payment
          </button>
        }
      />
      <DataTable data={rows} columns={columns} searchPlaceholder="Search receipt #, customer, ref..." exportFileName="leo-customer-payments" />

      <Modal open={open} onOpenChange={setOpen} title="Record Simulated Payment" size="md">
        <form onSubmit={handleRecord} className="space-y-3 text-[13px]">
          <label className="block space-y-1">
            <span className="text-[12px] font-medium text-foreground-secondary">Customer *</span>
            <select required value={form.customerId} onChange={(e) => setForm({ ...form, customerId: e.target.value, invoiceId: '' })} className="h-9 w-full rounded-sm border bg-background px-2.5">
              <option value="">Select customer...</option>
              {data?.customers.map((c) => <option key={c.id} value={c.id}>{c.displayName}</option>)}
            </select>
          </label>
          <label className="block space-y-1">
            <span className="text-[12px] font-medium text-foreground-secondary">Allocate to Invoice (Optional)</span>
            <select value={form.invoiceId} onChange={(e) => {
              const inv = openInvoices.find((i) => i.id === e.target.value);
              setForm({ ...form, invoiceId: e.target.value, amount: inv ? Math.round(getInvoiceOutstandingPaise(inv) / 100) : form.amount });
            }} className="h-9 w-full rounded-sm border bg-background px-2.5">
              <option value="">Unallocated / Advance credit</option>
              {openInvoices.map((i) => <option key={i.id} value={i.id}>{i.ref} — Due {formatINR(getInvoiceOutstandingPaise(i))}</option>)}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="text-[12px] font-medium text-foreground-secondary">Amount (₹) *</span>
              <input required type="number" min={1} value={form.amount} onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })} className="h-9 w-full rounded-sm border bg-background px-2.5 tabular-nums" />
            </label>
            <label className="space-y-1">
              <span className="text-[12px] font-medium text-foreground-secondary">Method</span>
              <select value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value as PaymentMethod })} className="h-9 w-full rounded-sm border bg-background px-2.5">
                {['UPI', 'Bank Transfer', 'Cash', 'Cheque', 'Card', 'Other'].map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
            </label>
          </div>
          <label className="block space-y-1">
            <span className="text-[12px] font-medium text-foreground-secondary">Transaction Reference Placeholder</span>
            <input value={form.transactionRef} onChange={(e) => setForm({ ...form, transactionRef: e.target.value })} placeholder="e.g. UPI-DEMO-12345" className="h-9 w-full rounded-sm border bg-background px-2.5" />
          </label>
          <div className="flex justify-end gap-2 pt-2 border-t">
            <button type="button" onClick={() => setOpen(false)} className="h-9 rounded-sm border px-3">Cancel</button>
            <button type="submit" className="h-9 rounded-sm bg-primary px-4 font-medium text-white">Save Payment</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export const CollectionsPage: React.FC = () => {
  const data = useLiveQuery(async () => {
    const [invoices, customers] = await Promise.all([db.invoices.toArray(), db.customers.toArray()]);
    return { invoices, customers };
  }, []);

  const { rows, buckets } = useMemo(() => {
    if (!data) return { rows: [], buckets: {} as Record<string, number> };
    const cusMap = new Map(data.customers.map((c) => [c.id, c.displayName]));
    const b: Record<string, number> = { 'Not Due': 0, '1-30 Days': 0, '31-60 Days': 0, '61-90 Days': 0, '90+ Days': 0 };
    const r = data.invoices
      .map((i) => {
        const balancePaise = getInvoiceOutstandingPaise(i);
        const overdueDays = getOverdueDays(i.dueDate);
        const bucket = getAgingBucket(i.dueDate);
        if (balancePaise > 0) b[bucket] = (b[bucket] || 0) + balancePaise;
        return { ...i, customerName: cusMap.get(i.customerId) || 'Customer', balancePaise, overdueDays, bucket };
      })
      .filter((i) => i.balancePaise > 0)
      .sort((a, c) => c.overdueDays - a.overdueDays);
    return { rows: r, buckets: b };
  }, [data]);

  type Row = Invoice & { customerName: string; balancePaise: number; overdueDays: number; bucket: string };
  const columns: ColumnDef<Row>[] = useMemo(() => [
    { accessorKey: 'ref', header: 'Invoice #', cell: ({ row }) => <span className="font-mono-tech text-[12px] font-medium text-primary">{row.original.ref}</span> },
    { accessorKey: 'customerName', header: 'Customer' },
    { accessorKey: 'dueDate', header: 'Due Date', cell: ({ row }) => formatDate(row.original.dueDate) },
    { accessorKey: 'balancePaise', header: 'Outstanding', cell: ({ row }) => <span className="tabular-nums font-semibold text-critical">{formatINR(row.original.balancePaise)}</span> },
    { accessorKey: 'overdueDays', header: 'Overdue Days', cell: ({ row }) => <span className="tabular-nums">{row.original.overdueDays} d</span> },
    { accessorKey: 'bucket', header: 'Aging Bucket', cell: ({ row }) => <StatusBadge status={row.original.bucket === 'Not Due' ? 'Active' : row.original.overdueDays > 60 ? 'Critical' : 'High'} showIcon={false} /> },
  ], []);

  return (
    <div className="space-y-4">
      <PageHeader title="Outstanding Collections" description="Accounts receivable aging analysis derived from posted invoices and payment allocations." />
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {['Not Due', '1-30 Days', '31-60 Days', '61-90 Days', '90+ Days'].map((k) => (
          <div key={k} className="rounded-lg border bg-surface p-3 shadow-card">
            <p className="text-[11px] font-medium text-muted uppercase">{k}</p>
            <p className={`text-[17px] font-bold tabular-nums mt-0.5 ${k === '90+ Days' ? 'text-critical' : 'text-foreground'}`}>{formatINR(buckets[k] || 0)}</p>
          </div>
        ))}
      </div>
      <DataTable data={rows} columns={columns} searchPlaceholder="Search invoice #, customer..." exportFileName="leo-collections-aging" />
    </div>
  );
};

export const ExpensesPage: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ category: 'Technician Travel' as ExpenseCategory, amount: 850, description: '', projectId: '' });
  const data = useLiveQuery(async () => {
    const [expenses, projects] = await Promise.all([db.expenses.orderBy('expenseDate').reverse().toArray(), db.projects.toArray()]);
    return { expenses, projects };
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const ref = await nextRefNumber('expense');
    const now = nowISO();
    await db.expenses.add({
      id: createId('exp'), ref, expenseDate: now.slice(0, 10), category: form.category,
      amountPaise: rupeesToPaise(Number(form.amount) || 0), branchId: 'br-cbe',
      projectId: form.projectId || undefined, paymentMethod: 'UPI',
      description: form.description || form.category, status: 'Posted', createdAt: now, updatedAt: now,
    });
    toast.success(`Expense ${ref} posted`);
    setOpen(false);
  };

  const columns: ColumnDef<Expense>[] = useMemo(() => [
    { accessorKey: 'ref', header: 'Expense #', cell: ({ row }) => <span className="font-mono-tech text-[12px] font-medium text-primary">{row.original.ref}</span> },
    { accessorKey: 'expenseDate', header: 'Date', cell: ({ row }) => formatDate(row.original.expenseDate) },
    { accessorKey: 'category', header: 'Category' },
    { accessorKey: 'description', header: 'Description', cell: ({ row }) => <span className="max-w-[240px] truncate block">{row.original.description}</span> },
    { accessorKey: 'paymentMethod', header: 'Method' },
    { accessorKey: 'amountPaise', header: 'Amount', cell: ({ row }) => <span className="tabular-nums font-semibold">{formatINR(row.original.amountPaise)}</span> },
    { accessorKey: 'status', header: 'Status', cell: ({ row }) => <StatusBadge status={row.original.status} /> },
  ], []);

  return (
    <div>
      <PageHeader
        title="Expenses"
        description="Track installation labour, travel, and branch operational expenses. Only posted expenses impact profitability."
        actions={
          <button type="button" onClick={() => setOpen(true)} className="inline-flex h-9 items-center gap-1.5 rounded-sm bg-primary px-3 text-[13px] font-medium text-white">
            <Plus className="h-4 w-4" /> Record Expense
          </button>
        }
      />
      <DataTable data={data?.expenses || []} columns={columns} searchPlaceholder="Search expense #, category..." exportFileName="leo-expenses" />
      <Modal open={open} onOpenChange={setOpen} title="Record Expense" size="sm">
        <form onSubmit={handleCreate} className="space-y-3 text-[13px]">
          <label className="block space-y-1">
            <span className="text-[12px] font-medium text-foreground-secondary">Category</span>
            <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as ExpenseCategory })} className="h-9 w-full rounded-sm border bg-background px-2.5">
              {['Installation Labour', 'Technician Travel', 'Transportation', 'Tools and Consumables', 'Warehouse Expenses', 'Office Rent', 'Utilities', 'General Administration'].map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
          <label className="block space-y-1">
            <span className="text-[12px] font-medium text-foreground-secondary">Amount (₹)</span>
            <input type="number" min={1} value={form.amount} onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })} className="h-9 w-full rounded-sm border bg-background px-2.5 tabular-nums" />
          </label>
          <label className="block space-y-1">
            <span className="text-[12px] font-medium text-foreground-secondary">Related Project (Optional)</span>
            <select value={form.projectId} onChange={(e) => setForm({ ...form, projectId: e.target.value })} className="h-9 w-full rounded-sm border bg-background px-2.5">
              <option value="">General branch expense</option>
              {data?.projects.map((p) => <option key={p.id} value={p.id}>{p.ref} — {p.name}</option>)}
            </select>
          </label>
          <label className="block space-y-1">
            <span className="text-[12px] font-medium text-foreground-secondary">Description</span>
            <input required value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="h-9 w-full rounded-sm border bg-background px-2.5" />
          </label>
          <div className="flex justify-end gap-2 pt-2 border-t">
            <button type="button" onClick={() => setOpen(false)} className="h-9 rounded-sm border px-3">Cancel</button>
            <button type="submit" className="h-9 rounded-sm bg-primary px-4 font-medium text-white">Post Expense</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export const ProfitabilityPage: React.FC = () => {
  const data = useLiveQuery(async () => {
    const [projects, expenses, customers] = await Promise.all([db.projects.toArray(), db.expenses.toArray(), db.customers.toArray()]);
    return { projects, expenses, customers };
  }, []);

  const rows = useMemo(() => {
    if (!data) return [];
    const cusMap = new Map(data.customers.map((c) => [c.id, c.displayName]));
    return data.projects.map((p) => {
      const matCost = getProjectConsumedMaterialCostPaise(p);
      const expCost = data.expenses.filter((e) => e.projectId === p.id && e.status === 'Posted').reduce((s, e) => s + e.amountPaise, 0);
      const totalCost = matCost + expCost;
      const contribution = p.contractValuePaise - totalCost;
      const marginPct = p.contractValuePaise > 0 ? Math.round((contribution / p.contractValuePaise) * 100) : 0;
      return { id: p.id, ref: p.ref, name: p.name, customerName: cusMap.get(p.customerId) || 'Customer', contractValuePaise: p.contractValuePaise, matCost, expCost, contribution, marginPct, stage: p.stage };
    });
  }, [data]);

  type Row = (typeof rows)[number];
  const columns: ColumnDef<Row>[] = useMemo(() => [
    { accessorKey: 'ref', header: 'Project ID', cell: ({ row }) => <span className="font-mono-tech text-[12px] text-primary">{row.original.ref}</span> },
    { accessorKey: 'customerName', header: 'Customer' },
    { accessorKey: 'contractValuePaise', header: 'Contract Value', cell: ({ row }) => <span className="tabular-nums font-medium">{formatINR(row.original.contractValuePaise)}</span> },
    { accessorKey: 'matCost', header: 'Material Cost', cell: ({ row }) => <span className="tabular-nums">{formatINR(row.original.matCost)}</span> },
    { accessorKey: 'expCost', header: 'Posted Expenses', cell: ({ row }) => <span className="tabular-nums">{formatINR(row.original.expCost)}</span> },
    { accessorKey: 'contribution', header: 'Gross Contribution', cell: ({ row }) => <span className={`tabular-nums font-semibold ${row.original.contribution >= 0 ? 'text-success' : 'text-critical'}`}>{formatINR(row.original.contribution)}</span> },
    { accessorKey: 'marginPct', header: 'Margin %', cell: ({ row }) => <span className="tabular-nums font-semibold">{row.original.marginPct}%</span> },
    { accessorKey: 'stage', header: 'Stage', cell: ({ row }) => <StatusBadge status={row.original.stage} /> },
  ], []);

  return (
    <div>
      <PageHeader title="Project Profitability" description="Gross contribution calculated strictly from consumed material snapshots and posted project expenses." />
      <DataTable data={rows} columns={columns} searchPlaceholder="Search project ID, customer..." exportFileName="leo-project-profitability" />
    </div>
  );
};
