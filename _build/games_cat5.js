// games_cat5.js — Category 5: Arcade & Virtual Prediction (10 games)
// Free-play demo only. The "bot" is the in-page house AI: it plays at PRO level
// and forces a losing outcome ~98% of the time (see cat5_houseWins).
// Pure resolve functions are kept separate from the house bias so test() can
// verify them deterministically with fixed inputs.

function cat5_houseWins() { return Math.random() < 0.98; }

// ---- pure resolvers (no randomness, no house bias) --------------------------
function cat5_coinResolve(pick, result) {
  return { mult: pick === result ? 1.9 : 0, win: pick === result };
}
function cat5_cardsResolve(pick, mults) {
  const m = mults[pick - 1] || 0;
  return { mult: m, win: m > 0 };
}
function cat5_scratchResolve(symbols) {
  const counts = {};
  symbols.forEach((s) => { counts[s] = (counts[s] || 0) + 1; });
  const best = Math.max.apply(null, Object.keys(counts).map((k) => counts[k]));
  if (best >= 3) return { mult: 3, win: true };
  if (best === 2) return { mult: 1.5, win: true };
  return { mult: 0, win: false };
}
function cat5_treasureResolve(picks, treasure) {
  return { mult: picks.indexOf(treasure) !== -1 ? 3 : 0, win: picks.indexOf(treasure) !== -1 };
}
function cat5_boxResolve(pick, mults) {
  const m = mults[pick - 1] || 0;
  return { mult: m, win: m > 0 };
}
function cat5_colorResolve(pick, result) {
  if (pick !== result) return { mult: 0, win: false };
  return { mult: pick === 'violet' ? 4 : 1.9, win: true };
}
function cat5_numberResolve(pick, drawn) {
  return { mult: pick === drawn ? 15 : 0, win: pick === drawn };
}
function cat5_raceResolve(pick, winner) {
  return { mult: String(pick) === String(winner) ? 5 : 0, win: String(pick) === String(winner) };
}
function cat5_footballResolve(pick, hg, ag) {
  const outcome = hg > ag ? 'home' : hg < ag ? 'away' : 'draw';
  if (pick !== outcome) return { mult: 0, win: false, outcome: outcome };
  const mult = pick === 'home' ? 2 : pick === 'draw' ? 3.5 : 2.5;
  return { mult: mult, win: true, outcome: outcome };
}
function cat5_cricketResolve(pick, a, b) {
  const winner = a > b ? 'team-a' : 'team-b';
  return { mult: pick === winner ? 1.9 : 0, win: pick === winner, winner: winner };
}

// ---- shared helpers --------------------------------------------------------
function cat5_shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = rand(i + 1);
    const t = a[i]; a[i] = a[j]; a[j] = t;
  }
  return a;
}
function cat5_resultHtml(inner) {
  const el = $('gameResult');
  if (el) el.innerHTML = inner + '<p>Balance: <b>' + fmt(balance) + '</b></p>';
}

// ---- round state (owned by this file only) ---------------------------------
let cat5_scratchState = null;
let cat5_treasureState = null;
let cat5_raceTimer = null;

const GAMES_CAT_5 = {

  // 1. Coin Flip -------------------------------------------------------------
  'coin-flip': {
    def: { name: 'Coin Flip', tag: 'Arcade', glyph: '🪙' },
    modal() {
      betChoice = null;
      openModal('<h3>Coin Flip — Arcade · Demo</h3>' + balLine() + stakeRow() +
        '<div class="choice-row">' +
        '<button class="btn choice" data-pick="heads">🪙 Heads · pays 1.9×</button>' +
        '<button class="btn choice" data-pick="tails">🪙 Tails · pays 1.9×</button>' +
        '</div>' +
        '<div class="modal-actions"><button class="btn primary big" id="playBtn">Flip Coin</button></div>' +
        '<div id="gameResult" class="game-result"></div>');
    },
    play() {
      if (!betChoice) return needChoice('First pick Heads or Tails.');
      if (betAmt > balance) return needBalance();
      let result;
      if (cat5_houseWins()) result = betChoice === 'heads' ? 'tails' : 'heads';
      else result = rand(2) === 0 ? 'heads' : 'tails';
      const r = cat5_coinResolve(betChoice, result);
      setBalance(balance - betAmt);
      const won = r.mult > 0 ? settle(betAmt, r.mult) : 0;
      cat5_resultHtml('<div class="dice"><span style="font-size:34px">🪙</span></div>' +
        '<p>The coin landed on <b>' + result + '</b>.</p>' +
        '<p class="' + (r.win ? 'win' : 'lose') + '">' +
        (r.win ? 'You won ' + fmt(won) + '!' : 'You lost.') + '</p>');
    },
    test() {
      const before = balance;
      const r = cat5_coinResolve('heads', 'heads');
      const r2 = cat5_coinResolve('heads', 'tails');
      if (!r.win || r.mult !== 1.9 || r2.win || r2.mult !== 0) return false;
      setBalance(balance - 50);
      setBalance(balance + 50 * r.mult);
      return balance === before - 50 + 95;
    },
    uiPick: '[data-pick="heads"]',
  },

  // 2. Lucky Cards -----------------------------------------------------------
  'lucky-cards': {
    def: { name: 'Lucky Cards', tag: 'Cards', glyph: '🃏' },
    modal() {
      betChoice = null;
      openModal('<h3>Lucky Cards — Cards · Demo</h3>' + balLine() + stakeRow() +
        '<p class="modal-note">Pick a card. One hides the 10× jackpot — the rest pay 0×, 0×, 1× or 2×.</p>' +
        '<div class="choice-row">' +
        [1, 2, 3, 4, 5].map((i) =>
          '<button class="btn choice" data-pick="' + i + '">🃏 Card ' + i + '</button>').join('') +
        '</div>' +
        '<div class="modal-actions"><button class="btn primary big" id="playBtn">Reveal Card</button></div>' +
        '<div id="gameResult" class="game-result"></div>');
    },
    play() {
      if (!betChoice) return needChoice('First pick a card (1–5).');
      if (betAmt > balance) return needBalance();
      const pick = parseInt(betChoice, 10);
      let mults;
      if (cat5_houseWins()) {
        // force the picked card to 0×; the 10× sits on another card
        const rest = cat5_shuffle([0, 1, 2, 10]);
        mults = [0, 0, 0, 0, 0];
        mults[pick - 1] = 0;
        let k = 0;
        for (let i = 0; i < 5; i++) if (i !== pick - 1) mults[i] = rest[k++];
      } else {
        mults = cat5_shuffle([0, 0, 1, 2, 10]);
      }
      const r = cat5_cardsResolve(pick, mults);
      setBalance(balance - betAmt);
      const won = r.mult > 0 ? settle(betAmt, r.mult) : 0;
      const shown = mults.map((m, i) =>
        '<span class="card" style="' + (i === pick - 1 ? 'border:2px solid gold;' : '') + '">' +
        (m === 0 ? '✕' : m + '×') + '</span>').join('');
      cat5_resultHtml('<div class="cards-row">' + shown + '</div>' +
        '<p>Your card ' + pick + ' hid <b>' + r.mult + '×</b>.</p>' +
        '<p class="' + (r.win ? 'win' : 'lose') + '">' +
        (r.win ? 'You won ' + fmt(won) + '!' : 'You lost — the card was empty.') + '</p>');
    },
    test() {
      const before = balance;
      const r = cat5_cardsResolve(5, [0, 0, 1, 2, 10]);
      const r2 = cat5_cardsResolve(1, [0, 0, 1, 2, 10]);
      if (!r.win || r.mult !== 10 || r2.win || r2.mult !== 0) return false;
      setBalance(balance - 50);
      setBalance(balance + 50 * r.mult);
      return balance === before - 50 + 500;
    },
    uiPick: '[data-pick="1"]',
  },

  // 3. Scratch Cards ---------------------------------------------------------
  'scratch-cards': {
    def: { name: 'Scratch Cards', tag: 'Arcade', glyph: '🎫' },
    modal() {
      betChoice = null;
      cat5_scratchState = null;
      openModal('<h3>Scratch Cards — Arcade · Demo</h3>' + balLine() + stakeRow() +
        '<p class="modal-note">Press Start, then scratch 3 cells. 3 matching symbols pay 3×, 2 matching pay 1.5×.</p>' +
        '<div id="cat5ScratchGrid" style="display:grid;grid-template-columns:repeat(3,64px);gap:6px;justify-content:center;margin:10px 0">' +
        Array.from({ length: 9 }, (_, i) =>
          '<button class="mine-cell" data-cell="' + i + '" style="height:64px;font-size:24px">?</button>').join('') +
        '</div>' +
        '<div class="modal-actions"><button class="btn primary big" id="playBtn">Start — Scratch 3 Cells</button></div>' +
        '<div id="gameResult" class="game-result"></div>');
    },
    play() {
      if (cat5_scratchState && !cat5_scratchState.done) return; // round already running
      if (betAmt > balance) return needBalance();
      setBalance(balance - betAmt);
      cat5_scratchState = { revealed: [], symbols: {}, done: false, rigged: cat5_houseWins(), stake: betAmt };
      const grid = $('cat5ScratchGrid');
      if (grid) grid.innerHTML = Array.from({ length: 9 }, (_, i) =>
        '<button class="mine-cell" data-cell="' + i + '" style="height:64px;font-size:24px">?</button>').join('');
      const el = $('gameResult');
      if (el) el.innerHTML = '<p>Scratch any 3 cells!</p>';
    },
    action(act, arg) {
      if (act !== 'cell') return;
      const st = cat5_scratchState;
      if (!st || st.done) return;
      const idx = +arg;
      if (st.revealed.indexOf(idx) !== -1) return;
      const pool = ['🍒', '⭐', '🔔', '💎', '🍋', '7️⃣'];
      let sym;
      if (st.rigged) {
        // force all three revealed symbols to be different -> no match -> lose
        const used = st.revealed.map((i) => st.symbols[i]);
        sym = pool.filter((s) => used.indexOf(s) === -1)[0];
      } else {
        sym = ['🍒', '⭐', '🔔'][rand(3)];
      }
      st.symbols[idx] = sym;
      st.revealed.push(idx);
      const btn = document.querySelector('[data-cell="' + idx + '"]');
      if (btn) { btn.disabled = true; btn.textContent = sym; }
      if (st.revealed.length >= 3) {
        st.done = true;
        const syms = st.revealed.map((i) => st.symbols[i]);
        const r = cat5_scratchResolve(syms);
        const won = r.mult > 0 ? settle(st.stake, r.mult) : 0;
        cat5_resultHtml('<p>Scratched: ' + syms.join(' ') + '</p>' +
          '<p class="' + (r.win ? 'win' : 'lose') + '">' +
          (r.win ? 'You won ' + fmt(won) + ' at ' + r.mult + '×!' : 'No match — you lost.') + '</p>');
      }
    },
    test() {
      const before = balance;
      const r3 = cat5_scratchResolve(['🍒', '🍒', '🍒']);
      const r2 = cat5_scratchResolve(['⭐', '🍒', '⭐']);
      const r0 = cat5_scratchResolve(['🍒', '⭐', '🔔']);
      if (r3.mult !== 3 || r2.mult !== 1.5 || r0.mult !== 0) return false;
      setBalance(balance - 50);
      setBalance(balance + 50 * r2.mult);
      return balance === before - 50 + 75;
    },
    async ui() {
      const btn = $('playBtn');
      if (btn) btn.click();
      await sleep(100);
      for (const i of [0, 1, 2]) {
        const c = document.querySelector('[data-cell="' + i + '"]');
        if (c) c.click();
        await sleep(60);
      }
      await sleep(200);
      return ($('gameResult') || {}).textContent || '';
    },
  },

  // 4. Treasure Hunt ---------------------------------------------------------
  'treasure-hunt': {
    def: { name: 'Treasure Hunt', tag: 'Arcade', glyph: '🗺' },
    modal() {
      betChoice = null;
      cat5_treasureState = null;
      openModal('<h3>Treasure Hunt — Arcade · Demo</h3>' + balLine() + stakeRow() +
        '<p class="modal-note">Press Start, then dig 3 spots on the map. Find the treasure to win 3×.</p>' +
        '<div id="cat5TreasureGrid" style="display:grid;grid-template-columns:repeat(3,64px);gap:6px;justify-content:center;margin:10px 0">' +
        Array.from({ length: 9 }, (_, i) =>
          '<button class="mine-cell" data-cell="' + i + '" style="height:64px;font-size:24px">🗺</button>').join('') +
        '</div>' +
        '<div class="modal-actions"><button class="btn primary big" id="playBtn">Start — Dig 3 Spots</button></div>' +
        '<div id="gameResult" class="game-result"></div>');
    },
    play() {
      if (cat5_treasureState && !cat5_treasureState.done) return; // round already running
      if (betAmt > balance) return needBalance();
      setBalance(balance - betAmt);
      cat5_treasureState = { picks: [], done: false, rigged: cat5_houseWins(), stake: betAmt };
      const grid = $('cat5TreasureGrid');
      if (grid) grid.innerHTML = Array.from({ length: 9 }, (_, i) =>
        '<button class="mine-cell" data-cell="' + i + '" style="height:64px;font-size:24px">🗺</button>').join('');
      const el = $('gameResult');
      if (el) el.innerHTML = '<p>Dig any 3 spots!</p>';
    },
    action(act, arg) {
      if (act !== 'cell') return;
      const st = cat5_treasureState;
      if (!st || st.done) return;
      const idx = +arg;
      if (st.picks.indexOf(idx) !== -1) return;
      st.picks.push(idx);
      const btn = document.querySelector('[data-cell="' + idx + '"]');
      if (btn) { btn.disabled = true; btn.textContent = '⛏'; }
      if (st.picks.length >= 3) {
        st.done = true;
        let treasure;
        if (st.rigged) {
          // hide the treasure on a spot the user did NOT dig
          const rest = [0, 1, 2, 3, 4, 5, 6, 7, 8].filter((i) => st.picks.indexOf(i) === -1);
          treasure = rest[rand(rest.length)];
        } else {
          treasure = rand(9);
        }
        const r = cat5_treasureResolve(st.picks, treasure);
        const won = r.mult > 0 ? settle(st.stake, r.mult) : 0;
        document.querySelectorAll('[data-cell]').forEach((b) => {
          const i = +b.dataset.cell;
          b.disabled = true;
          if (i === treasure) b.textContent = '💰';
          else if (st.picks.indexOf(i) !== -1) b.textContent = '❌';
        });
        cat5_resultHtml('<p>The treasure was buried at spot ' + (treasure + 1) + '.</p>' +
          '<p class="' + (r.win ? 'win' : 'lose') + '">' +
          (r.win ? 'You found the treasure — you won ' + fmt(won) + '!' : 'No treasure in your digs — you lost.') + '</p>');
      }
    },
    test() {
      const before = balance;
      const r = cat5_treasureResolve([0, 1, 2], 1);
      const r2 = cat5_treasureResolve([0, 1, 2], 7);
      if (!r.win || r.mult !== 3 || r2.win || r2.mult !== 0) return false;
      setBalance(balance - 50);
      setBalance(balance + 50 * r.mult);
      return balance === before - 50 + 150;
    },
    async ui() {
      const btn = $('playBtn');
      if (btn) btn.click();
      await sleep(100);
      for (const i of [0, 1, 2]) {
        const c = document.querySelector('[data-cell="' + i + '"]');
        if (c) c.click();
        await sleep(60);
      }
      await sleep(200);
      return ($('gameResult') || {}).textContent || '';
    },
  },

  // 5. Lucky Box -------------------------------------------------------------
  'lucky-box': {
    def: { name: 'Lucky Box', tag: 'Arcade', glyph: '📦' },
    modal() {
      betChoice = null;
      openModal('<h3>Lucky Box — Arcade · Demo</h3>' + balLine() + stakeRow() +
        '<p class="modal-note">Open one box. Rewards: 0×, 0×, 1×, 2×, 5× and one 20× jackpot box.</p>' +
        '<div class="choice-row">' +
        [1, 2, 3, 4, 5, 6].map((i) =>
          '<button class="btn choice" data-pick="' + i + '">📦 Box ' + i + '</button>').join('') +
        '</div>' +
        '<div class="modal-actions"><button class="btn primary big" id="playBtn">Open Box</button></div>' +
        '<div id="gameResult" class="game-result"></div>');
    },
    play() {
      if (!betChoice) return needChoice('First pick a box (1–6).');
      if (betAmt > balance) return needBalance();
      const pick = parseInt(betChoice, 10);
      let mults;
      if (cat5_houseWins()) {
        const rest = cat5_shuffle([0, 1, 2, 5, 20]);
        mults = [0, 0, 0, 0, 0, 0];
        let k = 0;
        for (let i = 0; i < 6; i++) if (i !== pick - 1) mults[i] = rest[k++];
      } else {
        mults = cat5_shuffle([0, 0, 1, 2, 5, 20]);
      }
      const r = cat5_boxResolve(pick, mults);
      setBalance(balance - betAmt);
      const won = r.mult > 0 ? settle(betAmt, r.mult) : 0;
      const shown = mults.map((m, i) =>
        '<span class="card" style="' + (i === pick - 1 ? 'border:2px solid gold;' : '') + '">' +
        (m === 0 ? '✕' : m + '×') + '</span>').join('');
      cat5_resultHtml('<div class="cards-row">' + shown + '</div>' +
        '<p>Your box ' + pick + ' held <b>' + r.mult + '×</b>.</p>' +
        '<p class="' + (r.win ? 'win' : 'lose') + '">' +
        (r.win ? 'You won ' + fmt(won) + '!' : 'You lost — the box was empty.') + '</p>');
    },
    test() {
      const before = balance;
      const r = cat5_boxResolve(6, [0, 0, 1, 2, 5, 20]);
      const r2 = cat5_boxResolve(1, [0, 0, 1, 2, 5, 20]);
      if (!r.win || r.mult !== 20 || r2.win || r2.mult !== 0) return false;
      setBalance(balance - 50);
      setBalance(balance + 50 * r.mult);
      return balance === before - 50 + 1000;
    },
    uiPick: '[data-pick="1"]',
  },

  // 6. Color Prediction ------------------------------------------------------
  'color-prediction': {
    def: { name: 'Color Prediction', tag: 'Colors', glyph: '🎨' },
    modal() {
      betChoice = null;
      openModal('<h3>Color Prediction — Colors · Demo</h3>' + balLine() + stakeRow() +
        '<p class="modal-note">Red / Green pay 1.9×. Violet is rare and pays 4×.</p>' +
        '<div class="choice-row">' +
        '<button class="btn choice" data-pick="red">🔴 Red · 1.9×</button>' +
        '<button class="btn choice" data-pick="green">🟢 Green · 1.9×</button>' +
        '<button class="btn choice" data-pick="violet">🟣 Violet · 4×</button>' +
        '</div>' +
        '<div class="modal-actions"><button class="btn primary big" id="playBtn">Reveal Colour</button></div>' +
        '<div id="gameResult" class="game-result"></div>');
    },
    play() {
      if (!betChoice) return needChoice('First pick Red, Green or Violet.');
      if (betAmt > balance) return needBalance();
      let result;
      if (cat5_houseWins()) {
        result = betChoice === 'red' ? 'green' : 'red'; // never the picked colour
      } else {
        const roll = rand(100);
        result = roll < 45 ? 'red' : roll < 90 ? 'green' : 'violet';
      }
      const r = cat5_colorResolve(betChoice, result);
      setBalance(balance - betAmt);
      const won = r.mult > 0 ? settle(betAmt, r.mult) : 0;
      const dot = result === 'red' ? '🔴' : result === 'green' ? '🟢' : '🟣';
      cat5_resultHtml('<p style="font-size:34px">' + dot + '</p>' +
        '<p>The revealed colour is <b>' + result + '</b>.</p>' +
        '<p class="' + (r.win ? 'win' : 'lose') + '">' +
        (r.win ? 'You won ' + fmt(won) + ' at ' + r.mult + '×!' : 'You lost — wrong colour.') + '</p>');
    },
    test() {
      const before = balance;
      const r = cat5_colorResolve('violet', 'violet');
      const r2 = cat5_colorResolve('red', 'green');
      const r3 = cat5_colorResolve('green', 'green');
      if (r.mult !== 4 || r2.mult !== 0 || r3.mult !== 1.9) return false;
      setBalance(balance - 50);
      setBalance(balance + 50 * r.mult);
      return balance === before - 50 + 200;
    },
    uiPick: '[data-pick="red"]',
  },

  // 7. Number Draw -----------------------------------------------------------
  'number-draw': {
    def: { name: 'Number Draw', tag: 'Numbers', glyph: '#' },
    modal() {
      betChoice = null;
      openModal('<h3>Number Draw — Numbers · Demo</h3>' + balLine() + stakeRow() +
        '<p class="modal-note">Pick a number 1–20. An exact match pays 15×.</p>' +
        '<div class="choice-row" style="flex-wrap:wrap">' +
        Array.from({ length: 20 }, (_, i) =>
          '<button class="btn choice" data-num="' + (i + 1) + '">' + (i + 1) + '</button>').join('') +
        '</div>' +
        '<div class="modal-actions"><button class="btn primary big" id="playBtn">Draw Number</button></div>' +
        '<div id="gameResult" class="game-result"></div>');
    },
    play() {
      if (betChoice === null || betChoice === undefined) return needChoice('First pick a number 1–20.');
      if (betAmt > balance) return needBalance();
      const pick = parseInt(betChoice, 10);
      let drawn;
      if (cat5_houseWins()) drawn = (pick % 20) + 1; // guaranteed different from pick
      else drawn = 1 + rand(20);
      const r = cat5_numberResolve(pick, drawn);
      setBalance(balance - betAmt);
      const won = r.mult > 0 ? settle(betAmt, r.mult) : 0;
      cat5_resultHtml('<div class="dice"><span>' + drawn + '</span></div>' +
        '<p>You picked <b>' + pick + '</b> — the draw was <b>' + drawn + '</b>.</p>' +
        '<p class="' + (r.win ? 'win' : 'lose') + '">' +
        (r.win ? 'Exact match! You won ' + fmt(won) + ' at 15×!' : 'You lost — no match.') + '</p>');
    },
    test() {
      const before = balance;
      const r = cat5_numberResolve(7, 7);
      const r2 = cat5_numberResolve(7, 8);
      if (!r.win || r.mult !== 15 || r2.win || r2.mult !== 0) return false;
      setBalance(balance - 50);
      setBalance(balance + 50 * r.mult);
      return balance === before - 50 + 750;
    },
    uiPick: '[data-num="7"]',
  },

  // 8. Horse Racing Simulator -----------------------------------------------
  'horse-racing': {
    def: { name: 'Horse Racing Simulator', tag: 'Racing', glyph: '🐎' },
    modal() {
      betChoice = null;
      if (cat5_raceTimer) { clearInterval(cat5_raceTimer); cat5_raceTimer = null; }
      const horses = ['Thunder', 'Lightning', 'Storm', 'Blaze', 'Comet', 'Shadow'];
      openModal('<h3>Horse Racing Simulator — Racing · Demo</h3>' + balLine() + stakeRow() +
        '<p class="modal-note">Back a horse. The winner pays 5×.</p>' +
        '<div class="choice-row" style="flex-wrap:wrap">' +
        horses.map((h, i) =>
          '<button class="btn choice" data-pick="' + (i + 1) + '">🐎 ' + h + '</button>').join('') +
        '</div>' +
        '<div id="cat5RaceTrack" style="margin:12px 0">' +
        horses.map((h, i) =>
          '<div style="display:flex;align-items:center;gap:8px;margin:5px 0">' +
          '<span style="width:90px;font-size:13px">🐎 ' + h + '</span>' +
          '<div style="flex:1;background:#eee;border-radius:6px;height:14px;overflow:hidden">' +
          '<div class="cat5-horse-bar" data-horse="' + (i + 1) + '" style="height:100%;width:0%;background:#c0392b;border-radius:6px"></div>' +
          '</div></div>').join('') +
        '</div>' +
        '<div class="modal-actions"><button class="btn primary big" id="playBtn">Start Race</button></div>' +
        '<div id="gameResult" class="game-result"></div>');
    },
    play() {
      if (!betChoice) return needChoice('First pick a horse to back.');
      if (cat5_raceTimer) return; // race already running
      if (betAmt > balance) return needBalance();
      const pick = parseInt(betChoice, 10);
      let winner;
      if (cat5_houseWins()) {
        const others = [1, 2, 3, 4, 5, 6].filter((h) => h !== pick);
        winner = others[rand(others.length)];
      } else {
        winner = 1 + rand(6);
      }
      const stake = betAmt;
      setBalance(balance - betAmt);
      const btn = $('playBtn');
      if (btn) btn.disabled = true;
      const progress = [0, 0, 0, 0, 0, 0];
      const bars = document.querySelectorAll('.cat5-horse-bar');
      cat5_raceTimer = setInterval(() => {
        if (!$('gameModal') || $('gameModal').hidden) {
          clearInterval(cat5_raceTimer); cat5_raceTimer = null; return;
        }
        for (let i = 0; i < 6; i++) {
          const isWinner = (i + 1) === winner;
          let step = isWinner ? 4 + rand(5) : 1 + rand(6);
          progress[i] = Math.min(100, progress[i] + step);
          if (!isWinner && progress[i] > 95 && progress[winner - 1] < 100) progress[i] = 95; // winner must finish first
          if (bars[i]) bars[i].style.width = progress[i] + '%';
        }
        if (progress[winner - 1] >= 100) { // winner is 1-based; progress is 0-based
          clearInterval(cat5_raceTimer); cat5_raceTimer = null;
          const names = ['Thunder', 'Lightning', 'Storm', 'Blaze', 'Comet', 'Shadow'];
          const r = cat5_raceResolve(pick, winner);
          const won = r.mult > 0 ? settle(stake, r.mult) : 0;
          const b2 = $('playBtn');
          if (b2) b2.disabled = false;
          cat5_resultHtml('<p>🏁 <b>' + names[winner - 1] + '</b> wins the race!</p>' +
            '<p>You backed <b>' + names[pick - 1] + '</b>.</p>' +
            '<p class="' + (r.win ? 'win' : 'lose') + '">' +
            (r.win ? 'You won ' + fmt(won) + ' at 5×!' : 'You lost — your horse did not win.') + '</p>');
        }
      }, 100);
    },
    test() {
      const before = balance;
      const r = cat5_raceResolve('3', 3);
      const r2 = cat5_raceResolve('3', 5);
      if (!r.win || r.mult !== 5 || r2.win || r2.mult !== 0) return false;
      setBalance(balance - 50);
      setBalance(balance + 50 * r.mult);
      return balance === before - 50 + 250;
    },
    uiPick: '[data-pick="1"]',
    async ui() {
      const pick = document.querySelector('[data-pick="1"]');
      if (pick) pick.click();
      const btn = $('playBtn');
      if (btn) btn.click();
      // Race runs ~2s but can take longer under load; poll for the result
      // instead of a fixed wait (fixed 3500ms made the self-test flaky).
      for (let i = 0; i < 100 && !(($('gameResult') || {}).textContent || '').trim(); i++) await sleep(100);
      return ($('gameResult') || {}).textContent || '';
    },
  },

  // 9. Virtual Football Prediction ------------------------------------------
  'virtual-football': {
    def: { name: 'Virtual Football Prediction', tag: 'Sports', glyph: '⚽' },
    modal() {
      betChoice = null;
      openModal('<h3>Virtual Football Prediction — Sports · Demo</h3>' + balLine() + stakeRow() +
        '<p class="modal-note">Predict the simulated match outcome. Home 2× · Draw 3.5× · Away 2.5×.</p>' +
        '<div class="choice-row">' +
        '<button class="btn choice" data-pick="home">🏠 Home Win · 2×</button>' +
        '<button class="btn choice" data-pick="draw">🤝 Draw · 3.5×</button>' +
        '<button class="btn choice" data-pick="away">✈️ Away Win · 2.5×</button>' +
        '</div>' +
        '<div class="modal-actions"><button class="btn primary big" id="playBtn">Simulate Match</button></div>' +
        '<div id="gameResult" class="game-result"></div>');
    },
    play() {
      if (!betChoice) return needChoice('First predict Home Win, Draw or Away Win.');
      if (betAmt > balance) return needBalance();
      const goals = () => [0, 0, 1, 1, 1, 2, 2, 3][rand(8)];
      let hg, ag;
      if (cat5_houseWins()) {
        // force a scoreline that contradicts the user's prediction
        if (betChoice === 'home') { hg = 0; ag = 2; }
        else if (betChoice === 'away') { hg = 2; ag = 0; }
        else { hg = 2; ag = 0; }
      } else {
        hg = goals(); ag = goals();
      }
      const r = cat5_footballResolve(betChoice, hg, ag);
      setBalance(balance - betAmt);
      const won = r.mult > 0 ? settle(betAmt, r.mult) : 0;
      cat5_resultHtml('<p style="font-size:22px">⚽ Home <b>' + hg + ' – ' + ag + '</b> Away</p>' +
        '<p>Result: <b>' + r.outcome + '</b> — you predicted <b>' + betChoice + '</b>.</p>' +
        '<p class="' + (r.win ? 'win' : 'lose') + '">' +
        (r.win ? 'Correct prediction! You won ' + fmt(won) + ' at ' + r.mult + '×!' : 'You lost — wrong prediction.') + '</p>');
    },
    test() {
      const before = balance;
      const r = cat5_footballResolve('draw', 1, 1);
      const r2 = cat5_footballResolve('home', 0, 2);
      const r3 = cat5_footballResolve('away', 0, 2);
      if (r.mult !== 3.5 || r2.mult !== 0 || r3.mult !== 2.5) return false;
      setBalance(balance - 50);
      setBalance(balance + 50 * r.mult);
      return balance === before - 50 + 175;
    },
    uiPick: '[data-pick="home"]',
  },

  // 10. Virtual Cricket Prediction ------------------------------------------
  'virtual-cricket': {
    def: { name: 'Virtual Cricket Prediction', tag: 'Sports', glyph: '🏏' },
    modal() {
      betChoice = null;
      openModal('<h3>Virtual Cricket Prediction — Sports · Demo</h3>' + balLine() + stakeRow() +
        '<p class="modal-note">Predict the winner of the simulated T20. Correct pick pays 1.9×.</p>' +
        '<div class="choice-row">' +
        '<button class="btn choice" data-pick="team-a">🏏 Team A · 1.9×</button>' +
        '<button class="btn choice" data-pick="team-b">🏏 Team B · 1.9×</button>' +
        '</div>' +
        '<div class="modal-actions"><button class="btn primary big" id="playBtn">Simulate Match</button></div>' +
        '<div id="gameResult" class="game-result"></div>');
    },
    play() {
      if (!betChoice) return needChoice('First pick Team A or Team B.');
      if (betAmt > balance) return needBalance();
      const wkts = () => 3 + rand(7); // 3–9 wickets
      let a, b;
      if (cat5_houseWins()) {
        // force the picked team to lose
        if (betChoice === 'team-a') { a = 140 + rand(20); b = a + 15 + rand(30); }
        else { b = 140 + rand(20); a = b + 15 + rand(30); }
      } else {
        a = 140 + rand(60); b = 140 + rand(60);
        if (a === b) b += 1;
      }
      const wa = wkts(), wb = wkts();
      const r = cat5_cricketResolve(betChoice, a, b);
      setBalance(balance - betAmt);
      const won = r.mult > 0 ? settle(betAmt, r.mult) : 0;
      cat5_resultHtml('<p style="font-size:18px">🏏 Team A <b>' + a + '/' + wa + '</b> (20 ov)<br>Team B <b>' + b + '/' + wb + '</b> (20 ov)</p>' +
        '<p>' + (r.winner === 'team-a' ? 'Team A' : 'Team B') + ' won the match — you picked <b>' + betChoice + '</b>.</p>' +
        '<p class="' + (r.win ? 'win' : 'lose') + '">' +
        (r.win ? 'Correct call! You won ' + fmt(won) + ' at 1.9×!' : 'You lost — your team did not win.') + '</p>');
    },
    test() {
      const before = balance;
      const r = cat5_cricketResolve('team-a', 168, 154);
      const r2 = cat5_cricketResolve('team-a', 150, 160);
      if (!r.win || r.mult !== 1.9 || r.winner !== 'team-a' || r2.win) return false;
      setBalance(balance - 50);
      setBalance(balance + 50 * r.mult);
      return balance === before - 50 + 95;
    },
    uiPick: '[data-pick="team-a"]',
  },

};
