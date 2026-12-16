import { TestBed } from '@angular/core/testing';
import { initializeApp, provideFirebaseApp } from '@angular/fire/app';
import { getFirestore, provideFirestore } from '@angular/fire/firestore';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DateService } from './date.service';

describe('DateService', () => {
  let service: DateService;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 5, 15, 12, 0, 0));

    TestBed.configureTestingModule({
      providers: [
        provideFirebaseApp(() =>
          initializeApp({
            projectId: 'arathy-test',
            apiKey: 'test-api-key',
            appId: '1:123456:web:test'
          })
        ),
        provideFirestore(() => getFirestore())
      ]
    });
    service = TestBed.inject(DateService);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('parses and formats local ISO dates without UTC shift', () => {
    const parsed = service.parseLocalDate('2024-03-01');
    expect(parsed.getFullYear()).toBe(2024);
    expect(parsed.getMonth()).toBe(2);
    expect(parsed.getDate()).toBe(1);
    expect(service.formatLocalDate(parsed)).toBe('2024-03-01');
  });

  it('calculates exact difference including leap year day', () => {
    const result = service.calculateDifference('2024-02-28', '2024-03-01');
    expect(result).toEqual({
      years: 0,
      months: 0,
      days: 2,
      totalDays: 2
    });
  });

  it('calculates exact day difference across DST transition', () => {
    const springDst = service.calculateDifference('2026-03-28', '2026-03-30');
    expect(springDst.totalDays).toBe(2);

    const autumnDst = service.calculateDifference('2026-10-24', '2026-10-26');
    expect(autumnDst.totalDays).toBe(2);
  });

  it('calculates multi-year difference accurately', () => {
    const result = service.calculateDifference('2020-01-15', '2023-03-20');
    expect(result.years).toBe(3);
    expect(result.months).toBe(2);
    expect(result.days).toBe(5);
    expect(result.totalDays).toBe(1160);
  });

  it('calculates total across two active periods', () => {
    const result = service.calculateTotalPeriods('2020-01-01', '2020-01-11', '2026-06-05');
    expect(result.totalDays).toBe(20);
    expect(result.days).toBe(20);
  });

  it('computes next anniversary for single-period event', () => {
    const anniversary = service.getNextAnniversary({
      title: 'Anniversaire test',
      period1Start: '2024-06-15',
      useTwoPeriods: false
    });

    expect(anniversary).not.toBeNull();
    expect(anniversary!.daysUntil).toBe(365);
  });

  it('computes next anniversary for two-period event', () => {
    const anniversary = service.getNextAnniversary({
      title: 'Événement 2 périodes',
      period1Start: '2020-01-01',
      period1End: '2020-01-11',
      period2Start: '2026-06-05',
      useTwoPeriods: true
    });

    expect(anniversary).not.toBeNull();
    expect(anniversary!.daysUntil).toBe(346);
  });
});
