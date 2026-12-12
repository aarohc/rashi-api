/**
 * Shared birth chart → rashiData (sign, house, retrograde) for rashi-api routes.
 * Keeps Lahiri sidereal + whole-sign houses aligned with /api/rashi.
 */

const vedicAstrology = require('vedic-astrology');
const swisseph = require('swisseph-v2');
const { nakshatraFromLongitude } = require('./nakshatraUtils');

const RASHI_TO_NUMBER = {
  Ar: 1,
  Ta: 2,
  Ge: 3,
  Cn: 4,
  Le: 5,
  Vi: 6,
  Li: 7,
  Sc: 8,
  Sg: 9,
  Cp: 10,
  Aq: 11,
  Pi: 12,
};

function norm360(lon) {
  const v = Number(lon);
  if (!Number.isFinite(v)) return 0;
  return ((v % 360) + 360) % 360;
}

function signFromLongitude(lon) {
  return Math.floor(norm360(lon) / 30) + 1;
}

function wholeSignHouseNumber(planetSign, ascSign) {
  const p = Number(planetSign);
  const a = Number(ascSign);
  if (!(p >= 1 && p <= 12 && a >= 1 && a <= 12)) return 0;
  return ((p - a + 12) % 12) + 1;
}

function calculateEqualHouseNumber(planetLongitude, lagnaLongitude) {
  let diff = planetLongitude - lagnaLongitude;
  if (diff < 0) diff += 360;
  const houseNumber = Math.floor(diff / 30) + 1;
  return houseNumber > 12 ? houseNumber - 12 : houseNumber;
}

/**
 * Whole-sign house number (1-12) matching Lahiri sidereal signs.
 */
function calculateHouseNumber(planetLongitude, lagnaLongitude) {
  return wholeSignHouseNumber(
    signFromLongitude(planetLongitude),
    signFromLongitude(lagnaLongitude)
  );
}

function degreeFields(lon) {
  const full = norm360(lon);
  const fullRounded = Math.round(full * 10000) / 10000;
  const fullDegree = fullRounded >= 360 ? 0 : fullRounded;
  const normRounded = Math.round((fullDegree % 30) * 10000) / 10000;
  const normDegree = normRounded >= 30 ? 0 : normRounded;
  return { fullDegree, normDegree };
}

const COMBUSTION_ORBS = {
  Moon: 12,
  Mars: 17,
  Mercury: { direct: 14, retro: 12 },
  Jupiter: 11,
  Venus: { direct: 10, retro: 8 },
  Saturn: 15,
};

function computeCombustion(planetName, planetLon, sunLon, isRetro) {
  const rule = COMBUSTION_ORBS[planetName];
  if (!rule || !Number.isFinite(Number(planetLon)) || !Number.isFinite(Number(sunLon))) {
    return { isCombust: false, sunSeparationDeg: null };
  }
  const rawDiff = Math.abs(norm360(planetLon) - norm360(sunLon));
  const sep = rawDiff > 180 ? 360 - rawDiff : rawDiff;
  const sunSeparationDeg = Math.round(sep * 100) / 100;
  const orb = typeof rule === 'number' ? rule : (isRetro ? rule.retro : rule.direct);
  return { isCombust: sep <= orb, sunSeparationDeg };
}

function calculateOuterPlanet(planetNum, normalizedDate, time, timezone) {
  try {
    const [year, month, day] = normalizedDate.split('-').map(Number);
    const [hours, minutes, seconds] = time.split(':').map(Number);

    let utcHours = hours - timezone;
    let utcDay = day;
    if (utcHours < 0) {
      utcHours += 24;
      utcDay--;
    } else if (utcHours >= 24) {
      utcHours -= 24;
      utcDay++;
    }

    const jd = swisseph.swe_julday(
      year,
      month,
      utcDay,
      utcHours + minutes / 60 + seconds / 3600,
      1
    );
    swisseph.swe_set_sid_mode(1);
    const ayanamsha = swisseph.swe_get_ayanamsa_ut(jd);
    const result = swisseph.swe_calc_ut(jd, planetNum, swisseph.SEFLG_SPEED);
    const tropicalLong = result.longitude;
    const siderealLong = tropicalLong - ayanamsha;
    const normalizedLong = siderealLong < 0 ? siderealLong + 360 : siderealLong;
    const sign = Math.floor(normalizedLong / 30) + 1;
    const isRetro = result.longitudeSpeed < 0;

    return {
      current_sign: sign,
      isRetro: String(isRetro),
      longitude: normalizedLong,
    };
  } catch (error) {
    console.error(`Error calculating outer planet ${planetNum}:`, error);
    return {
      current_sign: 0,
      isRetro: 'false',
      longitude: 0,
    };
  }
}

/**
 * @param {string} normalizedDate yyyy-mm-dd
 * @param {string} time HH:MM:SS
 */
function computeFullRashiData(normalizedDate, time, lat, lng, timezone) {
  const birthChart = vedicAstrology.positioner.getBirthChart(
    normalizedDate,
    time,
    lat,
    lng,
    timezone
  );

  const lagnaLongitude = birthChart.meta.La.longitude;
  const ascSign = RASHI_TO_NUMBER[birthChart.meta.La.rashi] || signFromLongitude(lagnaLongitude);
  const sunLongitude = birthChart.meta.Su.longitude;

  const uranusData = calculateOuterPlanet(7, normalizedDate, time, timezone);
  const neptuneData = calculateOuterPlanet(8, normalizedDate, time, timezone);
  const plutoData = calculateOuterPlanet(9, normalizedDate, time, timezone);

  const buildGrahaEntry = (name, sign, lon, isRetroBool) => {
    const nak = nakshatraFromLongitude(lon);
    const degs = degreeFields(lon);
    const comb = computeCombustion(name, lon, sunLongitude, isRetroBool);
    const resolvedSign = sign || signFromLongitude(lon);
    return {
      current_sign: resolvedSign,
      house_number: wholeSignHouseNumber(resolvedSign, ascSign),
      equalHouseNumber: calculateEqualHouseNumber(lon, lagnaLongitude),
      fullDegree: degs.fullDegree,
      normDegree: degs.normDegree,
      isRetro: String(Boolean(isRetroBool)),
      nakshatra: nak.index,
      nakshatraName: nak.name,
      nakshatraLord: nak.lord,
      nakshatraPada: nak.pada,
      isCombust: comb.isCombust,
      sunSeparationDeg: comb.sunSeparationDeg,
    };
  };

  const ascNak = nakshatraFromLongitude(lagnaLongitude);
  const ascDegs = degreeFields(lagnaLongitude);

  const rashiData = {
    Ascendant: {
      current_sign: ascSign,
      house_number: 1,
      fullDegree: ascDegs.fullDegree,
      normDegree: ascDegs.normDegree,
      isRetro: String(birthChart.meta.La.isRetrograde || false),
      nakshatra: ascNak.index,
      nakshatraName: ascNak.name,
      nakshatraLord: ascNak.lord,
      nakshatraPada: ascNak.pada,
    },
    Sun: buildGrahaEntry(
      'Sun',
      RASHI_TO_NUMBER[birthChart.meta.Su.rashi] || 0,
      birthChart.meta.Su.longitude,
      Boolean(birthChart.meta.Su.isRetrograde)
    ),
    Moon: buildGrahaEntry(
      'Moon',
      RASHI_TO_NUMBER[birthChart.meta.Mo.rashi] || 0,
      birthChart.meta.Mo.longitude,
      Boolean(birthChart.meta.Mo.isRetrograde)
    ),
    Mars: buildGrahaEntry(
      'Mars',
      RASHI_TO_NUMBER[birthChart.meta.Ma.rashi] || 0,
      birthChart.meta.Ma.longitude,
      Boolean(birthChart.meta.Ma.isRetrograde)
    ),
    Mercury: buildGrahaEntry(
      'Mercury',
      RASHI_TO_NUMBER[birthChart.meta.Me.rashi] || 0,
      birthChart.meta.Me.longitude,
      Boolean(birthChart.meta.Me.isRetrograde)
    ),
    Jupiter: buildGrahaEntry(
      'Jupiter',
      RASHI_TO_NUMBER[birthChart.meta.Ju.rashi] || 0,
      birthChart.meta.Ju.longitude,
      Boolean(birthChart.meta.Ju.isRetrograde)
    ),
    Venus: buildGrahaEntry(
      'Venus',
      RASHI_TO_NUMBER[birthChart.meta.Ve.rashi] || 0,
      birthChart.meta.Ve.longitude,
      Boolean(birthChart.meta.Ve.isRetrograde)
    ),
    Saturn: buildGrahaEntry(
      'Saturn',
      RASHI_TO_NUMBER[birthChart.meta.Sa.rashi] || 0,
      birthChart.meta.Sa.longitude,
      Boolean(birthChart.meta.Sa.isRetrograde)
    ),
    Rahu: buildGrahaEntry(
      'Rahu',
      RASHI_TO_NUMBER[birthChart.meta.Ra.rashi] || 0,
      birthChart.meta.Ra.longitude,
      Boolean(birthChart.meta.Ra.isRetrograde)
    ),
    Ketu: buildGrahaEntry(
      'Ketu',
      RASHI_TO_NUMBER[birthChart.meta.Ke.rashi] || 0,
      birthChart.meta.Ke.longitude,
      Boolean(birthChart.meta.Ke.isRetrograde)
    ),
    Uranus: buildGrahaEntry(
      'Uranus',
      uranusData.current_sign,
      uranusData.longitude,
      uranusData.isRetro === 'true'
    ),
    Neptune: buildGrahaEntry(
      'Neptune',
      neptuneData.current_sign,
      neptuneData.longitude,
      neptuneData.isRetro === 'true'
    ),
    Pluto: buildGrahaEntry(
      'Pluto',
      plutoData.current_sign,
      plutoData.longitude,
      plutoData.isRetro === 'true'
    ),
  };

  return { birthChart, rashiData, lagnaLongitude };
}

module.exports = {
  computeFullRashiData,
  calculateHouseNumber,
  calculateEqualHouseNumber,
  wholeSignHouseNumber,
  computeCombustion,
  degreeFields,
  signFromLongitude,
  norm360,
  RASHI_TO_NUMBER,
};
