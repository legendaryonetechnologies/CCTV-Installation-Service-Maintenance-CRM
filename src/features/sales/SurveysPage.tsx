import React, { useMemo, useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import type { ColumnDef } from '@tanstack/react-table';
import { Plus, FileSpreadsheet } from 'lucide-react';
import { toast } from 'sonner';
import { db, nextRefNumber } from '@/database/db';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable } from '@/components/tables/DataTable';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Modal } from '@/components/common/Modal';
import { formatDate, nowISO } from '@/utils/format';
import { createId } from '@/utils/id';
import type { SiteSurvey, SurveyStatus } from '@/types/entities';

export const SurveysPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<SiteSurvey | null>(null);
  const [form, setForm] = useState({ customerId: '', siteId: '', assignedTechnicianId: '', scheduledDate: new Date().toISOString().slice(0, 10), customerRequirements: '', approxProductQuantities: '8 IP cameras, 1 NVR, 2TB drive', cableInfrastructure: 'Conduit routing observed', powerAvailability: 'Standard AC mains observed', estimatedLabourHours: 8 });

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      setOpen(true);
      searchParams.delete('new');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const data = useLiveQuery(async () => {
    const [surveys, customers, sites, employees] = await Promise.all([
      db.siteSurveys.toArray(),
      db.customers.toArray(),
      db.customerSites.toArray(),
      db.employees.toArray(),
    ]);
    return { surveys, customers, sites, employees };
  }, []);

  const rows = useMemo(() => {
    if (!data) return [];
    const cusMap = new Map(data.customers.map((c) => [c.id, c.displayName]));
    const siteMap = new Map(data.sites.map((s) => [s.id, s.siteName]));
    const empMap = new Map(data.employees.map((e) => [e.id, e.fullName]));
    return data.surveys.map((s) => ({
      ...s,
      customerName: cusMap.get(s.customerId) || 'Customer',
      siteName: siteMap.get(s.siteId) || 'Site',
      techName: empMap.get(s.assignedTechnicianId) || 'Unassigned',
    }));
  }, [data]);

  const availableSites = useMemo(
    () => (data?.sites || []).filter((s) => s.customerId === form.customerId),
    [data?.sites, form.customerId]
  );

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.customerId || !form.siteId) {
      toast.error('Please select customer and site.');
      return;
    }
    const cus = data?.customers.find((c) => c.id === form.customerId);
    const site = data?.sites.find((s) => s.id === form.siteId);
    const ref = await nextRefNumber('survey');
    const now = nowISO();
    await db.siteSurveys.add({
      id: createId('sur'),
      ref,
      customerId: form.customerId,
      siteId: form.siteId,
      branchId: cus?.branchId || 'br-cbe',
      requestedDate: new Date().toISOString().slice(0, 10),
      scheduledDate: form.scheduledDate,
      assignedTechnicianId: form.assignedTechnicianId || data?.employees.find((x) => x.isTechnician)?.id || 'emp-13',
      siteCategory: site?.category || 'Office',
      customerRequirements: form.customerRequirements || 'Pre-installation requirements assessment',
      approxProductQuantities: form.approxProductQuantities,
      existingSystemSummary: site?.existingSystemSummary || 'None recorded',
      environmentalConsiderations: 'Standard indoor / covered exterior',
      equipmentPreferences: '4MP IP Cameras',
      cableInfrastructure: form.cableInfrastructure,
      powerAvailability: form.powerAvailability,
      networkReadiness: 'LAN observed near rack area',
      installationAccessibility: 'Business hours ladder access',
      estimatedLabourHours: Number(form.estimatedLabourHours) || 8,
      customerAuthorized: true,
      technicianNotes: 'Observations recorded for quotation only.',
      status: 'Scheduled',
      createdAt: now,
      updatedAt: now,
    });
    toast.success(`Site survey ${ref} scheduled`);
    setOpen(false);
  };

  const updateStatus = async (survey: SiteSurvey, status: SurveyStatus) => {
    await db.siteSurveys.update(survey.id, { status, updatedAt: nowISO() });
    setSelected({ ...survey, status });
    toast.success(`Survey marked ${status}`);
  };

  type Row = SiteSurvey & { customerName: string; siteName: string; techName: string };
  const columns: ColumnDef<Row>[] = useMemo(() => [
    { accessorKey: 'ref', header: 'Survey ID', cell: ({ row }) => <span className="font-mono-tech text-[12px] font-medium text-primary">{row.original.ref}</span> },
    { accessorKey: 'customerName', header: 'Customer' },
    { accessorKey: 'siteName', header: 'Site', cell: ({ row }) => <span className="max-w-[180px] truncate block">{row.original.siteName}</span> },
    { accessorKey: 'techName', header: 'Technician' },
    { accessorKey: 'scheduledDate', header: 'Scheduled', cell: ({ row }) => formatDate(row.original.scheduledDate) },
    { accessorKey: 'estimatedLabourHours', header: 'Est. Hours', cell: ({ row }) => `${row.original.estimatedLabourHours} hrs` },
    { accessorKey: 'status', header: 'Status', cell: ({ row }) => <StatusBadge status={row.original.status} /> },
  ], []);

  return (
    <div>
      <PageHeader
        title="Site Surveys"
        description="Pre-installation site requirements assessments and technician observations."
        actions={
          <button type="button" onClick={() => setOpen(true)} className="inline-flex h-9 items-center gap-1.5 rounded-sm bg-primary px-3 text-[13px] font-medium text-white hover:opacity-90">
            <Plus className="h-4 w-4" /> Schedule Survey
          </button>
        }
      />
      <DataTable data={rows} columns={columns} searchPlaceholder="Search survey ID, customer, site..." exportFileName="leo-site-surveys" onRowClick={(r) => setSelected(r)} />

      <Modal open={open} onOpenChange={setOpen} title="Schedule Site Survey" size="md">
        <form onSubmit={handleCreate} className="space-y-3 text-[13px]">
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
              {availableSites.map((s) => <option key={s.id} value={s.id}>{s.siteName}</option>)}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="text-[12px] font-medium text-foreground-secondary">Assigned Technician</span>
              <select value={form.assignedTechnicianId} onChange={(e) => setForm({ ...form, assignedTechnicianId: e.target.value })} className="h-9 w-full rounded-sm border bg-background px-2.5">
                <option value="">Auto-assign</option>
                {data?.employees.filter((e) => e.isTechnician).map((t) => <option key={t.id} value={t.id}>{t.fullName}</option>)}
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-[12px] font-medium text-foreground-secondary">Scheduled Date</span>
              <input type="date" value={form.scheduledDate} onChange={(e) => setForm({ ...form, scheduledDate: e.target.value })} className="h-9 w-full rounded-sm border bg-background px-2.5" />
            </label>
          </div>
          <label className="block space-y-1">
            <span className="text-[12px] font-medium text-foreground-secondary">Customer Requirements</span>
            <textarea rows={2} value={form.customerRequirements} onChange={(e) => setForm({ ...form, customerRequirements: e.target.value })} className="w-full rounded-sm border bg-background px-2.5 py-1.5" />
          </label>
          <label className="block space-y-1">
            <span className="text-[12px] font-medium text-foreground-secondary">Approx. Equipment Quantities</span>
            <input value={form.approxProductQuantities} onChange={(e) => setForm({ ...form, approxProductQuantities: e.target.value })} className="h-9 w-full rounded-sm border bg-background px-2.5" />
          </label>
          <div className="flex justify-end gap-2 pt-2 border-t">
            <button type="button" onClick={() => setOpen(false)} className="h-9 rounded-sm border px-3">Cancel</button>
            <button type="submit" className="h-9 rounded-sm bg-primary px-4 font-medium text-white">Schedule Survey</button>
          </div>
        </form>
      </Modal>

      <Modal open={!!selected} onOpenChange={(o) => !o && setSelected(null)} title={selected ? `${selected.ref} — Site Survey` : 'Survey'} size="md">
        {selected && (
          <div className="space-y-3 text-[13px]">
            <div className="flex items-center justify-between pb-2 border-b">
              <StatusBadge status={selected.status} />
              <div className="flex gap-2">
                {selected.status !== 'Completed' && (
                  <button type="button" onClick={() => updateStatus(selected, 'Completed')} className="h-8 rounded-sm bg-success px-3 text-[12px] font-medium text-white">Mark Completed</button>
                )}
                <button type="button" onClick={() => { setSelected(null); navigate(`/quotations/new?customerId=${selected.customerId}&siteId=${selected.siteId}&surveyId=${selected.id}`); }} className="inline-flex h-8 items-center gap-1 rounded-sm bg-primary px-3 text-[12px] font-medium text-white">
                  <FileSpreadsheet className="h-3.5 w-3.5" /> Create Quotation
                </button>
              </div>
            </div>
            <p><strong>Requirements:</strong> {selected.customerRequirements}</p>
            <p><strong>Equipment Notes:</strong> {selected.approxProductQuantities}</p>
            <p><strong>Cable Infrastructure:</strong> {selected.cableInfrastructure}</p>
            <p><strong>Power Observation:</strong> {selected.powerAvailability}</p>
            <p><strong>Network Readiness:</strong> {selected.networkReadiness}</p>
            <p className="text-[11.5px] text-muted border-t pt-2">Note: These fields record professional observations and customer requirements only and do not certify safety or regulatory compliance.</p>
          </div>
        )}
      </Modal>
    </div>
  );
};
