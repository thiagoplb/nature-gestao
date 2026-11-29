import { describe, expect, it } from 'vitest';
import { formatMoney, formatPercent } from './format';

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
