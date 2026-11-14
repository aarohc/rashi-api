const { generateVimshottariDasha } = require('../vimshottariService');

/** gaurangesai: 1979-09-05 19:35 Surat */
const GAURANGESAI = {
  date: '1979-09-05',
  time: '19:35:00',
  lat: 21.1702,
  lng: 72.8311,
  timezone: 5.5,
};

describe('generateVimshottariDasha', () => {
  it('matches nakshatra + Mars balance for gaurangesai', () => {
    const out = generateVimshottariDasha(
      GAURANGESAI.date,
      GAURANGESAI.time,
      GAURANGESAI.lat,
      GAURANGESAI.lng,
      GAURANGESAI.timezone,
      80
    );
    expect(out.nakshatra.name).toBe('Dhanishta');
    expect(out.nakshatra.lord).toBe('Mars');
    expect(out.nakshatra.pada).toBe(4);
    expect(out.mahaDashas[0].lord).toBe('Mars');
    expect(out.mahaDashas[0].years).toBeCloseTo(0.1079, 3);
    expect(out.mahaDashas[1].lord).toBe('Rahu');
    expect(out.mahaDashas[2].lord).toBe('Jupiter');
    expect(out.mahaDashas[3].lord).toBe('Saturn');
  });

  it('emits only the unelapsed birth-balance antar (Mars-Moon), not nine compressed antars', () => {
    const out = generateVimshottariDasha(
      GAURANGESAI.date,
      GAURANGESAI.time,
      GAURANGESAI.lat,
      GAURANGESAI.lng,
      GAURANGESAI.timezone,
      40
    );
    const birthAntars = out.antarDashasByMaha[0];
    expect(birthAntars).toHaveLength(1);
    expect(birthAntars[0].mahaLord).toBe('Mars');
    expect(birthAntars[0].antarLord).toBe('Moon');
    expect(birthAntars[0].start).toBe(out.mahaDashas[0].start);
    expect(birthAntars[0].end).toBe(out.mahaDashas[0].end);
  });

  it('starts each full mahadasha antar sequence with the maha lord', () => {
    const out = generateVimshottariDasha(
      GAURANGESAI.date,
      GAURANGESAI.time,
      GAURANGESAI.lat,
      GAURANGESAI.lng,
      GAURANGESAI.timezone,
      80
    );
    const rahu = out.antarDashasByMaha[1];
    expect(rahu).toHaveLength(9);
    expect(rahu.map((a) => a.antarLord)).toEqual([
      'Rahu',
      'Jupiter',
      'Saturn',
      'Mercury',
      'Ketu',
      'Venus',
      'Sun',
      'Moon',
      'Mars',
    ]);

    const saturnIdx = out.mahaDashas.findIndex((m) => m.lord === 'Saturn');
    const saturn = out.antarDashasByMaha[saturnIdx];
    expect(saturn.map((a) => a.antarLord)).toEqual([
      'Saturn',
      'Mercury',
      'Ketu',
      'Venus',
      'Sun',
      'Moon',
      'Mars',
      'Rahu',
      'Jupiter',
    ]);
    expect(saturn[0].start).toBe(out.mahaDashas[saturnIdx].start);
    expect(saturn[saturn.length - 1].end).toBe(out.mahaDashas[saturnIdx].end);
  });

  it('places Nov 2026 inside Saturn-Mars for gaurangesai', () => {
    const out = generateVimshottariDasha(
      GAURANGESAI.date,
      GAURANGESAI.time,
      GAURANGESAI.lat,
      GAURANGESAI.lng,
      GAURANGESAI.timezone,
      80
    );
    const when = new Date('2026-11-13T12:00:00Z');
    let found = null;
    for (const antars of out.antarDashasByMaha) {
      for (const a of antars) {
        if (when >= new Date(a.start) && when < new Date(a.end)) {
          found = a;
          break;
        }
      }
      if (found) break;
    }
    expect(found).toMatchObject({ mahaLord: 'Saturn', antarLord: 'Mars' });
  });
});
