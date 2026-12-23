import React, { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import type { ColumnDef } from '@tanstack/react-table';
import { db } from '@/database/db';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable } from '@/components/tables/DataTable';
import { StatusBadge } from '@/components/common/StatusBadge';
import { formatDate } from '@/utils/format';
import type { RMARequest } from '@/types/entities';

export const RMAPage: React.FC = () => {
  const data = useLiveQuery(async () => {
    const [rmas, customers, products, suppliers] = await Promise.all([
      db.rmaRequests.toArray(),
      db.customers.toArray(),
      db.products.toArray(),
      db.suppliers.toArray(),
    ]);
    return { rmas, customers, products, suppliers };
  }, []);

  const rows = useMemo(() => {
    if (!data) return [];
    const cusMap = new Map(data.customers.map((c) => [c.id, c.displayName]));
    const prodMap = new Map(data.products.map((p) => [p.id, p.name]));
    const supMap = new Map(data.suppliers.map((s) => [s.id, s.name]));
    return data.rmas.map((r) => ({
      ...r,
      customerName: cusMap.get(r.customerId) || 'Customer',
      productName: prodMap.get(r.productId) || 'Product',
      supplierName: supMap.get(r.supplierId || '') || '—',
    }));
  }, [data]);

  type Row = RMARequest & { customerName: string; productName: string; supplierName: string };
  const columns: ColumnDef<Row>[] = useMemo(() => [
    { accessorKey: 'ref', header: 'RMA #', cell: ({ row }) => <span className="font-mono-tech text-[12px] font-medium text-primary">{row.original.ref}</span> },
    { accessorKey: 'originalSerialNumber', header: 'Original SN', cell: ({ row }) => <span className="font-mono-tech text-[12px]">{row.original.originalSerialNumber}</span> },
    { accessorKey: 'productName', header: 'Product' },
    { accessorKey: 'customerName', header: 'Customer' },
    { accessorKey: 'supplierName', header: 'Supplier', cell: ({ row }) => <span className="max-w-[160px] truncate block">{row.original.supplierName}</span> },
    { accessorKey: 'requestedResolution', header: 'Resolution' },
    { accessorKey: 'submittedDate', header: 'Submitted', cell: ({ row }) => formatDate(row.original.submittedDate) },
    { accessorKey: 'status', header: 'Status', cell: ({ row }) => <StatusBadge status={row.original.status} /> },
  ], []);

  return (
    <div>
      <PageHeader title="Replacement & RMA" description="Return Merchandise Authorization workflows preserving original and replacement asset history." />
      <DataTable data={rows} columns={columns} searchPlaceholder="Search RMA #, serial number, customer..." exportFileName="leo-rma" />
    </div>
  );
};
