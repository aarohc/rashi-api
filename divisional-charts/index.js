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
  const { computeFullRashiData } = require('../chartComputer');
  const { computeDivisionalCharts } = require('../divisionalChartService');

  const body = parseBody(req.body);
  const { date, time, lat, lng, timezone, includeHouses } = body;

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
    const { rashiData } = computeFullRashiData(normalizedDate, time, lat, lng, timezone);
    const data = computeDivisionalCharts(rashiData, {
      includeHouses: includeHouses !== false,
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
    context.log('Error computing divisional charts:', error);
    context.res = {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
      body: { error: 'Failed to compute divisional charts' },
    };
  }
};
