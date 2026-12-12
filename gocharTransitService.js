/**
 * Major Gochar Transits (Jupiter, Saturn, Rahu, Ketu) against natal Lagna and natal Moon.
 * Samples Lahiri sidereal longitudes via vedic-astrology with weekly scan + daily binary-search ingresses.
 */

const vedicAstrology = require('vedic-astrology');
const { norm360, signFromLongitude, wholeSignHouseNumber } = require('./chartComputer');
const { computeAshtakavarga } = require('./ashtakavargaService');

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

const TRANSIT_PLANETS = [
  { name: 'Jupiter', key: 'Ju', favorableFromMoon: [2, 5, 7, 9, 11] },
  { name: 'Saturn', key: 'Sa', favorableFromMoon: [3, 6, 11] },
  { name: 'Rahu', key: 'Ra', favorableFromMoon: [3, 6, 11] },
  { name: 'Ketu', key: 'Ke', favorableFromMoon: [3, 6, 11] },
];

function addDaysYmd(ymd, deltaDays) {
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

function getTransitChartAt(ymd, lat, lng, timezone) {
  return vedicAstrology.positioner.getBirthChart(ymd, '12:00:00', lat, lng, timezone);
}

function findIngressDate(prevYmd, nextYmd, planetKey, targetSign, lat, lng, timezone) {
  // Binary search integer day offset between prevYmd and nextYmd
  const t0 = Date.parse(`${prevYmd}T00:00:00Z`);
  const t1 = Date.parse(`${nextYmd}T00:00:00Z`);
  let lo = 0;
  let hi = Math.max(1, Math.round((t1 - t0) / (24 * 60 * 60 * 1000)));
  let ans = nextYmd;

  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);
    const midYmd = addDaysYmd(prevYmd, mid);
    const chart = getTransitChartAt(midYmd, lat, lng, timezone);
    const sign = signFromLongitude(chart.meta[planetKey].longitude);
    if (sign === targetSign) {
      ans = midYmd;
      hi = mid - 1;
    } else {
      lo = mid + 1;
    }
  }
  return ans;
}

/**
 * Compute current Gochar positions + upcoming sign ingresses for Jupiter, Saturn, Rahu, Ketu.
 * @param {object} params
 * @param {string} params.date - birth yyyy-mm-dd
 * @param {string} params.time - birth HH:MM:SS
 * @param {number} params.lat
 * @param {number} params.lng
 * @param {number} params.timezone
 * @param {string} [params.asOfDate] - yyyy-mm-dd (defaults to today UTC)
 * @param {number} [params.horizonMonths] - months to scan ahead (default 18, max 36)
 */
function computeGocharTransits(params) {
  const {
    date: birthDate,
    time: birthTime,
    lat,
    lng,
    timezone,
    asOfDate,
    horizonMonths = 18,
  } = params;

  const natal = vedicAstrology.positioner.getBirthChart(birthDate, birthTime, lat, lng, timezone);
  const natalAscSign = signFromLongitude(natal.meta.La.longitude);
  const natalMoonSign = signFromLongitude(natal.meta.Mo.longitude);

  const natalRashiForAv = {
    Ascendant: { current_sign: natalAscSign },
    Sun: { current_sign: signFromLongitude(natal.meta.Su.longitude) },
    Moon: { current_sign: natalMoonSign },
    Mars: { current_sign: signFromLongitude(natal.meta.Ma.longitude) },
    Mercury: { current_sign: signFromLongitude(natal.meta.Me.longitude) },
    Jupiter: { current_sign: signFromLongitude(natal.meta.Ju.longitude) },
    Venus: { current_sign: signFromLongitude(natal.meta.Ve.longitude) },
    Saturn: { current_sign: signFromLongitude(natal.meta.Sa.longitude) },
  };
  const ashtakavarga = computeAshtakavarga(natalRashiForAv);

  const startYmd = asOfDate ? String(asOfDate).slice(0, 10) : new Date().toISOString().slice(0, 10);
  const clampedMonths = Math.min(36, Math.max(1, Number(horizonMonths) || 18));
  const totalDays = Math.round(clampedMonths * 30.4375);

  const startChart = getTransitChartAt(startYmd, lat, lng, timezone);

  // Sample weekly across horizon
  const samples = [{ ymd: startYmd, chart: startChart }];
  for (let d = 7; d <= totalDays; d += 7) {
    const ymd = addDaysYmd(startYmd, d);
    samples.push({ ymd, chart: getTransitChartAt(ymd, lat, lng, timezone) });
  }
  const endYmd = addDaysYmd(startYmd, totalDays);
  if (samples[samples.length - 1].ymd !== endYmd) {
    samples.push({ ymd: endYmd, chart: getTransitChartAt(endYmd, lat, lng, timezone) });
  }

  const transits = {};

  for (const tp of TRANSIT_PLANETS) {
    const curMeta = startChart.meta[tp.key];
    const curLon = norm360(curMeta.longitude);
    const currentSign = signFromLongitude(curLon);
    const houseFromLagna = wholeSignHouseNumber(currentSign, natalAscSign);
    const houseFromMoon = wholeSignHouseNumber(currentSign, natalMoonSign);
    const isFavorableFromMoon = tp.favorableFromMoon.includes(houseFromMoon);

    const upcomingIngresses = [];
    let prevSign = currentSign;
    let prevYmd = startYmd;

    for (let i = 1; i < samples.length; i++) {
      const s = samples[i];
      const sign = signFromLongitude(s.chart.meta[tp.key].longitude);
      if (sign !== prevSign) {
        const entersOn = findIngressDate(prevYmd, s.ymd, tp.key, sign, lat, lng, timezone);
        const hLagna = wholeSignHouseNumber(sign, natalAscSign);
        const hMoon = wholeSignHouseNumber(sign, natalMoonSign);
        const ingSav = ashtakavarga.available ? ashtakavarga.savBySign[sign] : undefined;
        const ingBav =
          ashtakavarga.available && (tp.name === 'Jupiter' || tp.name === 'Saturn')
            ? ashtakavarga.bavBySign[tp.name][sign]
            : undefined;
        upcomingIngresses.push({
          sign,
          signName: SIGN_NAMES[sign],
          houseFromLagna: hLagna,
          houseFromMoon: hMoon,
          classicalGocharTone: tp.favorableFromMoon.includes(hMoon)
            ? 'favorable'
            : 'mixed_or_challenging',
          entersOn,
          ...(ingSav !== undefined ? { savBindus: ingSav } : {}),
          ...(ingBav !== undefined ? { bavBindus: ingBav } : {}),
        });
        prevSign = sign;
      }
      prevYmd = s.ymd;
    }

    const curSav = ashtakavarga.available ? ashtakavarga.savBySign[currentSign] : undefined;
    const curBav =
      ashtakavarga.available && (tp.name === 'Jupiter' || tp.name === 'Saturn')
        ? ashtakavarga.bavBySign[tp.name][currentSign]
        : undefined;

    transits[tp.name] = {
      planet: tp.name,
      currentSign,
      currentSignName: SIGN_NAMES[currentSign],
      degreeInSign: Math.round((curLon % 30) * 100) / 100,
      fullDegree: Math.round(curLon * 100) / 100,
      isRetrograde: Boolean(curMeta.isRetrograde),
      houseFromLagna,
      houseFromMoon,
      classicalGocharTone: isFavorableFromMoon ? 'favorable' : 'mixed_or_challenging',
      favorableMoonHouses: tp.favorableFromMoon,
      ...(curSav !== undefined ? { savBindus: curSav } : {}),
      ...(curBav !== undefined ? { bavBindus: curBav } : {}),
      upcomingIngresses,
    };
  }

  return {
    asOfDate: startYmd,
    horizonMonths: clampedMonths,
    natalReference: {
      ascendantSign: natalAscSign,
      ascendantSignName: SIGN_NAMES[natalAscSign],
      moonSign: natalMoonSign,
      moonSignName: SIGN_NAMES[natalMoonSign],
      houseSystem: 'whole_sign_lahiri',
    },
    transits,
    ...(ashtakavarga.available
      ? {
          ashtakavarga: {
            totalBindus: ashtakavarga.totalBindus,
            savByHouse: ashtakavarga.savByHouse,
            savBySign: ashtakavarga.savBySign,
          },
        }
      : {}),
  };
}

module.exports = {
  computeGocharTransits,
};
