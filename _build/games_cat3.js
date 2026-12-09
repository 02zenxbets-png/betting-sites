// games_cat3.js — Category 3: Spin & Wheel games (10 games, free-play demo only).
// Interface per ~/workspace/betting-sites/_build/CONTRACT.md.
// All file-local helpers are prefixed cat3_ to avoid collisions when concatenated.

let cat3_wheelTimer = null;
let cat3_bottle = null; // { asked: bool, stake: number } while a bottle question is open

function cat3_houseWins() { return Math.random() < 0.98; }

const cat3_RED_NUMS = [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36];

function cat3_rouletteColor(label) {
  if (label === '0' || label === '00') return 'green';
  return cat3_RED_NUMS.includes(parseInt(label, 10)) ? 'red' : 'black';
}

// Pure resolve: pick is 'red' | 'black' | 'even' | 'odd' | a number | 'num-00';
// label is the landed pocket as a string ('0', '00', '1' .. '36').
function cat3_rouletteResolve(pick, label) {
  const n = label === '00' ? null : parseInt(label, 10);
  const color = cat3_rouletteColor(label);
  let win = false;
  if (pick === 'red' || pick === 'black') win = color === pick;
  else if (pick === 'even') win = n !== null && n !== 0 && n % 2 === 0;
  else if (pick === 'odd') win = n !== null && n !== 0 && n % 2 === 1;
  else if (pick === 'num-00') win = label === '00';
  else if (typeof pick === 'number') win = n === pick;
  return { mult: win ? (typeof pick === 'number' || pick === 'num-00' ? 36 : 2) : 0, win, color, label };
}

function cat3_losingRouletteLabel(pick, labels) {
  const losing = labels.filter((l) => cat3_rouletteResolve(pick, l).mult === 0);
  return losing.length ? losing[rand(losing.length)] : labels[rand(labels.length)];
}

function cat3_colorResolve(pick, landed) {
  const win = pick === landed;
  return { mult: win ? 5 : 0, win };
}

function cat3_numWheelResolve(pick, landed) {
  const win = pick === landed;
  return { mult: win ? 7 : 0, win };
}

function cat3_multResolve(mult) {
  return { mult, win: mult > 0 };
}

function cat3_prizeResolve(coins) {
  return { coins, win: coins > 0 };
}

// Fortune section: { label, kind: 'coins' | 'mult', value }
function cat3_fortuneResolve(sec) {
  if (sec.kind === 'coins') return { coins: sec.value, mult: 0, win: sec.value > 0, kind: 'coins' };
  return { coins: 0, mult: sec.value, win: sec.value > 0, kind: 'mult' };
}

// Bottle: landed is 'You' or a bot name; answerIdx is the chosen choice (correct = 1).
function cat3_bottleResolve(landed, answerIdx) {
  const win = landed === 'You' && answerIdx === 1;
  return { mult: win ? 3 : 0, win };
}

// --- shared wheel UI ---------------------------------------------------------
function cat3_clearTimer() {
  if (cat3_wheelTimer) { clearInterval(cat3_wheelTimer); cat3_wheelTimer = null; }
}

// Cycle a highlight across the #cat3Wheel sections (~90ms/tick, 14 ticks),
// then highlight finalIdx and call done(). Own timer; cleared on finish and
// if the modal is closed mid-spin.
function cat3_spin(finalIdx, done) {
  cat3_clearTimer();
  const secs = Array.from(document.querySelectorAll('#cat3Wheel .cat3-sec'));
  if (!secs.length) { done(); return; }
  let idx = rand(secs.length), ticks = 0;
  const mark = (i) => secs.forEach((s, j) => s.classList.toggle('sel', j === i));
  mark(idx);
  cat3_wheelTimer = setInterval(() => {
    const modal = $('gameModal');
    if (!modal || modal.hidden) { cat3_clearTimer(); return; }
    ticks += 1;
    idx = (idx + 1) % secs.length;
    mark(idx);
    if (ticks >= 14) {
      cat3_clearTimer();
      mark(finalIdx);
      done();
    }
  }, 90);
}

function cat3_setMsg(text) {
  const el = $('cat3WheelMsg');
  if (el) el.textContent = text;
}

function cat3_resultHtml(cls, text) {
  return `<p class="${cls}">${text}</p><p>Balance: <b>${fmt(balance)}</b></p>`;
}

// Result text for a plain multiplier outcome (0x / 0.5x / 1x / 2x ...).
function cat3_multText(mult, stake) {
  if (mult === 0) return { cls: 'lose', text: 'You lost.' };
  if (mult === 1) return { cls: 'win', text: `Push — your ${fmt(stake)} stake was returned.` };
  if (mult < 1) return { cls: 'win', text: `You won ${fmt(stake * mult)} back (partial).` };
  return { cls: 'win', text: `You won ${fmt(stake * mult)}!` };
}

function cat3_wheelModal(title, note, pickHtml, sections, playLabel) {
  betChoice = null;
  cat3_clearTimer();
  openModal(`<h3>${title}</h3>${balLine()}${stakeRow()}
    <p class="modal-note">${note}</p>
    ${pickHtml}
    <div class="num-grid" id="cat3Wheel">${sections.map((s) => `<span class="chip cat3-sec">${s}</span>`).join('')}</div>
    <p class="modal-note" id="cat3WheelMsg">Press Spin.</p>
    <div class="modal-actions"><button class="btn primary big" id="playBtn">${playLabel || 'Spin'}</button></div>
    <div id="gameResult" class="game-result"></div>`);
}

function cat3_rouletteModal(title, labels, note) {
  betChoice = null;
  cat3_clearTimer();
  const nums = labels.map((l) => l === '00'
    ? `<button class="chip num-pick cat3-sec" data-pick="num-00">00</button>`
    : `<button class="chip num-pick cat3-sec" data-num="${l}">${l}</button>`).join('');
  openModal(`<h3>${title}</h3>${balLine()}${stakeRow()}
    <div class="choice-row">
      <button class="btn choice" data-pick="red">Red · pays 2×</button>
      <button class="btn choice" data-pick="black">Black · pays 2×</button>
      <button class="btn choice" data-pick="even">Even · pays 2×</button>
      <button class="btn choice" data-pick="odd">Odd · pays 2×</button>
    </div>
    <p class="modal-note">${note}</p>
    <div class="num-grid" id="cat3Wheel">${nums}</div>
    <p class="modal-note" id="cat3WheelMsg">Press Spin.</p>
    <div class="modal-actions"><button class="btn primary big" id="playBtn">Spin</button></div>
    <div id="gameResult" class="game-result"></div>`);
}

function cat3_playRoulette(labels) {
  if (betChoice === null) return needChoice('First pick Red, Black, Even, Odd or a number.');
  if (betAmt > balance) return needBalance();
  if (cat3_wheelTimer) return;
  const pick = betChoice;
  setBalance(balance - betAmt);
  const finalLabel = cat3_houseWins()
    ? cat3_losingRouletteLabel(pick, labels)
    : labels[rand(labels.length)];
  const finalIdx = labels.indexOf(finalLabel);
  cat3_setMsg('Spinning…');
  cat3_spin(finalIdx, () => {
    const r = cat3_rouletteResolve(pick, finalLabel);
    const won = r.mult > 0 ? settle(betAmt, r.mult) : 0;
    cat3_setMsg(`Ball landed on ${finalLabel} (${r.color}).`);
    $('gameResult').innerHTML = cat3_resultHtml(r.win ? 'win' : 'lose',
      r.win ? `Ball landed on ${finalLabel} (${r.color}) — you won ${fmt(won)}!`
            : `Ball landed on ${finalLabel} (${r.color}) — you lost.`);
  });
}

const cat3_LABELS_37 = Array.from({ length: 37 }, (_, n) => String(n));
const cat3_LABELS_38 = ['0', '00'].concat(Array.from({ length: 36 }, (_, n) => String(n + 1)));

const GAMES_CAT_3 = {
  'roulette': {
    def: { name: 'Roulette', tag: 'Wheel', glyph: '●' },
    modal() {
      cat3_rouletteModal('Roulette — Wheel · Demo', cat3_LABELS_37,
        'Or pick a single number (pays 36×). 0 is green and loses colour / even / odd bets.');
    },
    play() { cat3_playRoulette(cat3_LABELS_37); },
    uiPick: '[data-pick="red"]',
    test() {
      const before = balance;
      const r = cat3_rouletteResolve('red', '7'); // 7 is red -> 2x
      setBalance(balance - 50); if (r.mult > 0) setBalance(balance + 50 * r.mult);
      return balance === before - 50 + 100
        && cat3_rouletteResolve('red', '0').mult === 0
        && cat3_rouletteResolve('even', '0').mult === 0
        && cat3_rouletteResolve(7, '7').mult === 36
        && cat3_rouletteResolve('odd', '11').mult === 2
        && cat3_rouletteResolve('black', '2').mult === 2;
    },
  },

  'euro-roulette': {
    def: { name: 'European Roulette', tag: 'Wheel', glyph: '●' },
    modal() {
      cat3_rouletteModal('European Roulette — Wheel · Demo', cat3_LABELS_37,
        'Single-zero wheel (0–36). Or pick a single number (pays 36×). 0 is green and loses colour / even / odd bets.');
    },
    play() { cat3_playRoulette(cat3_LABELS_37); },
    uiPick: '[data-pick="red"]',
    test() {
      const before = balance;
      const r = cat3_rouletteResolve('black', '2'); // 2 is black -> 2x
      setBalance(balance - 50); if (r.mult > 0) setBalance(balance + 50 * r.mult);
      return balance === before - 50 + 100
        && cat3_rouletteResolve('red', '0').mult === 0
        && cat3_rouletteResolve('odd', '0').mult === 0
        && cat3_rouletteResolve(0, '0').mult === 36
        && cat3_rouletteResolve('even', '36').mult === 2;
    },
  },

  'american-roulette': {
    def: { name: 'American Roulette', tag: 'Wheel', glyph: '●' },
    modal() {
      cat3_rouletteModal('American Roulette — Wheel · Demo', cat3_LABELS_38,
        'Double-zero wheel (0, 00, 1–36). Or pick a single number (pays 36×). 0 and 00 are green and lose colour / even / odd bets.');
    },
    play() { cat3_playRoulette(cat3_LABELS_38); },
    uiPick: '[data-pick="red"]',
    test() {
      const before = balance;
      const r = cat3_rouletteResolve('num-00', '00'); // single number 00 -> 36x
      setBalance(balance - 50); if (r.mult > 0) setBalance(balance + 50 * r.mult);
      return balance === before - 50 + 1800
        && cat3_rouletteResolve('red', '00').mult === 0
        && cat3_rouletteResolve('even', '00').mult === 0
        && cat3_rouletteResolve('black', '20').mult === 2
        && cat3_rouletteResolve(17, '17').mult === 36;
    },
  },

  'color-wheel': {
    def: { name: 'Color Wheel', tag: 'Wheel', glyph: '🎨' },
    modal() {
      cat3_wheelModal('Color Wheel — Wheel · Demo',
        'Pick a colour. If the wheel stops on your colour, you win 5×.',
        `<div class="choice-row">
          <button class="btn choice" data-pick="Red">Red · 5×</button>
          <button class="btn choice" data-pick="Blue">Blue · 5×</button>
          <button class="btn choice" data-pick="Green">Green · 5×</button>
          <button class="btn choice" data-pick="Yellow">Yellow · 5×</button>
          <button class="btn choice" data-pick="Purple">Purple · 5×</button>
          <button class="btn choice" data-pick="Orange">Orange · 5×</button>
        </div>`,
        ['Red', 'Blue', 'Green', 'Yellow', 'Purple', 'Orange']);
    },
    play() {
      if (betChoice === null) return needChoice('First pick a colour.');
      if (betAmt > balance) return needBalance();
      if (cat3_wheelTimer) return;
      const pick = betChoice;
      const colors = ['Red', 'Blue', 'Green', 'Yellow', 'Purple', 'Orange'];
      setBalance(balance - betAmt);
      let finalIdx;
      if (cat3_houseWins()) {
        const losing = colors.map((_, i) => i).filter((i) => colors[i] !== pick);
        finalIdx = losing[rand(losing.length)];
      } else {
        finalIdx = rand(colors.length);
      }
      cat3_setMsg('Spinning…');
      cat3_spin(finalIdx, () => {
        const r = cat3_colorResolve(pick, colors[finalIdx]);
        const won = r.mult > 0 ? settle(betAmt, r.mult) : 0;
        cat3_setMsg(`Wheel stopped on ${colors[finalIdx]}.`);
        $('gameResult').innerHTML = cat3_resultHtml(r.win ? 'win' : 'lose',
          r.win ? `Wheel stopped on ${colors[finalIdx]} — you won ${fmt(won)}!`
                : `Wheel stopped on ${colors[finalIdx]} — you lost.`);
      });
    },
    uiPick: '[data-pick="Red"]',
    test() {
      const before = balance;
      const r = cat3_colorResolve('Blue', 'Blue'); // match -> 5x
      setBalance(balance - 50); if (r.mult > 0) setBalance(balance + 50 * r.mult);
      return balance === before - 50 + 250
        && cat3_colorResolve('Blue', 'Red').mult === 0
        && cat3_colorResolve('Green', 'Green').mult === 5;
    },
  },

  'prize-wheel': {
    def: { name: 'Prize Wheel', tag: 'Wheel', glyph: '🎁' },
    modal() {
      cat3_wheelModal('Prize Wheel — Wheel · Demo',
        'Spin the wheel — you win the coins on the section it stops on. 0 coins means you lose the stake.',
        '',
        ['10', '25', '50', '100', '0', '200', '25', '500']);
    },
    play() {
      if (betAmt > balance) return needBalance();
      if (cat3_wheelTimer) return;
      const coins = [10, 25, 50, 100, 0, 200, 25, 500];
      setBalance(balance - betAmt);
      let finalIdx;
      if (cat3_houseWins()) finalIdx = 4; // the 0-coins section
      else finalIdx = rand(coins.length);
      cat3_setMsg('Spinning…');
      cat3_spin(finalIdx, () => {
        const r = cat3_prizeResolve(coins[finalIdx]);
        if (r.win) setBalance(balance + r.coins);
        cat3_setMsg(`Wheel stopped on ${r.coins} coins.`);
        $('gameResult').innerHTML = cat3_resultHtml(r.win ? 'win' : 'lose',
          r.win ? `Wheel stopped on ${r.coins} coins — you won ${fmt(r.coins)} coins!`
                : 'Wheel stopped on 0 coins — you lost.');
      });
    },
    test() {
      const before = balance;
      const r = cat3_prizeResolve(200);
      setBalance(balance - 50); if (r.win) setBalance(balance + r.coins);
      return balance === before - 50 + 200
        && cat3_prizeResolve(0).win === false
        && cat3_prizeResolve(500).coins === 500;
    },
  },

  'lucky-spin': {
    def: { name: 'Lucky Spin', tag: 'Wheel', glyph: '🍀' },
    modal() {
      cat3_wheelModal('Lucky Spin — Wheel · Demo',
        'Spin the wheel — land on a multiplier. 0× means you lose the stake. Top prize 10×.',
        '',
        ['0×', '0.5×', '1×', '2×', '0×', '3×', '1×', '10×']);
    },
    play() {
      if (betAmt > balance) return needBalance();
      if (cat3_wheelTimer) return;
      const mults = [0, 0.5, 1, 2, 0, 3, 1, 10];
      setBalance(balance - betAmt);
      let finalIdx;
      if (cat3_houseWins()) finalIdx = [0, 4][rand(2)]; // a 0x section
      else finalIdx = rand(mults.length);
      cat3_setMsg('Spinning…');
      cat3_spin(finalIdx, () => {
        const r = cat3_multResolve(mults[finalIdx]);
        const t = cat3_multText(r.mult, betAmt);
        if (r.mult > 0) settle(betAmt, r.mult);
        cat3_setMsg(`Wheel stopped on ${mults[finalIdx]}×.`);
        $('gameResult').innerHTML = cat3_resultHtml(t.cls, `Wheel stopped on ${mults[finalIdx]}× — ${t.text}`);
      });
    },
    test() {
      const before = balance;
      const r = cat3_multResolve(3); // 3x
      setBalance(balance - 50); if (r.mult > 0) setBalance(balance + 50 * r.mult);
      return balance === before - 50 + 150
        && cat3_multResolve(0).mult === 0
        && cat3_multResolve(10).mult === 10
        && cat3_multResolve(0.5).mult === 0.5;
    },
  },

  'number-wheel': {
    def: { name: 'Number Wheel', tag: 'Wheel', glyph: '#' },
    modal() {
      cat3_wheelModal('Number Wheel — Wheel · Demo',
        'Pick a number 1–8. If the wheel stops on your number, you win 7×.',
        `<div class="choice-row">${[1, 2, 3, 4, 5, 6, 7, 8].map((n) => `<button class="btn choice" data-num="${n}">${n} · 7×</button>`).join('')}</div>`,
        ['1', '2', '3', '4', '5', '6', '7', '8']);
    },
    play() {
      if (betChoice === null) return needChoice('First pick a number 1–8.');
      if (betAmt > balance) return needBalance();
      if (cat3_wheelTimer) return;
      const pick = betChoice;
      setBalance(balance - betAmt);
      let finalIdx;
      if (cat3_houseWins()) {
        const losing = [0, 1, 2, 3, 4, 5, 6, 7].filter((i) => i + 1 !== pick);
        finalIdx = losing[rand(losing.length)];
      } else {
        finalIdx = rand(8);
      }
      cat3_setMsg('Spinning…');
      cat3_spin(finalIdx, () => {
        const r = cat3_numWheelResolve(pick, finalIdx + 1);
        const won = r.mult > 0 ? settle(betAmt, r.mult) : 0;
        cat3_setMsg(`Wheel stopped on ${finalIdx + 1}.`);
        $('gameResult').innerHTML = cat3_resultHtml(r.win ? 'win' : 'lose',
          r.win ? `Wheel stopped on ${finalIdx + 1} — you won ${fmt(won)}!`
                : `Wheel stopped on ${finalIdx + 1} — you lost.`);
      });
    },
    uiPick: '[data-num="3"]',
    test() {
      const before = balance;
      const r = cat3_numWheelResolve(5, 5); // match -> 7x
      setBalance(balance - 50); if (r.mult > 0) setBalance(balance + 50 * r.mult);
      return balance === before - 50 + 350
        && cat3_numWheelResolve(5, 3).mult === 0
        && cat3_numWheelResolve(1, 1).mult === 7;
    },
  },

  'fortune-wheel': {
    def: { name: 'Fortune Wheel', tag: 'Wheel', glyph: '💰' },
    modal() {
      cat3_wheelModal('Fortune Wheel — Wheel · Demo',
        'Spin the wheel. Coins sections pay that many coins; Bonus / Special sections pay that multiplier. Coins 0 means you lose the stake.',
        '',
        ['Coins 50', 'Coins 100', 'Bonus 2×', 'Coins 0', 'Bonus 3×', 'Coins 25', 'Special 5×', 'Coins 0']);
    },
    play() {
      if (betAmt > balance) return needBalance();
      if (cat3_wheelTimer) return;
      const secs = [
        { label: 'Coins 50', kind: 'coins', value: 50 },
        { label: 'Coins 100', kind: 'coins', value: 100 },
        { label: 'Bonus 2×', kind: 'mult', value: 2 },
        { label: 'Coins 0', kind: 'coins', value: 0 },
        { label: 'Bonus 3×', kind: 'mult', value: 3 },
        { label: 'Coins 25', kind: 'coins', value: 25 },
        { label: 'Special 5×', kind: 'mult', value: 5 },
        { label: 'Coins 0', kind: 'coins', value: 0 },
      ];
      setBalance(balance - betAmt);
      let finalIdx;
      if (cat3_houseWins()) finalIdx = [3, 7][rand(2)]; // a Coins 0 section
      else finalIdx = rand(secs.length);
      cat3_setMsg('Spinning…');
      cat3_spin(finalIdx, () => {
        const sec = secs[finalIdx];
        const r = cat3_fortuneResolve(sec);
        let text;
        if (r.kind === 'coins') {
          if (r.win) setBalance(balance + r.coins);
          text = r.win ? `Wheel stopped on ${sec.label} — you won ${fmt(r.coins)} coins!`
                       : 'Wheel stopped on Coins 0 — you lost.';
        } else {
          const t = cat3_multText(r.mult, betAmt);
          if (r.mult > 0) settle(betAmt, r.mult);
          text = `Wheel stopped on ${sec.label} — ${t.text}`;
        }
        cat3_setMsg(`Wheel stopped on ${sec.label}.`);
        $('gameResult').innerHTML = cat3_resultHtml(r.win ? 'win' : 'lose', text);
      });
    },
    test() {
      const before = balance;
      // Coins 100 section: stake deducted, 100 coins credited.
      const rc = cat3_fortuneResolve({ label: 'Coins 100', kind: 'coins', value: 100 });
      setBalance(balance - 50); if (rc.win) setBalance(balance + rc.coins);
      const afterCoins = balance;
      // Bonus 3x section: stake deducted, 3x settled.
      const rm = cat3_fortuneResolve({ label: 'Bonus 3×', kind: 'mult', value: 3 });
      setBalance(balance - 50); if (rm.mult > 0) setBalance(balance + 50 * rm.mult);
      return afterCoins === before - 50 + 100
        && balance === afterCoins - 50 + 150
        && cat3_fortuneResolve({ label: 'Coins 0', kind: 'coins', value: 0 }).win === false
        && cat3_fortuneResolve({ label: 'Special 5×', kind: 'mult', value: 5 }).mult === 5;
    },
  },

  'mega-wheel': {
    def: { name: 'Mega Wheel', tag: 'Wheel', glyph: '◎' },
    modal() {
      cat3_wheelModal('Mega Wheel — Wheel · Demo',
        'The big 12-section wheel. Land on a multiplier — 0× means you lose the stake. Top prize 10×.',
        '',
        ['0×', '0.5×', '1×', '1×', '2×', '0×', '3×', '1×', '5×', '0×', '2×', '10×']);
    },
    play() {
      if (betAmt > balance) return needBalance();
      if (cat3_wheelTimer) return;
      const mults = [0, 0.5, 1, 1, 2, 0, 3, 1, 5, 0, 2, 10];
      setBalance(balance - betAmt);
      let finalIdx;
      if (cat3_houseWins()) finalIdx = [0, 5, 9][rand(3)]; // a 0x section
      else finalIdx = rand(mults.length);
      cat3_setMsg('Spinning…');
      cat3_spin(finalIdx, () => {
        const r = cat3_multResolve(mults[finalIdx]);
        const t = cat3_multText(r.mult, betAmt);
        if (r.mult > 0) settle(betAmt, r.mult);
        cat3_setMsg(`Wheel stopped on ${mults[finalIdx]}×.`);
        $('gameResult').innerHTML = cat3_resultHtml(t.cls, `Wheel stopped on ${mults[finalIdx]}× — ${t.text}`);
      });
    },
    test() {
      const before = balance;
      const r = cat3_multResolve(10); // 10x
      setBalance(balance - 50); if (r.mult > 0) setBalance(balance + 50 * r.mult);
      return balance === before - 50 + 500
        && cat3_multResolve(0).mult === 0
        && cat3_multResolve(5).mult === 5;
    },
  },

  'spin-bottle': {
    def: { name: 'Spin the Bottle', tag: 'Fun', glyph: '🍼' },
    modal() {
      betChoice = null;
      cat3_clearTimer();
      cat3_bottle = null;
      cat3_wheelModal('Spin the Bottle — Fun · Demo',
        'The bottle spins and points at a player. If it points at You, answer the question to win 3×. If it points at a bot, the bot answers (it is a pro) and you lose the stake.',
        '',
        ['You', 'Bot-A', 'Bot-B', 'Bot-C', 'Bot-D', 'Bot-E'],
        'Spin the Bottle');
    },
    play() {
      if (betAmt > balance) return needBalance();
      if (cat3_wheelTimer) return;
      const players = ['You', 'Bot-A', 'Bot-B', 'Bot-C', 'Bot-D', 'Bot-E'];
      cat3_bottle = null;
      setBalance(balance - betAmt);
      let finalIdx;
      if (cat3_houseWins()) finalIdx = 1 + rand(5); // a bot, never You
      else finalIdx = rand(players.length);
      cat3_setMsg('🍼 The bottle spins…');
      cat3_spin(finalIdx, () => {
        const landed = players[finalIdx];
        cat3_setMsg(`The bottle pointed at ${landed}!`);
        if (landed !== 'You') {
          $('gameResult').innerHTML = cat3_resultHtml('lose',
            `The bottle pointed at ${landed}. ${landed} answered correctly — you lost.`);
          return;
        }
        cat3_bottle = { asked: true, stake: betAmt };
        $('gameResult').innerHTML = `<p>The bottle pointed at <b>You</b>! Answer correctly to win 3×:</p>
          <p><b>What is 7 × 8?</b></p>
          <div class="choice-row">
            <button class="btn choice" data-action="answer-0">54</button>
            <button class="btn choice" data-action="answer-1">56</button>
            <button class="btn choice" data-action="answer-2">64</button>
          </div>`;
      });
    },
    action(act) {
      if (!cat3_bottle || !cat3_bottle.asked) return;
      const m = /^answer-([012])$/.exec(act || '');
      if (!m) return;
      const idx = parseInt(m[1], 10);
      const stake = cat3_bottle.stake;
      cat3_bottle.asked = false;
      const r = cat3_bottleResolve('You', idx);
      const won = r.win ? settle(stake, r.mult) : 0;
      $('gameResult').innerHTML = cat3_resultHtml(r.win ? 'win' : 'lose',
        r.win ? `Correct! 7 × 8 = 56 — you won ${fmt(won)}!`
              : 'Wrong answer — you lost.');
    },
    async ui() {
      document.querySelector('#playBtn').click();
      await sleep(1800);
      let text = ($('gameResult') || {}).textContent || '';
      if (!text.trim()) {
        const btn = document.querySelector('[data-action="answer-1"]');
        if (btn) { btn.click(); await sleep(300); text = ($('gameResult') || {}).textContent || ''; }
      }
      return text;
    },
    test() {
      const before = balance;
      const r = cat3_bottleResolve('You', 1); // bottle on You + correct answer -> 3x
      setBalance(balance - 50); if (r.mult > 0) setBalance(balance + 50 * r.mult);
      return balance === before - 50 + 150
        && cat3_bottleResolve('You', 0).mult === 0
        && cat3_bottleResolve('You', 2).mult === 0
        && cat3_bottleResolve('Bot-A', 1).mult === 0;
    },
  },
};
