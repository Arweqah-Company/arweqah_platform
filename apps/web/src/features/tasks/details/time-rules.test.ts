import { describe, expect, it } from 'vitest';
import { clockText, DAY_MINUTES, parseDuration } from './time-rules';

describe('Time entry rules (FR-200, FR-300)', () => {
  it('reads hours, decimal hours and hours with minutes from one box', () => {
    expect(parseDuration('2')).toBe(120);
    expect(parseDuration('1.5')).toBe(90);
    expect(parseDuration('1,5')).toBe(90);
    expect(parseDuration('1:30')).toBe(90);
    expect(parseDuration('0:45')).toBe(45);
    expect(parseDuration('١:٣٠')).toBe(90);
    expect(parseDuration('١٫٥')).toBe(90);
    expect(parseDuration('24')).toBe(DAY_MINUTES);
  });

  it('refuses what is not a time', () => {
    for (const text of ['', 'abc', '-1', '1:60', '1:2:3', '.5']) expect(parseDuration(text)).toBeNull();
  });

  it('writes minutes as a clock', () => {
    expect(clockText(90)).toBe('1:30');
    expect(clockText(5)).toBe('0:05');
    expect(clockText(600)).toBe('10:00');
  });
});
