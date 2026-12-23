import React, { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import type { ColumnDef } from '@tanstack/react-table';
import { db } from '@/database/db';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable } from '@/components/tables/DataTable';
import { StatusBadge } from '@/components/common/StatusBadge';
import { formatDate } from '@/utils/format';
import type { AttendanceRecord, Employee } from '@/types/entities';

export const TechniciansPage: React.FC = () => {
  const data = useLiveQuery(async () => {
    const [employees, branches, workOrders] = await Promise.all([
      db.employees.toArray(), db.branches.toArray(), db.workOrders.toArray(),
    ]);
    return { employees, branches, workOrders };
  }, []);

  const rows = useMemo(() => {
    if (!data) return [];
    const brMap = new Map(data.branches.map((b) => [b.id, b.name]));
    return data.employees
      .filter((e) => e.isTechnician)
      .map((e) => ({
        ...e,
        branchName: brMap.get(e.branchId) || 'Branch',
        openJobs: data.workOrders.filter((w) => w.assignedTechnicianId === e.id && !['Completed', 'Verified', 'Cancelled'].includes(w.status)).length,
        completedJobs: data.workOrders.filter((w) => w.assignedTechnicianId === e.id && ['Completed', 'Verified'].includes(w.status)).length,
      }));
  }, [data]);

  type Row = Employee & { branchName: string; openJobs: number; completedJobs: number };
  const columns: ColumnDef<Row>[] = useMemo(() => [
    { accessorKey: 'ref', header: 'Emp ID', cell: ({ row }) => <span className="font-mono-tech text-[12px] text-primary">{row.original.ref}</span> },
    { accessorKey: 'fullName', header: 'Technician', cell: ({ row }) => <div><p className="font-medium">{row.original.fullName}</p><p className="text-[11px] text-muted">{row.original.designation}</p></div> },
    { accessorKey: 'branchName', header: 'Branch' },
    { accessorKey: 'experienceYears', header: 'Exp.', cell: ({ row }) => `${row.original.experienceYears} yrs` },
    { accessorKey: 'openJobs', header: 'Open WOs', cell: ({ row }) => <span className="tabular-nums font-medium">{row.original.openJobs}</span> },
    { accessorKey: 'completedJobs', header: 'Completed', cell: ({ row }) => <span className="tabular-nums text-success font-medium">{row.original.completedJobs}</span> },
    { accessorKey: 'availability', header: 'Availability', cell: ({ row }) => <StatusBadge status={row.original.availability} /> },
  ], []);

  return (
    <div>
      <PageHeader title="Technicians" description="Field installation and maintenance technicians (fictional demonstration profiles)." />
      <DataTable data={rows} columns={columns} searchPlaceholder="Search technician, branch..." exportFileName="leo-technicians" />
    </div>
  );
};

export const StaffPage: React.FC = () => {
  const data = useLiveQuery(async () => {
    const [employees, branches] = await Promise.all([db.employees.toArray(), db.branches.toArray()]);
    return { employees, branches };
  }, []);

  const rows = useMemo(() => {
    if (!data) return [];
    const brMap = new Map(data.branches.map((b) => [b.id, b.name]));
    return data.employees.map((e) => ({ ...e, branchName: brMap.get(e.branchId) || 'Branch' }));
  }, [data]);

  type Row = Employee & { branchName: string };
  const columns: ColumnDef<Row>[] = useMemo(() => [
    { accessorKey: 'ref', header: 'Emp ID', cell: ({ row }) => <span className="font-mono-tech text-[12px] text-primary">{row.original.ref}</span> },
    { accessorKey: 'fullName', header: 'Name', cell: ({ row }) => <span className="font-medium">{row.original.fullName}</span> },
    { accessorKey: 'department', header: 'Department' },
    { accessorKey: 'designation', header: 'Designation' },
    { accessorKey: 'branchName', header: 'Branch' },
    { accessorKey: 'joiningDate', header: 'Joined', cell: ({ row }) => formatDate(row.original.joiningDate) },
    { accessorKey: 'status', header: 'Status', cell: ({ row }) => <StatusBadge status={row.original.status} /> },
  ], []);

  return (
    <div>
      <PageHeader title="Staff Management" description="Directory of all demonstration employees across operations, sales, service, inventory, and finance." />
      <DataTable data={rows} columns={columns} searchPlaceholder="Search employee, department..." exportFileName="leo-staff" />
    </div>
  );
};

export const AttendancePage: React.FC = () => {
  const data = useLiveQuery(async () => {
    const [records, employees] = await Promise.all([db.attendanceRecords.orderBy('date').reverse().toArray(), db.employees.toArray()]);
    return { records, employees };
  }, []);

  const rows = useMemo(() => {
    if (!data) return [];
    const empMap = new Map(data.employees.map((e) => [e.id, e.fullName]));
    return data.records.map((r) => ({ ...r, empName: empMap.get(r.employeeId) || 'Employee' }));
  }, [data]);

  type Row = AttendanceRecord & { empName: string };
  const columns: ColumnDef<Row>[] = useMemo(() => [
    { accessorKey: 'date', header: 'Date', cell: ({ row }) => formatDate(row.original.date) },
    { accessorKey: 'empName', header: 'Employee', cell: ({ row }) => <span className="font-medium">{row.original.empName}</span> },
    { accessorKey: 'checkIn', header: 'Check-In', cell: ({ row }) => <span className="font-mono-tech text-[12px]">{row.original.checkIn || '—'}</span> },
    { accessorKey: 'checkOut', header: 'Check-Out', cell: ({ row }) => <span className="font-mono-tech text-[12px]">{row.original.checkOut || '—'}</span> },
    { accessorKey: 'hoursWorked', header: 'Hours', cell: ({ row }) => <span className="tabular-nums">{row.original.hoursWorked.toFixed(1)} h</span> },
    { accessorKey: 'status', header: 'Status', cell: ({ row }) => <StatusBadge status={row.original.status} /> },
  ], []);

  return (
    <div>
      <PageHeader title="Attendance" description="Frontend-only demonstration attendance register (no biometric or location tracking)." />
      <DataTable data={rows} columns={columns} searchPlaceholder="Search employee, date..." exportFileName="leo-attendance" />
    </div>
  );
};

export const TechnicianPerformancePage: React.FC = () => {
  const data = useLiveQuery(async () => {
    const [employees, workOrders] = await Promise.all([db.employees.toArray(), db.workOrders.toArray()]);
    return { employees, workOrders };
  }, []);

  const rows = useMemo(() => {
    if (!data) return [];
    const today = new Date().toISOString().slice(0, 10);
    return data.employees
      .filter((e) => e.isTechnician)
      .map((e) => {
        const wos = data.workOrders.filter((w) => w.assignedTechnicianId === e.id);
        const completed = wos.filter((w) => ['Completed', 'Verified'].includes(w.status)).length;
        const verified = wos.filter((w) => w.status === 'Verified').length;
        const overdue = wos.filter((w) => w.scheduledDate < today && !['Completed', 'Verified', 'Cancelled'].includes(w.status)).length;
        const rate = wos.length > 0 ? Math.round((completed / wos.length) * 100) : 0;
        return { id: e.id, ref: e.ref, name: e.fullName, assigned: wos.length, completed, verified, overdue, rate };
      });
  }, [data]);

  type Row = (typeof rows)[number];
  const columns: ColumnDef<Row>[] = useMemo(() => [
    { accessorKey: 'ref', header: 'Emp ID', cell: ({ row }) => <span className="font-mono-tech text-[12px] text-primary">{row.original.ref}</span> },
    { accessorKey: 'name', header: 'Technician', cell: ({ row }) => <span className="font-medium">{row.original.name}</span> },
    { accessorKey: 'assigned', header: 'Assigned', cell: ({ row }) => <span className="tabular-nums">{row.original.assigned}</span> },
    { accessorKey: 'completed', header: 'Completed', cell: ({ row }) => <span className="tabular-nums text-success font-medium">{row.original.completed}</span> },
    { accessorKey: 'verified', header: 'Verified', cell: ({ row }) => <span className="tabular-nums">{row.original.verified}</span> },
    { accessorKey: 'overdue', header: 'Overdue', cell: ({ row }) => <span className={`tabular-nums font-medium ${row.original.overdue > 0 ? 'text-critical' : ''}`}>{row.original.overdue}</span> },
    { accessorKey: 'rate', header: 'Completion %', cell: ({ row }) => <span className="tabular-nums font-semibold">{row.original.rate}%</span> },
  ], []);

  return (
    <div>
      <PageHeader title="Technician Performance" description="Calculated strictly from recorded work order assignments and completions (demo data)." />
      <DataTable data={rows} columns={columns} searchPlaceholder="Search technician..." exportFileName="leo-technician-performance" />
    </div>
  );
};
