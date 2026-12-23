import { describe, expect, it } from 'vitest';
import {
  calculateDocumentTotals,
  calculateLineItem,
  calculateWeightedAverageCost,
  deriveAMCStatus,
  getAgingBucket,
  getAMCRemainingVisits,
  getAvailableQty,
  getInvoiceOutstandingPaise,
  getNextMaintenanceDate,
  getProjectProgressPercent,
  hasAppointmentConflict,
  isWarrantyEligible,
} from '@/domain/calculations';
import { csvEscape, formatINR } from '@/utils/format';
import { formatRefNumber } from '@/utils/id';
import { validateBackupPayload } from '@/database/backup/backupService';
import type { Appointment, DocumentLineItem } from '@/types/entities';

describe('LEO SecureOps Domain Calculations', () => {
  it('formats reference numbers correctly', () => {
    expect(formatRefNumber('LEO-PRJ', 1, 4)).toBe('LEO-PRJ-0001');
    expect(formatRefNumber('LEO-SM', 42, 5)).toBe('LEO-SM-00042');
  });

  it('calculates line items and document totals with integer paise', () => {
    const line = calculateLineItem({ quantity: 4, unitPricePaise: 395000, discountPercent: 10, taxPercent: 18 });
    expect(line.grossPaise).toBe(1580000);
    expect(line.discountPaise).toBe(158000);
    expect(line.taxablePaise).toBe(1422000);
    expect(line.taxAmountPaise).toBe(255960);
    expect(line.lineTotalPaise).toBe(1677960);

    const items: DocumentLineItem[] = [
      {
        id: '1', name: '4MP IP Dome', sku: 'SKU1', description: '', unit: 'Nos',
        quantity: 4, unitPricePaise: 395000, discountPercent: 10, taxPercent: 18,
        lineTotalPaise: line.lineTotalPaise, taxAmountPaise: line.taxAmountPaise,
      },
    ];
    const totals = calculateDocumentTotals(items, 0, 0, true);
    expect(totals.grandTotalPaise).toBe(1678000);
    expect(totals.roundOffPaise).toBe(40);
  });

  it('calculates inventory availability and weighted average cost', () => {
    expect(getAvailableQty({ onHandQty: 20, reservedQty: 7 })).toBe(13);
    expect(getAvailableQty({ onHandQty: 3, reservedQty: 8 })).toBe(0);
    expect(calculateWeightedAverageCost(10, 100000, 10, 120000)).toBe(110000);
    expect(calculateWeightedAverageCost(0, 0, 5, 250000)).toBe(250000);
  });

  it('calculates invoice outstanding and aging buckets', () => {
    expect(getInvoiceOutstandingPaise({ grandTotalPaise: 100000, creditNoteTotalPaise: 10000, paidAmountPaise: 40000, status: 'Partially Paid' })).toBe(50000);
    expect(getInvoiceOutstandingPaise({ grandTotalPaise: 100000, creditNoteTotalPaise: 0, paidAmountPaise: 0, status: 'Voided' })).toBe(0);

    const ref = new Date('2026-12-23T00:00:00Z');
    expect(getAgingBucket('2026-12-25', ref)).toBe('Not Due');
    expect(getAgingBucket('2026-12-10', ref)).toBe('1-30 Days');
    expect(getAgingBucket('2026-11-10', ref)).toBe('31-60 Days');
    expect(getAgingBucket('2026-10-01', ref)).toBe('61-90 Days');
    expect(getAgingBucket('2026-08-01', ref)).toBe('90+ Days');
  });

  it('calculates project progress from milestones', () => {
    expect(getProjectProgressPercent({ stage: 'Completed', milestones: [] })).toBe(100);
    expect(getProjectProgressPercent({ stage: 'Planning', milestones: [] })).toBe(0);
    expect(
      getProjectProgressPercent({
        stage: 'Installation In Progress',
        milestones: [
          { id: '1', title: 'A', startDate: '', dueDate: '', completed: true },
          { id: '2', title: 'B', startDate: '', dueDate: '', completed: true },
          { id: '3', title: 'C', startDate: '', dueDate: '', completed: false },
          { id: '4', title: 'D', startDate: '', dueDate: '', completed: false },
        ],
      })
    ).toBe(50);
  });

  it('calculates AMC status, remaining visits, and recurrence', () => {
    const ref = new Date('2026-12-23T00:00:00Z');
    expect(deriveAMCStatus({ endDate: '2026-12-10', status: 'Active', renewalReminderDays: 30 }, ref)).toBe('Expired');
    expect(deriveAMCStatus({ endDate: '2027-01-10', status: 'Active', renewalReminderDays: 30 }, ref)).toBe('Expiring Soon');
    expect(deriveAMCStatus({ endDate: '2027-06-10', status: 'Active', renewalReminderDays: 30 }, ref)).toBe('Active');
    expect(getAMCRemainingVisits({ includedVisits: 4, completedVisits: 3 })).toBe(1);
    expect(getAMCRemainingVisits({ includedVisits: 2, completedVisits: 5 })).toBe(0);
    expect(getNextMaintenanceDate('2026-01-15', 'Quarterly')).toBe('2026-04-15');
  });

  it('detects technician appointment overlaps', () => {
    const existing: Appointment[] = [
      {
        id: 'apt-1', ref: 'LEO-APT-0001', customerId: 'c1', siteId: 's1', branchId: 'b1',
        type: 'New Installation', technicianId: 'tech-1',
        startDateTime: '2026-12-23T10:00:00.000Z', endDateTime: '2026-12-23T12:00:00.000Z',
        durationMinutes: 120, priority: 'Normal', status: 'Scheduled', notes: '', createdAt: '', updatedAt: '',
      },
    ];
    expect(hasAppointmentConflict(existing, 'tech-1', '2026-12-23T11:00:00.000Z', '2026-12-23T13:00:00.000Z')?.id).toBe('apt-1');
    expect(hasAppointmentConflict(existing, 'tech-1', '2026-12-23T12:00:00.000Z', '2026-12-23T14:00:00.000Z')).toBeUndefined();
    expect(hasAppointmentConflict(existing, 'tech-2', '2026-12-23T10:30:00.000Z', '2026-12-23T11:30:00.000Z')).toBeUndefined();
  });

  it('checks warranty eligibility dates', () => {
    expect(isWarrantyEligible({ startDate: '2026-01-01', expiryDate: '2027-01-01' }, new Date('2026-06-15'))).toBe(true);
    expect(isWarrantyEligible({ startDate: '2025-01-01', expiryDate: '2026-01-01' }, new Date('2026-06-15'))).toBe(false);
  });

  it('escapes CSV formula injection and formats INR safely', () => {
    expect(csvEscape('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)");
    expect(csvEscape('Hello, "World"')).toBe('"Hello, ""World"""');
    expect(formatINR(125000)).toContain('1,250');
    expect(formatINR(NaN)).toContain('0');
  });

  it('validates backup payloads and rejects invalid backups', () => {
    expect(validateBackupPayload(null).valid).toBe(false);
    expect(validateBackupPayload({ app: 'OtherApp' }).valid).toBe(false);
    expect(
      validateBackupPayload({
        app: 'LEO SecureOps',
        schemaVersion: 1,
        exportedAt: '2026-12-23T00:00:00Z',
        tables: { branches: [], customers: [], products: [], settings: [], numberSequences: [] },
      }).valid
    ).toBe(true);
  });
});
