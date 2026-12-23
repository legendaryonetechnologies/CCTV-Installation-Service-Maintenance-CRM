import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import type { ColumnDef } from '@tanstack/react-table';
import { Plus, Download, FolderKanban, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';
import { db, logActivity, nextRefNumber } from '@/database/db';
import { useAppStore } from '@/stores/useAppStore';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable } from '@/components/tables/DataTable';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Modal } from '@/components/common/Modal';
import { formatDate, formatINR, nowISO } from '@/utils/format';
import { generateQuotationPDF } from '@/utils/exports';
import { createId } from '@/utils/id';
import type { Quotation } from '@/types/entities';
import { ROLES } from '@/config/roles';

export const QuotationsPage: React.FC = () => {
  const navigate = useNavigate();
  const branchId = useAppStore((s) => s.activeBranchId);
  const roleId = useAppStore((s) => s.activeRoleId);
  const userName = useAppStore((s) => s.activeUserName);
  const [statusFilter, setStatusFilter] = useState('all');
  const [selected, setSelected] = useState<Quotation | null>(null);

  const data = useLiveQuery(async () => {
    const [quotations, customers, sites, settings] = await Promise.all([
      db.quotations.orderBy('createdAt').reverse().toArray(),
      db.customers.toArray(),
      db.customerSites.toArray(),
      db.settings.get('default'),
    ]);
    return { quotations, customers, sites, settings };
  }, []);

  const rows = useMemo(() => {
    if (!data) return [];
    const cusMap = new Map(data.customers.map((c) => [c.id, c.displayName]));
    const siteMap = new Map(data.sites.map((s) => [s.id, s.siteName]));
    return data.quotations
      .filter((q) => (branchId === 'all' || q.branchId === branchId) && (statusFilter === 'all' || q.status === statusFilter))
      .map((q) => ({ ...q, customerName: cusMap.get(q.customerId) || 'Customer', siteName: siteMap.get(q.siteId) || 'Site' }));
  }, [data, branchId, statusFilter]);

  const handleApprove = async (q: Quotation) => {
    await db.quotations.update(q.id, { status: 'Approved', updatedAt: nowISO() });
    await logActivity({ userName, roleLabel: ROLES[roleId].label, actionType: 'Approved', module: 'Quotations', recordRef: q.ref, description: `Recorded customer acceptance for ${q.ref}` });
    setSelected({ ...q, status: 'Approved' });
    toast.success(`Quotation ${q.ref} marked Approved`);
  };

  const handleConvertToProject = async (q: Quotation) => {
    if (q.convertedProjectId) {
      navigate(`/projects/${q.convertedProjectId}`);
      return;
    }
    const prjRef = await nextRefNumber('project');
    const prjId = createId('prj');
    const now = nowISO();
    const today = now.slice(0, 10);
    const cus = data?.customers.find((c) => c.id === q.customerId);
    const productItems = q.items.filter((it) => it.productId);
    await db.transaction('rw', [db.projects, db.quotations], async () => {
      await db.projects.add({
        id: prjId,
        ref: prjRef,
        name: `${cus?.displayName || 'Customer'} — CCTV Installation`,
        customerId: q.customerId,
        siteId: q.siteId,
        branchId: q.branchId,
        quotationId: q.id,
        projectManagerId: 'emp-6',
        assignedTechnicianIds: [],
        plannedStartDate: today,
        targetEndDate: new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10),
        priority: 'Normal',
        workScope: q.scopeOfWork,
        contractValuePaise: q.grandTotalPaise,
        estimatedLabourCostPaise: Math.round(q.taxableAmountPaise * 0.12),
        estimatedMaterialCostPaise: Math.round(q.taxableAmountPaise * 0.58),
        authorizationNotes: `Converted from quotation ${q.ref}`,
        internalInstructions: 'Reserve inventory and assign technicians.',
        stage: 'Planning',
        milestones: [
          { id: createId('ms'), title: 'Site Readiness Confirmation', startDate: today, dueDate: today, completed: false },
          { id: createId('ms'), title: 'Material Reservation & Dispatch', startDate: today, dueDate: today, completed: false },
          { id: createId('ms'), title: 'Equipment Installation & Labelling', startDate: today, dueDate: today, completed: false },
          { id: createId('ms'), title: 'Customer Handover Sign-off', startDate: today, dueDate: today, completed: false },
        ],
        materials: productItems.map((it) => ({
          id: createId('pm'),
          productId: it.productId!,
          warehouseId: 'wh-cbe',
          requiredQty: it.quantity,
          reservedQty: 0,
          issuedQty: 0,
          consumedQty: 0,
          returnedQty: 0,
          unitCostPaiseSnapshot: Math.round(it.unitPricePaise * 0.72),
          serialNumbers: [],
        })),
        checklist: [
          { id: createId('ck'), label: 'Authorized work scope confirmed', completed: false },
          { id: createId('ck'), label: 'Equipment received and counted', completed: false },
          { id: createId('ck'), label: 'Asset serial numbers recorded', completed: false },
          { id: createId('ck'), label: 'Customer handover recorded', completed: false },
        ],
        createdAt: now,
        updatedAt: now,
      });
      await db.quotations.update(q.id, { status: 'Converted', convertedProjectId: prjId, updatedAt: now });
    });
    await logActivity({ userName, roleLabel: ROLES[roleId].label, actionType: 'Converted', module: 'Quotations', recordRef: q.ref, description: `Converted quotation ${q.ref} into project ${prjRef}` });
    toast.success(`Project ${prjRef} created`);
    setSelected(null);
    navigate(`/projects/${prjId}`);
  };

  type Row = Quotation & { customerName: string; siteName: string };
  const columns: ColumnDef<Row>[] = useMemo(() => [
    { accessorKey: 'ref', header: 'Quotation #', cell: ({ row }) => <span className="font-mono-tech text-[12px] font-medium text-primary">{row.original.ref}</span> },
    { accessorKey: 'customerName', header: 'Customer' },
    { accessorKey: 'quotationDate', header: 'Date', cell: ({ row }) => formatDate(row.original.quotationDate) },
    { accessorKey: 'validUntilDate', header: 'Valid Until', cell: ({ row }) => formatDate(row.original.validUntilDate) },
    { accessorKey: 'items', header: 'Items', cell: ({ row }) => <span className="tabular-nums">{row.original.items.length}</span> },
    { accessorKey: 'grandTotalPaise', header: 'Grand Total', cell: ({ row }) => <span className="tabular-nums font-semibold">{formatINR(row.original.grandTotalPaise)}</span> },
    { accessorKey: 'status', header: 'Status', cell: ({ row }) => <StatusBadge status={row.original.status} /> },
  ], []);

  return (
    <div>
      <PageHeader
        title="Quotations"
        description="Prepare itemized CCTV equipment & labour proposals with integer-paise tax calculations."
        actions={
          <button type="button" onClick={() => navigate('/quotations/new')} className="inline-flex h-9 items-center gap-1.5 rounded-sm bg-primary px-3 text-[13px] font-medium text-white hover:opacity-90">
            <Plus className="h-4 w-4" /> Create Quotation
          </button>
        }
      />
      <DataTable
        data={rows}
        columns={columns}
        searchPlaceholder="Search quotation #, customer..."
        exportFileName="leo-quotations"
        onRowClick={(r) => setSelected(r)}
        toolbarExtra={
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="h-8 rounded-sm border bg-background px-2 text-[12px]">
            <option value="all">All Statuses</option>
            {['Draft', 'Issued', 'Approved', 'Rejected', 'Expired', 'Converted'].map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        }
      />

      <Modal open={!!selected} onOpenChange={(o) => !o && setSelected(null)} title={selected ? `${selected.ref} (v${selected.version})` : 'Quotation'} size="lg">
        {selected && data?.settings && (
          <div className="space-y-4 text-[13px]">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b">
              <StatusBadge status={selected.status} />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => generateQuotationPDF(selected, data.customers.find((c) => c.id === selected.customerId), data.settings!)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-sm border px-2.5 text-[12px] font-medium hover:bg-surface-secondary"
                >
                  <Download className="h-3.5 w-3.5" /> PDF
                </button>
                {['Draft', 'Issued'].includes(selected.status) && (
                  <button type="button" onClick={() => handleApprove(selected)} className="inline-flex h-8 items-center gap-1.5 rounded-sm bg-success px-2.5 text-[12px] font-medium text-white">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Record Approval
                  </button>
                )}
                {['Approved', 'Converted'].includes(selected.status) && (
                  <button type="button" onClick={() => handleConvertToProject(selected)} className="inline-flex h-8 items-center gap-1.5 rounded-sm bg-primary px-2.5 text-[12px] font-medium text-white">
                    <FolderKanban className="h-3.5 w-3.5" /> {selected.convertedProjectId ? 'Open Project' : 'Convert to Project'}
                  </button>
                )}
              </div>
            </div>
            <div className="overflow-x-auto border rounded-md">
              <table className="w-full text-left text-[12.5px]">
                <thead className="bg-surface-secondary text-[11px] uppercase">
                  <tr>
                    <th className="p-2">Item</th>
                    <th className="p-2 text-right">Qty</th>
                    <th className="p-2 text-right">Rate</th>
                    <th className="p-2 text-right">Tax %</th>
                    <th className="p-2 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {selected.items.map((it) => (
                    <tr key={it.id}>
                      <td className="p-2 font-medium">{it.name} <span className="text-muted text-[11px] font-mono-tech">{it.sku}</span></td>
                      <td className="p-2 text-right tabular-nums">{it.quantity} {it.unit}</td>
                      <td className="p-2 text-right tabular-nums">{formatINR(it.unitPricePaise)}</td>
                      <td className="p-2 text-right tabular-nums">{it.taxPercent}%</td>
                      <td className="p-2 text-right tabular-nums font-semibold">{formatINR(it.lineTotalPaise)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex justify-end">
              <div className="w-64 space-y-1 text-[12.5px]">
                <div className="flex justify-between"><span className="text-muted">Taxable Amount:</span><span className="tabular-nums">{formatINR(selected.taxableAmountPaise)}</span></div>
                <div className="flex justify-between"><span className="text-muted">Demo Tax:</span><span className="tabular-nums">{formatINR(selected.taxTotalPaise)}</span></div>
                <div className="flex justify-between font-bold text-[14px] border-t pt-1"><span>Grand Total:</span><span className="tabular-nums">{formatINR(selected.grandTotalPaise)}</span></div>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
