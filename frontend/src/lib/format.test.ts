import { describe, expect, it } from 'vitest';
import { formatEventDate, formatMoney, paiseFromRupees } from './format';

describe('formatMoney', () => {
  it('shows paise as rupees with Indian digit grouping and no needless decimals', () => {
    expect(formatMoney(149900)).toBe('₹1,499');
    expect(formatMoney(1234567800)).toBe('₹1,23,45,678');
    expect(formatMoney(0)).toBe('₹0');
  });

  it('keeps two decimals when there are paise', () => {
    expect(formatMoney(149950)).toBe('₹1,499.50');
  });
});

describe('formatEventDate', () => {
  it('reads like a printed ticket: SAT 14 FEB · 19:30, in local time', () => {
    // 14:00 UTC is 19:30 in India (the test time zone).
    expect(formatEventDate('2026-02-14T14:00:00.000Z')).toBe('SAT 14 FEB · 19:30');
  });
});

describe('paiseFromRupees', () => {
  it('turns a typed rupee amount into whole paise, or null if it is not a valid amount', () => {
    expect(paiseFromRupees('1499')).toBe(149900);
    expect(paiseFromRupees('1,499.5')).toBe(149950);
    expect(paiseFromRupees(' 0 ')).toBe(0);
    expect(paiseFromRupees('')).toBeNull();
    expect(paiseFromRupees('12.345')).toBeNull();
    expect(paiseFromRupees('-5')).toBeNull();
    expect(paiseFromRupees('abc')).toBeNull();
  });
});
