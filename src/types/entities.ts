import type { RoleId } from '@/config/roles';

export interface BaseEntity {
  id: string;
  createdAt: string;
  updatedAt: string;
  archived?: boolean;
}

export interface Branch extends BaseEntity {
  code: string;
  name: string;
  city: string;
  address: string;
  managerName: string;
  phone: string;
  workingHours: string;
  status: 'Active' | 'Inactive';
}

export interface Warehouse extends BaseEntity {
  code: string;
  name: string;
  branchId: string;
  city: string;
  address: string;
  status: 'Active' | 'Inactive';
}

export interface Employee extends BaseEntity {
  ref: string;
  fullName: string;
  roleId: RoleId;
  department: string;
  designation: string;
  branchId: string;
  phone: string;
  email: string;
  joiningDate: string;
  reportingManager: string;
  workingHours: string;
  workingDays: string[];
  specializations: string[];
  experienceYears: number;
  isTechnician: boolean;
  availability: 'Available' | 'On Field' | 'On Leave' | 'Busy';
  skills: string[];
  notes: string;
  status: 'Active' | 'Inactive';
}

export type CustomerCategory =
  | 'Residential'
  | 'Retail Store'
  | 'Office'
  | 'Commercial Building'
  | 'Factory'
  | 'Warehouse'
  | 'Educational Institution'
  | 'Hospital'
  | 'Apartment Association'
  | 'Hospitality Business';

export interface Customer extends BaseEntity {
  ref: string;
  displayName: string;
  companyName: string;
  contactPerson: string;
  phone: string;
  email: string;
  billingAddress: string;
  city: string;
  state: string;
  postalCode: string;
  taxRef: string;
  category: CustomerCategory;
  paymentTerms: string;
  branchId: string;
  assignedExecutiveId: string;
  sourceLeadId?: string;
  notes: string;
  status: 'Active' | 'Inactive';
}

export type SiteCategory =
  | 'Residence'
  | 'Retail showroom'
  | 'Office'
  | 'Factory'
  | 'Warehouse'
  | 'Apartment'
  | 'School'
  | 'Commercial complex';

export interface CustomerSite extends BaseEntity {
  ref: string;
  customerId: string;
  siteName: string;
  category: SiteCategory;
  address: string;
  city: string;
  contactPerson: string;
  phone: string;
  areaCount: number;
  accessArrangements: string;
  preferredServiceHours: string;
  existingSystemSummary: string;
  authorizedWorkScope: string;
  areaLabels: string[];
  notes: string;
  status: 'Active' | 'Inactive';
}

export type LeadSource =
  | 'Direct enquiry'
  | 'Existing customer referral'
  | 'Website enquiry'
  | 'Showroom visit'
  | 'Business referral'
  | 'Local advertisement'
  | 'Social media'
  | 'Telephone enquiry';

export type LeadStatus =
  | 'New'
  | 'Contacted'
  | 'Follow-up Scheduled'
  | 'Survey Required'
  | 'Quotation Prepared'
  | 'Negotiation'
  | 'Won'
  | 'Lost'
  | 'On Hold';

export interface LeadFollowUp {
  id: string;
  date: string;
  note: string;
  nextFollowUpDate?: string;
  byEmployeeId: string;
}

export interface Lead extends BaseEntity {
  ref: string;
  customerName: string;
  customerType: CustomerCategory;
  businessName: string;
  phone: string;
  email: string;
  city: string;
  branchId: string;
  siteCategory: SiteCategory;
  approxQty: number;
  requirement: string;
  existingSystem: string;
  estimatedValuePaise: number;
  preferredSurveyDate?: string;
  source: LeadSource;
  assignedExecutiveId: string;
  nextFollowUpDate?: string;
  status: LeadStatus;
  notes: string;
  lostReason?: string;
  convertedCustomerId?: string;
  followUps: LeadFollowUp[];
}

export type SurveyStatus =
  | 'Requested'
  | 'Scheduled'
  | 'In Progress'
  | 'Completed'
  | 'Review Required'
  | 'Cancelled';

export interface SiteSurvey extends BaseEntity {
  ref: string;
  customerId: string;
  siteId: string;
  leadId?: string;
  branchId: string;
  requestedDate: string;
  scheduledDate?: string;
  assignedTechnicianId: string;
  siteCategory: SiteCategory;
  customerRequirements: string;
  approxProductQuantities: string;
  existingSystemSummary: string;
  environmentalConsiderations: string;
  equipmentPreferences: string;
  cableInfrastructure: string;
  powerAvailability: string;
  networkReadiness: string;
  installationAccessibility: string;
  estimatedLabourHours: number;
  customerAuthorized: boolean;
  technicianNotes: string;
  status: SurveyStatus;
}

export interface DocumentLineItem {
  id: string;
  productId?: string;
  name: string;
  sku: string;
  description: string;
  unit: string;
  quantity: number;
  unitPricePaise: number;
  discountPercent: number;
  taxPercent: number;
  lineTotalPaise: number;
  taxAmountPaise: number;
}

export type QuotationStatus =
  | 'Draft'
  | 'Issued'
  | 'Approved'
  | 'Rejected'
  | 'Expired'
  | 'Converted';

export interface QuotationRevision {
  version: number;
  savedAt: string;
  grandTotalPaise: number;
  note: string;
}

export interface Quotation extends BaseEntity {
  ref: string;
  version: number;
  customerId: string;
  siteId: string;
  leadId?: string;
  surveyId?: string;
  branchId: string;
  quotationDate: string;
  validUntilDate: string;
  salesExecutiveId: string;
  paymentTerms: string;
  installationDuration: string;
  warrantySummary: string;
  scopeOfWork: string;
  additionalTerms: string;
  internalNotes: string;
  items: DocumentLineItem[];
  grossAmountPaise: number;
  discountTotalPaise: number;
  taxableAmountPaise: number;
  taxTotalPaise: number;
  additionalChargesPaise: number;
  overallDiscountPaise: number;
  roundOffPaise: number;
  grandTotalPaise: number;
  proposedAdvancePaise: number;
  status: QuotationStatus;
  rejectionReason?: string;
  convertedProjectId?: string;
  convertedInvoiceId?: string;
  revisions: QuotationRevision[];
}

export type ProjectStage =
  | 'Planning'
  | 'Material Reservation'
  | 'Ready for Scheduling'
  | 'Scheduled'
  | 'Installation In Progress'
  | 'Verification Pending'
  | 'Customer Handover Pending'
  | 'Completed'
  | 'On Hold'
  | 'Cancelled';

export interface ProjectMilestone {
  id: string;
  title: string;
  assignedTechnicianId?: string;
  startDate: string;
  dueDate: string;
  completed: boolean;
  completedAt?: string;
  notes?: string;
}

export interface ProjectMaterialItem {
  id: string;
  productId: string;
  warehouseId: string;
  requiredQty: number;
  reservedQty: number;
  issuedQty: number;
  consumedQty: number;
  returnedQty: number;
  unitCostPaiseSnapshot: number;
  serialNumbers: string[];
}

export interface InstallationProject extends BaseEntity {
  ref: string;
  name: string;
  customerId: string;
  siteId: string;
  branchId: string;
  quotationId?: string;
  projectManagerId: string;
  assignedTechnicianIds: string[];
  plannedStartDate: string;
  targetEndDate: string;
  actualEndDate?: string;
  priority: PriorityLevel;
  workScope: string;
  contractValuePaise: number;
  estimatedLabourCostPaise: number;
  estimatedMaterialCostPaise: number;
  authorizationNotes: string;
  internalInstructions: string;
  handoverSummary?: string;
  stage: ProjectStage;
  milestones: ProjectMilestone[];
  materials: ProjectMaterialItem[];
  checklist: ChecklistItem[];
}

export type PriorityLevel = 'Low' | 'Normal' | 'High' | 'Critical';

export interface ChecklistItem {
  id: string;
  label: string;
  completed: boolean;
  note?: string;
}

export type AppointmentType =
  | 'Site Survey'
  | 'New Installation'
  | 'Additional Equipment Installation'
  | 'Equipment Replacement'
  | 'Maintenance Visit'
  | 'Service Visit'
  | 'Customer Handover';

export type AppointmentStatus = 'Scheduled' | 'In Progress' | 'Completed' | 'Rescheduled' | 'Cancelled';

export interface Appointment extends BaseEntity {
  ref: string;
  customerId: string;
  siteId: string;
  branchId: string;
  projectId?: string;
  workOrderId?: string;
  surveyId?: string;
  type: AppointmentType;
  technicianId: string;
  startDateTime: string;
  endDateTime: string;
  durationMinutes: number;
  priority: PriorityLevel;
  status: AppointmentStatus;
  notes: string;
}

export type ProductCategory =
  | 'Analog Cameras'
  | 'IP Cameras'
  | 'Dome Cameras'
  | 'Bullet Cameras'
  | 'PTZ Cameras'
  | 'DVR Systems'
  | 'NVR Systems'
  | 'Surveillance Storage Drives'
  | 'PoE Switches'
  | 'Network Accessories'
  | 'CCTV Cables'
  | 'Power Supplies'
  | 'Connectors'
  | 'Mounting Accessories'
  | 'Equipment Cabinets'
  | 'Installation Consumables'
  | 'Service Products'
  | 'AMC Packages';

export interface Product extends BaseEntity {
  sku: string;
  name: string;
  category: ProductCategory;
  brand: string;
  model: string;
  description: string;
  unit: string;
  purchasePricePaise: number;
  sellingPricePaise: number;
  taxPercent: number;
  reorderLevel: number;
  preferredSupplierId?: string;
  warrantyMonths: number;
  serialTracked: boolean;
  isService: boolean;
  specs: string;
  status: 'Active' | 'Inactive';
}

export interface InventoryBalance extends BaseEntity {
  productId: string;
  warehouseId: string;
  onHandQty: number;
  reservedQty: number;
  projectIssuedQty: number;
  inTransitQty: number;
  avgCostPaise: number;
  lastMovementAt: string;
}

export type StockMovementType =
  | 'Opening Stock'
  | 'Purchase Receipt'
  | 'Project Reservation'
  | 'Reservation Release'
  | 'Project Issue'
  | 'Project Return'
  | 'Service Consumption'
  | 'Customer Return'
  | 'Supplier Return'
  | 'Transfer Out'
  | 'Transfer In'
  | 'Approved Adjustment'
  | 'Replacement Issue';

export interface StockMovement extends BaseEntity {
  ref: string;
  type: StockMovementType;
  productId: string;
  warehouseId: string;
  qtyChange: number;
  unitCostPaise: number;
  previousOnHand: number;
  newOnHand: number;
  sourceRef?: string;
  sourceModule?: string;
  serialNumbers?: string[];
  notes: string;
  byEmployeeName: string;
}

export type SerialState =
  | 'In Stock'
  | 'Reserved'
  | 'Issued'
  | 'Installed'
  | 'Under Service'
  | 'Returned'
  | 'Replacement Pending'
  | 'Returned to Supplier'
  | 'Retired';

export interface SerialHistoryEntry {
  date: string;
  state: SerialState;
  note: string;
  ref?: string;
}

export interface SerializedEquipment extends BaseEntity {
  serialNumber: string;
  assetRef?: string;
  productId: string;
  supplierId?: string;
  goodsReceiptId?: string;
  purchaseDate?: string;
  warehouseId?: string;
  projectId?: string;
  customerId?: string;
  siteId?: string;
  warrantyStartDate?: string;
  warrantyExpiryDate?: string;
  state: SerialState;
  history: SerialHistoryEntry[];
}

export type AssetStatus = 'Installed' | 'Under Service' | 'Replacement Pending' | 'Removed' | 'Retired';

export interface InstalledAsset extends BaseEntity {
  ref: string;
  customerId: string;
  siteId: string;
  branchId: string;
  productId: string;
  brand: string;
  model: string;
  category: ProductCategory;
  serialNumber: string;
  areaLabel: string;
  installationDate: string;
  projectId?: string;
  installedByTechnicianId?: string;
  supplierId?: string;
  warrantyStartDate: string;
  warrantyMonths: number;
  warrantyExpiryDate: string;
  conditionNote: string;
  lastServiceDate?: string;
  status: AssetStatus;
  notes: string;
  replacedByAssetId?: string;
  replacesAssetId?: string;
}

export type ServiceRequestCategory =
  | 'Equipment not functioning as reported by customer'
  | 'Recording issue reported by customer'
  | 'Display issue'
  | 'Power supply complaint'
  | 'Connectivity complaint'
  | 'Storage-related complaint'
  | 'Physical equipment damage'
  | 'Preventive maintenance request'
  | 'Equipment replacement request'
  | 'General technical assistance';

export type ServiceRequestStatus =
  | 'Open'
  | 'Awaiting Assignment'
  | 'Scheduled'
  | 'In Progress'
  | 'Awaiting Spare Parts'
  | 'Awaiting Customer'
  | 'Resolved'
  | 'Closed'
  | 'Cancelled';

export interface TimelineEvent {
  id: string;
  date: string;
  label: string;
  note: string;
  by: string;
}

export interface ServiceRequest extends BaseEntity {
  ref: string;
  customerId: string;
  siteId: string;
  branchId: string;
  assetId?: string;
  category: ServiceRequestCategory;
  reportedIssue: string;
  priority: PriorityLevel;
  receivedAt: string;
  preferredAppointment?: string;
  coordinatorId: string;
  assignedTechnicianId?: string;
  warrantyCovered: boolean;
  amcCovered: boolean;
  amcContractId?: string;
  estimatedChargePaise: number;
  resolutionNotes?: string;
  resolvedAt?: string;
  closedAt?: string;
  internalNotes: string;
  status: ServiceRequestStatus;
  timeline: TimelineEvent[];
}

export type WorkOrderType =
  | 'Installation'
  | 'Corrective Maintenance'
  | 'Preventive Maintenance'
  | 'Warranty Service'
  | 'AMC Service'
  | 'Equipment Replacement'
  | 'Site Survey'
  | 'Customer Handover';

export type WorkOrderStatus =
  | 'Created'
  | 'Assigned'
  | 'Scheduled'
  | 'In Progress'
  | 'Awaiting Parts'
  | 'Completed'
  | 'Verified'
  | 'Cancelled';

export interface WorkOrder extends BaseEntity {
  ref: string;
  sourceType: 'Project' | 'ServiceRequest' | 'Maintenance' | 'Manual';
  sourceId?: string;
  customerId: string;
  siteId: string;
  branchId: string;
  assetId?: string;
  type: WorkOrderType;
  assignedTechnicianId?: string;
  scheduledDate: string;
  appointmentWindow: string;
  priority: PriorityLevel;
  workScope: string;
  estimatedMinutes: number;
  accessConfirmed: boolean;
  actualStartAt?: string;
  actualEndAt?: string;
  workPerformedSummary?: string;
  observations?: string;
  followUpRequired: boolean;
  completionNote?: string;
  verifiedBy?: string;
  verifiedAt?: string;
  checklist: ChecklistItem[];
  materialsUsed: { productId: string; warehouseId: string; qty: number; unitCostPaise: number }[];
  status: WorkOrderStatus;
}

export type MaintenanceFrequency =
  | 'Monthly'
  | 'Every Two Months'
  | 'Quarterly'
  | 'Half-Yearly'
  | 'Annually'
  | 'Custom';

export type MaintenanceStatus =
  | 'Upcoming'
  | 'Due'
  | 'Scheduled'
  | 'In Progress'
  | 'Completed'
  | 'Overdue'
  | 'Skipped'
  | 'Cancelled';

export interface MaintenanceOccurrence extends BaseEntity {
  ref: string;
  customerId: string;
  siteId: string;
  branchId: string;
  amcContractId?: string;
  frequency: MaintenanceFrequency;
  customDays?: number;
  dueDate: string;
  scheduledDate?: string;
  completedDate?: string;
  assignedTechnicianId?: string;
  workOrderId?: string;
  coveredAssetIds: string[];
  notes: string;
  status: MaintenanceStatus;
}

export type AMCPlanType =
  | 'Basic Care'
  | 'Professional Care'
  | 'Enterprise Care'
  | 'Custom Multi-Site Care';

export type AMCStatus = 'Draft' | 'Active' | 'Expiring Soon' | 'Expired' | 'Suspended' | 'Cancelled' | 'Renewed';

export interface AMCContract extends BaseEntity {
  ref: string;
  customerId: string;
  branchId: string;
  siteIds: string[];
  coveredAssetIds: string[];
  planType: AMCPlanType;
  startDate: string;
  endDate: string;
  frequency: MaintenanceFrequency;
  includedVisits: number;
  completedVisits: number;
  responseTargetHours: number;
  labourCovered: boolean;
  partsCovered: boolean;
  exclusions: string;
  contractAmountPaise: number;
  billingFrequency: 'Annual' | 'Half-Yearly' | 'Quarterly' | 'Monthly';
  paymentTerms: string;
  renewalReminderDays: number;
  coordinatorId: string;
  notes: string;
  previousContractId?: string;
  renewedContractId?: string;
  status: AMCStatus;
}

export type WarrantyStatus =
  | 'Active'
  | 'Expiring Soon'
  | 'Expired'
  | 'Claim Requested'
  | 'Claim In Progress'
  | 'Claim Resolved';

export interface WarrantyRecord extends BaseEntity {
  ref: string;
  assetId: string;
  productId: string;
  serialNumber: string;
  customerId: string;
  supplierId?: string;
  installationDate: string;
  startDate: string;
  expiryDate: string;
  coverageTerms: string;
  exclusions: string;
  claimNote?: string;
  claimDate?: string;
  resolutionNote?: string;
  status: WarrantyStatus;
}

export type RMAStatus =
  | 'Requested'
  | 'Under Review'
  | 'Approved'
  | 'Awaiting Return'
  | 'Returned to Supplier'
  | 'Awaiting Replacement'
  | 'Replacement Received'
  | 'Replacement Installed'
  | 'Rejected'
  | 'Closed';

export interface RMARequest extends BaseEntity {
  ref: string;
  customerId: string;
  siteId: string;
  branchId: string;
  assetId: string;
  originalSerialNumber: string;
  productId: string;
  supplierId?: string;
  serviceRequestId?: string;
  faultDescription: string;
  warrantyStatus: string;
  returnReason: string;
  requestedResolution: 'Replacement' | 'Repair' | 'Credit Note';
  submittedDate: string;
  replacementProductId?: string;
  replacementSerialNumber?: string;
  replacementWarehouseId?: string;
  chargeable: boolean;
  chargeAmountPaise: number;
  resolutionNotes: string;
  status: RMAStatus;
}

export interface Supplier extends BaseEntity {
  ref: string;
  name: string;
  contactPerson: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  categories: ProductCategory[];
  taxRef: string;
  paymentTerms: string;
  preferred: boolean;
  warrantySupport: string;
  notes: string;
  status: 'Active' | 'Inactive';
}

export type POStatus =
  | 'Draft'
  | 'Pending Approval'
  | 'Approved'
  | 'Ordered'
  | 'Partially Received'
  | 'Fully Received'
  | 'Cancelled';

export interface POItem {
  id: string;
  productId: string;
  orderedQty: number;
  receivedQty: number;
  unitCostPaise: number;
  discountPercent: number;
  taxPercent: number;
  lineTotalPaise: number;
}

export interface PurchaseOrder extends BaseEntity {
  ref: string;
  supplierId: string;
  warehouseId: string;
  branchId: string;
  orderDate: string;
  expectedDeliveryDate: string;
  projectId?: string;
  items: POItem[];
  subtotalPaise: number;
  taxTotalPaise: number;
  additionalChargesPaise: number;
  grandTotalPaise: number;
  paymentTerms: string;
  notes: string;
  status: POStatus;
}

export interface GoodsReceiptItem {
  productId: string;
  orderedQty: number;
  previouslyReceivedQty: number;
  receivedQty: number;
  acceptedQty: number;
  rejectedQty: number;
  unitCostPaise: number;
  serialNumbers: string[];
}

export interface GoodsReceipt extends BaseEntity {
  ref: string;
  purchaseOrderId: string;
  supplierId: string;
  warehouseId: string;
  receiptDate: string;
  supplierInvoiceRef: string;
  items: GoodsReceiptItem[];
  totalAcceptedPaise: number;
  notes: string;
  posted: boolean;
}

export interface PurchaseReturn extends BaseEntity {
  ref: string;
  goodsReceiptId: string;
  supplierId: string;
  warehouseId: string;
  productId: string;
  returnQty: number;
  serialNumbers: string[];
  reason: string;
  returnDate: string;
  creditAmountPaise: number;
  status: 'Draft' | 'Posted' | 'Cancelled';
}

export interface SupplierPayable extends BaseEntity {
  ref: string;
  supplierId: string;
  goodsReceiptId?: string;
  purchaseOrderId?: string;
  invoiceDate: string;
  dueDate: string;
  amountPaise: number;
  creditAdjustedPaise: number;
  paidAmountPaise: number;
  status: 'Unpaid' | 'Partially Paid' | 'Paid';
}

export interface SupplierPayment extends BaseEntity {
  ref: string;
  supplierId: string;
  paymentDate: string;
  amountPaise: number;
  method: PaymentMethod;
  transactionRef: string;
  allocations: { payableId: string; amountPaise: number }[];
  notes: string;
  recordedBy: string;
}

export type StockTransferStatus =
  | 'Draft'
  | 'Pending Approval'
  | 'Approved'
  | 'In Transit'
  | 'Received'
  | 'Cancelled';

export interface StockTransfer extends BaseEntity {
  ref: string;
  sourceWarehouseId: string;
  destinationWarehouseId: string;
  transferDate: string;
  items: { productId: string; qty: number; serialNumbers: string[] }[];
  requestedBy: string;
  approvedBy?: string;
  notes: string;
  status: StockTransferStatus;
}

export interface StockAdjustment extends BaseEntity {
  ref: string;
  warehouseId: string;
  productId: string;
  previousQty: number;
  qtyChange: number;
  newQty: number;
  serialNumber?: string;
  reason: 'Opening balance correction' | 'Damaged equipment' | 'Physical stock discrepancy' | 'Approved write-off' | 'Recorded quantity correction';
  requestedBy: string;
  approvedBy?: string;
  notes: string;
  status: 'Pending Approval' | 'Approved' | 'Rejected';
}

export type InvoiceStatus =
  | 'Draft'
  | 'Issued'
  | 'Unpaid'
  | 'Partially Paid'
  | 'Paid'
  | 'Overdue'
  | 'Voided';

export type InvoiceSourceType = 'Project' | 'Quotation' | 'ServiceRequest' | 'AMC' | 'RMA' | 'DirectSale';

export interface Invoice extends BaseEntity {
  ref: string;
  customerId: string;
  siteId?: string;
  branchId: string;
  sourceType: InvoiceSourceType;
  sourceId?: string;
  invoiceDate: string;
  dueDate: string;
  items: DocumentLineItem[];
  grossAmountPaise: number;
  discountTotalPaise: number;
  taxableAmountPaise: number;
  taxTotalPaise: number;
  additionalChargesPaise: number;
  roundOffPaise: number;
  grandTotalPaise: number;
  creditNoteTotalPaise: number;
  paidAmountPaise: number;
  paymentTerms: string;
  notes: string;
  status: InvoiceStatus;
  voidReason?: string;
  followUpNote?: string;
  nextFollowUpDate?: string;
}

export type PaymentMethod = 'Cash' | 'UPI' | 'Bank Transfer' | 'Cheque' | 'Card' | 'Other';

export interface CustomerPayment extends BaseEntity {
  ref: string;
  customerId: string;
  branchId: string;
  paymentDate: string;
  amountPaise: number;
  method: PaymentMethod;
  transactionRef: string;
  allocations: { invoiceId: string; amountPaise: number }[];
  unallocatedPaise: number;
  notes: string;
  recordedBy: string;
  reversed?: boolean;
  reversalReason?: string;
}

export type ExpenseCategory =
  | 'Installation Labour'
  | 'Technician Travel'
  | 'Transportation'
  | 'Additional Materials'
  | 'Tools and Consumables'
  | 'Equipment Repairs'
  | 'Warehouse Expenses'
  | 'Office Rent'
  | 'Utilities'
  | 'Employee Reimbursements'
  | 'Marketing'
  | 'General Administration';

export interface Expense extends BaseEntity {
  ref: string;
  expenseDate: string;
  category: ExpenseCategory;
  amountPaise: number;
  branchId: string;
  employeeId?: string;
  customerId?: string;
  projectId?: string;
  workOrderId?: string;
  paymentMethod: PaymentMethod;
  description: string;
  status: 'Draft' | 'Pending Approval' | 'Approved' | 'Rejected' | 'Posted';
}

export type AttendanceStatus = 'Present' | 'Absent' | 'Half Day' | 'Leave' | 'Holiday' | 'Weekly Off';

export interface AttendanceRecord extends BaseEntity {
  employeeId: string;
  date: string; // yyyy-MM-dd
  checkIn?: string;
  checkOut?: string;
  hoursWorked: number;
  status: AttendanceStatus;
  notes: string;
  approvalStatus: 'Approved' | 'Pending';
}

export type NotificationCategory =
  | 'Lead'
  | 'Project'
  | 'Service'
  | 'Inventory'
  | 'AMC'
  | 'Warranty'
  | 'Finance'
  | 'Procurement'
  | 'Schedule';

export interface AppNotification extends BaseEntity {
  dedupKey: string;
  title: string;
  message: string;
  category: NotificationCategory;
  priority: PriorityLevel;
  route?: string;
  read: boolean;
  dismissed: boolean;
}

export interface ActivityLog extends BaseEntity {
  timestamp: string;
  userName: string;
  roleLabel: string;
  actionType: string;
  module: string;
  recordRef: string;
  route?: string;
  description: string;
}

export interface StoredDocument extends BaseEntity {
  ref: string;
  title: string;
  category:
    | 'Site Survey Report'
    | 'Quotation'
    | 'Purchase Order'
    | 'Installation Completion Report'
    | 'Customer Handover'
    | 'Service Report'
    | 'AMC Agreement'
    | 'Warranty Record'
    | 'RMA Document'
    | 'Invoice'
    | 'Payment Receipt'
    | 'Expense Receipt';
  relatedModule: string;
  relatedId?: string;
  relatedRef?: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  dataUrl?: string;
  uploadedBy: string;
}

export interface NumberSequence {
  key: string;
  prefix: string;
  nextValue: number;
  padLength: number;
}

export interface ApplicationSettings {
  id: 'default';
  businessName: string;
  contactPerson: string;
  address: string;
  phone: string;
  email: string;
  website: string;
  taxRef: string;
  currency: string;
  defaultTaxPercent: number;
  defaultPaymentTerms: string;
  invoiceTerms: string;
  quotationTerms: string;
  workingDays: string[];
  workStartHour: string;
  workEndHour: string;
  defaultAppointmentMinutes: number;
  dateFormat: string;
  timeFormat: '12h' | '24h';
  tableDensity: 'compact' | 'comfortable';
  roundOffEnabled: boolean;
  reminders: {
    leadDays: number;
    amcDays: number;
    warrantyDays: number;
    lowStockEnabled: boolean;
    overdueInvoiceEnabled: boolean;
  };
  seedVersion: number;
}
