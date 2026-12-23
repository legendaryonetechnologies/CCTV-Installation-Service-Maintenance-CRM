import React, { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import type { ColumnDef } from '@tanstack/react-table';
import { PackageCheck } from 'lucide-react';
import { toast } from 'sonner';
import { db, nextRefNumber } from '@/database/db';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable } from '@/components/tables/DataTable';
import { StatusBadge } from '@/components/common/StatusBadge';
import { formatDate, formatINR, nowISO } from '@/utils/format';
import { createId } from '@/utils/id';
import { calculateWeightedAverageCost, getSupplierPayableOutstandingPaise } from '@/domain/calculations';
import type { GoodsReceipt, PurchaseOrder, PurchaseReturn, Supplier, SupplierPayment } from '@/types/entities';

export const SuppliersPage: React.FC = () => {
  const data = useLiveQuery(async () => {
    const [suppliers, payables] = await Promise.all([db.suppliers.toArray(), db.supplierPayables.toArray()]);
    return { suppliers, payables };
  }, []);

  const rows = useMemo(() => {
    if (!data) return [];
    return data.suppliers.map((s) => ({
      ...s,
      payablePaise: data.payables.filter((p) => p.supplierId === s.id).reduce((sum, p) => sum + getSupplierPayableOutstandingPaise(p), 0),
    }));
  }, [data]);

  type Row = Supplier & { payablePaise: number };
  const columns: ColumnDef<Row>[] = useMemo(() => [
    { accessorKey: 'ref', header: 'Supplier ID', cell: ({ row }) => <span className="font-mono-tech text-[12px] font-medium text-primary">{row.original.ref}</span> },
    { accessorKey: 'name', header: 'Supplier Name', cell: ({ row }) => <span className="font-medium">{row.original.name}</span> },
    { accessorKey: 'contactPerson', header: 'Contact' },
    { accessorKey: 'city', header: 'City' },
    { accessorKey: 'paymentTerms', header: 'Terms' },
    { accessorKey: 'payablePaise', header: 'Outstanding Payable', cell: ({ row }) => <span className="tabular-nums font-medium">{formatINR(row.original.payablePaise)}</span> },
    { accessorKey: 'status', header: 'Status', cell: ({ row }) => <StatusBadge status={row.original.status} /> },
  ], []);

  return (
    <div>
      <PageHeader title="Suppliers" description="Directory of CCTV equipment distributors and preferred suppliers." />
      <DataTable data={rows} columns={columns} searchPlaceholder="Search supplier name, city..." exportFileName="leo-suppliers" />
    </div>
  );
};

export const PurchaseOrdersPage: React.FC = () => {
  const data = useLiveQuery(async () => {
    const [pos, suppliers, warehouses] = await Promise.all([
      db.purchaseOrders.orderBy('createdAt').reverse().toArray(),
      db.suppliers.toArray(),
      db.warehouses.toArray(),
    ]);
    return { pos, suppliers, warehouses };
  }, []);

  const rows = useMemo(() => {
    if (!data) return [];
    const supMap = new Map(data.suppliers.map((s) => [s.id, s.name]));
    const whMap = new Map(data.warehouses.map((w) => [w.id, w.name]));
    return data.pos.map((po) => ({
      ...po,
      supplierName: supMap.get(po.supplierId) || 'Supplier',
      warehouseName: whMap.get(po.warehouseId) || 'Warehouse',
    }));
  }, [data]);

  const receivePO = async (po: PurchaseOrder) => {
    const now = nowISO();
    const grnRef = await nextRefNumber('grn');
    const apRef = await nextRefNumber('supplierPayable');
    const smRef = await nextRefNumber('stockMove');
    const item = po.items[0];
    if (!item) return;
    const qty = Math.max(1, item.orderedQty - item.receivedQty);
    await db.transaction('rw', [db.purchaseOrders, db.goodsReceipts, db.inventoryBalances, db.supplierPayables, db.stockMovements], async () => {
      await db.goodsReceipts.add({
        id: createId('grn'), ref: grnRef, purchaseOrderId: po.id, supplierId: po.supplierId,
        warehouseId: po.warehouseId, receiptDate: now.slice(0, 10), supplierInvoiceRef: `SUP-${po.ref}`,
        items: [{ productId: item.productId, orderedQty: item.orderedQty, previouslyReceivedQty: item.receivedQty, receivedQty: qty, acceptedQty: qty, rejectedQty: 0, unitCostPaise: item.unitCostPaise, serialNumbers: [] }],
        totalAcceptedPaise: qty * item.unitCostPaise, notes: 'Received from Purchase Orders view.', posted: true, createdAt: now, updatedAt: now,
      });
      const bal = await db.inventoryBalances.where('[productId+warehouseId]').equals([item.productId, po.warehouseId]).first();
      if (bal) {
        const newAvg = calculateWeightedAverageCost(bal.onHandQty, bal.avgCostPaise, qty, item.unitCostPaise);
        await db.inventoryBalances.update(bal.id, { onHandQty: bal.onHandQty + qty, avgCostPaise: newAvg, lastMovementAt: now, updatedAt: now });
        await db.stockMovements.add({
          id: createId('sm'), ref: smRef, type: 'Purchase Receipt', productId: item.productId, warehouseId: po.warehouseId,
          qtyChange: qty, unitCostPaise: item.unitCostPaise, previousOnHand: bal.onHandQty, newOnHand: bal.onHandQty + qty,
          sourceRef: grnRef, sourceModule: 'Goods Receipt', notes: `Received against ${po.ref}`, byEmployeeName: 'Purchase Manager', createdAt: now, updatedAt: now,
        });
      }
      await db.supplierPayables.add({
        id: createId('ap'), ref: apRef, supplierId: po.supplierId, purchaseOrderId: po.id,
        invoiceDate: now.slice(0, 10), dueDate: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
        amountPaise: qty * item.unitCostPaise, creditAdjustedPaise: 0, paidAmountPaise: 0, status: 'Unpaid', createdAt: now, updatedAt: now,
      });
      await db.purchaseOrders.update(po.id, {
        status: 'Fully Received',
        items: po.items.map((it, idx) => (idx === 0 ? { ...it, receivedQty: it.orderedQty } : it)),
        updatedAt: now,
      });
    });
    toast.success(`Posted GRN ${grnRef} and updated warehouse stock`);
  };

  type Row = PurchaseOrder & { supplierName: string; warehouseName: string };
  const columns: ColumnDef<Row>[] = useMemo(() => [
    { accessorKey: 'ref', header: 'PO #', cell: ({ row }) => <span className="font-mono-tech text-[12px] font-medium text-primary">{row.original.ref}</span> },
    { accessorKey: 'supplierName', header: 'Supplier', cell: ({ row }) => <span className="max-w-[180px] truncate block">{row.original.supplierName}</span> },
    { accessorKey: 'warehouseName', header: 'Warehouse' },
    { accessorKey: 'orderDate', header: 'Order Date', cell: ({ row }) => formatDate(row.original.orderDate) },
    { accessorKey: 'grandTotalPaise', header: 'Total', cell: ({ row }) => <span className="tabular-nums font-medium">{formatINR(row.original.grandTotalPaise)}</span> },
    { accessorKey: 'status', header: 'Status', cell: ({ row }) => <StatusBadge status={row.original.status} /> },
    {
      id: 'actions',
      header: 'Action',
      cell: ({ row }) => ['Approved', 'Ordered', 'Partially Received'].includes(row.original.status) ? (
        <button type="button" onClick={() => receivePO(row.original)} className="inline-flex h-7 items-center gap-1 rounded-sm bg-primary px-2 text-[11px] font-medium text-white">
          <PackageCheck className="h-3 w-3" /> Receive GRN
        </button>
      ) : null,
    },
  ], []);

  return (
    <div>
      <PageHeader title="Purchase Orders" description="Stock increases only when the corresponding Goods Receipt Note (GRN) is posted." />
      <DataTable data={rows} columns={columns} searchPlaceholder="Search PO #, supplier..." exportFileName="leo-purchase-orders" />
    </div>
  );
};

export const GoodsReceiptsPage: React.FC = () => {
  const data = useLiveQuery(async () => {
    const [grns, suppliers, warehouses] = await Promise.all([db.goodsReceipts.toArray(), db.suppliers.toArray(), db.warehouses.toArray()]);
    return { grns, suppliers, warehouses };
  }, []);

  const rows = useMemo(() => {
    if (!data) return [];
    const supMap = new Map(data.suppliers.map((s) => [s.id, s.name]));
    const whMap = new Map(data.warehouses.map((w) => [w.id, w.name]));
    return data.grns.map((g) => ({ ...g, supplierName: supMap.get(g.supplierId) || 'Supplier', warehouseName: whMap.get(g.warehouseId) || 'Warehouse' }));
  }, [data]);

  type Row = GoodsReceipt & { supplierName: string; warehouseName: string };
  const columns: ColumnDef<Row>[] = useMemo(() => [
    { accessorKey: 'ref', header: 'GRN #', cell: ({ row }) => <span className="font-mono-tech text-[12px] font-medium text-primary">{row.original.ref}</span> },
    { accessorKey: 'supplierInvoiceRef', header: 'Supplier Inv' },
    { accessorKey: 'supplierName', header: 'Supplier' },
    { accessorKey: 'warehouseName', header: 'Warehouse' },
    { accessorKey: 'receiptDate', header: 'Receipt Date', cell: ({ row }) => formatDate(row.original.receiptDate) },
    { accessorKey: 'totalAcceptedPaise', header: 'Accepted Value', cell: ({ row }) => <span className="tabular-nums font-medium">{formatINR(row.original.totalAcceptedPaise)}</span> },
    { accessorKey: 'posted', header: 'Status', cell: ({ row }) => <StatusBadge status={row.original.posted ? 'Posted' : 'Draft'} /> },
  ], []);

  return (
    <div>
      <PageHeader title="Goods Receipts (GRN)" description="Inwarded equipment linked to purchase orders and inventory valuation." />
      <DataTable data={rows} columns={columns} searchPlaceholder="Search GRN #, supplier..." exportFileName="leo-goods-receipts" />
    </div>
  );
};

export const PurchaseReturnsPage: React.FC = () => {
  const data = useLiveQuery(async () => {
    const [returns, suppliers, products] = await Promise.all([db.purchaseReturns.toArray(), db.suppliers.toArray(), db.products.toArray()]);
    return { returns, suppliers, products };
  }, []);

  const rows = useMemo(() => {
    if (!data) return [];
    const supMap = new Map(data.suppliers.map((s) => [s.id, s.name]));
    const prodMap = new Map(data.products.map((p) => [p.id, p.name]));
    return data.returns.map((r) => ({ ...r, supplierName: supMap.get(r.supplierId) || 'Supplier', productName: prodMap.get(r.productId) || 'Product' }));
  }, [data]);

  type Row = PurchaseReturn & { supplierName: string; productName: string };
  const columns: ColumnDef<Row>[] = useMemo(() => [
    { accessorKey: 'ref', header: 'Return #', cell: ({ row }) => <span className="font-mono-tech text-[12px] font-medium text-primary">{row.original.ref}</span> },
    { accessorKey: 'supplierName', header: 'Supplier' },
    { accessorKey: 'productName', header: 'Product' },
    { accessorKey: 'returnQty', header: 'Qty' },
    { accessorKey: 'reason', header: 'Reason' },
    { accessorKey: 'creditAmountPaise', header: 'Credit Amount', cell: ({ row }) => <span className="tabular-nums font-medium">{formatINR(row.original.creditAmountPaise)}</span> },
    { accessorKey: 'status', header: 'Status', cell: ({ row }) => <StatusBadge status={row.original.status} /> },
  ], []);

  return (
    <div>
      <PageHeader title="Purchase Returns" description="Returns of previously received equipment back to suppliers." />
      <DataTable data={rows} columns={columns} searchPlaceholder="Search return #..." exportFileName="leo-purchase-returns" />
    </div>
  );
};

export const SupplierPaymentsPage: React.FC = () => {
  const data = useLiveQuery(async () => {
    const [payments, suppliers] = await Promise.all([db.supplierPayments.toArray(), db.suppliers.toArray()]);
    return { payments, suppliers };
  }, []);

  const rows = useMemo(() => {
    if (!data) return [];
    const supMap = new Map(data.suppliers.map((s) => [s.id, s.name]));
    return data.payments.map((p) => ({ ...p, supplierName: supMap.get(p.supplierId) || 'Supplier' }));
  }, [data]);

  type Row = SupplierPayment & { supplierName: string };
  const columns: ColumnDef<Row>[] = useMemo(() => [
    { accessorKey: 'ref', header: 'Payment #', cell: ({ row }) => <span className="font-mono-tech text-[12px] font-medium text-primary">{row.original.ref}</span> },
    { accessorKey: 'supplierName', header: 'Supplier' },
    { accessorKey: 'paymentDate', header: 'Date', cell: ({ row }) => formatDate(row.original.paymentDate) },
    { accessorKey: 'method', header: 'Method' },
    { accessorKey: 'transactionRef', header: 'Reference', cell: ({ row }) => <span className="font-mono-tech text-[12px]">{row.original.transactionRef}</span> },
    { accessorKey: 'amountPaise', header: 'Amount', cell: ({ row }) => <span className="tabular-nums font-semibold">{formatINR(row.original.amountPaise)}</span> },
  ], []);

  return (
    <div>
      <PageHeader title="Supplier Payments" description="Simulated outgoing payment records allocated against supplier payables." />
      <DataTable data={rows} columns={columns} searchPlaceholder="Search payment #, supplier..." exportFileName="leo-supplier-payments" />
    </div>
  );
};
