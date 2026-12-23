import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowLeft, CheckCircle2, Circle, Package, FolderKanban, Cctv, Receipt, Banknote } from 'lucide-react';
import { toast } from 'sonner';
import { db, logActivity, nextRefNumber } from '@/database/db';
import { useAppStore } from '@/stores/useAppStore';
import { PageHeader } from '@/components/common/PageHeader';
import { StatusBadge } from '@/components/common/StatusBadge';
import { formatDate, formatINR, nowISO } from '@/utils/format';
import { createId } from '@/utils/id';
import { getAvailableQty, getProjectConsumedMaterialCostPaise, getProjectProgressPercent } from '@/domain/calculations';
import type { ProjectStage } from '@/types/entities';
import { ROLES } from '@/config/roles';

const WORKFLOW_STAGES: ProjectStage[] = [
  'Planning', 'Material Reservation', 'Ready for Scheduling', 'Scheduled',
  'Installation In Progress', 'Verification Pending', 'Customer Handover Pending', 'Completed',
];

export const ProjectDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const roleId = useAppStore((s) => s.activeRoleId);
  const userName = useAppStore((s) => s.activeUserName);
  const [tab, setTab] = useState<'overview' | 'milestones' | 'bom' | 'equipment' | 'expenses' | 'billing'>('overview');

  const bundle = useLiveQuery(async () => {
    if (!id) return null;
    const project = await db.projects.get(id);
    if (!project) return null;
    const [customer, site, products, balances, assets, expenses, invoices] = await Promise.all([
      db.customers.get(project.customerId),
      db.customerSites.get(project.siteId),
      db.products.toArray(),
      db.inventoryBalances.toArray(),
      db.installedAssets.where('projectId').equals(id).toArray(),
      db.expenses.where('projectId').equals(id).toArray(),
      db.invoices.where('sourceId').equals(id).toArray(),
    ]);
    return { project, customer, site, products, balances, assets, expenses, invoices };
  }, [id]);

  if (!bundle) return <div className="p-6 text-[13px] text-muted">Loading project workspace...</div>;
  const { project, customer, site, products, balances, assets, expenses, invoices } = bundle;
  const prodMap = new Map(products.map((p) => [p.id, p]));
  const progress = getProjectProgressPercent(project);
  const consumedCost = getProjectConsumedMaterialCostPaise(project);
  const postedExpenses = expenses.filter((e) => e.status === 'Posted').reduce((s, e) => s + e.amountPaise, 0);
  const invoicedTotal = invoices.reduce((s, i) => s + i.grandTotalPaise, 0);

  const toggleMilestone = async (msId: string) => {
    const next = project.milestones.map((m) =>
      m.id === msId ? { ...m, completed: !m.completed, completedAt: !m.completed ? nowISO() : undefined } : m
    );
    await db.projects.update(project.id, { milestones: next, updatedAt: nowISO() });
    toast.success('Milestone updated');
  };

  const toggleChecklist = async (ckId: string) => {
    const next = project.checklist.map((c) => (c.id === ckId ? { ...c, completed: !c.completed } : c));
    await db.projects.update(project.id, { checklist: next, updatedAt: nowISO() });
  };

  const handleStageChange = async (newStage: ProjectStage) => {
    await db.projects.update(project.id, {
      stage: newStage,
      actualEndDate: newStage === 'Completed' ? new Date().toISOString().slice(0, 10) : project.actualEndDate,
      updatedAt: nowISO(),
    });
    await logActivity({ userName, roleLabel: ROLES[roleId].label, actionType: 'Stage Changed', module: 'Projects', recordRef: project.ref, description: `Moved ${project.ref} to ${newStage}` });
    toast.success(`Project moved to ${newStage}`);
  };

  const handleReserveMaterial = async (materialId: string) => {
    const mat = project.materials.find((m) => m.id === materialId);
    if (!mat) return;
    const toReserve = Math.max(0, mat.requiredQty - mat.reservedQty - mat.issuedQty - mat.consumedQty);
    if (toReserve <= 0) {
      toast.info('Material already fully reserved or issued.');
      return;
    }
    const bal = balances.find((b) => b.productId === mat.productId && b.warehouseId === mat.warehouseId);
    if (!bal || getAvailableQty(bal) < toReserve) {
      toast.error('Insufficient available inventory in warehouse.');
      return;
    }
    const smRef = await nextRefNumber('stockMove');
    const now = nowISO();
    await db.transaction('rw', [db.inventoryBalances, db.projects, db.stockMovements], async () => {
      await db.inventoryBalances.update(bal.id, { reservedQty: bal.reservedQty + toReserve, lastMovementAt: now, updatedAt: now });
      const nextMats = project.materials.map((m) => (m.id === materialId ? { ...m, reservedQty: m.reservedQty + toReserve } : m));
      await db.projects.update(project.id, { materials: nextMats, updatedAt: now });
      await db.stockMovements.add({
        id: createId('sm'), ref: smRef, type: 'Project Reservation', productId: mat.productId, warehouseId: mat.warehouseId,
        qtyChange: 0, unitCostPaise: bal.avgCostPaise, previousOnHand: bal.onHandQty, newOnHand: bal.onHandQty,
        sourceRef: project.ref, sourceModule: 'Projects', notes: `Reserved ${toReserve} for ${project.ref}`, byEmployeeName: userName, createdAt: now, updatedAt: now,
      });
    });
    toast.success(`Reserved ${toReserve} units`);
  };

  const handleIssueMaterial = async (materialId: string) => {
    const mat = project.materials.find((m) => m.id === materialId);
    if (!mat || mat.reservedQty <= 0) {
      toast.info('Reserve material before issuing.');
      return;
    }
    const bal = balances.find((b) => b.productId === mat.productId && b.warehouseId === mat.warehouseId);
    if (!bal || bal.onHandQty < mat.reservedQty) {
      toast.error('Insufficient physical on-hand stock.');
      return;
    }
    const qty = mat.reservedQty;
    const smRef = await nextRefNumber('stockMove');
    const now = nowISO();
    await db.transaction('rw', [db.inventoryBalances, db.projects, db.stockMovements], async () => {
      await db.inventoryBalances.update(bal.id, {
        onHandQty: bal.onHandQty - qty,
        reservedQty: Math.max(0, bal.reservedQty - qty),
        projectIssuedQty: bal.projectIssuedQty + qty,
        lastMovementAt: now,
        updatedAt: now,
      });
      const nextMats = project.materials.map((m) =>
        m.id === materialId ? { ...m, reservedQty: 0, issuedQty: m.issuedQty + qty, unitCostPaiseSnapshot: bal.avgCostPaise } : m
      );
      await db.projects.update(project.id, { materials: nextMats, updatedAt: now });
      await db.stockMovements.add({
        id: createId('sm'), ref: smRef, type: 'Project Issue', productId: mat.productId, warehouseId: mat.warehouseId,
        qtyChange: -qty, unitCostPaise: bal.avgCostPaise, previousOnHand: bal.onHandQty, newOnHand: bal.onHandQty - qty,
        sourceRef: project.ref, sourceModule: 'Projects', notes: `Issued ${qty} to ${project.ref}`, byEmployeeName: userName, createdAt: now, updatedAt: now,
      });
    });
    toast.success(`Issued ${qty} units to project`);
  };

  return (
    <div className="space-y-4">
      <button type="button" onClick={() => navigate('/projects')} className="inline-flex items-center gap-1 text-[12.5px] font-medium text-muted hover:text-foreground">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Projects
      </button>

      <PageHeader
        title={project.name}
        description={`${project.ref} · ${customer?.displayName || 'Customer'} · ${site?.siteName || 'Site'}`}
        badge={<StatusBadge status={project.stage} />}
        actions={
          <select
            value={project.stage}
            onChange={(e) => handleStageChange(e.target.value as ProjectStage)}
            className="h-9 rounded-sm border bg-surface px-2.5 text-[12.5px] font-medium"
          >
            {WORKFLOW_STAGES.map((s) => <option key={s} value={s}>{s}</option>)}
            <option value="On Hold">On Hold</option>
            <option value="Cancelled">Cancelled</option>
          </select>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="rounded-lg border bg-surface p-3"><p className="text-[11px] text-muted uppercase">Contract Value</p><p className="text-[19px] font-bold tabular-nums">{formatINR(project.contractValuePaise)}</p></div>
        <div className="rounded-lg border bg-surface p-3"><p className="text-[11px] text-muted uppercase">Progress</p><p className="text-[19px] font-bold tabular-nums text-primary">{progress}%</p></div>
        <div className="rounded-lg border bg-surface p-3"><p className="text-[11px] text-muted uppercase">Consumed Materials</p><p className="text-[19px] font-bold tabular-nums">{formatINR(consumedCost)}</p></div>
        <div className="rounded-lg border bg-surface p-3"><p className="text-[11px] text-muted uppercase">Posted Expenses</p><p className="text-[19px] font-bold tabular-nums">{formatINR(postedExpenses)}</p></div>
        <div className="rounded-lg border bg-surface p-3"><p className="text-[11px] text-muted uppercase">Invoiced</p><p className="text-[19px] font-bold tabular-nums text-success">{formatINR(invoicedTotal)}</p></div>
      </div>

      <div className="flex flex-wrap gap-1 border-b pb-2">
        {[
          { k: 'overview', l: 'Overview', icon: FolderKanban },
          { k: 'milestones', l: `Milestones (${project.milestones.length})`, icon: CheckCircle2 },
          { k: 'bom', l: `Bill of Materials (${project.materials.length})`, icon: Package },
          { k: 'equipment', l: `Installed Assets (${assets.length})`, icon: Cctv },
          { k: 'expenses', l: `Expenses (${expenses.length})`, icon: Banknote },
          { k: 'billing', l: `Billing (${invoices.length})`, icon: Receipt },
        ].map((t) => (
          <button
            key={t.k}
            type="button"
            onClick={() => setTab(t.k as typeof tab)}
            className={`inline-flex items-center gap-1.5 rounded-sm px-3 py-1.5 text-[12.5px] font-medium ${tab === t.k ? 'bg-primary text-white' : 'text-foreground-secondary hover:bg-surface-secondary'}`}
          >
            <t.icon className="h-3.5 w-3.5" /> {t.l}
          </button>
        ))}
      </div>

      <div className="rounded-lg border bg-surface p-4 text-[13px]">
        {tab === 'overview' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div><p className="text-[11px] text-muted uppercase">Planned Start</p><p className="font-medium">{formatDate(project.plannedStartDate)}</p></div>
              <div><p className="text-[11px] text-muted uppercase">Target End</p><p className="font-medium">{formatDate(project.targetEndDate)}</p></div>
              <div><p className="text-[11px] text-muted uppercase">Priority</p><StatusBadge status={project.priority} /></div>
              <div><p className="text-[11px] text-muted uppercase">Est. Margin</p><p className="font-semibold tabular-nums">{formatINR(project.contractValuePaise - project.estimatedMaterialCostPaise - project.estimatedLabourCostPaise)}</p></div>
            </div>
            <div><p className="text-[11px] text-muted uppercase mb-1">Work Scope</p><p>{project.workScope}</p></div>
            <div className="border-t pt-3">
              <p className="font-semibold mb-2">Administrative Installation Checklist</p>
              <div className="space-y-1.5">
                {project.checklist.map((ck) => (
                  <button key={ck.id} type="button" onClick={() => toggleChecklist(ck.id)} className="flex items-center gap-2 text-left hover:text-primary">
                    {ck.completed ? <CheckCircle2 className="h-4 w-4 text-success shrink-0" /> : <Circle className="h-4 w-4 text-muted shrink-0" />}
                    <span className={ck.completed ? 'line-through text-muted' : ''}>{ck.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === 'milestones' && (
          <div className="space-y-2">
            {project.milestones.map((m) => (
              <div key={m.id} className="flex items-center justify-between rounded border p-2.5 hover:bg-surface-secondary/40">
                <button type="button" onClick={() => toggleMilestone(m.id)} className="flex items-center gap-2.5 text-left">
                  {m.completed ? <CheckCircle2 className="h-4 w-4 text-success" /> : <Circle className="h-4 w-4 text-muted" />}
                  <div>
                    <p className={`font-medium ${m.completed ? 'line-through text-muted' : ''}`}>{m.title}</p>
                    <p className="text-[11px] text-muted">Due {formatDate(m.dueDate)}</p>
                  </div>
                </button>
                <StatusBadge status={m.completed ? 'Completed' : 'Pending'} />
              </div>
            ))}
          </div>
        )}

        {tab === 'bom' && (
          <div className="overflow-x-auto">
            {project.materials.length === 0 ? (
              <p className="py-6 text-center text-muted">No Bill of Materials items attached to this project.</p>
            ) : (
              <table className="w-full text-left text-[12.5px]">
                <thead className="bg-surface-secondary text-[11px] uppercase">
                  <tr>
                    <th className="p-2">Product</th>
                    <th className="p-2 text-right">Req</th>
                    <th className="p-2 text-right">Res</th>
                    <th className="p-2 text-right">Iss</th>
                    <th className="p-2 text-right">Consumed</th>
                    <th className="p-2 text-right">Unit Cost</th>
                    <th className="p-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {project.materials.map((m) => {
                    const p = prodMap.get(m.productId);
                    return (
                      <tr key={m.id}>
                        <td className="p-2 font-medium">{p?.name || m.productId}</td>
                        <td className="p-2 text-right tabular-nums">{m.requiredQty}</td>
                        <td className="p-2 text-right tabular-nums">{m.reservedQty}</td>
                        <td className="p-2 text-right tabular-nums">{m.issuedQty}</td>
                        <td className="p-2 text-right tabular-nums">{m.consumedQty}</td>
                        <td className="p-2 text-right tabular-nums">{formatINR(m.unitCostPaiseSnapshot)}</td>
                        <td className="p-2 text-right space-x-1.5 whitespace-nowrap">
                          {m.reservedQty + m.issuedQty + m.consumedQty < m.requiredQty && (
                            <button type="button" onClick={() => handleReserveMaterial(m.id)} className="rounded border px-2 py-1 text-[11px] font-medium hover:bg-primary-soft text-primary">Reserve</button>
                          )}
                          {m.reservedQty > 0 && (
                            <button type="button" onClick={() => handleIssueMaterial(m.id)} className="rounded bg-primary px-2 py-1 text-[11px] font-medium text-white">Issue</button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        )}

        {tab === 'equipment' && (
          <div className="divide-y">
            {assets.length === 0 ? <p className="py-6 text-center text-muted">No installed assets linked yet.</p> : assets.map((a) => (
              <div key={a.id} className="py-2 flex justify-between items-center">
                <div><p className="font-medium">{a.brand} {a.model}</p><p className="text-[11.5px] text-muted font-mono-tech">{a.ref} · {a.serialNumber} · {a.areaLabel}</p></div>
                <StatusBadge status={a.status} />
              </div>
            ))}
          </div>
        )}

        {tab === 'expenses' && (
          <div className="divide-y">
            {expenses.length === 0 ? <p className="py-6 text-center text-muted">No expenses linked to this project.</p> : expenses.map((e) => (
              <div key={e.id} className="py-2 flex justify-between items-center">
                <div><p className="font-medium">{e.category} — {e.description}</p><p className="text-[11.5px] text-muted">{e.ref} · {formatDate(e.expenseDate)}</p></div>
                <div className="flex items-center gap-3"><span className="font-semibold tabular-nums">{formatINR(e.amountPaise)}</span><StatusBadge status={e.status} /></div>
              </div>
            ))}
          </div>
        )}

        {tab === 'billing' && (
          <div className="divide-y">
            {invoices.length === 0 ? <p className="py-6 text-center text-muted">No invoices linked to this project.</p> : invoices.map((i) => (
              <div key={i.id} className="py-2 flex justify-between items-center">
                <div><p className="font-medium font-mono-tech">{i.ref}</p><p className="text-[11.5px] text-muted">{formatDate(i.invoiceDate)} · Due {formatDate(i.dueDate)}</p></div>
                <div className="flex items-center gap-3"><span className="font-semibold tabular-nums">{formatINR(i.grandTotalPaise)}</span><StatusBadge status={i.status} /></div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
