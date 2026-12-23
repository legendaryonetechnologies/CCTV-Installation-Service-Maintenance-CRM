import React, { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { HardHat, Calendar, Wrench } from 'lucide-react';
import { toast } from 'sonner';
import { db } from '@/database/db';
import { PageHeader } from '@/components/common/PageHeader';
import { StatusBadge } from '@/components/common/StatusBadge';
import { nowISO } from '@/utils/format';

export const DispatchPage: React.FC = () => {
  const data = useLiveQuery(async () => {
    const [employees, workOrders, branches, customers] = await Promise.all([
      db.employees.toArray(),
      db.workOrders.toArray(),
      db.branches.toArray(),
      db.customers.toArray(),
    ]);
    return { employees, workOrders, branches, customers };
  }, []);

  const technicians = useMemo(() => (data?.employees || []).filter((e) => e.isTechnician), [data?.employees]);
  const openWOs = useMemo(
    () => (data?.workOrders || []).filter((w) => !['Completed', 'Verified', 'Cancelled'].includes(w.status)),
    [data?.workOrders]
  );
  const cusMap = useMemo(() => new Map((data?.customers || []).map((c) => [c.id, c.displayName])), [data?.customers]);
  const brMap = useMemo(() => new Map((data?.branches || []).map((b) => [b.id, b.name])), [data?.branches]);

  const assignTech = async (woId: string, techId: string) => {
    await db.workOrders.update(woId, { assignedTechnicianId: techId, status: 'Assigned', updatedAt: nowISO() });
    toast.success('Work order technician updated');
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Technician Dispatch"
        description="Workload allocation and schedule planning using recorded branch and availability data (no live GPS tracking)."
      />

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
        {technicians.map((t) => {
          const assigned = openWOs.filter((w) => w.assignedTechnicianId === t.id);
          return (
            <div key={t.id} className="rounded-lg border bg-surface p-3.5 shadow-card space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary-soft text-primary shrink-0">
                    <HardHat className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-[13.5px] truncate">{t.fullName}</p>
                    <p className="text-[11.5px] text-muted truncate">{brMap.get(t.branchId) || 'Branch'} · {t.designation}</p>
                  </div>
                </div>
                <StatusBadge status={t.availability} />
              </div>
              <div className="flex items-center justify-between text-[12px] border-t pt-2">
                <span className="inline-flex items-center gap-1 text-foreground-secondary"><Wrench className="h-3.5 w-3.5" /> Open Jobs: <strong className="tabular-nums text-foreground">{assigned.length}</strong></span>
                <span className="inline-flex items-center gap-1 text-muted"><Calendar className="h-3.5 w-3.5" /> {t.workingHours}</span>
              </div>
            </div>
          );
        })}
      </div>

      <div className="rounded-lg border bg-surface p-4 shadow-card">
        <h2 className="font-heading text-[16px] font-semibold mb-3">Active Work Order Allocation ({openWOs.length})</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[12.5px]">
            <thead className="bg-surface-secondary text-[11px] uppercase">
              <tr>
                <th className="p-2">WO #</th>
                <th className="p-2">Customer</th>
                <th className="p-2">Type</th>
                <th className="p-2">Priority</th>
                <th className="p-2">Scheduled</th>
                <th className="p-2">Status</th>
                <th className="p-2">Assign / Reassign</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {openWOs.slice(0, 25).map((wo) => (
                <tr key={wo.id}>
                  <td className="p-2 font-mono-tech text-primary font-medium">{wo.ref}</td>
                  <td className="p-2 max-w-[180px] truncate">{cusMap.get(wo.customerId) || 'Customer'}</td>
                  <td className="p-2">{wo.type}</td>
                  <td className="p-2"><StatusBadge status={wo.priority} /></td>
                  <td className="p-2 font-mono-tech text-[12px]">{wo.scheduledDate}</td>
                  <td className="p-2"><StatusBadge status={wo.status} /></td>
                  <td className="p-2">
                    <select
                      value={wo.assignedTechnicianId || ''}
                      onChange={(e) => assignTech(wo.id, e.target.value)}
                      className="h-8 rounded-sm border bg-background px-2 text-[12px]"
                    >
                      <option value="">Unassigned</option>
                      {technicians.map((t) => <option key={t.id} value={t.id}>{t.fullName}</option>)}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
