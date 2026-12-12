// Lazy-load vedic-astrology (may pull native deps) so worker can start without loading all functions
const { generateHoroscopeSVG } = require('../horoscopeGenerator');
const { normalizeDateToYmd } = require('../utils');

module.exports = async function (context, req) {
  const { computeFullRashiData } = require('../chartComputer');
  const { date, time, lat, lng, timezone, size, chartType } = req.body;

  // Validation
  if (!date || !time || lat === undefined || lng === undefined || timezone === undefined) {
    context.res = {
      status: 400,
      body: { error: 'Missing required fields: date (dd-mm-yyyy), time (HH:MM:SS), lat, lng, timezone' }
    };
    return;
  }

  try {
    const normalizedDate = normalizeDateToYmd(date);
    const { birthChart, rashiData } = computeFullRashiData(normalizedDate, time, lat, lng, timezone);

    // Generate SVG
    const svg = generateHoroscopeSVG(rashiData, birthChart, {
      size: size || 800,
      chartType: chartType || 'north-indian'
    });

    // Check if client wants JSON or SVG directly
    const acceptHeader = req.headers?.accept || '';
    if (acceptHeader.includes('application/json')) {
      context.res = {
        status: 200,
        headers: {
          'Content-Type': 'application/json'
        },
        body: {
          success: true,
          svg: svg,
          format: 'svg'
        }
      };
    } else {
      context.res = {
        status: 200,
        headers: {
          'Content-Type': 'image/svg+xml'
        },
        body: svg
      };
    }
  } catch (error) {
    context.log('Error generating horoscope:', error);
    context.res = {
      status: 500,
      body: { error: 'Failed to generate horoscope chart' }
    };
  }
};
