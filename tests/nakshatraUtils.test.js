const { nakshatraFromLongitude, NAKSHATRA_SPAN } = require('../nakshatraUtils');

describe('nakshatraFromLongitude', () => {
  it('maps Ashwini at start of zodiac', () => {
    const nak = nakshatraFromLongitude(0);
    expect(nak.index).toBe(1);
    expect(nak.name).toBe('Ashwini');
    expect(nak.lord).toBe('Ketu');
    expect(nak.pada).toBe(1);
  });

  it('maps Rohini (4th) near middle of its span', () => {
    // Ashwini–Bharani–Krittika then Rohini starts at 3 * span
    const long = 3 * NAKSHATRA_SPAN + NAKSHATRA_SPAN * 0.5;
    const nak = nakshatraFromLongitude(long);
    expect(nak.index).toBe(4);
    expect(nak.name).toBe('Rohini');
    expect(nak.lord).toBe('Moon');
    expect(nak.pada).toBe(3);
  });

  it('returns index in 1–27 and pada in 1–4', () => {
    for (let deg = 0; deg < 360; deg += 7.5) {
      const nak = nakshatraFromLongitude(deg);
      expect(nak.index).toBeGreaterThanOrEqual(1);
      expect(nak.index).toBeLessThanOrEqual(27);
      expect(nak.pada).toBeGreaterThanOrEqual(1);
      expect(nak.pada).toBeLessThanOrEqual(4);
    }
  });
});
