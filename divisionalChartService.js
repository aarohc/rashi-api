/**
 * Classical Parashari Divisional Charts (Vargas): D9 (Navamsa) and D10 (Dasamsa).
 * Computed deterministically from Lahiri sidereal longitudes (`fullDegree` in 0-360°).
 */

const { norm360, signFromLongitude, wholeSignHouseNumber } = require('./chartComputer');

const SIGN_NAMES = {
  1: 'Aries',
  2: 'Taurus',
  3: 'Gemini',
  4: 'Cancer',
  5: 'Leo',
  6: 'Virgo',
  7: 'Libra',
  8: 'Scorpio',
  9: 'Sagittarius',
  10: 'Capricorn',
  11: 'Aquarius',
  12: 'Pisces',
};

const CORE_BODIES = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'];

/**
 * D9 (Navamsa) sign (1-12): divides each 30° sign into 9 padas of 3°20'.
 */
function navamsaSign(fullDegree) {
  const deg = norm360(fullDegree);
  const idx = Math.floor((deg * 9) / 30);
  return (idx % 12) + 1;
}

/**
 * D10 (Dasamsa) sign (1-12): divides each 30° sign into 10 parts of 3°.
 * Odd signs start counting from the sign itself; even signs start from the 9th sign from it.
 */
function dasamsaSign(fullDegree) {
  const deg = norm360(fullDegree);
  const d1Sign = signFromLongitude(deg);
  const degInSign = deg % 30;
  const part = Math.min(9, Math.floor(degInSign / 3));
  const startSign = d1Sign % 2 === 1 ? d1Sign : ((d1Sign + 7) % 12) + 1;
  return ((startSign - 1 + part) % 12) + 1;
}

/**
 * Compute D9 and D10 charts from a `rashiData` object containing `fullDegree` values.
 * @param {object} rashiData
 * @param {{ includeHouses?: boolean }} [options]
 */
function computeDivisionalCharts(rashiData, options = {}) {
  const includeHouses = options.includeHouses !== false;
  if (!rashiData || typeof rashiData !== 'object') {
    return { available: false, D9: null, D10: null };
  }

  const ascFull = rashiData.Ascendant?.fullDegree;
  const hasAscDeg = typeof ascFull === 'number' && Number.isFinite(ascFull);
  const canComputeHouses = includeHouses && hasAscDeg;

  const d9AscSign = canComputeHouses ? navamsaSign(ascFull) : null;
  const d10AscSign = canComputeHouses ? dasamsaSign(ascFull) : null;

  const buildVarga = (name, title, purpose, signFn, vargaAscSign, trackVargottama) => {
    const planets = [];
    for (const planet of CORE_BODIES) {
      const entry = rashiData[planet];
      if (!entry || typeof entry.fullDegree !== 'number' || !Number.isFinite(entry.fullDegree)) {
        continue;
      }
      const d1Sign = Number(entry.current_sign) || signFromLongitude(entry.fullDegree);
      const signNumber = signFn(entry.fullDegree);
      const house = vargaAscSign ? wholeSignHouseNumber(signNumber, vargaAscSign) : null;
      planets.push({
        planet,
        signNumber,
        signName: SIGN_NAMES[signNumber] || null,
        house,
        d1SignNumber: d1Sign,
        ...(trackVargottama ? { vargottama: signNumber === d1Sign } : {}),
      });
    }

    return {
      chart: name,
      title,
      purpose,
      ascendant: vargaAscSign
        ? {
            signNumber: vargaAscSign,
            signName: SIGN_NAMES[vargaAscSign] || null,
          }
        : null,
      housesIncluded: Boolean(vargaAscSign),
      ...(!vargaAscSign
        ? {
            birthTimeNote:
              'Divisional Ascendant and houses omitted because exact birth time/Lagna degree is unavailable or approximate; divisional planetary signs remain valid.',
          }
        : {}),
      planets,
    };
  };

  return {
    available: true,
    D9: buildVarga(
      'D9',
      'Navamsa',
      'Marriage, partnership dynamics, dharma, and deeper planetary strength (Vargottama).',
      navamsaSign,
      d9AscSign,
      true
    ),
    D10: buildVarga(
      'D10',
      'Dasamsa',
      'Career trajectory, profession, authority, and public achievement.',
      dasamsaSign,
      d10AscSign,
      false
    ),
  };
}

module.exports = {
  navamsaSign,
  dasamsaSign,
  computeDivisionalCharts,
};
