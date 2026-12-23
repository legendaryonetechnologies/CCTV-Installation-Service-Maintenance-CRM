import React, { useMemo, useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import type { ColumnDef } from '@tanstack/react-table';
import { Plus, LayoutList, Columns3 } from 'lucide-react';
import { toast } from 'sonner';
import { db, nextRefNumber } from '@/database/db';
import { useAppStore } from '@/stores/useAppStore';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable } from '@/components/tables/DataTable';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Modal } from '@/components/common/Modal';
import { formatDate, formatINR, nowISO, rupeesToPaise } from '@/utils/format';
import { createId } from '@/utils/id';
import { getProjectProgressPercent } from '@/domain/calculations';
import type { InstallationProject, ProjectStage } from '@/types/entities';

const STAGES: ProjectStage[] = [
  'Planning', 'Material Reservation', 'Ready for Scheduling', 'Scheduled',
  'Installation In Progress', 'Verification Pending', 'Customer Handover Pending', 'Completed', 'On Hold', 'Cancelled',
];

export const ProjectsPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const branchId = useAppStore((s) => s.activeBranchId);
  const [view, setView] = useState<'table' | 'board'>('table');
  const [stageFilter, setStageFilter] = useState('all');
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: '', customerId: '', siteId: '', contractValue: 85000, workScope: 'Authorized CCTV supply and installation.', targetEndDate: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10) });

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      setOpen(true);
      searchParams.delete('new');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const data = useLiveQuery(async () => {
    const [projects, customers, sites] = await Promise.all([
      db.projects.orderBy('createdAt').reverse().toArray(),
      db.customers.toArray(),
      db.customerSites.toArray(),
    ]);
    return { projects, customers, sites };
  }, []);

  const rows = useMemo(() => {
    if (!data) return [];
    const cusMap = new Map(data.customers.map((c) => [c.id, c.displayName]));
    const siteMap = new Map(data.sites.map((s) => [s.id, s.siteName]));
    return data.projects
      .filter((p) => (branchId === 'all' || p.branchId === branchId) && (stageFilter === 'all' || p.stage === stageFilter))
      .map((p) => ({
        ...p,
        customerName: cusMap.get(p.customerId) || 'Customer',
        siteName: siteMap.get(p.siteId) || 'Site',
        progress: getProjectProgressPercent(p),
      }));
  }, [data, branchId, stageFilter]);

  const sites = useMemo(() => (data?.sites || []).filter((s) => s.customerId === form.customerId), [data?.sites, form.customerId]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.customerId || !form.siteId || !form.name.trim()) return;
    const cus = data?.customers.find((c) => c.id === form.customerId);
    const ref = await nextRefNumber('project');
    const now = nowISO();
    const today = now.slice(0, 10);
    const id = createId('prj');
    await db.projects.add({
      id,
      ref,
      name: form.name.trim(),
      customerId: form.customerId,
      siteId: form.siteId,
      branchId: cus?.branchId || 'br-cbe',
      projectManagerId: 'emp-6',
      assignedTechnicianIds: [],
      plannedStartDate: today,
      targetEndDate: form.targetEndDate,
      priority: 'Normal',
      workScope: form.workScope,
      contractValuePaise: rupeesToPaise(Number(form.contractValue) || 0),
      estimatedLabourCostPaise: rupeesToPaise((Number(form.contractValue) || 0) * 0.15),
      estimatedMaterialCostPaise: rupeesToPaise((Number(form.contractValue) || 0) * 0.55),
      authorizationNotes: 'Customer authorization pending confirmation.',
      internalInstructions: 'Complete site check and reserve required materials.',
      stage: 'Planning',
      milestones: [
        { id: createId('ms'), title: 'Site Readiness Confirmation', startDate: today, dueDate: today, completed: false },
        { id: createId('ms'), title: 'Material Reservation', startDate: today, dueDate: today, completed: false },
        { id: createId('ms'), title: 'Equipment Installation', startDate: today, dueDate: form.targetEndDate, completed: false },
        { id: createId('ms'), title: 'Customer Handover', startDate: today, dueDate: form.targetEndDate, completed: false },
      ],
      materials: [],
      checklist: [
        { id: createId('ck'), label: 'Authorized work scope confirmed', completed: false },
        { id: createId('ck'), label: 'Serial numbers recorded', completed: false },
      ],
      createdAt: now,
      updatedAt: now,
    });
    toast.success(`Project ${ref} created`);
    setOpen(false);
    navigate(`/projects/${id}`);
  };

  type Row = InstallationProject & { customerName: string; siteName: string; progress: number };
  const columns: ColumnDef<Row>[] = useMemo(() => [
    { accessorKey: 'ref', header: 'Project ID', cell: ({ row }) => <span className="font-mono-tech text-[12px] font-medium text-primary">{row.original.ref}</span> },
    { accessorKey: 'name', header: 'Project Name', cell: ({ row }) => <div className="max-w-[240px]"><p className="font-medium truncate">{row.original.name}</p><p className="text-[11px] text-muted truncate">{row.original.siteName}</p></div> },
    { accessorKey: 'customerName', header: 'Customer' },
    { accessorKey: 'targetEndDate', header: 'Target Date', cell: ({ row }) => formatDate(row.original.targetEndDate) },
    { accessorKey: 'contractValuePaise', header: 'Contract Value', cell: ({ row }) => <span className="tabular-nums font-medium">{formatINR(row.original.contractValuePaise)}</span> },
    {
      accessorKey: 'progress',
      header: 'Progress',
      cell: ({ row }) => (
        <div className="flex items-center gap-2 min-w-[90px]">
          <div className="h-1.5 flex-1 rounded-full bg-surface-secondary overflow-hidden">
            <div className="h-full bg-primary rounded-full" style={{ width: `${row.original.progress}%` }} />
          </div>
          <span className="text-[11px] tabular-nums font-medium">{row.original.progress}%</span>
        </div>
      ),
    },
    { accessorKey: 'stage', header: 'Stage', cell: ({ row }) => <StatusBadge status={row.original.stage} /> },
  ], []);

  const boardStages: ProjectStage[] = ['Planning', 'Material Reservation', 'Scheduled', 'Installation In Progress', 'Verification Pending', 'Completed'];

  return (
    <div>
      <PageHeader
        title="Installation Projects"
        description="Manage CCTV deployments, milestones, Bill of Materials reservations, and handovers."
        actions={
          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-sm border bg-surface p-0.5">
              <button type="button" onClick={() => setView('table')} className={`inline-flex h-7 items-center gap-1 rounded-sm px-2 text-[12px] font-medium ${view === 'table' ? 'bg-primary text-white' : 'text-foreground-secondary'}`}>
                <LayoutList className="h-3.5 w-3.5" /> List
              </button>
              <button type="button" onClick={() => setView('board')} className={`inline-flex h-7 items-center gap-1 rounded-sm px-2 text-[12px] font-medium ${view === 'board' ? 'bg-primary text-white' : 'text-foreground-secondary'}`}>
                <Columns3 className="h-3.5 w-3.5" /> Board
              </button>
            </div>
            <button type="button" onClick={() => setOpen(true)} className="inline-flex h-9 items-center gap-1.5 rounded-sm bg-primary px-3 text-[13px] font-medium text-white hover:opacity-90">
              <Plus className="h-4 w-4" /> New Project
            </button>
          </div>
        }
      />

      {view === 'table' ? (
        <DataTable
          data={rows}
          columns={columns}
          searchPlaceholder="Search project ID, name, customer..."
          exportFileName="leo-projects"
          onRowClick={(r) => navigate(`/projects/${r.id}`)}
          toolbarExtra={
            <select value={stageFilter} onChange={(e) => setStageFilter(e.target.value)} className="h-8 rounded-sm border bg-background px-2 text-[12px]">
              <option value="all">All Stages</option>
              {STAGES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          }
        />
      ) : (
        <div className="flex gap-3 overflow-x-auto pb-3">
          {boardStages.map((stage) => {
            const list = rows.filter((r) => r.stage === stage);
            return (
              <div key={stage} className="w-[270px] shrink-0 rounded-lg border bg-surface-secondary/50 p-2.5">
                <div className="flex items-center justify-between mb-2 px-1">
                  <span className="text-[12px] font-semibold text-foreground">{stage}</span>
                  <span className="rounded-full bg-surface px-2 py-0.5 text-[11px] font-semibold tabular-nums">{list.length}</span>
                </div>
                <div className="space-y-2 max-h-[65vh] overflow-y-auto">
                  {list.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => navigate(`/projects/${p.id}`)}
                      className="w-full text-left rounded-md border bg-surface p-2.5 shadow-card hover:border-primary/40 transition-colors"
                    >
                      <p className="font-mono-tech text-[11px] text-primary font-medium">{p.ref}</p>
                      <p className="text-[12.5px] font-medium text-foreground mt-0.5 line-clamp-2">{p.name}</p>
                      <div className="mt-2 flex items-center justify-between text-[11px] text-muted">
                        <span className="tabular-nums font-medium text-foreground">{formatINR(p.contractValuePaise)}</span>
                        <span className="tabular-nums">{p.progress}%</span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal open={open} onOpenChange={setOpen} title="Create Installation Project" size="md">
        <form onSubmit={handleCreate} className="space-y-3 text-[13px]">
          <label className="block space-y-1">
            <span className="text-[12px] font-medium text-foreground-secondary">Project Name *</span>
            <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="h-9 w-full rounded-sm border bg-background px-2.5" />
          </label>
          <label className="block space-y-1">
            <span className="text-[12px] font-medium text-foreground-secondary">Customer *</span>
            <select required value={form.customerId} onChange={(e) => setForm({ ...form, customerId: e.target.value, siteId: '' })} className="h-9 w-full rounded-sm border bg-background px-2.5">
              <option value="">Select customer...</option>
              {data?.customers.map((c) => <option key={c.id} value={c.id}>{c.displayName}</option>)}
            </select>
          </label>
          <label className="block space-y-1">
            <span className="text-[12px] font-medium text-foreground-secondary">Site *</span>
            <select required value={form.siteId} onChange={(e) => setForm({ ...form, siteId: e.target.value })} className="h-9 w-full rounded-sm border bg-background px-2.5">
              <option value="">Select site...</option>
              {sites.map((s) => <option key={s.id} value={s.id}>{s.siteName}</option>)}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="text-[12px] font-medium text-foreground-secondary">Contract Value (₹)</span>
              <input type="number" min={0} value={form.contractValue} onChange={(e) => setForm({ ...form, contractValue: Number(e.target.value) })} className="h-9 w-full rounded-sm border bg-background px-2.5 tabular-nums" />
            </label>
            <label className="space-y-1">
              <span className="text-[12px] font-medium text-foreground-secondary">Target Completion</span>
              <input type="date" value={form.targetEndDate} onChange={(e) => setForm({ ...form, targetEndDate: e.target.value })} className="h-9 w-full rounded-sm border bg-background px-2.5" />
            </label>
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t">
            <button type="button" onClick={() => setOpen(false)} className="h-9 rounded-sm border px-3">Cancel</button>
            <button type="submit" className="h-9 rounded-sm bg-primary px-4 font-medium text-white">Create Project</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
