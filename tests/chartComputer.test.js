const {
  computeFullRashiData,
  calculateHouseNumber,
  wholeSignHouseNumber,
} = require('../chartComputer');

describe('chartComputer whole-sign houses, degrees, and combustion', () => {
  // 1979-09-05 19:35:00 Surat: Pisces Ascendant (~4.03°), Jupiter at ~1.51° Leo
  const { rashiData } = computeFullRashiData('1979-09-05', '19:35:00', 21.1702, 72.8311, 5.5);

  it('assigns strict whole-sign house_number for all bodies including Jupiter in Leo -> 6th from Pisces', () => {
    expect(rashiData.Ascendant.current_sign).toBe(12);
    expect(rashiData.Ascendant.house_number).toBe(1);
    expect(rashiData.Ascendant.normDegree).toBeCloseTo(4.03, 1);

    expect(rashiData.Jupiter.current_sign).toBe(5); // Leo
    expect(rashiData.Jupiter.house_number).toBe(6); // Whole-sign 6th from Pisces, NOT equal-house 5th

    const bodies = [
      'Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn',
      'Rahu', 'Ketu', 'Uranus', 'Neptune', 'Pluto',
    ];
    for (const body of bodies) {
      const entry = rashiData[body];
      const expectedHouse = wholeSignHouseNumber(entry.current_sign, rashiData.Ascendant.current_sign);
      expect(entry.house_number).toBe(expectedHouse);
    }
  });

  it('exposes finite fullDegree, normDegree, and nakshatra metadata', () => {
    expect(typeof rashiData.Ascendant.fullDegree).toBe('number');
    expect(typeof rashiData.Ascendant.normDegree).toBe('number');
    expect(rashiData.Ascendant.nakshatraPada).toBeGreaterThanOrEqual(1);
    expect(rashiData.Ascendant.nakshatraPada).toBeLessThanOrEqual(4);
    expect(rashiData.Ascendant.nakshatraName).toBe('Uttara Bhadrapada');

    const bodies = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'];
    for (const body of bodies) {
      const entry = rashiData[body];
      expect(entry.fullDegree).toBeGreaterThanOrEqual(0);
      expect(entry.fullDegree).toBeLessThan(360);
      expect(entry.normDegree).toBeGreaterThanOrEqual(0);
      expect(entry.normDegree).toBeLessThan(30);
      expect(entry.nakshatraPada).toBeGreaterThanOrEqual(1);
      expect(entry.nakshatraPada).toBeLessThanOrEqual(4);
      expect(typeof entry.nakshatraName).toBe('string');
      expect(entry.nakshatraName.length).toBeGreaterThan(0);
      expect(typeof entry.nakshatraLord).toBe('string');
    }
  });

  it('detects classical combustion orbs accurately', () => {
    // Sun ~138.85°, Me ~131.62° (7.23°), Ve ~141.87° (3.02°), Sa ~143.06° (4.21°), Ju ~121.51° (17.34°)
    expect(rashiData.Mercury.isCombust).toBe(true);
    expect(rashiData.Venus.isCombust).toBe(true);
    expect(rashiData.Saturn.isCombust).toBe(true);
    expect(rashiData.Jupiter.isCombust).toBe(false);
    expect(rashiData.Sun.isCombust).toBe(false);
    expect(rashiData.Sun.sunSeparationDeg).toBeNull();
  });

  it('calculateHouseNumber uses whole-sign math even near sign boundaries', () => {
    // Lagna 28° Pisces (358°), planet at 1° Leo (121°) -> whole-sign 6th
    expect(calculateHouseNumber(121, 358)).toBe(6);
  });
});
