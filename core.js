'use strict';
const soccer = (...a) => a.map(([p, n]) => ['soccer/' + p, n]);
const SPORTS = [
  [610, 'VOETBAL NL', soccer(['ned.1', 'ERE'], ['ned.2', 'KKD'], ['ned.cup', 'BEKER'])],
  [611, 'EUROPA CUPS', soccer(['uefa.champions', 'CL'], ['uefa.europa', 'EL'], ['uefa.europa.conf', 'ECL'])],
  [612, 'BUITENLAND', soccer(['eng.1', 'ENG'], ['esp.1', 'SPA'], ['ger.1', 'DUI'], ['ita.1', 'ITA'], ['fra.1', 'FRA'])],
  [620, 'FORMULE 1', [['racing/f1', 'F1']]],
  [630, 'TENNIS', [['tennis/atp', 'ATP'], ['tennis/wta', 'WTA']]],
  [640, 'GOLF', [['golf/pga', 'PGA'], ['golf/eur', 'DPWT']]],
  [650, 'BASKETBAL', [['basketball/nba', 'NBA']]],
  [651, 'NFL', [['football/nfl', 'NFL']]],
  [652, 'IJSHOCKEY', [['hockey/nhl', 'NHL']]],
  [653, 'HONKBAL', [['baseball/mlb', 'MLB']]],
  [660, 'RUGBY', [['rugby/180659', '6 NAT'], ['rugby/270557', 'URC']]],
  [662, 'UFC', [['mma/ufc', 'UFC']]]
];
const API = 'https://site.api.espn.com';
// ESPN weigert datumreeksen (HTTP 400), dus één verzoek per dag. Geeft [url, maximale leeftijd in ms].
const urls = (path, now = Date.now()) => {
  const base = `${API}/apis/site/v2/sports/${path}/scoreboard`;
  if (!/^(soccer|basketball|hockey|baseball|football)\//.test(path)) return [[base, 0]];
  return [-1, 0, 1, 2, 3].map(n => {
    const day = new Date(now + n * 864e5).toISOString().slice(0, 10).replace(/-/g, '');
    return [`${base}?limit=200&dates=${day}`, n > 0 ? 18e5 : 0]; // komende dagen: 30 min bewaren
  });
};
const name = x => x?.team?.abbreviation || x?.athlete?.shortName || x?.roster?.shortDisplayName || '?';
const score = x => String(x?.score?.displayValue ?? x?.score ?? (x?.linescores ? x.linescores.map(v => v.value).join(' ') : ''));
const OFF = { POSTPONED: 'UITGESTELD', CANCELED: 'AFGELAST', SUSPENDED: 'GESTAAKT', ABANDONED: 'GESTAAKT', DELAY: 'VERTRAAGD' };
function parse(json, path, comp, now = Date.now()) {
  const out = [];
  for (const e of json?.events || []) {
    const list = e.groupings ? e.groupings.flatMap(g => g.competitions || []) : e.competitions || [];
    for (const c of list) {
      const status = (c.status || e.status || {}), type = status.type || {}, date = c.date || e.date;
      if (path.startsWith('tennis') && type.state !== 'in' && Math.abs(now - Date.parse(date)) > 864e5) continue;
      const cs = c.competitors || [];
      const off = OFF[Object.keys(OFF).find(k => String(type.name).includes(k))] || '';
      const m = { id: `${path}:${c.id || e.id}`, path, comp, date, off, st: type.state || 'pre', clock: type.shortDetail || '' };
      if (cs.length === 2) {
        const h = cs.find(x => x.homeAway === 'home') || cs[0], a = cs.find(x => x !== h);
        Object.assign(m, { h: name(h), a: name(a), hs: score(h), as: score(a) });
        m.det = (c.details || []).filter(d => d.scoringPlay || d.redCard)
          .map(d => `${d.clock?.displayValue || ''} ${d.redCard ? 'ROOD' : 'GOAL'} ${d.athletesInvolved?.[0]?.shortName || ''}`);
      } else {
        m.title = `${comp} ${c.type?.abbreviation || ''} ${e.shortName || e.name || ''}`;
        m.board = [...cs].sort((x, y) => (x.order || 99) - (y.order || 99)).map((x, i) => [`${x.order || i + 1} ${name(x)}`, score(x)]);
      }
      out.push(m);
    }
  }
  return out;
}
const RANK = { pre: 0, in: 1, post: 2 };
const points = s => s.split('-').map(Number); // [thuis, uit]
/* Vergelijkt met de vorige stand, werkt `seen` bij en geeft hooguit één melding terug. */
function detect(seen, m) {
  if (!m.h) return '';
  const old = seen.get(m.id);
  // Een lagere status is een verouderd antwoord, behalve na een staking of uitstel: dan is het een hervatting.
  if (old && !old.off && !m.off && RANK[m.st] < RANK[old.st]) return '';
  const s = m.hs !== '' && m.as !== '' ? `${m.hs}-${m.as}` : old?.s || '';
  seen.set(m.id, { s, st: m.st, off: m.off });
  if (!old) return '';
  if (m.off) return m.off !== old.off ? m.off : '';
  if (old.st === 'pre' && m.st === 'in') return 'BEGONNEN';
  if ((old.st !== 'post' || old.off) && m.st === 'post') return 'AFGELOPEN';
  if (m.st !== 'in' || !old.s || s === old.s || /basketball|tennis/.test(m.path)) return '';
  const before = points(old.s);
  if (points(s).some((n, i) => n < before[i])) return 'CORRECTIE';
  return /soccer|hockey/.test(m.path) ? 'GOAL!' : /baseball/.test(m.path) ? 'RUN!' : 'SCORE!';
}
const errorText = e => e?.status ? `HTTP ${e.status}` : e?.name === 'AbortError' ? 'TE TRAAG' : 'GEBLOKKEERD';
if (typeof module !== 'undefined') module.exports = { SPORTS, urls, parse, detect, errorText };
