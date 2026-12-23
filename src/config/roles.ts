export type RoleId =
  | 'admin'
  | 'owner'
  | 'sales'
  | 'project_manager'
  | 'service_coordinator'
  | 'technician'
  | 'inventory_manager'
  | 'purchase_manager'
  | 'accountant';

export interface RoleDefinition {
  id: RoleId;
  label: string;
  shortLabel: string;
  description: string;
  allowedModules: string[]; // '*' for all
  canApprove: boolean;
  canEditFinancials: boolean;
  canAdjustStock: boolean;
  canManageSettings: boolean;
}

export const ROLES: Record<RoleId, RoleDefinition> = {
  admin: {
    id: 'admin',
    label: 'Administrator',
    shortLabel: 'Admin',
    description: 'Full access to all modules, business settings, role configuration, backup and restore.',
    allowedModules: ['*'],
    canApprove: true,
    canEditFinancials: true,
    canAdjustStock: true,
    canManageSettings: true,
  },
  owner: {
    id: 'owner',
    label: 'Business Owner',
    shortLabel: 'Owner',
    description: 'Executive visibility into dashboard, financial summaries, project profitability, reports and approvals.',
    allowedModules: [
      'dashboard', 'leads', 'customers', 'sites', 'quotations', 'projects', 'calendar',
      'service-requests', 'work-orders', 'amc-contracts', 'warranties', 'installed-equipment',
      'inventory', 'suppliers', 'purchase-orders', 'invoices', 'payments', 'collections',
      'expenses', 'profitability', 'technicians', 'staff', 'attendance', 'technician-performance',
      'reports', 'notifications', 'documents', 'activity', 'about',
    ],
    canApprove: true,
    canEditFinancials: false,
    canAdjustStock: false,
    canManageSettings: false,
  },
  sales: {
    id: 'sales',
    label: 'Sales Executive',
    shortLabel: 'Sales',
    description: 'Manages leads, customers, customer sites, site survey requests, quotations and follow-ups.',
    allowedModules: [
      'dashboard', 'leads', 'customers', 'sites', 'site-surveys', 'quotations',
      'projects', 'installed-equipment', 'products', 'amc-contracts',
      'notifications', 'documents', 'about',
    ],
    canApprove: false,
    canEditFinancials: false,
    canAdjustStock: false,
    canManageSettings: false,
  },
  project_manager: {
    id: 'project_manager',
    label: 'Project Manager',
    shortLabel: 'Project Mgr',
    description: 'Oversees installation projects, material planning, technician allocation and completion records.',
    allowedModules: [
      'dashboard', 'customers', 'sites', 'site-surveys', 'quotations', 'projects',
      'calendar', 'work-orders', 'dispatch', 'installed-equipment', 'products',
      'inventory', 'serial-numbers', 'expenses', 'profitability', 'technicians',
      'reports', 'notifications', 'documents', 'activity', 'about',
    ],
    canApprove: true,
    canEditFinancials: false,
    canAdjustStock: false,
    canManageSettings: false,
  },
  service_coordinator: {
    id: 'service_coordinator',
    label: 'Service Coordinator',
    shortLabel: 'Service Coord',
    description: 'Handles service complaints, work orders, appointments, AMC schedules, warranties and RMA requests.',
    allowedModules: [
      'dashboard', 'customers', 'sites', 'calendar', 'service-requests', 'work-orders',
      'dispatch', 'maintenance', 'amc-contracts', 'warranties', 'rma',
      'installed-equipment', 'serial-numbers', 'technicians', 'attendance',
      'technician-performance', 'notifications', 'documents', 'about',
    ],
    canApprove: false,
    canEditFinancials: false,
    canAdjustStock: false,
    canManageSettings: false,
  },
  technician: {
    id: 'technician',
    label: 'Technician',
    shortLabel: 'Technician',
    description: 'Views assigned work orders, calendar, checklists, equipment records and completion updates.',
    allowedModules: [
      'dashboard', 'sites', 'site-surveys', 'calendar', 'work-orders',
      'maintenance', 'installed-equipment', 'serial-numbers', 'attendance',
      'notifications', 'documents', 'about',
    ],
    canApprove: false,
    canEditFinancials: false,
    canAdjustStock: false,
    canManageSettings: false,
  },
  inventory_manager: {
    id: 'inventory_manager',
    label: 'Inventory Manager',
    shortLabel: 'Inventory',
    description: 'Manages products, stock balances, serial numbers, material issues, transfers and adjustments.',
    allowedModules: [
      'dashboard', 'projects', 'installed-equipment', 'products', 'inventory',
      'serial-numbers', 'stock-transfers', 'stock-adjustments', 'goods-receipts',
      'purchase-returns', 'rma', 'reports', 'notifications', 'documents', 'about',
    ],
    canApprove: false,
    canEditFinancials: false,
    canAdjustStock: true,
    canManageSettings: false,
  },
  purchase_manager: {
    id: 'purchase_manager',
    label: 'Purchase Manager',
    shortLabel: 'Procurement',
    description: 'Manages suppliers, purchase orders, goods receipts, purchase returns and supplier payables.',
    allowedModules: [
      'dashboard', 'products', 'inventory', 'serial-numbers', 'suppliers',
      'purchase-orders', 'goods-receipts', 'purchase-returns', 'supplier-payments',
      'rma', 'reports', 'notifications', 'documents', 'about',
    ],
    canApprove: true,
    canEditFinancials: false,
    canAdjustStock: false,
    canManageSettings: false,
  },
  accountant: {
    id: 'accountant',
    label: 'Accountant',
    shortLabel: 'Accountant',
    description: 'Manages invoices, customer payments, outstanding collections, supplier payments, expenses and profitability.',
    allowedModules: [
      'dashboard', 'customers', 'quotations', 'projects', 'amc-contracts',
      'suppliers', 'purchase-orders', 'supplier-payments', 'invoices', 'payments',
      'collections', 'expenses', 'profitability', 'reports', 'notifications',
      'documents', 'activity', 'about',
    ],
    canApprove: true,
    canEditFinancials: true,
    canAdjustStock: false,
    canManageSettings: false,
  },
};

export const ROLE_LIST = Object.values(ROLES);

export function canAccessModule(roleId: RoleId, moduleKey: string): boolean {
  const role = ROLES[roleId];
  if (!role) return false;
  if (role.allowedModules.includes('*')) return true;
  return role.allowedModules.includes(moduleKey);
}
