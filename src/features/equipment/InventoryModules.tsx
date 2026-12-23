import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import type { ColumnDef } from '@tanstack/react-table';
import JsBarcode from 'jsbarcode';
import { Barcode, Plus, CheckCircle2, Printer } from 'lucide-react';
import { toast } from 'sonner';
import { db, nextRefNumber } from '@/database/db';
import { useAppStore } from '@/stores/useAppStore';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable } from '@/components/tables/DataTable';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Modal } from '@/components/common/Modal';
import { formatDate, formatINR, nowISO, rupeesToPaise } from '@/utils/format';
import { createId } from '@/utils/id';
import { getAvailableQty } from '@/domain/calculations';
import type { InventoryBalance, Product, ProductCategory, SerializedEquipment, StockAdjustment, StockTransfer } from '@/types/entities';

export const ProductsPage: React.FC = () => {
  const [catFilter, setCatFilter] = useState('all');
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: '', sku: '', category: 'IP Cameras' as ProductCategory, brand: 'ShieldMax', model: '', purchasePrice: 2800, sellingPrice: 3950, reorderLevel: 10, warrantyMonths: 24, serialTracked: true });

  const data = useLiveQuery(async () => {
    const [products, balances] = await Promise.all([db.products.toArray(), db.inventoryBalances.toArray()]);
    return { products, balances };
  }, []);

  const rows = useMemo(() => {
    if (!data) return [];
    return data.products
      .filter((p) => catFilter === 'all' || p.category === catFilter)
      .map((p) => ({
        ...p,
        availableQty: data.balances.filter((b) => b.productId === p.id).reduce((s, b) => s + getAvailableQty(b), 0),
      }));
  }, [data, catFilter]);

  const categories = useMemo(() => Array.from(new Set((data?.products || []).map((p) => p.category))).sort(), [data?.products]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.sku.trim()) return;
    const now = nowISO();
    await db.products.add({
      id: createId('prod'), sku: form.sku.trim().toUpperCase(), name: form.name.trim(), category: form.category,
      brand: form.brand, model: form.model || form.sku, description: 'Added via catalogue.', unit: 'Nos',
      purchasePricePaise: rupeesToPaise(form.purchasePrice), sellingPricePaise: rupeesToPaise(form.sellingPrice),
      taxPercent: 18, reorderLevel: Number(form.reorderLevel) || 5, warrantyMonths: Number(form.warrantyMonths) || 12,
      serialTracked: form.serialTracked, isService: false, specs: 'Demonstration product', status: 'Active', createdAt: now, updatedAt: now,
    });
    toast.success(`Product ${form.sku} added`);
    setOpen(false);
  };

  type Row = Product & { availableQty: number };
  const columns: ColumnDef<Row>[] = useMemo(() => [
    { accessorKey: 'sku', header: 'SKU', cell: ({ row }) => <span className="font-mono-tech text-[12px] font-medium text-primary">{row.original.sku}</span> },
    { accessorKey: 'name', header: 'Product Name', cell: ({ row }) => <div><p className="font-medium">{row.original.name}</p><p className="text-[11px] text-muted">{row.original.brand} · {row.original.model}</p></div> },
    { accessorKey: 'category', header: 'Category' },
    { accessorKey: 'purchasePricePaise', header: 'Buy Price', cell: ({ row }) => <span className="tabular-nums">{formatINR(row.original.purchasePricePaise)}</span> },
    { accessorKey: 'sellingPricePaise', header: 'Sell Price', cell: ({ row }) => <span className="tabular-nums font-medium">{formatINR(row.original.sellingPricePaise)}</span> },
    { accessorKey: 'availableQty', header: 'Avail. Qty', cell: ({ row }) => <span className="tabular-nums font-medium">{row.original.isService ? 'Service' : row.original.availableQty}</span> },
    { accessorKey: 'warrantyMonths', header: 'Warranty', cell: ({ row }) => row.original.warrantyMonths ? `${row.original.warrantyMonths} mo` : '—' },
    { accessorKey: 'status', header: 'Status', cell: ({ row }) => <StatusBadge status={row.original.status} /> },
  ], []);

  return (
    <div>
      <PageHeader
        title="Product Catalogue"
        description="CCTV cameras, DVR/NVR systems, storage drives, accessories, and service packages (fictional demo models)."
        actions={
          <button type="button" onClick={() => setOpen(true)} className="inline-flex h-9 items-center gap-1.5 rounded-sm bg-primary px-3 text-[13px] font-medium text-white">
            <Plus className="h-4 w-4" /> Add Product
          </button>
        }
      />
      <DataTable
        data={rows}
        columns={columns}
        searchPlaceholder="Search SKU, product name, brand..."
        exportFileName="leo-products"
        toolbarExtra={
          <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className="h-8 rounded-sm border bg-background px-2 text-[12px]">
            <option value="all">All Categories</option>
            {categories.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        }
      />
      <Modal open={open} onOpenChange={setOpen} title="Add Product to Catalogue" size="md">
        <form onSubmit={handleCreate} className="grid grid-cols-2 gap-3 text-[13px]">
          <label className="space-y-1"><span className="text-[12px] font-medium text-foreground-secondary">SKU *</span><input required value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} className="h-9 w-full rounded-sm border bg-background px-2.5" /></label>
          <label className="space-y-1"><span className="text-[12px] font-medium text-foreground-secondary">Brand</span><input value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} className="h-9 w-full rounded-sm border bg-background px-2.5" /></label>
          <label className="col-span-2 space-y-1"><span className="text-[12px] font-medium text-foreground-secondary">Product Name *</span><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="h-9 w-full rounded-sm border bg-background px-2.5" /></label>
          <label className="space-y-1"><span className="text-[12px] font-medium text-foreground-secondary">Purchase Price (₹)</span><input type="number" min={0} value={form.purchasePrice} onChange={(e) => setForm({ ...form, purchasePrice: Number(e.target.value) })} className="h-9 w-full rounded-sm border bg-background px-2.5 tabular-nums" /></label>
          <label className="space-y-1"><span className="text-[12px] font-medium text-foreground-secondary">Selling Price (₹)</span><input type="number" min={0} value={form.sellingPrice} onChange={(e) => setForm({ ...form, sellingPrice: Number(e.target.value) })} className="h-9 w-full rounded-sm border bg-background px-2.5 tabular-nums" /></label>
          <div className="col-span-2 flex justify-end gap-2 pt-2 border-t">
            <button type="button" onClick={() => setOpen(false)} className="h-9 rounded-sm border px-3">Cancel</button>
            <button type="submit" className="h-9 rounded-sm bg-primary px-4 font-medium text-white">Save Product</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export const InventoryPage: React.FC = () => {
  const [whFilter, setWhFilter] = useState('all');
  const [lowOnly, setLowOnly] = useState(false);

  const data = useLiveQuery(async () => {
    const [balances, products, warehouses] = await Promise.all([
      db.inventoryBalances.toArray(),
      db.products.toArray(),
      db.warehouses.toArray(),
    ]);
    return { balances, products, warehouses };
  }, []);

  const rows = useMemo(() => {
    if (!data) return [];
    const prodMap = new Map(data.products.map((p) => [p.id, p]));
    const whMap = new Map(data.warehouses.map((w) => [w.id, w.name]));
    return data.balances
      .map((b) => {
        const p = prodMap.get(b.productId);
        const avail = getAvailableQty(b);
        const reorder = p?.reorderLevel ?? 0;
        const stockStatus = avail <= 0 ? 'Shortage' : avail <= reorder ? 'Low' : 'In Stock';
        return {
          ...b,
          sku: p?.sku || '—',
          productName: p?.name || b.productId,
          warehouseName: whMap.get(b.warehouseId) || b.warehouseId,
          avail,
          reorder,
          valuePaise: b.onHandQty * b.avgCostPaise,
          stockStatus,
        };
      })
      .filter((r) => (whFilter === 'all' || r.warehouseId === whFilter) && (!lowOnly || r.avail <= r.reorder));
  }, [data, whFilter, lowOnly]);

  type Row = InventoryBalance & { sku: string; productName: string; warehouseName: string; avail: number; reorder: number; valuePaise: number; stockStatus: string };
  const columns: ColumnDef<Row>[] = useMemo(() => [
    { accessorKey: 'sku', header: 'SKU', cell: ({ row }) => <span className="font-mono-tech text-[12px] text-primary">{row.original.sku}</span> },
    { accessorKey: 'productName', header: 'Product', cell: ({ row }) => <span className="font-medium">{row.original.productName}</span> },
    { accessorKey: 'warehouseName', header: 'Warehouse' },
    { accessorKey: 'onHandQty', header: 'On Hand', cell: ({ row }) => <span className="tabular-nums">{row.original.onHandQty}</span> },
    { accessorKey: 'reservedQty', header: 'Reserved', cell: ({ row }) => <span className="tabular-nums text-pending font-medium">{row.original.reservedQty}</span> },
    { accessorKey: 'avail', header: 'Available', cell: ({ row }) => <span className="tabular-nums font-bold">{row.original.avail}</span> },
    { accessorKey: 'inTransitQty', header: 'In Transit', cell: ({ row }) => <span className="tabular-nums">{row.original.inTransitQty}</span> },
    { accessorKey: 'valuePaise', header: 'Stock Value', cell: ({ row }) => <span className="tabular-nums">{formatINR(row.original.valuePaise)}</span> },
    { accessorKey: 'stockStatus', header: 'Status', cell: ({ row }) => <StatusBadge status={row.original.stockStatus} /> },
  ], []);

  return (
    <div>
      <PageHeader title="Inventory Management" description="Multi-warehouse stock balances with weighted-average valuation and reservation tracking." />
      <DataTable
        data={rows}
        columns={columns}
        searchPlaceholder="Search SKU, product, warehouse..."
        exportFileName="leo-inventory"
        toolbarExtra={
          <div className="flex items-center gap-2">
            <select value={whFilter} onChange={(e) => setWhFilter(e.target.value)} className="h-8 rounded-sm border bg-background px-2 text-[12px]">
              <option value="all">All Warehouses</option>
              {data?.warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
            </select>
            <label className="inline-flex items-center gap-1.5 text-[12px] cursor-pointer">
              <input type="checkbox" checked={lowOnly} onChange={(e) => setLowOnly(e.target.checked)} />
              Low stock only
            </label>
          </div>
        }
      />
    </div>
  );
};

const BarcodePreview: React.FC<{ value: string }> = ({ value }) => {
  const ref = useRef<SVGSVGElement>(null);
  useEffect(() => {
    if (ref.current && value) {
      try {
        JsBarcode(ref.current, value, { format: 'CODE128', width: 2, height: 52, displayValue: true, fontSize: 13 });
      } catch {
        // ignore invalid chars
      }
    }
  }, [value]);
  return <svg ref={ref} className="mx-auto" />;
};

export const SerialNumbersPage: React.FC = () => {
  const [selected, setSelected] = useState<SerializedEquipment | null>(null);
  const data = useLiveQuery(async () => {
    const [serials, products, customers, warehouses] = await Promise.all([
      db.serializedEquipment.toArray(),
      db.products.toArray(),
      db.customers.toArray(),
      db.warehouses.toArray(),
    ]);
    return { serials, products, customers, warehouses };
  }, []);

  const rows = useMemo(() => {
    if (!data) return [];
    const prodMap = new Map(data.products.map((p) => [p.id, p.name]));
    const cusMap = new Map(data.customers.map((c) => [c.id, c.displayName]));
    const whMap = new Map(data.warehouses.map((w) => [w.id, w.name]));
    return data.serials.map((s) => ({
      ...s,
      productName: prodMap.get(s.productId) || 'Product',
      locationName: s.customerId ? cusMap.get(s.customerId) || 'Customer' : whMap.get(s.warehouseId || '') || 'Store',
    }));
  }, [data]);

  type Row = SerializedEquipment & { productName: string; locationName: string };
  const columns: ColumnDef<Row>[] = useMemo(() => [
    { accessorKey: 'serialNumber', header: 'Serial Number', cell: ({ row }) => <span className="font-mono-tech text-[12px] font-medium text-primary">{row.original.serialNumber}</span> },
    { accessorKey: 'assetRef', header: 'Asset ID', cell: ({ row }) => <span className="font-mono-tech text-[12px]">{row.original.assetRef || '—'}</span> },
    { accessorKey: 'productName', header: 'Product' },
    { accessorKey: 'locationName', header: 'Current Location' },
    { accessorKey: 'warrantyExpiryDate', header: 'Warranty Exp.', cell: ({ row }) => formatDate(row.original.warrantyExpiryDate) },
    { accessorKey: 'state', header: 'State', cell: ({ row }) => <StatusBadge status={row.original.state} /> },
    {
      id: 'actions',
      header: 'Label',
      cell: ({ row }) => (
        <button type="button" onClick={(e) => { e.stopPropagation(); setSelected(row.original); }} className="inline-flex h-7 items-center gap-1 rounded-sm border px-2 text-[11px] font-medium hover:bg-surface-secondary">
          <Barcode className="h-3.5 w-3.5" /> Barcode
        </button>
      ),
    },
  ], []);

  return (
    <div>
      <PageHeader title="Serial Number Registry" description="Complete unit traceability with printable CODE128 demonstration barcode labels." />
      <DataTable data={rows} columns={columns} searchPlaceholder="Search serial number, asset ID, product..." exportFileName="leo-serial-registry" onRowClick={(r) => setSelected(r)} />
      <Modal open={!!selected} onOpenChange={(o) => !o && setSelected(null)} title={selected ? `Serial Trace — ${selected.serialNumber}` : 'Serial'} size="md">
        {selected && (
          <div className="space-y-4 text-[13px]">
            <div className="rounded-md border bg-white p-4 text-center">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 mb-1">LEO SecureOps Demonstration Label</p>
              <BarcodePreview value={selected.serialNumber} />
              <p className="text-[11px] text-slate-500 mt-1">{selected.assetRef || 'Warehouse Stock'}</p>
            </div>
            <div className="flex justify-end no-print">
              <button type="button" onClick={() => window.print()} className="inline-flex h-8 items-center gap-1.5 rounded-sm border px-3 text-[12px] font-medium hover:bg-surface-secondary">
                <Printer className="h-3.5 w-3.5" /> Print Label
              </button>
            </div>
            <div className="border-t pt-3 space-y-1.5">
              <p className="font-semibold">Movement History</p>
              {selected.history.map((h, i) => (
                <div key={i} className="flex justify-between text-[12px] rounded bg-surface-secondary/60 px-2.5 py-1.5">
                  <span><strong>{h.state}</strong> — {h.note}</span>
                  <span className="text-muted">{formatDate(h.date)}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export const StockTransfersPage: React.FC = () => {
  const userName = useAppStore((s) => s.activeUserName);
  const data = useLiveQuery(async () => {
    const [transfers, warehouses] = await Promise.all([db.stockTransfers.toArray(), db.warehouses.toArray()]);
    return { transfers, warehouses };
  }, []);

  const rows = useMemo(() => {
    if (!data) return [];
    const whMap = new Map(data.warehouses.map((w) => [w.id, w.name]));
    return data.transfers.map((t) => ({
      ...t,
      fromName: whMap.get(t.sourceWarehouseId) || t.sourceWarehouseId,
      toName: whMap.get(t.destinationWarehouseId) || t.destinationWarehouseId,
      totalQty: t.items.reduce((s, i) => s + i.qty, 0),
    }));
  }, [data]);

  const markReceived = async (t: StockTransfer) => {
    await db.stockTransfers.update(t.id, { status: 'Received', updatedAt: nowISO() });
    toast.success(`Transfer ${t.ref} marked Received by ${userName}`);
  };

  type Row = StockTransfer & { fromName: string; toName: string; totalQty: number };
  const columns: ColumnDef<Row>[] = useMemo(() => [
    { accessorKey: 'ref', header: 'Transfer #', cell: ({ row }) => <span className="font-mono-tech text-[12px] font-medium text-primary">{row.original.ref}</span> },
    { accessorKey: 'fromName', header: 'Source Warehouse' },
    { accessorKey: 'toName', header: 'Destination' },
    { accessorKey: 'transferDate', header: 'Date', cell: ({ row }) => formatDate(row.original.transferDate) },
    { accessorKey: 'totalQty', header: 'Qty' },
    { accessorKey: 'status', header: 'Status', cell: ({ row }) => <StatusBadge status={row.original.status} /> },
    {
      id: 'actions',
      header: 'Action',
      cell: ({ row }) => row.original.status === 'In Transit' ? (
        <button type="button" onClick={() => markReceived(row.original)} className="inline-flex h-7 items-center gap-1 rounded-sm bg-success px-2 text-[11px] font-medium text-white">
          <CheckCircle2 className="h-3 w-3" /> Receive
        </button>
      ) : null,
    },
  ], []);

  return (
    <div>
      <PageHeader title="Stock Transfers" description="Controlled inventory movement between branches and warehouses." />
      <DataTable data={rows} columns={columns} searchPlaceholder="Search transfer #..." exportFileName="leo-stock-transfers" />
    </div>
  );
};

export const StockAdjustmentsPage: React.FC = () => {
  const data = useLiveQuery(async () => {
    const [adjustments, warehouses, products] = await Promise.all([
      db.stockAdjustments.toArray(), db.warehouses.toArray(), db.products.toArray(),
    ]);
    return { adjustments, warehouses, products };
  }, []);

  const rows = useMemo(() => {
    if (!data) return [];
    const whMap = new Map(data.warehouses.map((w) => [w.id, w.name]));
    const prodMap = new Map(data.products.map((p) => [p.id, p.name]));
    return data.adjustments.map((a) => ({
      ...a,
      warehouseName: whMap.get(a.warehouseId) || a.warehouseId,
      productName: prodMap.get(a.productId) || a.productId,
    }));
  }, [data]);

  type Row = StockAdjustment & { warehouseName: string; productName: string };
  const columns: ColumnDef<Row>[] = useMemo(() => [
    { accessorKey: 'ref', header: 'Adjustment #', cell: ({ row }) => <span className="font-mono-tech text-[12px] font-medium text-primary">{row.original.ref}</span> },
    { accessorKey: 'warehouseName', header: 'Warehouse' },
    { accessorKey: 'productName', header: 'Product' },
    { accessorKey: 'previousQty', header: 'Prev' },
    { accessorKey: 'qtyChange', header: 'Change', cell: ({ row }) => <span className={row.original.qtyChange < 0 ? 'text-critical font-semibold' : 'text-success font-semibold'}>{row.original.qtyChange > 0 ? `+${row.original.qtyChange}` : row.original.qtyChange}</span> },
    { accessorKey: 'newQty', header: 'New' },
    { accessorKey: 'reason', header: 'Reason' },
    { accessorKey: 'status', header: 'Status', cell: ({ row }) => <StatusBadge status={row.original.status} /> },
  ], []);

  return (
    <div>
      <PageHeader title="Stock Adjustments" description="Approval-controlled inventory corrections and write-off logs." />
      <DataTable data={rows} columns={columns} searchPlaceholder="Search adjustment #..." exportFileName="leo-stock-adjustments" />
    </div>
  );
};
