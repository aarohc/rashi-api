const {
  navamsaSign,
  dasamsaSign,
  computeDivisionalCharts,
} = require('../divisionalChartService');
const { computeFullRashiData } = require('../chartComputer');

describe('divisionalChartService (D9 Navamsa and D10 Dasamsa)', () => {
  it('computes D9 Navamsa accurately across movable, fixed, and dual signs', () => {
    // Aries 0° -> Aries (1), Aries 4° -> Taurus (2)
    expect(navamsaSign(0.5)).toBe(1);
    expect(navamsaSign(4.0)).toBe(2);
    // Taurus 30.5° -> Capricorn (10)
    expect(navamsaSign(30.5)).toBe(10);
    // Gemini 60.5° -> Libra (7)
    expect(navamsaSign(60.5)).toBe(7);
    // Cancer 90.5° -> Cancer (4)
    expect(navamsaSign(90.5)).toBe(4);
    // Leo 121.51° (Jupiter in Surat 1979-09-05 chart) -> Aries (1)
    expect(navamsaSign(121.5103)).toBe(1);
    // Pisces 334.025° (Ascendant) -> Leo (5)
    expect(navamsaSign(334.0253)).toBe(5);
  });

  it('computes D10 Dasamsa odd-from-same and even-from-9th correctly', () => {
    // Aries (1, odd) 0-3° -> Aries (1), 3-6° -> Taurus (2)
    expect(dasamsaSign(1.0)).toBe(1);
    expect(dasamsaSign(4.0)).toBe(2);
    // Taurus (2, even) 0-3° in sign (31°) -> 9th from Taurus = Capricorn (10)
    expect(dasamsaSign(31.0)).toBe(10);
    // Pisces (12, even) 4° in sign (334°) -> part 1 -> 9th from Pisces = Scorpio (8) + 1 = Sagittarius (9)
    expect(dasamsaSign(334.0253)).toBe(9);
  });

  it('computes Vargottama and omits houses when includeHouses is false', () => {
    const { rashiData } = computeFullRashiData('1979-09-05', '19:35:00', 21.1702, 72.8311, 5.5);

    const withHouses = computeDivisionalCharts(rashiData, { includeHouses: true });
    expect(withHouses.available).toBe(true);
    expect(withHouses.D9.ascendant.signNumber).toBe(5); // Leo D9 Lagna
    expect(withHouses.D10.ascendant.signNumber).toBe(9); // Sagittarius D10 Lagna

    const juD9 = withHouses.D9.planets.find((p) => p.planet === 'Jupiter');
    expect(juD9.signNumber).toBe(1); // Aries
    expect(juD9.house).toBe(9); // Aries from Leo Lagna = 9th
    expect(typeof juD9.vargottama).toBe('boolean');

    // Test Vargottama explicit: Cancer planet at 91° has D1=4 and D9=4
    const vargRashi = {
      ...rashiData,
      Sun: { ...rashiData.Sun, current_sign: 4, fullDegree: 91.0 },
    };
    const vargCharts = computeDivisionalCharts(vargRashi, { includeHouses: false });
    expect(vargCharts.D9.ascendant).toBeNull();
    expect(vargCharts.D9.housesIncluded).toBe(false);
    expect(vargCharts.D9.birthTimeNote).toMatch(/birth time/i);
    const sunD9 = vargCharts.D9.planets.find((p) => p.planet === 'Sun');
    expect(sunD9.vargottama).toBe(true);
    expect(sunD9.house).toBeNull();
  });
});
