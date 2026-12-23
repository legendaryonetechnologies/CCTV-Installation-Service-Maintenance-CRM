import { differenceInCalendarDays, parseISO, isValid, addDays, addMonths, format } from 'date-fns';
import type {
  DocumentLineItem,
  InventoryBalance,
  Invoice,
  InstallationProject,
  MaintenanceFrequency,
  AMCContract,
  Appointment,
  SupplierPayable,
  WarrantyRecord,
} from '@/types/entities';

export interface LineCalcInput {
  quantity: number;
  unitPricePaise: number;
  discountPercent: number;
  taxPercent: number;
}

export interface DocumentTotals {
  grossAmountPaise: number;
  discountTotalPaise: number;
  taxableAmountPaise: number;
  taxTotalPaise: number;
  additionalChargesPaise: number;
  overallDiscountPaise: number;
  roundOffPaise: number;
  grandTotalPaise: number;
}

export function calculateLineItem(input: LineCalcInput): {
  grossPaise: number;
  discountPaise: number;
  taxablePaise: number;
  taxAmountPaise: number;
  lineTotalPaise: number;
} {
  const qty = Number.isFinite(input.quantity) && input.quantity > 0 ? input.quantity : 0;
  const price = Number.isFinite(input.unitPricePaise) && input.unitPricePaise > 0 ? Math.round(input.unitPricePaise) : 0;
  const discPct = Math.min(100, Math.max(0, Number.isFinite(input.discountPercent) ? input.discountPercent : 0));
  const taxPct = Math.min(100, Math.max(0, Number.isFinite(input.taxPercent) ? input.taxPercent : 0));

  const grossPaise = Math.round(qty * price);
  const discountPaise = Math.round((grossPaise * discPct) / 100);
  const taxablePaise = Math.max(0, grossPaise - discountPaise);
  const taxAmountPaise = Math.round((taxablePaise * taxPct) / 100);
  const lineTotalPaise = taxablePaise + taxAmountPaise;

  return { grossPaise, discountPaise, taxablePaise, taxAmountPaise, lineTotalPaise };
}

export function calculateDocumentTotals(
  items: DocumentLineItem[],
  additionalChargesPaise = 0,
  overallDiscountPaise = 0,
  roundOffEnabled = true
): DocumentTotals {
  let grossAmountPaise = 0;
  let discountTotalPaise = 0;
  let taxableAmountPaise = 0;
  let taxTotalPaise = 0;

  for (const item of items) {
    const calc = calculateLineItem({
      quantity: item.quantity,
      unitPricePaise: item.unitPricePaise,
      discountPercent: item.discountPercent,
      taxPercent: item.taxPercent,
    });
    grossAmountPaise += calc.grossPaise;
    discountTotalPaise += calc.discountPaise;
    taxableAmountPaise += calc.taxablePaise;
    taxTotalPaise += calc.taxAmountPaise;
  }

  const safeAdd = Math.max(0, Math.round(additionalChargesPaise || 0));
  const safeOverallDisc = Math.max(0, Math.round(overallDiscountPaise || 0));
  const rawTotal = Math.max(0, taxableAmountPaise + taxTotalPaise + safeAdd - safeOverallDisc);

  let roundOffPaise = 0;
  let grandTotalPaise = rawTotal;
  if (roundOffEnabled) {
    const roundedRupees = Math.round(rawTotal / 100) * 100;
    roundOffPaise = roundedRupees - rawTotal;
    grandTotalPaise = roundedRupees;
  }

  return {
    grossAmountPaise,
    discountTotalPaise,
    taxableAmountPaise,
    taxTotalPaise,
    additionalChargesPaise: safeAdd,
    overallDiscountPaise: safeOverallDisc,
    roundOffPaise,
    grandTotalPaise,
  };
}

/* Inventory Calculations */
export function getAvailableQty(balance: Pick<InventoryBalance, 'onHandQty' | 'reservedQty'>): number {
  return Math.max(0, (balance.onHandQty || 0) - (balance.reservedQty || 0));
}

export function calculateWeightedAverageCost(
  currentOnHand: number,
  currentAvgCostPaise: number,
  incomingQty: number,
  incomingUnitCostPaise: number
): number {
  const safeOnHand = Math.max(0, currentOnHand);
  const safeIncoming = Math.max(0, incomingQty);
  const totalQty = safeOnHand + safeIncoming;
  if (totalQty <= 0) return Math.max(0, Math.round(incomingUnitCostPaise));
  const totalValue = safeOnHand * currentAvgCostPaise + safeIncoming * incomingUnitCostPaise;
  return Math.round(totalValue / totalQty);
}

/* Receivable & Aging Calculations */
export function getInvoiceOutstandingPaise(inv: Pick<Invoice, 'grandTotalPaise' | 'creditNoteTotalPaise' | 'paidAmountPaise' | 'status'>): number {
  if (inv.status === 'Voided' || inv.status === 'Draft') return 0;
  return Math.max(0, (inv.grandTotalPaise || 0) - (inv.creditNoteTotalPaise || 0) - (inv.paidAmountPaise || 0));
}

export function getOverdueDays(dueDate: string, refDate = new Date()): number {
  const parsed = parseISO(dueDate);
  if (!isValid(parsed)) return 0;
  return Math.max(0, differenceInCalendarDays(refDate, parsed));
}

export type AgingBucket = 'Not Due' | '1-30 Days' | '31-60 Days' | '61-90 Days' | '90+ Days';

export function getAgingBucket(dueDate: string, refDate = new Date()): AgingBucket {
  const days = getOverdueDays(dueDate, refDate);
  if (days <= 0) return 'Not Due';
  if (days <= 30) return '1-30 Days';
  if (days <= 60) return '31-60 Days';
  if (days <= 90) return '61-90 Days';
  return '90+ Days';
}

export function deriveInvoiceStatus(inv: Invoice, refDate = new Date()): Invoice['status'] {
  if (inv.status === 'Voided' || inv.status === 'Draft') return inv.status;
  const outstanding = getInvoiceOutstandingPaise(inv);
  if (outstanding <= 0) return 'Paid';
  if ((inv.paidAmountPaise || 0) > 0) return 'Partially Paid';
  if (getOverdueDays(inv.dueDate, refDate) > 0) return 'Overdue';
  return 'Unpaid';
}

export function getSupplierPayableOutstandingPaise(p: Pick<SupplierPayable, 'amountPaise' | 'creditAdjustedPaise' | 'paidAmountPaise'>): number {
  return Math.max(0, (p.amountPaise || 0) - (p.creditAdjustedPaise || 0) - (p.paidAmountPaise || 0));
}

/* Project Calculations */
export function getProjectProgressPercent(project: Pick<InstallationProject, 'milestones' | 'stage'>): number {
  if (project.stage === 'Completed') return 100;
  if (!project.milestones || project.milestones.length === 0) return 0;
  const completed = project.milestones.filter((m) => m.completed).length;
  return Math.round((completed / project.milestones.length) * 100);
}

export function getProjectConsumedMaterialCostPaise(project: Pick<InstallationProject, 'materials'>): number {
  return (project.materials || []).reduce(
    (sum, m) => sum + Math.round((m.consumedQty || 0) * (m.unitCostPaiseSnapshot || 0)),
    0
  );
}

/* AMC & Maintenance Calculations */
export function getAMCDaysRemaining(endDate: string, refDate = new Date()): number {
  const parsed = parseISO(endDate);
  if (!isValid(parsed)) return 0;
  return differenceInCalendarDays(parsed, refDate);
}

export function deriveAMCStatus(contract: Pick<AMCContract, 'endDate' | 'status' | 'renewalReminderDays'>, refDate = new Date()): AMCContract['status'] {
  if (['Draft', 'Suspended', 'Cancelled', 'Renewed'].includes(contract.status)) {
    return contract.status;
  }
  const daysLeft = getAMCDaysRemaining(contract.endDate, refDate);
  if (daysLeft < 0) return 'Expired';
  if (daysLeft <= (contract.renewalReminderDays || 30)) return 'Expiring Soon';
  return 'Active';
}

export function getAMCRemainingVisits(contract: Pick<AMCContract, 'includedVisits' | 'completedVisits'>): number {
  return Math.max(0, (contract.includedVisits || 0) - (contract.completedVisits || 0));
}

export function getNextMaintenanceDate(fromDateISO: string, frequency: MaintenanceFrequency, customDays = 60): string {
  const base = parseISO(fromDateISO);
  if (!isValid(base)) return fromDateISO;
  let next: Date;
  switch (frequency) {
    case 'Monthly':
      next = addMonths(base, 1);
      break;
    case 'Every Two Months':
      next = addMonths(base, 2);
      break;
    case 'Quarterly':
      next = addMonths(base, 3);
      break;
    case 'Half-Yearly':
      next = addMonths(base, 6);
      break;
    case 'Annually':
      next = addMonths(base, 12);
      break;
    case 'Custom':
    default:
      next = addDays(base, Math.max(7, customDays));
      break;
  }
  return format(next, 'yyyy-MM-dd');
}

/* Warranty */
export function deriveWarrantyStatus(w: Pick<WarrantyRecord, 'expiryDate' | 'status'>, refDate = new Date()): WarrantyRecord['status'] {
  if (['Claim Requested', 'Claim In Progress', 'Claim Resolved'].includes(w.status)) return w.status;
  const days = getAMCDaysRemaining(w.expiryDate, refDate);
  if (days < 0) return 'Expired';
  if (days <= 30) return 'Expiring Soon';
  return 'Active';
}

export function isWarrantyEligible(w: Pick<WarrantyRecord, 'startDate' | 'expiryDate'>, serviceDate = new Date()): boolean {
  const start = parseISO(w.startDate);
  const end = parseISO(w.expiryDate);
  if (!isValid(start) || !isValid(end)) return false;
  return serviceDate >= start && serviceDate <= end;
}

/* Technician Scheduling Conflict Detection */
export function hasAppointmentConflict(
  existingAppointments: Appointment[],
  technicianId: string,
  startISO: string,
  endISO: string,
  excludeAppointmentId?: string
): Appointment | undefined {
  const newStart = new Date(startISO).getTime();
  const newEnd = new Date(endISO).getTime();
  if (Number.isNaN(newStart) || Number.isNaN(newEnd)) return undefined;

  return existingAppointments.find((apt) => {
    if (apt.id === excludeAppointmentId) return false;
    if (apt.technicianId !== technicianId) return false;
    if (apt.status === 'Cancelled') return false;
    const s = new Date(apt.startDateTime).getTime();
    const e = new Date(apt.endDateTime).getTime();
    return newStart < e && newEnd > s;
  });
}

/* Asset coverage check */
export function isAssetCoveredByAMC(
  contract: AMCContract,
  assetId: string,
  serviceDate = new Date()
): { covered: boolean; reason: string } {
  if (contract.status === 'Cancelled' || contract.status === 'Suspended' || contract.status === 'Draft') {
    return { covered: false, reason: `Contract is ${contract.status}` };
  }
  const start = parseISO(contract.startDate);
  const end = parseISO(contract.endDate);
  if (serviceDate < start || serviceDate > end) {
    return { covered: false, reason: 'Service date is outside contract validity dates' };
  }
  if (!contract.coveredAssetIds.includes(assetId)) {
    return { covered: false, reason: 'Asset is not listed under this AMC contract' };
  }
  if (getAMCRemainingVisits(contract) <= 0) {
    return { covered: false, reason: 'Included visit allowance is exhausted' };
  }
  return { covered: true, reason: `Covered under ${contract.ref} (${contract.planType})` };
}
