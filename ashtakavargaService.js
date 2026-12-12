/**
 * Classical Parashari Bhinnashtakavarga (BAV) and Sarvashtakavarga (SAV).
 * Computes house- and sign-level bindu strength (total SAV = 337 across 7 classical grahas).
 */

const { wholeSignHouseNumber } = require('./chartComputer');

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

const SEVEN_GRAHAS = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'];
const EIGHT_CONTRIBUTORS = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Ascendant'];

// BPHS benefic house offsets (1-12 counted from contributor sign)
const BPHS_BENEFIC_OFFSETS = {
  Sun: {
    Sun: [1, 2, 4, 7, 8, 9, 10, 11],
    Moon: [3, 6, 10, 11],
    Mars: [1, 2, 4, 7, 8, 9, 10, 11],
    Mercury: [3, 5, 6, 9, 10, 11, 12],
    Jupiter: [5, 6, 9, 11],
    Venus: [6, 7, 12],
    Saturn: [1, 2, 4, 7, 8, 9, 10, 11],
    Ascendant: [3, 4, 6, 10, 11, 12],
  },
  Moon: {
    Sun: [3, 6, 7, 8, 10, 11],
    Moon: [1, 3, 6, 7, 10, 11],
    Mars: [2, 3, 5, 6, 9, 10, 11],
    Mercury: [1, 3, 4, 5, 7, 8, 10, 11],
    Jupiter: [1, 4, 7, 8, 10, 11, 12],
    Venus: [3, 4, 5, 7, 9, 10, 11],
    Saturn: [3, 5, 6, 11],
    Ascendant: [3, 6, 10, 11],
  },
  Mars: {
    Sun: [3, 5, 6, 10, 11],
    Moon: [3, 6, 11],
    Mars: [1, 2, 4, 7, 8, 10, 11],
    Mercury: [3, 5, 6, 11],
    Jupiter: [6, 10, 11, 12],
    Venus: [6, 8, 11, 12],
    Saturn: [1, 4, 7, 8, 9, 10, 11],
    Ascendant: [1, 3, 6, 10, 11],
  },
  Mercury: {
    Sun: [5, 6, 9, 11, 12],
    Moon: [2, 4, 6, 8, 10, 11],
    Mars: [1, 2, 4, 7, 8, 9, 10, 11],
    Mercury: [1, 3, 5, 6, 9, 10, 11, 12],
    Jupiter: [6, 8, 11, 12],
    Venus: [1, 2, 3, 4, 5, 8, 9, 11],
    Saturn: [1, 2, 4, 7, 8, 9, 10, 11],
    Ascendant: [1, 2, 4, 6, 8, 10, 11],
  },
  Jupiter: {
    Sun: [1, 2, 3, 4, 7, 8, 9, 10, 11],
    Moon: [2, 5, 7, 9, 11],
    Mars: [1, 2, 4, 7, 8, 10, 11],
    Mercury: [1, 2, 4, 5, 6, 9, 10, 11],
    Jupiter: [1, 2, 3, 4, 7, 8, 10, 11],
    Venus: [2, 5, 6, 9, 10, 11],
    Saturn: [3, 5, 6, 12],
    Ascendant: [1, 2, 4, 5, 6, 7, 9, 10, 11],
  },
  Venus: {
    Sun: [8, 11, 12],
    Moon: [1, 2, 3, 4, 5, 8, 9, 11, 12],
    Mars: [3, 5, 6, 9, 11, 12],
    Mercury: [3, 5, 6, 9, 11],
    Jupiter: [5, 8, 9, 10, 11],
    Venus: [1, 2, 3, 4, 5, 8, 9, 10, 11],
    Saturn: [3, 4, 5, 8, 9, 10, 11],
    Ascendant: [1, 2, 3, 4, 5, 8, 9, 11],
  },
  Saturn: {
    Sun: [1, 2, 4, 7, 8, 10, 11],
    Moon: [3, 6, 11],
    Mars: [3, 5, 6, 10, 11, 12],
    Mercury: [6, 8, 9, 10, 11, 12],
    Jupiter: [5, 6, 11, 12],
    Venus: [6, 11, 12],
    Saturn: [3, 5, 6, 11],
    Ascendant: [1, 3, 4, 6, 10, 11],
  },
};

function savStrengthTier(bindus) {
  if (bindus >= 30) return 'strong';
  if (bindus >= 25) return 'moderate';
  return 'weak';
}

function rashiOfHouse(ascSign, houseNum) {
  return ((ascSign + houseNum - 2) % 12) + 1;
}

/**
 * Compute BAV and SAV from a D1 `rashiData` object (`current_sign` 1-12 for Ascendant & Sun..Saturn).
 */
function computeAshtakavarga(rashiData) {
  if (!rashiData || typeof rashiData !== 'object') {
    return { available: false };
  }

  const contribSigns = {};
  for (const c of EIGHT_CONTRIBUTORS) {
    const sign = Number(rashiData[c]?.current_sign);
    if (!(sign >= 1 && sign <= 12)) {
      return { available: false, reason: `Missing sign for ${c}` };
    }
    contribSigns[c] = sign;
  }

  const ascSign = contribSigns.Ascendant;
  const bavBySign = {};
  const bavTotals = {};
  const savBySign = {};
  for (let s = 1; s <= 12; s++) savBySign[s] = 0;

  for (const planet of SEVEN_GRAHAS) {
    const signCounts = {};
    for (let s = 1; s <= 12; s++) signCounts[s] = 0;
    const table = BPHS_BENEFIC_OFFSETS[planet];
    let total = 0;

    for (const contributor of EIGHT_CONTRIBUTORS) {
      const cSign = contribSigns[contributor];
      const offsets = table[contributor];
      for (const offset of offsets) {
        const targetSign = ((cSign + offset - 2) % 12) + 1;
        signCounts[targetSign] += 1;
        savBySign[targetSign] += 1;
        total += 1;
      }
    }

    bavBySign[planet] = signCounts;
    bavTotals[planet] = total;
  }

  const savByHouse = {};
  for (let h = 1; h <= 12; h++) {
    const sign = rashiOfHouse(ascSign, h);
    const bindus = savBySign[sign];
    savByHouse[h] = {
      house: h,
      signNumber: sign,
      signName: SIGN_NAMES[sign],
      bindus,
      tier: savStrengthTier(bindus),
    };
  }

  const totalBindus = Object.values(savBySign).reduce((acc, v) => acc + v, 0);

  return {
    available: true,
    totalBindus,
    ascendantSign: ascSign,
    bavTotals,
    bavBySign,
    savBySign,
    savByHouse,
  };
}

module.exports = {
  SEVEN_GRAHAS,
  EIGHT_CONTRIBUTORS,
  BPHS_BENEFIC_OFFSETS,
  computeAshtakavarga,
  savStrengthTier,
};
