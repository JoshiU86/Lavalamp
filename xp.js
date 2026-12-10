/* xp.js: gedeelde XP- en levelregels voor de overlay (index.html), de top (top.html) en de Pokédex (dex.html).
   Alles wordt telkens opnieuw berekend uit throws.json, dus de getallen hieronder kun je later aanpassen zonder dat er data verloren gaat. */
(function (g) {
  const CFG = {
    throw: { poke: 10, great: 20, ultra: 40 },                  // XP per worp met kanaalpunten, afhankelijk van de bal
    catch: { COMMON: 20, RARE: 35, EPIC: 60, LEGENDARY: 120 }, // extra bij een vangst
    shiny: 150,                                                 // extra bij een shiny
    newSpecies: 50,                                             // extra als de community de soort nog niet had
    daily: 25,                                                  // eerste worp van de dag
    dayCap: 1000,                                               // maximaal aantal XP per kijker per dag; 0 = geen limiet
    firstDay: '2026-10-29',                                     // eerdere dagen (testworpen) tellen niet mee; leeg = alles meetellen
    maxLevel: 50,                                               // daarna: Master Rank, elke extra 'masterXp' XP is één stap
    masterXp: 3000
  };
  const need = L => 100 + 40 * (L - 1);                          // XP om van level L naar L+1 te gaan
  const cum = L => (L - 1) * (100 + 20 * (L - 2));               // totaal aantal XP om level L te bereiken
  const RANKS = [
    { min: 40, name: 'Champion', color: '#8b5cf6' }, { min: 30, name: 'Elite', color: '#eab308' }, { min: 20, name: 'Ace Trainer', color: '#ec4899' },
    { min: 10, name: 'Trainer', color: '#3b82f6' }, { min: 1, name: 'Rookie', color: '#ef4444' }
  ];
  const rankOf = L => RANKS.find(r => L >= r.min);

  function levelOf(xp) {
    let L = 1;
    while (L < CFG.maxLevel && xp >= cum(L + 1)) L++;
    if (L >= CFG.maxLevel) { const extra = xp - cum(CFG.maxLevel); return { L, master: Math.floor(extra / CFG.masterXp), into: extra % CFG.masterXp, need: CFG.masterXp }; }
    return { L, master: 0, into: xp - cum(L), need: need(L) };
  }

  // Alle kijkers met hun XP, level en cijfers. Gratis !catch-worpen (via 'chat') tellen niet mee.
  function stats(list) {
    const m = new Map();
    for (const e of list || []) {
      if (e.via === 'chat') continue;
      const day = String(e.t).slice(0, 10);
      if (CFG.firstDay && day < CFG.firstDay) continue;
      const key = e.uid || String(e.user).toLowerCase();
      let o = m.get(key);
      if (!o) m.set(key, o = { key, user: e.user, throws: 0, catches: 0, shinies: 0, newSp: 0, spent: 0, sp: new Set(), days: new Map(), last: e.t });
      o.user = e.user; if (e.t > o.last) o.last = e.t;
      o.throws++; o.spent += e.p || 0;
      let xp = CFG.throw[e.ball] ?? CFG.throw.poke;
      if (e.c) {
        o.catches++; o.sp.add(e.id); xp += CFG.catch[e.r] || 20;
        if (e.s) { o.shinies++; xp += CFG.shiny; }
        if (e.n) { o.newSp++; xp += CFG.newSpecies; }
      }
      if (!o.days.has(day)) { o.days.set(day, 0); xp += CFG.daily; }
      o.days.set(day, o.days.get(day) + xp);
    }
    m.forEach(o => {
      let t = 0, raw = 0; o.days.forEach(v => { raw += v; t += CFG.dayCap ? Math.min(v, CFG.dayCap) : v; });
      o.xp = t; o.rawXp = raw; Object.assign(o, levelOf(t)); o.rank = rankOf(o.L);
    });
    return m;
  }

  // Weergave: een klein ronde bal in de kleur van de rank (CSS, geen emoji) en de tekst "LV 12"
  const labelText = o => 'LV ' + o.L + (o.master ? ' M' + o.master : '');
  const ballHTML = o => '<span class="rb' + (o.L >= CFG.maxLevel ? ' max' : '') + '" style="--c:' + o.rank.color + '" title="' + o.rank.name + '"></span>';
  const labelHTML = o => ballHTML(o) + '<span class="lv">' + labelText(o) + '</span>';

  if (g.document) {
    const st = g.document.createElement('style');
    st.textContent = '.rb{display:inline-block;width:.95em;height:.95em;border-radius:50%;border:.11em solid #222;position:relative;vertical-align:-.12em;margin:0 .25em 0 .1em;box-sizing:border-box;' +
      'background:linear-gradient(var(--c) 0 42%,#222 42% 58%,#fff 58%)}' +
      '.rb::after{content:"";position:absolute;left:50%;top:50%;width:32%;height:32%;transform:translate(-50%,-50%);border-radius:50%;background:#fff;border:.07em solid #222;box-sizing:border-box}' +
      '.rb.max{border-color:#b8860b;box-shadow:0 0 0 .1em #facc15}.lv{font-weight:700;letter-spacing:.02em}' +
      '.bd{height:1.3em;width:1.3em;object-fit:contain;image-rendering:pixelated;vertical-align:middle;margin:-.2em .25em -.2em 0}';
    (g.document.head || g.document.documentElement).appendChild(st);
  }
  // Buddy's: profiles.json is { <uid of kleine naam>: { name, buddy: { id, s }, t } }. Opzoeken op uid, met de naam als terugval.
  const SPRITES = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/';
  const buddyURL = b => SPRITES + (b.s ? 'shiny/' : '') + b.id + '.png';
  const profileOf = (profiles, o) => { const P = profiles || {}, p = P[o.key] || P[String(o.user).toLowerCase()]; return p && p.buddy ? p : null; };
  const buddyHTML = (profiles, o) => { const p = profileOf(profiles, o); return p ? '<img class="bd" src="' + buddyURL(p.buddy) + '" alt="" onerror="this.style.display=\'none\'">' : ''; };

  // Opgeschoonde momentopname voor de publieke site (public.json): geen Twitch-id's en geen uitgegeven punten.
  // Per kijker: naam, xp, aantal vangsten, gevangen soorten, shiny soorten en buddy. 'hidden' = namen die niet getoond worden.
  function publicSnapshot(throws, catches, profiles, hidden) {
    const hide = new Set((hidden || []).map(x => String(x).trim().toLowerCase()).filter(Boolean));
    const V = new Map(), names = {}, C = catches || [];
    const get = user => { const k = String(user).toLowerCase(); let o = V.get(k); if (!o) V.set(k, o = { n: user, xp: 0, c: 0, sp: new Set(), sh: new Set(), uid: null }); o.n = user; return o; };
    stats(throws).forEach(s => { const o = get(s.user); o.xp = s.xp; if (/^\d+$/.test(s.key)) o.uid = s.key; });
    C.forEach(e => { const o = get(e.user); o.c++; o.sp.add(e.id); if (e.shiny) o.sh.add(e.id); if (e.uid) o.uid = e.uid; names[e.id] = e.name; });
    const viewers = [];
    V.forEach((o, k) => {
      if (hide.has(k)) return;
      const pr = profileOf(profiles, { key: o.uid || k, user: o.n });
      viewers.push({ n: o.n, xp: o.xp, c: o.c, sp: [...o.sp].sort((a, b) => a - b), sh: [...o.sh].sort((a, b) => a - b), ...(pr ? { b: { id: pr.buddy.id, s: pr.buddy.s ? 1 : 0 } } : {}) });
    });
    viewers.sort((a, b) => b.xp - a.xp || b.c - a.c);
    const recent = C.filter(e => !hide.has(String(e.user).toLowerCase())).slice().sort((a, b) => (b.t > a.t ? 1 : -1)).slice(0, 12)
      .map(e => ({ n: e.name, id: e.id, s: e.shiny ? 1 : 0, u: e.user }));
    return { v: 1, t: new Date().toISOString(), species: new Set(C.map(e => e.id)).size, shiny: C.filter(e => e.shiny).length, names, recent, viewers };
  }

  g.XPSYS = { CFG, RANKS, need, cum, levelOf, rankOf, stats, labelText, ballHTML, labelHTML, buddyURL, profileOf, buddyHTML, publicSnapshot };
})(typeof window !== 'undefined' ? window : globalThis);
