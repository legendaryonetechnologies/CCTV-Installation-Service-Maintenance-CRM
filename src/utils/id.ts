export function createId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function formatRefNumber(prefix: string, seq: number, padLength = 4): string {
  return `${prefix}-${String(seq).padStart(padLength, '0')}`;
}
