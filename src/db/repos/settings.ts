import { settings } from '../schema';
import type { AppDb } from '../types';

/** S-20 "Your business info" — printed on invoices (S-13). Empty string = not filled. */
export interface BusinessInfo {
  yourName: string;
  businessName: string;
  /** "NIC, RID #12345". */
  credentials: string;
  address: string;
  email: string;
  phone: string;
  ein: string;
  paymentInstructions: string;
  /** S-20 "Invoice footer", printed at the bottom of the PDF. */
  invoiceFooter: string;
}

/** S-17: percents of 1099 Payments to keep; null = not shown. Arithmetic only, not tax advice. */
export interface SetAsideSettings {
  taxesPercent: number | null;
  retirementPercent: number | null;
}

/** S-18: certification cycle (RID: 8.0 CEUs, 6.0 PS over 4 years). */
export interface CeuCycle {
  start: string;
  end: string;
  requiredTenths: number;
  psRequiredTenths: number;
}

export interface AppSettings {
  /** S-01 finished (Start / sample). */
  onboarded: boolean;
  /** "Explore with sample data" loaded and not removed yet. */
  sampleLoaded: boolean;
  theme: 'system' | 'light' | 'dark';
  business: BusinessInfo;
  setAside: SetAsideSettings;
  ceuCycle: CeuCycle | null;
  /** S-03 default "Agency or employer": the last one used. */
  lastPayer: { agencyId: number } | { w2Id: number } | null;
  /** S-21 Reminders (local notifications, §6); `needsClosingMinute` = time of "Close today's jobs" (7:00 PM = 1140). */
  reminders: { periodEnd: boolean; overdue: boolean; needsClosing: boolean; needsClosingMinute: number; backup: boolean };
  notificationsAsked: boolean;
  /** S-22. */
  lastBackupAt: string | null;
  lastBackupBytes: number | null;
  backupFolderUri: string | null;
}

export const EMPTY_BUSINESS: BusinessInfo = {
  yourName: '',
  businessName: '',
  credentials: '',
  address: '',
  email: '',
  phone: '',
  ein: '',
  paymentInstructions: '',
  invoiceFooter: '',
};

export const DEFAULT_SETTINGS: AppSettings = {
  onboarded: false,
  sampleLoaded: false,
  theme: 'system',
  business: EMPTY_BUSINESS,
  setAside: { taxesPercent: null, retirementPercent: null },
  ceuCycle: null,
  lastPayer: null,
  reminders: { periodEnd: true, overdue: true, needsClosing: true, needsClosingMinute: 19 * 60, backup: true },
  notificationsAsked: false,
  lastBackupAt: null,
  lastBackupBytes: null,
  backupFolderUri: null,
};

type Key = keyof AppSettings;

/** All settings, defaults filled in for keys never written (and for a value that fails to parse). */
export function getSettings(db: AppDb): AppSettings {
  const out: AppSettings = JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
  for (const row of db.select().from(settings).all()) {
    if (!(row.key in DEFAULT_SETTINGS)) continue;
    try {
      (out as unknown as Record<string, unknown>)[row.key] = JSON.parse(row.value);
    } catch {
      // Keep the default.
    }
  }
  // A business object saved before a field existed (e.g. `invoiceFooter`, P2) gets the new field's default.
  out.business = { ...EMPTY_BUSINESS, ...out.business };
  out.reminders = { ...DEFAULT_SETTINGS.reminders, ...out.reminders };
  return out;
}

export function getSetting<K extends Key>(db: AppDb, key: K): AppSettings[K] {
  return getSettings(db)[key];
}

/** Writes only the keys given (whole value per key: pass the full `business` object). */
export function updateSettings(db: AppDb, patch: Partial<AppSettings>): void {
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined) continue;
    const json = JSON.stringify(value);
    db.insert(settings).values({ key, value: json }).onConflictDoUpdate({ target: settings.key, set: { value: json } }).run();
  }
}
