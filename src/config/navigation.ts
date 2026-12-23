import type { LucideIcon } from 'lucide-react';
import {
  LayoutDashboard,
  UserPlus,
  Users,
  MapPin,
  ClipboardCheck,
  FileSpreadsheet,
  FolderKanban,
  CalendarDays,
  Headset,
  Wrench,
  Send,
  CalendarClock,
  ShieldCheck,
  BadgeCheck,
  RefreshCcw,
  Cctv,
  Package,
  Boxes,
  Barcode,
  ArrowLeftRight,
  SlidersHorizontal,
  Truck,
  ShoppingCart,
  PackageCheck,
  Undo2,
  Wallet,
  Receipt,
  CreditCard,
  ClockAlert,
  Banknote,
  TrendingUp,
  HardHat,
  UserCog,
  CalendarCheck,
  BarChart3,
  PieChart,
  Bell,
  FileText,
  History,
  Settings,
  Info,
} from 'lucide-react';

export interface NavItem {
  key: string;
  label: string;
  path: string;
  icon: LucideIcon;
  badgeKey?: 'leads' | 'tickets' | 'overdueWo' | 'amcExpiring' | 'lowStock' | 'overdueInv' | 'unreadNotifs';
}

export interface NavGroup {
  id: string;
  label: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    id: 'operations',
    label: 'Operations',
    items: [
      { key: 'dashboard', label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
      { key: 'leads', label: 'Leads & Enquiries', path: '/leads', icon: UserPlus, badgeKey: 'leads' },
      { key: 'customers', label: 'Customers', path: '/customers', icon: Users },
      { key: 'sites', label: 'Customer Sites', path: '/sites', icon: MapPin },
      { key: 'site-surveys', label: 'Site Surveys', path: '/site-surveys', icon: ClipboardCheck },
      { key: 'quotations', label: 'Quotations', path: '/quotations', icon: FileSpreadsheet },
      { key: 'projects', label: 'Installation Projects', path: '/projects', icon: FolderKanban },
      { key: 'calendar', label: 'Installation Calendar', path: '/calendar', icon: CalendarDays },
    ],
  },
  {
    id: 'service',
    label: 'Service Management',
    items: [
      { key: 'service-requests', label: 'Service Requests', path: '/service-requests', icon: Headset, badgeKey: 'tickets' },
      { key: 'work-orders', label: 'Work Orders', path: '/work-orders', icon: Wrench, badgeKey: 'overdueWo' },
      { key: 'dispatch', label: 'Technician Dispatch', path: '/dispatch', icon: Send },
      { key: 'maintenance', label: 'Maintenance Schedule', path: '/maintenance', icon: CalendarClock },
      { key: 'amc-contracts', label: 'AMC Contracts', path: '/amc-contracts', icon: ShieldCheck, badgeKey: 'amcExpiring' },
      { key: 'warranties', label: 'Warranty Management', path: '/warranties', icon: BadgeCheck },
      { key: 'rma', label: 'Replacement & RMA', path: '/rma', icon: RefreshCcw },
    ],
  },
  {
    id: 'equipment',
    label: 'Equipment Management',
    items: [
      { key: 'installed-equipment', label: 'Installed Equipment', path: '/installed-equipment', icon: Cctv },
      { key: 'products', label: 'Product Catalogue', path: '/products', icon: Package },
      { key: 'inventory', label: 'Inventory', path: '/inventory', icon: Boxes, badgeKey: 'lowStock' },
      { key: 'serial-numbers', label: 'Serial Number Registry', path: '/serial-numbers', icon: Barcode },
      { key: 'stock-transfers', label: 'Stock Transfers', path: '/stock-transfers', icon: ArrowLeftRight },
      { key: 'stock-adjustments', label: 'Stock Adjustments', path: '/stock-adjustments', icon: SlidersHorizontal },
    ],
  },
  {
    id: 'procurement',
    label: 'Procurement',
    items: [
      { key: 'suppliers', label: 'Suppliers', path: '/suppliers', icon: Truck },
      { key: 'purchase-orders', label: 'Purchase Orders', path: '/purchase-orders', icon: ShoppingCart },
      { key: 'goods-receipts', label: 'Goods Receipts', path: '/goods-receipts', icon: PackageCheck },
      { key: 'purchase-returns', label: 'Purchase Returns', path: '/purchase-returns', icon: Undo2 },
      { key: 'supplier-payments', label: 'Supplier Payments', path: '/supplier-payments', icon: Wallet },
    ],
  },
  {
    id: 'finance',
    label: 'Finance',
    items: [
      { key: 'invoices', label: 'Invoices', path: '/invoices', icon: Receipt },
      { key: 'payments', label: 'Payments', path: '/payments', icon: CreditCard },
      { key: 'collections', label: 'Outstanding Collections', path: '/collections', icon: ClockAlert, badgeKey: 'overdueInv' },
      { key: 'expenses', label: 'Expenses', path: '/expenses', icon: Banknote },
      { key: 'profitability', label: 'Project Profitability', path: '/profitability', icon: TrendingUp },
    ],
  },
  {
    id: 'workforce',
    label: 'Workforce',
    items: [
      { key: 'technicians', label: 'Technicians', path: '/technicians', icon: HardHat },
      { key: 'staff', label: 'Staff Management', path: '/staff', icon: UserCog },
      { key: 'attendance', label: 'Attendance', path: '/attendance', icon: CalendarCheck },
      { key: 'technician-performance', label: 'Technician Performance', path: '/technician-performance', icon: BarChart3 },
    ],
  },
  {
    id: 'bi',
    label: 'Business Intelligence',
    items: [
      { key: 'reports', label: 'Reports & Analytics', path: '/reports', icon: PieChart },
      { key: 'notifications', label: 'Notifications', path: '/notifications', icon: Bell, badgeKey: 'unreadNotifs' },
      { key: 'documents', label: 'Documents', path: '/documents', icon: FileText },
      { key: 'activity', label: 'Activity History', path: '/activity', icon: History },
    ],
  },
  {
    id: 'system',
    label: 'System',
    items: [
      { key: 'settings', label: 'Settings', path: '/settings', icon: Settings },
      { key: 'about', label: 'About LEO SecureOps', path: '/about', icon: Info },
    ],
  },
];

export const ALL_NAV_ITEMS: NavItem[] = NAV_GROUPS.flatMap((g) => g.items);

export function getNavItemByPath(pathname: string): NavItem | undefined {
  const exact = ALL_NAV_ITEMS.find((item) => item.path === pathname);
  if (exact) return exact;
  return ALL_NAV_ITEMS.find((item) => pathname.startsWith(item.path + '/'));
}
