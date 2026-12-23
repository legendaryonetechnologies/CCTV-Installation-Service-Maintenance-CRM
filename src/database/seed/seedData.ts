import { addDays, subDays, format } from 'date-fns';
import { db } from '@/database/db';
import { calculateDocumentTotals, calculateLineItem } from '@/domain/calculations';
import type {
  AMCContract,
  AMCPlanType,
  ActivityLog,
  AppNotification,
  ApplicationSettings,
  Appointment,
  AttendanceRecord,
  Branch,
  Customer,
  CustomerCategory,
  CustomerPayment,
  CustomerSite,
  DocumentLineItem,
  Employee,
  Expense,
  ExpenseCategory,
  GoodsReceipt,
  InstallationProject,
  InstalledAsset,
  InventoryBalance,
  Invoice,
  Lead,
  LeadSource,
  LeadStatus,
  MaintenanceFrequency,
  MaintenanceOccurrence,
  NumberSequence,
  POStatus,
  PriorityLevel,
  Product,
  ProductCategory,
  ProjectStage,
  PurchaseOrder,
  PurchaseReturn,
  Quotation,
  RMARequest,
  SerializedEquipment,
  ServiceRequest,
  ServiceRequestCategory,
  ServiceRequestStatus,
  SiteCategory,
  SiteSurvey,
  StockAdjustment,
  StockMovement,
  StockTransfer,
  StoredDocument,
  Supplier,
  SupplierPayable,
  SupplierPayment,
  Warehouse,
  WarrantyRecord,
  WorkOrder,
} from '@/types/entities';

// Deterministic PRNG for consistent demo dataset
function mulberry32(seed: number) {
  let a = seed;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CUSTOMER_COMPANIES = [
  'Sri Vinayaga Retail Mart', 'Greenfield Residency', 'Kongu Industrial Works', 'Crescent Office Solutions',
  'Royal Pearl Shopping Centre', 'Sunrise Educational Campus', 'Metroline Distribution Warehouse',
  'Avenue Textile Industries', 'Oakwood Apartment Association', 'Horizon Business Park',
  'Silver Leaf Hospitality', 'Emerald Commercial Stores', 'Cauvery Agro Exports', 'Bharathi Medical Centre',
  'Kovai Precision Foundry', 'Narmada Logistics Hub', 'Surya Supermarket Chain', 'Velan Spinning Mills',
  'Lotus Grand Suites', 'Apex Cold Storage', 'Shanthi Jewellers', 'Palaniappan Motors',
  'Meridian Tech Park', 'Heritage International School', 'Annapurna Food Processing', 'Golden Gate Plaza',
  'Premier Garments Ltd', 'Southland Builders', 'Navaratna Diagnostics', 'Evergreen Public School',
];

const CITIES = [
  'Coimbatore', 'Erode', 'Tiruppur', 'Salem', 'Gobichettipalayam',
  'Karur', 'Namakkal', 'Chennai', 'Madurai', 'Pollachi',
];

const FIRST_NAMES = [
  'Arjun', 'Karthik', 'Pradeep', 'Suresh', 'Vignesh', 'Ramesh', 'Dinesh', 'Ganesh', 'Mohan', 'Nagaraj',
  'Priya', 'Divya', 'Kavitha', 'Meena', 'Lakshmi', 'Anitha', 'Revathi', 'Sangeetha', 'Deepa', 'Nandhini',
  'Senthil', 'Murugan', 'Balaji', 'Harish', 'Vikram', 'Ajith', 'Naveen', 'Saravanan', 'Prakash', 'Rajesh',
];

const LAST_NAMES = [
  'Rajendran', 'Subramanian', 'Kumar', 'Natarajan', 'Palanisamy', 'Venkatesh', 'Selvam', 'Krishnan',
  'Balasubramanian', 'Muthusamy', 'Ramasamy', 'Sundaram', 'Thirumalai', 'Gopal', 'Shanmugam',
];

const CUSTOMER_CATEGORIES: CustomerCategory[] = [
  'Residential', 'Retail Store', 'Office', 'Commercial Building', 'Factory',
  'Warehouse', 'Educational Institution', 'Hospital', 'Apartment Association', 'Hospitality Business',
];

const SITE_CATEGORIES: SiteCategory[] = [
  'Residence', 'Retail showroom', 'Office', 'Factory', 'Warehouse', 'Apartment', 'School', 'Commercial complex',
];

const LEAD_SOURCES: LeadSource[] = [
  'Direct enquiry', 'Existing customer referral', 'Website enquiry', 'Showroom visit',
  'Business referral', 'Local advertisement', 'Social media', 'Telephone enquiry',
];

const LEAD_STATUSES: LeadStatus[] = [
  'New', 'Contacted', 'Follow-up Scheduled', 'Survey Required', 'Quotation Prepared', 'Negotiation', 'Won', 'Lost', 'On Hold',
];

const BASE_PRODUCTS: Array<{ name: string; cat: ProductCategory; price: number; buy: number; unit: string; warranty: number; tracked: boolean; isService?: boolean }> = [
  { name: '2MP Dome Camera', cat: 'Dome Cameras', price: 1850, buy: 1250, unit: 'Nos', warranty: 24, tracked: true },
  { name: '2MP Bullet Camera', cat: 'Bullet Cameras', price: 2050, buy: 1380, unit: 'Nos', warranty: 24, tracked: true },
  { name: '4MP IP Dome Camera', cat: 'IP Cameras', price: 3950, buy: 2800, unit: 'Nos', warranty: 36, tracked: true },
  { name: '4MP IP Bullet Camera', cat: 'IP Cameras', price: 4250, buy: 3000, unit: 'Nos', warranty: 36, tracked: true },
  { name: 'PTZ Camera 25x Optical', cat: 'PTZ Cameras', price: 18500, buy: 13800, unit: 'Nos', warranty: 36, tracked: true },
  { name: '4-Channel DVR', cat: 'DVR Systems', price: 4500, buy: 3200, unit: 'Nos', warranty: 24, tracked: true },
  { name: '8-Channel DVR', cat: 'DVR Systems', price: 6800, buy: 4900, unit: 'Nos', warranty: 24, tracked: true },
  { name: '16-Channel DVR', cat: 'DVR Systems', price: 10500, buy: 7600, unit: 'Nos', warranty: 24, tracked: true },
  { name: '8-Channel NVR', cat: 'NVR Systems', price: 8900, buy: 6400, unit: 'Nos', warranty: 36, tracked: true },
  { name: '16-Channel NVR', cat: 'NVR Systems', price: 15500, buy: 11200, unit: 'Nos', warranty: 36, tracked: true },
  { name: '1TB Storage Drive', cat: 'Surveillance Storage Drives', price: 4250, buy: 3200, unit: 'Nos', warranty: 36, tracked: true },
  { name: '2TB Storage Drive', cat: 'Surveillance Storage Drives', price: 6500, buy: 4900, unit: 'Nos', warranty: 36, tracked: true },
  { name: '4TB Storage Drive', cat: 'Surveillance Storage Drives', price: 10900, buy: 8200, unit: 'Nos', warranty: 36, tracked: true },
  { name: '8-Port PoE Switch', cat: 'PoE Switches', price: 4200, buy: 3000, unit: 'Nos', warranty: 24, tracked: true },
  { name: 'CCTV Cable Roll 90m', cat: 'CCTV Cables', price: 3950, buy: 2700, unit: 'Roll', warranty: 12, tracked: false },
  { name: 'Power Supply Unit 8CH', cat: 'Power Supplies', price: 950, buy: 620, unit: 'Nos', warranty: 12, tracked: false },
  { name: 'Mounting Accessories Kit', cat: 'Mounting Accessories', price: 350, buy: 190, unit: 'Set', warranty: 12, tracked: false },
  { name: 'Installation Labour', cat: 'Service Products', price: 750, buy: 400, unit: 'Point', warranty: 0, tracked: false, isService: true },
  { name: 'Standard Service Visit', cat: 'Service Products', price: 650, buy: 300, unit: 'Visit', warranty: 0, tracked: false, isService: true },
  { name: 'System Verification Service', cat: 'Service Products', price: 1250, buy: 600, unit: 'Visit', warranty: 0, tracked: false, isService: true },
];

const DEMO_BRANDS = ['ShieldMax', 'OptiGuard', 'VisionCore', 'SentinelPro', 'ClearSight', 'VertexSec'];

const SERVICE_CATEGORIES: ServiceRequestCategory[] = [
  'Equipment not functioning as reported by customer',
  'Recording issue reported by customer',
  'Display issue',
  'Power supply complaint',
  'Connectivity complaint',
  'Storage-related complaint',
  'Physical equipment damage',
  'Preventive maintenance request',
  'Equipment replacement request',
  'General technical assistance',
];

const PRIORITIES: PriorityLevel[] = ['Low', 'Normal', 'High', 'Critical'];
const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Installation Labour', 'Technician Travel', 'Transportation', 'Additional Materials',
  'Tools and Consumables', 'Equipment Repairs', 'Warehouse Expenses', 'Office Rent',
  'Utilities', 'Employee Reimbursements', 'Marketing', 'General Administration',
];

export async function ensureSeeded(force = false): Promise<void> {
  if (!force) {
    const existingSettings = await db.settings.get('default');
    const branchCount = await db.branches.count();
    if (existingSettings && branchCount > 0) {
      return;
    }
  }

  const rand = mulberry32(20261223);
  const pick = <T,>(arr: T[]): T => arr[Math.floor(rand() * arr.length)];
  const int = (min: number, max: number) => Math.floor(rand() * (max - min + 1)) + min;
  const now = new Date();
  const iso = (d: Date) => d.toISOString();
  const dStr = (d: Date) => format(d, 'yyyy-MM-dd');
  const pad = (n: number, l = 4) => String(n).padStart(l, '0');
  const phone = () => `+91 98${int(10, 99)}X XX${int(100, 999)}`;

  const settings: ApplicationSettings = {
    id: 'default',
    businessName: 'LEO Security Systems (Demo)',
    contactPerson: 'Karthik Rajendran',
    address: 'No. 42, Avinashi Road, Peelamedu, Coimbatore, Tamil Nadu 641004',
    phone: '+91 422 25X XXXX',
    email: 'operations@example.com',
    website: 'https://www.legendaryone.in/',
    taxRef: '33AAACL0000A1Z5 (Sample)',
    currency: 'INR',
    defaultTaxPercent: 18,
    defaultPaymentTerms: 'Net 15',
    invoiceTerms: 'Sample demonstration invoice. Prices and tax rates are illustrative only. Goods once installed follow agreed warranty terms.',
    quotationTerms: 'Validity 30 days. 50% advance with order confirmation. Standard demonstration terms apply.',
    workingDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    workStartHour: '09:00',
    workEndHour: '18:30',
    defaultAppointmentMinutes: 90,
    dateFormat: 'dd MMM yyyy',
    timeFormat: '12h',
    tableDensity: 'compact',
    roundOffEnabled: true,
    reminders: { leadDays: 2, amcDays: 30, warrantyDays: 30, lowStockEnabled: true, overdueInvoiceEnabled: true },
    seedVersion: 1,
  };

  // 3 Branches
  const branches: Branch[] = [
    { id: 'br-cbe', code: 'CBE', name: 'Coimbatore HQ', city: 'Coimbatore', address: '42 Avinashi Road, Peelamedu, Coimbatore', managerName: 'Karthik Rajendran', phone: '+91 422 25X XXXX', workingHours: '09:00 - 18:30', status: 'Active', createdAt: iso(subDays(now, 400)), updatedAt: iso(now) },
    { id: 'br-erd', code: 'ERD', name: 'Erode Branch', city: 'Erode', address: '18 Perundurai Road, Erode', managerName: 'Suresh Subramanian', phone: '+91 424 22X XXXX', workingHours: '09:00 - 18:30', status: 'Active', createdAt: iso(subDays(now, 380)), updatedAt: iso(now) },
    { id: 'br-tpr', code: 'TPR', name: 'Tiruppur Branch', city: 'Tiruppur', address: '75 Avinashi Main Rd, Tiruppur', managerName: 'Pradeep Kumar', phone: '+91 421 24X XXXX', workingHours: '09:00 - 18:30', status: 'Active', createdAt: iso(subDays(now, 350)), updatedAt: iso(now) },
  ];

  // 3 Warehouses
  const warehouses: Warehouse[] = [
    { id: 'wh-erd', code: 'WH-ERD', name: 'Erode Central Warehouse', branchId: 'br-erd', city: 'Erode', address: 'Industrial Estate Shed 4, Erode', status: 'Active', createdAt: iso(subDays(now, 380)), updatedAt: iso(now) },
    { id: 'wh-cbe', code: 'WH-CBE', name: 'Coimbatore Service Branch', branchId: 'br-cbe', city: 'Coimbatore', address: '42 Avinashi Road Rear Bay, Coimbatore', status: 'Active', createdAt: iso(subDays(now, 400)), updatedAt: iso(now) },
    { id: 'wh-tpr', code: 'WH-TPR', name: 'Tiruppur Equipment Store', branchId: 'br-tpr', city: 'Tiruppur', address: '75 Avinashi Main Rd, Tiruppur', status: 'Active', createdAt: iso(subDays(now, 350)), updatedAt: iso(now) },
  ];

  // 30 Employees (18 Technicians)
  const rolePlan: Array<{ roleId: Employee['roleId']; dept: string; desig: string; tech: boolean }> = [
    { roleId: 'admin', dept: 'Administration', desig: 'System Administrator', tech: false },
    { roleId: 'owner', dept: 'Executive', desig: 'Managing Director', tech: false },
    { roleId: 'sales', dept: 'Sales', desig: 'Senior Sales Executive', tech: false },
    { roleId: 'sales', dept: 'Sales', desig: 'Sales Executive', tech: false },
    { roleId: 'sales', dept: 'Sales', desig: 'Business Development Exec', tech: false },
    { roleId: 'project_manager', dept: 'Projects', desig: 'Lead Project Manager', tech: false },
    { roleId: 'project_manager', dept: 'Projects', desig: 'Project Manager', tech: false },
    { roleId: 'service_coordinator', dept: 'Service', desig: 'Service Coordinator', tech: false },
    { roleId: 'service_coordinator', dept: 'Service', desig: 'AMC Coordinator', tech: false },
    { roleId: 'inventory_manager', dept: 'Inventory', desig: 'Warehouse Manager', tech: false },
    { roleId: 'purchase_manager', dept: 'Procurement', desig: 'Purchase Manager', tech: false },
    { roleId: 'accountant', dept: 'Finance', desig: 'Senior Accountant', tech: false },
  ];
  const employees: Employee[] = [];
  for (let i = 0; i < 30; i++) {
    const isTech = i >= 12;
    const rp = isTech
      ? { roleId: 'technician' as const, dept: 'Field Operations', desig: i % 3 === 0 ? 'Senior CCTV Technician' : 'Field Service Technician', tech: true }
      : rolePlan[i];
    const fn = i === 0 ? 'Karthik' : FIRST_NAMES[i % FIRST_NAMES.length];
    const ln = i === 0 ? 'Rajendran' : LAST_NAMES[(i * 3) % LAST_NAMES.length];
    const br = branches[i % 3];
    employees.push({
      id: `emp-${i + 1}`,
      ref: `LEO-EMP-${pad(i + 1)}`,
      fullName: `${fn} ${ln}`,
      roleId: rp.roleId,
      department: rp.dept,
      designation: rp.desig,
      branchId: br.id,
      phone: phone(),
      email: `${fn.toLowerCase()}.${ln.toLowerCase()}${i + 1}@example.com`,
      joiningDate: dStr(subDays(now, int(120, 1200))),
      reportingManager: i === 0 ? 'Board' : 'Karthik Rajendran',
      workingHours: '09:00 - 18:30',
      workingDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
      specializations: isTech ? ['CCTV Installation', i % 2 === 0 ? 'IP System Support' : 'Equipment Servicing', 'Maintenance'] : [rp.dept],
      experienceYears: int(1, 12),
      isTechnician: isTech,
      availability: isTech ? pick(['Available', 'Available', 'On Field', 'Busy', 'On Leave']) : 'Available',
      skills: isTech ? ['Dome/Bullet Setup', 'NVR/DVR Configuration', 'Cable Routing', 'Checklist Documentation'] : ['CRM Operations'],
      notes: 'Fictional demonstration staff record.',
      status: 'Active',
      createdAt: iso(subDays(now, 300)),
      updatedAt: iso(now),
    });
  }
  const technicians = employees.filter((e) => e.isTechnician);
  const salesExecs = employees.filter((e) => e.roleId === 'sales' || e.roleId === 'admin');
  const projectManagers = employees.filter((e) => e.roleId === 'project_manager' || e.roleId === 'admin');

  // 25 Suppliers
  const suppliers: Supplier[] = Array.from({ length: 25 }, (_, i) => {
    const city = CITIES[i % CITIES.length];
    const brand = DEMO_BRANDS[i % DEMO_BRANDS.length];
    return {
      id: `sup-${i + 1}`,
      ref: `LEO-SUP-${pad(i + 1)}`,
      name: `${brand} ${['Distributors', 'Electronics', 'Security Supply', 'Impex', 'Tech Traders'][i % 5]} ${city}`,
      contactPerson: `${FIRST_NAMES[i % FIRST_NAMES.length]} ${LAST_NAMES[(i + 2) % LAST_NAMES.length]}`,
      phone: phone(),
      email: `supplier${i + 1}@example.com`,
      address: `${10 + i * 3}, Commercial Street, ${city}`,
      city,
      categories: [BASE_PRODUCTS[i % 14].cat, BASE_PRODUCTS[(i + 3) % 14].cat],
      taxRef: `33SUPPL${pad(i + 1)}Z${i % 9}`,
      paymentTerms: pick(['Net 15', 'Net 30', 'Net 45', 'Advance']),
      preferred: i < 8,
      warrantySupport: 'Standard replacement warranty subject to supplier review.',
      notes: 'Fictional demonstration supplier.',
      status: 'Active',
      createdAt: iso(subDays(now, 300)),
      updatedAt: iso(now),
    };
  });

  // 100 Products
  const allCats: ProductCategory[] = [
    'Analog Cameras', 'IP Cameras', 'Dome Cameras', 'Bullet Cameras', 'PTZ Cameras',
    'DVR Systems', 'NVR Systems', 'Surveillance Storage Drives', 'PoE Switches', 'Network Accessories',
    'CCTV Cables', 'Power Supplies', 'Connectors', 'Mounting Accessories', 'Equipment Cabinets',
    'Installation Consumables', 'Service Products', 'AMC Packages',
  ];
  const products: Product[] = [];
  for (let i = 0; i < 100; i++) {
    if (i < BASE_PRODUCTS.length) {
      const bp = BASE_PRODUCTS[i];
      products.push({
        id: `prod-${i + 1}`,
        sku: `LEO-PRD-${pad(i + 1)}`,
        name: bp.name,
        category: bp.cat,
        brand: DEMO_BRANDS[i % DEMO_BRANDS.length],
        model: `SM-${100 + i}X`,
        description: `Fictional demonstration ${bp.name.toLowerCase()} for commercial CCTV operations.`,
        unit: bp.unit,
        purchasePricePaise: bp.buy * 100,
        sellingPricePaise: bp.price * 100,
        taxPercent: 18,
        reorderLevel: bp.isService ? 0 : bp.tracked ? 12 : 25,
        preferredSupplierId: suppliers[i % suppliers.length].id,
        warrantyMonths: bp.warranty,
        serialTracked: bp.tracked,
        isService: !!bp.isService,
        specs: `Demo Spec Series ${1 + (i % 4)} · Indoor/Commercial Rated`,
        status: 'Active',
        createdAt: iso(subDays(now, 350)),
        updatedAt: iso(now),
      });
    } else {
      const cat = allCats[i % allCats.length];
      const isSvc = cat === 'Service Products' || cat === 'AMC Packages';
      const tracked = !isSvc && ['Analog Cameras', 'IP Cameras', 'Dome Cameras', 'Bullet Cameras', 'PTZ Cameras', 'DVR Systems', 'NVR Systems', 'Surveillance Storage Drives', 'PoE Switches'].includes(cat);
      const basePrice = cat === 'AMC Packages' ? pick([4999, 9999, 24999]) : isSvc ? int(500, 3500) : tracked ? int(1600, 19500) : int(120, 4800);
      products.push({
        id: `prod-${i + 1}`,
        sku: `LEO-PRD-${pad(i + 1)}`,
        name: `${DEMO_BRANDS[i % DEMO_BRANDS.length]} ${cat.replace(/s$/, '')} Pro ${i + 1}`,
        category: cat,
        brand: DEMO_BRANDS[i % DEMO_BRANDS.length],
        model: `VS-${200 + i}`,
        description: `Demonstration catalogue entry for ${cat}.`,
        unit: isSvc ? 'Visit' : cat === 'CCTV Cables' ? 'Roll' : 'Nos',
        purchasePricePaise: Math.round(basePrice * 0.72) * 100,
        sellingPricePaise: basePrice * 100,
        taxPercent: 18,
        reorderLevel: isSvc ? 0 : tracked ? 8 : 20,
        preferredSupplierId: suppliers[i % suppliers.length].id,
        warrantyMonths: isSvc ? 0 : tracked ? pick([12, 24, 36]) : 12,
        serialTracked: tracked,
        isService: isSvc,
        specs: `Configurable demo model ${i + 1}`,
        status: 'Active',
        createdAt: iso(subDays(now, 280)),
        updatedAt: iso(now),
      });
    }
  }
  const trackedProducts = products.filter((p) => p.serialTracked);
  const serviceProducts = products.filter((p) => p.isService);

  // Inventory Balances across 3 warehouses
  const inventoryBalances: InventoryBalance[] = [];
  const stockMovements: StockMovement[] = [];
  let smSeq = 1;
  for (const prod of products) {
    if (prod.isService) continue;
    for (const wh of warehouses) {
      const lowStockRoll = rand() < 0.14;
      const onHand = lowStockRoll ? int(1, Math.max(2, prod.reorderLevel - 2)) : int(prod.reorderLevel + 5, prod.reorderLevel + 48);
      const reserved = int(0, Math.min(4, Math.max(0, onHand - 1)));
      inventoryBalances.push({
        id: `bal-${prod.id}-${wh.id}`,
        productId: prod.id,
        warehouseId: wh.id,
        onHandQty: onHand,
        reservedQty: reserved,
        projectIssuedQty: int(0, 6),
        inTransitQty: rand() < 0.08 ? int(1, 5) : 0,
        avgCostPaise: prod.purchasePricePaise,
        lastMovementAt: iso(subDays(now, int(1, 30))),
        createdAt: iso(subDays(now, 200)),
        updatedAt: iso(now),
      });
      if (smSeq <= 120) {
        stockMovements.push({
          id: `sm-${smSeq}`,
          ref: `LEO-SM-${pad(smSeq, 5)}`,
          type: 'Opening Stock',
          productId: prod.id,
          warehouseId: wh.id,
          qtyChange: onHand,
          unitCostPaise: prod.purchasePricePaise,
          previousOnHand: 0,
          newOnHand: onHand,
          sourceRef: 'SEED-OPEN',
          sourceModule: 'Inventory',
          notes: 'Initial demonstration opening balance.',
          byEmployeeName: 'Karthik Rajendran',
          createdAt: iso(subDays(now, 180)),
          updatedAt: iso(subDays(now, 180)),
        });
        smSeq++;
      }
    }
  }

  // 80 Customers
  const customers: Customer[] = Array.from({ length: 80 }, (_, i) => {
    const city = CITIES[i % CITIES.length];
    const br = city === 'Erode' || city === 'Gobichettipalayam' || city === 'Karur' ? branches[1] : city === 'Tiruppur' || city === 'Pollachi' ? branches[2] : branches[0];
    const baseName = CUSTOMER_COMPANIES[i % CUSTOMER_COMPANIES.length];
    const suffix = i >= CUSTOMER_COMPANIES.length ? ` — ${city} ${Math.floor(i / CUSTOMER_COMPANIES.length) + 1}` : '';
    const cp = `${FIRST_NAMES[(i + 4) % FIRST_NAMES.length]} ${LAST_NAMES[(i + 5) % LAST_NAMES.length]}`;
    return {
      id: `cus-${i + 1}`,
      ref: `LEO-CUS-${pad(i + 1)}`,
      displayName: `${baseName}${suffix}`,
      companyName: `${baseName}${suffix}`,
      contactPerson: cp,
      phone: phone(),
      email: `customer${i + 1}@example.com`,
      billingAddress: `${12 + i * 2}, Main Road, ${city}`,
      city,
      state: 'Tamil Nadu',
      postalCode: `64${int(1001, 1999)}`,
      taxRef: `33DEMO${pad(i + 1)}C1Z${i % 9}`,
      category: CUSTOMER_CATEGORIES[i % CUSTOMER_CATEGORIES.length],
      paymentTerms: pick(['Net 15', 'Net 30', 'Immediate']),
      branchId: br.id,
      assignedExecutiveId: salesExecs[i % salesExecs.length].id,
      notes: 'Fictional demonstration customer account.',
      status: i % 19 === 0 ? 'Inactive' : 'Active',
      createdAt: iso(subDays(now, int(30, 360))),
      updatedAt: iso(subDays(now, int(1, 25))),
    };
  });

  // 115 Customer Sites
  const customerSites: CustomerSite[] = [];
  for (let i = 0; i < 115; i++) {
    const cus = customers[i % customers.length];
    const isSecondary = i >= customers.length;
    customerSites.push({
      id: `site-${i + 1}`,
      ref: `LEO-SITE-${pad(i + 1)}`,
      customerId: cus.id,
      siteName: isSecondary ? `${cus.displayName} — Branch Annex` : `${cus.displayName} — Main Premises`,
      category: SITE_CATEGORIES[i % SITE_CATEGORIES.length],
      address: `${20 + i}, ${isSecondary ? 'Extension Rd' : 'Main Rd'}, ${cus.city}`,
      city: cus.city,
      contactPerson: cus.contactPerson,
      phone: cus.phone,
      areaCount: int(2, 10),
      accessArrangements: 'Customer escort during business hours.',
      preferredServiceHours: '10:00 AM - 05:30 PM',
      existingSystemSummary: rand() < 0.5 ? 'Existing analog setup (manual record)' : 'New installation location',
      authorizedWorkScope: 'Authorized equipment installation and maintenance only.',
      areaLabels: ['Reception', 'Main Floor', 'Perimeter', 'Storage Area'].slice(0, int(2, 4)),
      notes: 'No sensitive security credentials stored.',
      status: 'Active',
      createdAt: cus.createdAt,
      updatedAt: iso(now),
    });
  }

  // 100 Leads
  const leads: Lead[] = Array.from({ length: 100 }, (_, i) => {
    const br = branches[i % 3];
    const status = LEAD_STATUSES[i % LEAD_STATUSES.length];
    const converted = status === 'Won' ? customers[i % customers.length].id : undefined;
    return {
      id: `lead-${i + 1}`,
      ref: `LEO-LD-${pad(i + 1)}`,
      customerName: `${FIRST_NAMES[i % FIRST_NAMES.length]} ${LAST_NAMES[(i + 1) % LAST_NAMES.length]}`,
      customerType: CUSTOMER_CATEGORIES[i % CUSTOMER_CATEGORIES.length],
      businessName: i % 3 === 0 ? `${CITIES[i % CITIES.length]} ${['Traders', 'Mart', 'Enterprises', 'Residency'][i % 4]} ${i + 1}` : CUSTOMER_COMPANIES[i % CUSTOMER_COMPANIES.length],
      phone: phone(),
      email: `lead${i + 1}@example.com`,
      city: br.city,
      branchId: br.id,
      siteCategory: SITE_CATEGORIES[i % SITE_CATEGORIES.length],
      approxQty: int(4, 32),
      requirement: pick(['IP CCTV system installation', 'Analog to IP upgrade', 'Warehouse surveillance setup', 'Multi-floor office CCTV', 'Apartment perimeter package', 'Retail store camera installation']),
      existingSystem: pick(['None', 'Older 4CH DVR', 'Older 8CH analog']),
      estimatedValuePaise: int(22000, 280000) * 100,
      preferredSurveyDate: dStr(addDays(now, int(-15, 20))),
      source: LEAD_SOURCES[i % LEAD_SOURCES.length],
      assignedExecutiveId: salesExecs[i % salesExecs.length].id,
      nextFollowUpDate: dStr(addDays(now, int(-5, 14))),
      status,
      notes: 'Customer requested commercial demonstration quotation.',
      convertedCustomerId: converted,
      followUps: [
        { id: `fu-${i}-1`, date: iso(subDays(now, int(1, 20))), note: 'Initial discovery call completed.', byEmployeeId: salesExecs[i % salesExecs.length].id },
      ],
      createdAt: iso(subDays(now, int(2, 120))),
      updatedAt: iso(subDays(now, int(0, 15))),
    };
  });

  // 60 Site Surveys
  const surveyStatuses: SiteSurvey['status'][] = ['Requested', 'Scheduled', 'In Progress', 'Completed', 'Review Required', 'Cancelled'];
  const siteSurveys: SiteSurvey[] = Array.from({ length: 60 }, (_, i) => {
    const cus = customers[i % customers.length];
    const site = customerSites.find((s) => s.customerId === cus.id) || customerSites[0];
    return {
      id: `sur-${i + 1}`,
      ref: `LEO-SUR-${pad(i + 1)}`,
      customerId: cus.id,
      siteId: site.id,
      leadId: leads[i]?.id,
      branchId: cus.branchId,
      requestedDate: dStr(subDays(now, int(5, 60))),
      scheduledDate: dStr(addDays(now, int(-10, 12))),
      assignedTechnicianId: technicians[i % technicians.length].id,
      siteCategory: site.category,
      customerRequirements: 'Customer requested indoor & entrance coverage planning.',
      approxProductQuantities: `${int(4, 16)} cameras, 1 NVR/DVR, storage drive, PoE switch`,
      existingSystemSummary: site.existingSystemSummary,
      environmentalConsiderations: pick(['Standard indoor', 'Mixed indoor & covered exterior', 'Dusty industrial area']),
      equipmentPreferences: pick(['4MP IP Dome & Bullet', '2MP Analog HD', 'Mixed Dome & PTZ']),
      cableInfrastructure: 'Conduit routing observations noted.',
      powerAvailability: 'Standard AC mains observed at customer rack area.',
      networkReadiness: 'LAN drop available near reception area.',
      installationAccessibility: 'Standard ladder access available during business hours.',
      estimatedLabourHours: int(4, 24),
      customerAuthorized: true,
      technicianNotes: 'Observations recorded for quotation preparation only.',
      status: surveyStatuses[i % surveyStatuses.length],
      createdAt: iso(subDays(now, int(4, 70))),
      updatedAt: iso(subDays(now, int(0, 10))),
    };
  });

  // Helper to build line items
  function makeLineItems(count: number): DocumentLineItem[] {
    const items: DocumentLineItem[] = [];
    for (let k = 0; k < count; k++) {
      const prod = k === count - 1 ? serviceProducts[0] : trackedProducts[int(0, Math.min(12, trackedProducts.length - 1))];
      const qty = prod.isService ? int(2, 8) : int(1, 8);
      const calc = calculateLineItem({ quantity: qty, unitPricePaise: prod.sellingPricePaise, discountPercent: k === 0 ? 5 : 0, taxPercent: 18 });
      items.push({
        id: `li-${k}-${Math.floor(rand() * 1e6)}`,
        productId: prod.id,
        name: prod.name,
        sku: prod.sku,
        description: prod.description,
        unit: prod.unit,
        quantity: qty,
        unitPricePaise: prod.sellingPricePaise,
        discountPercent: k === 0 ? 5 : 0,
        taxPercent: 18,
        lineTotalPaise: calc.lineTotalPaise,
        taxAmountPaise: calc.taxAmountPaise,
      });
    }
    return items;
  }

  // 85 Quotations
  const qStatuses: Quotation['status'][] = ['Draft', 'Issued', 'Approved', 'Rejected', 'Expired', 'Converted'];
  const quotations: Quotation[] = Array.from({ length: 85 }, (_, i) => {
    const cus = customers[i % customers.length];
    const site = customerSites.find((s) => s.customerId === cus.id) || customerSites[0];
    const items = makeLineItems(int(3, 5));
    const totals = calculateDocumentTotals(items, 0, 0, true);
    const qDate = subDays(now, int(5, 160));
    return {
      id: `qtn-${i + 1}`,
      ref: `LEO-QTN-${pad(i + 1)}`,
      version: 1,
      customerId: cus.id,
      siteId: site.id,
      leadId: leads[i]?.id,
      surveyId: siteSurveys[i % siteSurveys.length].id,
      branchId: cus.branchId,
      quotationDate: dStr(qDate),
      validUntilDate: dStr(addDays(qDate, 30)),
      salesExecutiveId: salesExecs[i % salesExecs.length].id,
      paymentTerms: '50% advance, 50% on handover',
      installationDuration: `${int(1, 5)} working days`,
      warrantySummary: 'Standard demonstration equipment warranty terms.',
      scopeOfWork: 'Supply, authorized installation, configuration handover & documentation.',
      additionalTerms: settings.quotationTerms,
      internalNotes: 'Demo quotation generated from catalogue.',
      items,
      ...totals,
      proposedAdvancePaise: Math.round(totals.grandTotalPaise * 0.5),
      status: qStatuses[i % qStatuses.length],
      revisions: [{ version: 1, savedAt: iso(qDate), grandTotalPaise: totals.grandTotalPaise, note: 'Initial draft' }],
      createdAt: iso(qDate),
      updatedAt: iso(subDays(now, int(0, 15))),
    };
  });

  // 45 Installation Projects
  const projectStages: ProjectStage[] = [
    'Planning', 'Material Reservation', 'Ready for Scheduling', 'Scheduled',
    'Installation In Progress', 'Verification Pending', 'Customer Handover Pending', 'Completed', 'On Hold',
  ];
  const projects: InstallationProject[] = Array.from({ length: 45 }, (_, i) => {
    const qtn = quotations[i % quotations.length];
    const cus = customers.find((c) => c.id === qtn.customerId) || customers[0];
    const stage = projectStages[i % projectStages.length];
    const start = subDays(now, int(2, 120));
    const end = addDays(start, int(5, 21));
    const stageIdx = projectStages.indexOf(stage);
    const milestones = [
      'Site Readiness Confirmation', 'Material Reservation & Dispatch', 'Cable Routing & Mounting',
      'Equipment Installation & Labelling', 'Verification & Documentation', 'Customer Handover Sign-off',
    ].map((title, mIdx) => ({
      id: `ms-${i}-${mIdx}`,
      title,
      assignedTechnicianId: technicians[(i + mIdx) % technicians.length].id,
      startDate: dStr(addDays(start, mIdx)),
      dueDate: dStr(addDays(start, mIdx + 2)),
      completed: stage === 'Completed' ? true : mIdx < Math.max(0, stageIdx - 1),
      completedAt: stage === 'Completed' || mIdx < Math.max(0, stageIdx - 1) ? iso(addDays(start, mIdx + 1)) : undefined,
    }));
    const wh = warehouses[i % 3];
    const matProd1 = trackedProducts[i % 5];
    const matProd2 = trackedProducts[(i + 6) % 12];
    return {
      id: `prj-${i + 1}`,
      ref: `LEO-PRJ-${pad(i + 1)}`,
      name: `${cus.displayName} — CCTV Deployment`,
      customerId: cus.id,
      siteId: qtn.siteId,
      branchId: cus.branchId,
      quotationId: qtn.id,
      projectManagerId: projectManagers[i % projectManagers.length].id,
      assignedTechnicianIds: [technicians[i % technicians.length].id, technicians[(i + 1) % technicians.length].id],
      plannedStartDate: dStr(start),
      targetEndDate: dStr(end),
      actualEndDate: stage === 'Completed' ? dStr(addDays(start, int(4, 15))) : undefined,
      priority: PRIORITIES[i % PRIORITIES.length],
      workScope: qtn.scopeOfWork,
      contractValuePaise: qtn.grandTotalPaise,
      estimatedLabourCostPaise: int(3500, 18000) * 100,
      estimatedMaterialCostPaise: Math.round(qtn.taxableAmountPaise * 0.58),
      authorizationNotes: 'Customer work authorization recorded.',
      internalInstructions: 'Log all serial numbers before handover.',
      handoverSummary: stage === 'Completed' ? 'Handover completed and documented with customer.' : undefined,
      stage,
      milestones,
      materials: [
        {
          id: `pm-${i}-1`,
          productId: matProd1.id,
          warehouseId: wh.id,
          requiredQty: 4,
          reservedQty: stage === 'Planning' ? 0 : stage === 'Completed' ? 0 : 4,
          issuedQty: stageIdx >= 4 ? 4 : 0,
          consumedQty: stage === 'Completed' ? 4 : stageIdx >= 5 ? 3 : 0,
          returnedQty: 0,
          unitCostPaiseSnapshot: matProd1.purchasePricePaise,
          serialNumbers: [],
        },
        {
          id: `pm-${i}-2`,
          productId: matProd2.id,
          warehouseId: wh.id,
          requiredQty: 1,
          reservedQty: stage === 'Planning' ? 0 : stage === 'Completed' ? 0 : 1,
          issuedQty: stageIdx >= 4 ? 1 : 0,
          consumedQty: stage === 'Completed' ? 1 : 0,
          returnedQty: 0,
          unitCostPaiseSnapshot: matProd2.purchasePricePaise,
          serialNumbers: [],
        },
      ],
      checklist: [
        { id: `ck-${i}-1`, label: 'Authorized work scope confirmed', completed: stageIdx >= 1 },
        { id: `ck-${i}-2`, label: 'Equipment received and counted', completed: stageIdx >= 2 },
        { id: `ck-${i}-3`, label: 'Asset serial numbers recorded', completed: stageIdx >= 4 },
        { id: `ck-${i}-4`, label: 'Customer handover recorded', completed: stage === 'Completed' },
      ],
      createdAt: iso(start),
      updatedAt: iso(subDays(now, int(0, 8))),
    };
  });

  // 300 Installed Assets + 500 Serialized Equipment
  const installedAssets: InstalledAsset[] = [];
  const serializedEquipment: SerializedEquipment[] = [];
  for (let i = 0; i < 300; i++) {
    const prod = trackedProducts[i % trackedProducts.length];
    const cus = customers[i % customers.length];
    const site = customerSites.find((s) => s.customerId === cus.id) || customerSites[0];
    const prj = projects[i % projects.length];
    const installDate = subDays(now, int(15, 700));
    const warrantyMonths = prod.warrantyMonths || 24;
    const expiryDate = addDays(installDate, warrantyMonths * 30);
    const sn = `SN-LEO-${pad(i + 1, 5)}`;
    const assetId = `ast-${i + 1}`;
    const assetRef = `LEO-AST-${pad(i + 1)}`;
    installedAssets.push({
      id: assetId,
      ref: assetRef,
      customerId: cus.id,
      siteId: site.id,
      branchId: cus.branchId,
      productId: prod.id,
      brand: prod.brand,
      model: prod.model,
      category: prod.category,
      serialNumber: sn,
      areaLabel: site.areaLabels[i % site.areaLabels.length] || 'Main Floor',
      installationDate: dStr(installDate),
      projectId: prj.id,
      installedByTechnicianId: technicians[i % technicians.length].id,
      supplierId: prod.preferredSupplierId,
      warrantyStartDate: dStr(installDate),
      warrantyMonths,
      warrantyExpiryDate: dStr(expiryDate),
      conditionNote: pick(['Normal (manual observation)', 'Minor cleaning advised', 'Scheduled inspection due', 'Good condition recorded']),
      lastServiceDate: dStr(subDays(now, int(5, 180))),
      status: i % 25 === 0 ? 'Under Service' : i % 40 === 0 ? 'Replacement Pending' : 'Installed',
      notes: 'Manually recorded demonstration asset.',
      createdAt: iso(installDate),
      updatedAt: iso(now),
    });
    serializedEquipment.push({
      id: `ser-${i + 1}`,
      serialNumber: sn,
      assetRef,
      productId: prod.id,
      supplierId: prod.preferredSupplierId,
      purchaseDate: dStr(subDays(installDate, 10)),
      customerId: cus.id,
      siteId: site.id,
      projectId: prj.id,
      warrantyStartDate: dStr(installDate),
      warrantyExpiryDate: dStr(expiryDate),
      state: i % 25 === 0 ? 'Under Service' : 'Installed',
      history: [
        { date: iso(subDays(installDate, 10)), state: 'In Stock', note: 'Received into warehouse stock' },
        { date: iso(installDate), state: 'Installed', note: `Installed at ${site.siteName}`, ref: prj.ref },
      ],
      createdAt: iso(subDays(installDate, 10)),
      updatedAt: iso(now),
    });
  }
  for (let i = 300; i < 500; i++) {
    const prod = trackedProducts[i % trackedProducts.length];
    const wh = warehouses[i % 3];
    const sn = `SN-LEO-${pad(i + 1, 5)}`;
    serializedEquipment.push({
      id: `ser-${i + 1}`,
      serialNumber: sn,
      productId: prod.id,
      supplierId: prod.preferredSupplierId,
      purchaseDate: dStr(subDays(now, int(5, 120))),
      warehouseId: wh.id,
      state: i % 9 === 0 ? 'Reserved' : 'In Stock',
      history: [{ date: iso(subDays(now, 30)), state: 'In Stock', note: `Available in ${wh.name}` }],
      createdAt: iso(subDays(now, 30)),
      updatedAt: iso(now),
    });
  }

  // 40 AMC Contracts
  const amcPlans: Array<{ type: AMCPlanType; price: number; visits: number; freq: MaintenanceFrequency }> = [
    { type: 'Basic Care', price: 4999, visits: 2, freq: 'Half-Yearly' },
    { type: 'Professional Care', price: 9999, visits: 4, freq: 'Quarterly' },
    { type: 'Enterprise Care', price: 24999, visits: 6, freq: 'Every Two Months' },
    { type: 'Custom Multi-Site Care', price: 38000, visits: 12, freq: 'Monthly' },
  ];
  const amcContracts: AMCContract[] = Array.from({ length: 40 }, (_, i) => {
    const cus = customers[i % customers.length];
    const sites = customerSites.filter((s) => s.customerId === cus.id).map((s) => s.id);
    const assets = installedAssets.filter((a) => a.customerId === cus.id).slice(0, 8).map((a) => a.id);
    const plan = amcPlans[i % amcPlans.length];
    const startOffset = i < 8 ? -350 : i < 16 ? -340 : i < 22 ? -400 : -int(30, 260);
    const start = addDays(now, startOffset);
    const end = addDays(start, 365);
    const daysLeft = Math.round((end.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    const status: AMCContract['status'] = daysLeft < 0 ? 'Expired' : daysLeft <= 30 ? 'Expiring Soon' : 'Active';
    return {
      id: `amc-${i + 1}`,
      ref: `LEO-AMC-${pad(i + 1)}`,
      customerId: cus.id,
      branchId: cus.branchId,
      siteIds: sites.length ? sites : [customerSites[0].id],
      coveredAssetIds: assets,
      planType: plan.type,
      startDate: dStr(start),
      endDate: dStr(end),
      frequency: plan.freq,
      includedVisits: plan.visits,
      completedVisits: Math.min(plan.visits, int(0, plan.visits)),
      responseTargetHours: plan.type === 'Enterprise Care' ? 8 : 24,
      labourCovered: plan.type !== 'Basic Care',
      partsCovered: plan.type === 'Enterprise Care',
      exclusions: 'Physical damage, external power surges and unauthorized tampering excluded.',
      contractAmountPaise: plan.price * 100,
      billingFrequency: 'Annual',
      paymentTerms: 'Net 15',
      renewalReminderDays: 30,
      coordinatorId: employees[7].id,
      notes: 'Illustrative demonstration AMC agreement.',
      status,
      createdAt: iso(start),
      updatedAt: iso(now),
    };
  });

  // 100 Maintenance Occurrences
  const maintenanceOccurrences: MaintenanceOccurrence[] = Array.from({ length: 100 }, (_, i) => {
    const amc = amcContracts[i % amcContracts.length];
    const dueOffset = int(-30, 60);
    const due = addDays(now, dueOffset);
    const status: MaintenanceOccurrence['status'] = dueOffset < -10 ? 'Completed' : dueOffset < 0 ? 'Overdue' : dueOffset <= 7 ? 'Due' : dueOffset <= 18 ? 'Scheduled' : 'Upcoming';
    return {
      id: `pm-${i + 1}`,
      ref: `LEO-PM-${pad(i + 1)}`,
      customerId: amc.customerId,
      siteId: amc.siteIds[0],
      branchId: amc.branchId,
      amcContractId: amc.id,
      frequency: amc.frequency,
      dueDate: dStr(due),
      scheduledDate: status === 'Scheduled' || status === 'Completed' ? dStr(due) : undefined,
      completedDate: status === 'Completed' ? dStr(due) : undefined,
      assignedTechnicianId: technicians[i % technicians.length].id,
      coveredAssetIds: amc.coveredAssetIds,
      notes: 'Routine preventive maintenance record.',
      status,
      createdAt: iso(subDays(now, 60)),
      updatedAt: iso(now),
    };
  });

  // 120 Service Requests
  const srStatuses: ServiceRequestStatus[] = ['Open', 'Awaiting Assignment', 'Scheduled', 'In Progress', 'Awaiting Spare Parts', 'Awaiting Customer', 'Resolved', 'Closed'];
  const serviceRequests: ServiceRequest[] = Array.from({ length: 120 }, (_, i) => {
    const asset = installedAssets[i % installedAssets.length];
    const status = srStatuses[i % srStatuses.length];
    const rec = subDays(now, int(1, 90));
    const amc = amcContracts.find((c) => c.customerId === asset.customerId && c.status === 'Active');
    return {
      id: `srv-${i + 1}`,
      ref: `LEO-SRV-${pad(i + 1)}`,
      customerId: asset.customerId,
      siteId: asset.siteId,
      branchId: asset.branchId,
      assetId: asset.id,
      category: SERVICE_CATEGORIES[i % SERVICE_CATEGORIES.length],
      reportedIssue: `Customer reported issue on ${asset.model} (${asset.serialNumber}) at ${asset.areaLabel}.`,
      priority: PRIORITIES[i % PRIORITIES.length],
      receivedAt: iso(rec),
      preferredAppointment: dStr(addDays(rec, 1)),
      coordinatorId: employees[7].id,
      assignedTechnicianId: status === 'Open' ? undefined : technicians[i % technicians.length].id,
      warrantyCovered: new Date(asset.warrantyExpiryDate) > now,
      amcCovered: !!amc,
      amcContractId: amc?.id,
      estimatedChargePaise: amc ? 0 : 65000,
      resolutionNotes: status === 'Resolved' || status === 'Closed' ? 'Issue addressed and documented with customer.' : undefined,
      resolvedAt: status === 'Resolved' || status === 'Closed' ? iso(addDays(rec, 1)) : undefined,
      internalNotes: 'Service workflow ticket (fictional).',
      status,
      timeline: [{ id: `tl-${i}-1`, date: iso(rec), label: 'Ticket Logged', note: 'Complaint registered via demonstration desk.', by: employees[7].fullName }],
      createdAt: iso(rec),
      updatedAt: iso(subDays(now, int(0, 5))),
    };
  });

  // 160 Work Orders
  const woStatuses: WorkOrder['status'][] = ['Created', 'Assigned', 'Scheduled', 'In Progress', 'Awaiting Parts', 'Completed', 'Verified'];
  const workOrders: WorkOrder[] = Array.from({ length: 160 }, (_, i) => {
    const isSrv = i < 120;
    const srv = isSrv ? serviceRequests[i] : undefined;
    const prj = !isSrv ? projects[i % projects.length] : undefined;
    const sched = addDays(now, int(-30, 14));
    const status = woStatuses[i % woStatuses.length];
    return {
      id: `wo-${i + 1}`,
      ref: `LEO-WO-${pad(i + 1)}`,
      sourceType: isSrv ? 'ServiceRequest' : 'Project',
      sourceId: srv ? srv.id : prj?.id,
      customerId: srv ? srv.customerId : prj!.customerId,
      siteId: srv ? srv.siteId : prj!.siteId,
      branchId: srv ? srv.branchId : prj!.branchId,
      assetId: srv?.assetId,
      type: isSrv ? 'Corrective Maintenance' : 'Installation',
      assignedTechnicianId: technicians[i % technicians.length].id,
      scheduledDate: dStr(sched),
      appointmentWindow: pick(['09:30 - 11:30', '11:30 - 13:30', '14:00 - 16:00', '16:00 - 18:00']),
      priority: srv ? srv.priority : PRIORITIES[i % PRIORITIES.length],
      workScope: srv ? srv.reportedIssue : prj!.workScope,
      estimatedMinutes: pick([60, 90, 120, 180]),
      accessConfirmed: true,
      actualStartAt: status === 'Completed' || status === 'Verified' ? iso(sched) : undefined,
      actualEndAt: status === 'Completed' || status === 'Verified' ? iso(addDays(sched, 0)) : undefined,
      workPerformedSummary: status === 'Completed' || status === 'Verified' ? 'Completed authorized work checklist and documented notes.' : undefined,
      followUpRequired: i % 11 === 0,
      checklist: [
        { id: `woc-${i}-1`, label: 'Authorized work scope confirmed', completed: status === 'Completed' || status === 'Verified' },
        { id: `woc-${i}-2`, label: 'Equipment observations recorded', completed: status === 'Completed' || status === 'Verified' },
      ],
      materialsUsed: [],
      status,
      createdAt: iso(subDays(now, int(1, 45))),
      updatedAt: iso(now),
    };
  });

  // Appointments (including today's schedule)
  const appointments: Appointment[] = [];
  for (let i = 0; i < 65; i++) {
    const wo = workOrders[i];
    const dayOffset = i < 10 ? 0 : int(-7, 14);
    const startHour = 9 + (i % 4) * 2;
    const startDate = addDays(now, dayOffset);
    startDate.setHours(startHour, 0, 0, 0);
    const endDate = new Date(startDate.getTime() + 90 * 60 * 1000);
    appointments.push({
      id: `apt-${i + 1}`,
      ref: `LEO-APT-${pad(i + 1)}`,
      customerId: wo.customerId,
      siteId: wo.siteId,
      branchId: wo.branchId,
      workOrderId: wo.id,
      type: wo.type === 'Installation' ? 'New Installation' : i % 5 === 0 ? 'Maintenance Visit' : 'Service Visit',
      technicianId: technicians[i % technicians.length].id,
      startDateTime: startDate.toISOString(),
      endDateTime: endDate.toISOString(),
      durationMinutes: 90,
      priority: wo.priority,
      status: dayOffset < -1 ? 'Completed' : dayOffset === 0 && i % 2 === 0 ? 'In Progress' : 'Scheduled',
      notes: wo.workScope,
      createdAt: iso(subDays(now, 10)),
      updatedAt: iso(now),
    });
  }

  // 30 Warranty Records
  const warrantyRecords: WarrantyRecord[] = Array.from({ length: 30 }, (_, i) => {
    const asset = installedAssets[i];
    const status: WarrantyRecord['status'] = i < 8 ? 'Claim Requested' : i < 14 ? 'Claim In Progress' : i < 20 ? 'Claim Resolved' : new Date(asset.warrantyExpiryDate) < now ? 'Expired' : 'Active';
    return {
      id: `war-${i + 1}`,
      ref: `LEO-WAR-${pad(i + 1)}`,
      assetId: asset.id,
      productId: asset.productId,
      serialNumber: asset.serialNumber,
      customerId: asset.customerId,
      supplierId: asset.supplierId,
      installationDate: asset.installationDate,
      startDate: asset.warrantyStartDate,
      expiryDate: asset.warrantyExpiryDate,
      coverageTerms: 'Standard demonstration manufacturer warranty terms (indicative only).',
      exclusions: 'Physical damage, water ingress beyond rating, voltage fluctuation.',
      claimNote: status.startsWith('Claim') ? 'Customer reported malfunction within recorded warranty period.' : undefined,
      claimDate: status.startsWith('Claim') ? dStr(subDays(now, int(1, 20))) : undefined,
      status,
      createdAt: iso(subDays(now, int(5, 60))),
      updatedAt: iso(now),
    };
  });

  // 20 RMA Requests
  const rmaStatuses: RMARequest['status'][] = ['Requested', 'Under Review', 'Approved', 'Awaiting Return', 'Returned to Supplier', 'Awaiting Replacement', 'Replacement Received', 'Replacement Installed', 'Closed'];
  const rmaRequests: RMARequest[] = Array.from({ length: 20 }, (_, i) => {
    const asset = installedAssets[i];
    return {
      id: `rma-${i + 1}`,
      ref: `LEO-RMA-${pad(i + 1)}`,
      customerId: asset.customerId,
      siteId: asset.siteId,
      branchId: asset.branchId,
      assetId: asset.id,
      originalSerialNumber: asset.serialNumber,
      productId: asset.productId,
      supplierId: asset.supplierId,
      serviceRequestId: serviceRequests[i]?.id,
      faultDescription: 'Intermittent power/signal fault reported during site check.',
      warrantyStatus: new Date(asset.warrantyExpiryDate) > now ? 'Within Recorded Warranty' : 'Out of Warranty',
      returnReason: 'Hardware replacement evaluation',
      requestedResolution: 'Replacement',
      submittedDate: dStr(subDays(now, int(2, 45))),
      chargeable: false,
      chargeAmountPaise: 0,
      resolutionNotes: 'Tracked under demonstration RMA log.',
      status: rmaStatuses[i % rmaStatuses.length],
      createdAt: iso(subDays(now, int(2, 45))),
      updatedAt: iso(now),
    };
  });

  // 50 Purchase Orders
  const poStatuses: POStatus[] = ['Draft', 'Pending Approval', 'Approved', 'Ordered', 'Partially Received', 'Fully Received'];
  const purchaseOrders: PurchaseOrder[] = Array.from({ length: 50 }, (_, i) => {
    const sup = suppliers[i % suppliers.length];
    const wh = warehouses[i % 3];
    const prod = trackedProducts[i % trackedProducts.length];
    const qty = int(5, 25);
    const subtotal = qty * prod.purchasePricePaise;
    const tax = Math.round(subtotal * 0.18);
    const status = poStatuses[i % poStatuses.length];
    return {
      id: `po-${i + 1}`,
      ref: `LEO-PO-${pad(i + 1)}`,
      supplierId: sup.id,
      warehouseId: wh.id,
      branchId: wh.branchId,
      orderDate: dStr(subDays(now, int(5, 120))),
      expectedDeliveryDate: dStr(addDays(now, int(-5, 20))),
      items: [{ id: `poi-${i}-1`, productId: prod.id, orderedQty: qty, receivedQty: status === 'Fully Received' ? qty : status === 'Partially Received' ? Math.floor(qty / 2) : 0, unitCostPaise: prod.purchasePricePaise, discountPercent: 0, taxPercent: 18, lineTotalPaise: subtotal + tax }],
      subtotalPaise: subtotal,
      taxTotalPaise: tax,
      additionalChargesPaise: 0,
      grandTotalPaise: subtotal + tax,
      paymentTerms: sup.paymentTerms,
      notes: 'Standard replenishment order.',
      status,
      createdAt: iso(subDays(now, int(5, 120))),
      updatedAt: iso(now),
    };
  });

  // 60 Goods Receipts & Supplier Payables
  const goodsReceipts: GoodsReceipt[] = [];
  const supplierPayables: SupplierPayable[] = [];
  for (let i = 0; i < 60; i++) {
    const po = purchaseOrders[i % purchaseOrders.length];
    const item = po.items[0];
    const recQty = Math.max(1, item.orderedQty - (i % 5 === 0 ? 1 : 0));
    const acc = recQty;
    const rDate = subDays(now, int(2, 100));
    const total = acc * item.unitCostPaise;
    goodsReceipts.push({
      id: `grn-${i + 1}`,
      ref: `LEO-GRN-${pad(i + 1)}`,
      purchaseOrderId: po.id,
      supplierId: po.supplierId,
      warehouseId: po.warehouseId,
      receiptDate: dStr(rDate),
      supplierInvoiceRef: `SUP-INV-${1000 + i}`,
      items: [{ productId: item.productId, orderedQty: item.orderedQty, previouslyReceivedQty: 0, receivedQty: recQty, acceptedQty: acc, rejectedQty: 0, unitCostPaise: item.unitCostPaise, serialNumbers: [] }],
      totalAcceptedPaise: total,
      notes: 'Goods checked and inwarded.',
      posted: true,
      createdAt: iso(rDate),
      updatedAt: iso(rDate),
    });
    const paid = i % 2 === 0 ? total : i % 3 === 0 ? Math.round(total * 0.5) : 0;
    supplierPayables.push({
      id: `ap-${i + 1}`,
      ref: `LEO-AP-${pad(i + 1)}`,
      supplierId: po.supplierId,
      goodsReceiptId: `grn-${i + 1}`,
      purchaseOrderId: po.id,
      invoiceDate: dStr(rDate),
      dueDate: dStr(addDays(rDate, 30)),
      amountPaise: total,
      creditAdjustedPaise: 0,
      paidAmountPaise: paid,
      status: paid >= total ? 'Paid' : paid > 0 ? 'Partially Paid' : 'Unpaid',
      createdAt: iso(rDate),
      updatedAt: iso(now),
    });
  }

  const supplierPayments: SupplierPayment[] = supplierPayables
    .filter((ap) => ap.paidAmountPaise > 0)
    .slice(0, 35)
    .map((ap, idx) => ({
      id: `spay-${idx + 1}`,
      ref: `LEO-SPAY-${pad(idx + 1)}`,
      supplierId: ap.supplierId,
      paymentDate: dStr(addDays(new Date(ap.invoiceDate), 10)),
      amountPaise: ap.paidAmountPaise,
      method: pick(['Bank Transfer', 'UPI', 'Cheque']),
      transactionRef: `NEFT-DEMO-${10000 + idx}`,
      allocations: [{ payableId: ap.id, amountPaise: ap.paidAmountPaise }],
      notes: 'Simulated supplier payment.',
      recordedBy: 'Karthik Rajendran',
      createdAt: iso(now),
      updatedAt: iso(now),
    }));

  const purchaseReturns: PurchaseReturn[] = [
    { id: 'pr-1', ref: 'LEO-PR-0001', goodsReceiptId: 'grn-1', supplierId: goodsReceipts[0].supplierId, warehouseId: goodsReceipts[0].warehouseId, productId: goodsReceipts[0].items[0].productId, returnQty: 1, serialNumbers: [], reason: 'Transit casing damage', returnDate: dStr(subDays(now, 8)), creditAmountPaise: goodsReceipts[0].items[0].unitCostPaise, status: 'Posted', createdAt: iso(subDays(now, 8)), updatedAt: iso(subDays(now, 8)) },
  ];

  // Stock Transfers & Adjustments
  const stockTransfers: StockTransfer[] = [
    { id: 'st-1', ref: 'LEO-ST-0001', sourceWarehouseId: 'wh-erd', destinationWarehouseId: 'wh-cbe', transferDate: dStr(subDays(now, 3)), items: [{ productId: 'prod-1', qty: 6, serialNumbers: [] }], requestedBy: employees[9].fullName, approvedBy: employees[0].fullName, notes: 'Replenishing Coimbatore branch stock.', status: 'In Transit', createdAt: iso(subDays(now, 3)), updatedAt: iso(now) },
    { id: 'st-2', ref: 'LEO-ST-0002', sourceWarehouseId: 'wh-erd', destinationWarehouseId: 'wh-tpr', transferDate: dStr(subDays(now, 12)), items: [{ productId: 'prod-3', qty: 4, serialNumbers: [] }], requestedBy: employees[9].fullName, approvedBy: employees[0].fullName, notes: 'Project allocation transfer.', status: 'Received', createdAt: iso(subDays(now, 12)), updatedAt: iso(subDays(now, 10)) },
  ];

  const stockAdjustments: StockAdjustment[] = [
    { id: 'adj-1', ref: 'LEO-ADJ-0001', warehouseId: 'wh-cbe', productId: 'prod-16', previousQty: 30, qtyChange: -1, newQty: 29, reason: 'Damaged equipment', requestedBy: employees[9].fullName, approvedBy: employees[0].fullName, notes: 'Found damaged during physical count.', status: 'Approved', createdAt: iso(subDays(now, 14)), updatedAt: iso(subDays(now, 13)) },
  ];

  // 140 Invoices & 170 Customer Payments
  const invoices: Invoice[] = [];
  const customerPayments: CustomerPayment[] = [];
  let paySeq = 1;
  for (let i = 0; i < 140; i++) {
    const cus = customers[i % customers.length];
    const items = makeLineItems(int(2, 4));
    const totals = calculateDocumentTotals(items, 0, 0, true);
    const invDate = subDays(now, int(1, 210));
    const dueDate = addDays(invDate, 15);
    const isPaid = i % 3 === 0;
    const isPartial = !isPaid && i % 2 === 0;
    const paidAmt = isPaid ? totals.grandTotalPaise : isPartial ? Math.round(totals.grandTotalPaise * 0.5) : 0;
    const overdue = dueDate < now && paidAmt < totals.grandTotalPaise;
    const status: Invoice['status'] = paidAmt >= totals.grandTotalPaise ? 'Paid' : paidAmt > 0 ? 'Partially Paid' : overdue ? 'Overdue' : 'Unpaid';
    const invId = `inv-${i + 1}`;
    const sourceType: Invoice['sourceType'] = i % 5 === 0 ? 'AMC' : i % 4 === 0 ? 'ServiceRequest' : 'Project';
    invoices.push({
      id: invId,
      ref: `LEO-INV-${pad(i + 1)}`,
      customerId: cus.id,
      branchId: cus.branchId,
      sourceType,
      sourceId: sourceType === 'Project' ? projects[i % projects.length].id : undefined,
      invoiceDate: dStr(invDate),
      dueDate: dStr(dueDate),
      items,
      ...totals,
      creditNoteTotalPaise: 0,
      paidAmountPaise: paidAmt,
      paymentTerms: 'Net 15',
      notes: settings.invoiceTerms,
      status,
      createdAt: iso(invDate),
      updatedAt: iso(subDays(now, int(0, 10))),
    });
    if (paidAmt > 0 && paySeq <= 170) {
      if (isPartial && paySeq <= 169) {
        const p1 = Math.round(paidAmt * 0.6);
        const p2 = paidAmt - p1;
        customerPayments.push({
          id: `pay-${paySeq}`, ref: `LEO-PAY-${pad(paySeq++)}`, customerId: cus.id, branchId: cus.branchId,
          paymentDate: dStr(addDays(invDate, 5)), amountPaise: p1, method: pick(['UPI', 'Bank Transfer', 'Cash', 'Card']),
          transactionRef: `TXN-DEMO-${10000 + paySeq}`, allocations: [{ invoiceId: invId, amountPaise: p1 }],
          unallocatedPaise: 0, notes: 'Partial recorded payment.', recordedBy: employees[11].fullName, createdAt: iso(addDays(invDate, 5)), updatedAt: iso(addDays(invDate, 5)),
        });
        customerPayments.push({
          id: `pay-${paySeq}`, ref: `LEO-PAY-${pad(paySeq++)}`, customerId: cus.id, branchId: cus.branchId,
          paymentDate: dStr(addDays(invDate, 12)), amountPaise: p2, method: pick(['UPI', 'Bank Transfer', 'Cheque']),
          transactionRef: `TXN-DEMO-${10000 + paySeq}`, allocations: [{ invoiceId: invId, amountPaise: p2 }],
          unallocatedPaise: 0, notes: 'Second installment recorded.', recordedBy: employees[11].fullName, createdAt: iso(addDays(invDate, 12)), updatedAt: iso(addDays(invDate, 12)),
        });
      } else {
        customerPayments.push({
          id: `pay-${paySeq}`, ref: `LEO-PAY-${pad(paySeq++)}`, customerId: cus.id, branchId: cus.branchId,
          paymentDate: dStr(addDays(invDate, 7)), amountPaise: paidAmt, method: pick(['UPI', 'Bank Transfer', 'Card', 'Cash']),
          transactionRef: `TXN-DEMO-${10000 + paySeq}`, allocations: [{ invoiceId: invId, amountPaise: paidAmt }],
          unallocatedPaise: 0, notes: 'Simulated customer payment.', recordedBy: employees[11].fullName, createdAt: iso(addDays(invDate, 7)), updatedAt: iso(addDays(invDate, 7)),
        });
      }
    }
  }
  while (customerPayments.length < 170) {
    const cus = customers[paySeq % customers.length];
    customerPayments.push({
      id: `pay-${paySeq}`, ref: `LEO-PAY-${pad(paySeq++)}`, customerId: cus.id, branchId: cus.branchId,
      paymentDate: dStr(subDays(now, int(1, 30))), amountPaise: 500000, method: 'UPI',
      transactionRef: `ADV-DEMO-${10000 + paySeq}`, allocations: [],
      unallocatedPaise: 500000, notes: 'Advance customer credit.', recordedBy: employees[11].fullName, createdAt: iso(now), updatedAt: iso(now),
    });
  }

  // 100 Expenses
  const expenses: Expense[] = Array.from({ length: 100 }, (_, i) => {
    const prj = i < 65 ? projects[i % projects.length] : undefined;
    const cat = EXPENSE_CATEGORIES[i % EXPENSE_CATEGORIES.length];
    const eDate = subDays(now, int(1, 180));
    return {
      id: `exp-${i + 1}`,
      ref: `LEO-EXP-${pad(i + 1)}`,
      expenseDate: dStr(eDate),
      category: cat,
      amountPaise: int(450, 14500) * 100,
      branchId: prj ? prj.branchId : branches[i % 3].id,
      employeeId: employees[i % employees.length].id,
      customerId: prj?.customerId,
      projectId: prj?.id,
      paymentMethod: pick(['Cash', 'UPI', 'Bank Transfer', 'Card']),
      description: `${cat} — demonstration expense voucher`,
      status: i % 8 === 0 ? 'Pending Approval' : 'Posted',
      createdAt: iso(eDate),
      updatedAt: iso(now),
    };
  });

  // Attendance (last 7 days for all 30 employees)
  const attendanceRecords: AttendanceRecord[] = [];
  for (let d = 0; d < 7; d++) {
    const day = subDays(now, d);
    const ds = dStr(day);
    for (const emp of employees) {
      const r = rand();
      const status: AttendanceRecord['status'] = r < 0.82 ? 'Present' : r < 0.9 ? 'Half Day' : r < 0.96 ? 'Leave' : 'Absent';
      attendanceRecords.push({
        id: `att-${emp.id}-${ds}`,
        employeeId: emp.id,
        date: ds,
        checkIn: status === 'Present' || status === 'Half Day' ? '09:10' : undefined,
        checkOut: status === 'Present' ? '18:20' : status === 'Half Day' ? '13:30' : undefined,
        hoursWorked: status === 'Present' ? 9.1 : status === 'Half Day' ? 4.3 : 0,
        status,
        notes: 'Demo attendance entry.',
        approvalStatus: 'Approved',
        createdAt: iso(day),
        updatedAt: iso(day),
      });
    }
  }

  // Notifications
  const notifications: AppNotification[] = [
    { id: 'ntf-1', dedupKey: 'low-stock-batch', title: 'Low Inventory Alert', message: 'Several CCTV equipment SKUs are below configured reorder levels.', category: 'Inventory', priority: 'High', route: '/inventory', read: false, dismissed: false, createdAt: iso(subDays(now, 1)), updatedAt: iso(now) },
    { id: 'ntf-2', dedupKey: 'amc-expiring-30', title: 'AMC Renewals Due Within 30 Days', message: 'Contracts are approaching expiry and need renewal quotations.', category: 'AMC', priority: 'High', route: '/amc-contracts', read: false, dismissed: false, createdAt: iso(subDays(now, 1)), updatedAt: iso(now) },
    { id: 'ntf-3', dedupKey: 'overdue-inv-alert', title: 'Overdue Customer Invoices', message: 'Follow-up recommended for overdue accounts receivable.', category: 'Finance', priority: 'Critical', route: '/collections', read: false, dismissed: false, createdAt: iso(now), updatedAt: iso(now) },
    { id: 'ntf-4', dedupKey: 'srv-unassigned', title: 'Service Requests Awaiting Assignment', message: 'New customer service tickets require technician dispatch.', category: 'Service', priority: 'Normal', route: '/service-requests', read: false, dismissed: false, createdAt: iso(now), updatedAt: iso(now) },
    { id: 'ntf-5', dedupKey: 'pm-due-week', title: 'Preventive Maintenance Visits Due', message: 'Scheduled AMC maintenance visits are due this week.', category: 'Schedule', priority: 'Normal', route: '/maintenance', read: true, dismissed: false, createdAt: iso(subDays(now, 2)), updatedAt: iso(now) },
  ];

  // Activity Logs
  const activityLogs: ActivityLog[] = [
    { id: 'act-1', timestamp: iso(subDays(now, 0)), userName: 'Karthik Rajendran', roleLabel: 'Administrator', actionType: 'System Seed', module: 'System', recordRef: 'DEMO-INIT', route: '/dashboard', description: 'Initialized LEO SecureOps demonstration dataset.', createdAt: iso(now), updatedAt: iso(now) },
    { id: 'act-2', timestamp: iso(subDays(now, 1)), userName: employees[2].fullName, roleLabel: 'Sales Executive', actionType: 'Approved', module: 'Quotations', recordRef: 'LEO-QTN-0003', route: '/quotations', description: 'Recorded demonstration customer acceptance.', createdAt: iso(now), updatedAt: iso(now) },
    { id: 'act-3', timestamp: iso(subDays(now, 1)), userName: employees[5].fullName, roleLabel: 'Project Manager', actionType: 'Assigned', module: 'Projects', recordRef: 'LEO-PRJ-0004', route: '/projects', description: 'Assigned installation team and reserved stock.', createdAt: iso(now), updatedAt: iso(now) },
    { id: 'act-4', timestamp: iso(subDays(now, 2)), userName: employees[7].fullName, roleLabel: 'Service Coordinator', actionType: 'Resolved', module: 'Service Requests', recordRef: 'LEO-SRV-0007', route: '/service-requests', description: 'Closed service complaint with handover summary.', createdAt: iso(now), updatedAt: iso(now) },
    { id: 'act-5', timestamp: iso(subDays(now, 2)), userName: employees[11].fullName, roleLabel: 'Accountant', actionType: 'Payment', module: 'Payments', recordRef: 'LEO-PAY-0005', route: '/payments', description: 'Recorded customer invoice installment.', createdAt: iso(now), updatedAt: iso(now) },
  ];

  // Sample Document Metadata
  const documents: StoredDocument[] = [
    { id: 'doc-1', ref: 'LEO-DOC-0001', title: 'Sample Quotation — LEO-QTN-0001', category: 'Quotation', relatedModule: 'Quotations', relatedId: 'qtn-1', relatedRef: 'LEO-QTN-0001', fileName: 'LEO-QTN-0001.pdf', mimeType: 'application/pdf', sizeBytes: 48200, uploadedBy: employees[2].fullName, createdAt: iso(subDays(now, 4)), updatedAt: iso(subDays(now, 4)) },
    { id: 'doc-2', ref: 'LEO-DOC-0002', title: 'Sample Invoice — LEO-INV-0001', category: 'Invoice', relatedModule: 'Invoices', relatedId: 'inv-1', relatedRef: 'LEO-INV-0001', fileName: 'LEO-INV-0001.pdf', mimeType: 'application/pdf', sizeBytes: 52100, uploadedBy: employees[11].fullName, createdAt: iso(subDays(now, 2)), updatedAt: iso(subDays(now, 2)) },
    { id: 'doc-3', ref: 'LEO-DOC-0003', title: 'Sample AMC Agreement — LEO-AMC-0001', category: 'AMC Agreement', relatedModule: 'AMC Contracts', relatedId: 'amc-1', relatedRef: 'LEO-AMC-0001', fileName: 'LEO-AMC-0001.pdf', mimeType: 'application/pdf', sizeBytes: 61400, uploadedBy: employees[7].fullName, createdAt: iso(subDays(now, 10)), updatedAt: iso(subDays(now, 10)) },
  ];

  const numberSequences: NumberSequence[] = [
    { key: 'lead', prefix: 'LEO-LD', nextValue: leads.length + 1, padLength: 4 },
    { key: 'customer', prefix: 'LEO-CUS', nextValue: customers.length + 1, padLength: 4 },
    { key: 'site', prefix: 'LEO-SITE', nextValue: customerSites.length + 1, padLength: 4 },
    { key: 'survey', prefix: 'LEO-SUR', nextValue: siteSurveys.length + 1, padLength: 4 },
    { key: 'quotation', prefix: 'LEO-QTN', nextValue: quotations.length + 1, padLength: 4 },
    { key: 'project', prefix: 'LEO-PRJ', nextValue: projects.length + 1, padLength: 4 },
    { key: 'appointment', prefix: 'LEO-APT', nextValue: appointments.length + 1, padLength: 4 },
    { key: 'asset', prefix: 'LEO-AST', nextValue: installedAssets.length + 1, padLength: 4 },
    { key: 'service', prefix: 'LEO-SRV', nextValue: serviceRequests.length + 1, padLength: 4 },
    { key: 'workOrder', prefix: 'LEO-WO', nextValue: workOrders.length + 1, padLength: 4 },
    { key: 'maintenance', prefix: 'LEO-PM', nextValue: maintenanceOccurrences.length + 1, padLength: 4 },
    { key: 'amc', prefix: 'LEO-AMC', nextValue: amcContracts.length + 1, padLength: 4 },
    { key: 'warranty', prefix: 'LEO-WAR', nextValue: warrantyRecords.length + 1, padLength: 4 },
    { key: 'rma', prefix: 'LEO-RMA', nextValue: rmaRequests.length + 1, padLength: 4 },
    { key: 'supplier', prefix: 'LEO-SUP', nextValue: suppliers.length + 1, padLength: 4 },
    { key: 'po', prefix: 'LEO-PO', nextValue: purchaseOrders.length + 1, padLength: 4 },
    { key: 'grn', prefix: 'LEO-GRN', nextValue: goodsReceipts.length + 1, padLength: 4 },
    { key: 'purchaseReturn', prefix: 'LEO-PR', nextValue: purchaseReturns.length + 1, padLength: 4 },
    { key: 'supplierPayable', prefix: 'LEO-AP', nextValue: supplierPayables.length + 1, padLength: 4 },
    { key: 'supplierPayment', prefix: 'LEO-SPAY', nextValue: supplierPayments.length + 1, padLength: 4 },
    { key: 'transfer', prefix: 'LEO-ST', nextValue: stockTransfers.length + 1, padLength: 4 },
    { key: 'adjustment', prefix: 'LEO-ADJ', nextValue: stockAdjustments.length + 1, padLength: 4 },
    { key: 'stockMove', prefix: 'LEO-SM', nextValue: stockMovements.length + 1, padLength: 5 },
    { key: 'invoice', prefix: 'LEO-INV', nextValue: invoices.length + 1, padLength: 4 },
    { key: 'payment', prefix: 'LEO-PAY', nextValue: customerPayments.length + 1, padLength: 4 },
    { key: 'expense', prefix: 'LEO-EXP', nextValue: expenses.length + 1, padLength: 4 },
    { key: 'employee', prefix: 'LEO-EMP', nextValue: employees.length + 1, padLength: 4 },
    { key: 'document', prefix: 'LEO-DOC', nextValue: documents.length + 1, padLength: 4 },
  ];

  await db.transaction('rw', db.tables, async () => {
    if (force) {
      await Promise.all(db.tables.map((t) => t.clear()));
    }
    await db.settings.put(settings);
    await db.branches.bulkPut(branches);
    await db.warehouses.bulkPut(warehouses);
    await db.employees.bulkPut(employees);
    await db.suppliers.bulkPut(suppliers);
    await db.products.bulkPut(products);
    await db.inventoryBalances.bulkPut(inventoryBalances);
    await db.stockMovements.bulkPut(stockMovements);
    await db.customers.bulkPut(customers);
    await db.customerSites.bulkPut(customerSites);
    await db.leads.bulkPut(leads);
    await db.siteSurveys.bulkPut(siteSurveys);
    await db.quotations.bulkPut(quotations);
    await db.projects.bulkPut(projects);
    await db.installedAssets.bulkPut(installedAssets);
    await db.serializedEquipment.bulkPut(serializedEquipment);
    await db.amcContracts.bulkPut(amcContracts);
    await db.maintenanceOccurrences.bulkPut(maintenanceOccurrences);
    await db.serviceRequests.bulkPut(serviceRequests);
    await db.workOrders.bulkPut(workOrders);
    await db.appointments.bulkPut(appointments);
    await db.warrantyRecords.bulkPut(warrantyRecords);
    await db.rmaRequests.bulkPut(rmaRequests);
    await db.purchaseOrders.bulkPut(purchaseOrders);
    await db.goodsReceipts.bulkPut(goodsReceipts);
    await db.supplierPayables.bulkPut(supplierPayables);
    await db.supplierPayments.bulkPut(supplierPayments);
    await db.purchaseReturns.bulkPut(purchaseReturns);
    await db.stockTransfers.bulkPut(stockTransfers);
    await db.stockAdjustments.bulkPut(stockAdjustments);
    await db.invoices.bulkPut(invoices);
    await db.customerPayments.bulkPut(customerPayments);
    await db.expenses.bulkPut(expenses);
    await db.attendanceRecords.bulkPut(attendanceRecords);
    await db.notifications.bulkPut(notifications);
    await db.activityLogs.bulkPut(activityLogs);
    await db.documents.bulkPut(documents);
    await db.numberSequences.bulkPut(numberSequences);
  });
}
