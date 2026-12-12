const { computeGocharTransits } = require('../gocharTransitService');

describe('gocharTransitService (Jupiter, Saturn, Rahu, Ketu transits & ingresses)', () => {
  it('computes current positions relative to natal Lagna and Moon and detects upcoming sign ingresses', () => {
    // 1979-09-05 19:35:00 Surat: Pisces Asc (12), Aquarius Moon (11)
    // On 2026-12-12, Jupiter is in Leo (5), Saturn in Pisces (12), Rahu in Capricorn (10), Ketu in Cancer (4)
    const out = computeGocharTransits({
      date: '1979-09-05',
      time: '19:35:00',
      lat: 21.1702,
      lng: 72.8311,
      timezone: 5.5,
      asOfDate: '2026-12-12',
      horizonMonths: 18,
    });

    expect(out.natalReference.ascendantSign).toBe(12);
    expect(out.natalReference.moonSign).toBe(11);
    expect(out.natalReference.houseSystem).toBe('whole_sign_lahiri');

    const ju = out.transits.Jupiter;
    expect(ju.currentSign).toBe(5); // Leo
    expect(ju.houseFromLagna).toBe(6); // Leo from Pisces
    expect(ju.houseFromMoon).toBe(7); // Leo from Aquarius
    expect(ju.classicalGocharTone).toBe('favorable'); // 7th from Moon is favorable for Jupiter
    expect(ju.upcomingIngresses.length).toBeGreaterThanOrEqual(1); // Enters Virgo / retrogrades back to Cancer/Leo within 18m

    const sa = out.transits.Saturn;
    expect(sa.currentSign).toBe(12); // Pisces
    expect(sa.houseFromMoon).toBe(2); // Sade Sati 2nd phase (not in [3,6,11])
    expect(sa.classicalGocharTone).toBe('mixed_or_challenging');

    expect(out.transits.Rahu.currentSign).toBe(10); // Capricorn (12th from Moon)
    expect(out.transits.Ketu.currentSign).toBe(4); // Cancer (6th from Moon)
    expect(out.transits.Ketu.classicalGocharTone).toBe('favorable');
  });
});
