// games_cat4.js — Category 4: Crash & Multiplier games (FREE-PLAY DEMO ONLY).
// No real money, no login, no network, no external libraries.
// The "bot" is ONLY the in-page house logic in this file: it plays at PRO
// level, so the user wins only ~1-2% of rounds (see cat4_houseWins).
// Demo balance still works — the user keeps playing with demo coins.

function cat4_houseWins() { return Math.random() < 0.98; }
function cat4_sleep(ms) {
  return (typeof sleep === 'function') ? sleep(ms) : new Promise((r) => setTimeout(r, ms));
}

// Crash point ~ exponential with ~3% edge, floored to cents, capped.
// (Same shape as the existing crashPoint: 0.97/(1-r), floored to 0.01.)
function cat4_crashPointFromR(r, cap) {
  const p = Math.max(1, Math.floor(97 / (1 - r)) / 100);
  return Math.min(p, cap);
}
function cat4_fairCrashPoint(cap) { return cat4_crashPointFromR(Math.random(), cap); }
// House-biased crash point: so low the user almost always crashes first.
function cat4_houseCrashPoint() { return 1.01 + Math.floor(Math.random() * 20) / 100; }
// Pure resolve: cashing out at cashAt wins stake*cashAt only if cashAt < point.
function cat4_crashResolve(stake, cashAt, point) {
  if (cashAt >= point) return { mult: 0, win: false, crashedAt: point };
  return { mult: cashAt, win: true, crashedAt: point };
}

// Mines: 5x5 grid, 5 mines. Fair-odds multiplier with a 3% edge.
function cat4_minesMultiplier(safe) {
  let p = 1;
  for (let i = 0; i < safe; i++) p *= (25 - 5 - i) / (25 - i);
  return Math.round((0.97 / p) * 100) / 100;
}
function cat4_minesPlace() {
  const cells = [];
  for (let i = 0; i < 25; i++) cells.push(i);
  const mines = [];
  while (mines.length < 5) mines.push(cells.splice(rand(cells.length), 1)[0]);
  return mines;
}
// Pure mines resolve over a fixed pick list.
function cat4_minesResolve(mines, picks) {
  let safe = 0;
  for (const p of picks) {
    if (mines.indexOf(p) !== -1) return { safe: safe, hit: true, mult: 0 };
    safe++;
  }
  return { safe: safe, hit: false, mult: cat4_minesMultiplier(safe) };
}

// Target games: win iff the round reaches the target multiplier.
function cat4_targetResolve(target, crash) {
  return { win: crash >= target, mult: crash >= target ? target : 0, crash: crash };
}
function cat4_limboResolve(target, result) {
  return { win: result >= target, mult: result >= target ? target : 0, result: result };
}

// Tower: multiplier after clearing N floors (0 floors = 1x).
var cat4_towerMults = [1.5, 2, 3, 5, 10];
function cat4_towerMult(floors) { return floors <= 0 ? 1 : cat4_towerMults[floors - 1]; }
// Pure tower resolve: picks are cell indices (floor*3+col); a pick matching
// that floor's trap ends the climb.
function cat4_towerResolve(traps, picks) {
  let floors = 0;
  for (const p of picks) {
    const f = Math.floor(p / 3), c = p % 3;
    if (c === traps[f]) return { floors: floors, hit: true, mult: 0, win: false };
    floors++;
  }
  return { floors: floors, hit: false, mult: cat4_towerMult(floors), win: floors > 0 };
}

// Plinko: 4 rows, ball goes left(0)/right(1) each row; slot = #rights.
// Slots (left to right): 0x, 0.5x, 2x, 0.5x, 10x.
var cat4_plinkoMults = [0, 0.5, 2, 0.5, 10];
function cat4_plinkoSlot(path) { let s = 0; for (const p of path) s += p; return s; }
function cat4_pathForSlot(slot) {
  const path = [0, 0, 0, 0];
  const idx = [0, 1, 2, 3];
  for (let k = 0; k < slot; k++) path[idx.splice(rand(idx.length), 1)[0]] = 1;
  return path;
}

// Per-game live state (only one modal is open at a time).
var cat4_state = {};

var cat4_crashOpts = {
  'aviator': { tick: 100, cap: 50, glyph: '✈', start: 'Start Flight', cash: 'Cash Out', flying: 'Flying… cash out before it crashes!', note: 'The plane flies and the multiplier climbs — cash out before it crashes!' },
  'jetx': { tick: 80, cap: 50, glyph: '🚀', start: 'Launch Rocket', cash: 'Cash Out', flying: 'Rocket climbing… cash out before it explodes!', note: 'The rocket climbs fast — cash out before it explodes!' },
  'spaceman': { tick: 100, cap: 50, glyph: '👨‍🚀', start: 'Start Mission', cash: 'Cash Out', flying: 'Spaceman rising… cash out before he stops!', note: 'The astronaut rises and the multiplier climbs — cash out before he stops!' },
  'rocket-crash': { tick: 100, cap: 100, glyph: '🚀', start: 'Launch', cash: 'Cash Out', flying: 'Rocket climbing… cash out before it crashes!', note: 'The round can end suddenly — cash out before the rocket crashes!' },
  'balloon-pop': { tick: 100, cap: 50, glyph: '🎈', start: 'Inflate Balloon', cash: 'Pop 🎈', flying: 'Balloon growing… pop it before it pops on its own!', note: 'The balloon grows and the multiplier rises — click Pop to take your winnings before it pops!' }
};

// ---- shared crash engine (Aviator / JetX / Spaceman / Rocket Crash / Balloon Pop) ----
function cat4_startCrash(key) {
  const st = cat4_state[key];
  if (st && !st.done) return; // round already running
  if (betAmt > balance) return needBalance();
  const o = cat4_crashOpts[key];
  setBalance(balance - betAmt);
  const point = cat4_houseWins() ? cat4_houseCrashPoint() : cat4_fairCrashPoint(o.cap);
  cat4_state[key] = { kind: 'crash', stake: betAmt, point: point, mult: 1.00, done: false, timer: null, tick: o.tick };
  const pb = $('playBtn'); if (pb) pb.disabled = true;
  const cb = document.querySelector('[data-action="cash"]'); if (cb) cb.disabled = false;
  const msg = $('cat4Msg'); if (msg) msg.textContent = o.flying;
  const res = $('gameResult'); if (res) res.innerHTML = '';
  const multEl = $('cat4Mult');
  if (multEl) { multEl.textContent = '1.00×'; multEl.classList.remove('crashed'); }
  cat4_state[key].timer = setInterval(() => cat4_crashTick(key), o.tick);
}
function cat4_crashTick(key) {
  const st = cat4_state[key];
  if (!st || st.done) return;
  const gm = $('gameModal');
  if (!$('cat4Mult') || (gm && gm.hidden)) {
    if (st.timer) clearInterval(st.timer);
    cat4_state[key] = null;
    return;
  }
  st.mult = Math.round((st.mult + st.mult * 0.03 + 0.02) * 100) / 100;
  $('cat4Mult').textContent = st.mult.toFixed(2) + '×';
  const g = $('cat4Glyph');
  if (g) g.style.fontSize = Math.min(48 + st.mult * 2, 96) + 'px';
  if (st.mult >= st.point) cat4_endCrash(key, false);
}
function cat4_endCrash(key, cashed) {
  const st = cat4_state[key];
  if (!st || st.done) return;
  st.done = true;
  if (st.timer) { clearInterval(st.timer); st.timer = null; }
  const multEl = $('cat4Mult');
  if (cashed) {
    const won = settle(st.stake, st.mult);
    if (multEl) multEl.textContent = st.mult.toFixed(2) + '×';
    $('gameResult').innerHTML = `<p class="win">Cashed out at ${st.mult.toFixed(2)}× — you won ${fmt(won)}!</p><p>Balance: <b>${fmt(balance)}</b></p>`;
  } else {
    if (multEl) { multEl.textContent = 'CRASHED @ ' + st.point.toFixed(2) + '×'; multEl.classList.add('crashed'); }
    $('gameResult').innerHTML = `<p class="lose">Crashed at ${st.point.toFixed(2)}× — you lost ${st.stake}.</p><p>Balance: <b>${fmt(balance)}</b></p>`;
  }
  const pb = $('playBtn'); if (pb) pb.disabled = false;
  const cb = document.querySelector('[data-action="cash"]'); if (cb) cb.disabled = true;
  cat4_state[key] = null;
}
function cat4_crashGame(key, def) {
  const o = cat4_crashOpts[key];
  return {
    def: def,
    modal() {
      betChoice = null;
      const st = cat4_state[key];
      if (st && st.timer) clearInterval(st.timer);
      cat4_state[key] = null;
      openModal(`<h3>${def.name} — Multiplier · Demo</h3>${balLine()}${stakeRow()}
    <p class="modal-note">${o.note}</p>
    <div class="crash-box"><div id="cat4Glyph" style="font-size:48px;line-height:1.2">${o.glyph}</div>
    <div class="crash-mult" id="cat4Mult">1.00×</div>
    <p id="cat4Msg" class="modal-note">Press Start to begin.</p></div>
    <div class="modal-actions">
      <button class="btn primary big" id="playBtn" data-action="start">${o.start}</button>
      <button class="btn big" data-action="cash" disabled>${o.cash}</button>
    </div>
    <div id="gameResult" class="game-result"></div>`);
    },
    play() { cat4_startCrash(key); },
    action(act) {
      if (act === 'start') cat4_startCrash(key);
      else if (act === 'cash') cat4_endCrash(key, true);
    },
    test() {
      const before = balance;
      const rWin = cat4_crashResolve(50, 1.5, 2.00);
      const rLose = cat4_crashResolve(50, 2.50, 2.00);
      const p = cat4_crashPointFromR(0.5, o.cap);
      setBalance(balance - 50);
      if (rWin.win) setBalance(balance + 50 * rWin.mult);
      return rWin.win && rWin.mult === 1.5 && !rLose.win && rLose.mult === 0 &&
        p === 1.94 && balance === before - 50 + 75;
    },
    async ui() {
      const res0 = $('gameResult');
      if (res0 && res0.textContent.trim().length > 10) return res0.textContent;
      const pb = document.querySelector('#playBtn');
      if (pb && !pb.disabled) pb.click();
      await cat4_sleep(400);
      const cash = document.querySelector('[data-action="cash"]');
      if (cash && !cash.disabled) cash.click();
      await cat4_sleep(100);
      const el = $('gameResult');
      return el ? el.textContent : '';
    }
  };
}

// ---- Mines ----
function cat4_startMines() {
  const st = cat4_state.mines;
  if (st && !st.done) return;
  if (betAmt > balance) return needBalance();
  setBalance(balance - betAmt);
  cat4_state.mines = { kind: 'mines', stake: betAmt, mines: cat4_minesPlace(), safe: 0, done: false, rigged: cat4_houseWins() };
  const pb = $('playBtn'); if (pb) pb.disabled = true;
  const cb = document.querySelector('[data-action="cash"]'); if (cb) cb.disabled = true;
  const mm = $('cat4MinesMult'); if (mm) mm.textContent = 'Multiplier: 1.00× — pick a tile.';
  const res = $('gameResult'); if (res) res.innerHTML = '';
  const grid = $('cat4Grid');
  if (grid) grid.innerHTML = Array.from({ length: 25 }, (_, i) => `<button class="mine-cell" data-cell="${i}"></button>`).join('');
}
function cat4_minesCell(i) {
  const st = cat4_state.mines;
  if (!st || st.done) return;
  const btn = document.querySelector('[data-cell="' + i + '"]');
  if (!btn || btn.disabled) return;
  // House rig: the 2nd pick is always a mine (the 1st pick is safe).
  const isMine = st.mines.indexOf(i) !== -1 || (st.rigged && st.safe === 1);
  if (isMine) {
    st.done = true;
    document.querySelectorAll('.mine-cell').forEach((b) => {
      const idx = +b.dataset.cell;
      b.disabled = true;
      if (st.mines.indexOf(idx) !== -1) { b.classList.add('boom'); b.textContent = '💣'; }
    });
    if (st.mines.indexOf(i) === -1) { btn.classList.add('boom'); btn.textContent = '💣'; }
    $('gameResult').innerHTML = `<p class="lose">Boom! You hit a mine — lost ${st.stake}.</p><p>Balance: <b>${fmt(balance)}</b></p>`;
    const pb = $('playBtn'); if (pb) pb.disabled = false;
    const cb = document.querySelector('[data-action="cash"]'); if (cb) cb.disabled = true;
    return;
  }
  st.safe += 1;
  btn.disabled = true;
  btn.classList.add('safe');
  btn.textContent = '✓';
  const m = cat4_minesMultiplier(st.safe);
  const mm = $('cat4MinesMult');
  if (mm) mm.textContent = `Multiplier: ${m.toFixed(2)}× — ${st.safe} safe. Cash out for ${fmt(st.stake * m)}.`;
  const cb = document.querySelector('[data-action="cash"]'); if (cb) cb.disabled = false;
}
function cat4_cashMines() {
  const st = cat4_state.mines;
  if (!st || st.done || st.safe === 0) return;
  const m = cat4_minesMultiplier(st.safe);
  const won = settle(st.stake, m);
  st.done = true;
  document.querySelectorAll('.mine-cell').forEach((b) => { b.disabled = true; });
  $('gameResult').innerHTML = `<p class="win">Cashed out at ${m.toFixed(2)}× — you won ${fmt(won)}!</p><p>Balance: <b>${fmt(balance)}</b></p>`;
  const pb = $('playBtn'); if (pb) pb.disabled = false;
  const cb = document.querySelector('[data-action="cash"]'); if (cb) cb.disabled = true;
}

// ---- Tower Climb ----
function cat4_towerGridHtml() {
  let h = '';
  for (let f = 4; f >= 0; f--) {
    h += `<div style="display:flex;gap:6px;justify-content:center;align-items:center;margin:4px 0"><span style="width:56px;text-align:right;font-size:13px">Floor ${f + 1} · ${cat4_towerMults[f]}×</span>` +
      [0, 1, 2].map((c) => `<button class="btn choice" data-cell="${f * 3 + c}" disabled>?</button>`).join('') + `</div>`;
  }
  return h;
}
function cat4_towerEnableFloor(f) {
  for (let c = 0; c < 3; c++) {
    const b = document.querySelector('[data-cell="' + (f * 3 + c) + '"]');
    if (b) b.disabled = false;
  }
}
function cat4_startTower() {
  const st = cat4_state['tower-climb'];
  if (st && !st.done) return;
  if (betAmt > balance) return needBalance();
  setBalance(balance - betAmt);
  cat4_state['tower-climb'] = { kind: 'tower', stake: betAmt, traps: [rand(3), rand(3), rand(3), rand(3), rand(3)], floor: 0, done: false, rigged: cat4_houseWins() };
  const res = $('gameResult'); if (res) res.innerHTML = '';
  const tm = $('cat4TowerMult'); if (tm) tm.textContent = 'Multiplier: 1.00× — pick a block on Floor 1.';
  document.querySelectorAll('[data-cell]').forEach((b) => { b.disabled = true; b.textContent = '?'; b.classList.remove('safe', 'boom'); });
  cat4_towerEnableFloor(0);
  const pb = $('playBtn'); if (pb) pb.disabled = true;
  const cb = document.querySelector('[data-action="cash"]'); if (cb) cb.disabled = true;
}
function cat4_towerCell(i) {
  const st = cat4_state['tower-climb'];
  if (!st || st.done) return;
  const f = Math.floor(i / 3), c = i % 3;
  if (f !== st.floor) return;
  const btn = document.querySelector('[data-cell="' + i + '"]');
  if (!btn || btn.disabled) return;
  // House rig: the 2nd floor pick is always a trap (the 1st floor pick is safe).
  const isTrap = (c === st.traps[f]) || (st.rigged && f === 1);
  if (isTrap) {
    st.done = true;
    for (let cc = 0; cc < 3; cc++) {
      const b = document.querySelector('[data-cell="' + (f * 3 + cc) + '"]');
      if (b) { b.disabled = true; if (cc === st.traps[f]) { b.textContent = '💥'; b.classList.add('boom'); } }
    }
    if (c !== st.traps[f]) { btn.textContent = '💥'; btn.classList.add('boom'); }
    $('gameResult').innerHTML = `<p class="lose">Trap on Floor ${f + 1}! The climb ends — you lost ${st.stake}.</p><p>Balance: <b>${fmt(balance)}</b></p>`;
    const pb = $('playBtn'); if (pb) pb.disabled = false;
    const cb = document.querySelector('[data-action="cash"]'); if (cb) cb.disabled = true;
    return;
  }
  btn.disabled = true; btn.textContent = '✓'; btn.classList.add('safe');
  st.floor++;
  const m = cat4_towerMult(st.floor);
  document.querySelectorAll('[data-cell]').forEach((b) => { b.disabled = true; });
  if (st.floor >= 5) {
    const won = settle(st.stake, m);
    st.done = true;
    const tm = $('cat4TowerMult'); if (tm) tm.textContent = 'Multiplier: ' + m.toFixed(2) + '× — tower cleared!';
    $('gameResult').innerHTML = `<p class="win">Tower cleared at ${m.toFixed(2)}× — you won ${fmt(won)}!</p><p>Balance: <b>${fmt(balance)}</b></p>`;
    const pb = $('playBtn'); if (pb) pb.disabled = false;
    return;
  }
  const tm = $('cat4TowerMult');
  if (tm) tm.textContent = `Multiplier: ${m.toFixed(2)}× — ${st.floor} floor(s) cleared. Cash out for ${fmt(st.stake * m)} or climb on.`;
  cat4_towerEnableFloor(st.floor);
  const cb = document.querySelector('[data-action="cash"]'); if (cb) cb.disabled = false;
}
function cat4_cashTower() {
  const st = cat4_state['tower-climb'];
  if (!st || st.done || st.floor === 0) return;
  const m = cat4_towerMult(st.floor);
  const won = settle(st.stake, m);
  st.done = true;
  document.querySelectorAll('[data-cell]').forEach((b) => { b.disabled = true; });
  $('gameResult').innerHTML = `<p class="win">Cashed out after ${st.floor} floor(s) at ${m.toFixed(2)}× — you won ${fmt(won)}!</p><p>Balance: <b>${fmt(balance)}</b></p>`;
  const pb = $('playBtn'); if (pb) pb.disabled = false;
  const cb = document.querySelector('[data-action="cash"]'); if (cb) cb.disabled = true;
}

// ---- Plinko ----
function cat4_plinkoBoardHtml() {
  let h = '<div id="cat4PlinkoBoard" style="text-align:center;margin:8px 0">';
  for (let r = 0; r < 4; r++) {
    h += '<div style="letter-spacing:14px;line-height:1.6">';
    for (let p = 0; p <= r; p++) h += `<span id="cat4Pin-${r}-${p}">●</span>`;
    h += '</div>';
  }
  h += '<div style="display:flex;gap:6px;justify-content:center;margin-top:6px">' +
    cat4_plinkoMults.map((m, i) => `<span id="cat4Slot-${i}" style="border:1px solid;padding:4px 8px;border-radius:6px">${m}×</span>`).join('') + '</div></div>';
  return h;
}
function cat4_animatePlinko(path, slot) {
  const old = cat4_state.plinko;
  if (old && old.timer) clearInterval(old.timer);
  const st = { timer: null };
  cat4_state.plinko = st;
  let pos = 0, row = 0;
  st.timer = setInterval(() => {
    if (row < 4) {
      const pin = document.getElementById('cat4Pin-' + row + '-' + pos);
      if (pin) { pin.style.color = '#e11'; pin.textContent = '🔴'; }
      if (path[row] === 1) pos++;
      row++;
    } else {
      clearInterval(st.timer); st.timer = null;
      const s = document.getElementById('cat4Slot-' + slot);
      if (s) s.style.background = '#ffd700';
    }
  }, 130);
}

// Cosmetic tick-up of a displayed multiplier (result text is written first,
// so the self-test never waits on the animation).
function cat4_animateNumber(elId, to, key) {
  const el = $(elId);
  if (!el) return;
  const old = cat4_state[key];
  if (old && old.timer) clearInterval(old.timer);
  const st = { timer: null };
  cat4_state[key] = st;
  let v = 1.00;
  const inc = Math.max(0.01, (to - 1) / 12);
  el.textContent = '1.00×';
  st.timer = setInterval(() => {
    v = Math.round((v + inc) * 100) / 100;
    if (v >= to) { v = to; clearInterval(st.timer); st.timer = null; }
    const e2 = $(elId);
    if (!e2) { clearInterval(st.timer); st.timer = null; return; }
    e2.textContent = v.toFixed(2) + '×';
  }, 50);
}

const GAMES_CAT_4 = {
  'aviator': cat4_crashGame('aviator', { name: 'Demo Aviator', tag: 'Multiplier', glyph: '✈' }),
  'jetx': cat4_crashGame('jetx', { name: 'Demo JetX', tag: 'Multiplier', glyph: '🚀' }),
  'spaceman': cat4_crashGame('spaceman', { name: 'Demo Spaceman', tag: 'Multiplier', glyph: '👨‍🚀' }),
  'rocket-crash': cat4_crashGame('rocket-crash', { name: 'Rocket Crash', tag: 'Multiplier', glyph: '🚀' }),
  'balloon-pop': cat4_crashGame('balloon-pop', { name: 'Balloon Pop', tag: 'Multiplier', glyph: '🎈' }),

  'multiplier-challenge': {
    def: { name: 'Multiplier Challenge', tag: 'Multiplier', glyph: '×' },
    modal() {
      betChoice = null;
      openModal(`<h3>Multiplier Challenge — Multiplier · Demo</h3>${balLine()}${stakeRow()}
    <p class="modal-note">Pick a target multiplier. The multiplier climbs to a random crash point — if it reaches your target first, you win stake × target.</p>
    <div class="choice-row">
      <button class="btn choice" data-pick="1.5">1.5×</button>
      <button class="btn choice" data-pick="2">2×</button>
      <button class="btn choice" data-pick="3">3×</button>
      <button class="btn choice" data-pick="5">5×</button>
      <button class="btn choice" data-pick="10">10×</button>
    </div>
    <div class="crash-box"><div class="crash-mult" id="cat4McNum">—</div></div>
    <div class="modal-actions"><button class="btn primary big" id="playBtn">Play</button></div>
    <div id="gameResult" class="game-result"></div>`);
    },
    play() {
      if (!betChoice) return needChoice('First pick a target multiplier.');
      if (betAmt > balance) return needBalance();
      const target = parseFloat(betChoice);
      setBalance(balance - betAmt);
      let crash;
      if (cat4_houseWins()) crash = 1 + Math.random() * (target - 1) * 0.9; // below target
      else crash = cat4_fairCrashPoint(50);
      crash = Math.max(1, Math.floor(crash * 100) / 100);
      const r = cat4_targetResolve(target, crash);
      if (r.win) {
        const won = settle(betAmt, target);
        $('gameResult').innerHTML = `<p class="win">Multiplier reached ${target}× (round ran to ${crash.toFixed(2)}×) — you won ${fmt(won)}!</p><p>Balance: <b>${fmt(balance)}</b></p>`;
      } else {
        $('gameResult').innerHTML = `<p class="lose">Crashed at ${crash.toFixed(2)}× before your ${target}× target — you lost.</p><p>Balance: <b>${fmt(balance)}</b></p>`;
      }
      cat4_animateNumber('cat4McNum', crash, 'mcAnim');
    },
    uiPick: '[data-pick="2"]',
    async ui() {
      const res0 = $('gameResult');
      if (res0 && res0.textContent.trim().length > 10) return res0.textContent;
      const pick = document.querySelector('[data-pick="2"]');
      if (pick) pick.click();
      await cat4_sleep(50);
      const pb = document.querySelector('#playBtn');
      if (pb) pb.click();
      await cat4_sleep(100);
      const el = $('gameResult');
      return el ? el.textContent : '';
    },
    test() {
      const before = balance;
      const rW = cat4_targetResolve(2, 3.25);
      const rL = cat4_targetResolve(2, 1.50);
      setBalance(balance - 50);
      if (rW.win) setBalance(balance + 50 * rW.mult);
      return rW.win && rW.mult === 2 && !rL.win && rL.mult === 0 && balance === before - 50 + 100;
    }
  },

  'tower-climb': {
    def: { name: 'Tower Climb', tag: 'Multiplier', glyph: '🗼' },
    modal() {
      betChoice = null;
      cat4_state['tower-climb'] = null;
      openModal(`<h3>Tower Climb — Multiplier · Demo</h3>${balLine()}${stakeRow()}
    <p class="modal-note">5 floors, 3 blocks each. Pick one block per floor — a safe block climbs, a trap ends the climb. Floors pay 1.5×, 2×, 3×, 5×, 10×. Cash out after any safe floor.</p>
    <div class="modal-actions"><button class="btn primary big" id="playBtn" data-action="start">Start Climb</button>
    <button class="btn big" data-action="cash" disabled>Cash Out</button></div>
    <div id="cat4Tower">${cat4_towerGridHtml()}</div>
    <p id="cat4TowerMult" class="modal-note" style="text-align:center">Press Start to build the tower.</p>
    <div id="gameResult" class="game-result"></div>`);
    },
    play() { cat4_startTower(); },
    action(act, arg) {
      if (act === 'start') cat4_startTower();
      else if (act === 'cash') cat4_cashTower();
      else if (act === 'cell') cat4_towerCell(+arg);
    },
    async ui() {
      const res0 = $('gameResult');
      if (res0 && res0.textContent.trim().length > 10) return res0.textContent;
      const pb = document.querySelector('#playBtn');
      if (pb && !pb.disabled) pb.click();
      await cat4_sleep(100);
      const st = cat4_state['tower-climb'];
      const safeCol = st ? [0, 1, 2].find((c) => c !== st.traps[0]) : 0;
      const cell = document.querySelector('[data-cell="' + safeCol + '"]');
      if (cell && !cell.disabled) cell.click();
      await cat4_sleep(100);
      const cash = document.querySelector('[data-action="cash"]');
      if (cash && !cash.disabled) cash.click();
      await cat4_sleep(50);
      const el = $('gameResult');
      return el ? el.textContent : '';
    },
    test() {
      const before = balance;
      const traps = [1, 0, 2, 1, 0];
      const r = cat4_towerResolve(traps, [0, 4, 6]); // floors 0,1,2 safe -> 3 floors, 3x
      const rTrap = cat4_towerResolve(traps, [1]); // floor 0 col 1 = trap
      setBalance(balance - 50);
      if (r.win) setBalance(balance + 50 * r.mult);
      return r.floors === 3 && r.mult === 3 && rTrap.hit && !rTrap.win && balance === before - 50 + 150;
    }
  },

  'mines': {
    def: { name: 'Mines', tag: 'Grid', glyph: '◆' },
    modal() {
      betChoice = null;
      cat4_state.mines = null;
      openModal(`<h3>Mines — Grid · Demo</h3>${balLine()}${stakeRow()}
    <p class="modal-note">5 mines hide in 25 tiles. Each safe tile raises your multiplier — cash out any time.</p>
    <div class="modal-actions"><button class="btn primary big" id="playBtn" data-action="start">Start Round</button>
    <button class="btn big" data-action="cash" disabled>Cash Out</button></div>
    <div class="mines-grid" id="cat4Grid" style="display:grid;grid-template-columns:repeat(5,1fr);gap:6px;max-width:260px;margin:10px auto"></div>
    <p id="cat4MinesMult" class="modal-note" style="text-align:center">Press Start to place the mines.</p>
    <div id="gameResult" class="game-result"></div>`);
    },
    play() { cat4_startMines(); },
    action(act, arg) {
      if (act === 'start') cat4_startMines();
      else if (act === 'cash') cat4_cashMines();
      else if (act === 'cell') cat4_minesCell(+arg);
    },
    async ui() {
      const res0 = $('gameResult');
      if (res0 && res0.textContent.trim().length > 10) return res0.textContent;
      const pb = document.querySelector('#playBtn');
      if (pb && !pb.disabled) pb.click();
      await cat4_sleep(100);
      const st = cat4_state.mines;
      let idx = 0;
      if (st) {
        for (let i = 0; i < 25; i++) { if (st.mines.indexOf(i) === -1) { idx = i; break; } }
      }
      const cell = document.querySelector('[data-cell="' + idx + '"]');
      if (cell && !cell.disabled) cell.click();
      await cat4_sleep(100);
      const cash = document.querySelector('[data-action="cash"]');
      if (cash && !cash.disabled) cash.click();
      await cat4_sleep(50);
      const el = $('gameResult');
      return el ? el.textContent : '';
    },
    test() {
      const before = balance;
      const m1 = cat4_minesMultiplier(1), m2 = cat4_minesMultiplier(2);
      const mines = [3, 7, 11, 15, 22];
      const r = cat4_minesResolve(mines, [0, 1, 2]); // 3 safe picks, no mine
      const rHit = cat4_minesResolve(mines, [0, 3]); // 2nd pick is a mine
      setBalance(balance - 50);
      if (!r.hit) setBalance(balance + 50 * r.mult);
      return m2 > m1 && m1 > 1 && r.safe === 3 && !r.hit && rHit.hit && rHit.safe === 1 &&
        balance === before - 50 + 50 * r.mult;
    }
  },

  'plinko': {
    def: { name: 'Plinko', tag: 'Arcade', glyph: '●' },
    modal() {
      betChoice = null;
      openModal(`<h3>Plinko — Arcade · Demo</h3>${balLine()}${stakeRow()}
    <p class="modal-note">Drop the ball through 4 rows of pins. It lands in one of 5 slots: 0×, 0.5×, 2×, 0.5×, 10×.</p>
    ${cat4_plinkoBoardHtml()}
    <div class="modal-actions"><button class="btn primary big" id="playBtn">Drop Ball</button></div>
    <div id="gameResult" class="game-result"></div>`);
    },
    play() {
      if (betAmt > balance) return needBalance();
      setBalance(balance - betAmt);
      let slot;
      if (cat4_houseWins()) slot = [0, 1, 3][rand(3)]; // house keeps the ball in a 0x / 0.5x slot
      else slot = cat4_plinkoSlot([rand(2), rand(2), rand(2), rand(2)]);
      const path = cat4_pathForSlot(slot);
      const mult = cat4_plinkoMults[slot];
      if (mult > 0) {
        const won = settle(betAmt, mult);
        $('gameResult').innerHTML = `<p class="win">Ball landed in slot ${slot + 1} (${mult}×) — you won ${fmt(won)}!</p><p>Balance: <b>${fmt(balance)}</b></p>`;
      } else {
        $('gameResult').innerHTML = `<p class="lose">Ball landed in slot ${slot + 1} (0×) — you lost.</p><p>Balance: <b>${fmt(balance)}</b></p>`;
      }
      cat4_animatePlinko(path, slot);
    },
    async ui() {
      const res0 = $('gameResult');
      if (res0 && res0.textContent.trim().length > 10) return res0.textContent;
      const pb = document.querySelector('#playBtn');
      if (pb) pb.click();
      await cat4_sleep(800);
      const el = $('gameResult');
      return el ? el.textContent : '';
    },
    test() {
      const before = balance;
      const slot = cat4_plinkoSlot([1, 1, 0, 1]); // 3 rights -> slot 3 -> 0.5x
      const mult = cat4_plinkoMults[slot];
      const slotC = cat4_plinkoSlot([1, 0, 1, 0]); // 2 rights -> centre slot -> 2x
      setBalance(balance - 50);
      if (mult > 0) setBalance(balance + 50 * mult);
      return slot === 3 && mult === 0.5 && cat4_plinkoMults[slotC] === 2 && balance === before - 50 + 25;
    }
  },

  'limbo': {
    def: { name: 'Limbo', tag: 'Multiplier', glyph: '∞' },
    modal() {
      betChoice = null;
      openModal(`<h3>Limbo — Multiplier · Demo</h3>${balLine()}${stakeRow()}
    <p class="modal-note">Pick a target multiplier. The system draws a random result multiplier — if it is at or above your target, you win stake × target.</p>
    <div class="choice-row">
      <button class="btn choice" data-pick="1.5">1.5×</button>
      <button class="btn choice" data-pick="2">2×</button>
      <button class="btn choice" data-pick="5">5×</button>
      <button class="btn choice" data-pick="10">10×</button>
      <button class="btn choice" data-pick="50">50×</button>
    </div>
    <div class="crash-box"><div class="crash-mult" id="cat4LimboNum">—</div></div>
    <div class="modal-actions"><button class="btn primary big" id="playBtn">Play Limbo</button></div>
    <div id="gameResult" class="game-result"></div>`);
    },
    play() {
      if (!betChoice) return needChoice('First pick a target multiplier.');
      if (betAmt > balance) return needBalance();
      const target = parseFloat(betChoice);
      setBalance(balance - betAmt);
      let result;
      if (cat4_houseWins()) result = 1 + Math.random() * (target - 1) * 0.9; // below target
      else result = cat4_fairCrashPoint(1000);
      result = Math.max(1, Math.floor(result * 100) / 100);
      const r = cat4_limboResolve(target, result);
      if (r.win) {
        const won = settle(betAmt, target);
        $('gameResult').innerHTML = `<p class="win">Limbo hit ${result.toFixed(2)}× — target ${target}× reached, you won ${fmt(won)}!</p><p>Balance: <b>${fmt(balance)}</b></p>`;
      } else {
        $('gameResult').innerHTML = `<p class="lose">Limbo hit ${result.toFixed(2)}× — below your ${target}× target, you lost.</p><p>Balance: <b>${fmt(balance)}</b></p>`;
      }
      cat4_animateNumber('cat4LimboNum', result, 'limboAnim');
    },
    uiPick: '[data-pick="2"]',
    async ui() {
      const res0 = $('gameResult');
      if (res0 && res0.textContent.trim().length > 10) return res0.textContent;
      const pick = document.querySelector('[data-pick="2"]');
      if (pick) pick.click();
      await cat4_sleep(50);
      const pb = document.querySelector('#playBtn');
      if (pb) pb.click();
      await cat4_sleep(100);
      const el = $('gameResult');
      return el ? el.textContent : '';
    },
    test() {
      const before = balance;
      const rW = cat4_limboResolve(2, 3.50);
      const rL = cat4_limboResolve(2, 1.40);
      setBalance(balance - 50);
      if (rW.win) setBalance(balance + 50 * rW.mult);
      return rW.win && rW.mult === 2 && !rL.win && rL.mult === 0 && balance === before - 50 + 100;
    }
  }
};
