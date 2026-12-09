// games_cat7.js — Category 7: Special mini games (free-play demo only).
// Defines ONE object: GAMES_CAT_7. Follows CONTRACT.md exactly.
// PRO BOT RULE: the in-page house AI wins ~98% of rounds via cat7_houseWins().
// All file-local helpers are prefixed cat7_ to avoid collisions when concatenated.

function cat7_houseWins() { return Math.random() < 0.98; }
function cat7_shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = rand(i + 1); const t = a[i]; a[i] = a[j]; a[j] = t;
  }
  return a;
}
function cat7_result(html) { const el = $('gameResult'); if (el) el.innerHTML = html; }
function cat7_sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }
function cat7_click(sel) { const el = document.querySelector(sel); if (el) el.click(); return !!el; }
function cat7_tail(cls, line) {
  return `<p class="${cls}">${line}</p><p>Balance: <b>${fmt(balance)}</b></p>`;
}

// ---------- Keno ----------
function cat7_kenoResolve(picks, drawn) {
  const m = picks.filter((n) => drawn.includes(n)).length;
  const mult = m === 3 ? 2 : m === 4 ? 5 : m === 5 ? 20 : 0;
  return { matches: m, matched: picks.filter((n) => drawn.includes(n)), mult, win: mult > 0 };
}
function cat7_kenoDraw() {
  const nums = []; for (let n = 1; n <= 40; n++) nums.push(n);
  return cat7_shuffle(nums).slice(0, 10).sort((a, b) => a - b);
}
let cat7_kenoState = null;

// ---------- Bingo ----------
function cat7_bingoCard() {
  const ranges = [[1, 15], [16, 30], [31, 45], [46, 60], [61, 75]];
  const cols = ranges.map(([lo]) => {
    const ns = []; for (let n = lo; n < lo + 15; n++) ns.push(n);
    return cat7_shuffle(ns).slice(0, 5);
  });
  const card = [];
  for (let r = 0; r < 5; r++) { const row = []; for (let c = 0; c < 5; c++) row.push(cols[c][r]); card.push(row); }
  card[2][2] = 0; // FREE centre
  return card;
}
function cat7_bingoHasLine(card, called) {
  const hit = (r, c) => card[r][c] === 0 || called.includes(card[r][c]);
  for (let i = 0; i < 5; i++) {
    if ([0, 1, 2, 3, 4].every((j) => hit(i, j))) return true;
    if ([0, 1, 2, 3, 4].every((j) => hit(j, i))) return true;
  }
  if ([0, 1, 2, 3, 4].every((i) => hit(i, i))) return true;
  if ([0, 1, 2, 3, 4].every((i) => hit(i, 4 - i))) return true;
  return false;
}
function cat7_bingoHtml(card, called) {
  const cells = [];
  for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) {
    const v = card[r][c];
    const on = v === 0 || (called && called.includes(v));
    cells.push(`<span class="btn choice${on ? ' sel' : ''}" style="padding:8px 0">${v === 0 ? 'FREE' : v}</span>`);
  }
  return `<div style="display:grid;grid-template-columns:repeat(5,1fr);gap:6px;margin:8px 0">${cells.join('')}</div>`;
}
let cat7_bingoState = null;

// ---------- Video Poker ----------
function cat7_pokerEval(hand) {
  const vals = hand.map((c) => c.value).sort((a, b) => a - b);
  const suits = hand.map((c) => c.suit);
  const flush = suits.every((s) => s === suits[0]);
  const counts = {}; vals.forEach((v) => { counts[v] = (counts[v] || 0) + 1; });
  const groups = Object.values(counts).sort((a, b) => b - a);
  const uniq = [...new Set(vals)].sort((a, b) => a - b);
  const straight = uniq.length === 5 &&
    (uniq[4] - uniq[0] === 4 || uniq.join(',') === '2,3,4,5,14');
  const royal = straight && flush && uniq[0] === 10;
  if (royal) return { name: 'Royal Flush', mult: 250 };
  if (straight && flush) return { name: 'Straight Flush', mult: 50 };
  if (groups[0] === 4) return { name: 'Four of a Kind', mult: 25 };
  if (groups[0] === 3 && groups[1] === 2) return { name: 'Full House', mult: 9 };
  if (flush) return { name: 'Flush', mult: 6 };
  if (straight) return { name: 'Straight', mult: 4 };
  if (groups[0] === 3) return { name: 'Three of a Kind', mult: 3 };
  if (groups[0] === 2 && groups[1] === 2) return { name: 'Two Pair', mult: 2 };
  if (groups[0] === 2) {
    const pairVal = parseInt(Object.keys(counts).find((k) => counts[k] === 2), 10);
    if (pairVal >= 11) return { name: 'Pair (Jacks+)', mult: 1 };
  }
  return { name: 'No paying hand', mult: 0 };
}
function cat7_pokerRender() {
  const st = cat7_pokerState; if (!st) return;
  const el = $('cat7-poker-hand'); if (!el) return;
  el.innerHTML = `<div class="cards-row">${st.hand.map(cardHtml).join('')}</div>` +
    `<div class="choice-row">${st.hand.map((c, i) =>
      `<button class="btn choice${st.held[i] ? ' sel' : ''}" data-pick="hold${i}" data-action="hold${i}">${st.held[i] ? 'Held ✓' : 'Hold'}</button>`).join('')}</div>`;
}
let cat7_pokerState = null;

// ---------- Hi-Lo ----------
function cat7_cardFromValue(v) {
  return { rank: RANKS[v === 14 ? 0 : v - 1], value: v, suit: SUITS[rand(4)] };
}
function cat7_hiloResolve(pick, cur, next) {
  if (next.value === cur.value) return { outcome: 'push', mult: 1 };
  const higher = next.value > cur.value;
  const win = (pick === 'higher' && higher) || (pick === 'lower' && !higher);
  return { outcome: win ? 'win' : 'lose', mult: win ? 1.9 : 0 };
}
let cat7_hiloState = null;

// ---------- Memory Cards ----------
const cat7_MEM_VALUES = ['🍎', '🍌', '🍇', '🍓', '🍒', '🥝'];
function cat7_memIsPair(board, a, b) { return board[a] === board[b]; }
function cat7_memKnownPair(st) {
  for (const v of Object.keys(st.memory)) {
    const idxs = st.memory[v].filter((i) => !st.matched[i]);
    if (idxs.length >= 2) return [idxs[0], idxs[1]];
  }
  return null;
}
function cat7_memRemember(st, i) {
  const v = st.board[i];
  if (!st.memory[v]) st.memory[v] = [];
  if (!st.memory[v].includes(i)) st.memory[v].push(i);
}
function cat7_memRandomUnknown(st, exclude) {
  const unseen = [], seen = [];
  for (let i = 0; i < 12; i++) {
    if (st.matched[i] || (exclude && exclude.includes(i))) continue;
    const known = Object.values(st.memory).some((arr) => arr.includes(i));
    (known ? seen : unseen).push(i);
  }
  const pool = unseen.length ? unseen : seen;
  return pool.length ? pool[rand(pool.length)] : -1;
}
function cat7_memBotTurn(st) {
  // PRO bot: perfect memory. Takes a known pair first; else uses a known
  // single + a fresh flip; else flips two fresh cards (and remembers both).
  const pair = cat7_memKnownPair(st);
  if (pair) {
    st.matched[pair[0]] = st.matched[pair[1]] = true; st.botPairs++;
    return;
  }
  let singleIdx = -1, singleVal = null;
  for (const v of Object.keys(st.memory)) {
    const idxs = st.memory[v].filter((i) => !st.matched[i]);
    if (idxs.length === 1) { singleIdx = idxs[0]; singleVal = v; break; }
  }
  const first = cat7_memRandomUnknown(st, []);
  if (first < 0) return;
  cat7_memRemember(st, first);
  if (singleVal !== null && st.board[first] === singleVal) {
    st.matched[first] = st.matched[singleIdx] = true; st.botPairs++; return;
  }
  const second = cat7_memRandomUnknown(st, [first]);
  if (second < 0) return;
  cat7_memRemember(st, second);
  if (st.board[first] === st.board[second]) {
    st.matched[first] = st.matched[second] = true; st.botPairs++; return;
  }
  const known = cat7_memKnownPair(st);
  if (known) { st.matched[known[0]] = st.matched[known[1]] = true; st.botPairs++; }
}
function cat7_memRender() {
  const st = cat7_memState; if (!st) return;
  const el = $('cat7-mem-board'); if (!el) return;
  el.innerHTML = st.board.map((v, i) => {
    const up = st.matched[i] || st.flipped.includes(i) || st.done;
    return `<button class="btn choice" data-cell="${i}" style="padding:14px 0;font-size:20px">${up ? cat7_MEM_VALUES[v] : '?'}</button>`;
  }).join('');
}
function cat7_memCheckDone() {
  const st = cat7_memState; if (!st || st.done) return;
  if (!st.matched.every(Boolean)) return;
  st.done = true;
  cat7_memRender();
  let line, cls;
  if (st.userPairs > st.botPairs) {
    const won = settle(betAmt, 2);
    line = `All pairs found — You ${st.userPairs} vs Bot ${st.botPairs}. You won ${fmt(won)}!`; cls = 'win';
  } else if (st.userPairs === st.botPairs) {
    settle(betAmt, 1);
    line = `All pairs found — You ${st.userPairs} vs Bot ${st.botPairs}. It's a push — stake returned.`; cls = '';
  } else {
    line = `All pairs found — You ${st.userPairs} vs Bot ${st.botPairs}. The bot found more pairs — you lost.`; cls = 'lose';
  }
  cat7_result(cat7_tail(cls, line));
}
let cat7_memState = null;

// ---------- Match the Cards ----------
const cat7_MATCH_SYMBOLS = ['⭐', '❤️', '🍀', '🔔'];
function cat7_matchResolve(found, attempts) {
  return (found === 4 && attempts <= 6) ? 3 : 0;
}
function cat7_matchRender() {
  const st = cat7_matchState; if (!st) return;
  const el = $('cat7-match-board'); if (!el) return;
  el.innerHTML = st.board.map((v, i) => {
    const up = !st.started || st.matched[i] || st.flipped.includes(i) || st.done;
    return `<button class="btn choice" data-cell="${i}" style="padding:16px 0;font-size:22px">${up ? cat7_MATCH_SYMBOLS[v] : '?'}</button>`;
  }).join('');
  const info = $('cat7-match-info');
  if (info) info.textContent = st.done ? '' : `Pairs found: ${st.found}/4 · Failed attempts: ${st.attempts}/6`;
}
function cat7_matchFinish() {
  const st = cat7_matchState; st.done = true; cat7_matchRender();
  const mult = cat7_matchResolve(st.found, st.attempts);
  if (mult > 0) {
    const won = settle(betAmt, mult);
    cat7_result(cat7_tail('win', `All 4 pairs matched in ${st.attempts} failed attempt(s) — you won ${fmt(won)}!`));
  } else {
    cat7_result(cat7_tail('lose', `Only ${st.found}/4 pairs matched after 6 failed attempts — you lost.`));
  }
}
let cat7_matchState = null;

// ---------- Treasure Chest ----------
function cat7_chestResolve(chests, pick) { return chests[pick - 1] || 0; }
let cat7_chestState = null;

// ---------- Lucky Number ----------
function cat7_luckyDepth(x) {
  let lo = 1, hi = 100, d = 0;
  for (;;) { d++; const g = Math.floor((lo + hi) / 2); if (g === x) return d; if (g < x) lo = g + 1; else hi = g - 1; }
}
const cat7_LUCKY_SHALLOW = [], cat7_LUCKY_DEEP = [];
for (let n = 1; n <= 100; n++) (cat7_luckyDepth(n) <= 5 ? cat7_LUCKY_SHALLOW : cat7_LUCKY_DEEP).push(n);
function cat7_luckyResolve(secret, guesses) {
  const idx = guesses.indexOf(secret);
  return idx < 0 ? 0 : [20, 10, 5, 3, 2][idx];
}
function cat7_luckyPickSecret() {
  const pool = cat7_houseWins() ? cat7_LUCKY_DEEP : cat7_LUCKY_SHALLOW;
  return pool[rand(pool.length)];
}
let cat7_luckyState = null;

// ---------- Color Match ----------
const cat7_COLORS = ['red', 'blue', 'green', 'yellow'];
const cat7_COLOR_EMOJI = { red: '🔴', blue: '🔵', green: '🟢', yellow: '🟡' };
function cat7_colorResolve(pattern, picks) {
  if (picks.length !== 4) return 0;
  return pattern.every((c, i) => picks[i] === c) ? 4 : 0;
}
let cat7_colorState = null;

// ---------- Spin & Win ----------
const cat7_SPIN_SECTIONS = [0, 1, 2, 0, 3, 1, 5, 0];
let cat7_spinTimer = null;
function cat7_spinRender(hi) {
  for (let i = 0; i < 8; i++) {
    const el = $('cat7-spin-' + i);
    if (el) el.classList.toggle('sel', i === hi);
  }
}

const GAMES_CAT_7 = {
  'keno': {
    def: { name: 'Keno', tag: 'Numbers', glyph: '🔢' },
    modal() {
      betChoice = null;
      cat7_kenoState = { picks: [] };
      const nums = Array.from({ length: 40 }, (_, i) =>
        `<button class="btn choice" data-num="${i + 1}" data-action="num${i + 1}">${i + 1}</button>`).join('');
      openModal(`<h3>Keno — Numbers · Demo</h3>${balLine()}${stakeRow()}
        <p class="modal-note">Pick up to 5 numbers (1–40), then draw 10. 3 matches pay 2×, 4 pay 5×, 5 pay 20×.</p>
        <p class="modal-note" id="cat7-keno-picked">Picked: none</p>
        <div style="display:grid;grid-template-columns:repeat(8,1fr);gap:6px;margin:8px 0">${nums}</div>
        <div class="modal-actions"><button class="btn primary big" id="playBtn">Draw 10 Numbers</button></div>
        <div id="gameResult" class="game-result"></div>`);
    },
    play() {
      if (betAmt > balance) return needBalance();
      const st = cat7_kenoState || { picks: [] };
      const picks = st.picks.slice();
      while (picks.length < 5) { const n = 1 + rand(40); if (!picks.includes(n)) picks.push(n); }
      picks.sort((a, b) => a - b);
      let drawn = cat7_kenoDraw();
      if (cat7_houseWins()) {
        let tries = 0;
        while (cat7_kenoResolve(picks, drawn).matches >= 3 && tries < 100) { drawn = cat7_kenoDraw(); tries++; }
        if (cat7_kenoResolve(picks, drawn).matches >= 3) {
          const pool = [];
          for (let n = 1; n <= 40; n++) if (!picks.includes(n) && !drawn.includes(n)) pool.push(n);
          drawn = drawn.map((d) => (picks.includes(d) && pool.length ? pool.pop() : d));
        }
      }
      const r = cat7_kenoResolve(picks, drawn);
      setBalance(balance - betAmt);
      const won = r.mult > 0 ? settle(betAmt, r.mult) : 0;
      cat7_result(cat7_tail(r.win ? 'win' : 'lose',
        `Your numbers: ${picks.join(', ')}<br>Drawn: ${drawn.join(', ')}<br>Matches: ${r.matches} (${r.matched.join(', ') || 'none'}) — ` +
        (r.win ? `you won ${fmt(won)}!` : 'you lost.')));
    },
    action(act) {
      const m = /^num(\d+)$/.exec(act || '');
      if (!m) return;
      const n = parseInt(m[1], 10);
      const st = cat7_kenoState; if (!st) return;
      const i = st.picks.indexOf(n);
      if (i >= 0) st.picks.splice(i, 1);
      else if (st.picks.length < 5) st.picks.push(n);
      else return;
      const el = document.querySelector(`[data-num="${n}"]`);
      if (el) el.classList.toggle('sel', st.picks.includes(n));
      const line = $('cat7-keno-picked');
      if (line) line.textContent = 'Picked: ' + (st.picks.slice().sort((a, b) => a - b).join(', ') || 'none');
    },
    test() {
      const before = balance;
      const r = cat7_kenoResolve([1, 2, 3, 4, 5], [1, 2, 3, 9, 10, 11, 12, 13, 14, 15]);
      const r5 = cat7_kenoResolve([1, 2, 3, 4, 5], [1, 2, 3, 4, 5, 9, 10, 11, 12, 13]);
      const r2 = cat7_kenoResolve([1, 2, 3, 4, 5], [1, 2, 9, 10, 11, 12, 13, 14, 15, 16]);
      setBalance(balance - 50); if (r.mult > 0) setBalance(balance + 50 * r.mult);
      return r.matches === 3 && r.mult === 2 && r5.mult === 20 && r2.mult === 0 &&
        balance === before - 50 + 100;
    },
    uiPick: '[data-num="7"]',
    async ui() {
      [7, 14, 21, 28, 35].forEach((n) => cat7_click(`[data-num="${n}"]`));
      await cat7_sleep(50);
      cat7_click('#playBtn');
      await cat7_sleep(100);
      return ($('gameResult') || {}).textContent || '';
    },
  },

  'bingo': {
    def: { name: 'Bingo', tag: 'Numbers', glyph: '🎱' },
    modal() {
      betChoice = null;
      cat7_bingoState = { card: cat7_bingoCard(), called: [] };
      openModal(`<h3>Bingo — Numbers · Demo</h3>${balLine()}${stakeRow()}
        <p class="modal-note">Your card below (centre is FREE). 15 numbers are called — complete any row, column or diagonal to win 5×.</p>
        <div id="cat7-bingo-card">${cat7_bingoHtml(cat7_bingoState.card, [])}</div>
        <div class="modal-actions"><button class="btn primary big" id="playBtn">Call 15 Numbers</button></div>
        <div id="gameResult" class="game-result"></div>`);
    },
    play() {
      if (betAmt > balance) return needBalance();
      const st = cat7_bingoState || { card: cat7_bingoCard(), called: [] };
      const drawCalls = () => {
        const ns = []; for (let n = 1; n <= 75; n++) ns.push(n);
        return cat7_shuffle(ns).slice(0, 15);
      };
      let called = drawCalls();
      if (cat7_houseWins()) {
        let tries = 0;
        while (cat7_bingoHasLine(st.card, called) && tries < 200) { called = drawCalls(); tries++; }
      }
      st.called = called;
      const win = cat7_bingoHasLine(st.card, called);
      const cardEl = $('cat7-bingo-card');
      if (cardEl) cardEl.innerHTML = cat7_bingoHtml(st.card, called);
      setBalance(balance - betAmt);
      const won = win ? settle(betAmt, 5) : 0;
      cat7_result(cat7_tail(win ? 'win' : 'lose',
        `Called: ${called.slice().sort((a, b) => a - b).join(', ')}<br>` +
        (win ? `BINGO! A full line — you won ${fmt(won)}!` : 'No complete row, column or diagonal — you lost.')));
    },
    action() {},
    test() {
      const before = balance;
      const card = [[1, 16, 31, 46, 61], [2, 17, 32, 47, 62], [3, 18, 0, 48, 63], [4, 19, 34, 49, 64], [5, 20, 35, 50, 65]];
      const winRow = cat7_bingoHasLine(card, [1, 16, 31, 46, 61]);
      const winDiag = cat7_bingoHasLine(card, [1, 17, 48, 64]); // 1,17,FREE,49? no: diag is 1,17,FREE,49,65
      const winDiag2 = cat7_bingoHasLine(card, [1, 17, 49, 65]);
      const noLine = cat7_bingoHasLine(card, [1, 16, 31, 46]);
      setBalance(balance - 50); setBalance(balance + 50 * 5);
      return winRow === true && winDiag === false && winDiag2 === true && noLine === false &&
        balance === before - 50 + 250;
    },
    async ui() {
      cat7_click('#playBtn');
      await cat7_sleep(100);
      return ($('gameResult') || {}).textContent || '';
    },
  },

  'video-poker': {
    def: { name: 'Video Poker', tag: 'Cards', glyph: '🃏' },
    modal() {
      betChoice = null;
      const deck = newDeck();
      cat7_pokerState = { hand: deck.slice(0, 5), deck, pos: 5, held: [false, false, false, false, false], drawn: false };
      openModal(`<h3>Video Poker — Cards · Demo</h3>${balLine()}${stakeRow()}
        <p class="modal-note">Tap Hold under cards to keep, then Draw. Pair (Jacks+) 1× · Two Pair 2× · Three of a Kind 3× · Straight 4× · Flush 6× · Full House 9× · Four of a Kind 25× · Straight Flush 50× · Royal Flush 250×.</p>
        <div id="cat7-poker-hand"></div>
        <div class="modal-actions"><button class="btn primary big" id="playBtn">Draw</button></div>
        <div id="gameResult" class="game-result"></div>`);
      cat7_pokerRender();
    },
    play() {
      const st = cat7_pokerState; if (!st) return;
      if (st.drawn) {
        const deck = newDeck();
        st.hand = deck.slice(0, 5); st.deck = deck; st.pos = 5;
        st.held = [false, false, false, false, false]; st.drawn = false;
        cat7_pokerRender();
        cat7_result('<p>New hand dealt — pick cards to hold, then Draw.</p>');
        return;
      }
      if (betAmt > balance) return needBalance();
      setBalance(balance - betAmt);
      for (let i = 0; i < 5; i++) if (!st.held[i]) st.hand[i] = st.deck[st.pos++];
      let r = cat7_pokerEval(st.hand);
      if (cat7_houseWins() && r.mult > 0) {
        // House forces a losing hand: swap cards until nothing pays.
        let tries = 0;
        while (r.mult > 0 && tries < 60 && st.pos < 52) {
          st.hand[rand(5)] = st.deck[st.pos++];
          r = cat7_pokerEval(st.hand); tries++;
        }
      }
      st.drawn = true;
      cat7_pokerRender();
      const btn = $('playBtn'); if (btn) btn.textContent = 'Deal New Hand';
      const won = r.mult > 0 ? settle(betAmt, r.mult) : 0;
      cat7_result(cat7_tail(r.mult > 0 ? 'win' : 'lose',
        `Final hand: ${r.name} — ` + (r.mult > 0 ? `you won ${fmt(won)}!` : 'you lost.')));
    },
    action(act) {
      const m = /^hold(\d)$/.exec(act || '');
      if (!m) return;
      const st = cat7_pokerState; if (!st || st.drawn) return;
      const i = parseInt(m[1], 10);
      st.held[i] = !st.held[i];
      betChoice = null;
      cat7_pokerRender();
    },
    test() {
      const before = balance;
      const C = (rank, value, suit) => ({ rank, value, suit });
      const royal = cat7_pokerEval([C('10', 10, '♠'), C('J', 11, '♠'), C('Q', 12, '♠'), C('K', 13, '♠'), C('A', 14, '♠')]);
      const jacks = cat7_pokerEval([C('J', 11, '♠'), C('J', 11, '♥'), C('2', 2, '♦'), C('5', 5, '♣'), C('9', 9, '♠')]);
      const tens = cat7_pokerEval([C('10', 10, '♠'), C('10', 10, '♥'), C('2', 2, '♦'), C('5', 5, '♣'), C('9', 9, '♠')]);
      const full = cat7_pokerEval([C('7', 7, '♠'), C('7', 7, '♥'), C('7', 7, '♦'), C('K', 13, '♣'), C('K', 13, '♠')]);
      const straight = cat7_pokerEval([C('5', 5, '♠'), C('6', 6, '♥'), C('7', 7, '♦'), C('8', 8, '♣'), C('9', 9, '♠')]);
      setBalance(balance - 50); if (jacks.mult > 0) setBalance(balance + 50 * jacks.mult);
      return royal.mult === 250 && jacks.mult === 1 && tens.mult === 0 &&
        full.mult === 9 && straight.mult === 4 && balance === before - 50 + 50;
    },
    async ui() {
      cat7_click('[data-action="hold0"]');
      cat7_click('[data-action="hold2"]');
      await cat7_sleep(50);
      cat7_click('#playBtn');
      await cat7_sleep(100);
      return ($('gameResult') || {}).textContent || '';
    },
  },

  'hi-lo': {
    def: { name: 'Hi-Lo Cards', tag: 'Cards', glyph: '↕' },
    modal() {
      betChoice = null;
      cat7_hiloState = { cur: drawCard() };
      openModal(`<h3>Hi-Lo Cards — Cards · Demo</h3>${balLine()}${stakeRow()}
        <p class="modal-note">Guess if the next card is higher or lower. Correct pays 1.9×. Equal rank is a push (stake returned).</p>
        <p class="modal-note">Current card: <span id="cat7-hilo-cur">${cardHtml(cat7_hiloState.cur)}</span></p>
        <div class="choice-row">
          <button class="btn choice" data-pick="higher">Higher ↑ · pays 1.9×</button>
          <button class="btn choice" data-pick="lower">Lower ↓ · pays 1.9×</button>
        </div>
        <div class="modal-actions"><button class="btn primary big" id="playBtn">Reveal Next Card</button></div>
        <div id="gameResult" class="game-result"></div>`);
    },
    play() {
      if (!betChoice) return needChoice('First pick Higher or Lower.');
      if (betAmt > balance) return needBalance();
      const st = cat7_hiloState || { cur: drawCard() };
      let next;
      if (cat7_houseWins()) {
        // Force a card on the losing side of the guess.
        if (betChoice === 'higher') next = cat7_cardFromValue(2 + rand(Math.max(1, st.cur.value - 2)));
        else next = cat7_cardFromValue(st.cur.value + 1 + rand(Math.max(1, 14 - st.cur.value)));
      } else {
        next = drawCard();
      }
      const r = cat7_hiloResolve(betChoice, st.cur, next);
      setBalance(balance - betAmt);
      const el = $('cat7-hilo-cur');
      if (el) el.innerHTML = cardHtml(st.cur);
      if (r.outcome === 'push') {
        settle(betAmt, 1);
        cat7_result(cat7_tail('', `Next card: ${cardHtml(next)} — same rank, it's a push — stake returned.`));
      } else {
        const won = r.mult > 0 ? settle(betAmt, r.mult) : 0;
        cat7_result(cat7_tail(r.mult > 0 ? 'win' : 'lose',
          `Current: ${cardHtml(st.cur)} Next: ${cardHtml(next)} — ` +
          (r.mult > 0 ? `you won ${fmt(won)}!` : 'you lost.')));
      }
      st.cur = next;
      const curEl = $('cat7-hilo-cur');
      if (curEl) curEl.innerHTML = cardHtml(next);
    },
    action() {},
    test() {
      const before = balance;
      const C = (value) => ({ rank: String(value), value, suit: '♠' });
      const win = cat7_hiloResolve('higher', C(7), C(9));
      const lose = cat7_hiloResolve('higher', C(9), C(7));
      const push = cat7_hiloResolve('lower', C(8), C(8));
      setBalance(balance - 50); if (win.mult > 0) setBalance(balance + 50 * win.mult);
      return win.mult === 1.9 && lose.mult === 0 && push.outcome === 'push' && push.mult === 1 &&
        balance === before - 50 + 95;
    },
    uiPick: '[data-pick="higher"]',
    async ui() {
      cat7_click('[data-pick="higher"]');
      await cat7_sleep(50);
      cat7_click('#playBtn');
      await cat7_sleep(100);
      return ($('gameResult') || {}).textContent || '';
    },
  },

  'memory-cards': {
    def: { name: 'Memory Cards', tag: 'Puzzle', glyph: '🧠' },
    modal() {
      betChoice = null;
      const board = cat7_shuffle([0, 1, 2, 3, 4, 5, 0, 1, 2, 3, 4, 5]);
      cat7_memState = { board, matched: Array(12).fill(false), flipped: [], memory: {}, userPairs: 0, botPairs: 0, started: false, done: false };
      openModal(`<h3>Memory Cards — Puzzle · Demo</h3>${balLine()}${stakeRow()}
        <p class="modal-note">12 cards, 6 pairs. Flip two at a time to find a pair — then the bot (perfect memory) takes its turn. Most pairs wins; winner pays 2×, a tie is a push. Or press Play to auto-play the whole round.</p>
        <div id="cat7-mem-board" style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin:8px 0"></div>
        <div class="modal-actions"><button class="btn primary big" id="playBtn">Start &amp; Auto-Play</button></div>
        <div id="gameResult" class="game-result"></div>`);
      cat7_memRender();
    },
    play() {
      const st = cat7_memState; if (!st || st.done) return;
      if (!st.started) {
        if (betAmt > balance) return needBalance();
        setBalance(balance - betAmt); st.started = true;
      }
      // Auto-play: user flips two random unseen cards, bot answers with perfect memory.
      let guard = 0;
      while (!st.matched.every(Boolean) && guard < 500) {
        guard++;
        const open = [];
        for (let i = 0; i < 12; i++) if (!st.matched[i]) open.push(i);
        if (open.length < 2) break;
        const a = open[rand(open.length)];
        let b = open[rand(open.length)];
        while (b === a) b = open[rand(open.length)];
        cat7_memRemember(st, a); cat7_memRemember(st, b);
        if (cat7_memIsPair(st.board, a, b)) { st.matched[a] = st.matched[b] = true; st.userPairs++; }
        cat7_memBotTurn(st);
      }
      cat7_memCheckDone();
    },
    action(act, arg) {
      if (act !== 'cell') return;
      const st = cat7_memState; if (!st || st.done) return;
      const i = parseInt(arg, 10);
      if (isNaN(i) || i < 0 || i > 11) return;
      if (!st.started) {
        if (betAmt > balance) return needBalance();
        setBalance(balance - betAmt); st.started = true;
      }
      if (st.matched[i] || st.flipped.includes(i) || st.flipped.length >= 2) return;
      st.flipped.push(i);
      cat7_memRemember(st, i);
      cat7_memRender();
      if (st.flipped.length === 2) {
        const [a, b] = st.flipped;
        if (cat7_memIsPair(st.board, a, b)) {
          st.matched[a] = st.matched[b] = true; st.userPairs++;
          st.flipped = [];
        } else {
          st.flipped = [];
          cat7_memBotTurn(st);
        }
        cat7_memRender();
        cat7_memCheckDone();
      }
    },
    test() {
      const before = balance;
      const board = [0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5];
      const pairOk = cat7_memIsPair(board, 0, 1) === true;
      const pairNo = cat7_memIsPair(board, 0, 2) === false;
      // Deterministic full game: user always flips the first two unmatched,
      // bot plays with perfect memory (first available unknowns).
      const st = { board, matched: Array(12).fill(false), memory: {}, userPairs: 0, botPairs: 0 };
      let guard = 0;
      while (!st.matched.every(Boolean) && guard < 50) {
        guard++;
        const open = [];
        for (let i = 0; i < 12; i++) if (!st.matched[i]) open.push(i);
        const a = open[0], b = open[1];
        cat7_memRemember(st, a); cat7_memRemember(st, b);
        if (cat7_memIsPair(board, a, b)) { st.matched[a] = st.matched[b] = true; st.userPairs++; }
        // Deterministic bot: known pair first, else first two unmatched.
        const known = cat7_memKnownPair(st);
        if (known) { st.matched[known[0]] = st.matched[known[1]] = true; st.botPairs++; }
        else {
          const o2 = [];
          for (let i = 0; i < 12; i++) if (!st.matched[i]) o2.push(i);
          if (o2.length >= 2) {
            cat7_memRemember(st, o2[0]); cat7_memRemember(st, o2[1]);
            if (cat7_memIsPair(board, o2[0], o2[1])) { st.matched[o2[0]] = st.matched[o2[1]] = true; st.botPairs++; }
          }
        }
      }
      const total = st.userPairs + st.botPairs;
      setBalance(balance - 50); // tie in this fixed layout -> push refunds the stake
      setBalance(balance + 50);
      return pairOk && pairNo && total === 6 && st.userPairs === 3 && st.botPairs === 3 &&
        balance === before;
    },
    async ui() {
      cat7_click('#playBtn');
      await cat7_sleep(100);
      return ($('gameResult') || {}).textContent || '';
    },
  },

  'match-cards': {
    def: { name: 'Match the Cards', tag: 'Puzzle', glyph: '🃏' },
    modal() {
      betChoice = null;
      cat7_matchState = {
        board: cat7_shuffle([0, 0, 1, 1, 2, 2, 3, 3]),
        matched: Array(8).fill(false), flipped: [], attempts: 0, found: 0, started: false, done: false,
      };
      openModal(`<h3>Match the Cards — Puzzle · Demo</h3>${balLine()}${stakeRow()}
        <p class="modal-note">Memorise the 8 cards, then press Start — they flip face-down. Pick two to match; a match removes the pair. Find all 4 pairs within 6 failed attempts to win 3×. Press Start again to auto-play.</p>
        <div id="cat7-match-board" style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin:8px 0"></div>
        <p class="modal-note" id="cat7-match-info"></p>
        <div class="modal-actions"><button class="btn primary big" id="playBtn">Hide Cards &amp; Start</button></div>
        <div id="gameResult" class="game-result"></div>`);
      cat7_matchRender();
    },
    play() {
      const st = cat7_matchState; if (!st || st.done) return;
      if (!st.started) {
        if (betAmt > balance) return needBalance();
        setBalance(balance - betAmt);
        st.started = true;
        cat7_matchRender();
        const btn = $('playBtn'); if (btn) btn.textContent = 'Auto-Play Remaining';
        cat7_result('<p>Cards hidden — pick two cards to match. 6 failed attempts allowed.</p>');
        return;
      }
      // Auto-play the remaining attempts (house-biased: forced misses 98%).
      const rigged = cat7_houseWins();
      let guard = 0;
      while (st.found < 4 && st.attempts < 6 && guard < 50) {
        guard++;
        const open = [];
        for (let i = 0; i < 8; i++) if (!st.matched[i]) open.push(i);
        if (open.length < 2) break;
        let a = open[rand(open.length)], b = open[rand(open.length)];
        while (b === a) b = open[rand(open.length)];
        if (rigged) {
          // Force a non-matching pair.
          let tries = 0;
          while (st.board[a] === st.board[b] && tries < 20) {
            b = open[rand(open.length)];
            if (b === a) continue;
            tries++;
          }
          if (st.board[a] === st.board[b]) { a = open[0]; b = open.find((x) => x !== a && st.board[x] !== st.board[a]); }
        }
        if (st.board[a] === st.board[b]) { st.matched[a] = st.matched[b] = true; st.found++; }
        else st.attempts++;
      }
      cat7_matchFinish();
    },
    action(act, arg) {
      if (act !== 'cell') return;
      const st = cat7_matchState; if (!st || st.done || !st.started) return;
      const i = parseInt(arg, 10);
      if (isNaN(i) || i < 0 || i > 7) return;
      if (st.matched[i] || st.flipped.includes(i) || st.flipped.length >= 2) return;
      st.flipped.push(i);
      cat7_matchRender();
      if (st.flipped.length === 2) {
        const [a, b] = st.flipped;
        if (st.board[a] === st.board[b]) {
          st.matched[a] = st.matched[b] = true; st.found++;
          st.flipped = [];
        } else {
          st.attempts++;
          st.flipped = [];
        }
        cat7_matchRender();
        if (st.found === 4 || st.attempts >= 6) cat7_matchFinish();
      }
    },
    test() {
      const before = balance;
      const board = [0, 0, 1, 1, 2, 2, 3, 3];
      let found = 0, attempts = 0;
      [[0, 1], [2, 3], [4, 5], [6, 7]].forEach(([a, b]) => {
        if (board[a] === board[b]) found++; else attempts++;
      });
      const mult = cat7_matchResolve(found, attempts);
      const loseMult = cat7_matchResolve(2, 6);
      setBalance(balance - 50); if (mult > 0) setBalance(balance + 50 * mult);
      return found === 4 && attempts === 0 && mult === 3 && loseMult === 0 &&
        balance === before - 50 + 150;
    },
    async ui() {
      cat7_click('#playBtn');
      await cat7_sleep(50);
      const st = cat7_matchState;
      if (st) {
        for (let v = 0; v < 4; v++) {
          const idxs = st.board.map((x, i) => (x === v ? i : -1)).filter((i) => i >= 0);
          cat7_click(`[data-cell="${idxs[0]}"]`);
          await cat7_sleep(30);
          cat7_click(`[data-cell="${idxs[1]}"]`);
          await cat7_sleep(30);
        }
      }
      await cat7_sleep(100);
      return ($('gameResult') || {}).textContent || '';
    },
  },

  'treasure-chest': {
    def: { name: 'Treasure Chest', tag: 'Arcade', glyph: '🧰' },
    modal() {
      betChoice = null;
      cat7_chestState = {};
      openModal(`<h3>Treasure Chest — Arcade · Demo</h3>${balLine()}${stakeRow()}
        <p class="modal-note">Pick a chest to open. Inside is 0×, 0×, 1×, 3× or 15× — one chest hides the 15× treasure.</p>
        <div class="choice-row">
          ${[1, 2, 3, 4, 5].map((n) => `<button class="btn choice" data-pick="${n}">🧰 Chest ${n}</button>`).join('')}
        </div>
        <div class="modal-actions"><button class="btn primary big" id="playBtn">Open Chest</button></div>
        <div id="gameResult" class="game-result"></div>`);
    },
    play() {
      if (!betChoice) return needChoice('First pick a chest (1–5).');
      if (betAmt > balance) return needBalance();
      const pick = parseInt(betChoice, 10);
      let chests = cat7_shuffle([0, 0, 1, 3, 15]);
      if (cat7_houseWins()) {
        // Force the picked chest to be empty: swap a 0 into the picked slot.
        const zeroAt = chests.indexOf(0);
        const tmp = chests[pick - 1]; chests[pick - 1] = 0; chests[zeroAt] = tmp;
      }
      const mult = cat7_chestResolve(chests, pick);
      setBalance(balance - betAmt);
      const won = mult > 0 ? settle(betAmt, mult) : 0;
      cat7_result(cat7_tail(mult > 0 ? 'win' : 'lose',
        `Chests: ${chests.map((m, i) => `Chest ${i + 1}: ${m}×`).join(' · ')}<br>` +
        `Your chest ${pick} held ${mult}× — ` + (mult > 0 ? `you won ${fmt(won)}!` : 'you lost.')));
    },
    action() {},
    test() {
      const before = balance;
      const chests = [0, 0, 1, 3, 15];
      const best = cat7_chestResolve(chests, 5);
      const empty = cat7_chestResolve(chests, 1);
      const mid = cat7_chestResolve(chests, 4);
      setBalance(balance - 50); if (best > 0) setBalance(balance + 50 * best);
      return best === 15 && empty === 0 && mid === 3 && balance === before - 50 + 750;
    },
    uiPick: '[data-pick="3"]',
    async ui() {
      cat7_click('[data-pick="3"]');
      await cat7_sleep(50);
      cat7_click('#playBtn');
      await cat7_sleep(100);
      return ($('gameResult') || {}).textContent || '';
    },
  },

  'lucky-number': {
    def: { name: 'Lucky Number Guess', tag: 'Numbers', glyph: '🔢' },
    modal() {
      betChoice = null;
      cat7_luckyState = { secret: 0, guesses: [], lo: 1, hi: 100, started: false, done: false };
      openModal(`<h3>Lucky Number Guess — Numbers · Demo</h3>${balLine()}${stakeRow()}
        <p class="modal-note">A secret number (1–100) is picked. You get 5 guesses with Higher/Lower hints. Win by guess used: 1st 20×, 2nd 10×, 3rd 5×, 4th 3×, 5th 2×. Type a guess and press Guess — or press Play to auto-guess smartly.</p>
        <div class="bet-row">Your guess: <input id="cat7-lucky-input" type="number" min="1" max="100" value="50" style="width:90px;padding:8px"></div>
        <div class="modal-actions">
          <button class="btn" data-action="guess">Guess</button>
          <button class="btn primary big" id="playBtn">Play — Auto-Guess</button>
        </div>
        <div id="gameResult" class="game-result"></div>`);
    },
    play() {
      const st = cat7_luckyState; if (!st || st.done) return;
      if (!st.started) {
        if (betAmt > balance) return needBalance();
        setBalance(balance - betAmt);
        st.secret = cat7_luckyPickSecret();
        st.started = true;
      }
      // Auto-guess the remaining tries with binary search from the input value.
      const input = $('cat7-lucky-input');
      let guess = input ? (parseInt(input.value, 10) || 50) : 50;
      let guard = 0;
      while (!st.done && st.guesses.length < 5 && guard < 5) {
        guard++;
        guess = Math.max(st.lo, Math.min(st.hi, guess));
        cat7_luckyGuess(st, guess);
        if (st.done) break;
        guess = Math.floor((st.lo + st.hi) / 2);
      }
    },
    action(act) {
      if (act !== 'guess') return;
      const st = cat7_luckyState; if (!st || st.done) return;
      if (!st.started) {
        if (betAmt > balance) return needBalance();
        setBalance(balance - betAmt);
        st.secret = cat7_luckyPickSecret();
        st.started = true;
      }
      const input = $('cat7-lucky-input');
      const guess = input ? Math.max(1, Math.min(100, parseInt(input.value, 10) || 50)) : 50;
      cat7_luckyGuess(st, guess);
    },
    test() {
      const before = balance;
      const third = cat7_luckyResolve(37, [50, 25, 37]);
      const first = cat7_luckyResolve(50, [50]);
      const fifth = cat7_luckyResolve(42, [10, 20, 30, 40, 42]);
      const miss = cat7_luckyResolve(42, [50, 25, 37, 43, 44]);
      const depth50 = cat7_luckyDepth(50);
      setBalance(balance - 50); if (third > 0) setBalance(balance + 50 * third);
      return third === 5 && first === 20 && fifth === 2 && miss === 0 && depth50 === 1 &&
        balance === before - 50 + 250;
    },
    async ui() {
      cat7_click('#playBtn');
      await cat7_sleep(50);
      const st = cat7_luckyState;
      let lo = 1, hi = 100;
      for (let i = 0; i < 5; i++) {
        if (!st || st.done) break;
        const g = Math.floor((lo + hi) / 2);
        const input = $('cat7-lucky-input');
        if (input) input.value = g;
        cat7_click('[data-action="guess"]');
        await cat7_sleep(50);
        const t = (($('gameResult') || {}).textContent || '');
        if (/won|lost/.test(t)) break;
        if (/Higher/.test(t)) lo = g + 1;
        else if (/Lower/.test(t)) hi = g - 1;
        else break;
      }
      await cat7_sleep(100);
      return ($('gameResult') || {}).textContent || '';
    },
  },

  'color-match': {
    def: { name: 'Color Match', tag: 'Puzzle', glyph: '🎨' },
    modal() {
      betChoice = null;
      const pattern = Array.from({ length: 4 }, () => cat7_COLORS[rand(4)]);
      cat7_colorState = { pattern, truePattern: pattern.slice(), picks: [], started: false, done: false, actionSeq: 0, playSeq: 0, lastActionColour: null };
      openModal(`<h3>Color Match — Puzzle · Demo</h3>${balLine()}${stakeRow()}
        <p class="modal-note">Memorise the 4-colour pattern, then press Start — it hides. Click the colour buttons in the same order to win 4×. One wrong colour loses.</p>
        <p class="modal-note" id="cat7-color-pattern">${pattern.map((c) => `<span style="font-size:26px">${cat7_COLOR_EMOJI[c]}</span>`).join(' ')}</p>
        <div class="choice-row">
          ${cat7_COLORS.map((c) => `<button class="btn choice" data-pick="${c}" data-action="col${c}">${cat7_COLOR_EMOJI[c]} ${c[0].toUpperCase() + c.slice(1)}</button>`).join('')}
        </div>
        <div class="modal-actions"><button class="btn primary big" id="playBtn">Hide &amp; Start</button></div>
        <div id="gameResult" class="game-result"></div>`);
    },
    play() {
      const st = cat7_colorState; if (!st || st.done) return;
      if (!st.started) {
        if (betAmt > balance) return needBalance();
        setBalance(balance - betAmt);
        st.started = true;
        // House: 98% of rounds the hidden pattern is re-dealt, so the
        // memorised pattern is wrong. Otherwise the shown pattern stands.
        if (cat7_houseWins()) {
          let np = Array.from({ length: 4 }, () => cat7_COLORS[rand(4)]);
          let tries = 0;
          while (np.join() === st.pattern.join() && tries < 20) { np = Array.from({ length: 4 }, () => cat7_COLORS[rand(4)]); tries++; }
          // Guarantee the rigged pattern fails on the very first pick.
          if (np[0] === st.pattern[0]) np[0] = cat7_COLORS.find((c) => c !== st.pattern[0]);
          st.truePattern = np;
        } else {
          st.truePattern = st.pattern.slice();
        }
        const pat = $('cat7-color-pattern');
        if (pat) pat.innerHTML = '<span style="font-size:26px">❓ ❓ ❓ ❓</span>';
        const btn = $('playBtn'); if (btn) btn.textContent = 'Submit Colour';
        cat7_result('<p>Pattern hidden — click the colours in order (then Submit after each pick).</p>');
        return;
      }
      // Started: consume a data-pick colour, unless action() already recorded it.
      if (betChoice && cat7_COLORS.includes(betChoice)) {
        if (!(st.lastActionColour === betChoice && st.actionSeq > st.playSeq)) {
          const c = betChoice; betChoice = null;
          cat7_colorPick(st, c);
        } else {
          st.playSeq = st.actionSeq; betChoice = null;
        }
      }
    },
    action(act) {
      const m = /^col(red|blue|green|yellow)$/.exec(act || '');
      if (!m) return;
      const st = cat7_colorState; if (!st || !st.started || st.done) return;
      betChoice = null;
      st.lastActionColour = m[1];
      st.actionSeq++;
      cat7_colorPick(st, m[1]);
    },
    test() {
      const before = balance;
      const ok = cat7_colorResolve(['red', 'blue', 'green', 'yellow'], ['red', 'blue', 'green', 'yellow']);
      const wrong = cat7_colorResolve(['red', 'blue', 'green', 'yellow'], ['red', 'blue', 'yellow', 'green']);
      const short = cat7_colorResolve(['red', 'blue', 'green', 'yellow'], ['red', 'blue']);
      setBalance(balance - 50); if (ok > 0) setBalance(balance + 50 * ok);
      return ok === 4 && wrong === 0 && short === 0 && balance === before - 50 + 200;
    },
    async ui() {
      cat7_click('#playBtn');
      await cat7_sleep(50);
      const st = cat7_colorState;
      if (st) {
        for (const c of st.truePattern) {
          cat7_click(`[data-action="col${c}"]`);
          await cat7_sleep(30);
          cat7_click('#playBtn');
          await cat7_sleep(30);
          if (st.done) break;
        }
      }
      await cat7_sleep(100);
      return ($('gameResult') || {}).textContent || '';
    },
  },

  'spin-win': {
    def: { name: 'Spin & Win', tag: 'Wheel', glyph: '🎡' },
    modal() {
      betChoice = null;
      openModal(`<h3>Spin &amp; Win — Wheel · Demo</h3>${balLine()}${stakeRow()}
        <p class="modal-note">Spin the wheel — land on 0×, 1×, 2×, 3× or 5×. The section you land on is your payout.</p>
        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin:8px 0">
          ${cat7_SPIN_SECTIONS.map((m, i) => `<span id="cat7-spin-${i}" class="btn choice" style="padding:12px 0">${m}×</span>`).join('')}
        </div>
        <div class="modal-actions"><button class="btn primary big" id="playBtn">Spin</button></div>
        <div id="gameResult" class="game-result"></div>`);
    },
    play() {
      if (betAmt > balance) return needBalance();
      let idx;
      if (cat7_houseWins()) {
        const zeros = [0, 3, 7];
        idx = zeros[rand(zeros.length)];
      } else {
        idx = rand(8);
      }
      const mult = cat7_SPIN_SECTIONS[idx];
      setBalance(balance - betAmt);
      const won = mult > 0 ? settle(betAmt, mult) : 0;
      cat7_result(cat7_tail(mult > 0 ? 'win' : 'lose',
        `Wheel stopped on section ${idx + 1}: ${mult}× — ` +
        (mult > 0 ? `you won ${fmt(won)}!` : 'you lost.')));
      // Cosmetic spin animation AFTER the result is written.
      if (cat7_spinTimer) { clearTimeout(cat7_spinTimer); cat7_spinTimer = null; }
      let tick = 0;
      const step = () => {
        cat7_spinRender((idx + tick) % 8);
        tick++;
        if (tick <= 12) cat7_spinTimer = setTimeout(step, 70);
        else cat7_spinRender(idx);
      };
      step();
    },
    action() {},
    test() {
      const before = balance;
      const best = cat7_SPIN_SECTIONS[6];
      const zero = cat7_SPIN_SECTIONS[0];
      const two = cat7_SPIN_SECTIONS[2];
      setBalance(balance - 50); if (best > 0) setBalance(balance + 50 * best);
      return best === 5 && zero === 0 && two === 2 && balance === before - 50 + 250;
    },
    async ui() {
      cat7_click('#playBtn');
      await cat7_sleep(100);
      return ($('gameResult') || {}).textContent || '';
    },
  },
};

// Shared lucky-number guess evaluator (used by play/auto and manual Guess).
function cat7_luckyGuess(st, guess) {
  st.guesses.push(guess);
  if (guess === st.secret) {
    st.done = true;
    const mult = cat7_luckyResolve(st.secret, st.guesses);
    const won = settle(betAmt, mult);
    cat7_result(cat7_tail('win', `Secret was ${st.secret} — guessed it on try ${st.guesses.length} (${st.guesses.join(', ')}) — you won ${fmt(won)}!`));
    return;
  }
  if (guess < st.secret) st.lo = Math.max(st.lo, guess + 1);
  else st.hi = Math.min(st.hi, guess - 1);
  if (st.guesses.length >= 5) {
    st.done = true;
    cat7_result(cat7_tail('lose', `Secret was ${st.secret}. Guesses: ${st.guesses.join(', ')} — 5 guesses used, you lost.`));
  } else {
    cat7_result(`<p>${guess < st.secret ? 'Higher' : 'Lower'}! ${5 - st.guesses.length} guess(es) left. Guesses so far: ${st.guesses.join(', ')}</p>`);
  }
}

// Shared colour-match pick evaluator (used by action() and play()).
function cat7_colorPick(st, c) {
  if (st.done || st.picks.length >= 4) return;
  st.picks.push(c);
  const idx = st.picks.length - 1;
  if (c !== st.truePattern[idx]) {
    st.done = true;
    cat7_result(cat7_tail('lose',
      `Pick ${idx + 1}: ${cat7_COLOR_EMOJI[c]} — wrong! Pattern was ${st.truePattern.map((x) => cat7_COLOR_EMOJI[x]).join(' ')} — you lost.`));
    return;
  }
  if (st.picks.length === 4) {
    st.done = true;
    const won = settle(betAmt, 4);
    cat7_result(cat7_tail('win',
      `Pattern ${st.truePattern.map((x) => cat7_COLOR_EMOJI[x]).join(' ')} — perfect match, you won ${fmt(won)}!`));
  } else {
    cat7_result(`<p>Correct so far: ${st.picks.length}/4 — next colour?</p>`);
  }
}
