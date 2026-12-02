/**
 * zod schema of the Rate profile JSON (`rate_profiles.rules`, `jobs.rule_snapshot`). Shape = `RateProfile` in
 * src/domain/types.ts (checked both ways at compile time below). Every write goes through `parseRateProfile`.
 * A future `version: 2` adds an upgrade step in `upgradeRules` — stored v1 JSON must keep loading.
 */
import { z } from 'zod';

import { ASSIGNMENT_TYPES, type RateProfile } from '@/domain/types';

const cents = z.number().int().min(0);
const percent = z.number().min(0).max(1000);
const minuteOfDay = z.number().int().min(0).max(1439);
const localDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected YYYY-MM-DD');

const surchargeAmount = z.discriminatedUnion('unit', [
  z.object({ unit: z.literal('per_hour'), cents }),
  z.object({ unit: z.literal('percent'), percent }),
]);

const billingCycle = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('per_job') }),
  z.object({
    kind: z.literal('weekly'),
    weekStartsOn: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5), z.literal(6)]),
  }),
  z.object({ kind: z.literal('biweekly'), anchorDate: localDate }),
  z.object({ kind: z.literal('semi_monthly') }),
  z.object({ kind: z.literal('monthly') }),
]);

const cancellationTier = z.object({ minNoticeHours: z.number().min(0), percent: z.number().min(0).max(100) });

export const rateProfileSchema = z.object({
  version: z.literal(1),
  baseRateCents: z.number().int().positive(),
  typeRatesCents: z.partialRecord(z.enum(ASSIGNMENT_TYPES), z.number().int().positive()),
  teamRateCents: z.number().int().positive().nullable(),
  minimumMinutes: z.number().int().min(0).max(24 * 60),
  roundingMinutes: z.union([z.literal(0), z.literal(15), z.literal(30), z.literal(60)]),
  afterHours: z.object({
    enabled: z.boolean(),
    amount: surchargeAmount,
    fromMinute: minuteOfDay,
    toMinute: minuteOfDay,
    appliesTo: z.enum(['whole_job', 'hours_in_window']),
  }),
  weekendHoliday: z.object({ enabled: z.boolean(), amount: surchargeAmount }),
  shortNotice: z.object({ enabled: z.boolean(), amount: surchargeAmount, underHours: z.number().positive() }),
  cancellationTiers: z
    .array(cancellationTier)
    .min(1)
    .max(4)
    .superRefine((tiers, ctx) => {
      for (let i = 1; i < tiers.length; i++) {
        if (tiers[i].minNoticeHours >= tiers[i - 1].minNoticeHours) {
          ctx.addIssue({ code: 'custom', message: 'Tiers must go from longest to shortest notice', path: [i, 'minNoticeHours'] });
        }
      }
      if (tiers[tiers.length - 1].minNoticeHours !== 0) {
        ctx.addIssue({ code: 'custom', message: 'The last tier must start at 0 h', path: [tiers.length - 1, 'minNoticeHours'] });
      }
    }),
  noShowPercent: z.number().min(0).max(100),
  payTravelOnLateCancel: z.boolean(),
  mileage: z.object({
    enabled: z.boolean(),
    perMileCents: z
      .number()
      .min(0)
      .refine((v) => Math.abs(v * 10 - Math.round(v * 10)) < 1e-9, 'At most one decimal of a cent'),
    freeMiles: z.number().min(0),
    entry: z.enum(['round_trip', 'one_way']),
  }),
  travelTime: z.object({
    enabled: z.boolean(),
    freeMinutes: z.number().int().min(0),
    pay: z.discriminatedUnion('unit', [
      z.object({ unit: z.literal('percent_of_rate'), percent }),
      z.object({ unit: z.literal('per_hour'), cents }),
    ]),
  }),
  reimburseParkingTollsByDefault: z.boolean(),
  billing: z.object({
    cycle: billingCycle,
    netDays: z.number().int().min(0).max(365),
    prefix: z.string().max(12),
    nextNumber: z.number().int().min(1),
    defaultNote: z.string().max(500),
    remindAtPeriodEnd: z.boolean(),
  }),
});

// Compile-time: the zod shape and the shared contract are the same type (an edit to either breaks the build).
type Parsed = z.infer<typeof rateProfileSchema>;
type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
const sameShape: Same<Parsed, RateProfile> = true;
void sameShape;

/** Stored JSON of any known version → the current shape. */
function upgradeRules(raw: unknown): unknown {
  return raw;
}

export class InvalidRateProfileError extends Error {
  constructor(readonly issues: { path: string; message: string }[]) {
    super(`Invalid rate profile: ${issues.map((i) => `${i.path || '(root)'}: ${i.message}`).join('; ')}`);
    this.name = 'InvalidRateProfileError';
  }
}

/** Validates (and upgrades) a Rate profile; throws `InvalidRateProfileError` listing every problem. */
export function parseRateProfile(raw: unknown): RateProfile {
  const r = rateProfileSchema.safeParse(upgradeRules(raw));
  if (!r.success) {
    throw new InvalidRateProfileError(r.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })));
  }
  return r.data;
}

/** product.md §5.1 defaults for a new agency (`weekAnchor` = Monday of this week, `name` gives the prefix). */
export function defaultRateProfile(name: string, weekAnchor: string): RateProfile {
  const letters = name.replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase();
  return {
    version: 1,
    baseRateCents: 5000,
    typeRatesCents: {},
    teamRateCents: null,
    minimumMinutes: 120,
    roundingMinutes: 15,
    afterHours: { enabled: false, amount: { unit: 'per_hour', cents: 1000 }, fromMinute: 18 * 60, toMinute: 7 * 60, appliesTo: 'whole_job' },
    weekendHoliday: { enabled: false, amount: { unit: 'per_hour', cents: 1000 } },
    shortNotice: { enabled: false, amount: { unit: 'per_hour', cents: 1500 }, underHours: 24 },
    cancellationTiers: [
      { minNoticeHours: 48, percent: 0 },
      { minNoticeHours: 0, percent: 100 },
    ],
    noShowPercent: 100,
    payTravelOnLateCancel: false,
    mileage: { enabled: false, perMileCents: 70, freeMiles: 0, entry: 'round_trip' },
    travelTime: { enabled: false, freeMinutes: 0, pay: { unit: 'percent_of_rate', percent: 50 } },
    reimburseParkingTollsByDefault: false,
    billing: {
      cycle: { kind: 'biweekly', anchorDate: weekAnchor },
      netDays: 30,
      prefix: letters ? `${letters}-` : '',
      nextNumber: 1,
      defaultNote: '',
      remindAtPeriodEnd: true,
    },
  };
}
