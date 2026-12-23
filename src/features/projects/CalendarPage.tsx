import React, { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Plus, AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';
import { db, nextRefNumber } from '@/database/db';
import { PageHeader } from '@/components/common/PageHeader';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Modal } from '@/components/common/Modal';
import { formatDateTime, nowISO } from '@/utils/format';
import { createId } from '@/utils/id';
import { hasAppointmentConflict } from '@/domain/calculations';
import type { AppointmentType } from '@/types/entities';

const APT_TYPES: AppointmentType[] = ['Site Survey', 'New Installation', 'Additional Equipment Installation', 'Equipment Replacement', 'Maintenance Visit', 'Service Visit', 'Customer Handover'];

export const CalendarPage: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [dateFilter, setDateFilter] = useState('');
  const [techFilter, setTechFilter] = useState('all');
  const [form, setForm] = useState({ customerId: '', siteId: '', technicianId: '', type: 'New Installation' as AppointmentType, startDateTime: `${new Date().toISOString().slice(0, 10)}T10:00`, durationMinutes: 90, notes: '' });

  const data = useLiveQuery(async () => {
    const [appointments, customers, sites, employees] = await Promise.all([
      db.appointments.orderBy('startDateTime').toArray(),
      db.customers.toArray(),
      db.customerSites.toArray(),
      db.employees.toArray(),
    ]);
    return { appointments, customers, sites, employees };
  }, []);

  const filtered = useMemo(() => {
    if (!data) return [];
    const cusMap = new Map(data.customers.map((c) => [c.id, c.displayName]));
    const siteMap = new Map(data.sites.map((s) => [s.id, s.siteName]));
    const empMap = new Map(data.employees.map((e) => [e.id, e.fullName]));
    return data.appointments
      .filter((a) => (techFilter === 'all' || a.technicianId === techFilter) && (!dateFilter || a.startDateTime.startsWith(dateFilter)))
      .map((a) => ({
        ...a,
        customerName: cusMap.get(a.customerId) || 'Customer',
        siteName: siteMap.get(a.siteId) || 'Site',
        techName: empMap.get(a.technicianId) || 'Technician',
      }));
  }, [data, techFilter, dateFilter]);

  const conflict = useMemo(() => {
    if (!data || !form.technicianId || !form.startDateTime) return undefined;
    const start = new Date(form.startDateTime);
    const end = new Date(start.getTime() + Number(form.durationMinutes) * 60000);
    return hasAppointmentConflict(data.appointments, form.technicianId, start.toISOString(), end.toISOString());
  }, [data, form.technicianId, form.startDateTime, form.durationMinutes]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.customerId || !form.technicianId) return;
    if (conflict) {
      toast.error(`Conflict detected with ${conflict.ref} for this technician.`);
      return;
    }
    const start = new Date(form.startDateTime);
    const end = new Date(start.getTime() + Number(form.durationMinutes) * 60000);
    const cus = data?.customers.find((c) => c.id === form.customerId);
    const ref = await nextRefNumber('appointment');
    const now = nowISO();
    await db.appointments.add({
      id: createId('apt'),
      ref,
      customerId: form.customerId,
      siteId: form.siteId || data?.sites.find((s) => s.customerId === form.customerId)?.id || 'site-1',
      branchId: cus?.branchId || 'br-cbe',
      type: form.type,
      technicianId: form.technicianId,
      startDateTime: start.toISOString(),
      endDateTime: end.toISOString(),
      durationMinutes: Number(form.durationMinutes),
      priority: 'Normal',
      status: 'Scheduled',
      notes: form.notes,
      createdAt: now,
      updatedAt: now,
    });
    toast.success(`Appointment ${ref} scheduled`);
    setOpen(false);
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Installation Calendar"
        description="Schedule installations, surveys, and service visits with automatic overlap conflict detection."
        actions={
          <button type="button" onClick={() => setOpen(true)} className="inline-flex h-9 items-center gap-1.5 rounded-sm bg-primary px-3 text-[13px] font-medium text-white hover:opacity-90">
            <Plus className="h-4 w-4" /> New Appointment
          </button>
        }
      />

      <div className="flex flex-wrap gap-2 items-center rounded-lg border bg-surface p-3">
        <input type="date" value={dateFilter} onChange={(e) => setDateFilter(e.target.value)} className="h-8 rounded-sm border bg-background px-2 text-[12.5px]" />
        <select value={techFilter} onChange={(e) => setTechFilter(e.target.value)} className="h-8 rounded-sm border bg-background px-2 text-[12.5px]">
          <option value="all">All Technicians</option>
          {data?.employees.filter((e) => e.isTechnician).map((t) => <option key={t.id} value={t.id}>{t.fullName}</option>)}
        </select>
        {(dateFilter || techFilter !== 'all') && (
          <button type="button" onClick={() => { setDateFilter(''); setTechFilter('all'); }} className="text-[12px] text-primary hover:underline px-2">Clear Filters</button>
        )}
        <span className="ml-auto text-[12px] text-muted tabular-nums">{filtered.length} appointments</span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
        {filtered.slice(0, 36).map((a) => (
          <div key={a.id} className="rounded-lg border bg-surface p-3.5 shadow-card space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-mono-tech text-[11.5px] font-medium text-primary">{a.ref}</p>
                <p className="font-semibold text-[13.5px] text-foreground">{a.type}</p>
              </div>
              <StatusBadge status={a.status} />
            </div>
            <p className="text-[12.5px] text-foreground">{a.customerName}</p>
            <p className="text-[12px] text-muted truncate">{a.siteName}</p>
            <div className="flex items-center justify-between border-t pt-2 text-[12px]">
              <span className="font-medium text-foreground-secondary">{a.techName}</span>
              <span className="font-mono-tech text-muted">{formatDateTime(a.startDateTime)}</span>
            </div>
          </div>
        ))}
      </div>

      <Modal open={open} onOpenChange={setOpen} title="Schedule Appointment" size="md">
        <form onSubmit={handleCreate} className="space-y-3 text-[13px]">
          <label className="block space-y-1">
            <span className="text-[12px] font-medium text-foreground-secondary">Customer *</span>
            <select required value={form.customerId} onChange={(e) => setForm({ ...form, customerId: e.target.value })} className="h-9 w-full rounded-sm border bg-background px-2.5">
              <option value="">Select customer...</option>
              {data?.customers.map((c) => <option key={c.id} value={c.id}>{c.displayName}</option>)}
            </select>
          </label>
          <label className="block space-y-1">
            <span className="text-[12px] font-medium text-foreground-secondary">Technician *</span>
            <select required value={form.technicianId} onChange={(e) => setForm({ ...form, technicianId: e.target.value })} className="h-9 w-full rounded-sm border bg-background px-2.5">
              <option value="">Select technician...</option>
              {data?.employees.filter((e) => e.isTechnician).map((t) => <option key={t.id} value={t.id}>{t.fullName} ({t.availability})</option>)}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="text-[12px] font-medium text-foreground-secondary">Type</span>
              <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as AppointmentType })} className="h-9 w-full rounded-sm border bg-background px-2.5">
                {APT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-[12px] font-medium text-foreground-secondary">Duration (min)</span>
              <input type="number" min={30} step={15} value={form.durationMinutes} onChange={(e) => setForm({ ...form, durationMinutes: Number(e.target.value) })} className="h-9 w-full rounded-sm border bg-background px-2.5 tabular-nums" />
            </label>
          </div>
          <label className="block space-y-1">
            <span className="text-[12px] font-medium text-foreground-secondary">Start Date & Time *</span>
            <input required type="datetime-local" value={form.startDateTime} onChange={(e) => setForm({ ...form, startDateTime: e.target.value })} className="h-9 w-full rounded-sm border bg-background px-2.5" />
          </label>
          {conflict && (
            <div className="flex items-center gap-2 rounded-sm border border-critical/30 bg-critical-soft px-3 py-2 text-[12px] text-critical">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>Schedule conflict detected with {conflict.ref} ({formatDateTime(conflict.startDateTime)}).</span>
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2 border-t">
            <button type="button" onClick={() => setOpen(false)} className="h-9 rounded-sm border px-3">Cancel</button>
            <button type="submit" disabled={!!conflict} className="h-9 rounded-sm bg-primary px-4 font-medium text-white disabled:opacity-50">Save Appointment</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
