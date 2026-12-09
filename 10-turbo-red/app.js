/* ============================================================================
   CORE APP — free-play demo sportsbook + casino.
   EDIT: the SITE object below (name + games) and the theme in style.css.
   Everything else is shared logic: sports feed, bet slip, balance, games.
   No real money anywhere. Demo balance starts at 1500.
   ============================================================================ */

// ---- EDIT: site identity + which games this site offers --------------------
const SITE = {
  name: 'Turbo Red',          // shown in the header wordmark + <title>
  tagline: 'Free-Play Sports & Casino Demo',
  // Games for THIS site (pick from the pool below). Aim for 6-8 working games.
  games: ['dragontiger', 'andar-bahar', 'crash', 'roulette', 'baccarat', 'blackjack', 'slots', 'dice'],
};
const GAME_DEFS = {
  'lucky7':      { name: 'Lucky 7',      tag: 'Dice',       glyph: '7' },
  'dragontiger': { name: 'Dragon Tiger', tag: 'Cards',      glyph: '♥' },
  'andar-bahar': { name: 'Andar Bahar',  tag: 'Cards',      glyph: '♣' },
  'teen-patti':  { name: 'Teen Patti',   tag: 'Cards',      glyph: '♠' },
  'roulette':    { name: 'Roulette',     tag: 'Wheel',      glyph: '●' },
  'crash':       { name: 'Aviator Crash',tag: 'Multiplier', glyph: '↗' },
  'mines':       { name: 'Mines',        tag: 'Grid',       glyph: '◆' },
  'dice':        { name: 'Dice Over/Under', tag: 'Dice',    glyph: '⚄' },
  'baccarat':    { name: 'Baccarat',     tag: 'Cards',      glyph: '♦' },
  'blackjack':   { name: 'Blackjack',    tag: 'Cards',      glyph: '♠' },
  'slots':       { name: 'Slots',        tag: 'Reels',      glyph: '★' },
  'wheel':       { name: 'Wheel of Fortune', tag: 'Wheel',  glyph: '◉' },
};

// ---- helpers ----------------------------------------------------------------
const $ = (id) => document.getElementById(id);
const rand = (n) => Math.floor(Math.random() * n);
const fmt = (n) => (Math.round(n * 100) / 100).toString();
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ---- balance (demo only) ----------------------------------------------------
const BAL_KEY = 'demo_balance_' + location.pathname.replace(/[^a-z0-9]/gi, '_');
const BETS_KEY = 'demo_bets_' + location.pathname.replace(/[^a-z0-9]/gi, '_');
let balance = 1500;
let myBets = [];
function loadBalance() {
  try {
    const raw = localStorage.getItem(BAL_KEY);
    balance = raw === null ? 1500 : (parseInt(raw, 10) || 0);
  } catch { balance = 1500; }
  try { myBets = JSON.parse(localStorage.getItem(BETS_KEY) || '[]'); } catch { myBets = []; }
}
function setBalance(v) {
  balance = Math.round(v * 100) / 100;
  $('balance').textContent = fmt(balance);
  try { localStorage.setItem(BAL_KEY, String(balance)); } catch {}
}
function saveBets() {
  try { localStorage.setItem(BETS_KEY, JSON.stringify(myBets)); } catch {}
  $('myBetsCount').textContent = myBets.length;
}

// ---- sports feed: Cloudbet public API, demo fallback -----------------------
const CB_BASE = 'https://www.cloudbet.com/sports-api/c/v6';
const SPORTS = [
  { label: 'Cricket', key: 'cricket', markets: ['cricket.winner'] },
  { label: 'Football', key: 'soccer', markets: ['soccer.match_odds'] },
  { label: 'Tennis', key: 'tennis', markets: ['tennis.winner'] },
  { label: 'Basketball', key: 'basketball', markets: ['basketball.moneyline', 'basketball.1x2'] },
];
// Honest demo fixtures — used ONLY when the live feed is unreachable.
const DEMO_MATCHES = [
  { id: 'demo-1', sport: 'Cricket', competition: 'ILT20 · Demo', home: 'Dubai Capitals', away: 'Gulf Giants', live: true, startTime: '', score: '142/4 (16.2 ov)', odds: { home: 1.85, draw: null, away: 2.05 } },
  { id: 'demo-2', sport: 'Cricket', competition: 'ILT20 · Demo', home: 'Sharjah Warriorz', away: 'Abu Dhabi Knight Riders', live: false, startTime: 'Today 8:00 PM', score: '', odds: { home: 2.10, draw: null, away: 1.80 } },
  { id: 'demo-3', sport: 'Cricket', competition: 'WBBL · Demo', home: 'Sydney Sixers', away: 'Perth Scorchers', live: true, startTime: '', score: '98/2 (11.0 ov)', odds: { home: 1.70, draw: null, away: 2.20 } },
  { id: 'demo-4', sport: 'Football', competition: 'Premier League · Demo', home: 'Chelsea', away: 'Arsenal', live: true, startTime: '', score: '1 - 0', odds: { home: 2.05, draw: 3.85, away: 3.40 } },
  { id: 'demo-5', sport: 'Football', competition: 'La Liga · Demo', home: 'Real Madrid', away: 'Barcelona', live: false, startTime: 'Tomorrow 1:30 AM', score: '', odds: { home: 2.40, draw: 3.60, away: 2.90 } },
  { id: 'demo-6', sport: 'Football', competition: 'Serie A · Demo', home: 'Inter', away: 'AC Milan', live: false, startTime: 'Tomorrow 1:15 AM', score: '', odds: { home: 2.20, draw: 3.40, away: 3.30 } },
  { id: 'demo-7', sport: 'Tennis', competition: 'ATP Finals · Demo', home: 'C. Alcaraz', away: 'J. Sinner', live: true, startTime: '', score: '1 - 0 sets', odds: { home: 1.95, draw: null, away: 1.90 } },
  { id: 'demo-8', sport: 'Tennis', competition: 'WTA Finals · Demo', home: 'I. Swiatek', away: 'C. Gauff', live: false, startTime: 'Today 6:30 PM', score: '', odds: { home: 1.80, draw: null, away: 2.05 } },
  { id: 'demo-9', sport: 'Basketball', competition: 'NBA · Demo', home: 'LA Lakers', away: 'Boston Celtics', live: true, startTime: '', score: '88 - 82', odds: { home: 1.75, draw: null, away: 2.10 } },
  { id: 'demo-10', sport: 'Basketball', competition: 'NBA · Demo', home: 'Golden State', away: 'Phoenix Suns', live: false, startTime: 'Tomorrow 8:30 AM', score: '', odds: { home: 1.90, draw: null, away: 1.95 } },
  { id: 'demo-11', sport: 'Cricket', competition: 'T20I · Demo', home: 'South Africa', away: 'Bangladesh', live: false, startTime: 'Tomorrow 9:30 PM', score: '', odds: { home: 1.35, draw: null, away: 3.20 } },
  { id: 'demo-12', sport: 'Football', competition: 'Bundesliga · Demo', home: 'Bayern Munich', away: 'Dortmund', live: false, startTime: 'Tomorrow 11:00 PM', score: '', odds: { home: 1.65, draw: 4.20, away: 5.00 } },
];

let currentSport = 'All';
let lastEvents = [];
let searchTerm = '';
let feedIsDemo = true;

function pickOdds(event) {
  for (const mv of Object.values(event.markets || {})) {
    for (const sv of Object.values(mv.submarkets || {})) {
      const sels = sv.selections || [];
      if (sels.length >= 2) {
        const o = { home: null, draw: null, away: null };
        for (const s of sels) {
          if (s.price == null || s.price <= 1) continue; // 0 / <=1 = suspended
          if (s.outcome === 'home') o.home = s.price;
          if (s.outcome === 'draw') o.draw = s.price;
          if (s.outcome === 'away') o.away = s.price;
        }
        if (o.home != null && o.away != null) return o;
      }
    }
  }
  return { home: null, draw: null, away: null };
}
function scoreText(event) {
  const md = event.metadata || {};
  if (md.cricketV3 && Array.isArray(md.score)) {
    const [h, a] = md.score;
    const dis = md.dismissals || [0, 0];
    const v3 = md.cricketV3;
    const bat = v3.currentBattingTeam === 'AWAY' ? `${a}/${dis[1]}` : `${h}/${dis[0]}`;
    return `${bat} (${v3.over || 0}.${v3.delivery || 0} ov)`;
  }
  if (Array.isArray(md.score) && md.score.length === 2) return `${md.score[0]} - ${md.score[1]}`;
  return '';
}
async function cbFetch(path, ms = 8000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    const res = await fetch(CB_BASE + path, { headers: { 'User-Agent': 'Mozilla/5.0 (demo-sportsbook)' }, signal: ctrl.signal });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return await res.json();
  } finally { clearTimeout(t); }
}
async function fetchLiveEvents() {
  const perSport = SPORTS.map(async (sp) => {
    const out = [];
    try {
      const sport = await cbFetch(`/sports/${sp.key}/`);
      const comps = [];
      for (const cat of sport.categories || []) {
        for (const c of cat.competitions || []) {
          const name = (c.name || '').toLowerCase();
          if (name.includes('simulated reality') || name.includes('virtual') || /\bsrl\b/.test(name)) continue;
          if (c.eventCount > 0) comps.push(c);
        }
      }
      comps.sort((a, b) => b.eventCount - a.eventCount);
      const jobs = comps.slice(0, 4).map(async (comp) => {
        const qs = new URLSearchParams({ locale: 'en', limit: '5' });
        for (const m of sp.markets) qs.append('markets', m);
        const data = await cbFetch(`/sports/competitions/${comp.key}/events?${qs.toString()}`);
        return (data.events || [])
          .filter((e) => e.home?.name && e.away?.name)
          .map((e) => ({
            id: String(e.id), sport: sp.label, competition: comp.name,
            home: e.home.name, away: e.away.name,
            live: String(e.status || '').includes('LIVE'),
            startTime: e.startTime || e.cutoffTime || '',
            score: scoreText(e), odds: pickOdds(e),
          }));
      });
      const parts = await Promise.all(jobs.map((p) => p.catch(() => [])));
      for (const p of parts) out.push(...p);
    } catch (e) { /* this sport failed; keep going */ }
    return out;
  });
  const parts = await Promise.all(perSport);
  const out = parts.flat();
  out.sort((a, b) => (b.live - a.live) || String(a.startTime).localeCompare(String(b.startTime)));
  return out.slice(0, 40);
}

// ---- rendering: sports -------------------------------------------------------
function fmtTime(iso) {
  if (!iso) return '';
  try {
    return new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', day: '2-digit', month: 'short' }).format(new Date(iso));
  } catch { return ''; }
}
function oddCell(v, ev, outcome) {
  if (v == null) return '<span class="odd empty">—</span>';
  return `<button class="odd odd-btn" data-id="${esc(ev.id)}" data-outcome="${outcome}">${Number(v).toFixed(2)}</button>`;
}
function renderStrip(events) {
  const hasOdds = (e) => e.odds && (e.odds.home != null || e.odds.away != null);
  const cards = [...events.filter((e) => e.live && hasOdds(e)), ...events.filter((e) => e.live && !hasOdds(e)), ...events.filter((e) => !e.live && hasOdds(e))].slice(0, 4);
  if (!cards.length) { $('highlightStrip').innerHTML = ''; return; }
  $('highlightStrip').innerHTML = cards.map((e) =>
    `<div class="hl-card"><span class="chip-live">${e.live ? 'LIVE' : 'UPCOMING'}</span><b>${esc(e.home)} v ${esc(e.away)}</b>` +
    `<span class="hl-score">${esc(e.score || e.startTime || '')}</span>` +
    `<span class="hl-odds">${e.odds.home != null ? e.odds.home.toFixed(2) : '—'} / ${e.odds.away != null ? e.odds.away.toFixed(2) : '—'}</span></div>`
  ).join('');
}
function renderGames(events) {
  lastEvents = events;
  $('viewTitle').textContent = currentSport === 'All' ? 'Live Games' : currentSport;
  $('viewCount').textContent = events.length ? `${events.length} games` : '';
  $('feedLabel').textContent = feedIsDemo ? 'Demo fixtures — free play' : 'Live · Cloudbet public feed';
  renderStrip(events);
  const q = searchTerm.trim().toLowerCase();
  const rows = events.filter((e) =>
    (currentSport === 'All' || e.sport === currentSport) &&
    (!q || `${e.home} ${e.away} ${e.competition} ${e.sport}`.toLowerCase().includes(q)));
  const body = $('gamesBody');
  if (!rows.length) {
    body.innerHTML = '<tr><td colspan="6" class="empty-row">No games right now — try another sport, or check the casino below.</td></tr>';
    return;
  }
  body.innerHTML = rows.map((e) => {
    const status = e.live ? '<span class="chip-live">LIVE</span>' : (e.startTime ? esc(e.startTime) : 'Upcoming');
    return `<tr>
      <td class="c-time">${status}</td>
      <td><b>${esc(e.home)} v ${esc(e.away)}</b><span class="comp">${esc(e.competition || '')}${e.sport ? ' · ' + esc(e.sport) : ''}</span></td>
      <td class="c-score">${esc(e.score || (e.live ? '—' : ''))}</td>
      <td class="c-odd">${oddCell(e.odds?.home, e, 'home')}</td>
      <td class="c-odd">${oddCell(e.odds?.draw, e, 'draw')}</td>
      <td class="c-odd">${oddCell(e.odds?.away, e, 'away')}</td>
    </tr>`;
  }).join('');
}
async function loadGames() {
  $('gamesBody').innerHTML = '<tr><td colspan="6" class="loading">Loading live games…</td></tr>';
  let events = [];
  try {
    events = await fetchLiveEvents();
  } catch { events = []; }
  if (events.length >= 4) {
    feedIsDemo = false;
  } else {
    feedIsDemo = true;
    events = DEMO_MATCHES;
  }
  renderGames(events);
}
function renderSportsList() {
  const counts = {};
  for (const e of DEMO_MATCHES) counts[e.sport] = (counts[e.sport] || 0) + 1;
  $('sportList').innerHTML =
    `<div class="sport-item ${currentSport === 'All' ? 'active' : ''}" data-sport="All">★ All Sports</div>` +
    SPORTS.map((s) => `<div class="sport-item ${currentSport === s.label ? 'active' : ''}" data-sport="${s.label}">${s.label}<span class="count">${counts[s.label] || ''}</span></div>`).join('');
  document.querySelectorAll('#sportList .sport-item').forEach((el) =>
    el.addEventListener('click', () => {
      currentSport = el.dataset.sport;
      renderSportsList();
      document.querySelectorAll('#mainMenu button').forEach((b) => b.classList.toggle('active', b.dataset.sport === currentSport));
      renderGames(lastEvents);
    }));
  $('casinoList').innerHTML = SITE.games.map((g) =>
    `<div class="sport-item" data-game="${g}">${GAME_DEFS[g].glyph} ${GAME_DEFS[g].name}</div>`).join('');
  document.querySelectorAll('#casinoList .sport-item').forEach((el) =>
    el.addEventListener('click', () => openGame(el.dataset.game)));
}

// ---- bet system (back bets only; bets stay OPEN, cancel = refund) ------------
let slipEvent = null, slipOutcome = null, slipStake = 50;
function selectionName(ev, outcome) {
  return outcome === 'home' ? ev.home : outcome === 'away' ? ev.away : 'Draw';
}
function openSlip(ev, outcome) {
  slipEvent = ev; slipOutcome = outcome; slipStake = 50;
  const odds = ev.odds[outcome];
  $('slipBody').innerHTML = `
    <h3>Place Bet <span class="panel-sub">demo — free play</span></h3>
    <p class="slip-match"><b>${esc(ev.home)} v ${esc(ev.away)}</b><span class="comp">${esc(ev.competition || '')}${ev.sport ? ' · ' + esc(ev.sport) : ''}</span></p>
    <p class="slip-pick">Back: <b>${esc(selectionName(ev, outcome))}</b> @ <b class="slip-odds">${Number(odds).toFixed(2)}</b></p>
    <div class="bet-row">Stake: ${[10, 50, 100, 500].map((a) => `<button class="chip ${slipStake === a ? 'sel' : ''}" data-stake="${a}">${a}</button>`).join('')}
      <input id="slipStakeInput" class="stake-input" type="number" min="1" value="50">
    </div>
    <p class="slip-payout">Payout if it wins: <b id="slipPayout">${fmt(50 * odds)}</b> (Balance: <span id="slipBalance">${fmt(balance)}</span>)</p>
    <div id="slipMsg" class="slip-msg"></div>
    <div class="modal-actions"><button class="btn primary big" id="placeBetBtn">Place Bet</button></div>
    <p class="modal-note">Demo bet — no real money. Bets stay OPEN here because the free feed has no results data to settle them; cancel any bet to refund its stake.</p>`;
  $('betSlip').hidden = false;
  $('myBetsPanel').hidden = true;
}
function refreshSlipPayout() {
  const odds = slipEvent.odds[slipOutcome];
  const el = $('slipPayout');
  if (el) el.textContent = fmt(slipStake * odds);
}
function placeBet() {
  const msg = $('slipMsg');
  if (!slipEvent) return;
  if (!slipStake || slipStake < 1) { msg.textContent = 'Stake must be at least 1.'; return; }
  if (slipStake > balance) { msg.textContent = 'Demo balance is low — pick a smaller stake or Reset Demo.'; return; }
  const odds = slipEvent.odds[slipOutcome];
  setBalance(balance - slipStake);
  const sb = $('slipBalance');
  if (sb) sb.textContent = fmt(balance);
  myBets.unshift({
    id: 'bet-' + Date.now(),
    match: `${slipEvent.home} v ${slipEvent.away}`,
    competition: slipEvent.competition || '',
    sport: slipEvent.sport || '',
    selection: selectionName(slipEvent, slipOutcome),
    odds, stake: slipStake, placedAt: new Date().toISOString(),
  });
  saveBets();
  renderMyBets();
  if (msg) msg.textContent = `Bet placed! ${slipStake} staked — see My Bets.`;
  const pb = $('placeBetBtn');
  if (pb) pb.disabled = true;
}
function cancelBet(id) {
  const i = myBets.findIndex((b) => b.id === id);
  if (i < 0) return;
  setBalance(balance + myBets[i].stake);
  myBets.splice(i, 1);
  saveBets();
  renderMyBets();
}
function renderMyBets() {
  const body = $('myBetsBody');
  if (!myBets.length) {
    body.innerHTML = '<p class="modal-note">No bets yet. Click any odd (blue number) in the table to place your first demo bet.</p>';
    return;
  }
  const staked = myBets.reduce((s, b) => s + b.stake, 0);
  const payout = myBets.reduce((s, b) => s + b.stake * b.odds, 0);
  body.innerHTML =
    `<p class="bets-summary">Open bets: <b>${myBets.length}</b> · Staked: <b>${fmt(staked)}</b> · Potential payout: <b>${fmt(payout)}</b></p>` +
    myBets.map((b) => `
      <div class="bet-item">
        <b>${esc(b.match)}</b>
        <span class="comp">${esc(b.competition)}${b.sport ? ' · ' + esc(b.sport) : ''}</span>
        <span class="bet-line">Back <b>${esc(b.selection)}</b> @ ${Number(b.odds).toFixed(2)} · Stake ${b.stake} · Payout ${fmt(b.stake * b.odds)}</span>
        <span class="bet-line bet-status">OPEN · ${new Date(b.placedAt).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
        <button class="btn small" data-cancel="${b.id}">Cancel — refund ${b.stake}</button>
      </div>`).join('');
}

// ---- casino game engines (pure logic; UI below calls these) ------------------
const SUITS = ['♠', '♥', '♦', '♣'];
const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
function drawCard() {
  const r = rand(13);
  return { rank: RANKS[r], value: r === 0 ? 14 : r + 1, suit: SUITS[rand(4)] };
}
function cardHtml(c) {
  const red = c.suit === '♥' || c.suit === '♦';
  return `<span class="card ${red ? 'red' : ''}">${c.rank}${c.suit}</span>`;
}
// Lucky 7: two dice. down 2-6 pays 1.8x, seven pays 4x, up 8-12 pays 1.8x.
function lucky7Resolve(pick, d1, d2) {
  const total = d1 + d2;
  let mult = 0;
  if (pick === 'down' && total < 7) mult = 1.8;
  else if (pick === 'up' && total > 7) mult = 1.8;
  else if (pick === 'seven' && total === 7) mult = 4;
  return { total, d1, d2, mult, win: mult > 0 };
}
// Dragon Tiger: higher card wins; tie pays 6x on tie, loses on side bets.
function dragonTigerResolve(pick, dragon, tiger) {
  let mult = 0, result = '';
  if (dragon.value === tiger.value) {
    result = 'tie';
    if (pick === 'tie') mult = 6;
  } else if (dragon.value > tiger.value) {
    result = 'dragon';
    if (pick === 'dragon') mult = 1.8;
  } else {
    result = 'tiger';
    if (pick === 'tiger') mult = 1.8;
  }
  return { dragon, tiger, result, mult, win: mult > 0 };
}
// Andar Bahar: a middle card is shown; cards are dealt alternately to Andar
// then Bahar; the first side whose card matches the middle rank wins. Pays 1.9x.
function andarBaharResolve(pick) {
  const middle = drawCard();
  let side = 'andar';
  for (let i = 0; i < 40; i++) {
    const c = drawCard();
    if (c.rank === middle.rank) return { middle, winner: side, cardsDealt: i + 1, mult: pick === side ? 1.9 : 0, win: pick === side };
    side = side === 'andar' ? 'bahar' : 'andar';
  }
  return { middle, winner: 'andar', cardsDealt: 40, mult: pick === 'andar' ? 1.9 : 0, win: pick === 'andar' };
}
// Teen Patti (simplified): 3 cards each; hand rank Trail(6) > Pure Seq(5) >
// Sequence(4) > Color(3) > Pair(2) > High(1). Tie-break by top card. Pays 1.9x.
function teenPattiScore(hand) {
  const vals = hand.map((c) => c.value).sort((a, b) => b - a);
  const suits = hand.map((c) => c.suit);
  const isFlush = suits[0] === suits[1] && suits[1] === suits[2];
  const isTrail = vals[0] === vals[1] && vals[1] === vals[2];
  const seq = (vals[0] - vals[1] === 1 && vals[1] - vals[2] === 1) ||
    (vals[0] === 14 && vals[1] === 3 && vals[2] === 2); // A-2-3
  const isPair = vals[0] === vals[1] || vals[1] === vals[2];
  let rank = 1, name = 'High Card';
  if (isTrail) { rank = 6; name = 'Trail'; }
  else if (seq && isFlush) { rank = 5; name = 'Pure Sequence'; }
  else if (seq) { rank = 4; name = 'Sequence'; }
  else if (isFlush) { rank = 3; name = 'Color'; }
  else if (isPair) { rank = 2; name = 'Pair'; }
  return { rank, name, top: vals[0] };
}
function teenPattiResolve(pick) {
  const player = [drawCard(), drawCard(), drawCard()];
  const dealer = [drawCard(), drawCard(), drawCard()];
  const ps = teenPattiScore(player), ds = teenPattiScore(dealer);
  let winner = 'tie';
  if (ps.rank > ds.rank || (ps.rank === ds.rank && ps.top > ds.top)) winner = 'player';
  else if (ds.rank > ps.rank || (ds.rank === ps.rank && ds.top > ps.top)) winner = 'dealer';
  return { player, dealer, ps, ds, winner, mult: winner !== 'tie' && pick === winner ? 1.9 : 0, win: winner !== 'tie' && pick === winner };
}
// Roulette: spin 0-36. Red/black/even/odd pay 2x; a single number pays 36x.
const RED_NUMS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
function rouletteResolve(pick) {
  const n = rand(37);
  const color = n === 0 ? 'green' : (RED_NUMS.has(n) ? 'red' : 'black');
  let mult = 0;
  if (pick === 'red' && color === 'red') mult = 2;
  else if (pick === 'black' && color === 'black') mult = 2;
  else if (pick === 'even' && n !== 0 && n % 2 === 0) mult = 2;
  else if (pick === 'odd' && n % 2 === 1) mult = 2;
  else if (typeof pick === 'number' && pick === n) mult = 36;
  return { n, color, mult, win: mult > 0 };
}
// Crash (Aviator): crash point ~ exponential with ~3% house edge; cashing out
// at multiplier m wins stake*m. Pure logic here; the UI ticks the display.
function crashPoint() {
  const r = Math.random();
  const p = Math.max(1.00, Math.floor((0.97 / (1 - r)) * 100) / 100);
  return Math.min(p, 50);
}
function crashResolve(stake, cashAt, point) {
  if (cashAt >= point) return { mult: 0, win: false, crashedAt: point };
  return { mult: cashAt, win: true, crashedAt: point };
}
// Mines: 5x5 grid, 5 mines. Each safe pick raises the multiplier (fair odds
// with a 3% edge). Cash out any time.
const MINES_COUNT = 5, MINES_TOTAL = 25;
function minesMultiplier(safePicks) {
  let p = 1;
  for (let i = 0; i < safePicks; i++) p *= (MINES_TOTAL - MINES_COUNT - i) / (MINES_TOTAL - i);
  return Math.round((0.97 / p) * 100) / 100;
}
function minesPlace(mines, safePicks) {
  const set = new Set(mines);
  const cells = [];
  for (let i = 0; i < MINES_TOTAL; i++) cells.push(i);
  while (set.size < MINES_COUNT) set.add(cells.splice(rand(cells.length), 1)[0]);
  return [...set];
}
// Dice over/under: roll 1-100. Over 50 / Under 50 pays 1.9x; exactly 50 = push.
function diceResolve(pick, roll) {
  if (roll === 50) return { roll, mult: 1, push: true, win: false };
  const won = (pick === 'over' && roll > 50) || (pick === 'under' && roll < 50);
  return { roll, mult: won ? 1.9 : 0, push: false, win: won };
}
// Baccarat: Player vs Banker, 2 cards each (A=1, 2-9 face, 10/J/Q/K=0; hand =
// sum mod 10). Standard third-card rule. Player/Banker pay 1.95x, Tie pays 8x.
function baccValue(cards) {
  let s = 0;
  for (const c of cards) s += (c.value >= 10 ? 0 : (c.value === 14 ? 1 : c.value));
  return s % 10;
}
function baccDrawCard() {
  const c = drawCard();
  return { rank: c.rank, suit: c.suit, value: c.value, bval: c.value >= 10 ? 0 : (c.value === 14 ? 1 : c.value) };
}
function baccaratResolve(pick) {
  const player = [baccDrawCard(), baccDrawCard()];
  const banker = [baccDrawCard(), baccDrawCard()];
  const pv = baccValue(player), bv = baccValue(banker);
  let playerThird = null, bankerThird = null;
  if (pv < 8 && bv < 8) { // no natural: player draws on 0-5
    if (pv <= 5) {
      playerThird = baccDrawCard();
      player.push(playerThird);
      // banker third-card table (v = player's third card value)
      const v = playerThird.bval;
      if (bv <= 2) bankerThird = baccDrawCard();
      else if (bv === 3 && v !== 8) bankerThird = baccDrawCard();
      else if (bv === 4 && v >= 2 && v <= 7) bankerThird = baccDrawCard();
      else if (bv === 5 && v >= 4 && v <= 7) bankerThird = baccDrawCard();
      else if (bv === 6 && (v === 6 || v === 7)) bankerThird = baccDrawCard();
      if (bankerThird) banker.push(bankerThird);
    } else if (bv <= 5) { // player stands: banker draws on 0-5
      bankerThird = baccDrawCard();
      banker.push(bankerThird);
    }
  }
  const pTot = baccValue(player), bTot = baccValue(banker);
  let winner = 'tie';
  if (pTot > bTot) winner = 'player';
  else if (bTot > pTot) winner = 'banker';
  let mult = 0;
  if (winner === 'tie' && pick === 'tie') mult = 8;
  else if (winner !== 'tie' && pick === winner) mult = 1.95;
  return { player, banker, pTot, bTot, winner, playerThird, bankerThird, mult, win: mult > 0 };
}
// Blackjack (simplified): A=11/1, face=10. Player hits/stands; dealer hits to 17.
// Blackjack pays 2.5x, normal win 2x, push refunds.
function bjValue(hand) {
  let total = 0, aces = 0;
  for (const c of hand) {
    if (c.value === 14) { total += 11; aces += 1; }
    else if (c.value >= 11) total += 10;
    else total += c.value;
  }
  while (total > 21 && aces > 0) { total -= 10; aces -= 1; }
  return total;
}
function bjIsBlackjack(hand) {
  return hand.length === 2 && bjValue(hand) === 21;
}
function newDeck() {
  const d = [];
  for (const s of SUITS) for (let r = 0; r < 13; r++) d.push({ rank: RANKS[r], suit: s, value: r === 0 ? 14 : r + 1 });
  for (let i = d.length - 1; i > 0; i--) { const j = rand(i + 1); [d[i], d[j]] = [d[j], d[i]]; }
  return d;
}
// Simulate a round where the player stands immediately (used by self-test).
function blackjackStandRound(deck) {
  const player = [deck.pop(), deck.pop()];
  const dealer = [deck.pop(), deck.pop()];
  if (bjIsBlackjack(player) && bjIsBlackjack(dealer)) return { player, dealer, outcome: 'push', mult: 0 };
  if (bjIsBlackjack(player)) return { player, dealer, outcome: 'blackjack', mult: 2.5 };
  if (bjIsBlackjack(dealer)) return { player, dealer, outcome: 'lose', mult: 0 };
  while (bjValue(dealer) < 17) dealer.push(deck.pop());
  const pv = bjValue(player), dv = bjValue(dealer);
  if (dv > 21) return { player, dealer, outcome: 'win', mult: 2 };
  if (pv > dv) return { player, dealer, outcome: 'win', mult: 2 };
  if (pv < dv) return { player, dealer, outcome: 'lose', mult: 0 };
  return { player, dealer, outcome: 'push', mult: 0 };
}
// Slots (3-reel): weighted symbols; 3 of a kind pays big, any pair pays 2x.
const SLOT_SYMBOLS = ['🍒', '🍋', '🔔', '⭐', '💎', '7'];
const SLOT_WEIGHTS = [30, 25, 18, 12, 8, 7];
function slotSpin() {
  const total = SLOT_WEIGHTS.reduce((a, b) => a + b, 0);
  const pick = () => {
    let r = Math.random() * total;
    for (let i = 0; i < SLOT_SYMBOLS.length; i++) { r -= SLOT_WEIGHTS[i]; if (r < 0) return SLOT_SYMBOLS[i]; }
    return SLOT_SYMBOLS[0];
  };
  return [pick(), pick(), pick()];
}
function slotsResolve(reels) {
  const [a, b, c] = reels;
  let mult = 0, label = '';
  if (a === b && b === c) {
    const table = { '7': 20, '💎': 15, '⭐': 10, '🔔': 8, '🍒': 5, '🍋': 5 };
    mult = table[a] || 5;
    label = `Three ${a} — ${mult}×!`;
  } else if (a === b || b === c || a === c) {
    mult = 2;
    label = 'A pair — 2×!';
  } else {
    label = 'No match.';
  }
  return { reels, mult, win: mult > 0, label };
}
// Wheel of Fortune: spin lands on a multiplier segment (0 = lose).
const WHEEL_SEGMENTS = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.5, 0.5, 0.5, 0.5, 1, 1, 1, 2, 2, 3, 5, 10];
function wheelResolve() {
  const seg = WHEEL_SEGMENTS[rand(WHEEL_SEGMENTS.length)];
  return { seg, mult: seg, win: seg > 0 };
}

// ---- casino game UI (modals) ------------------------------------------------
let betAmt = 50;
let betChoice = null;
let crashTimer = null, crashState = null;
let minesState = null;

function betButtons() {
  return [10, 50, 100, 500].map((a) =>
    `<button class="chip ${betAmt === a ? 'sel' : ''}" data-amt="${a}">${a}</button>`).join('');
}
function openModal(html) {
  $('modalBody').innerHTML = html;
  $('gameModal').hidden = false;
}
function closeModal() {
  $('gameModal').hidden = true;
  betChoice = null;
  if (crashTimer) { clearInterval(crashTimer); crashTimer = null; }
  if (wheelTimer) { clearInterval(wheelTimer); wheelTimer = null; }
  crashState = null; minesState = null; bjState = null;
}
function stakeRow() {
  return `<div class="bet-row">Bet: ${betButtons()}</div>`;
}
function balLine() {
  return `<p class="modal-note">Balance: <b>${fmt(balance)}</b> (demo). Difficulty: <b>High</b> — payouts are trimmed.</p>`;
}
function needChoice(msg) {
  const el = $('gameResult');
  if (el) el.innerHTML = `<p>${msg}</p>`;
}
function needBalance() {
  const el = $('gameResult');
  if (el) el.innerHTML = '<p>Demo balance is low — pick a smaller bet or Reset Demo.</p>';
}
function settle(stake, mult) {
  // stake was already deducted at play time; credit winnings (stake*mult).
  setBalance(balance + stake * mult);
  return stake * mult;
}

function modalLucky7() {
  betChoice = null;
  openModal(`<h3>Lucky 7 — Dice · Demo</h3>${balLine()}${stakeRow()}
    <div class="choice-row">
      <button class="btn choice" data-pick="down">7 Down (2–6) · pays 1.8×</button>
      <button class="btn choice" data-pick="seven">Lucky 7 · pays 4×</button>
      <button class="btn choice" data-pick="up">7 Up (8–12) · pays 1.8×</button>
    </div>
    <div class="modal-actions"><button class="btn primary big" id="playBtn">Roll Dice</button></div>
    <div id="gameResult" class="game-result"></div>`);
}
function playLucky7() {
  if (!betChoice) return needChoice('First pick 7 Down, Lucky 7 or 7 Up.');
  if (betAmt > balance) return needBalance();
  const d1 = 1 + rand(6), d2 = 1 + rand(6);
  const r = lucky7Resolve(betChoice, d1, d2);
  setBalance(balance - betAmt);
  const won = r.mult > 0 ? settle(betAmt, r.mult) : 0;
  $('gameResult').innerHTML = `<div class="dice"><span>${d1}</span><span>${d2}</span></div>
    <p class="${r.win ? 'win' : 'lose'}">Total ${r.total} — ${r.win ? `you won ${fmt(won)}!` : 'you lost.'}</p>
    <p>Balance: <b>${fmt(balance)}</b></p>`;
}
function modalDragonTiger() {
  betChoice = null;
  openModal(`<h3>Dragon Tiger — Cards · Demo</h3>${balLine()}${stakeRow()}
    <div class="choice-row">
      <button class="btn choice" data-pick="dragon">Dragon · pays 1.8×</button>
      <button class="btn choice" data-pick="tie">Tie · pays 6×</button>
      <button class="btn choice" data-pick="tiger">Tiger · pays 1.8×</button>
    </div>
    <div class="modal-actions"><button class="btn primary big" id="playBtn">Deal Cards</button></div>
    <div id="gameResult" class="game-result"></div>`);
}
function playDragonTiger() {
  if (!betChoice) return needChoice('First pick Dragon, Tie or Tiger.');
  if (betAmt > balance) return needBalance();
  const r = dragonTigerResolve(betChoice, drawCard(), drawCard());
  setBalance(balance - betAmt);
  const won = r.mult > 0 ? settle(betAmt, r.mult) : 0;
  const label = r.result === 'tie' ? 'Tie!' : (r.result === 'dragon' ? 'Dragon wins!' : 'Tiger wins!');
  $('gameResult').innerHTML = `<div class="cards-row"><span>Dragon ${cardHtml(r.dragon)}</span><span>Tiger ${cardHtml(r.tiger)}</span></div>
    <p class="${r.win ? 'win' : 'lose'}">${label} ${r.win ? `You won ${fmt(won)}!` : 'You lost.'}</p>
    <p>Balance: <b>${fmt(balance)}</b></p>`;
}
function modalAndarBahar() {
  betChoice = null;
  openModal(`<h3>Andar Bahar — Cards · Demo</h3>${balLine()}${stakeRow()}
    <div class="choice-row">
      <button class="btn choice" data-pick="andar">Andar · pays 1.9×</button>
      <button class="btn choice" data-pick="bahar">Bahar · pays 1.9×</button>
    </div>
    <div class="modal-actions"><button class="btn primary big" id="playBtn">Deal</button></div>
    <div id="gameResult" class="game-result"></div>`);
}
function playAndarBahar() {
  if (!betChoice) return needChoice('First pick Andar or Bahar.');
  if (betAmt > balance) return needBalance();
  const r = andarBaharResolve(betChoice);
  setBalance(balance - betAmt);
  const won = r.mult > 0 ? settle(betAmt, r.mult) : 0;
  $('gameResult').innerHTML = `<p>Middle card: ${cardHtml(r.middle)}</p>
    <p class="${r.win ? 'win' : 'lose'}">${r.winner === 'andar' ? 'Andar' : 'Bahar'} matched first after ${r.cardsDealt} card${r.cardsDealt > 1 ? 's' : ''} — ${r.win ? `you won ${fmt(won)}!` : 'you lost.'}</p>
    <p>Balance: <b>${fmt(balance)}</b></p>`;
}
function modalTeenPatti() {
  betChoice = null;
  openModal(`<h3>Teen Patti — Cards · Demo</h3>${balLine()}${stakeRow()}
    <div class="choice-row">
      <button class="btn choice" data-pick="player">Player · pays 1.9×</button>
      <button class="btn choice" data-pick="dealer">Dealer · pays 1.9×</button>
    </div>
    <div class="modal-actions"><button class="btn primary big" id="playBtn">Deal 3 Cards Each</button></div>
    <div id="gameResult" class="game-result"></div>`);
}
function playTeenPatti() {
  if (!betChoice) return needChoice('First pick Player or Dealer.');
  if (betAmt > balance) return needBalance();
  const r = teenPattiResolve(betChoice);
  setBalance(balance - betAmt);
  const won = r.mult > 0 ? settle(betAmt, r.mult) : 0;
  const hands = (h, s) => h.map(cardHtml).join('') + ` <span class="panel-sub">${s.name}</span>`;
  $('gameResult').innerHTML = `<p>You: ${hands(r.player, r.ps)}</p><p>Dealer: ${hands(r.dealer, r.ds)}</p>
    <p class="${r.win ? 'win' : 'lose'}">${r.winner === 'tie' ? 'Tie — no winner.' : (r.winner === 'player' ? 'Player' : 'Dealer') + ' has the better hand. '}${r.win ? `You won ${fmt(won)}!` : (r.winner === 'tie' ? 'Stake returned.' : 'You lost.')}</p>
    <p>Balance: <b>${fmt(balance)}</b></p>`;
  if (r.winner === 'tie') setBalance(balance + betAmt); // push: refund stake
}
function modalRoulette() {
  betChoice = null;
  openModal(`<h3>Roulette — Wheel · Demo</h3>${balLine()}${stakeRow()}
    <div class="choice-row">
      <button class="btn choice" data-pick="red">Red · pays 2×</button>
      <button class="btn choice" data-pick="black">Black · pays 2×</button>
      <button class="btn choice" data-pick="even">Even · pays 2×</button>
      <button class="btn choice" data-pick="odd">Odd · pays 2×</button>
    </div>
    <p class="modal-note">Or pick a single number (pays 36×):</p>
    <div class="num-grid" id="rouletteNums">${Array.from({ length: 37 }, (_, n) => `<button class="chip num-pick" data-num="${n}">${n}</button>`).join('')}</div>
    <div class="modal-actions"><button class="btn primary big" id="playBtn">Spin</button></div>
    <div id="gameResult" class="game-result"></div>`);
}
function playRoulette() {
  if (betChoice === null) return needChoice('First pick Red, Black, Even, Odd or a number.');
  if (betAmt > balance) return needBalance();
  const r = rouletteResolve(betChoice);
  setBalance(balance - betAmt);
  const won = r.mult > 0 ? settle(betAmt, r.mult) : 0;
  $('gameResult').innerHTML = `<div class="roulette-wheel"><div class="roulette-num ${r.color}">${r.n}</div><div>${r.color.toUpperCase()}</div></div>
    <p class="${r.win ? 'win' : 'lose'}">${r.win ? `You won ${fmt(won)}!` : 'You lost.'}</p>
    <p>Balance: <b>${fmt(balance)}</b></p>`;
}
function modalCrash() {
  betChoice = null; crashState = null;
  openModal(`<h3>Aviator Crash — Multiplier · Demo</h3>${balLine()}${stakeRow()}
    <p class="modal-note">The multiplier climbs — cash out before it crashes! Crash point is random.</p>
    <div class="crash-box"><div class="crash-mult" id="crashMult">1.00×</div>
    <p id="crashMsg" class="modal-note">Press Start to begin.</p></div>
    <div class="modal-actions">
      <button class="btn primary big" id="crashStartBtn">Start</button>
      <button class="btn big" id="crashCashBtn" disabled>Cash Out</button>
    </div>
    <div id="gameResult" class="game-result"></div>`);
}
function startCrash() {
  if (betAmt > balance) return needBalance();
  if (crashState) return;
  setBalance(balance - betAmt);
  const point = crashPoint();
  crashState = { stake: betAmt, point, mult: 1.00, done: false };
  $('crashStartBtn').disabled = true;
  $('crashCashBtn').disabled = false;
  $('crashMsg').textContent = 'Flying… cash out before it crashes!';
  $('gameResult').innerHTML = '';
  crashTimer = setInterval(() => {
    if (!crashState || crashState.done) return;
    crashState.mult = Math.round((crashState.mult + crashState.mult * 0.03 + 0.02) * 100) / 100;
    const el = $('crashMult');
    if (el) el.textContent = crashState.mult.toFixed(2) + '×';
    if (crashState.mult >= crashState.point) endCrash(false);
  }, 100);
}
function endCrash(cashedOut) {
  if (!crashState || crashState.done) return;
  crashState.done = true;
  clearInterval(crashTimer); crashTimer = null;
  const multEl = $('crashMult');
  if (cashedOut) {
    const won = settle(crashState.stake, crashState.mult);
    if (multEl) multEl.textContent = crashState.mult.toFixed(2) + '×';
    $('gameResult').innerHTML = `<p class="win">Cashed out at ${crashState.mult.toFixed(2)}× — you won ${fmt(won)}!</p><p>Balance: <b>${fmt(balance)}</b></p>`;
  } else {
    if (multEl) { multEl.textContent = 'CRASHED @ ' + crashState.point.toFixed(2) + '×'; multEl.classList.add('crashed'); }
    $('gameResult').innerHTML = `<p class="lose">Crashed at ${crashState.point.toFixed(2)}× — you lost ${crashState.stake}.</p><p>Balance: <b>${fmt(balance)}</b></p>`;
  }
  $('crashStartBtn').disabled = false;
  $('crashCashBtn').disabled = true;
  crashState = null;
}
function modalMines() {
  betChoice = null; minesState = null;
  openModal(`<h3>Mines — Grid · Demo</h3>${balLine()}${stakeRow()}
    <p class="modal-note">5 mines hide in 25 tiles. Each safe tile raises your multiplier — cash out any time.</p>
    <div class="modal-actions"><button class="btn primary big" id="minesStartBtn">Start Round</button>
    <button class="btn big" id="minesCashBtn" disabled>Cash Out</button></div>
    <div class="mines-grid" id="minesGrid"></div>
    <p id="minesMult" class="modal-note" style="text-align:center"></p>
    <div id="gameResult" class="game-result"></div>`);
}
function startMines() {
  if (betAmt > balance) return needBalance();
  if (minesState) return;
  setBalance(balance - betAmt);
  minesState = { stake: betAmt, mines: minesPlace(new Set(), 0), safe: 0, done: false };
  $('minesStartBtn').disabled = true;
  $('minesCashBtn').disabled = false;
  $('minesMult').textContent = 'Multiplier: 1.00× — pick a tile.';
  $('gameResult').innerHTML = '';
  $('minesGrid').innerHTML = Array.from({ length: 25 }, (_, i) =>
    `<button class="mine-cell" data-cell="${i}"></button>`).join('');
}
function clickMineCell(i) {
  if (!minesState || minesState.done) return;
  const btn = document.querySelector(`[data-cell="${i}"]`);
  if (!btn || btn.disabled) return;
  if (minesState.mines.includes(i)) {
    minesState.done = true;
    document.querySelectorAll('.mine-cell').forEach((b) => {
      const idx = +b.dataset.cell;
      b.disabled = true;
      if (minesState.mines.includes(idx)) { b.classList.add('boom'); b.textContent = '💣'; }
    });
    $('gameResult').innerHTML = `<p class="lose">Boom! You hit a mine — lost ${minesState.stake}.</p><p>Balance: <b>${fmt(balance)}</b></p>`;
    $('minesStartBtn').disabled = false;
    $('minesCashBtn').disabled = true;
    return;
  }
  minesState.safe += 1;
  btn.disabled = true;
  btn.classList.add('safe');
  btn.textContent = '✓';
  const m = minesMultiplier(minesState.safe);
  $('minesMult').textContent = `Multiplier: ${m.toFixed(2)}× — ${minesState.safe} safe. Cash out for ${fmt(minesState.stake * m)}.`;
}
function cashMines() {
  if (!minesState || minesState.done || minesState.safe === 0) return;
  const m = minesMultiplier(minesState.safe);
  const won = settle(minesState.stake, m);
  minesState.done = true;
  document.querySelectorAll('.mine-cell').forEach((b) => { b.disabled = true; });
  $('gameResult').innerHTML = `<p class="win">Cashed out at ${m.toFixed(2)}× — you won ${fmt(won)}!</p><p>Balance: <b>${fmt(balance)}</b></p>`;
  $('minesStartBtn').disabled = false;
  $('minesCashBtn').disabled = true;
}
function modalDice() {
  betChoice = null;
  openModal(`<h3>Dice Over / Under · Demo</h3>${balLine()}${stakeRow()}
    <div class="choice-row">
      <button class="btn choice" data-pick="over">Over 50 · pays 1.9×</button>
      <button class="btn choice" data-pick="under">Under 50 · pays 1.9×</button>
    </div>
    <p class="modal-note">Roll is 1–100. Exactly 50 = push (stake back).</p>
    <div class="modal-actions"><button class="btn primary big" id="playBtn">Roll 1–100</button></div>
    <div id="gameResult" class="game-result"></div>`);
}
function playDice() {
  if (!betChoice) return needChoice('First pick Over 50 or Under 50.');
  if (betAmt > balance) return needBalance();
  const roll = 1 + rand(100);
  const r = diceResolve(betChoice, roll);
  setBalance(balance - betAmt);
  if (r.push) {
    setBalance(balance + betAmt);
    $('gameResult').innerHTML = `<p>Rolled <b>${roll}</b> — exactly 50, push. Stake returned.</p><p>Balance: <b>${fmt(balance)}</b></p>`;
    return;
  }
  const won = r.mult > 0 ? settle(betAmt, r.mult) : 0;
  $('gameResult').innerHTML = `<p>Rolled <b>${roll}</b></p>
    <p class="${r.win ? 'win' : 'lose'}">${r.win ? `You won ${fmt(won)}!` : 'You lost.'}</p>
    <p>Balance: <b>${fmt(balance)}</b></p>`;
}
function modalBaccarat() {
  betChoice = null;
  openModal(`<h3>Baccarat — Cards · Demo</h3>${balLine()}${stakeRow()}
    <div class="choice-row">
      <button class="btn choice" data-pick="player">Player · pays 1.95×</button>
      <button class="btn choice" data-pick="banker">Banker · pays 1.95×</button>
      <button class="btn choice" data-pick="tie">Tie · pays 8×</button>
    </div>
    <p class="modal-note">Closest to 9 wins. Standard third-card rule applies.</p>
    <div class="modal-actions"><button class="btn primary big" id="playBtn">Deal</button></div>
    <div id="gameResult" class="game-result"></div>`);
}
function playBaccarat() {
  if (!betChoice) return needChoice('First pick Player, Banker or Tie.');
  if (betAmt > balance) return needBalance();
  const r = baccaratResolve(betChoice);
  setBalance(balance - betAmt);
  const won = r.mult > 0 ? settle(betAmt, r.mult) : 0;
  const hand = (cards) => cards.map(cardHtml).join('');
  $('gameResult').innerHTML = `<p>Player ${hand(r.player)} = <b>${r.pTot}</b></p>
    <p>Banker ${hand(r.banker)} = <b>${r.bTot}</b></p>
    <p class="${r.win ? 'win' : 'lose'}">${r.winner === 'tie' ? 'Tie!' : (r.winner === 'player' ? 'Player' : 'Banker') + ' wins. '}${r.win ? `You won ${fmt(won)}!` : 'You lost.'}</p>
    <p>Balance: <b>${fmt(balance)}</b></p>`;
}
let bjState = null;
function modalBlackjack() {
  betChoice = null; bjState = null;
  openModal(`<h3>Blackjack — Cards · Demo</h3>${balLine()}${stakeRow()}
    <p class="modal-note">Beat the dealer to 21. Blackjack pays 2.5×, a normal win pays 2×. Dealer hits to 17.</p>
    <div class="modal-actions"><button class="btn primary big" id="bjDealBtn">Deal</button>
    <button class="btn big" id="bjHitBtn" disabled>Hit</button>
    <button class="btn big" id="bjStandBtn" disabled>Stand</button></div>
    <div id="gameResult" class="game-result"></div>`);
}
function bjRender(msg) {
  const p = bjState.player.map(cardHtml).join('');
  const d = bjState.dealer.map((c, i) => (i === 1 && !bjState.revealed ? '<span class="card">?</span>' : cardHtml(c))).join('');
  const dv = bjState.revealed ? bjValue(bjState.dealer) : bjValue([bjState.dealer[0]]);
  $('gameResult').innerHTML = `<p>Dealer: ${d} ${bjState.revealed ? '= <b>' + dv + '</b>' : '(one hidden)'}</p>
    <p>You: ${p} = <b>${bjValue(bjState.player)}</b></p>${msg || ''}<p>Balance: <b>${fmt(balance)}</b></p>`;
}
function bjDeal() {
  if (betAmt > balance) return needBalance();
  if (bjState && !bjState.done) return;
  setBalance(balance - betAmt);
  const deck = newDeck();
  bjState = { stake: betAmt, deck, player: [deck.pop(), deck.pop()], dealer: [deck.pop(), deck.pop()], revealed: false, done: false };
  $('bjDealBtn').disabled = true;
  $('bjHitBtn').disabled = false;
  $('bjStandBtn').disabled = false;
  if (bjIsBlackjack(bjState.player)) {
    bjState.revealed = true;
    if (bjIsBlackjack(bjState.dealer)) {
      setBalance(balance + bjState.stake);
      bjState.done = true;
      bjRender('<p class="lose">Both have Blackjack — push. Stake returned.</p>');
    } else {
      const won = settle(bjState.stake, 2.5);
      bjState.done = true;
      bjRender(`<p class="win">Blackjack! You won ${fmt(won)}!</p>`);
    }
    $('bjDealBtn').disabled = false;
    $('bjHitBtn').disabled = true;
    $('bjStandBtn').disabled = true;
    return;
  }
  if (bjIsBlackjack(bjState.dealer)) {
    bjState.revealed = true;
    bjState.done = true;
    bjRender('<p class="lose">Dealer has Blackjack — you lost.</p>');
    $('bjDealBtn').disabled = false;
    $('bjHitBtn').disabled = true;
    $('bjStandBtn').disabled = true;
    return;
  }
  bjRender('');
}
function bjHit() {
  if (!bjState || bjState.done) return;
  bjState.player.push(bjState.deck.pop());
  const v = bjValue(bjState.player);
  if (v > 21) {
    bjState.revealed = true;
    bjState.done = true;
    bjRender(`<p class="lose">Bust (${v}) — you lost ${bjState.stake}.</p>`);
    $('bjDealBtn').disabled = false;
    $('bjHitBtn').disabled = true;
    $('bjStandBtn').disabled = true;
  } else if (v === 21) {
    bjStand();
  } else {
    bjRender('');
  }
}
function bjStand() {
  if (!bjState || bjState.done) return;
  bjState.revealed = true;
  while (bjValue(bjState.dealer) < 17) bjState.dealer.push(bjState.deck.pop());
  const pv = bjValue(bjState.player), dv = bjValue(bjState.dealer);
  let msg;
  if (dv > 21) {
    const won = settle(bjState.stake, 2);
    msg = `<p class="win">Dealer busts (${dv}) — you won ${fmt(won)}!</p>`;
  } else if (pv > dv) {
    const won = settle(bjState.stake, 2);
    msg = `<p class="win">You win ${pv} vs ${dv} — you won ${fmt(won)}!</p>`;
  } else if (pv < dv) {
    msg = `<p class="lose">Dealer wins ${dv} vs ${pv} — you lost.</p>`;
  } else {
    setBalance(balance + bjState.stake);
    msg = `<p class="lose">Push (${pv} vs ${dv}) — stake returned.</p>`;
  }
  bjState.done = true;
  bjRender(msg);
  $('bjDealBtn').disabled = false;
  $('bjHitBtn').disabled = true;
  $('bjStandBtn').disabled = true;
}
function modalSlots() {
  betChoice = null;
  openModal(`<h3>Slots — 3 Reels · Demo</h3>${balLine()}${stakeRow()}
    <p class="modal-note">Three 7s pay 20×, three 💎 pay 15×, three ⭐ pay 10×, three 🔔 pay 8×, three 🍒/🍋 pay 5×, any pair pays 2×.</p>
    <div class="modal-actions"><button class="btn primary big" id="playBtn">Spin</button></div>
    <div id="gameResult" class="game-result"></div>`);
}
function playSlots() {
  if (betAmt > balance) return needBalance();
  const reels = slotSpin();
  const r = slotsResolve(reels);
  setBalance(balance - betAmt);
  const won = r.mult > 0 ? settle(betAmt, r.mult) : 0;
  $('gameResult').innerHTML = `<div class="slots-reels"><span>${reels[0]}</span><span>${reels[1]}</span><span>${reels[2]}</span></div>
    <p class="${r.win ? 'win' : 'lose'}">${r.label} ${r.win ? `You won ${fmt(won)}!` : 'You lost.'}</p>
    <p>Balance: <b>${fmt(balance)}</b></p>`;
}
let wheelTimer = null;
function modalWheel() {
  betChoice = null;
  if (wheelTimer) { clearInterval(wheelTimer); wheelTimer = null; }
  openModal(`<h3>Wheel of Fortune — Demo</h3>${balLine()}${stakeRow()}
    <p class="modal-note">Spin the wheel — land on a multiplier. 0× means you lose the stake. Top prize 10×.</p>
    <div class="crash-box"><div class="crash-mult" id="wheelMult">◉</div>
    <p id="wheelMsg" class="modal-note">Press Spin.</p></div>
    <div class="modal-actions"><button class="btn primary big" id="playBtn">Spin the Wheel</button></div>
    <div id="gameResult" class="game-result"></div>`);
}
function playWheel() {
  if (betAmt > balance) return needBalance();
  if (wheelTimer) return;
  setBalance(balance - betAmt);
  const result = wheelResolve();
  const el = $('wheelMult'), msg = $('wheelMsg');
  let ticks = 0;
  wheelTimer = setInterval(() => {
    ticks += 1;
    if (el) el.textContent = (Math.random() * 10).toFixed(1) + '×';
    if (ticks >= 14) {
      clearInterval(wheelTimer); wheelTimer = null;
      const won = result.mult > 0 ? settle(betAmt, result.mult) : 0;
      if (el) el.textContent = result.seg + '×';
      if (msg) msg.textContent = result.win ? `Landed on ${result.seg}×!` : 'Landed on 0×.';
      $('gameResult').innerHTML = `<p class="${result.win ? 'win' : 'lose'}">${result.win ? `You won ${fmt(won)}!` : 'You lost.'}</p><p>Balance: <b>${fmt(balance)}</b></p>`;
    }
  }, 90);
}

// ---- casino grid + open game -----------------------------------------------
function renderCasino() {
  $('casinoGrid').innerHTML = SITE.games.map((g) => {
    const d = GAME_DEFS[g];
    return `<div class="casino-tile" data-game="${g}">
      <span class="tile-glyph">${d.glyph}</span>
      <span class="tile-name">${d.name}</span>
      <span class="tile-tag">${d.tag} · Playable demo</span>
    </div>`;
  }).join('');
  document.querySelectorAll('.casino-tile').forEach((el) =>
    el.addEventListener('click', () => openGame(el.dataset.game)));
}
function openGame(key) {
  if (key === 'lucky7') modalLucky7();
  else if (key === 'dragontiger') modalDragonTiger();
  else if (key === 'andar-bahar') modalAndarBahar();
  else if (key === 'teen-patti') modalTeenPatti();
  else if (key === 'roulette') modalRoulette();
  else if (key === 'crash') modalCrash();
  else if (key === 'mines') modalMines();
  else if (key === 'dice') modalDice();
  else if (key === 'baccarat') modalBaccarat();
  else if (key === 'blackjack') modalBlackjack();
  else if (key === 'slots') modalSlots();
  else if (key === 'wheel') modalWheel();
}

// ---- events -----------------------------------------------------------------
$('gamesBody').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-outcome]');
  if (!btn) return;
  const ev = lastEvents.find((x) => String(x.id) === btn.dataset.id);
  if (ev && ev.odds?.[btn.dataset.outcome] != null) openSlip(ev, btn.dataset.outcome);
});
$('slipBody').addEventListener('click', (e) => {
  const chip = e.target.closest('[data-stake]');
  if (chip) {
    slipStake = parseInt(chip.dataset.stake, 10);
    document.querySelectorAll('[data-stake]').forEach((b) => b.classList.toggle('sel', parseInt(b.dataset.stake, 10) === slipStake));
    const inp = $('slipStakeInput');
    if (inp) inp.value = slipStake;
    refreshSlipPayout();
    return;
  }
  if (e.target.id === 'placeBetBtn') placeBet();
});
$('slipBody').addEventListener('input', (e) => {
  if (e.target.id === 'slipStakeInput') {
    slipStake = parseInt(e.target.value, 10) || 0;
    document.querySelectorAll('[data-stake]').forEach((b) => b.classList.toggle('sel', parseInt(b.dataset.stake, 10) === slipStake));
    refreshSlipPayout();
  }
});
$('myBetsBtn').addEventListener('click', () => {
  renderMyBets();
  $('myBetsPanel').hidden = false;
  $('betSlip').hidden = true;
});
$('myBetsBody').addEventListener('click', (e) => {
  const c = e.target.closest('[data-cancel]');
  if (c) cancelBet(c.dataset.cancel);
});
$('resetBtn').addEventListener('click', () => {
  setBalance(1500);
  myBets = [];
  saveBets();
  renderMyBets();
});
document.querySelectorAll('[data-close]').forEach((b) =>
  b.addEventListener('click', () => { $(b.dataset.close).hidden = true; }));
$('modalClose').addEventListener('click', closeModal);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });
$('gameModal').addEventListener('click', (e) => { if (e.target.id === 'gameModal') closeModal(); });
$('modalBody').addEventListener('click', (e) => {
  const amt = e.target.closest('[data-amt]');
  if (amt) {
    betAmt = parseInt(amt.dataset.amt, 10);
    document.querySelectorAll('[data-amt]').forEach((b) => b.classList.toggle('sel', parseInt(b.dataset.amt, 10) === betAmt));
    return;
  }
  const pick = e.target.closest('[data-pick]');
  if (pick) {
    betChoice = pick.dataset.pick;
    document.querySelectorAll('[data-pick]').forEach((b) => b.classList.toggle('sel', b === pick));
    return;
  }
  const num = e.target.closest('[data-num]');
  if (num) {
    betChoice = parseInt(num.dataset.num, 10);
    document.querySelectorAll('[data-num]').forEach((b) => b.classList.toggle('sel', b === num));
    document.querySelectorAll('[data-pick]').forEach((b) => b.classList.remove('sel'));
    return;
  }
  const cell = e.target.closest('[data-cell]');
  if (cell) { clickMineCell(+cell.dataset.cell); return; }
  if (e.target.id === 'playBtn') {
    const title = ($('modalBody').querySelector('h3') || {}).textContent || '';
    if (title.includes('Lucky 7')) playLucky7();
    else if (title.includes('Dragon Tiger')) playDragonTiger();
    else if (title.includes('Andar Bahar')) playAndarBahar();
    else if (title.includes('Teen Patti')) playTeenPatti();
    else if (title.includes('Roulette')) playRoulette();
    else if (title.includes('Dice')) playDice();
    else if (title.includes('Baccarat')) playBaccarat();
    else if (title.includes('Slots')) playSlots();
    else if (title.includes('Wheel of Fortune')) playWheel();
    return;
  }
  if (e.target.id === 'bjDealBtn') bjDeal();
  if (e.target.id === 'bjHitBtn') bjHit();
  if (e.target.id === 'bjStandBtn') bjStand();
  if (e.target.id === 'crashStartBtn') startCrash();
  if (e.target.id === 'crashCashBtn') endCrash(true);
  if (e.target.id === 'minesStartBtn') startMines();
  if (e.target.id === 'minesCashBtn') cashMines();
});
document.querySelectorAll('#mainMenu button').forEach((b) =>
  b.addEventListener('click', () => {
    if (b.dataset.goto === 'casino') { $('casinoSection').scrollIntoView({ behavior: 'smooth' }); return; }
    currentSport = b.dataset.sport;
    document.querySelectorAll('#mainMenu button').forEach((x) => x.classList.toggle('active', x === b));
    renderSportsList();
    renderGames(lastEvents);
  }));
$('searchInput').addEventListener('input', (e) => {
  searchTerm = e.target.value;
  renderGames(lastEvents);
});

// ---- self-test (?selftest=1) -----------------------------------------------
// Runs scripted checks and writes SELFTEST PASS/FAIL into #selftest + title.
// Used by headless verification; not shown to normal visitors.
// ---- UI play-through (?selftest=1, phase 2) ---------------------------------
// Drives every game through the REAL modal buttons (DOM clicks), the way a
// player would: open the game, pick, play, and confirm a result renders and
// the demo balance moves consistently with that result. This catches UI
// wiring bugs the pure-logic checks cannot (wrong button id, missing handler).
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function clickEl(sel) {
  const el = document.querySelector(sel);
  if (!el) throw new Error('missing element: ' + sel);
  el.click();
  return el;
}
function uiBalanceOk(before, text) {
  const t = (text || '').toLowerCase();
  if (/push|returned/.test(t)) return balance === before; // stake refunded
  if (/won/.test(t)) return balance > before - 50; // winnings credited
  if (/lost|bust|boom|crashed/.test(t)) return balance === before - 50; // lost stake
  return false;
}
async function uiPlaythrough() {
  const lines = [];
  const ok = (name, cond) => lines.push((cond ? 'PASS' : 'FAIL') + ' UI ' + name);
  // pick buttons per game (first choice in each modal)
  const PICK = {
    'lucky7': '[data-pick="seven"]', 'dragontiger': '[data-pick="dragon"]',
    'andar-bahar': '[data-pick="andar"]', 'teen-patti': '[data-pick="player"]',
    'roulette': '[data-pick="red"]', 'dice': '[data-pick="over"]',
    'baccarat': '[data-pick="player"]',
  };
  for (const g of SITE.games) {
    setBalance(1500);
    const before = balance;
    try {
      betAmt = 50;
      openGame(g);
      if ($('gameModal').hidden) throw new Error('modal did not open');
      let resultText = '';
      if (g === 'crash') {
        clickEl('#crashStartBtn');
        if (crashState) crashState.point = 5; // keep it alive for the test
        await sleep(500);
        clickEl('#crashCashBtn');
        resultText = ($('gameResult') || {}).textContent || '';
      } else if (g === 'mines') {
        clickEl('#minesStartBtn');
        const safeIdx = Array.from({ length: 25 }, (_, i) => i).find((i) => !minesState.mines.includes(i));
        clickEl(`[data-cell="${safeIdx}"]`);
        clickEl('#minesCashBtn');
        resultText = ($('gameResult') || {}).textContent || '';
      } else if (g === 'blackjack') {
        clickEl('#bjDealBtn');
        if (bjState && !bjState.done) clickEl('#bjStandBtn');
        resultText = ($('gameResult') || {}).textContent || '';
      } else if (g === 'wheel') {
        clickEl('#playBtn');
        await sleep(1800); // 14 ticks x 90ms spin
        resultText = ($('gameResult') || {}).textContent || '';
      } else {
        if (PICK[g]) clickEl(PICK[g]); // slots has no pick — just Spin
        clickEl('#playBtn');
        resultText = ($('gameResult') || {}).textContent || '';
      }
      const rendered = resultText.trim().length > 10;
      ok(g + ' plays via UI + result renders + balance consistent',
        rendered && uiBalanceOk(before, resultText));
      if (!rendered) lines.push('  -> result was: ' + JSON.stringify(resultText));
      if (rendered && !uiBalanceOk(before, resultText)) lines.push('  -> balance ' + before + ' -> ' + balance + ' for: ' + JSON.stringify(resultText.slice(0, 120)));
    } catch (err) {
      ok(g + ' plays via UI (exception: ' + err.message + ')', false);
    }
    closeModal();
    setBalance(1500);
  }
  return lines;
}

async function selfTest() {
  const lines = [];
  const ok = (name, cond) => lines.push((cond ? 'PASS' : 'FAIL') + ' ' + name);
  try {
    // balance starts at 1500 (fresh key per path; reset first for determinism)
    setBalance(1500);
    ok('balance starts 1500', balance === 1500);
    // sports table renders (demo or live)
    ok('sports rows rendered', document.querySelectorAll('#gamesBody tr').length >= 4);
    ok('casino tiles = ' + SITE.games.length, document.querySelectorAll('.casino-tile').length === SITE.games.length);
    // sports bet: place + cancel = full refund
    const ev = lastEvents.find((e) => e.odds && e.odds.home != null);
    if (ev) {
      const before = balance;
      openSlip(ev, 'home');
      slipStake = 50;
      placeBet();
      ok('sports bet deducts stake', balance === before - 50 && myBets.length === 1);
      cancelBet(myBets[0].id);
      ok('cancel refunds stake', balance === before && myBets.length === 0);
      $('betSlip').hidden = true;
    } else {
      ok('sports bet (no odds event found)', false);
    }
    // game engines: each assigned game resolves and the balance math is exact
    for (const g of SITE.games) {
      const before = balance;
      let played = false, exact = false;
      if (g === 'lucky7') {
        const r = lucky7Resolve('seven', 3, 4); // total 7 -> 4x
        setBalance(balance - 50); if (r.mult > 0) setBalance(balance + 50 * r.mult);
        played = true; exact = balance === before - 50 + 200;
      } else if (g === 'dragontiger') {
        const r = dragonTigerResolve('dragon', { value: 14, rank: 'A', suit: '♠' }, { value: 2, rank: '2', suit: '♥' });
        setBalance(balance - 50); if (r.mult > 0) setBalance(balance + 50 * r.mult);
        played = true; exact = r.mult === 1.8 && balance === before - 50 + 90;
      } else if (g === 'andar-bahar') {
        const r = andarBaharResolve('andar');
        setBalance(balance - 50); if (r.mult > 0) setBalance(balance + 50 * r.mult);
        played = true; exact = (r.winner === 'andar') === (r.mult > 0) && balance === before - 50 + (r.mult > 0 ? 95 : 0);
      } else if (g === 'teen-patti') {
        const r = teenPattiResolve('player');
        setBalance(balance - 50); if (r.mult > 0) setBalance(balance + 50 * r.mult);
        if (r.winner === 'tie') setBalance(balance + 50);
        played = true; exact = (r.winner === 'tie' && balance === before) || (r.mult > 0 && balance === before - 50 + 95) || (r.mult === 0 && balance === before - 50);
      } else if (g === 'roulette') {
        const r = rouletteResolve('red');
        setBalance(balance - 50); if (r.mult > 0) setBalance(balance + 50 * r.mult);
        played = true; exact = (r.mult === 2 && balance === before - 50 + 100) || (r.mult === 0 && balance === before - 50);
      } else if (g === 'crash') {
        const point = crashPoint();
        const r = crashResolve(50, 1.5, point);
        setBalance(balance - 50); if (r.win) setBalance(balance + 50 * r.mult);
        played = true; exact = point >= 1 && ((r.win && balance === before - 50 + 75) || (!r.win && balance === before - 50));
      } else if (g === 'mines') {
        const mines = minesPlace(new Set(), 0);
        const m1 = minesMultiplier(1), m2 = minesMultiplier(2);
        setBalance(balance - 50); setBalance(balance + 50 * m1);
        played = true; exact = mines.length === 5 && m2 > m1 && m1 > 1;
      } else if (g === 'dice') {
        const r = diceResolve('over', 75);
        setBalance(balance - 50); if (r.mult > 0) setBalance(balance + 50 * r.mult); if (r.push) setBalance(balance + 50);
        played = true; exact = r.mult === 1.9 && balance === before - 50 + 95;
      } else if (g === 'baccarat') {
        // fixed hands: Player 9 (natural) vs Banker 7 -> player wins 1.95x
        const pv = baccValue([{ value: 9 }, { value: 10 }]); // 9 + 0 = 9
        const bv = baccValue([{ value: 7 }, { value: 10 }]); // 7 + 0 = 7
        const r = baccaratResolve('player');
        setBalance(balance - 50); if (r.mult > 0) setBalance(balance + 50 * r.mult);
        played = true; exact = pv === 9 && bv === 7 && [0, 1.95, 8].includes(r.mult) &&
          balance === before - 50 + (r.mult > 0 ? 50 * r.mult : 0);
      } else if (g === 'blackjack') {
        const v21 = bjValue([{ value: 14 }, { value: 13 }]); // A + K = 21
        const vSoft = bjValue([{ value: 14 }, { value: 6 }, { value: 10 }]); // A+6+10 = 17 (soft)
        const vBust = bjValue([{ value: 10 }, { value: 9 }, { value: 5 }]); // 24
        const deck = newDeck();
        const r = blackjackStandRound(deck.slice());
        setBalance(balance - 50); if (r.mult > 0) setBalance(balance + 50 * r.mult); if (r.outcome === 'push') setBalance(balance + 50);
        played = true; exact = v21 === 21 && vSoft === 17 && vBust === 24 && ['win', 'lose', 'push', 'blackjack'].includes(r.outcome) &&
          balance === before - 50 + (r.mult > 0 ? 50 * r.mult : 0) + (r.outcome === 'push' ? 50 : 0);
      } else if (g === 'slots') {
        const r1 = slotsResolve(['7', '7', '7']);
        const r2 = slotsResolve(['🍒', '🍒', '🍋']);
        const r3 = slotsResolve(['🍒', '🍋', '⭐']);
        const spin = slotSpin();
        setBalance(balance - 50); if (r1.mult > 0) setBalance(balance + 50 * r1.mult);
        played = true; exact = r1.mult === 20 && r2.mult === 2 && r3.mult === 0 && spin.length === 3 &&
          balance === before - 50 + 1000;
      } else if (g === 'wheel') {
        const r = wheelResolve();
        setBalance(balance - 50); if (r.mult > 0) setBalance(balance + 50 * r.mult);
        played = true; exact = WHEEL_SEGMENTS.includes(r.seg) && r.mult === r.seg &&
          balance === before - 50 + (r.mult > 0 ? 50 * r.mult : 0);
      }
      ok('game ' + g + ' resolves + balance exact', played && exact);
      setBalance(1500); // reset between games for determinism
    }
    ok('balance resettable to 1500', balance === 1500);
    // Phase 2: drive every game through the real UI (DOM clicks).
    const uiLines = await uiPlaythrough();
    lines.push(...uiLines);
  } catch (err) {
    lines.push('FAIL exception: ' + err.message);
  }
  const pass = lines.every((l) => l.startsWith('PASS'));
  const text = 'SELFTEST ' + (pass ? 'PASS' : 'FAIL') + '\n' + lines.join('\n');
  const el = $('selftest');
  el.hidden = false;
  el.textContent = text;
  document.title = 'SELFTEST ' + (pass ? 'PASS' : 'FAIL');
}

// ---- init -------------------------------------------------------------------
function init() {
  document.title = SITE.name + ' — Free-Play Sports & Casino Demo';
  const logo = $('siteLogo');
  if (logo) {
    const words = SITE.name.split(' ');
    logo.innerHTML = esc(words[0]) + (words.length > 1 ? '<span>' + esc(words.slice(1).join('')) + '</span>' : '');
  }
  loadBalance();
  setBalance(balance);
  saveBets();
  renderMyBets();
  renderSportsList();
  renderCasino();
  loadGames().then(() => {
    renderSportsList();
    if (new URLSearchParams(location.search).get('selftest') === '1') {
      setTimeout(() => { selfTest().catch((e) => { document.title = 'SELFTEST FAIL'; const el = $('selftest'); if (el) { el.hidden = false; el.textContent += '\nFAIL async: ' + e.message; } }); }, 300);
    }
  });
}
init();
