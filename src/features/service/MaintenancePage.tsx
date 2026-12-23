import React, { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import type { ColumnDef } from '@tanstack/react-table';
import { CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';
import { db, nextRefNumber } from '@/database/db';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable } from '@/components/tables/DataTable';
import { StatusBadge } from '@/components/common/StatusBadge';
import { formatDate, nowISO } from '@/utils/format';
import { getNextMaintenanceDate } from '@/domain/calculations';
import { createId } from '@/utils/id';
import type { MaintenanceOccurrence } from '@/types/entities';

export const MaintenancePage: React.FC = () => {
  const [statusFilter, setStatusFilter] = useState('all');
  const data = useLiveQuery(async () => {
    const [occurrences, customers, sites, employees] = await Promise.all([
      db.maintenanceOccurrences.orderBy('dueDate').toArray(),
      db.customers.toArray(),
      db.customerSites.toArray(),
      db.employees.toArray(),
    ]);
    return { occurrences, customers, sites, employees };
  }, []);

  const rows = useMemo(() => {
    if (!data) return [];
    const cusMap = new Map(data.customers.map((c) => [c.id, c.displayName]));
    const siteMap = new Map(data.sites.map((s) => [s.id, s.siteName]));
    const empMap = new Map(data.employees.map((e) => [e.id, e.fullName]));
    return data.occurrences
      .filter((m) => statusFilter === 'all' || m.status === statusFilter)
      .map((m) => ({
        ...m,
        customerName: cusMap.get(m.customerId) || 'Customer',
        siteName: siteMap.get(m.siteId) || 'Site',
        techName: empMap.get(m.assignedTechnicianId || '') || 'Unassigned',
      }));
  }, [data, statusFilter]);

  const completeAndScheduleNext = async (occ: MaintenanceOccurrence) => {
    const now = nowISO();
    const today = now.slice(0, 10);
    const nextDue = getNextMaintenanceDate(today, occ.frequency, occ.customDays);
    const nextRef = await nextRefNumber('maintenance');
    await db.transaction('rw', [db.maintenanceOccurrences, db.amcContracts], async () => {
      await db.maintenanceOccurrences.update(occ.id, { status: 'Completed', completedDate: today, updatedAt: now });
      await db.maintenanceOccurrences.add({
        id: createId('pm'),
        ref: nextRef,
        customerId: occ.customerId,
        siteId: occ.siteId,
        branchId: occ.branchId,
        amcContractId: occ.amcContractId,
        frequency: occ.frequency,
        dueDate: nextDue,
        assignedTechnicianId: occ.assignedTechnicianId,
        coveredAssetIds: occ.coveredAssetIds,
        notes: 'Auto-scheduled next recurrence after completion.',
        status: 'Upcoming',
        createdAt: now,
        updatedAt: now,
      });
      if (occ.amcContractId) {
        const amc = await db.amcContracts.get(occ.amcContractId);
        if (amc) {
          await db.amcContracts.update(amc.id, { completedVisits: amc.completedVisits + 1, updatedAt: now });
        }
      }
    });
    toast.success(`Completed ${occ.ref}. Next visit scheduled for ${formatDate(nextDue)}`);
  };

  type Row = MaintenanceOccurrence & { customerName: string; siteName: string; techName: string };
  const columns: ColumnDef<Row>[] = useMemo(() => [
    { accessorKey: 'ref', header: 'PM #', cell: ({ row }) => <span className="font-mono-tech text-[12px] font-medium text-primary">{row.original.ref}</span> },
    { accessorKey: 'customerName', header: 'Customer' },
    { accessorKey: 'frequency', header: 'Frequency' },
    { accessorKey: 'dueDate', header: 'Due Date', cell: ({ row }) => formatDate(row.original.dueDate) },
    { accessorKey: 'techName', header: 'Technician' },
    { accessorKey: 'status', header: 'Status', cell: ({ row }) => <StatusBadge status={row.original.status} /> },
    {
      id: 'actions',
      header: 'Action',
      cell: ({ row }) =>
        row.original.status !== 'Completed' ? (
          <button type="button" onClick={(e) => { e.stopPropagation(); completeAndScheduleNext(row.original); }} className="inline-flex h-7 items-center gap-1 rounded-sm border px-2 text-[11px] font-medium text-success hover:bg-success-soft">
            <CheckCircle2 className="h-3 w-3" /> Complete
          </button>
        ) : <span className="text-[11px] text-muted">Done</span>,
    },
  ], []);

  return (
    <div>
      <PageHeader title="Preventive Maintenance Schedule" description="Automated recurring maintenance occurrences linked to AMC contracts." />
      <DataTable
        data={rows}
        columns={columns}
        searchPlaceholder="Search PM #, customer..."
        exportFileName="leo-maintenance-schedule"
        toolbarExtra={
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="h-8 rounded-sm border bg-background px-2 text-[12px]">
            <option value="all">All Statuses</option>
            {['Upcoming', 'Due', 'Scheduled', 'In Progress', 'Completed', 'Overdue', 'Skipped'].map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        }
      />
    </div>
  );
};
