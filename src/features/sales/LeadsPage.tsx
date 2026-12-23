import React, { useMemo, useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import type { ColumnDef } from '@tanstack/react-table';
import { Plus, UserCheck, MessageSquarePlus } from 'lucide-react';
import { toast } from 'sonner';
import { db, logActivity, nextRefNumber } from '@/database/db';
import { useAppStore } from '@/stores/useAppStore';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable } from '@/components/tables/DataTable';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Modal } from '@/components/common/Modal';
import { formatDate, formatINR, nowISO, rupeesToPaise } from '@/utils/format';
import { createId } from '@/utils/id';
import type { CustomerCategory, Lead, LeadSource, LeadStatus, SiteCategory } from '@/types/entities';
import { ROLES } from '@/config/roles';

const LEAD_STATUSES: LeadStatus[] = [
  'New', 'Contacted', 'Follow-up Scheduled', 'Survey Required', 'Quotation Prepared', 'Negotiation', 'Won', 'Lost', 'On Hold',
];
const LEAD_SOURCES: LeadSource[] = [
  'Direct enquiry', 'Existing customer referral', 'Website enquiry', 'Showroom visit',
  'Business referral', 'Local advertisement', 'Social media', 'Telephone enquiry',
];
const CUSTOMER_CATEGORIES: CustomerCategory[] = [
  'Residential', 'Retail Store', 'Office', 'Commercial Building', 'Factory',
  'Warehouse', 'Educational Institution', 'Hospital', 'Apartment Association', 'Hospitality Business',
];

export const LeadsPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const branchId = useAppStore((s) => s.activeBranchId);
  const roleId = useAppStore((s) => s.activeRoleId);
  const userName = useAppStore((s) => s.activeUserName);

  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [createOpen, setCreateOpen] = useState(false);
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [followUpNote, setFollowUpNote] = useState('');

  const [form, setForm] = useState({
    customerName: '',
    businessName: '',
    customerType: 'Retail Store' as CustomerCategory,
    phone: '',
    email: '',
    city: 'Coimbatore',
    siteCategory: 'Retail showroom' as SiteCategory,
    approxQty: 8,
    requirement: '',
    estimatedValue: 45000,
    source: 'Direct enquiry' as LeadSource,
    nextFollowUpDate: new Date().toISOString().slice(0, 10),
    notes: '',
  });

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      setCreateOpen(true);
      searchParams.delete('new');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const leads = useLiveQuery(() => db.leads.orderBy('createdAt').reverse().toArray(), []) || [];
  const employees = useLiveQuery(() => db.employees.toArray(), []) || [];
  const branches = useLiveQuery(() => db.branches.toArray(), []) || [];
  const empMap = useMemo(() => new Map(employees.map((e) => [e.id, e.fullName])), [employees]);

  const filtered = useMemo(() => {
    return leads.filter((l) => {
      if (branchId !== 'all' && l.branchId !== branchId) return false;
      if (statusFilter !== 'all' && l.status !== statusFilter) return false;
      return true;
    });
  }, [leads, branchId, statusFilter]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.customerName.trim() || !form.requirement.trim()) {
      toast.error('Customer name and requirement are required.');
      return;
    }
    const ref = await nextRefNumber('lead');
    const now = nowISO();
    const assigned = employees.find((x) => x.roleId === 'sales')?.id || employees[0]?.id || 'emp-1';
    const bId = branchId !== 'all' ? branchId : branches[0]?.id || 'br-cbe';
    const newLead: Lead = {
      id: createId('lead'),
      ref,
      customerName: form.customerName.trim(),
      customerType: form.customerType,
      businessName: form.businessName.trim() || form.customerName.trim(),
      phone: form.phone.trim() || '+91 98XXX XXXXX',
      email: form.email.trim() || 'prospect@example.com',
      city: form.city.trim(),
      branchId: bId,
      siteCategory: form.siteCategory,
      approxQty: Number(form.approxQty) || 4,
      requirement: form.requirement.trim(),
      existingSystem: 'None',
      estimatedValuePaise: rupeesToPaise(Number(form.estimatedValue) || 0),
      source: form.source,
      assignedExecutiveId: assigned,
      nextFollowUpDate: form.nextFollowUpDate,
      status: 'New',
      notes: form.notes.trim(),
      followUps: [],
      createdAt: now,
      updatedAt: now,
    };
    await db.leads.add(newLead);
    await logActivity({ userName, roleLabel: ROLES[roleId].label, actionType: 'Created', module: 'Leads', recordRef: ref, description: `Created lead for ${newLead.businessName}` });
    toast.success(`Lead ${ref} created`);
    setCreateOpen(false);
    setForm({ customerName: '', businessName: '', customerType: 'Retail Store', phone: '', email: '', city: 'Coimbatore', siteCategory: 'Retail showroom', approxQty: 8, requirement: '', estimatedValue: 45000, source: 'Direct enquiry', nextFollowUpDate: new Date().toISOString().slice(0, 10), notes: '' });
  };

  const handleConvertToCustomer = async (lead: Lead) => {
    if (lead.convertedCustomerId) {
      navigate(`/customers/${lead.convertedCustomerId}`);
      return;
    }
    const cusRef = await nextRefNumber('customer');
    const siteRef = await nextRefNumber('site');
    const now = nowISO();
    const cusId = createId('cus');
    await db.transaction('rw', [db.customers, db.customerSites, db.leads], async () => {
      await db.customers.add({
        id: cusId,
        ref: cusRef,
        displayName: lead.businessName || lead.customerName,
        companyName: lead.businessName || lead.customerName,
        contactPerson: lead.customerName,
        phone: lead.phone,
        email: lead.email,
        billingAddress: lead.city,
        city: lead.city,
        state: 'Tamil Nadu',
        postalCode: '641001',
        taxRef: 'Sample Tax Ref',
        category: lead.customerType,
        paymentTerms: 'Net 15',
        branchId: lead.branchId,
        assignedExecutiveId: lead.assignedExecutiveId,
        sourceLeadId: lead.id,
        notes: `Converted from lead ${lead.ref}. ${lead.notes}`,
        status: 'Active',
        createdAt: now,
        updatedAt: now,
      });
      await db.customerSites.add({
        id: createId('site'),
        ref: siteRef,
        customerId: cusId,
        siteName: `${lead.businessName || lead.customerName} — Main Site`,
        category: lead.siteCategory,
        address: lead.city,
        city: lead.city,
        contactPerson: lead.customerName,
        phone: lead.phone,
        areaCount: 4,
        accessArrangements: 'Business hours',
        preferredServiceHours: '10:00 AM - 05:30 PM',
        existingSystemSummary: lead.existingSystem,
        authorizedWorkScope: lead.requirement,
        areaLabels: ['Entrance', 'Main Area'],
        notes: 'Created from lead conversion.',
        status: 'Active',
        createdAt: now,
        updatedAt: now,
      });
      await db.leads.update(lead.id, { status: 'Won', convertedCustomerId: cusId, updatedAt: now });
    });
    await logActivity({ userName, roleLabel: ROLES[roleId].label, actionType: 'Converted', module: 'Leads', recordRef: lead.ref, description: `Converted lead ${lead.ref} to customer ${cusRef}` });
    toast.success(`Converted to customer ${cusRef}`);
    setSelectedLead(null);
    navigate(`/customers/${cusId}`);
  };

  const handleAddFollowUp = async () => {
    if (!selectedLead || !followUpNote.trim()) return;
    const updatedFollowUps = [
      ...selectedLead.followUps,
      { id: createId('fu'), date: nowISO(), note: followUpNote.trim(), byEmployeeId: employees[0]?.id || 'emp-1' },
    ];
    await db.leads.update(selectedLead.id, { followUps: updatedFollowUps, updatedAt: nowISO() });
    setSelectedLead({ ...selectedLead, followUps: updatedFollowUps });
    setFollowUpNote('');
    toast.success('Follow-up logged');
  };

  const columns: ColumnDef<Lead>[] = useMemo(() => [
    { accessorKey: 'ref', header: 'Lead ID', cell: ({ row }) => <span className="font-mono-tech text-[12px] font-medium text-primary">{row.original.ref}</span> },
    { accessorKey: 'businessName', header: 'Business / Customer', cell: ({ row }) => <div><p className="font-medium text-foreground">{row.original.businessName}</p><p className="text-[11.5px] text-muted">{row.original.customerName}</p></div> },
    { accessorKey: 'requirement', header: 'Requirement', cell: ({ row }) => <span className="max-w-[210px] truncate block">{row.original.requirement}</span> },
    { accessorKey: 'city', header: 'Location' },
    { accessorKey: 'source', header: 'Source' },
    { accessorKey: 'estimatedValuePaise', header: 'Est. Value', cell: ({ row }) => <span className="tabular-nums font-medium">{formatINR(row.original.estimatedValuePaise)}</span> },
    { id: 'exec', header: 'Executive', accessorFn: (r) => empMap.get(r.assignedExecutiveId) || '—' },
    { accessorKey: 'nextFollowUpDate', header: 'Follow-up', cell: ({ row }) => <span className="text-[12px]">{formatDate(row.original.nextFollowUpDate)}</span> },
    { accessorKey: 'status', header: 'Status', cell: ({ row }) => <StatusBadge status={row.original.status} /> },
  ], [empMap]);

  return (
    <div>
      <PageHeader
        title="Leads & Enquiries"
        description="Manage prospective CCTV customers from initial enquiry through conversion."
        actions={
          <button type="button" onClick={() => setCreateOpen(true)} className="inline-flex h-9 items-center gap-1.5 rounded-sm bg-primary px-3 text-[13px] font-medium text-white hover:opacity-90">
            <Plus className="h-4 w-4" /> Add Lead
          </button>
        }
      />

      <DataTable
        data={filtered}
        columns={columns}
        searchPlaceholder="Search lead ID, customer, requirement, city..."
        exportFileName="leo-leads"
        onRowClick={(lead) => setSelectedLead(lead)}
        toolbarExtra={
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-8 rounded-sm border bg-background px-2 text-[12px]"
          >
            <option value="all">All Statuses</option>
            {LEAD_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        }
      />

      {/* Create Lead Modal */}
      <Modal open={createOpen} onOpenChange={setCreateOpen} title="Add New Lead" description="Record a prospective CCTV customer enquiry (demonstration data only)." size="lg">
        <form onSubmit={handleCreate} className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[13px]">
          <label className="space-y-1">
            <span className="text-[12px] font-medium text-foreground-secondary">Customer Name *</span>
            <input required value={form.customerName} onChange={(e) => setForm({ ...form, customerName: e.target.value })} className="h-9 w-full rounded-sm border bg-background px-2.5" />
          </label>
          <label className="space-y-1">
            <span className="text-[12px] font-medium text-foreground-secondary">Business Name</span>
            <input value={form.businessName} onChange={(e) => setForm({ ...form, businessName: e.target.value })} className="h-9 w-full rounded-sm border bg-background px-2.5" />
          </label>
          <label className="space-y-1">
            <span className="text-[12px] font-medium text-foreground-secondary">Customer Type</span>
            <select value={form.customerType} onChange={(e) => setForm({ ...form, customerType: e.target.value as CustomerCategory })} className="h-9 w-full rounded-sm border bg-background px-2.5">
              {CUSTOMER_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-[12px] font-medium text-foreground-secondary">Lead Source</span>
            <select value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value as LeadSource })} className="h-9 w-full rounded-sm border bg-background px-2.5">
              {LEAD_SOURCES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-[12px] font-medium text-foreground-secondary">Phone (Placeholder)</span>
            <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+91 98XXX XXXXX" className="h-9 w-full rounded-sm border bg-background px-2.5" />
          </label>
          <label className="space-y-1">
            <span className="text-[12px] font-medium text-foreground-secondary">Email</span>
            <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="name@example.com" className="h-9 w-full rounded-sm border bg-background px-2.5" />
          </label>
          <label className="space-y-1">
            <span className="text-[12px] font-medium text-foreground-secondary">City</span>
            <input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="h-9 w-full rounded-sm border bg-background px-2.5" />
          </label>
          <label className="space-y-1">
            <span className="text-[12px] font-medium text-foreground-secondary">Estimated Value (₹)</span>
            <input type="number" min={0} value={form.estimatedValue} onChange={(e) => setForm({ ...form, estimatedValue: Number(e.target.value) })} className="h-9 w-full rounded-sm border bg-background px-2.5 tabular-nums" />
          </label>
          <label className="sm:col-span-2 space-y-1">
            <span className="text-[12px] font-medium text-foreground-secondary">Installation Requirement *</span>
            <input required value={form.requirement} onChange={(e) => setForm({ ...form, requirement: e.target.value })} placeholder="e.g. 8-camera IP dome setup for showroom" className="h-9 w-full rounded-sm border bg-background px-2.5" />
          </label>
          <label className="space-y-1">
            <span className="text-[12px] font-medium text-foreground-secondary">Approx. Quantity</span>
            <input type="number" min={1} value={form.approxQty} onChange={(e) => setForm({ ...form, approxQty: Number(e.target.value) })} className="h-9 w-full rounded-sm border bg-background px-2.5 tabular-nums" />
          </label>
          <label className="space-y-1">
            <span className="text-[12px] font-medium text-foreground-secondary">Next Follow-up Date</span>
            <input type="date" value={form.nextFollowUpDate} onChange={(e) => setForm({ ...form, nextFollowUpDate: e.target.value })} className="h-9 w-full rounded-sm border bg-background px-2.5" />
          </label>
          <label className="sm:col-span-2 space-y-1">
            <span className="text-[12px] font-medium text-foreground-secondary">Notes</span>
            <textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="w-full rounded-sm border bg-background px-2.5 py-1.5" />
          </label>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2 border-t">
            <button type="button" onClick={() => setCreateOpen(false)} className="h-9 rounded-sm border px-3 text-[13px] hover:bg-surface-secondary">Cancel</button>
            <button type="submit" className="h-9 rounded-sm bg-primary px-4 text-[13px] font-medium text-white hover:opacity-90">Save Lead</button>
          </div>
        </form>
      </Modal>

      {/* Lead Detail Modal */}
      <Modal open={!!selectedLead} onOpenChange={(o) => !o && setSelectedLead(null)} title={selectedLead ? `${selectedLead.ref} — ${selectedLead.businessName}` : 'Lead'} size="lg">
        {selectedLead && (
          <div className="space-y-4 text-[13px]">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b">
              <div className="flex items-center gap-2">
                <StatusBadge status={selectedLead.status} />
                <span className="text-muted">· {selectedLead.city} · {selectedLead.source}</span>
              </div>
              <button
                type="button"
                onClick={() => handleConvertToCustomer(selectedLead)}
                className="inline-flex h-8 items-center gap-1.5 rounded-sm bg-success px-3 text-[12px] font-medium text-white hover:opacity-90"
              >
                <UserCheck className="h-3.5 w-3.5" />
                {selectedLead.convertedCustomerId ? 'Open Customer' : 'Convert to Customer'}
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div><p className="text-[11px] text-muted uppercase">Contact</p><p className="font-medium">{selectedLead.customerName}</p></div>
              <div><p className="text-[11px] text-muted uppercase">Estimated Value</p><p className="font-semibold tabular-nums">{formatINR(selectedLead.estimatedValuePaise)}</p></div>
              <div><p className="text-[11px] text-muted uppercase">Approx Qty</p><p className="font-medium tabular-nums">{selectedLead.approxQty} units</p></div>
              <div className="col-span-2"><p className="text-[11px] text-muted uppercase">Requirement</p><p>{selectedLead.requirement}</p></div>
              <div><p className="text-[11px] text-muted uppercase">Next Follow-up</p><p>{formatDate(selectedLead.nextFollowUpDate)}</p></div>
            </div>
            <div className="border-t pt-3 space-y-2">
              <p className="font-semibold text-[13px]">Follow-up Log ({selectedLead.followUps.length})</p>
              <div className="space-y-1.5 max-h-36 overflow-y-auto">
                {selectedLead.followUps.map((f) => (
                  <div key={f.id} className="rounded bg-surface-secondary/70 p-2 text-[12px]">
                    <p className="text-foreground">{f.note}</p>
                    <p className="text-[11px] text-muted mt-0.5">{formatDate(f.date)} · {empMap.get(f.byEmployeeId) || 'Staff'}</p>
                  </div>
                ))}
              </div>
              <div className="flex gap-2 pt-1">
                <input
                  value={followUpNote}
                  onChange={(e) => setFollowUpNote(e.target.value)}
                  placeholder="Add follow-up note..."
                  className="h-8 flex-1 rounded-sm border bg-background px-2.5 text-[12.5px]"
                />
                <button type="button" onClick={handleAddFollowUp} className="inline-flex h-8 items-center gap-1 rounded-sm border bg-surface px-3 text-[12px] font-medium hover:bg-surface-secondary">
                  <MessageSquarePlus className="h-3.5 w-3.5 text-primary" /> Log
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
