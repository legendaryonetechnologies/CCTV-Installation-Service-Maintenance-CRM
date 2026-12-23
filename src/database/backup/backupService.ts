import { db } from '@/database/db';
import { downloadBlob } from '@/utils/format';

export interface BackupPayload {
  app: 'LEO SecureOps';
  schemaVersion: number;
  exportedAt: string;
  tables: Record<string, unknown[]>;
}

const REQUIRED_TABLES = ['branches', 'customers', 'products', 'settings', 'numberSequences'];

export async function exportDatabaseBackup(): Promise<void> {
  const tables: Record<string, unknown[]> = {};
  for (const table of db.tables) {
    tables[table.name] = await table.toArray();
  }
  const payload: BackupPayload = {
    app: 'LEO SecureOps',
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    tables,
  };
  const dateStamp = new Date().toISOString().slice(0, 10);
  downloadBlob(JSON.stringify(payload, null, 2), `leo-secureops-backup-${dateStamp}.json`, 'application/json');
}

export function validateBackupPayload(raw: unknown): { valid: boolean; error?: string; summary?: Record<string, number> } {
  if (!raw || typeof raw !== 'object') {
    return { valid: false, error: 'Backup file must be a valid JSON object.' };
  }
  const data = raw as Partial<BackupPayload>;
  if (data.app !== 'LEO SecureOps') {
    return { valid: false, error: 'Invalid backup signature. Expected LEO SecureOps backup file.' };
  }
  if (typeof data.schemaVersion !== 'number' || data.schemaVersion !== 1) {
    return { valid: false, error: `Unsupported backup schema version: ${String(data.schemaVersion)}` };
  }
  if (!data.tables || typeof data.tables !== 'object') {
    return { valid: false, error: 'Backup file is missing tables payload.' };
  }
  for (const req of REQUIRED_TABLES) {
    if (!Array.isArray(data.tables[req])) {
      return { valid: false, error: `Backup file is missing required table: ${req}` };
    }
  }
  const summary: Record<string, number> = {};
  for (const [k, v] of Object.entries(data.tables)) {
    if (Array.isArray(v)) summary[k] = v.length;
  }
  return { valid: true, summary };
}

export async function restoreDatabaseBackup(payload: BackupPayload): Promise<void> {
  const check = validateBackupPayload(payload);
  if (!check.valid) {
    throw new Error(check.error || 'Backup validation failed');
  }
  await db.transaction('rw', db.tables, async () => {
    for (const table of db.tables) {
      const rows = payload.tables[table.name];
      if (Array.isArray(rows)) {
        await table.clear();
        if (rows.length > 0) {
          await table.bulkPut(rows);
        }
      }
    }
  });
}
