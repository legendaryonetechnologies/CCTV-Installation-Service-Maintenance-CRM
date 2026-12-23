import Dexie, { type Table } from 'dexie';
import type {
  Branch,
  Warehouse,
  Employee,
  Customer,
  CustomerSite,
  Lead,
  SiteSurvey,
  Quotation,
  InstallationProject,
  Appointment,
  Product,
  InventoryBalance,
  StockMovement,
  SerializedEquipment,
  InstalledAsset,
  ServiceRequest,
  WorkOrder,
  MaintenanceOccurrence,
  AMCContract,
  WarrantyRecord,
  RMARequest,
  Supplier,
  PurchaseOrder,
  GoodsReceipt,
  PurchaseReturn,
  SupplierPayable,
  SupplierPayment,
  StockTransfer,
  StockAdjustment,
  Invoice,
  CustomerPayment,
  Expense,
  AttendanceRecord,
  AppNotification,
  ActivityLog,
  StoredDocument,
  NumberSequence,
  ApplicationSettings,
} from '@/types/entities';
import { formatRefNumber } from '@/utils/id';

export class LeoDatabase extends Dexie {
  branches!: Table<Branch, string>;
  warehouses!: Table<Warehouse, string>;
  employees!: Table<Employee, string>;
  customers!: Table<Customer, string>;
  customerSites!: Table<CustomerSite, string>;
  leads!: Table<Lead, string>;
  siteSurveys!: Table<SiteSurvey, string>;
  quotations!: Table<Quotation, string>;
  projects!: Table<InstallationProject, string>;
  appointments!: Table<Appointment, string>;
  products!: Table<Product, string>;
  inventoryBalances!: Table<InventoryBalance, string>;
  stockMovements!: Table<StockMovement, string>;
  serializedEquipment!: Table<SerializedEquipment, string>;
  installedAssets!: Table<InstalledAsset, string>;
  serviceRequests!: Table<ServiceRequest, string>;
  workOrders!: Table<WorkOrder, string>;
  maintenanceOccurrences!: Table<MaintenanceOccurrence, string>;
  amcContracts!: Table<AMCContract, string>;
  warrantyRecords!: Table<WarrantyRecord, string>;
  rmaRequests!: Table<RMARequest, string>;
  suppliers!: Table<Supplier, string>;
  purchaseOrders!: Table<PurchaseOrder, string>;
  goodsReceipts!: Table<GoodsReceipt, string>;
  purchaseReturns!: Table<PurchaseReturn, string>;
  supplierPayables!: Table<SupplierPayable, string>;
  supplierPayments!: Table<SupplierPayment, string>;
  stockTransfers!: Table<StockTransfer, string>;
  stockAdjustments!: Table<StockAdjustment, string>;
  invoices!: Table<Invoice, string>;
  customerPayments!: Table<CustomerPayment, string>;
  expenses!: Table<Expense, string>;
  attendanceRecords!: Table<AttendanceRecord, string>;
  notifications!: Table<AppNotification, string>;
  activityLogs!: Table<ActivityLog, string>;
  documents!: Table<StoredDocument, string>;
  numberSequences!: Table<NumberSequence, string>;
  settings!: Table<ApplicationSettings, string>;

  constructor() {
    super('LeoSecureOpsDB');

    this.version(1).stores({
      branches: 'id, &code, city, status',
      warehouses: 'id, &code, branchId, status',
      employees: 'id, &ref, roleId, branchId, isTechnician, status',
      customers: 'id, &ref, category, city, branchId, status, archived',
      customerSites: 'id, &ref, customerId, city, status',
      leads: 'id, &ref, branchId, status, assignedExecutiveId, nextFollowUpDate',
      siteSurveys: 'id, &ref, customerId, siteId, leadId, status, assignedTechnicianId',
      quotations: 'id, &ref, customerId, siteId, branchId, status, validUntilDate',
      projects: 'id, &ref, customerId, siteId, branchId, stage, quotationId',
      appointments: 'id, &ref, customerId, siteId, branchId, technicianId, projectId, workOrderId, startDateTime, status',
      products: 'id, &sku, category, brand, serialTracked, status',
      inventoryBalances: 'id, [productId+warehouseId], productId, warehouseId',
      stockMovements: 'id, &ref, productId, warehouseId, type, createdAt',
      serializedEquipment: 'id, &serialNumber, productId, warehouseId, customerId, siteId, state',
      installedAssets: 'id, &ref, &serialNumber, customerId, siteId, branchId, projectId, productId, status',
      serviceRequests: 'id, &ref, customerId, siteId, branchId, assetId, priority, status, assignedTechnicianId',
      workOrders: 'id, &ref, sourceType, sourceId, customerId, siteId, branchId, assignedTechnicianId, scheduledDate, status',
      maintenanceOccurrences: 'id, &ref, customerId, siteId, amcContractId, dueDate, status',
      amcContracts: 'id, &ref, customerId, branchId, status, endDate',
      warrantyRecords: 'id, &ref, assetId, serialNumber, customerId, expiryDate, status',
      rmaRequests: 'id, &ref, customerId, assetId, supplierId, status',
      suppliers: 'id, &ref, city, preferred, status',
      purchaseOrders: 'id, &ref, supplierId, warehouseId, branchId, status, expectedDeliveryDate',
      goodsReceipts: 'id, &ref, purchaseOrderId, supplierId, warehouseId, receiptDate',
      purchaseReturns: 'id, &ref, goodsReceiptId, supplierId, status',
      supplierPayables: 'id, &ref, supplierId, goodsReceiptId, status, dueDate',
      supplierPayments: 'id, &ref, supplierId, paymentDate',
      stockTransfers: 'id, &ref, sourceWarehouseId, destinationWarehouseId, status',
      stockAdjustments: 'id, &ref, warehouseId, productId, status',
      invoices: 'id, &ref, customerId, branchId, sourceType, sourceId, status, dueDate',
      customerPayments: 'id, &ref, customerId, branchId, paymentDate',
      expenses: 'id, &ref, branchId, category, projectId, status, expenseDate',
      attendanceRecords: 'id, [employeeId+date], employeeId, date, status',
      notifications: 'id, &dedupKey, category, priority, read, dismissed',
      activityLogs: 'id, timestamp, module, recordRef, actionType',
      documents: 'id, &ref, category, relatedModule, relatedId',
      numberSequences: 'key',
      settings: 'id',
    });
  }
}

export const db = new LeoDatabase();

const DEFAULT_PREFIXES: Record<string, { prefix: string; pad: number }> = {
  lead: { prefix: 'LEO-LD', pad: 4 },
  customer: { prefix: 'LEO-CUS', pad: 4 },
  site: { prefix: 'LEO-SITE', pad: 4 },
  survey: { prefix: 'LEO-SUR', pad: 4 },
  quotation: { prefix: 'LEO-QTN', pad: 4 },
  project: { prefix: 'LEO-PRJ', pad: 4 },
  appointment: { prefix: 'LEO-APT', pad: 4 },
  asset: { prefix: 'LEO-AST', pad: 4 },
  service: { prefix: 'LEO-SRV', pad: 4 },
  workOrder: { prefix: 'LEO-WO', pad: 4 },
  maintenance: { prefix: 'LEO-PM', pad: 4 },
  amc: { prefix: 'LEO-AMC', pad: 4 },
  warranty: { prefix: 'LEO-WAR', pad: 4 },
  rma: { prefix: 'LEO-RMA', pad: 4 },
  supplier: { prefix: 'LEO-SUP', pad: 4 },
  po: { prefix: 'LEO-PO', pad: 4 },
  grn: { prefix: 'LEO-GRN', pad: 4 },
  purchaseReturn: { prefix: 'LEO-PR', pad: 4 },
  supplierPayable: { prefix: 'LEO-AP', pad: 4 },
  supplierPayment: { prefix: 'LEO-SPAY', pad: 4 },
  transfer: { prefix: 'LEO-ST', pad: 4 },
  adjustment: { prefix: 'LEO-ADJ', pad: 4 },
  stockMove: { prefix: 'LEO-SM', pad: 5 },
  invoice: { prefix: 'LEO-INV', pad: 4 },
  payment: { prefix: 'LEO-PAY', pad: 4 },
  expense: { prefix: 'LEO-EXP', pad: 4 },
  employee: { prefix: 'LEO-EMP', pad: 4 },
  document: { prefix: 'LEO-DOC', pad: 4 },
};

export async function nextRefNumber(key: string): Promise<string> {
  return db.transaction('rw', db.numberSequences, async () => {
    const def = DEFAULT_PREFIXES[key] || { prefix: `LEO-${key.toUpperCase().slice(0, 3)}`, pad: 4 };
    const existing = await db.numberSequences.get(key);
    const current = existing ? existing.nextValue : 1;
    const prefix = existing ? existing.prefix : def.prefix;
    const padLength = existing ? existing.padLength : def.pad;
    await db.numberSequences.put({ key, prefix, nextValue: current + 1, padLength });
    return formatRefNumber(prefix, current, padLength);
  });
}

export async function logActivity(params: {
  userName: string;
  roleLabel: string;
  actionType: string;
  module: string;
  recordRef: string;
  description: string;
  route?: string;
}): Promise<void> {
  const now = new Date().toISOString();
  await db.activityLogs.add({
    id: crypto.randomUUID ? crypto.randomUUID() : `act-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    timestamp: now,
    createdAt: now,
    updatedAt: now,
    ...params,
  });
}
