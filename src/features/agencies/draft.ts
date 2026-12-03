/**
 * The agency being edited, shared by S-09 and its six Rate profile pages (S-09a–f are separate routes). Kept in
 * memory per key ('new' while creating — routes use the id `new` — else the agency id) until S-09 saves or is left.
 * Pure store + helpers (no React Native) so the rules are tested; `useAgencyDraft` is the React side.
 */
import { useSyncExternalStore } from 'react';

import { defaultPrefix, defaultRateProfile } from '@/domain';
import type { LocalDate, RateProfile } from '@/domain/types';

import type { Agency } from '@/db/types';
import { AGENCY_COLORS } from '@/theme';

export interface AgencyFields {
  name: string;
  color: string;
  billingEmail: string;
  billingAddress: string;
  contactName: string;
  contactPhone: string;
  /** S-09f "This agency uses its own portal" (a column of `agencies`, edited on the Invoicing page). */
  isPortal: boolean;
}

export interface AgencyDraft {
  fields: AgencyFields;
  rules: RateProfile;
  /** What was loaded (JSON of fields + rules): the draft is dirty when it differs. */
  base: string;
  /** Rules as loaded — Save asks "Recalculate…?" only when the rules changed. */
  baseRules: string;
}

export type DraftKey = string;
export const NEW_KEY: DraftKey = 'new';

const snapshot = (fields: AgencyFields, rules: RateProfile) => JSON.stringify({ fields, rules });

/** First palette colour no current agency uses (else blue). */
export function nextColor(used: readonly string[]): string {
  return AGENCY_COLORS.find((c) => !used.includes(c)) ?? AGENCY_COLORS[0];
}

/** §5.1 defaults: empty name, Base $50, 2 h min, 15-min steps, every 2 weeks from this Monday, Net 30… */
export function newAgencyDraft(today: LocalDate, usedColors: readonly string[]): AgencyDraft {
  const fields: AgencyFields = {
    name: '',
    color: nextColor(usedColors),
    billingEmail: '',
    billingAddress: '',
    contactName: '',
    contactPhone: '',
    isPortal: false,
  };
  const rules = defaultRateProfile('', today);
  return { fields, rules, base: snapshot(fields, rules), baseRules: JSON.stringify(rules) };
}

export function draftFromAgency(agency: Agency, rules: RateProfile): AgencyDraft {
  const fields: AgencyFields = {
    name: agency.name,
    color: agency.color,
    billingEmail: agency.billingEmail ?? '',
    billingAddress: agency.billingAddress ?? '',
    contactName: agency.contactName ?? '',
    contactPhone: agency.contactPhone ?? '',
    isPortal: agency.isPortal,
  };
  return { fields, rules, base: snapshot(fields, rules), baseRules: JSON.stringify(rules) };
}

export const isDraftDirty = (d: AgencyDraft) => snapshot(d.fields, d.rules) !== d.base;
export const rulesChanged = (d: AgencyDraft) => JSON.stringify(d.rules) !== d.baseRules;

/**
 * Name edit. While the invoice prefix still is the one made from the old name (§5.1 "first 3 letters + -"), it follows
 * the new name; a prefix the user typed is kept.
 */
export function withName(d: AgencyDraft, name: string): AgencyDraft {
  const follows = d.rules.billing.prefix === defaultPrefix(d.fields.name);
  const rules = follows ? { ...d.rules, billing: { ...d.rules.billing, prefix: defaultPrefix(name) } } : d.rules;
  return { ...d, fields: { ...d.fields, name }, rules };
}

// ---------------------------------------------------------------------------
// Store
// ---------------------------------------------------------------------------

const drafts = new Map<DraftKey, AgencyDraft>();
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export const getDraft = (key: DraftKey) => drafts.get(key) ?? null;

export function setDraft(key: DraftKey, d: AgencyDraft): void {
  drafts.set(key, d);
  emit();
}

export function updateDraft(key: DraftKey, fn: (d: AgencyDraft) => AgencyDraft): void {
  const d = drafts.get(key);
  if (!d) return;
  drafts.set(key, fn(d));
  emit();
}

export function clearDraft(key: DraftKey): void {
  if (drafts.delete(key)) emit();
}

export function subscribeDrafts(l: () => void): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

/**
 * The draft for `key`, created from `init()` the first time (S-09 or a page opened first). Returns null only when
 * `init` returns null (agency not found).
 */
export function useAgencyDraft(key: DraftKey, init: () => AgencyDraft | null): AgencyDraft | null {
  const d = useSyncExternalStore(subscribeDrafts, () => drafts.get(key) ?? null);
  if (d) return d;
  const fresh = init();
  if (fresh) drafts.set(key, fresh); // no emit during render; the value is returned directly
  return fresh;
}
