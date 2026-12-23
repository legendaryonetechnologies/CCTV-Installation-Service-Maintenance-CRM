import React, { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Link } from 'react-router-dom';
import { ensureSeeded } from '@/database/seed/seedData';
import { AppLayout } from '@/app/layouts/AppLayout';
import { BrandLogo } from '@/components/branding/BrandLogo';
import { BRAND } from '@/config/brand';

import { DashboardPage } from '@/features/dashboard/DashboardPage';
import { LeadsPage } from '@/features/sales/LeadsPage';
import { CustomersPage } from '@/features/sales/CustomersPage';
import { CustomerDetailPage } from '@/features/sales/CustomerDetailPage';
import { SitesPage } from '@/features/sales/SitesPage';
import { SurveysPage } from '@/features/sales/SurveysPage';
import { QuotationsPage } from '@/features/sales/QuotationsPage';
import { QuotationBuilderPage } from '@/features/sales/QuotationBuilderPage';
import { ProjectsPage } from '@/features/projects/ProjectsPage';
import { ProjectDetailPage } from '@/features/projects/ProjectDetailPage';
import { CalendarPage } from '@/features/projects/CalendarPage';
import { DispatchPage } from '@/features/projects/DispatchPage';
import { InstalledEquipmentPage } from '@/features/equipment/InstalledEquipmentPage';
import { ServiceRequestsPage } from '@/features/service/ServiceRequestsPage';
import { WorkOrdersPage } from '@/features/service/WorkOrdersPage';
import { MaintenancePage } from '@/features/service/MaintenancePage';
import { AMCContractsPage } from '@/features/service/AMCContractsPage';
import { WarrantiesPage } from '@/features/service/WarrantiesPage';
import { RMAPage } from '@/features/service/RMAPage';
import {
  ProductsPage,
  InventoryPage,
  SerialNumbersPage,
  StockTransfersPage,
  StockAdjustmentsPage,
} from '@/features/equipment/InventoryModules';
import {
  SuppliersPage,
  PurchaseOrdersPage,
  GoodsReceiptsPage,
  PurchaseReturnsPage,
  SupplierPaymentsPage,
} from '@/features/procurement/ProcurementModules';
import {
  InvoicesPage,
  PaymentsPage,
  CollectionsPage,
  ExpensesPage,
  ProfitabilityPage,
} from '@/features/finance/FinanceModules';
import {
  TechniciansPage,
  StaffPage,
  AttendancePage,
  TechnicianPerformancePage,
} from '@/features/workforce/WorkforceModules';
import {
  ReportsPage,
  NotificationsPage,
  DocumentsPage,
  ActivityHistoryPage,
  SettingsPage,
  AboutPage,
} from '@/features/system/SystemModules';

const NotFoundPage: React.FC = () => (
  <div className="flex flex-col items-center justify-center py-20 text-center">
    <h1 className="font-heading text-2xl font-bold text-foreground">Page Not Found</h1>
    <p className="text-[13px] text-muted mt-1">The requested LEO SecureOps workspace route does not exist.</p>
    <Link to="/dashboard" className="mt-4 inline-flex h-9 items-center rounded-sm bg-primary px-4 text-[13px] font-medium text-white">
      Return to Dashboard
    </Link>
  </div>
);

export const App: React.FC = () => {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    ensureSeeded()
      .then(() => {
        if (active) setReady(true);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Failed to initialize local database.');
      });
    return () => {
      active = false;
    };
  }, []);

  if (error) {
    return (
      <div className="flex h-screen flex-col items-center justify-center bg-background p-6 text-center">
        <BrandLogo size="xl" />
        <h1 className="mt-4 font-heading text-xl font-bold text-critical">Database Initialization Error</h1>
        <p className="mt-2 max-w-md text-[13px] text-foreground-secondary">{error}</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-4 h-9 rounded-sm bg-primary px-4 text-[13px] font-medium text-white"
        >
          Retry
        </button>
      </div>
    );
  }

  if (!ready) {
    return (
      <div className="flex h-screen flex-col items-center justify-center bg-navy text-white p-6 text-center">
        <BrandLogo size="xl" />
        <h1 className="mt-4 font-heading text-xl font-bold tracking-tight">{BRAND.shortName}</h1>
        <p className="mt-1 text-[13px] text-slate-300">{BRAND.tagline}</p>
        <div className="mt-6 flex items-center gap-2 text-[12px] text-cyan-300">
          <span className="h-2 w-2 rounded-full bg-cyan-400 animate-ping" />
          Preparing local operations database...
        </div>
        <p className="mt-8 text-[11px] text-slate-400">Powered by {BRAND.companyName}</p>
      </div>
    );
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppLayout />}>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<DashboardPage />} />

          {/* Operations */}
          <Route path="/leads" element={<LeadsPage />} />
          <Route path="/customers" element={<CustomersPage />} />
          <Route path="/customers/:id" element={<CustomerDetailPage />} />
          <Route path="/sites" element={<SitesPage />} />
          <Route path="/site-surveys" element={<SurveysPage />} />
          <Route path="/quotations" element={<QuotationsPage />} />
          <Route path="/quotations/new" element={<QuotationBuilderPage />} />
          <Route path="/projects" element={<ProjectsPage />} />
          <Route path="/projects/:id" element={<ProjectDetailPage />} />
          <Route path="/calendar" element={<CalendarPage />} />

          {/* Service Management */}
          <Route path="/service-requests" element={<ServiceRequestsPage />} />
          <Route path="/work-orders" element={<WorkOrdersPage />} />
          <Route path="/dispatch" element={<DispatchPage />} />
          <Route path="/maintenance" element={<MaintenancePage />} />
          <Route path="/amc-contracts" element={<AMCContractsPage />} />
          <Route path="/warranties" element={<WarrantiesPage />} />
          <Route path="/rma" element={<RMAPage />} />

          {/* Equipment Management */}
          <Route path="/installed-equipment" element={<InstalledEquipmentPage />} />
          <Route path="/products" element={<ProductsPage />} />
          <Route path="/inventory" element={<InventoryPage />} />
          <Route path="/serial-numbers" element={<SerialNumbersPage />} />
          <Route path="/stock-transfers" element={<StockTransfersPage />} />
          <Route path="/stock-adjustments" element={<StockAdjustmentsPage />} />

          {/* Procurement */}
          <Route path="/suppliers" element={<SuppliersPage />} />
          <Route path="/purchase-orders" element={<PurchaseOrdersPage />} />
          <Route path="/goods-receipts" element={<GoodsReceiptsPage />} />
          <Route path="/purchase-returns" element={<PurchaseReturnsPage />} />
          <Route path="/supplier-payments" element={<SupplierPaymentsPage />} />

          {/* Finance */}
          <Route path="/invoices" element={<InvoicesPage />} />
          <Route path="/payments" element={<PaymentsPage />} />
          <Route path="/collections" element={<CollectionsPage />} />
          <Route path="/expenses" element={<ExpensesPage />} />
          <Route path="/profitability" element={<ProfitabilityPage />} />

          {/* Workforce */}
          <Route path="/technicians" element={<TechniciansPage />} />
          <Route path="/staff" element={<StaffPage />} />
          <Route path="/attendance" element={<AttendancePage />} />
          <Route path="/technician-performance" element={<TechnicianPerformancePage />} />

          {/* Business Intelligence */}
          <Route path="/reports" element={<ReportsPage />} />
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route path="/documents" element={<DocumentsPage />} />
          <Route path="/activity" element={<ActivityHistoryPage />} />

          {/* System */}
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/about" element={<AboutPage />} />

          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
};

export default App;
