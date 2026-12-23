import React from 'react';
import {
  CheckCircle2,
  Clock,
  AlertTriangle,
  XCircle,
  Info,
  PauseCircle,
  CircleDot,
  Sparkles,
} from 'lucide-react';
import { cn } from '@/utils/cn';

type Tone = 'success' | 'warning' | 'critical' | 'info' | 'pending' | 'inactive' | 'cyan';

const STATUS_TONES: Record<string, Tone> = {
  // Success
  Completed: 'success',
  Verified: 'success',
  Paid: 'success',
  Active: 'success',
  Approved: 'success',
  Won: 'success',
  Resolved: 'success',
  Received: 'success',
  'Fully Received': 'success',
  Installed: 'success',
  Posted: 'success',
  Present: 'success',
  'Claim Resolved': 'success',
  'Replacement Installed': 'success',
  Available: 'success',
  Converted: 'success',
  // Warning
  'Expiring Soon': 'warning',
  'Partially Paid': 'warning',
  'Partially Received': 'warning',
  'On Hold': 'warning',
  'Awaiting Spare Parts': 'warning',
  'Awaiting Parts': 'warning',
  'Awaiting Customer': 'warning',
  'Awaiting Return': 'warning',
  'Awaiting Replacement': 'warning',
  'Pending Approval': 'warning',
  'Review Required': 'warning',
  Due: 'warning',
  'Half Day': 'warning',
  'On Leave': 'warning',
  Leave: 'warning',
  'Replacement Pending': 'warning',
  High: 'warning',
  Low: 'inactive',
  // Critical
  Overdue: 'critical',
  Critical: 'critical',
  Rejected: 'critical',
  Cancelled: 'critical',
  Voided: 'critical',
  Expired: 'critical',
  Lost: 'critical',
  Absent: 'critical',
  Shortage: 'critical',
  // Pending
  Draft: 'pending',
  'Material Reservation': 'pending',
  'Verification Pending': 'pending',
  'Customer Handover Pending': 'pending',
  'Claim Requested': 'pending',
  'Claim In Progress': 'pending',
  'Under Review': 'pending',
  'Quotation Prepared': 'pending',
  Negotiation: 'pending',
  Requested: 'pending',
  Pending: 'pending',
  // Info / Cyan
  New: 'info',
  Open: 'info',
  Contacted: 'info',
  Scheduled: 'info',
  Assigned: 'info',
  Issued: 'info',
  Unpaid: 'info',
  Ordered: 'info',
  Planning: 'info',
  'Ready for Scheduling': 'info',
  'Follow-up Scheduled': 'info',
  'Survey Required': 'info',
  'In Progress': 'cyan',
  'In Transit': 'cyan',
  'On Field': 'cyan',
  'Under Service': 'cyan',
  'In Stock': 'success',
  Reserved: 'pending',
  Renewed: 'cyan',
  Normal: 'info',
  // Inactive
  Inactive: 'inactive',
  Closed: 'inactive',
  Retired: 'inactive',
  Removed: 'inactive',
  Skipped: 'inactive',
  Holiday: 'inactive',
  'Weekly Off': 'inactive',
  Upcoming: 'info',
  Busy: 'warning',
  'Returned to Supplier': 'warning',
  Returned: 'warning',
};

const TONE_CLASSES: Record<Tone, string> = {
  success: 'bg-success-soft text-success border-success/20',
  warning: 'bg-warning-soft text-warning border-warning/20',
  critical: 'bg-critical-soft text-critical border-critical/20',
  info: 'bg-info-soft text-info border-info/20',
  pending: 'bg-pending-soft text-pending border-pending/20',
  inactive: 'bg-inactive-soft text-inactive border-inactive/20',
  cyan: 'bg-cyan-soft text-cyan border-cyan/20',
};

const TONE_ICONS: Record<Tone, React.ComponentType<{ className?: string }>> = {
  success: CheckCircle2,
  warning: AlertTriangle,
  critical: XCircle,
  info: Info,
  pending: Clock,
  inactive: PauseCircle,
  cyan: CircleDot,
};

interface StatusBadgeProps {
  status: string;
  className?: string;
  showIcon?: boolean;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, className, showIcon = true }) => {
  const tone: Tone = STATUS_TONES[status] || 'inactive';
  const Icon = status === 'New' ? Sparkles : TONE_ICONS[tone];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap',
        TONE_CLASSES[tone],
        className
      )}
    >
      {showIcon && <Icon className="h-3 w-3 shrink-0" />}
      <span>{status}</span>
    </span>
  );
};
