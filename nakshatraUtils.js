/**
 * Shared sidereal Moon/planet → nakshatra helpers.
 * Persisted / LLM index is 1–27 (Ashwini=1 … Revati=27).
 */

const NAKSHATRA_SPAN = 360 / 27; // 13°20'

const NAKSHATRAS = [
  { name: 'Ashwini', lord: 'Ketu' },
  { name: 'Bharani', lord: 'Venus' },
  { name: 'Krittika', lord: 'Sun' },
  { name: 'Rohini', lord: 'Moon' },
  { name: 'Mrigashirsha', lord: 'Mars' },
  { name: 'Ardra', lord: 'Rahu' },
  { name: 'Punarvasu', lord: 'Jupiter' },
  { name: 'Pushya', lord: 'Saturn' },
  { name: 'Ashlesha', lord: 'Mercury' },
  { name: 'Magha', lord: 'Ketu' },
  { name: 'Purva Phalguni', lord: 'Venus' },
  { name: 'Uttara Phalguni', lord: 'Sun' },
  { name: 'Hasta', lord: 'Moon' },
  { name: 'Chitra', lord: 'Mars' },
  { name: 'Swati', lord: 'Rahu' },
  { name: 'Vishakha', lord: 'Jupiter' },
  { name: 'Anuradha', lord: 'Saturn' },
  { name: 'Jyeshtha', lord: 'Mercury' },
  { name: 'Mula', lord: 'Ketu' },
  { name: 'Purva Ashadha', lord: 'Venus' },
  { name: 'Uttara Ashadha', lord: 'Sun' },
  { name: 'Shravana', lord: 'Moon' },
  { name: 'Dhanishta', lord: 'Mars' },
  { name: 'Shatabhisha', lord: 'Rahu' },
  { name: 'Purva Bhadrapada', lord: 'Jupiter' },
  { name: 'Uttara Bhadrapada', lord: 'Saturn' },
  { name: 'Revati', lord: 'Mercury' },
];

/**
 * @param {number} longitude - sidereal longitude 0–360
 * @returns {{ index: number, name: string, lord: string, pada: number, fractionElapsed: number }}
 *   index 1–27, pada 1–4
 */
function nakshatraFromLongitude(longitude) {
  const long = ((Number(longitude) % 360) + 360) % 360;
  const zeroBased = Math.floor(long / NAKSHATRA_SPAN) % 27;
  const nakStart = zeroBased * NAKSHATRA_SPAN;
  let fractionElapsed = (long - nakStart) / NAKSHATRA_SPAN;
  if (fractionElapsed < 0) fractionElapsed = 0;
  if (fractionElapsed >= 1) fractionElapsed = 0.999999;
  const entry = NAKSHATRAS[zeroBased];
  const pada = Math.min(4, Math.floor(fractionElapsed * 4) + 1);
  return {
    index: zeroBased + 1,
    name: entry.name,
    lord: entry.lord,
    pada,
    fractionElapsed,
  };
}

module.exports = {
  NAKSHATRAS,
  NAKSHATRA_SPAN,
  nakshatraFromLongitude,
};
