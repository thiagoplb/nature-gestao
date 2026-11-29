import { describe, expect, it } from 'vitest';
import {
  formatDate,
  formatMoney,
  formatPercent,
  formatQuantity,
  parseDecimalInput,
  toDecimalInput,
} from './format';

describe('formatMoney', () => {
  it('formats an integer amount', () => {
    expect(formatMoney('32')).toBe('R$ 32,00');
  });

  it('formats one decimal place', () => {
    expect(formatMoney('32.5')).toBe('R$ 32,50');
  });

  it('formats thousands and cents', () => {
    expect(formatMoney('1234.56')).toBe('R$ 1.234,56');
  });

  it('formats negative amounts', () => {
    expect(formatMoney('-2.00')).toBe('-R$ 2,00');
  });

  it('formats zero', () => {
    expect(formatMoney('0.00')).toBe('R$ 0,00');
  });

  it('uses a dash for missing values', () => {
    expect(formatMoney(null)).toBe('—');
    expect(formatMoney(undefined)).toBe('—');
  });
});

describe('formatPercent', () => {
  it('adds a plus sign to increases', () => {
    expect(formatPercent('9.38')).toBe('+9,38%');
  });

  it('keeps the minus sign on decreases', () => {
    expect(formatPercent('-6.25')).toBe('-6,25%');
  });

  it('formats zero without a sign', () => {
    expect(formatPercent('0.00')).toBe('0,00%');
  });

  it('uses a dash for missing values', () => {
    expect(formatPercent(null)).toBe('—');
  });
});

describe('toDecimalInput', () => {
  it('shows decimal points as commas', () => {
    expect(toDecimalInput('32.00')).toBe('32,00');
  });

  it('uses an empty string for missing values', () => {
    expect(toDecimalInput(null)).toBe('');
  });
});

describe('parseDecimalInput', () => {
  it('parses a brazilian decimal amount', () => {
    expect(parseDecimalInput('32,00')).toBe('32.00');
  });

  it('removes thousands separators', () => {
    expect(parseDecimalInput('1.234,56')).toBe('1234.56');
  });

  it('ignores the currency symbol', () => {
    expect(parseDecimalInput('R$ 32,00')).toBe('32.00');
  });

  it('keeps integers', () => {
    expect(parseDecimalInput('0')).toBe('0');
  });

  it('returns null for blank input', () => {
    expect(parseDecimalInput('  ')).toBeNull();
  });

  it('returns null for invalid input', () => {
    expect(parseDecimalInput('abc')).toBeNull();
  });
});

describe('formatQuantity', () => {
  it('uses a comma for decimals', () => {
    expect(formatQuantity('1.500')).toBe('1,500');
  });

  it('uses a dash for missing values', () => {
    expect(formatQuantity(null)).toBe('—');
    expect(formatQuantity(undefined)).toBe('—');
  });
});

describe('formatDate', () => {
  it('formats a date as day, month and year', () => {
    expect(formatDate('2026-11-01')).toBe('01/11/2026');
  });

  it('accepts timestamps and uses the date part', () => {
    expect(formatDate('2026-11-01T10:00:00Z')).toBe('01/11/2026');
  });

  it('uses a dash for missing values', () => {
    expect(formatDate(null)).toBe('—');
    expect(formatDate(undefined)).toBe('—');
  });
});
