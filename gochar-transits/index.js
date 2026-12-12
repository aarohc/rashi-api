const { normalizeDateToYmd } = require('../utils');

function parseBody(raw) {
  if (raw == null) return {};
  if (typeof raw === 'object') return raw;
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw);
    } catch {
      return {};
    }
  }
  return {};
}

module.exports = async function (context, req) {
  // Lazy-require modules pulling native ephemeris deps inside handler to avoid worker startup crash
  const { computeGocharTransits } = require('../gocharTransitService');

  const body = parseBody(req.body);
  const { date, time, lat, lng, timezone, asOfDate, horizonMonths } = body;

  if (!date || !time || lat === undefined || lng === undefined || timezone === undefined) {
    context.res = {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
      body: {
        error:
          'Missing required fields: date (YYYY-MM-DD or DD-MM-YYYY), time (HH:MM:SS), lat, lng, timezone',
      },
    };
    return;
  }

  try {
    const normalizedDate = normalizeDateToYmd(date);
    const data = computeGocharTransits({
      date: normalizedDate,
      time,
      lat: Number(lat),
      lng: Number(lng),
      timezone: Number(timezone),
      asOfDate,
      horizonMonths,
    });
    context.res = {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
      body: {
        success: true,
        data,
        timestamp: new Date().toISOString(),
      },
    };
  } catch (error) {
    context.log('Error computing gochar-transits:', error);
    context.res = {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
      body: { error: 'Failed to compute gochar-transits' },
    };
  }
};
