import React, { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import type { ColumnDef } from '@tanstack/react-table';
import { db } from '@/database/db';
import { useAppStore } from '@/stores/useAppStore';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable } from '@/components/tables/DataTable';
import { StatusBadge } from '@/components/common/StatusBadge';
import { formatDate } from '@/utils/format';
import type { InstalledAsset } from '@/types/entities';

export const InstalledEquipmentPage: React.FC = () => {
  const branchId = useAppStore((s) => s.activeBranchId);
  const [statusFilter, setStatusFilter] = useState('all');

  const data = useLiveQuery(async () => {
    const [assets, customers, sites] = await Promise.all([
      db.installedAssets.toArray(),
      db.customers.toArray(),
      db.customerSites.toArray(),
    ]);
    return { assets, customers, sites };
  }, []);

  const rows = useMemo(() => {
    if (!data) return [];
    const cusMap = new Map(data.customers.map((c) => [c.id, c.displayName]));
    const siteMap = new Map(data.sites.map((s) => [s.id, s.siteName]));
    return data.assets
      .filter((a) => (branchId === 'all' || a.branchId === branchId) && (statusFilter === 'all' || a.status === statusFilter))
      .map((a) => ({ ...a, customerName: cusMap.get(a.customerId) || 'Customer', siteName: siteMap.get(a.siteId) || 'Site' }));
  }, [data, branchId, statusFilter]);

  type Row = InstalledAsset & { customerName: string; siteName: string };
  const columns: ColumnDef<Row>[] = useMemo(() => [
    { accessorKey: 'ref', header: 'Asset ID', cell: ({ row }) => <span className="font-mono-tech text-[12px] font-medium text-primary">{row.original.ref}</span> },
    { accessorKey: 'serialNumber', header: 'Serial Number', cell: ({ row }) => <span className="font-mono-tech text-[12px]">{row.original.serialNumber}</span> },
    { accessorKey: 'model', header: 'Equipment', cell: ({ row }) => <div><p className="font-medium">{row.original.brand} {row.original.model}</p><p className="text-[11px] text-muted">{row.original.category}</p></div> },
    { accessorKey: 'customerName', header: 'Customer' },
    { accessorKey: 'areaLabel', header: 'Area Label' },
    { accessorKey: 'installationDate', header: 'Installed', cell: ({ row }) => formatDate(row.original.installationDate) },
    { accessorKey: 'warrantyExpiryDate', header: 'Warranty Exp.', cell: ({ row }) => formatDate(row.original.warrantyExpiryDate) },
    { accessorKey: 'conditionNote', header: 'Recorded Observation', cell: ({ row }) => <span className="text-[12px] text-foreground-secondary">{row.original.conditionNote}</span> },
    { accessorKey: 'status', header: 'Status', cell: ({ row }) => <StatusBadge status={row.original.status} /> },
  ], []);

  return (
    <div>
      <PageHeader
        title="Installed Equipment Registry"
        description="Serialized customer asset lifecycle records. Conditions reflect manually recorded observations only (no live camera monitoring)."
      />
      <DataTable
        data={rows}
        columns={columns}
        searchPlaceholder="Search asset ID, serial number, model, customer..."
        exportFileName="leo-installed-equipment"
        toolbarExtra={
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="h-8 rounded-sm border bg-background px-2 text-[12px]">
            <option value="all">All Statuses</option>
            {['Installed', 'Under Service', 'Replacement Pending', 'Removed', 'Retired'].map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        }
      />
    </div>
  );
};
