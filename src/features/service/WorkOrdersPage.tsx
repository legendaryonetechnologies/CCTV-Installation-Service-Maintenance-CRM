import React, { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import type { ColumnDef } from '@tanstack/react-table';
import { CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';
import { db } from '@/database/db';
import { useAppStore } from '@/stores/useAppStore';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable } from '@/components/tables/DataTable';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Modal } from '@/components/common/Modal';
import { formatDate, nowISO } from '@/utils/format';
import type { WorkOrder, WorkOrderStatus } from '@/types/entities';

export const WorkOrdersPage: React.FC = () => {
  const branchId = useAppStore((s) => s.activeBranchId);
  const [statusFilter, setStatusFilter] = useState('all');
  const [selected, setSelected] = useState<WorkOrder | null>(null);
  const [summary, setSummary] = useState('');

  const data = useLiveQuery(async () => {
    const [workOrders, customers, employees] = await Promise.all([
      db.workOrders.orderBy('createdAt').reverse().toArray(),
      db.customers.toArray(),
      db.employees.toArray(),
    ]);
    return { workOrders, customers, employees };
  }, []);

  const rows = useMemo(() => {
    if (!data) return [];
    const cusMap = new Map(data.customers.map((c) => [c.id, c.displayName]));
    const empMap = new Map(data.employees.map((e) => [e.id, e.fullName]));
    return data.workOrders
      .filter((w) => (branchId === 'all' || w.branchId === branchId) && (statusFilter === 'all' || w.status === statusFilter))
      .map((w) => ({ ...w, customerName: cusMap.get(w.customerId) || 'Customer', techName: empMap.get(w.assignedTechnicianId || '') || 'Unassigned' }));
  }, [data, branchId, statusFilter]);

  const updateStatus = async (wo: WorkOrder, status: WorkOrderStatus) => {
    const now = nowISO();
    await db.workOrders.update(wo.id, {
      status,
      actualEndAt: status === 'Completed' ? now : wo.actualEndAt,
      workPerformedSummary: summary.trim() || wo.workPerformedSummary || 'Completed authorized field checklist.',
      verifiedAt: status === 'Verified' ? now : wo.verifiedAt,
      updatedAt: now,
    });
    setSelected({ ...wo, status });
    setSummary('');
    toast.success(`Work order ${wo.ref} marked ${status}`);
  };

  type Row = WorkOrder & { customerName: string; techName: string };
  const columns: ColumnDef<Row>[] = useMemo(() => [
    { accessorKey: 'ref', header: 'Work Order #', cell: ({ row }) => <span className="font-mono-tech text-[12px] font-medium text-primary">{row.original.ref}</span> },
    { accessorKey: 'customerName', header: 'Customer' },
    { accessorKey: 'type', header: 'Type' },
    { accessorKey: 'techName', header: 'Technician' },
    { accessorKey: 'scheduledDate', header: 'Scheduled', cell: ({ row }) => formatDate(row.original.scheduledDate) },
    { accessorKey: 'priority', header: 'Priority', cell: ({ row }) => <StatusBadge status={row.original.priority} /> },
    { accessorKey: 'status', header: 'Status', cell: ({ row }) => <StatusBadge status={row.original.status} /> },
  ], []);

  return (
    <div>
      <PageHeader title="Work Orders" description="Field assignments generated from installation projects, service requests, and maintenance schedules." />
      <DataTable
        data={rows}
        columns={columns}
        searchPlaceholder="Search WO #, customer, technician..."
        exportFileName="leo-work-orders"
        onRowClick={(r) => setSelected(r)}
        toolbarExtra={
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="h-8 rounded-sm border bg-background px-2 text-[12px]">
            <option value="all">All Statuses</option>
            {['Created', 'Assigned', 'Scheduled', 'In Progress', 'Awaiting Parts', 'Completed', 'Verified', 'Cancelled'].map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        }
      />

      <Modal open={!!selected} onOpenChange={(o) => !o && setSelected(null)} title={selected ? `${selected.ref} — ${selected.type}` : 'Work Order'} size="md">
        {selected && (
          <div className="space-y-3 text-[13px]">
            <div className="flex items-center justify-between pb-2 border-b">
              <StatusBadge status={selected.status} />
              <span className="text-[12px] text-muted">{selected.scheduledDate} · {selected.appointmentWindow}</span>
            </div>
            <p><strong>Scope:</strong> {selected.workScope}</p>
            <label className="block space-y-1">
              <span className="text-[12px] font-medium text-foreground-secondary">Completion Summary / Observations</span>
              <textarea rows={2} value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="Record work performed summary..." className="w-full rounded-sm border bg-background px-2.5 py-1.5" />
            </label>
            <div className="flex justify-end gap-2 pt-2 border-t">
              {selected.status !== 'Completed' && selected.status !== 'Verified' && (
                <button type="button" onClick={() => updateStatus(selected, 'Completed')} className="inline-flex h-8 items-center gap-1 rounded-sm bg-success px-3 text-[12px] font-medium text-white">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Mark Completed
                </button>
              )}
              {selected.status === 'Completed' && (
                <button type="button" onClick={() => updateStatus(selected, 'Verified')} className="h-8 rounded-sm bg-primary px-3 text-[12px] font-medium text-white">
                  Verify Completion
                </button>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
