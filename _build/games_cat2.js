// games_cat2.js — Category 2: Dice & Number games (free-play demo only).
// Defines ONE object: GAMES_CAT_2. No external libraries, no network, no login.
// PRO BOT RULE: the "bot" is only the in-page JS house AI. cat2_houseWins()
// forces a losing outcome for the user's pick 98% of the time; the other ~2%
// of rounds are fair random. The user genuinely wins only ~1-2% of rounds.

function cat2_houseWins() { return Math.random() < 0.98; }
function cat2_die() { return 1 + rand(6); }
function cat2_result(html) {
  const el = $('gameResult');
  if (el) el.innerHTML = html + '<p>Balance: <b>' + fmt(balance) + '</b></p>';
}
// Shared state owned by this file only.
let cat2_highLowCurrent = 50;
let cat2_ludoState = null; // { rolls: [], house: bool } while a single-roll round is in progress
let cat2_wheelTimer = null;

const GAMES_CAT_2 = {

// ---------------------------------------------------------------- 1. Sic Bo
'sic-bo': {
  def: { name: 'Sic Bo', tag: 'Dice', glyph: '⚄' },
  uiPick: '[data-pick="big"]',
  modal() {
    betChoice = null;
    const totals = [];
    for (let t = 4; t <= 17; t++) totals.push('<button class="btn choice" data-pick="total-' + t + '">' + t + '</button>');
    openModal('<h3>Sic Bo — Dice · Demo</h3>' + balLine() + stakeRow() +
      '<p class="modal-note">Three dice. Pick a total (pays 4–50×), Big 11–17 (1.9×), Small 4–10 (1.9×) or a single number (3× if it shows on any die).</p>' +
      '<div class="choice-row">' + totals.join('') + '</div>' +
      '<div class="choice-row"><button class="btn choice" data-pick="big">Big 11–17 · 1.9×</button>' +
      '<button class="btn choice" data-pick="small">Small 4–10 · 1.9×</button></div>' +
      '<div class="choice-row">' + [1, 2, 3, 4, 5, 6].map((n) => '<button class="btn choice" data-pick="num-' + n + '">Number ' + n + ' · 3×</button>').join('') + '</div>' +
      '<div class="modal-actions"><button class="btn primary big" id="playBtn">Roll Dice</button></div>' +
      '<div id="gameResult" class="game-result"></div>');
  },
  play() {
    if (!betChoice) return needChoice('First pick a total, Big, Small or a single number.');
    if (betAmt > balance) return needBalance();
    let d = [cat2_die(), cat2_die(), cat2_die()];
    if (cat2_houseWins()) {
      let guard = 0;
      while (cat2_sicBoResolve(betChoice, d[0], d[1], d[2]).mult > 0 && guard++ < 60) d = [cat2_die(), cat2_die(), cat2_die()];
      if (cat2_sicBoResolve(betChoice, d[0], d[1], d[2]).mult > 0) d = cat2_sicBoLosingDice(betChoice);
    }
    const r = cat2_sicBoResolve(betChoice, d[0], d[1], d[2]);
    setBalance(balance - betAmt);
    const won = r.mult > 0 ? settle(betAmt, r.mult) : 0;
    cat2_result('<div class="dice"><span>' + d[0] + '</span><span>' + d[1] + '</span><span>' + d[2] + '</span></div>' +
      '<p class="' + (r.win ? 'win' : 'lose') + '">Total ' + r.total + ' — ' + (r.win ? 'you won ' + fmt(won) + '!' : 'you lost.') + '</p>');
  },
  test() {
    const before = balance;
    const r = cat2_sicBoResolve('total-10', 4, 3, 3); // total 10 -> 6x
    setBalance(balance - 50); if (r.mult > 0) setBalance(balance + 50 * r.mult);
    const ok = r.mult === 6 && balance === before - 50 + 300 &&
      cat2_sicBoResolve('big', 6, 6, 6).mult === 1.9 &&
      cat2_sicBoResolve('small', 1, 2, 3).mult === 1.9 &&
      cat2_sicBoResolve('small', 6, 6, 6).mult === 0 &&
      cat2_sicBoResolve('num-2', 1, 3, 5).mult === 0 &&
      cat2_sicBoResolve('num-2', 2, 3, 5).mult === 3 &&
      cat2_sicBoResolve('total-4', 1, 1, 2).mult === 50 &&
      cat2_sicBoResolve('total-17', 6, 6, 5).mult === 50;
    setBalance(before);
    return ok;
  }
},

// ------------------------------------------------------- 2. Ludo Dice Challenge
'ludo-dice': {
  def: { name: 'Ludo Dice Challenge', tag: 'Dice', glyph: '🎲' },
  modal() {
    betChoice = null;
    cat2_ludoState = null;
    openModal('<h3>Ludo Dice Challenge — Dice · Demo</h3>' + balLine() + stakeRow() +
      '<p class="modal-note">Mission: roll 5 dice and score <b>18 or more</b> to win 2×. Roll one die at a time, or roll all 5 at once.</p>' +
      '<div class="dice" id="cat2LudoRolls"><span>–</span><span>–</span><span>–</span><span>–</span><span>–</span></div>' +
      '<div class="modal-actions"><button class="btn" data-action="roll">Roll One Die</button>' +
      '<button class="btn primary big" id="playBtn">Roll 5 Dice</button></div>' +
      '<div id="gameResult" class="game-result"></div>');
  },
  play() {
    if (betAmt > balance && !(cat2_ludoState && cat2_ludoState.active)) return needBalance();
    let rolls, house;
    if (cat2_ludoState && cat2_ludoState.active) {
      // Finish a single-roll round already in progress (stake already deducted).
      rolls = cat2_ludoState.rolls.slice();
      house = cat2_ludoState.house;
      while (rolls.length < 5) rolls.push(house ? 1 + rand(2) : cat2_die());
      cat2_ludoState = null;
    } else {
      if (betAmt > balance) return needBalance();
      house = cat2_houseWins();
      rolls = [];
      for (let i = 0; i < 5; i++) rolls.push(house ? 1 + rand(2) : cat2_die());
      setBalance(balance - betAmt);
    }
    const r = cat2_ludoResolve(rolls);
    const won = r.mult > 0 ? settle(betAmt, r.mult) : 0;
    const diceEl = $('cat2LudoRolls');
    if (diceEl) diceEl.innerHTML = rolls.map((x) => '<span>' + x + '</span>').join('');
    cat2_result('<p class="' + (r.win ? 'win' : 'lose') + '">Rolls ' + rolls.join(' + ') + ' = ' + r.total +
      ' — ' + (r.win ? 'mission complete, you won ' + fmt(won) + '!' : 'mission failed (needed 18), you lost.') + '</p>');
  },
  action(act) {
    if (act !== 'roll') return;
    if (cat2_ludoState && cat2_ludoState.active) {
      // Continue the round: one more die.
      const s = cat2_ludoState;
      s.rolls.push(s.house ? 1 + rand(2) : cat2_die());
      const diceEl = $('cat2LudoRolls');
      if (diceEl) diceEl.innerHTML = s.rolls.map((x) => '<span>' + x + '</span>').join('') +
        Array.from({ length: 5 - s.rolls.length }, () => '<span>–</span>').join('');
      if (s.rolls.length >= 5) {
        const r = cat2_ludoResolve(s.rolls);
        const won = r.mult > 0 ? settle(betAmt, r.mult) : 0;
        cat2_ludoState = null;
        cat2_result('<p class="' + (r.win ? 'win' : 'lose') + '">Rolls ' + s.rolls.join(' + ') + ' = ' + r.total +
          ' — ' + (r.win ? 'mission complete, you won ' + fmt(won) + '!' : 'mission failed (needed 18), you lost.') + '</p>');
      } else {
        const total = s.rolls.reduce((a, b) => a + b, 0);
        cat2_result('<p>Rolled ' + s.rolls[s.rolls.length - 1] + '. Total so far ' + total + ' — ' + (5 - s.rolls.length) + ' roll(s) left.</p>');
      }
      return;
    }
    if (betAmt > balance) return needBalance();
    // Decide the house outcome once for the whole round, then deduct the stake.
    const house = cat2_houseWins();
    setBalance(balance - betAmt);
    const first = house ? 1 + rand(2) : cat2_die();
    cat2_ludoState = { active: true, rolls: [first], house };
    const diceEl = $('cat2LudoRolls');
    if (diceEl) diceEl.innerHTML = '<span>' + first + '</span><span>–</span><span>–</span><span>–</span><span>–</span>';
    cat2_result('<p>Rolled ' + first + '. Total so far ' + first + ' — 4 roll(s) left.</p>');
  },
  test() {
    const before = balance;
    const r = cat2_ludoResolve([6, 6, 6, 6, 6]); // total 30 -> 2x
    setBalance(balance - 50); if (r.mult > 0) setBalance(balance + 50 * r.mult);
    const ok = r.mult === 2 && r.total === 30 && balance === before - 50 + 100 &&
      cat2_ludoResolve([1, 1, 1, 1, 1]).mult === 0 &&
      cat2_ludoResolve([4, 4, 4, 3, 3]).mult === 2 && // exactly 18 wins
      cat2_ludoResolve([4, 4, 4, 3, 2]).mult === 0;   // 17 loses
    setBalance(before);
    return ok;
  }
},

// ------------------------------------------------------------- 3. Lucky Dice
'lucky-dice': {
  def: { name: 'Lucky Dice', tag: 'Dice', glyph: '⚄' },
  uiPick: '[data-num="3"]',
  modal() {
    betChoice = null;
    openModal('<h3>Lucky Dice — Dice · Demo</h3>' + balLine() + stakeRow() +
      '<p class="modal-note">Pick a number 1–6. If the die matches it, you win 5×.</p>' +
      '<div class="choice-row">' + [1, 2, 3, 4, 5, 6].map((n) => '<button class="btn choice" data-num="' + n + '">' + n + '</button>').join('') + '</div>' +
      '<div class="modal-actions"><button class="btn primary big" id="playBtn">Roll the Die</button></div>' +
      '<div id="gameResult" class="game-result"></div>');
  },
  play() {
    if (betChoice === null || betChoice === undefined) return needChoice('First pick a number 1–6.');
    if (betAmt > balance) return needBalance();
    const roll = cat2_houseWins() ? (betChoice % 6) + 1 : cat2_die(); // forced miss vs fair roll
    const r = cat2_luckyDiceResolve(betChoice, roll);
    setBalance(balance - betAmt);
    const won = r.mult > 0 ? settle(betAmt, r.mult) : 0;
    cat2_result('<div class="dice"><span>' + roll + '</span></div>' +
      '<p class="' + (r.win ? 'win' : 'lose') + '">You picked ' + betChoice + ', die shows ' + roll + ' — ' +
      (r.win ? 'you won ' + fmt(won) + '!' : 'you lost.') + '</p>');
  },
  test() {
    const before = balance;
    const r = cat2_luckyDiceResolve(3, 3); // match -> 5x
    setBalance(balance - 50); if (r.mult > 0) setBalance(balance + 50 * r.mult);
    const ok = r.mult === 5 && balance === before - 50 + 250 &&
      cat2_luckyDiceResolve(3, 5).mult === 0 &&
      cat2_luckyDiceResolve(6, 6).mult === 5;
    setBalance(before);
    return ok;
  }
},

// -------------------------------------------------------------- 4. Dice Duel
'dice-duel': {
  def: { name: 'Dice Duel', tag: 'Dice', glyph: '⚄' },
  modal() {
    betChoice = null;
    openModal('<h3>Dice Duel — Dice · Demo</h3>' + balLine() + stakeRow() +
      '<p class="modal-note">You and the house bot each roll 2 dice. Higher total wins 1.9×. A tie is a push — your stake is returned.</p>' +
      '<div class="modal-actions"><button class="btn primary big" id="playBtn">Roll Dice</button></div>' +
      '<div id="gameResult" class="game-result"></div>');
  },
  play() {
    if (betAmt > balance) return needBalance();
    let u1 = cat2_die(), u2 = cat2_die();
    let guard = 0;
    while (u1 + u2 === 12 && guard++ < 10) { u1 = cat2_die(); u2 = cat2_die(); }
    if (u1 + u2 === 12) { u1 = 5; u2 = 5; }
    let b1, b2;
    if (cat2_houseWins()) {
      guard = 0;
      do { b1 = cat2_die(); b2 = cat2_die(); } while (b1 + b2 <= u1 + u2 && guard++ < 60);
      if (b1 + b2 <= u1 + u2) { b1 = 6; b2 = 6; }
    } else {
      b1 = cat2_die(); b2 = cat2_die();
    }
    const r = cat2_diceDuelResolve(u1 + u2, b1 + b2);
    setBalance(balance - betAmt);
    let won = 0;
    if (r.push) setBalance(balance + betAmt); // stake returned
    else if (r.mult > 0) won = settle(betAmt, r.mult);
    cat2_result('<p>You <span class="dice"><span>' + u1 + '</span><span>' + u2 + '</span></span> total ' + r.userTotal +
      ' vs Bot <span class="dice"><span>' + b1 + '</span><span>' + b2 + '</span></span> total ' + r.botTotal + '</p>' +
      '<p class="' + (r.push ? '' : r.win ? 'win' : 'lose') + '">' +
      (r.push ? 'Tie — push, your stake was returned.' : r.win ? 'you won ' + fmt(won) + '!' : 'you lost.') + '</p>');
  },
  test() {
    const before = balance;
    const r = cat2_diceDuelResolve(9, 7); // user higher -> 1.9x
    setBalance(balance - 50); if (r.mult > 0) setBalance(balance + 50 * r.mult);
    const ok = r.mult === 1.9 && balance === before - 50 + 95 &&
      cat2_diceDuelResolve(7, 7).push === true &&
      cat2_diceDuelResolve(5, 9).mult === 0;
    setBalance(before);
    return ok;
  }
},

// -------------------------------------------------------------- 5. High or Low
'high-low': {
  def: { name: 'High or Low', tag: 'Numbers', glyph: '↕' },
  uiPick: '[data-pick="higher"]',
  modal() {
    betChoice = null;
    cat2_highLowCurrent = 2 + rand(98); // 2..99, so both directions can lose
    openModal('<h3>High or Low — Numbers · Demo</h3>' + balLine() + stakeRow() +
      '<p class="modal-note">Current number: <b id="cat2HighLowNow">' + cat2_highLowCurrent + '</b>. Guess whether the next number (1–100) is higher or lower. Correct pays 1.9×. Equal is a push.</p>' +
      '<div class="choice-row"><button class="btn choice" data-pick="higher">Higher · 1.9×</button>' +
      '<button class="btn choice" data-pick="lower">Lower · 1.9×</button></div>' +
      '<div class="modal-actions"><button class="btn primary big" id="playBtn">Draw Next Number</button></div>' +
      '<div id="gameResult" class="game-result"></div>');
  },
  play() {
    if (!betChoice) return needChoice('First pick Higher or Lower.');
    if (betAmt > balance) return needBalance();
    const cur = cat2_highLowCurrent;
    let next;
    if (cat2_houseWins()) {
      next = betChoice === 'higher' ? 1 + rand(cur - 1) : cur + 1 + rand(100 - cur);
    } else {
      next = 1 + rand(100);
    }
    const r = cat2_highLowResolve(betChoice, cur, next);
    setBalance(balance - betAmt);
    let won = 0;
    if (r.push) setBalance(balance + betAmt); // stake returned
    else if (r.mult > 0) won = settle(betAmt, r.mult);
    cat2_highLowCurrent = next;
    cat2_result('<p>' + cur + ' → <b>' + next + '</b></p>' +
      '<p class="' + (r.push ? '' : r.win ? 'win' : 'lose') + '">' +
      (r.push ? 'Equal — push, your stake was returned.' : r.win ? 'you won ' + fmt(won) + '!' : 'you lost.') + '</p>');
  },
  test() {
    const before = balance;
    const r = cat2_highLowResolve('higher', 50, 60); // higher, correct -> 1.9x
    setBalance(balance - 50); if (r.mult > 0) setBalance(balance + 50 * r.mult);
    const ok = r.mult === 1.9 && balance === before - 50 + 95 &&
      cat2_highLowResolve('higher', 50, 40).mult === 0 &&
      cat2_highLowResolve('lower', 50, 40).mult === 1.9 &&
      cat2_highLowResolve('lower', 50, 50).push === true;
    setBalance(before);
    return ok;
  }
},

// ------------------------------------------------------- 6. Number Prediction
'number-prediction': {
  def: { name: 'Number Prediction', tag: 'Numbers', glyph: '#' },
  uiPick: '[data-num="7"]',
  modal() {
    betChoice = null;
    openModal('<h3>Number Prediction — Numbers · Demo</h3>' + balLine() + stakeRow() +
      '<p class="modal-note">Pick a number 1–10. An exact match with the draw pays 8×.</p>' +
      '<div class="choice-row">' + Array.from({ length: 10 }, (_, i) => i + 1).map((n) => '<button class="btn choice" data-num="' + n + '">' + n + '</button>').join('') + '</div>' +
      '<div class="modal-actions"><button class="btn primary big" id="playBtn">Draw a Number</button></div>' +
      '<div id="gameResult" class="game-result"></div>');
  },
  play() {
    if (betChoice === null || betChoice === undefined) return needChoice('First pick a number 1–10.');
    if (betAmt > balance) return needBalance();
    const draw = cat2_houseWins() ? (betChoice === 10 ? 1 : betChoice + 1) : 1 + rand(10);
    const r = cat2_numPredictResolve(betChoice, draw);
    setBalance(balance - betAmt);
    const won = r.mult > 0 ? settle(betAmt, r.mult) : 0;
    cat2_result('<p>You picked <b>' + betChoice + '</b>, draw is <b>' + draw + '</b></p>' +
      '<p class="' + (r.win ? 'win' : 'lose') + '">' + (r.win ? 'Exact match — you won ' + fmt(won) + '!' : 'you lost.') + '</p>');
  },
  test() {
    const before = balance;
    const r = cat2_numPredictResolve(7, 7); // exact -> 8x
    setBalance(balance - 50); if (r.mult > 0) setBalance(balance + 50 * r.mult);
    const ok = r.mult === 8 && balance === before - 50 + 400 &&
      cat2_numPredictResolve(7, 3).mult === 0 &&
      cat2_numPredictResolve(1, 1).mult === 8;
    setBalance(before);
    return ok;
  }
},

// ------------------------------------------------------------- 7. Odd or Even
'odd-even': {
  def: { name: 'Odd or Even', tag: 'Numbers', glyph: '±' },
  uiPick: '[data-pick="odd"]',
  modal() {
    betChoice = null;
    openModal('<h3>Odd or Even — Numbers · Demo</h3>' + balLine() + stakeRow() +
      '<p class="modal-note">Pick Odd or Even. A number 1–100 is drawn. Correct pays 1.9×.</p>' +
      '<div class="choice-row"><button class="btn choice" data-pick="odd">Odd · 1.9×</button>' +
      '<button class="btn choice" data-pick="even">Even · 1.9×</button></div>' +
      '<div class="modal-actions"><button class="btn primary big" id="playBtn">Draw a Number</button></div>' +
      '<div id="gameResult" class="game-result"></div>');
  },
  play() {
    if (!betChoice) return needChoice('First pick Odd or Even.');
    if (betAmt > balance) return needBalance();
    let n;
    if (cat2_houseWins()) {
      n = betChoice === 'odd' ? 2 * (1 + rand(50)) : 2 * rand(50) + 1; // opposite parity
    } else {
      n = 1 + rand(100);
    }
    const r = cat2_oddEvenResolve(betChoice, n);
    setBalance(balance - betAmt);
    const won = r.mult > 0 ? settle(betAmt, r.mult) : 0;
    cat2_result('<p>Drawn number: <b>' + n + '</b> (' + (n % 2 === 1 ? 'Odd' : 'Even') + ')</p>' +
      '<p class="' + (r.win ? 'win' : 'lose') + '">' + (r.win ? 'you won ' + fmt(won) + '!' : 'you lost.') + '</p>');
  },
  test() {
    const before = balance;
    const r = cat2_oddEvenResolve('odd', 37); // odd -> 1.9x
    setBalance(balance - 50); if (r.mult > 0) setBalance(balance + 50 * r.mult);
    const ok = r.mult === 1.9 && balance === before - 50 + 95 &&
      cat2_oddEvenResolve('even', 37).mult === 0 &&
      cat2_oddEvenResolve('even', 100).mult === 1.9;
    setBalance(before);
    return ok;
  }
},

// ------------------------------------------------------------------ 8. Lucky 7
'lucky7': {
  def: { name: 'Lucky 7', tag: 'Dice', glyph: '7' },
  uiPick: '[data-pick="seven"]',
  modal() {
    betChoice = null;
    openModal('<h3>Lucky 7 — Dice · Demo</h3>' + balLine() + stakeRow() +
      '<div class="choice-row">' +
      '<button class="btn choice" data-pick="down">7 Down (2–6) · pays 1.8×</button>' +
      '<button class="btn choice" data-pick="seven">Lucky 7 · pays 4×</button>' +
      '<button class="btn choice" data-pick="up">7 Up (8–12) · pays 1.8×</button></div>' +
      '<div class="modal-actions"><button class="btn primary big" id="playBtn">Roll Dice</button></div>' +
      '<div id="gameResult" class="game-result"></div>');
  },
  play() {
    if (!betChoice) return needChoice('First pick 7 Down, Lucky 7 or 7 Up.');
    if (betAmt > balance) return needBalance();
    let d1 = cat2_die(), d2 = cat2_die();
    if (cat2_houseWins()) {
      let guard = 0;
      while (cat2_lucky7Resolve(betChoice, d1, d2).mult > 0 && guard++ < 60) { d1 = cat2_die(); d2 = cat2_die(); }
      if (cat2_lucky7Resolve(betChoice, d1, d2).mult > 0) { d1 = 3; d2 = 3; } // total 6: loses on seven/up
      if (cat2_lucky7Resolve(betChoice, d1, d2).mult > 0) { d1 = 3; d2 = 4; } // total 7: loses on down/up
      if (cat2_lucky7Resolve(betChoice, d1, d2).mult > 0) { d1 = 4; d2 = 4; } // total 8: loses on seven/down
    }
    const r = cat2_lucky7Resolve(betChoice, d1, d2);
    setBalance(balance - betAmt);
    const won = r.mult > 0 ? settle(betAmt, r.mult) : 0;
    cat2_result('<div class="dice"><span>' + d1 + '</span><span>' + d2 + '</span></div>' +
      '<p class="' + (r.win ? 'win' : 'lose') + '">Total ' + r.total + ' — ' + (r.win ? 'you won ' + fmt(won) + '!' : 'you lost.') + '</p>');
  },
  test() {
    const before = balance;
    const r = cat2_lucky7Resolve('seven', 3, 4); // total 7 -> 4x
    setBalance(balance - 50); if (r.mult > 0) setBalance(balance + 50 * r.mult);
    const ok = r.mult === 4 && balance === before - 50 + 200 &&
      cat2_lucky7Resolve('down', 2, 3).mult === 1.8 &&
      cat2_lucky7Resolve('up', 6, 6).mult === 1.8 &&
      cat2_lucky7Resolve('seven', 3, 3).mult === 0;
    setBalance(before);
    return ok;
  }
},

// ------------------------------------------------------------- 9. Red or Black
'red-black': {
  def: { name: 'Red or Black', tag: 'Colors', glyph: '●' },
  uiPick: '[data-pick="red"]',
  modal() {
    betChoice = null;
    openModal('<h3>Red or Black — Colors · Demo</h3>' + balLine() + stakeRow() +
      '<p class="modal-note">Pick a colour. The house reveals one — a match pays 1.9×.</p>' +
      '<div class="choice-row"><button class="btn choice" data-pick="red">🔴 Red · 1.9×</button>' +
      '<button class="btn choice" data-pick="black">⚫ Black · 1.9×</button></div>' +
      '<div class="modal-actions"><button class="btn primary big" id="playBtn">Reveal Colour</button></div>' +
      '<div id="gameResult" class="game-result"></div>');
  },
  play() {
    if (!betChoice) return needChoice('First pick Red or Black.');
    if (betAmt > balance) return needBalance();
    const colour = cat2_houseWins() ? (betChoice === 'red' ? 'black' : 'red') : (rand(2) === 0 ? 'red' : 'black');
    const r = cat2_redBlackResolve(betChoice, colour);
    setBalance(balance - betAmt);
    const won = r.mult > 0 ? settle(betAmt, r.mult) : 0;
    cat2_result('<p>Revealed: <b>' + (colour === 'red' ? '🔴 Red' : '⚫ Black') + '</b></p>' +
      '<p class="' + (r.win ? 'win' : 'lose') + '">' + (r.win ? 'you won ' + fmt(won) + '!' : 'you lost.') + '</p>');
  },
  test() {
    const before = balance;
    const r = cat2_redBlackResolve('red', 'red'); // match -> 1.9x
    setBalance(balance - 50); if (r.mult > 0) setBalance(balance + 50 * r.mult);
    const ok = r.mult === 1.9 && balance === before - 50 + 95 &&
      cat2_redBlackResolve('red', 'black').mult === 0 &&
      cat2_redBlackResolve('black', 'black').mult === 1.9;
    setBalance(before);
    return ok;
  }
},

// --------------------------------------------------------- 10. Wheel of Fortune
'wheel-fortune': {
  def: { name: 'Wheel of Fortune', tag: 'Wheel', glyph: '◉' },
  modal() {
    betChoice = null;
    if (cat2_wheelTimer) { clearInterval(cat2_wheelTimer); cat2_wheelTimer = null; }
    openModal('<h3>Wheel of Fortune — Wheel · Demo</h3>' + balLine() + stakeRow() +
      '<p class="modal-note">Spin the wheel — land on a multiplier. 0× means you lose the stake. Top prize 5×.</p>' +
      '<div class="crash-box"><div class="crash-mult" id="cat2WheelFace">◉</div>' +
      '<p class="modal-note">' + cat2_WHEEL_SEGMENTS.map((s) => s + '×').join(' · ') + '</p></div>' +
      '<div class="modal-actions"><button class="btn primary big" id="playBtn">Spin the Wheel</button></div>' +
      '<div id="gameResult" class="game-result"></div>');
  },
  play() {
    if (betAmt > balance) return needBalance();
    if (cat2_wheelTimer) return; // spin already running
    setBalance(balance - betAmt);
    const seg = cat2_houseWins() ? 0 : cat2_WHEEL_SEGMENTS[rand(cat2_WHEEL_SEGMENTS.length)];
    const r = cat2_wheelResolve(seg);
    let ticks = 0;
    cat2_wheelTimer = setInterval(() => {
      ticks += 1;
      const face = $('cat2WheelFace');
      if (!face || !$('gameResult')) { clearInterval(cat2_wheelTimer); cat2_wheelTimer = null; return; }
      face.textContent = cat2_WHEEL_SEGMENTS[ticks % cat2_WHEEL_SEGMENTS.length] + '×';
      if (ticks >= 14) {
        clearInterval(cat2_wheelTimer); cat2_wheelTimer = null;
        const won = r.mult > 0 ? settle(betAmt, r.mult) : 0;
        face.textContent = r.seg + '×';
        cat2_result('<p class="' + (r.win ? 'win' : 'lose') + '">Landed on ' + r.seg + '× — ' +
          (r.win ? 'you won ' + fmt(won) + '!' : 'you lost.') + '</p>');
      }
    }, 80);
  },
  test() {
    const before = balance;
    const r = cat2_wheelResolve(5); // 5x
    setBalance(balance - 50); if (r.mult > 0) setBalance(balance + 50 * r.mult);
    const ok = r.mult === 5 && balance === before - 50 + 250 &&
      cat2_wheelResolve(0).mult === 0 && cat2_wheelResolve(0).win === false &&
      cat2_wheelResolve(0.5).mult === 0.5 && cat2_wheelResolve(0.5).win === true;
    setBalance(before);
    return ok;
  }
}

};

// ---- Pure resolve logic (deterministic; the house bias lives in play(), not here) ----
const cat2_SICBO_ODDS = { 4: 50, 17: 50, 5: 18, 16: 18, 6: 14, 15: 14, 7: 12, 14: 12, 8: 8, 13: 8, 9: 6, 12: 6, 10: 6, 11: 6 };
function cat2_sicBoResolve(pick, d1, d2, d3) {
  const total = d1 + d2 + d3;
  let mult = 0;
  if (pick === 'big') mult = total >= 11 ? 1.9 : 0;
  else if (pick === 'small') mult = total <= 10 ? 1.9 : 0;
  else if (pick.indexOf('total-') === 0) { const t = parseInt(pick.slice(6), 10); if (total === t) mult = cat2_SICBO_ODDS[t] || 0; }
  else if (pick.indexOf('num-') === 0) { const n = parseInt(pick.slice(4), 10); if (d1 === n || d2 === n || d3 === n) mult = 3; }
  return { total, mult, win: mult > 0 };
}
function cat2_sicBoLosingDice(pick) {
  if (pick === 'small') return [6, 6, 6]; // total 18
  if (pick.indexOf('num-') === 0 && parseInt(pick.slice(4), 10) === 1) return [2, 2, 2];
  return [1, 1, 1]; // total 3: loses on big, every total 4-17, and num-2..6
}
function cat2_ludoResolve(rolls) {
  const total = rolls.reduce((a, b) => a + b, 0);
  const mult = total >= 18 ? 2 : 0;
  return { total, mult, win: mult > 0 };
}
function cat2_luckyDiceResolve(pick, roll) {
  const mult = roll === pick ? 5 : 0;
  return { mult, win: mult > 0 };
}
function cat2_diceDuelResolve(userTotal, botTotal) {
  if (userTotal === botTotal) return { userTotal, botTotal, mult: 0, win: false, push: true };
  const mult = userTotal > botTotal ? 1.9 : 0;
  return { userTotal, botTotal, mult, win: mult > 0, push: false };
}
function cat2_highLowResolve(pick, cur, next) {
  if (next === cur) return { mult: 0, win: false, push: true };
  const win = (pick === 'higher' && next > cur) || (pick === 'lower' && next < cur);
  return { mult: win ? 1.9 : 0, win, push: false };
}
function cat2_numPredictResolve(pick, draw) {
  const mult = draw === pick ? 8 : 0;
  return { mult, win: mult > 0 };
}
function cat2_oddEvenResolve(pick, n) {
  const isOdd = n % 2 === 1;
  const mult = (pick === 'odd') === isOdd ? 1.9 : 0;
  return { mult, win: mult > 0 };
}
function cat2_lucky7Resolve(pick, d1, d2) {
  const total = d1 + d2;
  let mult = 0;
  if (pick === 'down' && total < 7) mult = 1.8;
  else if (pick === 'up' && total > 7) mult = 1.8;
  else if (pick === 'seven' && total === 7) mult = 4;
  return { total, d1, d2, mult, win: mult > 0 };
}
function cat2_redBlackResolve(pick, colour) {
  const mult = pick === colour ? 1.9 : 0;
  return { mult, win: mult > 0 };
}
const cat2_WHEEL_SEGMENTS = [0.5, 1, 1.5, 2, 0, 3, 1, 5];
function cat2_wheelResolve(seg) {
  return { seg, mult: seg, win: seg > 0 };
}
