/**
 * Plain number field for the Rate profile pages and the CEU form (hours, miles, minutes, percent, next number, CEUs):
 * number keyboard, optional decimals, unit suffix. Commits on every valid keystroke (A008 B-165, never only on blur);
 * empty commits `null`. The UI kit's MoneyField / MilesField stay for money and job miles.
 */
import { useState } from 'react';
import { Platform } from 'react-native';

import { TextField, type TextFieldProps } from '@/ui';

export interface NumberFieldProps extends Omit<TextFieldProps, 'value' | 'onChangeText' | 'keyboardType'> {
  value: number | null;
  onChangeValue: (v: number | null) => void;
  /** Digits allowed after the point (0 = whole numbers). */
  decimals?: number;
  max?: number;
}

/** "12.50" → 12.5 with up to `decimals` digits; null for empty; NaN for anything else. */
export function parseNumber(text: string, decimals: number): number | null {
  const s = text.trim();
  if (!s) return null;
  const re = decimals > 0 ? new RegExp(`^\\d*(\\.\\d{0,${decimals}})?$`) : /^\d+$/;
  if (!re.test(s) || s === '.') return Number.NaN;
  return Number(s);
}

/** Keeps digits and (when allowed) one point. */
export function cleanNumberTyping(text: string, decimals: number): string {
  let s = text.replace(decimals > 0 ? /[^\d.]/g : /\D/g, '');
  const i = s.indexOf('.');
  if (i >= 0) s = s.slice(0, i + 1) + s.slice(i + 1).replace(/\./g, '').slice(0, decimals);
  return s;
}

export const formatNumberField = (v: number | null) => (v == null || Number.isNaN(v) ? '' : String(v));

export function NumberField({ value, onChangeValue, decimals = 0, max = 1_000_000, onFocus, onBlur, returnKeyType, ...rest }: NumberFieldProps) {
  const [editing, setEditing] = useState<string | null>(null);
  return (
    <TextField
      {...rest}
      keyboardType={decimals > 0 ? 'decimal-pad' : 'number-pad'}
      inputMode={decimals > 0 ? 'decimal' : 'numeric'}
      returnKeyType={Platform.OS === 'ios' ? undefined : returnKeyType}
      value={editing ?? formatNumberField(value)}
      onFocus={(e) => {
        setEditing(formatNumberField(value));
        onFocus?.(e);
      }}
      onChangeText={(s) => {
        const clean = cleanNumberTyping(s, decimals);
        setEditing(clean);
        const n = parseNumber(clean, decimals);
        if (n === null) onChangeValue(null);
        else if (!Number.isNaN(n) && n <= max) onChangeValue(n);
      }}
      onBlur={(e) => {
        setEditing(null);
        onBlur?.(e);
      }}
    />
  );
}
