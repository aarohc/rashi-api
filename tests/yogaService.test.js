const {
  detectMahapurushaYogas,
  detectLunarYogas,
  detectSolarYogas,
  detectRajaYogas,
  detectDhanaYogas,
  evaluateAllYogas,
} = require('../yogaService');
const { calculatePlanetAspects } = require('../aspectsService');
const { loadYogaReference } = require('../yogaUtils');

const ref = loadYogaReference();

function baseRashi(overrides = {}) {
  const d = {
    Ascendant: { current_sign: 1, isRetro: 'false' },
    Sun: { current_sign: 5, house_number: 5, isRetro: 'false' },
    Moon: { current_sign: 2, house_number: 2, isRetro: 'false' },
    Mars: { current_sign: 3, house_number: 3, isRetro: 'false' },
    Mercury: { current_sign: 4, house_number: 4, isRetro: 'false' },
    Jupiter: { current_sign: 6, house_number: 6, isRetro: 'false' },
    Venus: { current_sign: 7, house_number: 7, isRetro: 'false' },
    Saturn: { current_sign: 8, house_number: 8, isRetro: 'false' },
    Rahu: { current_sign: 9, house_number: 9, isRetro: 'false' },
    Ketu: { current_sign: 3, house_number: 3, isRetro: 'false' },
    Uranus: { current_sign: 10, house_number: 10, isRetro: 'false' },
    Neptune: { current_sign: 11, house_number: 11, isRetro: 'false' },
    Pluto: { current_sign: 12, house_number: 12, isRetro: 'false' },
  };
  return { ...d, ...overrides };
}

describe('detectMahapurushaYogas', () => {
  it('detects Hamsa when Jupiter exalted in Kendra', () => {
    const rashi = baseRashi({
      Ascendant: { current_sign: 1, isRetro: 'false' },
      Jupiter: { current_sign: 4, house_number: 1, isRetro: 'false' },
    });
    const yogas = detectMahapurushaYogas(rashi, ref);
    const hamsa = yogas.find((y) => y.name === 'Hamsa');
    expect(hamsa).toBeDefined();
    expect(hamsa.isExalted).toBe(true);
  });

  it('returns empty when no Mahapurusha', () => {
    const rashi = baseRashi({
      Jupiter: { current_sign: 4, house_number: 3, isRetro: 'false' },
    });
    const yogas = detectMahapurushaYogas(rashi, ref);
    expect(yogas.filter((y) => y.name === 'Hamsa')).toHaveLength(0);
  });
});

describe('detectLunarYogas', () => {
  it('detects Kemadruma when flanks empty', () => {
    const rashi = baseRashi({
      Moon: { current_sign: 6, house_number: 6, isRetro: 'false' },
      Sun: { current_sign: 1, house_number: 1, isRetro: 'false' },
      Mars: { current_sign: 8, house_number: 8, isRetro: 'false' },
      Mercury: { current_sign: 9, house_number: 9, isRetro: 'false' },
      Jupiter: { current_sign: 10, house_number: 10, isRetro: 'false' },
      Venus: { current_sign: 11, house_number: 11, isRetro: 'false' },
      Saturn: { current_sign: 12, house_number: 12, isRetro: 'false' },
    });
    const yogas = detectLunarYogas(rashi);
    expect(yogas.some((y) => y.name === 'Kemadruma')).toBe(true);
  });

  it('detects Chandra-Mangal when Moon and Mars conjoin', () => {
    const rashi = baseRashi({
      Moon: { current_sign: 5, house_number: 5, isRetro: 'false' },
      Mars: { current_sign: 5, house_number: 5, isRetro: 'false' },
    });
    const yogas = detectLunarYogas(rashi);
    expect(yogas.some((y) => y.name === 'Chandra-Mangal')).toBe(true);
  });
});

describe('detectSolarYogas', () => {
  it('detects Budhaditya when Sun and Mercury share a sign', () => {
    const rashi = baseRashi({
      Sun: { current_sign: 5, house_number: 5, isRetro: 'false' },
      Mercury: { current_sign: 5, house_number: 5, isRetro: 'false' },
    });
    const yogas = detectSolarYogas(rashi);
    expect(yogas.some((y) => y.name === 'Budhaditya')).toBe(true);
  });
});

describe('evaluateAllYogas', () => {
  it('returns yogas array and summary', () => {
    const rashi = baseRashi();
    const { yogas, summary } = evaluateAllYogas(rashi);
    expect(Array.isArray(yogas)).toBe(true);
    expect(typeof summary.totalYogas).toBe('number');
    expect(summary.byCategory).toBeDefined();
  });
});

describe('dedupe Raja / Dhana (same lords, multiple house pairs)', () => {
  it('merges multiple Raja Yogas for same kendra+trikona lords (e.g. Mercury rules 1 and 4)', () => {
    const rashi = baseRashi({
      Ascendant: { current_sign: 3, isRetro: 'false' },
      Mercury: { current_sign: 7, house_number: 5, isRetro: 'false' },
      Venus: { current_sign: 7, house_number: 5, isRetro: 'false' },
    });
    const aspectData = calculatePlanetAspects(rashi);
    const rajas = detectRajaYogas(rashi, ref, aspectData);
    const meVe = rajas.filter(
      (y) => y.name === 'Raja Yoga' && y.kendraLord === 'Mercury' && y.trikonaLord === 'Venus'
    );
    expect(meVe).toHaveLength(1);
    expect(meVe[0].formingDetails).toMatch(/2 qualifying links|H1–H5|H4–H5/);
  });

  it('merges duplicate Dhana Yoga for same two lords across wealth pairs', () => {
    const rashi = baseRashi({
      Ascendant: { current_sign: 6, isRetro: 'false' },
      Venus: { current_sign: 8, house_number: 3, isRetro: 'false' },
      Saturn: { current_sign: 8, house_number: 3, isRetro: 'false' },
    });
    const aspectData = calculatePlanetAspects(rashi);
    const dhanas = detectDhanaYogas(rashi, ref, aspectData);
    const keys = dhanas
      .filter((y) => y.name === 'Dhana Yoga')
      .map(
        (y) =>
          `${y.connectionType}:${[y.lord1, y.lord2].sort().join(',')}`
      );
    const unique = new Set(keys);
    expect(keys.length).toBe(unique.size);
  });
});

describe('Yoga cancellations (Bhanga), combustion weakening, and degree Kala Sarpa', () => {
  it('marks Kemadruma as cancelled when Gajakesari or Kendra/Jupiter cancellation applies, and excludes it from byNature.challenging', () => {
    // 1979-09-05 Pisces Lagna: Moon in 11 (Aquarius), Jupiter in 5 (Leo) -> 7th from Moon = Gajakesari!
    const rashi = baseRashi({
      Ascendant: { current_sign: 12, isRetro: 'false' },
      Sun: { current_sign: 5, house_number: 6, fullDegree: 138.85, isRetro: 'false' },
      Moon: { current_sign: 11, house_number: 12, fullDegree: 306.46, isRetro: 'false' },
      Mars: { current_sign: 3, house_number: 4, fullDegree: 84.57, isRetro: 'false' },
      Mercury: { current_sign: 5, house_number: 6, fullDegree: 131.62, isRetro: 'false' },
      Jupiter: { current_sign: 5, house_number: 6, fullDegree: 121.51, isRetro: 'false' },
      Venus: { current_sign: 5, house_number: 6, fullDegree: 141.87, isRetro: 'false' },
      Saturn: { current_sign: 5, house_number: 6, fullDegree: 143.06, isRetro: 'false' },
      Rahu: { current_sign: 5, house_number: 6, fullDegree: 134.54, isRetro: 'true' },
      Ketu: { current_sign: 11, house_number: 12, fullDegree: 314.54, isRetro: 'true' },
    });

    const { yogas, summary } = evaluateAllYogas(rashi);
    const gk = yogas.find((y) => y.name === 'Gajakesari');
    const kem = yogas.find((y) => y.name === 'Kemadruma');

    expect(gk).toBeDefined();
    expect(gk.status).toBe('active');
    expect(gk.strength).toBe('moderate'); // Jupiter in house 6 (dusthana)
    expect(kem).toBeDefined();
    expect(kem.status).toBe('cancelled');
    expect(kem.isEffective).toBe(false);
    expect(kem.nature).toBe('cancelled');
    expect(kem.cancelledBy.some((c) => /Gajakesari|Jupiter/i.test(c))).toBe(true);
    expect(summary.cancelledCount).toBeGreaterThanOrEqual(1);
    expect(summary.byNature.challenging || 0).toBe(0);
  });

  it('keeps Kemadruma active when no cancellation condition holds', () => {
    // Moon in H2 (sign 2); non-Sun/nodal planets in H3, H6, H8, H9, H12 -> none in 2/12 from Moon, none in Kendra from Moon/Lagna, Ju doesn't aspect sign 2
    const rashi = baseRashi({
      Ascendant: { current_sign: 1, isRetro: 'false' },
      Sun: { current_sign: 11, house_number: 11, isRetro: 'false' },
      Moon: { current_sign: 2, house_number: 2, isRetro: 'false' },
      Mars: { current_sign: 6, house_number: 6, isRetro: 'false' },
      Mercury: { current_sign: 6, house_number: 6, isRetro: 'false' },
      Jupiter: { current_sign: 12, house_number: 12, isRetro: 'false' },
      Venus: { current_sign: 9, house_number: 9, isRetro: 'false' },
      Saturn: { current_sign: 6, house_number: 6, isRetro: 'false' },
      Rahu: { current_sign: 1, house_number: 1, isRetro: 'true' },
      Ketu: { current_sign: 7, house_number: 7, isRetro: 'true' },
    });
    const { yogas } = evaluateAllYogas(rashi);
    const kem = yogas.find((y) => y.name === 'Kemadruma');
    expect(kem).toBeDefined();
    expect(kem.status).toBe('active');
    expect(kem.isEffective).toBe(true);
    expect(kem.nature).toBe('challenging');
  });

  it('marks Budhaditya as weakened when Mercury is combust', () => {
    const rashi = baseRashi({
      Sun: { current_sign: 5, house_number: 5, fullDegree: 138.85, isRetro: 'false', isCombust: false },
      Mercury: { current_sign: 5, house_number: 5, fullDegree: 131.62, isRetro: 'false', isCombust: true },
    });
    const [budh] = detectSolarYogas(rashi).filter((y) => y.name === 'Budhaditya');
    expect(budh).toBeDefined();
    expect(budh.strength).toBe('weakened');
    expect(budh.modifiers[0]).toMatch(/combust/i);
  });

  it('uses exact degrees for Kala Sarpa instead of false-positive sign-only match', () => {
    // Rahu at 134° (Leo), Ketu at 314° (Aquarius); Moon at 316° (also Aquarius, outside Rahu->Ketu arc!)
    const rashi = baseRashi({
      Sun: { current_sign: 5, house_number: 5, fullDegree: 138, isRetro: 'false' },
      Moon: { current_sign: 11, house_number: 11, fullDegree: 316, isRetro: 'false' },
      Mars: { current_sign: 6, house_number: 6, fullDegree: 160, isRetro: 'false' },
      Mercury: { current_sign: 7, house_number: 7, fullDegree: 190, isRetro: 'false' },
      Jupiter: { current_sign: 8, house_number: 8, fullDegree: 220, isRetro: 'false' },
      Venus: { current_sign: 9, house_number: 9, fullDegree: 250, isRetro: 'false' },
      Saturn: { current_sign: 10, house_number: 10, fullDegree: 280, isRetro: 'false' },
      Rahu: { current_sign: 5, house_number: 5, fullDegree: 134, isRetro: 'true' },
      Ketu: { current_sign: 11, house_number: 11, fullDegree: 314, isRetro: 'true' },
    });
    const { yogas } = evaluateAllYogas(rashi);
    expect(yogas.some((y) => y.name === 'Kala Sarpa')).toBe(false);
  });

  it('grades Mercury-Jupiter Raja Yoga in H6 with Mercury combust as weakened, and clean Raja Yoga as strong', () => {
    // Pisces Lagna (gaurangesai shape): Mercury (rules H4/H7) & Jupiter (rules H1/H10) both in H6 Leo, Mercury combust
    const weakenedRashi = baseRashi({
      Ascendant: { current_sign: 12, isRetro: 'false' },
      Sun: { current_sign: 5, house_number: 6, fullDegree: 138.85, isRetro: 'false', isCombust: false },
      Moon: { current_sign: 11, house_number: 12, fullDegree: 306.46, isRetro: 'false' },
      Mars: { current_sign: 3, house_number: 4, fullDegree: 84.57, isRetro: 'false' },
      Mercury: { current_sign: 5, house_number: 6, fullDegree: 131.62, isRetro: 'false', isCombust: true },
      Jupiter: { current_sign: 5, house_number: 6, fullDegree: 121.51, isRetro: 'false', isCombust: false },
      Venus: { current_sign: 5, house_number: 6, fullDegree: 141.87, isRetro: 'false', isCombust: true },
      Saturn: { current_sign: 5, house_number: 6, fullDegree: 143.06, isRetro: 'false', isCombust: true },
    });
    const { yogas: weakYogas } = evaluateAllYogas(weakenedRashi);
    const meJuRaja = weakYogas.find(
      (y) => y.name === 'Raja Yoga' && y.formingPlanets.includes('Mercury') && y.formingPlanets.includes('Jupiter')
    );
    expect(meJuRaja).toBeDefined();
    expect(meJuRaja.status).toBe('active');
    expect(meJuRaja.isEffective).toBe(true);
    expect(meJuRaja.strength).toBe('weakened');
    expect(meJuRaja.modifiers.some((m) => /dusthana house 6/i.test(m))).toBe(true);
    expect(meJuRaja.modifiers.some((m) => /Mercury combust/i.test(m))).toBe(true);
    expect(meJuRaja.formingDetails).toMatch(/weakened/i);

    // Clean Raja Yoga: Gemini Lagna, Mercury & Venus in H5 Libra, neither combust nor debilitated
    const cleanRashi = baseRashi({
      Ascendant: { current_sign: 3, isRetro: 'false' },
      Sun: { current_sign: 1, house_number: 11, fullDegree: 15, isRetro: 'false' },
      Mercury: { current_sign: 7, house_number: 5, fullDegree: 195, isRetro: 'false', isCombust: false },
      Venus: { current_sign: 7, house_number: 5, fullDegree: 198, isRetro: 'false', isCombust: false },
    });
    const aspectData = calculatePlanetAspects(cleanRashi);
    const cleanRajas = detectRajaYogas(cleanRashi, ref, aspectData);
    const meVeRaja = cleanRajas.find(
      (y) => y.name === 'Raja Yoga' && y.kendraLord === 'Mercury' && y.trikonaLord === 'Venus'
    );
    expect(meVeRaja).toBeDefined();
    expect(meVeRaja.status).toBe('active');
    expect(meVeRaja.isEffective).toBe(true);
    expect(meVeRaja.strength).toBe('strong');
    expect(meVeRaja.modifiers).toBeUndefined();
  });
});
