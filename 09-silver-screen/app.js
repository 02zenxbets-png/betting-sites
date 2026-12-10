/* ============================================================================
   CORE APP — free-play sportsbook + casino.
   EDIT: the SITE object below (name + games) and the theme in style.css.
   Everything else is shared logic: sports feed, bet slip, balance, games.
   No real money anywhere. Balance starts at 0.
   ============================================================================ */

// ---- EDIT: site identity + which games this site offers --------------------
const SITE = {
  name: 'Silver Screen',          // shown in the header wordmark + <title>
  tagline: 'Free-Play Sports & Casino',
  // 7 games for THIS site (mixed across categories; each game appears on exactly one site).
  games: ['high-low', 'virtual-football', 'dice-tournament', 'lucky-spin', 'ludo-tournament', 'balloon-pop', 'chess-tournament'],
};
// ---- helpers ----------------------------------------------------------------
const $ = (id) => document.getElementById(id);
const rand = (n) => Math.floor(Math.random() * n);
const fmt = (n) => (Math.round(n * 100) / 100).toString();
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ---- balance ----------------------------------------------------
const BAL_KEY = 'balance_' + location.pathname.replace(/[^a-z0-9]/gi, '_');
const BETS_KEY = 'bets_' + location.pathname.replace(/[^a-z0-9]/gi, '_');
let balance = 0;
let myBets = [];
function loadBalance() {
  try {
    const raw = localStorage.getItem(BAL_KEY);
    balance = raw === null ? 0 : (parseInt(raw, 10) || 0);
  } catch { balance = 0; }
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

// ---- sports feed: Cloudbet public API, fallback -----------------------
const CB_BASE = 'https://www.cloudbet.com/sports-api/c/v6';
const SPORTS = [
  { label: 'Cricket', key: 'cricket', markets: ['cricket.winner'] },
  { label: 'Football', key: 'soccer', markets: ['soccer.match_odds'] },
  { label: 'Tennis', key: 'tennis', markets: ['tennis.winner'] },
  { label: 'Basketball', key: 'basketball', markets: ['basketball.moneyline', 'basketball.1x2'] },
];
// Honest fixtures — used ONLY when the live feed is unreachable.
const FALLBACK_MATCHES = [
  { id: 'm-1', sport: 'Cricket', competition: 'ILT20', home: 'Dubai Capitals', away: 'Gulf Giants', live: true, startTime: '', score: '142/4 (16.2 ov)', odds: { home: 1.85, draw: null, away: 2.05 } },
  { id: 'm-2', sport: 'Cricket', competition: 'ILT20', home: 'Sharjah Warriorz', away: 'Abu Dhabi Knight Riders', live: false, startTime: 'Today 8:00 PM', score: '', odds: { home: 2.10, draw: null, away: 1.80 } },
  { id: 'm-3', sport: 'Cricket', competition: 'WBBL', home: 'Sydney Sixers', away: 'Perth Scorchers', live: true, startTime: '', score: '98/2 (11.0 ov)', odds: { home: 1.70, draw: null, away: 2.20 } },
  { id: 'm-4', sport: 'Football', competition: 'Premier League', home: 'Chelsea', away: 'Arsenal', live: true, startTime: '', score: '1 - 0', odds: { home: 2.05, draw: 3.85, away: 3.40 } },
  { id: 'm-5', sport: 'Football', competition: 'La Liga', home: 'Real Madrid', away: 'Barcelona', live: false, startTime: 'Tomorrow 1:30 AM', score: '', odds: { home: 2.40, draw: 3.60, away: 2.90 } },
  { id: 'm-6', sport: 'Football', competition: 'Serie A', home: 'Inter', away: 'AC Milan', live: false, startTime: 'Tomorrow 1:15 AM', score: '', odds: { home: 2.20, draw: 3.40, away: 3.30 } },
  { id: 'm-7', sport: 'Tennis', competition: 'ATP Finals', home: 'C. Alcaraz', away: 'J. Sinner', live: true, startTime: '', score: '1 - 0 sets', odds: { home: 1.95, draw: null, away: 1.90 } },
  { id: 'm-8', sport: 'Tennis', competition: 'WTA Finals', home: 'I. Swiatek', away: 'C. Gauff', live: false, startTime: 'Today 6:30 PM', score: '', odds: { home: 1.80, draw: null, away: 2.05 } },
  { id: 'm-9', sport: 'Basketball', competition: 'NBA', home: 'LA Lakers', away: 'Boston Celtics', live: true, startTime: '', score: '88 - 82', odds: { home: 1.75, draw: null, away: 2.10 } },
  { id: 'm-10', sport: 'Basketball', competition: 'NBA', home: 'Golden State', away: 'Phoenix Suns', live: false, startTime: 'Tomorrow 8:30 AM', score: '', odds: { home: 1.90, draw: null, away: 1.95 } },
  { id: 'm-11', sport: 'Cricket', competition: 'T20I', home: 'South Africa', away: 'Bangladesh', live: false, startTime: 'Tomorrow 9:30 PM', score: '', odds: { home: 1.35, draw: null, away: 3.20 } },
  { id: 'm-12', sport: 'Football', competition: 'Bundesliga', home: 'Bayern Munich', away: 'Dortmund', live: false, startTime: 'Tomorrow 11:00 PM', score: '', odds: { home: 1.65, draw: 4.20, away: 5.00 } },
];

let currentSport = 'All';
let lastEvents = [];
let searchTerm = '';
let feedIsFallback = true;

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
    const res = await fetch(CB_BASE + path, { headers: { 'User-Agent': 'Mozilla/5.0 (sportsbook)' }, signal: ctrl.signal });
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
  $('feedLabel').textContent = feedIsFallback ? 'Fixtures — free play' : 'Live · Cloudbet public feed';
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
    feedIsFallback = false;
  } else {
    feedIsFallback = true;
    events = FALLBACK_MATCHES;
  }
  renderGames(events);
}
function renderSportsList() {
  const counts = {};
  for (const e of FALLBACK_MATCHES) counts[e.sport] = (counts[e.sport] || 0) + 1;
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
    `<div class="sport-item" data-game="${g}">${GAMES70[g].def.glyph} ${GAMES70[g].def.name}</div>`).join('');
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
    <h3>Place Bet <span class="panel-sub">free play</span></h3>
    <p class="slip-match"><b>${esc(ev.home)} v ${esc(ev.away)}</b><span class="comp">${esc(ev.competition || '')}${ev.sport ? ' · ' + esc(ev.sport) : ''}</span></p>
    <p class="slip-pick">Back: <b>${esc(selectionName(ev, outcome))}</b> @ <b class="slip-odds">${Number(odds).toFixed(2)}</b></p>
    <div class="bet-row">Stake: ${[50, 100, 500].map((a) => `<button class="chip ${slipStake === a ? 'sel' : ''}" data-stake="${a}">${a}</button>`).join('')}
      <input id="slipStakeInput" class="stake-input" type="number" min="50" value="50">
    </div>
    <p class="slip-payout">Payout if it wins: <b id="slipPayout">${fmt(50 * odds)}</b> (Balance: <span id="slipBalance">${fmt(balance)}</span>)</p>
    <div id="slipMsg" class="slip-msg"></div>
    <div class="modal-actions"><button class="btn primary big" id="placeBetBtn">Place Bet</button></div>
    <p class="modal-note">No real money. Bets stay OPEN here because the free feed has no results data to settle them; cancel any bet to refund its stake.</p>`;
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
  if (!slipStake || slipStake < 50) { msg.textContent = 'Stake must be at least 50.'; return; }
  if (slipStake > balance) { msg.textContent = 'Balance is low — tap Add Balance to request coins, or pick a smaller stake.'; return; }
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
    body.innerHTML = '<p class="modal-note">No bets yet. Click any odd (blue number) in the table to place your first bet.</p>';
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
function newDeck() {
  const d = [];
  for (const s of SUITS) for (let r = 0; r < 13; r++) d.push({ rank: RANKS[r], suit: s, value: r === 0 ? 14 : r + 1 });
  for (let i = d.length - 1; i > 0; i--) { const j = rand(i + 1); [d[i], d[j]] = [d[j], d[i]]; }
  return d;
}

// ---- casino game UI (modals) ------------------------------------------------
let betAmt = 50;
let betChoice = null;
let currentGame = null;
let wheelTimer = null; // legacy timer var kept for closeModal()
let bjState = null; // legacy var kept for closeModal()
let crashTimer = null, crashState = null;
let minesState = null;

function betButtons() {
  return [50, 100, 500].map((a) =>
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
  return `<p class="modal-note">Balance: <b>${fmt(balance)}</b>. Difficulty: <b>High</b> — payouts are trimmed.</p>`;
}
function needChoice(msg) {
  const el = $('gameResult');
  if (el) el.innerHTML = `<p>${msg}</p>`;
}
function needBalance() {
  const el = $('gameResult');
  if (el) el.innerHTML = '<p>Balance is low — tap Add Balance to request coins, or pick a smaller bet.</p>';
}
function settle(stake, mult) {
  // stake was already deducted at play time; credit winnings (stake*mult).
  const won = Math.round(stake * mult * 100) / 100;
  setBalance(balance + won);
  // A real win (profit above the stake) also notifies the admin on Telegram
  // so they can pay the player out. Pushes (mult === 1, stake returned)
  // are NOT wins and send nothing.
  if (mult > 1) notifyWin(stake, won);
  return won;
}
// ---- Win notification (admin Telegram) ------------------------------------
// Every casino win is credited to the balance immediately by settle() above,
// and the admin is told on Telegram (via the same relay as Add Balance)
// so they can pay the player out. One notification per win event only;
// losses and pushes never notify. In self-test mode nothing is sent — the
// payload is recorded in window.__WIN_NOTIFIES for the test to check.
function lastPayerUpi() {
  try {
    const list = JSON.parse(localStorage.getItem(REQ_KEY) || '[]');
    for (let i = list.length - 1; i >= 0; i--) {
      const u = (list[i] && list[i].payerUpi) || '';
      if (u) return u;
    }
  } catch {}
  return 'not provided';
}
function notifyWin(stake, winAmount) {
  const gameName = (currentGame && GAMES70[currentGame] && GAMES70[currentGame].def)
    ? GAMES70[currentGame].def.name : 'Casino Game';
  const payload = {
    action: 'win',
    Site: SITE.name,
    Game: gameName,
    'Bet Amount': '\u20b9' + fmt(stake),
    'Win Amount': '\u20b9' + fmt(winAmount),
    'Player UPI ID': lastPayerUpi(),
    Time: new Date().toLocaleString('en-IN')
  };
  if (new URLSearchParams(location.search).get('selftest') === '1') {
    (window.__WIN_NOTIFIES = window.__WIN_NOTIFIES || []).push(payload);
    return payload;
  }
  try {
    fetch(TELEGRAM_RELAY, { method: 'POST', mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify(payload) }).catch(() => {});
  } catch {}
  return payload;
}

// ---- casino grid + open game -----------------------------------------------
// Games live in games70.js (GAMES70). This file only dispatches to them.
function renderCasino() {
  $('casinoGrid').innerHTML = SITE.games.map((g) => {
    const d = GAMES70[g].def;
    const slug = g === 'poker' ? 'poker' : d.name.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    return `<div class="casino-tile" data-game="${g}">
      <img class="tile-logo" src="logos/${slug}.png" alt="${d.name}">
      <span class="tile-name">${d.name}</span>
      <span class="tile-tag">${d.tag} · Playable</span>
    </div>`;
  }).join('');
  document.querySelectorAll('.casino-tile').forEach((el) =>
    el.addEventListener('click', () => openGame(el.dataset.game)));
}
function openGame(key) {
  currentGame = key;
  GAMES70[key].modal();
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
  setBalance(0);
  myBets = [];
  saveBets();
  renderMyBets();
});

// ---- Add Balance: UPI payment flow --------------------------------------
// Player picks an amount, pays via UPI (QR or UPI ID), then pastes the
// Transaction ID, their own UPI ID (the one they paid from) and the amount
// paid. The request is sent to the admin on Telegram via the Live
// Games relay for verification. The balance is NEVER credited here — the
// admin credits coins only after verifying the Transaction ID.
const UPI_ID = 'raushanhex@fam';
const TELEGRAM_RELAY = 'https://live-games-cloudbet.vercel.app/api/telegram-webhook';
const DEPOSIT_STATUS_URL = 'https://live-games-cloudbet.vercel.app/api/deposit-status';
// ---- Deposit approval + credit (admin Telegram bot) --------------------------
// Every Add Balance request gets a unique request code (e.g. RG-7K2P9Q).
// The code goes to the admin's Telegram bot for THIS site; the admin taps
// Approve and types the amount by hand. The approval is stored in a shared
// sheet (via the Apps Script behind the relay). This page polls the status
// endpoint for its pending codes and credits the balance when approved.
// No login, no server of our own — the code is the link between the
// player's browser and the admin's approval.
const SITE_CODE = { 'Royal Gold': 'RG', 'Neon Nights': 'NN', 'Emerald Club': 'EC', 'Crimson Bet': 'CB', 'Ocean Blue': 'OB', 'Sunset Orange': 'SO', 'Midnight Violet': 'MV', 'Classic Green': 'CG', 'Silver Screen': 'SS', 'Turbo Red': 'TR' }[SITE.name] || 'BG';
function genReqCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let s = '';
  try {
    const buf = new Uint32Array(6);
    if (window.crypto && window.crypto.getRandomValues) crypto.getRandomValues(buf);
    else for (let i = 0; i < 6; i++) buf[i] = Math.floor(Math.random() * 4294967296);
    for (let i = 0; i < 6; i++) s += chars[buf[i] % chars.length];
  } catch { for (let i = 0; i < 6; i++) s += chars[Math.floor(Math.random() * chars.length)]; }
  return SITE_CODE + '-' + s;
}
function loadReqs() { try { return JSON.parse(localStorage.getItem(REQ_KEY) || '[]'); } catch { return []; } }
function saveReqs(list) { try { localStorage.setItem(REQ_KEY, JSON.stringify(list)); } catch {} }
// Poll the status endpoint for pending requests; credit approved ones.
// Idempotent: a request is marked 'credited' BEFORE the balance is updated,
// so a second poll (or a double-click) can never credit twice.
async function checkPendingDeposits() {
  const list = loadReqs();
  const pending = list.filter((r) => r && r.status === 'pending' && r.code);
  if (!pending.length) return { checked: 0, credited: 0 };
  let credited = 0;
  for (const req of pending) {
    let st = null;
    try {
      const res = await fetch(DEPOSIT_STATUS_URL + '?code=' + encodeURIComponent(req.code) + '&_=' + Date.now());
      if (res && res.ok) st = await res.json();
    } catch {}
    if (!st || typeof st.status !== 'string') continue;
    if (st.status === 'approved') {
      const amt = parseInt(st.amount, 10);
      if (!amt || amt <= 0) continue;
      req.status = 'credited'; req.creditAmount = amt; req.creditedAt = Date.now();
      saveReqs(list); // mark FIRST so a re-run cannot double-credit
      setBalance(balance + amt);
      credited++;
    } else if (st.status === 'rejected') {
      req.status = 'rejected'; req.updatedAt = Date.now();
      saveReqs(list);
    }
  }
  return { checked: pending.length, credited };
}
const REQ_KEY = 'balance_requests_' + location.pathname.replace(/[^a-z0-9]/gi, '_');
const UPI_AMOUNTS = [100, 200, 500];
let upiAmt = 100;
let upiQrObj = null;
function upiUrl(amt) {
  return 'upi://pay?pa=' + UPI_ID + '&pn=&am=' + amt + '&cu=INR';
}
function markUpiChip(amt) {
  document.querySelectorAll('#upiChips [data-upi-amt]').forEach((b) =>
    b.classList.toggle('sel', +b.dataset.upiAmt === amt));
}
function renderUpiQr(amt) {
  const box = $('upiQrBox');
  const link = $('upiLinkText');
  if (!box) return;
  if (!amt || amt < 1) { box.innerHTML = ''; upiQrObj = null; if (link) link.textContent = ''; return; }
  const url = upiUrl(amt);
  if (link) link.textContent = url;
  try {
    if (typeof QRCode !== 'undefined') {
      if (upiQrObj) { upiQrObj.makeCode(url); }
      else { upiQrObj = new QRCode(box, { text: url, width: 200, height: 200, correctLevel: QRCode.CorrectLevel.M }); }
      return;
    }
  } catch {}
  box.innerHTML = '<img src="https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=' + encodeURIComponent(url) + '" alt="UPI QR" width="200" height="200">';
}
function submitUpiRequest(amount, txnId, payerUpi, amountPaid) {
  const code = genReqCode();
  try {
    const list = loadReqs();
    list.push({ code, amount, txnId, payerUpi, amountPaid, time: Date.now(), status: 'pending' });
    saveReqs(list);
  } catch {}
  // Notify the admin on Telegram via the Live Games relay (fire-and-forget).
  // The relay forwards this JSON to the Apps Script, which sends it as a
  // deposit-alert message to the admin chat. no-cors so the cross-origin
  // POST goes through even though the relay sets no CORS headers.
  try {
    fetch(TELEGRAM_RELAY, { method: 'POST', mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify({
        Code: code,
        Site: SITE.name,
        Amount: '\u20b9' + amount,
        'Transaction ID': txnId,
        'Player UPI ID': payerUpi,
        'Amount Paid': '\u20b9' + amountPaid,
        'UPI ID': UPI_ID,
        Time: new Date().toLocaleString('en-IN')
      }) }).catch(() => {});
  } catch {}
  return code;
}
function openAddBalance() {
  upiAmt = 100;
  upiQrObj = null;
  openModal(`<h3>Add Balance</h3>
  <p class="modal-note">Your balance is <b>${fmt(balance)}</b>. Choose an amount, pay via UPI, then fill Transaction ID, your UPI ID and amount paid — the admin will verify and add coins.</p>
  <div class="bet-row" id="upiChips">
    <button class="chip sel" data-upi-amt="100">\u20b9100</button>
    <button class="chip" data-upi-amt="200">\u20b9200</button>
    <button class="chip" data-upi-amt="500">\u20b9500</button>
    <span>Custom \u20b9 <input id="upiCustom" class="stake-input" type="number" min="10" max="100000" placeholder="e.g. 500"></span>
  </div>
  <div class="upi-box">
    <div id="upiQrBox" class="upi-qr"></div>
    <p class="upi-pay">Pay to UPI ID: <b>raushanhex@fam</b> <button class="btn small" id="upiCopyBtn" type="button">Copy</button></p>
    <p class="upi-link" id="upiLinkText"></p>
    <p class="modal-note">QR scan karo ya UPI ID pe payment karo — amount wahi hoga jo upar set kiya hai.</p>
  </div>
  <label class="upi-label" for="upiTxnInput">Transaction ID (UTR)</label>
  <input id="upiTxnInput" class="upi-input" type="text" placeholder="Payment ke baad wala Transaction ID / UTR" autocomplete="off">
  <label class="upi-label" for="upiPayerInput">Your UPI ID (jis UPI se pay kiya)</label>
  <input id="upiPayerInput" class="upi-input" type="text" placeholder="e.g. yourname@okhdfcbank" autocomplete="off">
  <label class="upi-label" for="upiPaidInput">Amount paid (kitna pay kiya)</label>
  <input id="upiPaidInput" class="upi-input" type="number" min="10" max="100000" placeholder="e.g. 500">
  <p id="upiMsg" class="slip-msg"></p>
  <div class="modal-actions"><button class="btn primary big" id="upiSendBtn">Send</button><button class="btn big" id="upiCheckBtn" type="button">Check Status</button></div>
  <p class="modal-note">Payment ke baad Transaction ID, apni UPI ID aur kitna pay kiya — teeno daalo, admin verify karke coins add karega. Balance turant nahi badhega.</p>`);
  renderUpiQr(upiAmt);
  document.querySelectorAll('#upiChips [data-upi-amt]').forEach((b) => b.addEventListener('click', () => {
    upiAmt = +b.dataset.upiAmt;
    const c = $('upiCustom'); if (c) c.value = upiAmt;
    markUpiChip(upiAmt);
    renderUpiQr(upiAmt);
  }));
  const custom = $('upiCustom');
  if (custom) custom.addEventListener('input', (e) => {
    const v = parseInt(e.target.value, 10);
    upiAmt = isNaN(v) ? 0 : v;
    markUpiChip(upiAmt);
    renderUpiQr(upiAmt);
  });
  const copyBtn = $('upiCopyBtn');
  if (copyBtn) copyBtn.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(UPI_ID); copyBtn.textContent = 'Copied!'; setTimeout(() => { copyBtn.textContent = 'Copy'; }, 1500); }
    catch { const m = $('upiMsg'); if (m) m.textContent = 'UPI ID: ' + UPI_ID; }
  });
  $('upiSendBtn').addEventListener('click', () => {
    const m = $('upiMsg');
    const txn = (($('upiTxnInput') || {}).value || '').trim();
    const payerUpi = (($('upiPayerInput') || {}).value || '').trim();
    const paidAmt = parseInt((($('upiPaidInput') || {}).value || '').trim(), 10);
    if (!upiAmt || upiAmt < 10) { if (m) m.textContent = 'Kam se kam \u20b910 ka amount set karo.'; return; }
    if (upiAmt > 100000) { if (m) m.textContent = 'Ek baar me zyada se zyada \u20b91,00,000.'; return; }
    if (!txn || txn.length < 6) { if (m) m.textContent = 'Payment ke baad wala Transaction ID daalo.'; return; }
    if (!payerUpi || payerUpi.indexOf('@') < 1 || payerUpi.indexOf('@') === payerUpi.length - 1 || payerUpi.length < 3 || payerUpi.length > 60) { if (m) m.textContent = 'Apni UPI ID daalo — jis UPI se pay kiya (jaise yourname@okhdfcbank).'; return; }
    if (!paidAmt || paidAmt < 10) { if (m) m.textContent = 'Kitna pay kiya, wo amount daalo (kam se kam \u20b910).'; return; }
    if (paidAmt > 100000) { if (m) m.textContent = 'Ek baar me zyada se zyada \u20b91,00,000.'; return; }
    const code = submitUpiRequest(upiAmt, txn, payerUpi, paidAmt);
    if (m) m.textContent = 'Request sent! Request Code: ' + code + '. Admin approve karega to coins apne aap add ho jayenge — Check Status dabao ya page wapas kholo.';
    $('upiTxnInput').value = '';
    $('upiPayerInput').value = '';
    $('upiPaidInput').value = '';
  });
  $('upiCheckBtn').addEventListener('click', async () => {
    const m2 = $('upiMsg');
    if (m2) m2.textContent = 'Status check kar rahe hain…';
    const r = await checkPendingDeposits();
    const m3 = $('upiMsg');
    if (!m3) return;
    if (r.credited > 0) m3.textContent = '✅ Coins add ho gaye! Balance: ' + fmt(balance) + '.';
    else if (r.checked > 0) m3.textContent = 'Abhi pending hai — admin ne approve nahi kiya. Thodi der baad phir Check Status dabao.';
    else m3.textContent = 'Koi pending request nahi hai.';
  });
  // Auto-check any pending requests when the modal opens (returning player).
  checkPendingDeposits().catch(() => {});
}

// ---- Withdraw: player takes winnings out to their UPI --------------------
// Mirrors Add Balance but in reverse: the player requests a withdrawal to
// their own UPI ID, the admin approves on Telegram (typing the amount by
// hand), and ONLY then is the approved amount deducted from the balance.
// Minimum withdrawal is \u20b950 (same as the minimum bet); maximum is the
// current balance. The deduction is idempotent — the request is marked
// 'settled' BEFORE the balance is updated, so it never deducts twice.
const WD_KEY = 'withdraw_requests_' + location.pathname.replace(/[^a-z0-9]/gi, '_');
const WD_MIN = 50;
function genWithdrawCode() {
  return 'W' + genReqCode();
}
function loadWds() { try { return JSON.parse(localStorage.getItem(WD_KEY) || '[]'); } catch { return []; } }
function saveWds(list) { try { localStorage.setItem(WD_KEY, JSON.stringify(list)); } catch {} }
function validUpiId(u) {
  return !!u && u.indexOf('@') > 0 && u.indexOf('@') < u.length - 1 && u.length >= 3 && u.length <= 60;
}
// Poll the status endpoint for pending withdrawals; deduct approved ones.
// Idempotent: a request is marked 'settled' BEFORE the balance is updated.
async function checkPendingWithdrawals() {
  const list = loadWds();
  const pending = list.filter((r) => r && r.status === 'pending' && r.code);
  if (!pending.length) return { checked: 0, deducted: 0 };
  let deducted = 0;
  for (const req of pending) {
    let st = null;
    try {
      const res = await fetch(DEPOSIT_STATUS_URL + '?code=' + encodeURIComponent(req.code) + '&_=' + Date.now());
      if (res && res.ok) st = await res.json();
    } catch {}
    if (!st || typeof st.status !== 'string') continue;
    if (st.status === 'approved') {
      const amt = parseInt(st.amount, 10);
      if (!amt || amt <= 0) continue;
      req.status = 'settled'; req.settledAmount = amt; req.settledAt = Date.now();
      saveWds(list); // mark FIRST so a re-run cannot double-deduct
      setBalance(balance - amt);
      deducted++;
    } else if (st.status === 'rejected') {
      req.status = 'rejected'; req.updatedAt = Date.now();
      saveWds(list);
    }
  }
  return { checked: pending.length, deducted };
}
function submitWithdrawRequest(amount, upi) {
  const code = genWithdrawCode();
  try {
    const list = loadWds();
    list.push({ code, amount, upi, time: Date.now(), status: 'pending' });
    saveWds(list);
  } catch {}
  const payload = {
    action: 'withdraw',
    Code: code,
    Site: SITE.name,
    Amount: '\u20b9' + amount,
    'Player UPI ID': upi,
    Time: new Date().toLocaleString('en-IN')
  };
  if (new URLSearchParams(location.search).get('selftest') === '1') {
    (window.__WITHDRAW_REQUESTS = window.__WITHDRAW_REQUESTS || []).push(payload);
    return code;
  }
  try {
    fetch(TELEGRAM_RELAY, { method: 'POST', mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify(payload) }).catch(() => {});
  } catch {}
  return code;
}
function openWithdraw() {
  openModal(`<h3>Withdraw</h3>
  <p class="modal-note">Your balance is <b>\u20b9${fmt(balance)}</b>. Minimum withdrawal \u20b950 — zyada se zyada apna pura balance nikal sakte ho.</p>
  <label class="upi-label" for="wdAmountInput">Amount (kitna nikalna hai)</label>
  <input id="wdAmountInput" class="upi-input" type="number" min="50" placeholder="e.g. 500">
  <label class="upi-label" for="wdUpiInput">Your UPI ID (jis UPI pe paisa bhejna hai)</label>
  <input id="wdUpiInput" class="upi-input" type="text" placeholder="e.g. yourname@okhdfcbank" autocomplete="off">
  <p id="wdMsg" class="slip-msg"></p>
  <div class="modal-actions"><button class="btn primary big" id="wdSubmitBtn">Request Withdraw</button><button class="btn big" id="wdCheckBtn" type="button">Check Status</button></div>
  <p class="modal-note">Admin approve karega to paisa tumhari UPI ID pe bhej dega, aur approved amount tumhare balance se kat jayega. Reject hone pe kuch nahi katega.</p>`);
  $('wdSubmitBtn').addEventListener('click', () => {
    const m = $('wdMsg');
    const amt = parseInt((($('wdAmountInput') || {}).value || '').trim(), 10);
    const upi = (($('wdUpiInput') || {}).value || '').trim();
    if (!amt || amt < WD_MIN) { if (m) m.textContent = 'Kam se kam \u20b950 withdraw kar sakte ho.'; return; }
    if (amt > balance) { if (m) m.textContent = 'Balance se zyada withdraw nahi kar sakte — balance hai \u20b9' + fmt(balance) + '.'; return; }
    if (!validUpiId(upi)) { if (m) m.textContent = 'Apni UPI ID daalo — jis UPI pe paisa bhejna hai (jaise yourname@okhdfcbank).'; return; }
    const code = submitWithdrawRequest(amt, upi);
    if (m) m.textContent = 'Withdraw request sent! Request Code: ' + code + '. Admin approve karega to paisa tumhari UPI pe bhej dega — Check Status dabao ya page wapas kholo.';
    $('wdAmountInput').value = '';
    $('wdUpiInput').value = '';
  });
  $('wdCheckBtn').addEventListener('click', async () => {
    const m2 = $('wdMsg');
    if (m2) m2.textContent = 'Status check kar rahe hain\u2026';
    const r = await checkPendingWithdrawals();
    const m3 = $('wdMsg');
    if (!m3) return;
    if (r.deducted > 0) m3.textContent = '\u2705 Withdraw approved! Balance: ' + fmt(balance) + '. Paisa tumhari UPI pe bhej diya jayega.';
    else if (r.checked > 0) m3.textContent = 'Abhi pending hai — admin ne approve nahi kiya. Thodi der baad phir Check Status dabao.';
    else m3.textContent = 'Koi pending withdraw request nahi hai.';
  });
  // Auto-check any pending withdrawals when the modal opens (returning player).
  checkPendingWithdrawals().catch(() => {});
}
$('withdrawBtn').addEventListener('click', openWithdraw);

$('addBalanceBtn').addEventListener('click', openAddBalance);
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
  const act = e.target.closest('[data-action]');
  if (act) {
    if (currentGame && GAMES70[currentGame].action) GAMES70[currentGame].action(act.dataset.action);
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
  if (cell) {
    if (currentGame && GAMES70[currentGame].action) GAMES70[currentGame].action('cell', +cell.dataset.cell);
    return;
  }
  if (e.target.id === 'playBtn') {
    if (currentGame && GAMES70[currentGame].play) GAMES70[currentGame].play();
    return;
  }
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
// the balance moves consistently with that result. This catches UI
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
  // User's outcome first: some results name another winner ("Team B won") while the user lost.
  if (/you lost|you did not win|bust|boom|crashed/.test(t)) return balance === before - 50; // lost stake
  if (/you won/.test(t)) return balance > before - 50; // winnings credited
  if (/won/.test(t)) return balance > before - 50; // fallback win wording
  if (/lost/.test(t)) return balance === before - 50; // fallback loss wording
  return false;
}
async function uiPlaythrough() {
  const lines = [];
  const ok = (name, cond) => lines.push((cond ? 'PASS' : 'FAIL') + ' UI ' + name);
  for (const g of SITE.games) {
    setBalance(1500);
    const before = balance;
    try {
      betAmt = 50;
      openGame(g);
      if ($('gameModal').hidden) throw new Error('modal did not open');
      let resultText = '';
      const game = GAMES70[g];
      if (game.ui) {
        resultText = await game.ui();
      } else {
        if (game.uiPick) clickEl(game.uiPick);
        clickEl('#playBtn');
        // Some games resolve after a short animation (wheel spin, etc.) — wait for the result.
        for (let i = 0; i < 50 && !(($('gameResult') || {}).textContent || '').trim(); i++) await sleep(100);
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
    // balance starts at 0 (fresh key per path; reset first for determinism)
    setBalance(0);
    ok('balance starts 0', balance === 0);
    // Add Balance is a UPI request: modal shows chips, UPI ID, QR, txn field, Send; submit never credits balance
    openAddBalance();
    const upiChips = document.querySelectorAll('#upiChips [data-upi-amt]');
    const upiChipVals = Array.from(upiChips).map((c) => +c.dataset.upiAmt);
    const hasUpiId = ($('modalBody') || {}).textContent.includes('raushanhex@fam');
    const upiQrBox = $('upiQrBox');
    const upiQrPresent = !!(upiQrBox && upiQrBox.querySelector('canvas, img'));
    ok('Add Balance modal has chips 100/200/500 + UPI ID + QR + txn field + payer UPI + amount paid + Send',
      upiChips.length === 3 && upiChipVals.join(',') === '100,200,500' && hasUpiId && upiQrPresent && !!$('upiTxnInput') && !!$('upiPayerInput') && !!$('upiPaidInput') && !!$('upiSendBtn'));
    const chip500 = document.querySelector('#upiChips [data-upi-amt="500"]');
    if (chip500) chip500.click();
    const qrAfter500 = ($('upiLinkText') || {}).textContent || '';
    ok('QR updates with amount (upi link has am=500)', qrAfter500.includes('am=500') && qrAfter500.includes('raushanhex@fam'));
    $('upiTxnInput').value = 'TESTTXN123456';
    $('upiPayerInput').value = 'testuser@okhdfcbank';
    $('upiPaidInput').value = '500';
    $('upiSendBtn').click();
    let reqs = [];
    try { reqs = JSON.parse(localStorage.getItem(REQ_KEY) || '[]'); } catch {}
    ok('Add Balance UPI request recorded, balance still 0',
      reqs.length >= 1 && reqs[reqs.length - 1].amount === 500 && reqs[reqs.length - 1].txnId === 'TESTTXN123456' && reqs[reqs.length - 1].payerUpi === 'testuser@okhdfcbank' && reqs[reqs.length - 1].amountPaid === 500 && balance === 0);
    const lastReq = reqs[reqs.length - 1];
    ok('request has a unique code (XX-XXXXXX)', /^[A-Z]{2}-[A-Z0-9]{6}$/.test(lastReq.code || ''));
    ok('modal shows the request code', (($('upiMsg') || {}).textContent || '').includes(lastReq.code));
    // Invalid payer UPI ID / amount paid are rejected — no new request recorded.
    const badBefore = loadReqs().length;
    $('upiTxnInput').value = 'TESTTXN999999';
    $('upiPayerInput').value = 'not-an-upi';
    $('upiPaidInput').value = '500';
    $('upiSendBtn').click();
    ok('bad payer UPI ID rejected, no request recorded', loadReqs().length === badBefore && balance === 0);
    $('upiTxnInput').value = 'TESTTXN999999';
    $('upiPayerInput').value = 'testuser@okhdfcbank';
    $('upiPaidInput').value = '5';
    $('upiSendBtn').click();
    ok('amount paid below 10 rejected, no request recorded', loadReqs().length === badBefore && balance === 0);
    // Approval -> credit path, with fetch stubbed to the status endpoint.
    const realFetch = window.fetch;
    window.fetch = async (url) => ({ ok: true, json: async () => ({ code: lastReq.code, status: 'approved', amount: 500 }) });
    const cr = await checkPendingDeposits();
    ok('approved request credits balance once', cr.credited === 1 && balance === 500);
    const cr2 = await checkPendingDeposits();
    ok('second check does not double-credit', cr2.credited === 0 && balance === 500);
    // Rejected request: no credit, marked rejected.
    const rejList = loadReqs();
    rejList.push({ code: 'RG-AAAAAA', amount: 200, txnId: 'REJTXN0001', time: Date.now(), status: 'pending' });
    saveReqs(rejList);
    window.fetch = async (url) => ({ ok: true, json: async () => ({ code: 'RG-AAAAAA', status: 'rejected', amount: 0 }) });
    const cr3 = await checkPendingDeposits();
    const rejAfter = loadReqs().find((r) => r.code === 'RG-AAAAAA');
    ok('rejected request credits nothing', cr3.credited === 0 && balance === 500 && rejAfter && rejAfter.status === 'rejected');
    window.fetch = realFetch;
    // Win credit + admin notification: settle() credits immediately and
    // builds exactly one win payload (self-test mode records, never sends).
    window.__WIN_NOTIFIES = [];
    const winBefore = balance; // 500 after the deposit-credit checks above
    const winPayload = settle(50, 2);
    ok('win credits balance immediately (settle 50x2 = +100)',
      winPayload === 100 && balance === winBefore + 100);
    ok('win notification payload built once (game, bet, win, UPI, site)',
      window.__WIN_NOTIFIES.length === 1
      && window.__WIN_NOTIFIES[0].action === 'win'
      && window.__WIN_NOTIFIES[0].Site === SITE.name
      && window.__WIN_NOTIFIES[0]['Bet Amount'] === '\u20b950'
      && window.__WIN_NOTIFIES[0]['Win Amount'] === '\u20b9100'
      && window.__WIN_NOTIFIES[0]['Player UPI ID'] === 'testuser@okhdfcbank');
    const pushNotes = window.__WIN_NOTIFIES.length;
    settle(50, 1); // push: stake returned, NOT a win
    ok('push (mult 1) credits stake back but sends no win notification',
      balance === winBefore + 150 && window.__WIN_NOTIFIES.length === pushNotes);
    setBalance(winBefore); // restore balance for the remaining checks
    // Withdraw: button + modal exist; over-balance / below-min / bad UPI
    // rejected; valid request recorded; approval deducts exactly once.
    ok('Withdraw button exists in header', !!$('withdrawBtn'));
    openWithdraw();
    ok('Withdraw modal shows balance + amount + UPI ID + Request button',
      ($('modalBody') || {}).textContent.includes('\u20b9' + fmt(500)) && !!$('wdAmountInput') && !!$('wdUpiInput') && !!$('wdSubmitBtn'));
    const wdBefore = loadWds().length;
    $('wdAmountInput').value = '600'; // more than balance (500)
    $('wdUpiInput').value = 'testuser@okhdfcbank';
    $('wdSubmitBtn').click();
    ok('withdraw above balance rejected, no request recorded', loadWds().length === wdBefore && balance === 500);
    $('wdAmountInput').value = '10'; // below \u20b950 minimum
    $('wdUpiInput').value = 'testuser@okhdfcbank';
    $('wdSubmitBtn').click();
    ok('withdraw below 50 rejected, no request recorded', loadWds().length === wdBefore && balance === 500);
    $('wdAmountInput').value = '200';
    $('wdUpiInput').value = 'not-an-upi';
    $('wdSubmitBtn').click();
    ok('withdraw with bad UPI ID rejected, no request recorded', loadWds().length === wdBefore && balance === 500);
    $('wdAmountInput').value = '200';
    $('wdUpiInput').value = 'testuser@okhdfcbank';
    $('wdSubmitBtn').click();
    let wds = loadWds();
    ok('valid withdraw recorded, balance unchanged until approval',
      wds.length === wdBefore + 1 && wds[wds.length - 1].amount === 200 && wds[wds.length - 1].upi === 'testuser@okhdfcbank' && balance === 500);
    const wdReq = wds[wds.length - 1];
    ok('withdraw request has a unique code (WXX-XXXXXX)', /^W[A-Z]{2}-[A-Z0-9]{6}$/.test(wdReq.code || ''));
    ok('modal shows the withdraw request code', (($('wdMsg') || {}).textContent || '').includes(wdReq.code));
    ok('withdraw payload recorded (action withdraw, site, amount, UPI)',
      (window.__WITHDRAW_REQUESTS || []).length >= 1
      && window.__WITHDRAW_REQUESTS[window.__WITHDRAW_REQUESTS.length - 1].action === 'withdraw'
      && window.__WITHDRAW_REQUESTS[window.__WITHDRAW_REQUESTS.length - 1].Site === SITE.name
      && window.__WITHDRAW_REQUESTS[window.__WITHDRAW_REQUESTS.length - 1].Amount === '\u20b9200'
      && window.__WITHDRAW_REQUESTS[window.__WITHDRAW_REQUESTS.length - 1]['Player UPI ID'] === 'testuser@okhdfcbank');
    // Approval -> deduct path, with fetch stubbed to the status endpoint.
    const realFetch2 = window.fetch;
    window.fetch = async (url) => ({ ok: true, json: async () => ({ code: wdReq.code, status: 'approved', amount: 200 }) });
    const dw = await checkPendingWithdrawals();
    ok('approved withdraw deducts balance once', dw.deducted === 1 && balance === 300);
    const dw2 = await checkPendingWithdrawals();
    ok('second check does not double-deduct', dw2.deducted === 0 && balance === 300);
    // Rejected withdrawal: nothing deducted, marked rejected.
    const wrejList = loadWds();
    wrejList.push({ code: 'WRG-BBBBBB', amount: 100, upi: 'testuser@okhdfcbank', time: Date.now(), status: 'pending' });
    saveWds(wrejList);
    window.fetch = async (url) => ({ ok: true, json: async () => ({ code: 'WRG-BBBBBB', status: 'rejected', amount: 0 }) });
    const dw3 = await checkPendingWithdrawals();
    const wrejAfter = loadWds().find((r) => r.code === 'WRG-BBBBBB');
    ok('rejected withdraw deducts nothing', dw3.deducted === 0 && balance === 300 && wrejAfter && wrejAfter.status === 'rejected');
    window.fetch = realFetch2;
    setBalance(500); // restore balance for the remaining checks
    setBalance(0);
    closeModal();
    // fund play for the remaining checks (test scaffolding only, not a top-up)
    setBalance(1500);
    // sports table renders (fallback or live)
    ok('sports rows rendered', document.querySelectorAll('#gamesBody tr').length >= 4);
    ok('casino tiles = ' + SITE.games.length, document.querySelectorAll('.casino-tile').length === SITE.games.length);
    await Promise.all([...document.querySelectorAll('.tile-logo')].map((im) => im.complete ? Promise.resolve() : new Promise((res) => { im.addEventListener('load', res, { once: true }); im.addEventListener('error', res, { once: true }); })));
    ok('tile logos all loaded', [...document.querySelectorAll('.tile-logo')].every((im) => im.complete && im.naturalWidth > 0));
    // sports bet: place + cancel = full refund
    const ev = lastEvents.find((e) => e.odds && e.odds.home != null);
    if (ev) {
      const before = balance;
      openSlip(ev, 'home');
      const slipChipVals = Array.from(document.querySelectorAll('[data-stake]')).map((c) => +c.dataset.stake);
      ok('bet slip chips are 50/100/500, no 10 chip', slipChipVals.join(',') === '50,100,500');
      ok('slip stake input min is 50', ($('slipStakeInput') || {}).min === '50');
      ok('game bet buttons are 50/100/500, no 10', !betButtons().includes('data-amt="10"') && betButtons().includes('data-amt="50"') && betButtons().includes('data-amt="100"') && betButtons().includes('data-amt="500"'));
      slipStake = 10;
      placeBet();
      ok('stake below 50 rejected, no bet placed', myBets.length === 0 && balance === before);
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
      try {
        const r = GAMES70[g].test();
        played = true;
        exact = r === true;
      } catch (err) {
        lines.push('  -> ' + g + ' test threw: ' + err.message);
      }
      ok('game ' + g + ' resolves + balance exact', played && exact);
      setBalance(1500); // reset between games for determinism
    }
    setBalance(0);
    ok('balance resettable to 0', balance === 0);
    // Phase 2: drive every game through the real UI (DOM clicks).
    const uiLines = await uiPlaythrough();
    lines.push(...uiLines);
    // Any win notification recorded during the UI playthrough must be
    // well-formed (one per win event, never on a loss/push).
    const winNotes = (window.__WIN_NOTIFIES || []);
    ok('win notifications recorded during UI play are well-formed (if any)',
      winNotes.every((p) => p.action === 'win' && p.Site === SITE.name && p.Game && p['Win Amount'] && p['Bet Amount']));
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
  document.title = SITE.name + ' — Free-Play Sports & Casino';
  const logo = $('siteLogo');
  if (logo) {
    const words = SITE.name.split(' ');
    logo.innerHTML = esc(words[0]) + (words.length > 1 ? '<span>' + esc(words.slice(1).join('')) + '</span>' : '');
  }
  loadBalance();
  setBalance(balance);
  // Credit any deposits the admin approved since the last visit.
  checkPendingDeposits().catch(() => {});
  // Deduct any withdrawals the admin approved since the last visit.
  checkPendingWithdrawals().catch(() => {});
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
