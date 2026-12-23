import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, ArrowRight } from 'lucide-react';
import { Modal } from '@/components/common/Modal';
import { StatusBadge } from '@/components/common/StatusBadge';
import { db } from '@/database/db';
import { useAppStore } from '@/stores/useAppStore';
import { canAccessModule } from '@/config/roles';

interface SearchResult {
  id: string;
  group: string;
  moduleKey: string;
  title: string;
  subtitle: string;
  status: string;
  route: string;
}

export const GlobalSearch: React.FC = () => {
  const open = useAppStore((s) => s.globalSearchOpen);
  const setOpen = useAppStore((s) => s.setGlobalSearchOpen);
  const roleId = useAppStore((s) => s.activeRoleId);
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen(!open);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, setOpen]);

  useEffect(() => {
    if (!open) return;
    const q = query.trim().toLowerCase();
    if (q.length < 2) {
      setResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      setSearching(true);
      const out: SearchResult[] = [];
      const [customers, leads, projects, quotations, serials, assets, products, tickets, invoices, amcs, suppliers] = await Promise.all([
        db.customers.toArray(),
        db.leads.toArray(),
        db.projects.toArray(),
        db.quotations.toArray(),
        db.serializedEquipment.toArray(),
        db.installedAssets.toArray(),
        db.products.toArray(),
        db.serviceRequests.toArray(),
        db.invoices.toArray(),
        db.amcContracts.toArray(),
        db.suppliers.toArray(),
      ]);

      customers.filter((c) => c.displayName.toLowerCase().includes(q) || c.ref.toLowerCase().includes(q) || c.city.toLowerCase().includes(q)).slice(0, 5).forEach((c) =>
        out.push({ id: c.id, group: 'Customers', moduleKey: 'customers', title: c.displayName, subtitle: `${c.ref} · ${c.city}`, status: c.status, route: `/customers/${c.id}` })
      );
      leads.filter((l) => l.businessName.toLowerCase().includes(q) || l.customerName.toLowerCase().includes(q) || l.ref.toLowerCase().includes(q)).slice(0, 4).forEach((l) =>
        out.push({ id: l.id, group: 'Leads', moduleKey: 'leads', title: `${l.customerName} — ${l.businessName}`, subtitle: `${l.ref} · ${l.city}`, status: l.status, route: '/leads' })
      );
      projects.filter((p) => p.name.toLowerCase().includes(q) || p.ref.toLowerCase().includes(q)).slice(0, 5).forEach((p) =>
        out.push({ id: p.id, group: 'Projects', moduleKey: 'projects', title: p.name, subtitle: p.ref, status: p.stage, route: `/projects/${p.id}` })
      );
      quotations.filter((qt) => qt.ref.toLowerCase().includes(q)).slice(0, 4).forEach((qt) =>
        out.push({ id: qt.id, group: 'Quotations', moduleKey: 'quotations', title: qt.ref, subtitle: `Valid until ${qt.validUntilDate}`, status: qt.status, route: '/quotations' })
      );
      serials.filter((s) => s.serialNumber.toLowerCase().includes(q)).slice(0, 5).forEach((s) =>
        out.push({ id: s.id, group: 'Serial Numbers', moduleKey: 'serial-numbers', title: s.serialNumber, subtitle: s.assetRef || 'Warehouse inventory', status: s.state, route: '/serial-numbers' })
      );
      assets.filter((a) => a.ref.toLowerCase().includes(q) || a.serialNumber.toLowerCase().includes(q) || a.model.toLowerCase().includes(q)).slice(0, 4).forEach((a) =>
        out.push({ id: a.id, group: 'Installed Equipment', moduleKey: 'installed-equipment', title: `${a.brand} ${a.model}`, subtitle: `${a.ref} · ${a.serialNumber}`, status: a.status, route: '/installed-equipment' })
      );
      products.filter((p) => p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q)).slice(0, 4).forEach((p) =>
        out.push({ id: p.id, group: 'Products', moduleKey: 'products', title: p.name, subtitle: `${p.sku} · ${p.category}`, status: p.status, route: '/products' })
      );
      tickets.filter((t) => t.ref.toLowerCase().includes(q) || t.reportedIssue.toLowerCase().includes(q)).slice(0, 4).forEach((t) =>
        out.push({ id: t.id, group: 'Service Requests', moduleKey: 'service-requests', title: t.ref, subtitle: t.category, status: t.status, route: '/service-requests' })
      );
      invoices.filter((i) => i.ref.toLowerCase().includes(q)).slice(0, 4).forEach((i) =>
        out.push({ id: i.id, group: 'Invoices', moduleKey: 'invoices', title: i.ref, subtitle: `Date ${i.invoiceDate}`, status: i.status, route: '/invoices' })
      );
      amcs.filter((a) => a.ref.toLowerCase().includes(q)).slice(0, 4).forEach((a) =>
        out.push({ id: a.id, group: 'AMC Contracts', moduleKey: 'amc-contracts', title: a.ref, subtitle: a.planType, status: a.status, route: '/amc-contracts' })
      );
      suppliers.filter((s) => s.name.toLowerCase().includes(q) || s.ref.toLowerCase().includes(q)).slice(0, 4).forEach((s) =>
        out.push({ id: s.id, group: 'Suppliers', moduleKey: 'suppliers', title: s.name, subtitle: `${s.ref} · ${s.city}`, status: s.status, route: '/suppliers' })
      );

      setResults(out.filter((r) => canAccessModule(roleId, r.moduleKey)));
      setSearching(false);
    }, 180);

    return () => clearTimeout(timer);
  }, [query, open, roleId]);

  const handleSelect = (route: string) => {
    setOpen(false);
    setQuery('');
    navigate(route);
  };

  return (
    <Modal open={open} onOpenChange={setOpen} title="Global Operations Search" description="Search customers, leads, projects, serial numbers, invoices, service tickets and more (Ctrl+K)" size="md">
      <div className="relative mb-3">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted" />
        <input
          autoFocus
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Type name, SKU, reference (e.g. LEO-PRJ, SN-LEO-0001)..."
          className="h-10 w-full rounded-md border bg-background pl-9 pr-3 text-[14px] text-foreground placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-primary/40"
        />
      </div>
      <div className="max-h-[55vh] overflow-y-auto divide-y">
        {searching && <p className="py-6 text-center text-[13px] text-muted">Searching local database...</p>}
        {!searching && query.trim().length < 2 && (
          <p className="py-6 text-center text-[13px] text-muted">Enter at least 2 characters to search across all modules.</p>
        )}
        {!searching && query.trim().length >= 2 && results.length === 0 && (
          <p className="py-6 text-center text-[13px] text-muted">No accessible records matched "{query}".</p>
        )}
        {results.map((r) => (
          <button
            key={`${r.group}-${r.id}`}
            type="button"
            onClick={() => handleSelect(r.route)}
            className="w-full flex items-center justify-between gap-3 py-2.5 px-2 hover:bg-primary-soft/50 rounded-sm text-left transition-colors"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-primary bg-primary-soft px-1.5 py-0.5 rounded">
                  {r.group}
                </span>
                <span className="text-[13px] font-medium text-foreground truncate">{r.title}</span>
              </div>
              <p className="text-[12px] text-muted truncate mt-0.5 font-mono-tech">{r.subtitle}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <StatusBadge status={r.status} showIcon={false} />
              <ArrowRight className="h-3.5 w-3.5 text-muted" />
            </div>
          </button>
        ))}
      </div>
    </Modal>
  );
};
