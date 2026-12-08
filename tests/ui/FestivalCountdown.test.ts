import { describe, expect, it } from 'vitest';
import { getFestivalCountdown } from '../../src/utils/festivalCountdown';

describe('Cuenta atrás por fecha local', () => {
  it('avanza a medianoche en el festival, no en la zona del visitante', () => {
    const read = (iso: string) => getFestivalCountdown('2027-06-17', '2027-06-20', 'Europe/Paris', new Date(iso));
    expect(read('2027-06-16T21:59:59Z')).toEqual({ status: 'upcoming', days: 1 });
    expect(read('2027-06-16T22:00:00Z')).toEqual({ status: 'today' });
    expect(read('2027-06-17T22:00:00Z')).toEqual({ status: 'ongoing' });
    expect(read('2027-06-20T21:59:59Z')).toEqual({ status: 'ongoing' });
    expect(read('2027-06-20T22:00:00Z')).toEqual({ status: 'finished' });
  });

  it('cuenta días del calendario aunque cambie la hora', () => {
    expect(getFestivalCountdown('2027-03-29', '2027-03-30', 'Europe/Brussels', new Date('2027-03-27T23:30:00Z')))
      .toEqual({ status: 'upcoming', days: 1 });
  });

  it('no inventa un destino temporal si los datos no son válidos', () => {
    const now = new Date('2026-12-08T11:00:00Z');
    expect(getFestivalCountdown('2027-02-31', '2027-03-04', 'Europe/Paris', now)).toBeNull();
    expect(getFestivalCountdown('2027-06-17', '2027-06-20', 'No/SuchZone', now)).toBeNull();
    expect(getFestivalCountdown('2027-06-20', '2027-06-17', 'Europe/Paris', now)).toBeNull();
  });
});
