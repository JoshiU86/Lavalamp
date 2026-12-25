const test = require('node:test'), assert = require('node:assert');
const { urls, parse, detect, errorText } = require('./core.js');
const game = (o = {}) => ({ id: '1', path: 'soccer/ned.1', h: 'AJA', a: 'PSV', hs: '0', as: '0', st: 'in', off: '', ...o });
const run = (...states) => { const seen = new Map(); return states.map(s => detect(seen, game(s))); };
test('goal één keer, ook bij herhaald ophalen', () => assert.deepEqual(run({}, { hs: '1' }, { hs: '1' }), ['', 'GOAL!', '']));
test('afgekeurd doelpunt', () => assert.equal(run({ hs: '1' }, {})[1], 'CORRECTIE'));
test('uitstel is geen einde', () => assert.equal(run({ st: 'pre' }, { st: 'post', off: 'UITGESTELD' })[1], 'UITGESTELD'));
test('verouderd antwoord genegeerd', () => assert.deepEqual(run({}, { st: 'pre' }, {}), ['', '', '']));
test('lege score geeft niets', () => assert.equal(run({ hs: '1' }, { hs: '', as: '' })[1], ''));
test('basketbal meldt geen punten', () => assert.equal(run({ path: 'basketball/nba' }, { path: 'basketball/nba', hs: '2' })[1], ''));
test('kapotte invoer crasht niet', () => {
  assert.deepEqual(parse(null, 'soccer/ned.1', 'ERE'), []);
  assert.equal(parse({ events: [{ competitions: [{ competitors: [{}, {}] }] }] }, 'soccer/ned.1', 'ERE')[0].h, '?');
  assert.equal(errorText({ status: 403 }), 'HTTP 403');
});
test('hervatte wedstrijd meldt weer', () => assert.deepEqual(
  run({}, { st: 'post', off: 'GESTAAKT' }, {}, { hs: '1' }, { hs: '1', st: 'post' }), ['', 'GESTAAKT', '', 'GOAL!', 'AFGELOPEN']));
test('hervat en direct afgelopen', () => assert.equal(run({ st: 'post', off: 'GESTAAKT' }, { st: 'post' })[1], 'AFGELOPEN'));
test('eerste score na lege score is geen goal', () => assert.equal(run({ hs: '', as: '' }, {})[1], ''));
test('doelpunt naar andere ploeg is een correctie', () => assert.equal(run({ hs: '1' }, { as: '1' })[1], 'CORRECTIE'));
test('regenpauze is vertraging', () => {
  const events = [{ competitions: [{ status: { type: { name: 'STATUS_RAIN_DELAY' } }, competitors: [{}, {}] }] }];
  assert.equal(parse({ events }, 'baseball/mlb', 'MLB')[0].off, 'VERTRAAGD');
});
test('geen datumreeksen richting ESPN', () => {
  const list = urls('soccer/ned.1', Date.parse('2026-12-31T12:00Z')).map(([u]) => u.split('dates=')[1]);
  assert.deepEqual(list, ['20261230', '20261231', '20270101', '20270102', '20270103']);
  assert.equal(urls('racing/f1').length, 1);
});
