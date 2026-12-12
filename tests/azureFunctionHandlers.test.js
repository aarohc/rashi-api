const gocharHandler = require('../gochar-transits/index');
const divisionalHandler = require('../divisional-charts/index');
const ashtakavargaHandler = require('../ashtakavarga/index');

function makeCtx() {
  return {
    log: jest.fn(),
    res: null,
  };
}

const validBody = {
  date: '1979-09-05',
  time: '19:35:00',
  lat: 21.1702,
  lng: 72.8311,
  timezone: 5.5,
};

describe('Azure Function wrappers (gochar-transits, divisional-charts, ashtakavarga)', () => {
  it('gochar-transits validates missing fields (400) and computes transits (200)', async () => {
    const badCtx = makeCtx();
    await gocharHandler(badCtx, { body: { date: '1979-09-05' } });
    expect(badCtx.res.status).toBe(400);

    const okCtx = makeCtx();
    await gocharHandler(okCtx, { body: { ...validBody, asOfDate: '2026-12-12' } });
    expect(okCtx.res.status).toBe(200);
    expect(okCtx.res.body.success).toBe(true);
    expect(okCtx.res.body.data.transits.Jupiter).toBeDefined();
    expect(okCtx.res.body.data.ashtakavarga.totalBindus).toBe(337);
  });

  it('divisional-charts validates missing fields (400) and computes D9/D10 (200)', async () => {
    const badCtx = makeCtx();
    await divisionalHandler(badCtx, { body: {} });
    expect(badCtx.res.status).toBe(400);

    const okCtx = makeCtx();
    await divisionalHandler(okCtx, { body: validBody });
    expect(okCtx.res.status).toBe(200);
    expect(okCtx.res.body.data.D9.ascendant.signNumber).toBe(5);
    expect(okCtx.res.body.data.D10.ascendant.signNumber).toBe(9);
  });

  it('ashtakavarga validates missing fields (400) and computes 337 bindus (200)', async () => {
    const badCtx = makeCtx();
    await ashtakavargaHandler(badCtx, { body: { date: '1979-09-05' } });
    expect(badCtx.res.status).toBe(400);

    const okCtx = makeCtx();
    await ashtakavargaHandler(okCtx, { body: validBody });
    expect(okCtx.res.status).toBe(200);
    expect(okCtx.res.body.data.totalBindus).toBe(337);
  });
});
