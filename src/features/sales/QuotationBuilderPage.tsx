import React, { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowLeft, Plus, Trash2, Save } from 'lucide-react';
import { toast } from 'sonner';
import { db, logActivity, nextRefNumber } from '@/database/db';
import { useAppStore } from '@/stores/useAppStore';
import { PageHeader } from '@/components/common/PageHeader';
import { calculateDocumentTotals, calculateLineItem } from '@/domain/calculations';
import { formatINR, nowISO } from '@/utils/format';
import { createId } from '@/utils/id';
import type { DocumentLineItem } from '@/types/entities';
import { ROLES } from '@/config/roles';

export const QuotationBuilderPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const roleId = useAppStore((s) => s.activeRoleId);
  const userName = useAppStore((s) => s.activeUserName);

  const [customerId, setCustomerId] = useState(searchParams.get('customerId') || '');
  const [siteId, setSiteId] = useState(searchParams.get('siteId') || '');
  const [validDays, setValidDays] = useState(30);
  const [scopeOfWork, setScopeOfWork] = useState('Supply, authorized installation, labelling and customer handover.');
  const [items, setItems] = useState<DocumentLineItem[]>([]);
  const [addProdId, setAddProdId] = useState('');

  const data = useLiveQuery(async () => {
    const [customers, sites, products, settings] = await Promise.all([
      db.customers.toArray(),
      db.customerSites.toArray(),
      db.products.toArray(),
      db.settings.get('default'),
    ]);
    return { customers, sites, products, settings };
  }, []);

  const sites = useMemo(() => (data?.sites || []).filter((s) => s.customerId === customerId), [data?.sites, customerId]);

  const addItem = () => {
    const prod = data?.products.find((p) => p.id === addProdId);
    if (!prod) return;
    const calc = calculateLineItem({ quantity: 1, unitPricePaise: prod.sellingPricePaise, discountPercent: 0, taxPercent: prod.taxPercent });
    setItems((prev) => [
      ...prev,
      {
        id: createId('li'),
        productId: prod.id,
        name: prod.name,
        sku: prod.sku,
        description: prod.description,
        unit: prod.unit,
        quantity: 1,
        unitPricePaise: prod.sellingPricePaise,
        discountPercent: 0,
        taxPercent: prod.taxPercent,
        lineTotalPaise: calc.lineTotalPaise,
        taxAmountPaise: calc.taxAmountPaise,
      },
    ]);
    setAddProdId('');
  };

  const updateLine = (id: string, patch: Partial<Pick<DocumentLineItem, 'quantity' | 'discountPercent' | 'taxPercent'>>) => {
    setItems((prev) =>
      prev.map((it) => {
        if (it.id !== id) return it;
        const next = { ...it, ...patch };
        const calc = calculateLineItem({ quantity: next.quantity, unitPricePaise: next.unitPricePaise, discountPercent: next.discountPercent, taxPercent: next.taxPercent });
        return { ...next, lineTotalPaise: calc.lineTotalPaise, taxAmountPaise: calc.taxAmountPaise };
      })
    );
  };

  const totals = useMemo(() => calculateDocumentTotals(items, 0, 0, data?.settings?.roundOffEnabled ?? true), [items, data?.settings?.roundOffEnabled]);

  const handleSave = async (status: 'Draft' | 'Issued') => {
    if (!customerId || !siteId) {
      toast.error('Please select both customer and site.');
      return;
    }
    if (items.length === 0) {
      toast.error('Add at least one equipment or service line item.');
      return;
    }
    const cus = data?.customers.find((c) => c.id === customerId);
    const ref = await nextRefNumber('quotation');
    const now = nowISO();
    const today = now.slice(0, 10);
    const validUntil = new Date(Date.now() + validDays * 86400000).toISOString().slice(0, 10);
    await db.quotations.add({
      id: createId('qtn'),
      ref,
      version: 1,
      customerId,
      siteId,
      surveyId: searchParams.get('surveyId') || undefined,
      branchId: cus?.branchId || 'br-cbe',
      quotationDate: today,
      validUntilDate: validUntil,
      salesExecutiveId: 'emp-3',
      paymentTerms: '50% advance, 50% on handover',
      installationDuration: '3 working days',
      warrantySummary: 'Standard demonstration equipment warranty terms.',
      scopeOfWork,
      additionalTerms: data?.settings?.quotationTerms || '',
      internalNotes: '',
      items,
      ...totals,
      proposedAdvancePaise: Math.round(totals.grandTotalPaise * 0.5),
      status,
      revisions: [{ version: 1, savedAt: now, grandTotalPaise: totals.grandTotalPaise, note: `Created as ${status}` }],
      createdAt: now,
      updatedAt: now,
    });
    await logActivity({ userName, roleLabel: ROLES[roleId].label, actionType: 'Created', module: 'Quotations', recordRef: ref, description: `Built quotation ${ref} (${formatINR(totals.grandTotalPaise)})` });
    toast.success(`Quotation ${ref} saved as ${status}`);
    navigate('/quotations');
  };

  return (
    <div className="space-y-4">
      <button type="button" onClick={() => navigate('/quotations')} className="inline-flex items-center gap-1 text-[12.5px] font-medium text-muted hover:text-foreground">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Quotations
      </button>
      <PageHeader title="Quotation Builder" description="All amounts calculated centrally using integer-paise precision." />

      <div className="rounded-lg border bg-surface p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-[13px]">
        <label className="space-y-1">
          <span className="text-[12px] font-medium text-foreground-secondary">Customer *</span>
          <select value={customerId} onChange={(e) => { setCustomerId(e.target.value); setSiteId(''); }} className="h-9 w-full rounded-sm border bg-background px-2.5">
            <option value="">Select customer...</option>
            {data?.customers.map((c) => <option key={c.id} value={c.id}>{c.displayName}</option>)}
          </select>
        </label>
        <label className="space-y-1">
          <span className="text-[12px] font-medium text-foreground-secondary">Customer Site *</span>
          <select value={siteId} onChange={(e) => setSiteId(e.target.value)} className="h-9 w-full rounded-sm border bg-background px-2.5">
            <option value="">Select site...</option>
            {sites.map((s) => <option key={s.id} value={s.id}>{s.siteName}</option>)}
          </select>
        </label>
        <label className="space-y-1">
          <span className="text-[12px] font-medium text-foreground-secondary">Validity (Days)</span>
          <input type="number" min={1} max={180} value={validDays} onChange={(e) => setValidDays(Number(e.target.value))} className="h-9 w-full rounded-sm border bg-background px-2.5 tabular-nums" />
        </label>
        <label className="sm:col-span-3 space-y-1">
          <span className="text-[12px] font-medium text-foreground-secondary">Scope of Work</span>
          <input value={scopeOfWork} onChange={(e) => setScopeOfWork(e.target.value)} className="h-9 w-full rounded-sm border bg-background px-2.5" />
        </label>
      </div>

      <div className="rounded-lg border bg-surface p-4 space-y-3">
        <div className="flex flex-col sm:flex-row gap-2">
          <select value={addProdId} onChange={(e) => setAddProdId(e.target.value)} className="h-9 flex-1 rounded-sm border bg-background px-2.5 text-[13px]">
            <option value="">Select equipment or service from catalogue...</option>
            {data?.products.map((p) => (
              <option key={p.id} value={p.id}>{p.sku} — {p.name} ({formatINR(p.sellingPricePaise)})</option>
            ))}
          </select>
          <button type="button" onClick={addItem} className="inline-flex h-9 items-center gap-1.5 rounded-sm bg-primary px-3 text-[13px] font-medium text-white">
            <Plus className="h-4 w-4" /> Add Line
          </button>
        </div>

        <div className="overflow-x-auto border rounded-md">
          <table className="w-full text-left text-[12.5px]">
            <thead className="bg-surface-secondary text-[11px] uppercase">
              <tr>
                <th className="p-2">Product / Service</th>
                <th className="p-2 w-24">Qty</th>
                <th className="p-2 text-right">Rate</th>
                <th className="p-2 w-24">Disc %</th>
                <th className="p-2 w-24">Tax %</th>
                <th className="p-2 text-right">Line Total</th>
                <th className="p-2 w-10"></th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {items.length === 0 ? (
                <tr><td colSpan={7} className="p-6 text-center text-muted">No line items added yet.</td></tr>
              ) : (
                items.map((it) => (
                  <tr key={it.id}>
                    <td className="p-2"><p className="font-medium">{it.name}</p><p className="text-[11px] text-muted font-mono-tech">{it.sku}</p></td>
                    <td className="p-2"><input type="number" min={1} value={it.quantity} onChange={(e) => updateLine(it.id, { quantity: Number(e.target.value) })} className="h-8 w-20 rounded-sm border bg-background px-2 tabular-nums" /></td>
                    <td className="p-2 text-right tabular-nums">{formatINR(it.unitPricePaise)}</td>
                    <td className="p-2"><input type="number" min={0} max={100} value={it.discountPercent} onChange={(e) => updateLine(it.id, { discountPercent: Number(e.target.value) })} className="h-8 w-20 rounded-sm border bg-background px-2 tabular-nums" /></td>
                    <td className="p-2"><input type="number" min={0} max={50} value={it.taxPercent} onChange={(e) => updateLine(it.id, { taxPercent: Number(e.target.value) })} className="h-8 w-20 rounded-sm border bg-background px-2 tabular-nums" /></td>
                    <td className="p-2 text-right tabular-nums font-semibold">{formatINR(it.lineTotalPaise)}</td>
                    <td className="p-2"><button type="button" onClick={() => setItems((p) => p.filter((x) => x.id !== it.id))} className="text-critical hover:opacity-75"><Trash2 className="h-4 w-4" /></button></td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pt-2">
          <p className="text-[11.5px] text-muted max-w-md">Tax values are configurable demonstration settings, not claims of current legal tax rates.</p>
          <div className="w-full sm:w-72 space-y-1 text-[13px]">
            <div className="flex justify-between"><span className="text-muted">Gross Amount</span><span className="tabular-nums">{formatINR(totals.grossAmountPaise)}</span></div>
            <div className="flex justify-between"><span className="text-muted">Discounts</span><span className="tabular-nums">- {formatINR(totals.discountTotalPaise)}</span></div>
            <div className="flex justify-between"><span className="text-muted">Taxable Amount</span><span className="tabular-nums">{formatINR(totals.taxableAmountPaise)}</span></div>
            <div className="flex justify-between"><span className="text-muted">Demo Tax</span><span className="tabular-nums">{formatINR(totals.taxTotalPaise)}</span></div>
            <div className="flex justify-between font-bold text-[15px] border-t pt-1.5"><span>Grand Total</span><span className="tabular-nums">{formatINR(totals.grandTotalPaise)}</span></div>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-3 border-t">
          <button type="button" onClick={() => handleSave('Draft')} className="inline-flex h-9 items-center gap-1.5 rounded-sm border px-4 text-[13px] font-medium hover:bg-surface-secondary">
            <Save className="h-4 w-4" /> Save Draft
          </button>
          <button type="button" onClick={() => handleSave('Issued')} className="inline-flex h-9 items-center gap-1.5 rounded-sm bg-primary px-4 text-[13px] font-medium text-white hover:opacity-90">
            Save &amp; Issue
          </button>
        </div>
      </div>
    </div>
  );
};
