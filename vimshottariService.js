const vedicAstrology = require('vedic-astrology');
const { nakshatraFromLongitude } = require('./nakshatraUtils');

// Standard Vimshottari dasha sequence (in years)
const VIMSHOTTARI_DASHAS = [
  { lord: 'Ketu', years: 7 },
  { lord: 'Venus', years: 20 },
  { lord: 'Sun', years: 6 },
  { lord: 'Moon', years: 10 },
  { lord: 'Mars', years: 7 },
  { lord: 'Rahu', years: 18 },
  { lord: 'Jupiter', years: 16 },
  { lord: 'Saturn', years: 19 },
  { lord: 'Mercury', years: 17 }
];

/**
 * Convert a local birth date/time and timezone to a JS Date in UTC
 */
function toUtcDate(normalizedDate, time, timezone) {
  const [year, month, day] = normalizedDate.split('-').map(Number);
  const parts = String(time).split(':');
  const hours = Number(parts[0]);
  const minutes = Number(parts[1]);
  const secPart = parts[2] != null ? String(parts[2]).replace(/\.\d+$/, '') : '0';
  const seconds = Number(secPart);
  const utcMillis =
    Date.UTC(year, month - 1, day, hours, minutes, seconds) -
    timezone * 60 * 60 * 1000;
  return new Date(utcMillis);
}

/**
 * Add fractional years to a JS Date (approximate using 365.25 days per year)
 */
function addYears(date, years) {
  const millisPerYear = 365.25 * 24 * 60 * 60 * 1000;
  return new Date(date.getTime() + years * millisPerYear);
}

/**
 * Antardashas inside one Mahadasha.
 * Sequence always starts with the Mahadasha lord, then follows Vimshottari order.
 * Lengths use the FULL mahadasha years: antar = fullMahaYears * (lordYears / 120).
 * When `fractionElapsedAtStart` > 0 (birth balance), only the unelapsed tail is emitted
 * (partial current antar + remaining full antars) — not a compressed set of all nine.
 */
function buildAntardashasForMaha({
  mahaLord,
  mahaLordIndex,
  fullMahaYears,
  dashaStart,
  dashaEnd,
  fractionElapsedAtStart = 0,
}) {
  const elapsedYears = fullMahaYears * Math.min(1, Math.max(0, fractionElapsedAtStart));
  const antars = [];
  let cursorYears = 0;
  let antarStart = dashaStart;

  for (let i = 0; i < VIMSHOTTARI_DASHAS.length; i++) {
    const antarLordInfo =
      VIMSHOTTARI_DASHAS[(mahaLordIndex + i) % VIMSHOTTARI_DASHAS.length];
    const fullAntarYears = fullMahaYears * (antarLordInfo.years / 120);
    const antarEndYears = cursorYears + fullAntarYears;

    if (antarEndYears <= elapsedYears) {
      cursorYears = antarEndYears;
      continue;
    }

    const overlapStartYears = Math.max(elapsedYears, cursorYears);
    const remainingYears = antarEndYears - overlapStartYears;
    if (remainingYears <= 0) {
      cursorYears = antarEndYears;
      continue;
    }

    const isLastPossible = i === VIMSHOTTARI_DASHAS.length - 1;
    let antarEnd = addYears(antarStart, remainingYears);
    if (isLastPossible || antarEnd > dashaEnd) {
      antarEnd = dashaEnd;
    }

    const years =
      (antarEnd.getTime() - antarStart.getTime()) /
      (365.25 * 24 * 60 * 60 * 1000);

    if (antarStart < antarEnd) {
      antars.push({
        mahaLord,
        antarLord: antarLordInfo.lord,
        start: antarStart.toISOString(),
        end: antarEnd.toISOString(),
        years,
      });
    }

    antarStart = antarEnd;
    cursorYears = antarEndYears;
    if (antarStart.getTime() >= dashaEnd.getTime()) break;
  }

  return antars;
}

/**
 * Generate Vimshottari Maha + Antar dasha schedule (approximate, standard rules)
 */
function generateVimshottariDasha(
  normalizedDate,
  time,
  lat,
  lng,
  timezone,
  maxYears = 120
) {
  // Get birth chart so we can use Moon longitude
  const birthChart = vedicAstrology.positioner.getBirthChart(
    normalizedDate,
    time,
    lat,
    lng,
    timezone
  );
  const moonLong = birthChart.meta.Mo.longitude; // sidereal longitude 0-360
  const nakshatra = nakshatraFromLongitude(moonLong);
  const startLordIndex = VIMSHOTTARI_DASHAS.findIndex(
    (d) => d.lord === nakshatra.lord
  );
  if (startLordIndex === -1) {
    throw new Error(
      `Unknown Vimshottari lord for nakshatra ${nakshatra?.name || 'unknown'}`
    );
  }

  // Remaining years in current (birth) Maha Dasha
  const currentDasha = VIMSHOTTARI_DASHAS[startLordIndex];
  const remainingYearsCurrent = currentDasha.years * (1 - nakshatra.fractionElapsed);

  const startDateUtc = toUtcDate(normalizedDate, time, timezone);

  const mahaDashas = [];
  const antarDashasByMaha = [];

  let totalYears = 0;
  let currentStart = startDateUtc;
  let index = startLordIndex;
  let first = true;

  while (totalYears < maxYears) {
    const dashaInfo = VIMSHOTTARI_DASHAS[index];
    const fullMahaYears = dashaInfo.years;
    const dashaYears = first ? remainingYearsCurrent : fullMahaYears;
    const dashaStart = currentStart;
    const dashaEnd = addYears(dashaStart, dashaYears);

    mahaDashas.push({
      lord: dashaInfo.lord,
      start: dashaStart.toISOString(),
      end: dashaEnd.toISOString(),
      years: dashaYears
    });

    antarDashasByMaha.push(
      buildAntardashasForMaha({
        mahaLord: dashaInfo.lord,
        mahaLordIndex: index,
        fullMahaYears,
        dashaStart,
        dashaEnd,
        fractionElapsedAtStart: first ? nakshatra.fractionElapsed : 0,
      })
    );

    totalYears += dashaYears;
    currentStart = dashaEnd;
    index = (index + 1) % VIMSHOTTARI_DASHAS.length;
    first = false;
  }

  return {
    nakshatra: {
      index: nakshatra.index,
      name: nakshatra.name,
      lord: nakshatra.lord,
      pada: nakshatra.pada,
      fractionElapsed: nakshatra.fractionElapsed,
    },
    mahaDashas,
    antarDashasByMaha
  };
}

/**
 * Get all pratyantardasha (pratyadasha) segments that fall within a given birth year.
 * Birth year = from the native's birthday in that year to the day before their next birthday.
 * Each antardasha is divided into 9 pratyadashas in Vimshottari order; this returns
 * every such segment that overlaps the birth year (typically 9 segments, or more if the
 * birth year spans an antardasha boundary).
 *
 * @param {string} normalizedDate - Birth date yyyy-mm-dd
 * @param {string} time - Birth time HH:MM:SS
 * @param {number} lat - Birth latitude
 * @param {number} lng - Birth longitude
 * @param {number} timezone - Birth timezone offset (hours)
 * @param {number} year - Birth year (e.g. 2025 = from birthday in 2025 to next birthday)
 * @returns {{ year: number, pratyadashaSegments: Array<{ mahaLord, antarLord, pratyadashaLord, start, end, days, sukshmaSegments?: Array<{ sukshmadashaLord, start, end, days }> }> }}
 */
function getPratyadashaForYear(normalizedDate, time, lat, lng, timezone, year) {
  // Birth-year boundaries: birthday in year (inclusive start) to birthday in year+1 (exclusive end)
  const [birthY, birthM, birthD] = normalizedDate.split('-').map(Number);
  const yearStart = toUtcDate(
    `${year}-${String(birthM).padStart(2, '0')}-${String(birthD).padStart(2, '0')}`,
    '00:00:00',
    timezone
  );
  const yearEnd = toUtcDate(
    `${year + 1}-${String(birthM).padStart(2, '0')}-${String(birthD).padStart(2, '0')}`,
    '00:00:00',
    timezone
  );
  const yearMidpoint = new Date(
    (yearStart.getTime() + yearEnd.getTime()) / 2
  );

  const yearsFromBirth = year - parseInt(normalizedDate.slice(0, 4), 10) + 2;
  const maxYears = Math.min(120, Math.max(30, yearsFromBirth));
  const { mahaDashas, antarDashasByMaha } = generateVimshottariDasha(
    normalizedDate,
    time,
    lat,
    lng,
    timezone,
    maxYears
  );

  // Find the single antardasha that contains the midpoint of the birth year
  let chosenAntar = null;
  for (let m = 0; m < mahaDashas.length; m++) {
    const antars = antarDashasByMaha[m] || [];
    for (const antar of antars) {
      const antarStart = new Date(antar.start);
      const antarEnd = new Date(antar.end);
      if (yearMidpoint >= antarStart && yearMidpoint < antarEnd) {
        chosenAntar = antar;
        break;
      }
    }
    if (chosenAntar) break;
  }

  // Strict pratyadasha: 9 sub-periods of the antardasha (proportional to lord years/120),
  // clipped to the birth year. You get 2–9 segments depending on how the year overlaps the antardasha.
  // Each pratyadasha segment is further subdivided into 9 sukshma dasha periods (same Vimshottari order).
  const segments = [];
  if (chosenAntar) {
    const antarYears = chosenAntar.years;
    const antarLordIndex = VIMSHOTTARI_DASHAS.findIndex(
      (d) => d.lord === chosenAntar.antarLord
    );
    if (antarLordIndex !== -1) {
      let pratyStart = new Date(chosenAntar.start);
      for (let i = 0; i < VIMSHOTTARI_DASHAS.length; i++) {
        const pratyLordInfo =
          VIMSHOTTARI_DASHAS[(antarLordIndex + i) % VIMSHOTTARI_DASHAS.length];
        const pratyYears = antarYears * (pratyLordInfo.years / 120);
        const pratyEnd = addYears(pratyStart, pratyYears);

        const segStart = pratyStart < yearStart ? yearStart : pratyStart;
        const segEnd = pratyEnd > yearEnd ? yearEnd : pratyEnd;
        if (segStart < segEnd) {
          const days =
            Math.round(
              (segEnd.getTime() - segStart.getTime()) /
                (24 * 60 * 60 * 1000)
            ) || 0;
          const segmentDurationYears = days / 365.25;
          const pratyLordIndex = VIMSHOTTARI_DASHAS.findIndex(
            (d) => d.lord === pratyLordInfo.lord
          );
          const sukshmaSegments = [];
          if (pratyLordIndex !== -1) {
            let sukshmaStart = segStart;
            for (let s = 0; s < VIMSHOTTARI_DASHAS.length; s++) {
              const sukshmaLordInfo =
                VIMSHOTTARI_DASHAS[(pratyLordIndex + s) % VIMSHOTTARI_DASHAS.length];
              const sukshmaDurationYears =
                segmentDurationYears * (sukshmaLordInfo.years / 120);
              const sukshmaEndDate = addYears(sukshmaStart, sukshmaDurationYears);
              const sStart = sukshmaStart < segStart ? segStart : sukshmaStart;
              const sEnd = sukshmaEndDate > segEnd ? segEnd : sukshmaEndDate;
              if (sStart < sEnd) {
                const sDays =
                  Math.round(
                    (sEnd.getTime() - sStart.getTime()) /
                      (24 * 60 * 60 * 1000)
                  ) || 0;
                sukshmaSegments.push({
                  sukshmadashaLord: sukshmaLordInfo.lord,
                  start: sStart.toISOString(),
                  end: sEnd.toISOString(),
                  days: sDays
                });
              }
              sukshmaStart = sukshmaEndDate;
            }
          }
          segments.push({
            mahaLord: chosenAntar.mahaLord,
            antarLord: chosenAntar.antarLord,
            pratyadashaLord: pratyLordInfo.lord,
            start: segStart.toISOString(),
            end: segEnd.toISOString(),
            days,
            sukshmaSegments
          });
        }
        pratyStart = pratyEnd;
      }
    }
  }

  segments.sort((a, b) => new Date(a.start) - new Date(b.start));

  return {
    year,
    pratyadashaSegments: segments
  };
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Mudda Dasha (Varshphala / Tajik): nine proportional lords over one birth-year window.
 * Birth year = birthday in `year` (inclusive) to birthday in `year+1` (exclusive), same as pratyadasha.
 *
 * Rules (see docs/adr/001-mudda-dasha-yearly-spec.md):
 * - Segment lengths: (VimshottariYears[lord] / 120) × actual window length in ms.
 * - Starting lord index: (Vimshottari index of Moon's birth-nakshatra lord + completed varshas) mod 9,
 *   where completed varshas = `year - birthCalendarYear` from birth date.
 * - Exactly 9 segments per call; last segment ends exactly at yearEnd.
 *
 * @returns {{ year: number, muddaSegments: Array<{ muddaLord: string, mahaLord: string, antarLord: string, pratyadashaLord: string, start: string, end: string, days: number }> }}
 */
function getMuddaDashaForYear(normalizedDate, time, lat, lng, timezone, year) {
  const birthChart = vedicAstrology.positioner.getBirthChart(
    normalizedDate,
    time,
    lat,
    lng,
    timezone
  );
  const moonLong = birthChart.meta.Mo.longitude;
  const nakshatra = nakshatraFromLongitude(moonLong);
  const birthLordIndex = VIMSHOTTARI_DASHAS.findIndex((d) => d.lord === nakshatra.lord);
  if (birthLordIndex === -1) {
    throw new Error(
      `Unknown Vimshottari lord for nakshatra ${nakshatra?.name || 'unknown'}`
    );
  }

  const birthY = parseInt(normalizedDate.slice(0, 4), 10);
  const birthM = parseInt(normalizedDate.slice(5, 7), 10);
  const birthD = parseInt(normalizedDate.slice(8, 10), 10);
  if (Number.isNaN(birthY) || Number.isNaN(birthM) || Number.isNaN(birthD)) {
    throw new Error('Invalid birth date');
  }
  if (year < birthY) {
    throw new Error('Birth-year parameter cannot be before birth calendar year');
  }

  const yearStart = toUtcDate(
    `${year}-${String(birthM).padStart(2, '0')}-${String(birthD).padStart(2, '0')}`,
    '00:00:00',
    timezone
  );
  const yearEnd = toUtcDate(
    `${year + 1}-${String(birthM).padStart(2, '0')}-${String(birthD).padStart(2, '0')}`,
    '00:00:00',
    timezone
  );
  const totalMs = yearEnd.getTime() - yearStart.getTime();
  if (totalMs <= 0) {
    throw new Error('Invalid birth-year window');
  }

  const completedVarshas = year - birthY;
  const muddaStartIndex = (birthLordIndex + completedVarshas) % 9;

  const segments = [];
  let t = yearStart.getTime();
  for (let i = 0; i < VIMSHOTTARI_DASHAS.length; i++) {
    const lordInfo = VIMSHOTTARI_DASHAS[(muddaStartIndex + i) % VIMSHOTTARI_DASHAS.length];
    const isLast = i === VIMSHOTTARI_DASHAS.length - 1;
    const segEndMs = isLast
      ? yearEnd.getTime()
      : t + totalMs * (lordInfo.years / 120);
    const segStart = new Date(t);
    const segEnd = new Date(segEndMs);
    const days =
      Math.round((segEnd.getTime() - segStart.getTime()) / MS_PER_DAY) || 0;
    segments.push({
      muddaLord: lordInfo.lord,
      mahaLord: 'Mudda',
      antarLord: lordInfo.lord,
      pratyadashaLord: lordInfo.lord,
      start: segStart.toISOString(),
      end: segEnd.toISOString(),
      days
    });
    t = segEndMs;
  }

  segments.sort((a, b) => new Date(a.start) - new Date(b.start));

  return {
    year,
    muddaSegments: segments
  };
}

module.exports = {
  generateVimshottariDasha,
  getPratyadashaForYear,
  getMuddaDashaForYear
};


