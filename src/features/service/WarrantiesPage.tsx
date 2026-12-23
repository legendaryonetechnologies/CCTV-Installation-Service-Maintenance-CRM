import React, { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import type { ColumnDef } from '@tanstack/react-table';
import { db } from '@/database/db';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable } from '@/components/tables/DataTable';
import { StatusBadge } from '@/components/common/StatusBadge';
import { formatDate } from '@/utils/format';
import { deriveWarrantyStatus } from '@/domain/calculations';
import type { WarrantyRecord } from '@/types/entities';

export const WarrantiesPage: React.FC = () => {
  const data = useLiveQuery(async () => {
    const [warranties, customers, products] = await Promise.all([
      db.warrantyRecords.toArray(),
      db.customers.toArray(),
      db.products.toArray(),
    ]);
    return { warranties, customers, products };
  }, []);

  const rows = useMemo(() => {
    if (!data) return [];
    const cusMap = new Map(data.customers.map((c) => [c.id, c.displayName]));
    const prodMap = new Map(data.products.map((p) => [p.id, p.name]));
    return data.warranties.map((w) => ({
      ...w,
      customerName: cusMap.get(w.customerId) || 'Customer',
      productName: prodMap.get(w.productId) || 'Product',
      derivedStatus: deriveWarrantyStatus(w),
    }));
  }, [data]);

  type Row = WarrantyRecord & { customerName: string; productName: string; derivedStatus: WarrantyRecord['status'] };
  const columns: ColumnDef<Row>[] = useMemo(() => [
    { accessorKey: 'ref', header: 'Warranty #', cell: ({ row }) => <span className="font-mono-tech text-[12px] font-medium text-primary">{row.original.ref}</span> },
    { accessorKey: 'serialNumber', header: 'Serial Number', cell: ({ row }) => <span className="font-mono-tech text-[12px]">{row.original.serialNumber}</span> },
    { accessorKey: 'productName', header: 'Product' },
    { accessorKey: 'customerName', header: 'Customer' },
    { accessorKey: 'startDate', header: 'Start', cell: ({ row }) => formatDate(row.original.startDate) },
    { accessorKey: 'expiryDate', header: 'Expiry', cell: ({ row }) => formatDate(row.original.expiryDate) },
    { accessorKey: 'derivedStatus', header: 'Status', cell: ({ row }) => <StatusBadge status={row.original.derivedStatus} /> },
  ], []);

  return (
    <div>
      <PageHeader
        title="Warranty Management"
        description="Track warranty validity and claims by serial number. Eligibility based on local records is indicative only."
      />
      <DataTable data={rows} columns={columns} searchPlaceholder="Search warranty #, serial number, customer..." exportFileName="leo-warranties" />
    </div>
  );
};
