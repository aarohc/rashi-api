'use strict';

const { computePanchangDay, tithiFromElongation } = require('../panchangService');
const { computeFullRashiData } = require('../chartComputer');

describe('panchangService tithi naming (Amavasya vs Purnima)', () => {
  test('tithiFromElongation returns Purnima for Shukla 15 (t=14) and Amavasya for Krishna 15 (t=29)', () => {
    const purnima = tithiFromElongation(14 * 12 + 3);
    expect(purnima.index).toBe(14);
    expect(purnima.number).toBe(15);
    expect(purnima.paksha).toBe('Shukla');
    expect(purnima.name).toBe('Purnima');

    const amavasya = tithiFromElongation(29 * 12 + 3);
    expect(amavasya.index).toBe(29);
    expect(amavasya.number).toBe(15);
    expect(amavasya.paksha).toBe('Krishna');
    expect(amavasya.name).toBe('Amavasya');
  });

  test('computePanchangDay returns Amavasya on known New Moon dates', () => {
    const aprilNewMoon = computePanchangDay({
      date: '2026-04-17',
      lat: 28.6139,
      lng: 77.209,
      timezone: 5.5,
    });
    expect(aprilNewMoon.limbsAtLocalNoon.tithi.index).toBe(29);
    expect(aprilNewMoon.limbsAtLocalNoon.tithi.paksha).toBe('Krishna');
    expect(aprilNewMoon.limbsAtLocalNoon.tithi.name).toBe('Amavasya');

    const mayNewMoon = computePanchangDay({
      date: '2026-05-16',
      lat: 28.6139,
      lng: 77.209,
      timezone: 5.5,
    });
    expect(mayNewMoon.limbsAtLocalNoon.tithi.index).toBe(29);
    expect(mayNewMoon.limbsAtLocalNoon.tithi.paksha).toBe('Krishna');
    expect(mayNewMoon.limbsAtLocalNoon.tithi.name).toBe('Amavasya');
  });
});

describe('chartComputer outer-planet retrograde detection', () => {
  test('reports Uranus, Neptune, and Pluto as retrograde on 2025-10-01', () => {
    const { rashiData } = computeFullRashiData('2025-10-01', '12:00:00', 28.6139, 77.209, 5.5);
    expect(rashiData.Uranus.isRetro).toBe('true');
    expect(rashiData.Neptune.isRetro).toBe('true');
    expect(rashiData.Pluto.isRetro).toBe('true');
  });
});
