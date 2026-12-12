const { computeAshtakavarga } = require('../ashtakavargaService');
const { computeFullRashiData } = require('../chartComputer');
const { computeGocharTransits } = require('../gocharTransitService');

describe('ashtakavargaService (BPHS BAV & SAV)', () => {
  it('computes exact BPHS BAV totals [48, 49, 39, 54, 56, 52, 39] and SAV = 337 for distinct charts', () => {
    const charts = [
      computeFullRashiData('1979-09-05', '19:35:00', 21.1702, 72.8311, 5.5).rashiData,
      computeFullRashiData('1992-07-14', '08:30:00', 19.076, 72.8777, 5.5).rashiData,
      computeFullRashiData('2000-01-01', '06:00:00', 28.6139, 77.209, 5.5).rashiData,
    ];

    for (const rashiData of charts) {
      const av = computeAshtakavarga(rashiData);
      expect(av.available).toBe(true);
      expect(av.totalBindus).toBe(337);
      expect(av.bavTotals).toEqual({
        Sun: 48,
        Moon: 49,
        Mars: 39,
        Mercury: 54,
        Jupiter: 56,
        Venus: 52,
        Saturn: 39,
      });

      for (const planet of Object.keys(av.bavBySign)) {
        for (let s = 1; s <= 12; s++) {
          expect(av.bavBySign[planet][s]).toBeGreaterThanOrEqual(0);
          expect(av.bavBySign[planet][s]).toBeLessThanOrEqual(8);
        }
      }

      const houseSum = Object.values(av.savByHouse).reduce((acc, h) => acc + h.bindus, 0);
      expect(houseSum).toBe(337);
    }
  });

  it('attaches savBindus and bavBindus to Jupiter and Saturn transits in gocharTransitService', () => {
    const out = computeGocharTransits({
      date: '1979-09-05',
      time: '19:35:00',
      lat: 21.1702,
      lng: 72.8311,
      timezone: 5.5,
      asOfDate: '2026-12-12',
      horizonMonths: 18,
    });

    expect(out.ashtakavarga.totalBindus).toBe(337);
    expect(typeof out.transits.Jupiter.savBindus).toBe('number');
    expect(typeof out.transits.Jupiter.bavBindus).toBe('number');
    expect(typeof out.transits.Saturn.savBindus).toBe('number');
    expect(typeof out.transits.Saturn.bavBindus).toBe('number');
    expect(typeof out.transits.Rahu.savBindus).toBe('number');
    expect(out.transits.Rahu.bavBindus).toBeUndefined();
    if (out.transits.Jupiter.upcomingIngresses.length > 0) {
      expect(typeof out.transits.Jupiter.upcomingIngresses[0].savBindus).toBe('number');
      expect(typeof out.transits.Jupiter.upcomingIngresses[0].bavBindus).toBe('number');
    }
  });
});
