import type { Cents } from './types';

/** Exact half-up division of integers: round(num / den), .5 away from zero (product.md §3.1). */
export function divHalfUp(num: number, den: number): number {
  if (den <= 0) throw new Error('divHalfUp: den must be > 0');
  if (num < 0) return -divHalfUp(-num, den);
  return Math.floor((2 * num + den) / (2 * den));
}

/** Ceiling division of non-negative integers. */
export function divCeil(num: number, den: number): number {
  if (den <= 0) throw new Error('divCeil: den must be > 0');
  return Math.floor((num + den - 1) / den);
}

/** A percent (may carry 2 decimals, 12.5) as integer basis points (1250). */
export function percentBp(percent: number): number {
  return Math.round(percent * 100);
}

/** "$1,076.42" — always two decimals (invoice amounts). */
export function formatUsd(cents: Cents): string {
  const abs = Math.abs(Math.round(cents));
  const dollars = Math.floor(abs / 100);
  const rest = abs % 100;
  const grouped = String(dollars).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${cents < 0 ? '-' : ''}$${grouped}.${String(rest).padStart(2, '0')}`;
}

/** "$55" for whole dollars, "$0.70" / "$106.25" otherwise; sub-cent rates keep 3 decimals ("$0.725"). */
export function formatUsdShort(cents: number): string {
  if (Number.isInteger(cents) && cents % 100 === 0) return formatUsd(cents).replace(/\.00$/, '');
  if (Number.isInteger(cents)) return formatUsd(cents);
  const s = (cents / 100).toFixed(3).replace(/0$/, '');
  return `$${s}`;
}

/** Hourly or per-mile rate with two decimals: "$60.00", "$106.25"; fractional cents keep 3 decimals. */
export function formatRate(cents: number): string {
  if (Number.isInteger(cents)) return formatUsd(cents);
  const s = (cents / 100).toFixed(3).replace(/0$/, '');
  return `$${s}`;
}

/** "25%", "12.5%". */
export function formatPercent(percent: number): string {
  return `${Number(percent.toFixed(2))}%`;
}
