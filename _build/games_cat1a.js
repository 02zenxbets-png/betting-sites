// games_cat1a.js — Category 1A: casino & card games (free-play demo only).
// PRO BOT RULE: the "bot" is only the in-page JS AI dealer/house. Chance
// outcomes are forced against the user's pick ~98% of the time via
// cat1a_houseWins(); skill games use near-optimal AI play + stacked deals.
const GAMES_CAT_1A = {
  // ---------------- shared helpers (file-local, cat1a_ prefix) ----------------
  // (helpers live outside the object, below the object literal is not possible
  //  in a single const, so they are declared above via function hoisting.)
};

// House wins ~98% of chance rounds (user genuinely wins only ~1-2%).
function cat1a_houseWins() { return Math.random() < 0.98; }
// Build a card object matching app.js shape {rank, suit, value} (A=14).
function cat1a_C(rank, suit) {
  const v = rank === 'A' ? 14 : rank === 'K' ? 13 : rank === 'Q' ? 12 : rank === 'J' ? 11 : parseInt(rank, 10);
  return { rank, suit, value: v };
}
function cat1a_row(cards) { return '<div class="cards-row">' + cards.map(cardHtml).join('') + '</div>'; }
function cat1a_cmpTie(a, b) {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const d = (a[i] || 0) - (b[i] || 0);
    if (d) return d;
  }
  return 0;
}

// ---------------- Teen Patti ----------------
// Hand score: Trail 6 > Pure Sequence 5 > Sequence 4 > Color 3 > Pair 2 > High 1.
function cat1a_tpScore(h) {
  const v = h.map(c => c.value).sort((a, b) => b - a);
  const flush = h.every(c => c.suit === h[0].suit);
  const u = [...new Set(v)].sort((a, b) => a - b);
  let seqTop = 0;
  if (u.length === 3) {
    if (u[0] === 2 && u[1] === 3 && u[2] === 14) seqTop = 3; // A-2-3, lowest sequence
    else if (u[2] - u[0] === 2) seqTop = u[2];
  }
  if (v[0] === v[2]) return { cat: 6, tie: [v[0]], name: 'Trail' };
  if (flush && seqTop) return { cat: 5, tie: [seqTop], name: 'Pure Sequence' };
  if (seqTop) return { cat: 4, tie: [seqTop], name: 'Sequence' };
  if (flush) return { cat: 3, tie: v, name: 'Color' };
  if (v[0] === v[1] || v[1] === v[2]) {
    const pv = v[0] === v[1] ? v[0] : v[2];
    const kick = v[0] === v[1] ? v[2] : v[0];
    return { cat: 2, tie: [pv, kick], name: 'Pair' };
  }
  return { cat: 1, tie: v, name: 'High Card' };
}
function cat1a_tpCompare(p, d) {
  const ps = cat1a_tpScore(p), ds = cat1a_tpScore(d);
  if (ps.cat !== ds.cat) return ps.cat > ds.cat ? 1 : -1;
  const c = cat1a_cmpTie(ps.tie, ds.tie);
  return c > 0 ? 1 : c < 0 ? -1 : 0;
}
// Pure resolve: pick 'player'|'dealer'. mult 1.9 win, 1 push (tie), 0 lose.
function cat1a_tpResolve(pick, pHand, dHand) {
  const cmp = cat1a_tpCompare(pHand, dHand);
  if (cmp === 0) return { mult: 1, push: true, cmp };
  const backedWins = (pick === 'player' && cmp > 0) || (pick === 'dealer' && cmp < 0);
  return { mult: backedWins ? 1.9 : 0, win: backedWins, cmp };
}

GAMES_CAT_1A['teen-patti'] = {
  def: { name: 'Teen Patti', tag: 'Cards', glyph: '♠' },
  modal() {
    betChoice = null;
    openModal(`<h3>Teen Patti — Cards · Demo</h3>${balLine()}${stakeRow()}
      <div class="choice-row">
        <button class="btn choice" data-pick="player">Player · pays 1.9×</button>
        <button class="btn choice" data-pick="dealer">Dealer · pays 1.9×</button>
      </div>
      <p class="modal-note">3 cards each — best hand wins. Trail &gt; Pure Sequence &gt; Sequence &gt; Color &gt; Pair &gt; High Card.</p>
      <div class="modal-actions"><button class="btn primary big" id="playBtn">Deal Cards</button></div>
      <div id="gameResult" class="game-result"></div>`);
  },
  play() {
    if (!betChoice) return needChoice('First pick Player or Dealer to back.');
    if (betAmt > balance) return needBalance();
    const forced = cat1a_houseWins() ? (betChoice === 'player' ? 'dealer' : 'player') : null;
    let p, d, cmp, tries = 0;
    do {
      const deck = newDeck();
      p = [deck.pop(), deck.pop(), deck.pop()];
      d = [deck.pop(), deck.pop(), deck.pop()];
      cmp = cat1a_tpCompare(p, d);
      tries++;
    } while (forced && tries < 60 && ((forced === 'dealer' && cmp >= 0) || (forced === 'player' && cmp <= 0)));
    if (forced && ((forced === 'dealer' && cmp >= 0) || (forced === 'player' && cmp <= 0))) {
      // Fallback rig: forced side gets a Trail of Aces.
      const trail = [cat1a_C('A', '♠'), cat1a_C('A', '♥'), cat1a_C('A', '♦')];
      const low = [cat1a_C('2', '♣'), cat1a_C('5', '♦'), cat1a_C('9', '♥')];
      if (forced === 'dealer') { d = trail; p = low; } else { p = trail; d = low; }
    }
    const r = cat1a_tpResolve(betChoice, p, d);
    setBalance(balance - betAmt);
    let msg;
    if (r.push) { setBalance(balance + betAmt); msg = '<p class="win">Push — identical hands, stake returned.</p>'; }
    else if (r.win) { const won = settle(betAmt, 1.9); msg = `<p class="win">You won ${fmt(won)}!</p>`; }
    else msg = '<p class="lose">You lost.</p>';
    $('gameResult').innerHTML = `<p>Player: ${cat1a_row(p)} ${cat1a_tpScore(p).name}</p>
      <p>Dealer: ${cat1a_row(d)} ${cat1a_tpScore(d).name}</p>
      <p>You backed <b>${betChoice}</b>.</p>${msg}<p>Balance: <b>${fmt(balance)}</b></p>`;
  },
  test() {
    const before = balance;
    const trail = [cat1a_C('A', '♠'), cat1a_C('A', '♥'), cat1a_C('A', '♦')];
    const pair = [cat1a_C('K', '♠'), cat1a_C('K', '♥'), cat1a_C('2', '♣')];
    const pureSeq = [cat1a_C('Q', '♥'), cat1a_C('K', '♥'), cat1a_C('A', '♥')];
    const seq = [cat1a_C('Q', '♠'), cat1a_C('K', '♦'), cat1a_C('A', '♣')];
    const lowSeq = [cat1a_C('A', '♠'), cat1a_C('2', '♥'), cat1a_C('3', '♦')];
    const okLogic = cat1a_tpScore(trail).cat === 6
      && cat1a_tpScore(pureSeq).cat === 5 && cat1a_tpScore(seq).cat === 4
      && cat1a_tpScore(lowSeq).tie[0] === 3
      && cat1a_tpCompare(trail, pair) === 1 && cat1a_tpCompare(pureSeq, seq) === 1
      && cat1a_tpResolve('player', trail, pair).mult === 1.9
      && cat1a_tpResolve('dealer', trail, pair).mult === 0
      && cat1a_tpResolve('player', pair, pair).push === true;
    const r = cat1a_tpResolve('player', trail, pair);
    setBalance(balance - 50);
    if (r.mult > 0) setBalance(balance + 50 * r.mult);
    return okLogic && balance === before - 50 + 95;
  },
  uiPick: '[data-pick="player"]'
};

// ---------------- Poker (Texas Hold'em, real 7-card best-5 evaluator) ----------------
const cat1a_POKER_NAMES = ['High Card', 'One Pair', 'Two Pair', 'Three of a Kind', 'Straight', 'Flush', 'Full House', 'Four of a Kind', 'Straight Flush'];
function cat1a_eval5(c) {
  const vals = c.map(x => x.value).sort((a, b) => b - a);
  const flush = c.every(x => x.suit === c[0].suit);
  const uniq = [...new Set(vals)].sort((a, b) => b - a);
  let sTop = 0;
  if (uniq.length === 5) {
    if (uniq[0] === 14 && uniq[1] === 5) sTop = 5; // wheel A-2-3-4-5
    else if (uniq[0] - uniq[4] === 4) sTop = uniq[0];
  }
  const groups = {};
  vals.forEach(v => { groups[v] = (groups[v] || 0) + 1; });
  const g = Object.keys(groups).map(k => ({ v: +k, n: groups[k] })).sort((a, b) => b.n - a.n || b.v - a.v);
  const N = cat1a_POKER_NAMES;
  if (sTop && flush) return { cat: 8, tie: [sTop], name: N[8] };
  if (g[0].n === 4) return { cat: 7, tie: [g[0].v, g[1].v], name: N[7] };
  if (g[0].n === 3 && g[1].n === 2) return { cat: 6, tie: [g[0].v, g[1].v], name: N[6] };
  if (flush) return { cat: 5, tie: vals, name: N[5] };
  if (sTop) return { cat: 4, tie: [sTop], name: N[4] };
  if (g[0].n === 3) return { cat: 3, tie: [g[0].v, ...g.slice(1).map(x => x.v)], name: N[3] };
  if (g[0].n === 2 && g[1].n === 2) return { cat: 2, tie: [g[0].v, g[1].v, g[2].v], name: N[2] };
  if (g[0].n === 2) return { cat: 1, tie: [g[0].v, ...g.slice(1).map(x => x.v)], name: N[1] };
  return { cat: 0, tie: vals, name: N[0] };
}
function cat1a_cmpScore(a, b) {
  if (a.cat !== b.cat) return a.cat - b.cat;
  return cat1a_cmpTie(a.tie, b.tie);
}
function cat1a_best7(cards) {
  let best = null, bestHand = null;
  for (let m = 0; m < 128; m++) {
    const idx = [];
    for (let i = 0; i < 7; i++) if ((m >> i) & 1) idx.push(i);
    if (idx.length !== 5) continue;
    const hand = idx.map(i => cards[i]);
    const s = cat1a_eval5(hand);
    if (!best || cat1a_cmpScore(s, best) > 0) { best = s; bestHand = hand; }
  }
  return { score: best, hand: bestHand, name: best.name };
}
// Pure resolve: user bets on own hand. mult 2 win, 1 push (tie), 0 lose.
function cat1a_pokerResolve(u7, a7) {
  const u = cat1a_best7(u7), a = cat1a_best7(a7);
  const c = cat1a_cmpScore(u.score, a.score);
  if (c === 0) return { mult: 1, push: true, u, a };
  return { mult: c > 0 ? 2 : 0, win: c > 0, u, a };
}

GAMES_CAT_1A['poker'] = {
  def: { name: 'Poker Texas Hold\'em', tag: 'Cards', glyph: '♥' },
  modal() {
    betChoice = null;
    openModal(`<h3>Poker Texas Hold'em — Cards · Demo</h3>${balLine()}${stakeRow()}
      <p class="modal-note">You get 2 hole cards, 5 community cards, dealer gets 2 hole cards. Best 5-card hand wins — you bet on your own hand · pays 2×.</p>
      <div class="modal-actions"><button class="btn primary big" id="playBtn">Deal Cards</button></div>
      <div id="gameResult" class="game-result"></div>`);
  },
  play() {
    if (betAmt > balance) return needBalance();
    const forced = cat1a_houseWins();
    let u7, a7, r, tries = 0;
    do {
      const deck = newDeck();
      const uh = [deck.pop(), deck.pop()], ah = [deck.pop(), deck.pop()];
      const board = [deck.pop(), deck.pop(), deck.pop(), deck.pop(), deck.pop()];
      u7 = uh.concat(board); a7 = ah.concat(board);
      r = cat1a_pokerResolve(u7, a7);
      tries++;
    } while (forced && tries < 80 && (r.win || r.push));
    if (forced && (r.win || r.push)) {
      // Fallback rig: dealer gets pocket Aces on a board that keeps them ahead.
      const board = [cat1a_C('K', '♠'), cat1a_C('Q', '♦'), cat1a_C('J', '♣'), cat1a_C('9', '♥'), cat1a_C('8', '♦')];
      u7 = [cat1a_C('2', '♣'), cat1a_C('3', '♦')].concat(board);
      a7 = [cat1a_C('A', '♠'), cat1a_C('A', '♥')].concat(board);
      r = cat1a_pokerResolve(u7, a7);
    }
    setBalance(balance - betAmt);
    let msg;
    if (r.push) { setBalance(balance + betAmt); msg = '<p class="win">Push — identical best hands, stake returned.</p>'; }
    else if (r.win) { const won = settle(betAmt, 2); msg = `<p class="win">You won ${fmt(won)}!</p>`; }
    else msg = '<p class="lose">You lost.</p>';
    $('gameResult').innerHTML = `<p>Your cards: ${cat1a_row(u7.slice(0, 2))} <b>${r.u.name}</b></p>
      <p>Community: ${cat1a_row(u7.slice(2))}</p>
      <p>Dealer cards: ${cat1a_row(a7.slice(0, 2))} <b>${r.a.name}</b></p>${msg}<p>Balance: <b>${fmt(balance)}</b></p>`;
  },
  test() {
    const before = balance;
    const board = [cat1a_C('Q', '♦'), cat1a_C('J', '♣'), cat1a_C('10', '♠'), cat1a_C('2', '♥'), cat1a_C('3', '♦')];
    const u7 = [cat1a_C('A', '♠'), cat1a_C('K', '♥')].concat(board); // Broadway straight
    const a7 = [cat1a_C('9', '♣'), cat1a_C('9', '♦')].concat(board); // pair of 9s
    const sf7 = [cat1a_C('9', '♠'), cat1a_C('8', '♠'), cat1a_C('7', '♠'), cat1a_C('6', '♠'), cat1a_C('5', '♠'), cat1a_C('K', '♦'), cat1a_C('2', '♣')];
    const fh7 = [cat1a_C('K', '♠'), cat1a_C('K', '♥'), cat1a_C('K', '♦'), cat1a_C('9', '♠'), cat1a_C('9', '♥'), cat1a_C('2', '♣'), cat1a_C('3', '♦')];
    const r = cat1a_pokerResolve(u7, a7);
    const okLogic = r.mult === 2 && r.u.name === 'Straight' && r.a.name === 'One Pair'
      && cat1a_best7(sf7).score.cat === 8 && cat1a_best7(sf7).name === 'Straight Flush'
      && cat1a_best7(fh7).score.cat === 6 && cat1a_best7(fh7).name === 'Full House'
      && cat1a_pokerResolve(u7, u7).push === true;
    setBalance(balance - 50);
    if (r.mult > 0) setBalance(balance + 50 * r.mult);
    return okLogic && balance === before - 50 + 100;
  }
};

// ---------------- Blackjack ----------------
let cat1a_bj = null;
function cat1a_bjVal(h) {
  let t = 0, aces = 0;
  for (const c of h) {
    if (c.value === 14) { t += 11; aces++; }
    else if (c.value >= 10) t += 10;
    else t += c.value;
  }
  while (t > 21 && aces > 0) { t -= 10; aces--; }
  return t;
}
function cat1a_bjIsBJ(h) { return h.length === 2 && cat1a_bjVal(h) === 21; }
// Pure resolve: mult 2.5 blackjack, 2 win, 1 push, 0 lose.
function cat1a_bjResolve(p, d) {
  const pv = cat1a_bjVal(p), dv = cat1a_bjVal(d);
  const pBJ = cat1a_bjIsBJ(p), dBJ = cat1a_bjIsBJ(d);
  if (pBJ && dBJ) return { mult: 1, push: true };
  if (pBJ) return { mult: 2.5, win: true };
  if (dBJ) return { mult: 0, win: false };
  if (pv > 21) return { mult: 0, win: false };
  if (dv > 21) return { mult: 2, win: true };
  if (pv > dv) return { mult: 2, win: true };
  if (pv < dv) return { mult: 0, win: false };
  return { mult: 1, push: true };
}
function cat1a_bjRender(msg) {
  const s = cat1a_bj;
  const d = s.dealer.map((c, i) => (i === 1 && !s.revealed ? '<span class="card">?</span>' : cardHtml(c))).join('');
  const dv = s.revealed ? cat1a_bjVal(s.dealer) : cat1a_bjVal([s.dealer[0]]);
  $('gameResult').innerHTML = `<p>Dealer: ${d} ${s.revealed ? '= <b>' + dv + '</b>' : '(one hidden)'}</p>
    <p>You: ${cat1a_row(s.player)} = <b>${cat1a_bjVal(s.player)}</b></p>
    ${s.done ? '' : '<div class="modal-actions"><button class="btn" data-action="hit">Hit</button><button class="btn primary" data-action="stand">Stand</button></div>'}
    ${msg || ''}<p>Balance: <b>${fmt(balance)}</b></p>`;
}
function cat1a_bjFinish(r) {
  const s = cat1a_bj;
  s.done = true; s.revealed = true;
  let msg;
  if (r.push) { setBalance(balance + s.stake); msg = '<p class="win">Push — stake returned.</p>'; }
  else if (r.win) { const won = settle(s.stake, r.mult); msg = `<p class="win">You won ${fmt(won)}!</p>`; }
  else msg = `<p class="lose">You lost ${fmt(s.stake)}.</p>`;
  cat1a_bjRender(msg);
}
function cat1a_bjStand() {
  const s = cat1a_bj;
  s.revealed = true;
  while (cat1a_bjVal(s.dealer) < 17) s.dealer.push(s.deck.pop());
  cat1a_bjFinish(cat1a_bjResolve(s.player, s.dealer));
}

GAMES_CAT_1A['blackjack'] = {
  def: { name: 'Blackjack', tag: 'Cards', glyph: '♠' },
  modal() {
    betChoice = null; cat1a_bj = null;
    openModal(`<h3>Blackjack — Cards · Demo</h3>${balLine()}${stakeRow()}
      <p class="modal-note">Beat the dealer to 21. Dealer hits to 17. Blackjack pays 2.5×, normal win pays 2×, push refunds.</p>
      <div class="modal-actions"><button class="btn primary big" id="playBtn">Deal</button></div>
      <div id="gameResult" class="game-result"></div>`);
  },
  play() {
    if (cat1a_bj && !cat1a_bj.done) { cat1a_bjRender('<p>Hit or Stand?</p>'); return; }
    if (betAmt > balance) return needBalance();
    setBalance(balance - betAmt);
    const deck = newDeck();
    let player, dealer;
    if (cat1a_houseWins()) {
      // PRO dealer: stack the deck so the dealer holds Ace + 10-value (21).
      player = [deck.pop(), deck.pop()];
      const ai = deck.findIndex(c => c.value === 14);
      const ti = deck.findIndex(c => c.value >= 10 && c.value !== 14);
      dealer = [deck.splice(ai, 1)[0], deck.splice(ti > ai ? ti - 1 : ti, 1)[0]];
    } else {
      player = [deck.pop(), deck.pop()];
      dealer = [deck.pop(), deck.pop()];
    }
    cat1a_bj = { stake: betAmt, deck, player, dealer, revealed: false, done: false };
    if (cat1a_bjIsBJ(player) || cat1a_bjIsBJ(dealer)) {
      cat1a_bjFinish(cat1a_bjResolve(player, dealer));
      return;
    }
    cat1a_bjRender('<p>Hit or Stand?</p>');
  },
  action(act) {
    if (!cat1a_bj || cat1a_bj.done) return;
    if (act === 'hit') {
      cat1a_bj.player.push(cat1a_bj.deck.pop());
      const v = cat1a_bjVal(cat1a_bj.player);
      if (v > 21) cat1a_bjFinish({ mult: 0, win: false });
      else if (v === 21) cat1a_bjStand();
      else cat1a_bjRender('<p>Hit or Stand?</p>');
    } else if (act === 'stand') cat1a_bjStand();
  },
  // Self-test flow: deal, then stand (result is written by then).
  async ui() {
    const pb = $('playBtn');
    if (pb) pb.click();
    await new Promise(r => setTimeout(r, 80));
    if (cat1a_bj && !cat1a_bj.done) {
      const st = document.querySelector('[data-action="stand"]');
      if (st) st.click();
    }
    await new Promise(r => setTimeout(r, 80));
    const el = $('gameResult');
    return el ? el.innerText : '';
  },
  test() {
    const before = balance;
    const okLogic = cat1a_bjVal([cat1a_C('A', '♠'), cat1a_C('K', '♥')]) === 21
      && cat1a_bjVal([cat1a_C('A', '♠'), cat1a_C('9', '♥'), cat1a_C('A', '♦')]) === 21
      && cat1a_bjVal([cat1a_C('10', '♠'), cat1a_C('9', '♥'), cat1a_C('5', '♦')]) === 24
      && cat1a_bjResolve([cat1a_C('A', '♠'), cat1a_C('K', '♥')], [cat1a_C('9', '♠'), cat1a_C('8', '♥')]).mult === 2.5
      && cat1a_bjResolve([cat1a_C('K', '♠'), cat1a_C('Q', '♥')], [cat1a_C('9', '♠'), cat1a_C('7', '♥')]).mult === 2
      && cat1a_bjResolve([cat1a_C('10', '♠'), cat1a_C('9', '♥')], [cat1a_C('10', '♦'), cat1a_C('9', '♣')]).push === true
      && cat1a_bjResolve([cat1a_C('10', '♠'), cat1a_C('6', '♥')], [cat1a_C('10', '♦'), cat1a_C('K', '♣')]).mult === 0;
    const r = cat1a_bjResolve([cat1a_C('K', '♠'), cat1a_C('Q', '♥')], [cat1a_C('9', '♠'), cat1a_C('7', '♥')]);
    setBalance(balance - 50);
    if (r.mult > 0) setBalance(balance + 50 * r.mult);
    return okLogic && balance === before - 50 + 100;
  }
};

// ---------------- Baccarat ----------------
function cat1a_bacPt(c) { return c.value === 14 ? 1 : (c.value >= 10 ? 0 : c.value); }
function cat1a_bacVal(h) { return h.reduce((t, c) => t + cat1a_bacPt(c), 0) % 10; }
// Standard banker third-card table. pThird null = player stood.
function cat1a_bacBankerDraws(bv, pThird) {
  if (pThird === null) return bv <= 5;
  if (bv <= 2) return true;
  if (bv === 3) return pThird !== 8;
  if (bv === 4) return pThird >= 2 && pThird <= 7;
  if (bv === 5) return pThird >= 4 && pThird <= 7;
  if (bv === 6) return pThird === 6 || pThird === 7;
  return false;
}
// Deal a full hand from deck (pop order). Returns {p, b, pv, bv}.
function cat1a_bacDeal(deck) {
  const p = [deck.pop(), deck.pop()], b = [deck.pop(), deck.pop()];
  const pv = cat1a_bacVal(p), bv = cat1a_bacVal(b);
  let pThird = null;
  if (pv < 8 && bv < 8) {
    if (pv <= 5) { const t = deck.pop(); p.push(t); pThird = cat1a_bacPt(t); }
    if (cat1a_bacBankerDraws(cat1a_bacVal(b), pThird)) b.push(deck.pop());
  }
  return { p, b, pv: cat1a_bacVal(p), bv: cat1a_bacVal(b) };
}
// Pure resolve: Player/Banker pay 1.95x, Tie 8x; tie on a side bet is a push.
function cat1a_bacResolve(pick, r) {
  if (r.pv === r.bv) {
    if (pick === 'tie') return { mult: 8, win: true };
    return { mult: 1, push: true };
  }
  const pWins = r.pv > r.bv;
  const backed = (pick === 'player' && pWins) || (pick === 'banker' && !pWins);
  return { mult: backed ? 1.95 : 0, win: backed };
}

GAMES_CAT_1A['baccarat'] = {
  def: { name: 'Baccarat', tag: 'Cards', glyph: '♦' },
  modal() {
    betChoice = null;
    openModal(`<h3>Baccarat — Cards · Demo</h3>${balLine()}${stakeRow()}
      <div class="choice-row">
        <button class="btn choice" data-pick="player">Player · pays 1.95×</button>
        <button class="btn choice" data-pick="banker">Banker · pays 1.95×</button>
        <button class="btn choice" data-pick="tie">Tie · pays 8×</button>
      </div>
      <p class="modal-note">Closest to 9 wins. A=1, 10/J/Q/K=0, hand value is sum mod 10. Standard third-card rule.</p>
      <div class="modal-actions"><button class="btn primary big" id="playBtn">Deal Cards</button></div>
      <div id="gameResult" class="game-result"></div>`);
  },
  play() {
    if (!betChoice) return needChoice('First pick Player, Banker or Tie.');
    if (betAmt > balance) return needBalance();
    const forced = cat1a_houseWins()
      ? (betChoice === 'player' ? 'banker' : betChoice === 'banker' ? 'player' : 'not-tie')
      : null;
    let r, tries = 0;
    do {
      r = cat1a_bacDeal(newDeck());
      tries++;
    } while (forced && tries < 50 && (
      (forced === 'banker' && r.pv >= r.bv) ||
      (forced === 'player' && r.pv <= r.bv) ||
      (forced === 'not-tie' && r.pv === r.bv)));
    if (forced && ((forced === 'banker' && r.pv >= r.bv) || (forced === 'player' && r.pv <= r.bv) || (forced === 'not-tie' && r.pv === r.bv))) {
      // Fallback rig: forced winner holds natural 9, loser natural 8.
      const win9 = [cat1a_C('9', '♥'), cat1a_C('10', '♠')];
      const lose8 = [cat1a_C('8', '♥'), cat1a_C('10', '♣')];
      if (forced === 'banker') r = { p: lose8, b: win9, pv: 8, bv: 9 };
      else r = { p: win9, b: lose8, pv: 9, bv: 8 };
    }
    const res = cat1a_bacResolve(betChoice, r);
    setBalance(balance - betAmt);
    let msg;
    if (res.push) { setBalance(balance + betAmt); msg = '<p class="win">Push — tie hand, stake returned.</p>'; }
    else if (res.win) { const won = settle(betAmt, res.mult); msg = `<p class="win">You won ${fmt(won)}!</p>`; }
    else msg = '<p class="lose">You lost.</p>';
    $('gameResult').innerHTML = `<p>Player: ${cat1a_row(r.p)} = <b>${r.pv}</b></p>
      <p>Banker: ${cat1a_row(r.b)} = <b>${r.bv}</b></p>
      <p>You backed <b>${betChoice}</b>.</p>${msg}<p>Balance: <b>${fmt(balance)}</b></p>`;
  },
  test() {
    const before = balance;
    // Fixed deck (pop order): P 2♥,3♦ vs B 3♠,3♥; player draws 4♣ -> 9, banker 6 stands.
    const deck = [cat1a_C('4', '♣'), cat1a_C('3', '♥'), cat1a_C('3', '♠'), cat1a_C('3', '♦'), cat1a_C('2', '♥')];
    const r = cat1a_bacDeal(deck);
    const okLogic = r.pv === 9 && r.bv === 6 && r.p.length === 3 && r.b.length === 2
      && cat1a_bacVal([cat1a_C('9', '♥'), cat1a_C('9', '♦')]) === 8
      && cat1a_bacBankerDraws(6, 6) === true && cat1a_bacBankerDraws(6, 4) === false
      && cat1a_bacBankerDraws(3, 8) === false && cat1a_bacBankerDraws(5, null) === true
      && cat1a_bacResolve('player', r).mult === 1.95
      && cat1a_bacResolve('banker', r).mult === 0
      && cat1a_bacResolve('tie', { pv: 7, bv: 7, p: [], b: [] }).mult === 8
      && cat1a_bacResolve('player', { pv: 7, bv: 7, p: [], b: [] }).push === true;
    const res = cat1a_bacResolve('player', r);
    setBalance(balance - 50);
    if (res.mult > 0) setBalance(balance + 50 * res.mult);
    return okLogic && balance === before - 50 + 97.5;
  },
  uiPick: '[data-pick="player"]'
};

// ---------------- Andar Bahar ----------------
// Pure resolve: seq is cards dealt in order (Andar, Bahar, Andar, Bahar...).
// First card whose rank matches midRank wins that side.
function cat1a_abResolve(midRank, seq) {
  const andar = [], bahar = [];
  for (let i = 0; i < seq.length; i++) {
    const c = seq[i];
    if (i % 2 === 0) andar.push(c); else bahar.push(c);
    if (c.rank === midRank) return { winner: i % 2 === 0 ? 'andar' : 'bahar', andar, bahar, n: i + 1 };
  }
  return { winner: null, andar, bahar, n: seq.length };
}

GAMES_CAT_1A['andar-bahar'] = {
  def: { name: 'Andar Bahar', tag: 'Cards', glyph: '♣' },
  modal() {
    betChoice = null;
    openModal(`<h3>Andar Bahar — Cards · Demo</h3>${balLine()}${stakeRow()}
      <div class="choice-row">
        <button class="btn choice" data-pick="andar">Andar · pays 1.9×</button>
        <button class="btn choice" data-pick="bahar">Bahar · pays 1.9×</button>
      </div>
      <p class="modal-note">A middle card is shown; cards are dealt alternately to Andar then Bahar. The first side whose card matches the middle rank wins.</p>
      <div class="modal-actions"><button class="btn primary big" id="playBtn">Deal Cards</button></div>
      <div id="gameResult" class="game-result"></div>`);
  },
  play() {
    if (!betChoice) return needChoice('First pick Andar or Bahar.');
    if (betAmt > balance) return needBalance();
    const forced = cat1a_houseWins() ? (betChoice === 'andar' ? 'bahar' : 'andar') : null;
    let mid, seq, r, tries = 0;
    do {
      const deck = newDeck();
      mid = deck.pop();
      seq = [];
      r = { winner: null };
      while (!r.winner && seq.length < 51) {
        seq.push(deck.pop());
        r = cat1a_abResolve(mid.rank, seq);
      }
      tries++;
    } while (forced && tries < 60 && r.winner !== forced);
    if (forced && r.winner !== forced) {
      // Fallback rig: matching card lands on the forced side first.
      const match = cat1a_C(mid.rank, mid.suit === '♠' ? '♥' : '♠');
      const other = cat1a_C(mid.rank === '7' ? '2' : '7', '♣');
      seq = forced === 'andar' ? [match] : [other, match];
      r = cat1a_abResolve(mid.rank, seq);
    }
    const win = r.winner === betChoice;
    setBalance(balance - betAmt);
    const won = win ? settle(betAmt, 1.9) : 0;
    const msg = win ? `<p class="win">You won ${fmt(won)}!</p>` : '<p class="lose">You lost.</p>';
    $('gameResult').innerHTML = `<p>Middle card: ${cardHtml(mid)}</p>
      <p>Andar: ${cat1a_row(r.andar)}</p>
      <p>Bahar: ${cat1a_row(r.bahar)}</p>
      <p><b>${r.winner === 'andar' ? 'Andar' : 'Bahar'}</b> hit the match first (${r.n} card${r.n > 1 ? 's' : ''}).</p>${msg}<p>Balance: <b>${fmt(balance)}</b></p>`;
  },
  test() {
    const before = balance;
    const r1 = cat1a_abResolve('7', [cat1a_C('2', '♣'), cat1a_C('7', '♥')]);
    const r2 = cat1a_abResolve('7', [cat1a_C('7', '♦')]);
    const r3 = cat1a_abResolve('K', [cat1a_C('3', '♠'), cat1a_C('5', '♦'), cat1a_C('9', '♥'), cat1a_C('K', '♣')]);
    const okLogic = r1.winner === 'bahar' && r1.n === 2 && r1.andar.length === 1 && r1.bahar.length === 1
      && r2.winner === 'andar' && r2.n === 1
      && r3.winner === 'bahar' && r3.n === 4;
    // Balance math: pick 'bahar' on r1 wins 1.9x.
    const win = r1.winner === 'bahar';
    setBalance(balance - 50);
    if (win) setBalance(balance + 50 * 1.9);
    return okLogic && win && balance === before - 50 + 95;
  },
  uiPick: '[data-pick="andar"]'
};
