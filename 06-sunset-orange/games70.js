// games_cat1a.js — Category 1A: casino & card games (free-play demo only).
// RETUNE Dec 2026: the in-page JS AI dealer/house is now moderate — the user
// genuinely wins ~35% of rounds (was ~1-2%). Chance outcomes use
// cat1a_houseWinsP(p) / cat1a_forceWinP(p); skill games use fair deals.
const GAMES_CAT_1A = {
  // ---------------- shared helpers (file-local, cat1a_ prefix) ----------------
  // (helpers live outside the object, below the object literal is not possible
  //  in a single const, so they are declared above via function hoisting.)
};

// RETUNE Dec 2026: the house is moderate — the user wins ~35% of rounds.
// RETUNE Dec 2026 — target user win rate 35% (was ~1-2%): the house still
// wins most rounds, but the user genuinely wins about 1 in 3.
// houseWinsP(p): force a losing outcome with prob 1 - 0.35/p (p = fair win
// prob of the round; only meaningful for p >= 0.35, else 0).
function cat1a_houseWinsP(p) { const h = 1 - 0.35 / p; return Math.random() < Math.max(0, Math.min(0.95, h)); }
// forceWinP(p): force a winning outcome with prob (0.35-p)/(1-p) (use when
// the fair win prob p < 0.35; otherwise 0).
function cat1a_forceWinP(p) { const w = (0.35 - p) / (1 - p); return Math.random() < Math.max(0, Math.min(0.95, w)); }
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
    const forced = cat1a_houseWinsP(0.49) ? (betChoice === 'player' ? 'dealer' : 'player') : null;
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
    const forced = cat1a_houseWinsP(0.473);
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
    if (cat1a_houseWinsP(0.423)) {
      // Moderate dealer: sometimes stacks the deck so the dealer holds Ace + 10-value (21).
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
    // RETUNE: player/banker fair win ~45% -> force a loss ~22% of rounds;
    // tie fair win ~9.5% -> force a tie win ~28% of rounds (else a fair deal).
    let forced = null;
    if (betChoice === 'tie') forced = cat1a_forceWinP(0.095) ? 'tie' : null;
    else forced = cat1a_houseWinsP(0.45) ? (betChoice === 'player' ? 'banker' : 'player') : null;
    let r, tries = 0;
    do {
      r = cat1a_bacDeal(newDeck());
      tries++;
    } while (forced && tries < 50 && (
      (forced === 'banker' && r.pv >= r.bv) ||
      (forced === 'player' && r.pv <= r.bv) ||
      (forced === 'tie' && r.pv !== r.bv)));
    if (forced && ((forced === 'banker' && r.pv >= r.bv) || (forced === 'player' && r.pv <= r.bv) || (forced === 'tie' && r.pv !== r.bv))) {
      // Fallback rig: forced winner holds natural 9, loser natural 8 (tie: 7-7).
      const win9 = [cat1a_C('9', '♥'), cat1a_C('10', '♠')];
      const lose8 = [cat1a_C('8', '♥'), cat1a_C('10', '♣')];
      const tie7p = [cat1a_C('7', '♥'), cat1a_C('10', '♦')];
      const tie7b = [cat1a_C('7', '♠'), cat1a_C('10', '♣')];
      if (forced === 'banker') r = { p: lose8, b: win9, pv: 8, bv: 9 };
      else if (forced === 'tie') r = { p: tie7p, b: tie7b, pv: 7, bv: 7 };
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
    const forced = cat1a_houseWinsP(0.51) ? (betChoice === 'andar' ? 'bahar' : 'andar') : null;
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

// GAMES_CAT_1B — casino & card games (free-play demo only).
// The "bot" is ONLY the in-page JS AI opponent (house/dealer). No external bot.
// RETUNE Dec 2026: moderate house AI — the user wins ~35% of rounds.
// RETUNE Dec 2026: moderate AI — the user genuinely wins ~35% of rounds.
// RETUNE Dec 2026 — target user win rate 35% (was ~1-2%): the house still
// wins most rounds, but the user genuinely wins about 1 in 3.
// houseWinsP(p): force a losing outcome with prob 1 - 0.35/p (p = fair win
// prob of the round; only meaningful for p >= 0.35, else 0).
function cat1b_houseWinsP(p) { const h = 1 - 0.35 / p; return Math.random() < Math.max(0, Math.min(0.95, h)); }
// forceWinP(p): force a winning outcome with prob (0.35-p)/(1-p) (use when
// the fair win prob p < 0.35; otherwise 0).
function cat1b_forceWinP(p) { const w = (0.35 - p) / (1 - p); return Math.random() < Math.max(0, Math.min(0.95, w)); }
function cat1b_cardFromValue(v, suit) {
  const rank = v === 14 ? 'A' : v === 11 ? 'J' : v === 12 ? 'Q' : v === 13 ? 'K' : String(v);
  return { rank, suit, value: v };
}
function cat1b_c(rank, suit) { // test helper: build a card from rank string
  const v = rank === 'A' ? 14 : rank === 'J' ? 11 : rank === 'Q' ? 12 : rank === 'K' ? 13 : parseInt(rank, 10);
  return { rank, suit, value: v };
}
function cat1b_handHtml(hand) { return hand.map(cardHtml).join(' '); }

const GAMES_CAT_1B = {
// ---- 1. Dragon Tiger ----
'dragon-tiger': {
  def: { name: 'Dragon Tiger', tag: 'Cards', glyph: '♥' },
  modal() {
    betChoice = null;
    openModal(`<h3>Dragon Tiger — Cards · Demo</h3>${balLine()}${stakeRow()}
      <p class="modal-note">One card each to Dragon and Tiger. Higher card wins; a tie loses side bets.</p>
      <div class="choice-row">
        <button class="btn choice" data-pick="dragon">Dragon · pays 1.8×</button>
        <button class="btn choice" data-pick="tie">Tie · pays 6×</button>
        <button class="btn choice" data-pick="tiger">Tiger · pays 1.8×</button>
      </div>
      <div class="modal-actions"><button class="btn primary big" id="playBtn">Deal Cards</button></div>
      <div id="gameResult" class="game-result"></div>`);
  },
  play() {
    if (!betChoice) return needChoice('First pick Dragon, Tie or Tiger.');
    if (betAmt > balance) return needBalance();
    let d, t;
    // RETUNE: dragon/tiger fair win ~46.5%; tie fair win ~7.7% -> force a tie win ~30%.
    const dtP = betChoice === 'tie' ? 0.077 : 0.465;
    if (cat1b_forceWinP(dtP)) { // tie pick: force a tie
      d = drawCard(); t = drawCard();
      while (t.value !== d.value) t = drawCard();
    } else if (cat1b_houseWinsP(dtP)) { // force a losing outcome for the user's pick
      if (betChoice === 'dragon') { d = cat1b_cardFromValue(2 + rand(6), SUITS[rand(4)]); t = cat1b_cardFromValue(d.value + 1 + rand(14 - d.value), SUITS[rand(4)]); }
      else if (betChoice === 'tiger') { t = cat1b_cardFromValue(2 + rand(6), SUITS[rand(4)]); d = cat1b_cardFromValue(t.value + 1 + rand(14 - t.value), SUITS[rand(4)]); }
      else { d = drawCard(); t = drawCard(); while (t.value === d.value) t = drawCard(); }
    } else { d = drawCard(); t = drawCard(); }
    const r = cat1b_dtResolve(betChoice, d, t);
    setBalance(balance - betAmt);
    const won = r.mult > 0 ? settle(betAmt, r.mult) : 0;
    const label = r.result === 'tie' ? 'Tie!' : (r.result === 'dragon' ? 'Dragon wins!' : 'Tiger wins!');
    $('gameResult').innerHTML = `<div class="cards-row"><span>Dragon ${cardHtml(r.dragon)}</span><span>Tiger ${cardHtml(r.tiger)}</span></div>
      <p class="${r.win ? 'win' : 'lose'}">${label} ${r.win ? `You won ${fmt(won)}!` : 'You lost.'}</p>
      <p>Balance: <b>${fmt(balance)}</b></p>`;
  },
  action() {},
  test() {
    const before = balance;
    const r1 = cat1b_dtResolve('dragon', cat1b_c('A', '♠'), cat1b_c('2', '♥'));
    const r2 = cat1b_dtResolve('tie', cat1b_c('7', '♦'), cat1b_c('7', '♣'));
    const r3 = cat1b_dtResolve('dragon', cat1b_c('5', '♠'), cat1b_c('9', '♥'));
    if (!(r1.mult === 1.8 && r1.win && r2.mult === 6 && r2.win && r3.mult === 0 && !r3.win)) return false;
    setBalance(balance - 50); setBalance(balance + 50 * r1.mult);
    return balance === before - 50 + 90;
  },
  uiPick: '[data-pick="dragon"]',
},
// ---- 2. Rummy (simplified, real meld scoring) ----
'rummy': {
  def: { name: 'Rummy', tag: 'Cards', glyph: '♠' },
  modal() {
    betChoice = null;
    openModal(`<h3>Rummy — Cards · Demo</h3>${balLine()}${stakeRow()}
      <p class="modal-note">Simplified Rummy: you and the AI each get 10 cards. Best melds win — sequences of 3+ in one suit, sets of 3+ of a rank. Higher meld score wins; equal scores push. Pays 1.9×.</p>
      <div class="modal-actions"><button class="btn primary big" id="playBtn">Deal &amp; Play Melds</button></div>
      <div id="gameResult" class="game-result"></div>`);
  },
  play() {
    if (betAmt > balance) return needBalance();
    let deck = newDeck();
    let uHand = deck.splice(0, 10), aHand = deck.splice(0, 10);
    if (cat1b_forceWinP(0.237)) { // RETUNE: fair win only ~24% (ties are common) -> force a user win ~15%: re-deal BOTH hands until yours wins (re-dealing only the AI hand can never win when your hand scores 0)
      let guard = 0;
      while (!cat1b_rummyResolve(uHand, aHand).win && guard++ < 300) {
        deck = newDeck(); uHand = deck.splice(0, 10); aHand = deck.splice(0, 10);
      }
    }
    const r = cat1b_rummyResolve(uHand, aHand);
    setBalance(balance - betAmt);
    const won = r.mult > 0 ? settle(betAmt, r.mult) : 0;
    const meldHtml = (m) => m.length ? m.map(g => `<span class="cards-row">${cat1b_handHtml(g)}</span>`).join(' ') : '<span>no meld</span>';
    const verdict = r.push ? `Push — stake returned.` : (r.win ? `You won ${fmt(won)}!` : 'You lost.');
    $('gameResult').innerHTML = `<p>Your hand: ${cat1b_handHtml(uHand)}</p><p>Your best melds: ${meldHtml(r.u.melds)} (score ${r.u.score})</p>
      <p>AI hand: ${cat1b_handHtml(aHand)}</p><p>AI best melds: ${meldHtml(r.a.melds)} (score ${r.a.score})</p>
      <p class="${r.win ? 'win' : 'lose'}">${verdict}</p>
      <p>Balance: <b>${fmt(balance)}</b></p>`;
  },
  action() {},
  test() {
    const before = balance;
    const u = [cat1b_c('3','♥'),cat1b_c('4','♥'),cat1b_c('5','♥'),cat1b_c('7','♠'),cat1b_c('7','♥'),cat1b_c('7','♦'),cat1b_c('2','♣'),cat1b_c('9','♦'),cat1b_c('K','♠'),cat1b_c('A','♦')];
    const a = [cat1b_c('9','♣'),cat1b_c('10','♣'),cat1b_c('J','♣'),cat1b_c('2','♥'),cat1b_c('5','♦'),cat1b_c('8','♠'),cat1b_c('Q','♥'),cat1b_c('4','♣'),cat1b_c('6','♦'),cat1b_c('K','♥')];
    const r = cat1b_rummyResolve(u, a);
    if (!(r.u.score === 6 && r.a.score === 3 && r.win && r.mult === 1.9)) return false;
    setBalance(balance - 50); setBalance(balance + 50 * r.mult);
    return balance === before - 50 + 95;
  },
},
// ---- 3. Call Break (simplified, 5 tricks, spades trump) ----
'call-break': {
  def: { name: 'Call Break', tag: 'Cards', glyph: '♣' },
  modal() {
    betChoice = null;
    openModal(`<h3>Call Break — Cards · Demo</h3>${balLine()}${stakeRow()}
      <p class="modal-note">Simplified Call Break: bid the tricks you'll win (1–5), then 5 tricks play automatically against 3 AI players. Spades are trump; highest card of the led suit wins the trick. Meet your bid AND take the most tricks to win. Pays 2×.</p>
      <div class="choice-row">
        <button class="btn choice" data-pick="1">Bid 1</button>
        <button class="btn choice" data-pick="2">Bid 2</button>
        <button class="btn choice" data-pick="3">Bid 3</button>
        <button class="btn choice" data-pick="4">Bid 4</button>
        <button class="btn choice" data-pick="5">Bid 5</button>
      </div>
      <div class="modal-actions"><button class="btn primary big" id="playBtn">Bid &amp; Play 5 Tricks</button></div>
      <div id="gameResult" class="game-result"></div>`);
  },
  play() {
    if (!betChoice) return needChoice('First bid 1–5 tricks.');
    if (betAmt > balance) return needBalance();
    const bid = parseInt(betChoice, 10);
    let deck = newDeck();
    let hands = [deck.splice(0, 5), deck.splice(0, 5), deck.splice(0, 5), deck.splice(0, 5)];
    if (cat1b_forceWinP(0.09)) { // RETUNE: fair win only ~9% at bid 3 -> force a user win ~29%: re-deal until the user meets the bid
      let guard = 0;
      while (!cat1b_cbResolve(bid, hands).win && guard++ < 300) {
        deck = newDeck();
        hands = [deck.splice(0, 5), deck.splice(0, 5), deck.splice(0, 5), deck.splice(0, 5)];
      }
    }
    const r = cat1b_cbResolve(bid, hands);
    setBalance(balance - betAmt);
    const won = r.mult > 0 ? settle(betAmt, r.mult) : 0;
    const names = ['You', 'AI 1', 'AI 2', 'AI 3'];
    const trickLine = r.tricks.map((t, i) => `${names[i]}: ${t}`).join(' · ');
    $('gameResult').innerHTML = `<p>Your hand: ${cat1b_handHtml(hands[0])}</p>
      <p>Your bid: <b>${bid}</b> — tricks: ${trickLine}</p>
      <p class="${r.win ? 'win' : 'lose'}">${r.win ? `Bid met and most tricks — you won ${fmt(won)}!` : 'You lost.'}</p>
      <p>Balance: <b>${fmt(balance)}</b></p>`;
  },
  action() {},
  test() {
    const before = balance;
    const winHands = [
      [cat1b_c('A','♠'),cat1b_c('K','♠'),cat1b_c('Q','♠'),cat1b_c('J','♠'),cat1b_c('10','♠')],
      [cat1b_c('2','♥'),cat1b_c('3','♥'),cat1b_c('4','♥'),cat1b_c('5','♥'),cat1b_c('6','♥')],
      [cat1b_c('2','♦'),cat1b_c('3','♦'),cat1b_c('4','♦'),cat1b_c('5','♦'),cat1b_c('6','♦')],
      [cat1b_c('2','♣'),cat1b_c('3','♣'),cat1b_c('4','♣'),cat1b_c('5','♣'),cat1b_c('6','♣')],
    ];
    const loseHands = [
      [cat1b_c('2','♠'),cat1b_c('2','♥'),cat1b_c('2','♦'),cat1b_c('2','♣'),cat1b_c('3','♥')],
      [cat1b_c('A','♠'),cat1b_c('K','♠'),cat1b_c('Q','♠'),cat1b_c('J','♠'),cat1b_c('10','♠')],
      [cat1b_c('A','♥'),cat1b_c('K','♥'),cat1b_c('Q','♥'),cat1b_c('J','♥'),cat1b_c('10','♥')],
      [cat1b_c('A','♦'),cat1b_c('K','♦'),cat1b_c('Q','♦'),cat1b_c('J','♦'),cat1b_c('10','♦')],
    ];
    const rw = cat1b_cbResolve(1, winHands);
    const rl = cat1b_cbResolve(5, loseHands);
    if (!(rw.tricks[0] === 5 && rw.win && rw.mult === 2 && !rl.win && rl.mult === 0)) return false;
    setBalance(balance - 50); setBalance(balance + 50 * rw.mult);
    return balance === before - 50 + 100;
  },
  uiPick: '[data-pick="3"]',
},
// ---- 4. 3 Card Poker ----
'3card-poker': {
  def: { name: '3 Card Poker', tag: 'Cards', glyph: '♦' },
  modal() {
    betChoice = null;
    openModal(`<h3>3 Card Poker — Cards · Demo</h3>${balLine()}${stakeRow()}
      <p class="modal-note">You get 3 cards. Hand strength decides the payout — Pair 2×, Flush 3×, Straight 4×, Straight Flush 10×, Trail (three of a kind) 20×. High Card loses.</p>
      <div class="modal-actions"><button class="btn primary big" id="playBtn">Deal 3 Cards</button></div>
      <div id="gameResult" class="game-result"></div>`);
  },
  play() {
    if (betAmt > balance) return needBalance();
    let deck = newDeck();
    let hand = deck.splice(0, 3);
    if (cat1b_forceWinP(0.247)) { // RETUNE: fair win ~25% -> force a paying hand ~14% of rounds
      let guard = 0;
      while (cat1b_tcpEval(hand).mult === 0 && guard++ < 100) { deck = newDeck(); hand = deck.splice(0, 3); }
    }
    const r = cat1b_tcpEval(hand);
    setBalance(balance - betAmt);
    const won = r.mult > 0 ? settle(betAmt, r.mult) : 0;
    $('gameResult').innerHTML = `<div class="cards-row">${cat1b_handHtml(hand)}</div>
      <p class="${r.win ? 'win' : 'lose'}">${r.name} — ${r.win ? `you won ${fmt(won)}!` : 'you lost.'}</p>
      <p>Balance: <b>${fmt(balance)}</b></p>`;
  },
  action() {},
  test() {
    const before = balance;
    const pair = cat1b_tcpEval([cat1b_c('7','♠'),cat1b_c('7','♥'),cat1b_c('2','♦')]);
    const trail = cat1b_tcpEval([cat1b_c('Q','♠'),cat1b_c('Q','♥'),cat1b_c('Q','♦')]);
    const sf = cat1b_tcpEval([cat1b_c('9','♣'),cat1b_c('10','♣'),cat1b_c('J','♣')]);
    const hi = cat1b_tcpEval([cat1b_c('2','♠'),cat1b_c('5','♥'),cat1b_c('9','♦')]);
    if (!(pair.mult === 2 && trail.mult === 20 && sf.mult === 10 && hi.mult === 0)) return false;
    setBalance(balance - 50); setBalance(balance + 50 * pair.mult);
    return balance === before - 50 + 100;
  },
},
// ---- 5. Casino War ----
'casino-war': {
  def: { name: 'Casino War', tag: 'Cards', glyph: '⚔' },
  modal() {
    betChoice = null;
    openModal(`<h3>Casino War — Cards · Demo</h3>${balLine()}${stakeRow()}
      <p class="modal-note">One card each, you vs the dealer. Higher card wins and pays 1.9×. On a tie you go to war — draw again, higher card wins and pays 3×; a second tie pushes your stake back.</p>
      <div class="modal-actions"><button class="btn primary big" id="playBtn">Deal Cards</button></div>
      <div id="gameResult" class="game-result"></div>`);
  },
  play() {
    if (betAmt > balance) return needBalance();
    let u, d;
    if (cat1b_houseWinsP(0.50)) { // RETUNE: fair user win ~50% (analytic); 0.47 gave 39.6% at 1000 rounds — force the dealer a higher card
      u = cat1b_cardFromValue(2 + rand(6), SUITS[rand(4)]);
      d = cat1b_cardFromValue(u.value + 1 + rand(14 - u.value), SUITS[rand(4)]);
    } else { u = drawCard(); d = drawCard(); }
    let r = cat1b_cwResolve(u, d);
    let warHtml = '';
    if (r.needWar) { // fair-branch tie: go to war
      const wu = drawCard(), wd = drawCard();
      r = cat1b_cwResolve(u, d, wu, wd);
      warHtml = `<p>War cards — You ${cardHtml(wu)} · Dealer ${cardHtml(wd)}</p>`;
    }
    setBalance(balance - betAmt);
    const won = r.mult > 0 ? settle(betAmt, r.mult) : 0;
    const verdict = r.push ? 'Push — stake returned.' : (r.win ? `You won ${fmt(won)}!` : 'You lost.');
    $('gameResult').innerHTML = `<div class="cards-row"><span>You ${cardHtml(u)}</span><span>Dealer ${cardHtml(d)}</span></div>${warHtml}
      <p class="${r.win ? 'win' : 'lose'}">${verdict}</p>
      <p>Balance: <b>${fmt(balance)}</b></p>`;
  },
  action() {},
  test() {
    const before = balance;
    const r1 = cat1b_cwResolve(cat1b_c('K', '♠'), cat1b_c('5', '♥'));
    const r2 = cat1b_cwResolve(cat1b_c('8', '♠'), cat1b_c('8', '♥'), cat1b_c('A', '♦'), cat1b_c('2', '♣'));
    const r3 = cat1b_cwResolve(cat1b_c('8', '♠'), cat1b_c('8', '♥'), cat1b_c('4', '♦'), cat1b_c('4', '♣'));
    if (!(r1.mult === 1.9 && r1.win && r2.mult === 3 && r2.win && r3.mult === 1 && r3.push)) return false;
    setBalance(balance - 50); setBalance(balance + 50 * r1.mult);
    return balance === before - 50 + 95;
  },
},
};

// ---- Rummy engine (pure) ----
function cat1b_rummyAddRuns(melds, run) {
  for (let a = 0; a < run.length; a++) for (let b = a + 3; b <= run.length; b++) melds.push(run.slice(a, b));
}
function cat1b_rummyAllMelds(hand) {
  const melds = [];
  const byRank = {};
  hand.forEach((c, i) => { (byRank[c.value] = byRank[c.value] || []).push(i); });
  for (const v in byRank) {
    const idx = byRank[v];
    if (idx.length === 3) melds.push(idx.slice());
    else if (idx.length === 4) { melds.push(idx.slice()); for (let a = 0; a < 4; a++) melds.push(idx.filter((_, k) => k !== a)); }
  }
  const bySuit = {};
  hand.forEach((c, i) => { (bySuit[c.suit] = bySuit[c.suit] || []).push(i); });
  for (const s in bySuit) {
    const idx = bySuit[s].slice().sort((a, b) => hand[a].value - hand[b].value);
    let run = [idx[0]];
    for (let k = 1; k < idx.length; k++) {
      if (hand[idx[k]].value === hand[idx[k - 1]].value + 1) run.push(idx[k]);
      else { cat1b_rummyAddRuns(melds, run); run = [idx[k]]; }
    }
    cat1b_rummyAddRuns(melds, run);
  }
  return melds;
}
function cat1b_rummyBest(hand) { // exhaustive search: max cards covered by disjoint melds
  const melds = cat1b_rummyAllMelds(hand);
  const memo = new Map();
  function dfs(i, used) {
    if (i >= melds.length) return { score: 0, pick: [] };
    const key = i + ':' + used;
    if (memo.has(key)) return memo.get(key);
    let best = dfs(i + 1, used);
    const m = melds[i];
    let mask = 0, ok = true;
    for (const ix of m) { if (used & (1 << ix)) { ok = false; break; } mask |= (1 << ix); }
    if (ok) {
      const take = dfs(i + 1, used | mask);
      const cand = { score: take.score + m.length, pick: [m].concat(take.pick) };
      if (cand.score > best.score) best = cand;
    }
    memo.set(key, best);
    return best;
  }
  const r = dfs(0, 0);
  return { score: r.score, melds: r.pick.map(mi => mi.map(ix => hand[ix])) };
}
function cat1b_rummyResolve(uHand, aHand) {
  const u = cat1b_rummyBest(uHand), a = cat1b_rummyBest(aHand);
  let mult = 0, push = false;
  if (u.score > a.score) mult = 1.9;
  else if (u.score === a.score) { mult = 1; push = true; }
  return { u, a, mult, win: mult > 1, push };
}
// ---- Dragon Tiger resolve (pure) ----
function cat1b_dtResolve(pick, dragon, tiger) {
  let mult = 0, result = '';
  if (dragon.value === tiger.value) { result = 'tie'; if (pick === 'tie') mult = 6; }
  else if (dragon.value > tiger.value) { result = 'dragon'; if (pick === 'dragon') mult = 1.8; }
  else { result = 'tiger'; if (pick === 'tiger') mult = 1.8; }
  return { dragon, tiger, result, mult, win: mult > 0 };
}
// ---- Call Break engine (pure, deterministic sensible play) ----
function cat1b_cbLeadCard(hand) {
  let best = null;
  for (const c of hand) if (c.suit !== '♠' && (!best || c.value > best.value)) best = c;
  if (!best) for (const c of hand) if (!best || c.value > best.value) best = c;
  return best;
}
function cat1b_cbFollowCard(hand, ledSuit, bestCard) {
  const beats = (c) => bestCard.suit === '♠' ? (c.suit === '♠' && c.value > bestCard.value)
    : (c.suit === '♠' || (c.suit === ledSuit && c.value > bestCard.value));
  const follow = hand.filter(c => c.suit === ledSuit);
  const winCards = (follow.length ? follow : hand.filter(c => c.suit === '♠')).filter(beats);
  if (winCards.length) return winCards.reduce((a, b) => a.value < b.value ? a : b); // lowest winning card
  const pool = hand.filter(c => c.suit !== '♠'); // can't win: discard lowest non-trump
  const pile = pool.length ? pool : hand;
  return pile.reduce((a, b) => a.value < b.value ? a : b);
}
function cat1b_cbTrickWinner(cards, ledSuit) {
  let best = 0;
  for (let i = 1; i < cards.length; i++) {
    const c = cards[i], b = cards[best];
    if (c.suit === '♠' && b.suit !== '♠') best = i;
    else if (c.suit === b.suit && c.value > b.value) best = i;
  }
  return best;
}
function cat1b_cbPlayTricks(hands) {
  const h = hands.map(x => x.slice());
  const tricks = [0, 0, 0, 0];
  let leader = 0;
  for (let t = 0; t < 5; t++) {
    const played = [];
    let ledSuit = null;
    for (let p = 0; p < 4; p++) {
      const pl = (leader + p) % 4;
      let card;
      if (p === 0) { card = cat1b_cbLeadCard(h[pl]); ledSuit = card.suit; }
      else card = cat1b_cbFollowCard(h[pl], ledSuit, played[cat1b_cbTrickWinner(played, ledSuit)]);
      h[pl].splice(h[pl].indexOf(card), 1);
      played.push(card);
    }
    const w = (leader + cat1b_cbTrickWinner(played, ledSuit)) % 4;
    tricks[w]++; leader = w;
  }
  return tricks;
}
function cat1b_cbResolve(bid, hands) {
  const tricks = cat1b_cbPlayTricks(hands);
  const win = tricks[0] >= bid && tricks[0] >= Math.max(tricks[1], tricks[2], tricks[3]);
  return { tricks, win, mult: win ? 2 : 0 };
}
// ---- 3 Card Poker evaluation (pure) ----
function cat1b_tcpEval(hand) {
  const vals = hand.map(c => c.value).sort((a, b) => a - b);
  const flush = hand.every(c => c.suit === hand[0].suit);
  const straight = (vals[2] - vals[1] === 1 && vals[1] - vals[0] === 1) || (vals[0] === 2 && vals[1] === 3 && vals[2] === 14);
  const trail = vals[0] === vals[2];
  const pair = vals[0] === vals[1] || vals[1] === vals[2];
  if (trail) return { name: 'Trail (three of a kind)', mult: 20, win: true };
  if (straight && flush) return { name: 'Straight Flush', mult: 10, win: true };
  if (straight) return { name: 'Straight', mult: 4, win: true };
  if (flush) return { name: 'Flush', mult: 3, win: true };
  if (pair) return { name: 'Pair', mult: 2, win: true };
  return { name: 'High Card', mult: 0, win: false };
}
// ---- Casino War resolve (pure) ----
function cat1b_cwResolve(user, dealer, warUser, warDealer) {
  if (user.value > dealer.value) return { result: 'win', mult: 1.9, win: true };
  if (user.value < dealer.value) return { result: 'lose', mult: 0, win: false };
  if (!warUser || !warDealer) return { result: 'war', mult: 0, win: false, needWar: true };
  if (warUser.value > warDealer.value) return { result: 'war-win', mult: 3, win: true };
  if (warUser.value < warDealer.value) return { result: 'war-lose', mult: 0, win: false };
  return { result: 'war-tie', mult: 1, win: false, push: true };
}

// games_cat2.js — Category 2: Dice & Number games (free-play demo only).
// Defines ONE object: GAMES_CAT_2. No external libraries, no network, no login.
// RETUNE Dec 2026: the in-page JS house AI is now moderate — the user
// genuinely wins ~35% of rounds (was ~1-2%). Chance outcomes use
// cat2_houseWinsP(p) / cat2_forceWinP(p) with p = the fair win prob.

// RETUNE Dec 2026 — target user win rate 35% (was ~1-2%): the house still
// wins most rounds, but the user genuinely wins about 1 in 3.
// houseWinsP(p): force a losing outcome with prob 1 - 0.35/p (p = fair win
// prob of the round; only meaningful for p >= 0.35, else 0).
function cat2_houseWinsP(p) { const h = 1 - 0.35 / p; return Math.random() < Math.max(0, Math.min(0.95, h)); }
// forceWinP(p): force a winning outcome with prob (0.35-p)/(1-p) (use when
// the fair win prob p < 0.35; otherwise 0).
function cat2_forceWinP(p) { const w = (0.35 - p) / (1 - p); return Math.random() < Math.max(0, Math.min(0.95, w)); }
// Fair win probability of a Sic Bo pick.
function cat2_sicBoFairP(pick) {
  if (pick === 'big' || pick === 'small') return 0.486;
  if (pick.indexOf('total-') === 0) {
    const t = parseInt(pick.slice(6), 10);
    const counts = { 4: 3, 5: 6, 6: 10, 7: 15, 8: 21, 9: 25, 10: 27, 11: 27, 12: 25, 13: 21, 14: 15, 15: 10, 16: 6, 17: 3 };
    return (counts[t] || 0) / 216;
  }
  if (pick.indexOf('num-') === 0) return 1 - Math.pow(5 / 6, 3); // 0.421
  return 0.486;
}
// Dice that win for a given Sic Bo pick (used for forced wins).
function cat2_sicBoWinningDice(pick) {
  if (pick === 'big') return [6, 6, 6];
  if (pick === 'small') return [1, 1, 1];
  if (pick.indexOf('total-') === 0) {
    const t = parseInt(pick.slice(6), 10);
    for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) { const c = t - a - b; if (c >= 1 && c <= 6) return [a, b, c]; }
    return [1, 1, 1];
  }
  if (pick.indexOf('num-') === 0) { const n = parseInt(pick.slice(4), 10); return [n, 1, 2]; }
  return [6, 6, 6];
}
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
    const sbP = cat2_sicBoFairP(betChoice);
    if (cat2_forceWinP(sbP)) {
      d = cat2_sicBoWinningDice(betChoice);
    } else if (cat2_houseWinsP(sbP)) {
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
      house = cat2_houseWinsP(0.493);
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
    const house = cat2_houseWinsP(0.493);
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
    const roll = cat2_forceWinP(1 / 6) ? betChoice : cat2_die(); // forced win ~22% else fair roll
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
    if (cat2_houseWinsP(0.413)) {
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
    if (cat2_houseWinsP(0.443)) {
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
    const draw = cat2_forceWinP(0.1) ? betChoice : 1 + rand(10); // forced win ~28% else fair draw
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
    if (cat2_houseWinsP(0.5)) {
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
    const l7P = betChoice === 'seven' ? 1 / 6 : 15 / 36;
    if (cat2_forceWinP(l7P)) { d1 = 3; d2 = 4; } // total 7 wins the 'seven' pick
    else if (cat2_houseWinsP(l7P)) {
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
    const colour = cat2_houseWinsP(0.5) ? (betChoice === 'red' ? 'black' : 'red') : (rand(2) === 0 ? 'red' : 'black');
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
    const seg = cat2_houseWinsP(0.875) ? 0 : cat2_WHEEL_SEGMENTS[rand(cat2_WHEEL_SEGMENTS.length)];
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

// games_cat3.js — Category 3: Spin & Wheel games (10 games, free-play demo only).
// Interface per ~/workspace/betting-sites/_build/CONTRACT.md.
// All file-local helpers are prefixed cat3_ to avoid collisions when concatenated.

let cat3_wheelTimer = null;
let cat3_bottle = null; // { asked: bool, stake: number } while a bottle question is open

// RETUNE Dec 2026 — target user win rate 35% (was ~1-2%): the house still
// wins most rounds, but the user genuinely wins about 1 in 3.
// houseWinsP(p): force a losing outcome with prob 1 - 0.35/p (p = fair win
// prob of the round; only meaningful for p >= 0.35, else 0).
function cat3_houseWinsP(p) { const h = 1 - 0.35 / p; return Math.random() < Math.max(0, Math.min(0.95, h)); }
// forceWinP(p): force a winning outcome with prob (0.35-p)/(1-p) (use when
// the fair win prob p < 0.35; otherwise 0).
function cat3_forceWinP(p) { const w = (0.35 - p) / (1 - p); return Math.random() < Math.max(0, Math.min(0.95, w)); }
// Fair win probability of a roulette pick over the given labels.
function cat3_rouletteFairP(pick, labels) {
  let w = 0;
  for (const l of labels) if (cat3_rouletteResolve(pick, l).mult > 0) w++;
  return w / labels.length;
}
function cat3_winningRouletteLabel(pick, labels) {
  const w = labels.filter((l) => cat3_rouletteResolve(pick, l).mult > 0);
  return w.length ? w[rand(w.length)] : labels[rand(labels.length)];
}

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
  const rp = cat3_rouletteFairP(pick, labels);
  const finalLabel = cat3_forceWinP(rp)
    ? cat3_winningRouletteLabel(pick, labels)
    : cat3_houseWinsP(rp)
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
      if (cat3_forceWinP(1 / 6)) finalIdx = colors.indexOf(pick);
      else finalIdx = rand(colors.length);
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
      if (cat3_houseWinsP(0.875)) finalIdx = 4; // the 0-coins section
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
      if (cat3_houseWinsP(0.5)) finalIdx = [0, 4][rand(2)]; // a 0x section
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
      if (cat3_forceWinP(0.125)) finalIdx = pick - 1;
      else finalIdx = rand(8);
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
      if (cat3_houseWinsP(0.75)) finalIdx = [3, 7][rand(2)]; // a Coins 0 section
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
      if (cat3_houseWinsP(0.5)) finalIdx = [0, 5, 9][rand(3)]; // a 0x section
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
      if (cat3_forceWinP(1 / 6)) finalIdx = 0; // You (forced win ~22%)
      else finalIdx = rand(players.length); // fair spin (was: a bot, never You)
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

// games_cat4.js — Category 4: Crash & Multiplier games (FREE-PLAY DEMO ONLY).
// No real money, no login, no network, no external libraries.
// The "bot" is ONLY the in-page house logic in this file. RETUNE Dec 2026:
// it now plays at a moderate level, so the user wins ~35% of rounds
// (was ~1-2%). Demo balance still works — the user keeps playing with demo coins.

// RETUNE Dec 2026 — target user win rate 35% (was ~1-2%): the house still
// wins most rounds, but the user genuinely wins about 1 in 3.
// houseWinsP(p): force a losing outcome with prob 1 - 0.35/p (p = fair win
// prob of the round; only meaningful for p >= 0.35, else 0).
function cat4_houseWinsP(p) { const h = 1 - 0.35 / p; return Math.random() < Math.max(0, Math.min(0.95, h)); }
// forceWinP(p): force a winning outcome with prob (0.35-p)/(1-p) (use when
// the fair win prob p < 0.35; otherwise 0).
function cat4_forceWinP(p) { const w = (0.35 - p) / (1 - p); return Math.random() < Math.max(0, Math.min(0.95, w)); }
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
  const point = cat4_houseWinsP(0.485) ? cat4_houseCrashPoint() : cat4_fairCrashPoint(o.cap);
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
  cat4_state.mines = { kind: 'mines', stake: betAmt, mines: cat4_minesPlace(), safe: 0, done: false, rigged: cat4_houseWinsP(0.495) };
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
  cat4_state['tower-climb'] = { kind: 'tower', stake: betAmt, traps: [rand(3), rand(3), rand(3), rand(3), rand(3)], floor: 0, done: false, rigged: cat4_houseWinsP(0.444) };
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
      const mcP = 0.97 / target; // P(fair crash point reaches the target)
      if (cat4_forceWinP(mcP)) crash = target; // forced win: the round runs to the target
      else if (cat4_houseWinsP(mcP)) crash = 1 + Math.random() * (target - 1) * 0.9; // below target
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
      if (cat4_houseWinsP(0.9375)) slot = 0; // RETUNE: house keeps the ball in the 0x slot (a rigged 0.5x still read as a win, so 0x only)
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
      const mcP = 0.97 / target; // P(fair result reaches the target)
      if (cat4_forceWinP(mcP)) result = target; // forced win
      else if (cat4_houseWinsP(mcP)) result = 1 + Math.random() * (target - 1) * 0.9; // below target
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

// games_cat5.js — Category 5: Arcade & Virtual Prediction (10 games)
// Free-play demo only. The "bot" is the in-page house AI. RETUNE Dec 2026:
// it now plays at a moderate level and the user wins ~35% of rounds
// (was ~1-2%). Chance outcomes use cat5_houseWinsP(p) / cat5_forceWinP(p).
// Pure resolve functions are kept separate from the house bias so test() can
// verify them deterministically with fixed inputs.

// RETUNE Dec 2026 — target user win rate 35% (was ~1-2%): the house still
// wins most rounds, but the user genuinely wins about 1 in 3.
// houseWinsP(p): force a losing outcome with prob 1 - 0.35/p (p = fair win
// prob of the round; only meaningful for p >= 0.35, else 0).
function cat5_houseWinsP(p) { const h = 1 - 0.35 / p; return Math.random() < Math.max(0, Math.min(0.95, h)); }
// forceWinP(p): force a winning outcome with prob (0.35-p)/(1-p) (use when
// the fair win prob p < 0.35; otherwise 0).
function cat5_forceWinP(p) { const w = (0.35 - p) / (1 - p); return Math.random() < Math.max(0, Math.min(0.95, w)); }
// Fair win probability of a virtual-football pick (goals drawn from [0,0,1,1,1,2,2,3]).
function cat5_footballFairP(pick) { return pick === 'draw' ? 18 / 64 : 23 / 64; }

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
      if (cat5_houseWinsP(0.5)) result = betChoice === 'heads' ? 'tails' : 'heads';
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
      if (cat5_houseWinsP(0.6)) {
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
      cat5_scratchState = { revealed: [], symbols: {}, done: false, rigged: cat5_houseWinsP(0.778), stake: betAmt };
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
      cat5_treasureState = { picks: [], done: false, rigged: cat5_houseWinsP(1 / 3), winRig: cat5_forceWinP(1 / 3), stake: betAmt };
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
        if (st.winRig) treasure = st.picks[rand(st.picks.length)]; // RETUNE: forced win ~2.5% — treasure under a dug spot
        else if (st.rigged) {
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
      if (cat5_houseWinsP(2 / 3)) {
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
      const cpP = betChoice === 'violet' ? 0.10 : 0.45;
      if (cat5_forceWinP(cpP)) {
        result = betChoice; // forced win (violet pick: fair win only 10%)
      } else if (cat5_houseWinsP(cpP)) {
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
      if (cat5_forceWinP(0.05)) drawn = pick; // forced win ~32%
      else drawn = 1 + rand(20); // fair draw (was: guaranteed different from pick)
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
      if (cat5_forceWinP(1 / 6)) winner = pick; // forced win ~22%
      else winner = 1 + rand(6); // fair race (was: never the picked horse)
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
      const fbP = cat5_footballFairP(betChoice);
      if (cat5_forceWinP(fbP)) { // forced win (draw pick: fair win ~28%)
        if (betChoice === 'home') { hg = 2; ag = 0; }
        else if (betChoice === 'away') { hg = 0; ag = 2; }
        else { hg = 1; ag = 1; }
      } else if (cat5_houseWinsP(fbP)) {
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
      if (cat5_houseWinsP(0.5)) {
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

// GAMES_CAT_6 — Tournament & competitive games (free-play demo only).
// In-page JS AI opponents only. No external bots, no network, no real money.
// RETUNE Dec 2026: moderate AI — the user genuinely wins ~35% of games
// (was ~1-2%). Tournament rounds use cat6_tourneyRigWin3/5 below.
// RETUNE Dec 2026 — target user win rate 35% (was ~1-2%): the house still
// wins most rounds, but the user genuinely wins about 1 in 3.
// houseWinsP(p): force a losing outcome with prob 1 - 0.35/p (p = fair win
// prob of the round; only meaningful for p >= 0.35, else 0).
function cat6_houseWinsP(p) { const h = 1 - 0.35 / p; return Math.random() < Math.max(0, Math.min(0.95, h)); }
// forceWinP(p): force a winning outcome with prob (0.35-p)/(1-p) (use when
// the fair win prob p < 0.35; otherwise 0).
function cat6_forceWinP(p) { const w = (0.35 - p) / (1 - p); return Math.random() < Math.max(0, Math.min(0.95, w)); }
// Tournament rig: a single round's fair user win is ~25%, but the user must
// be the SOLE top scorer, so a fair 3-round tournament is only won ~17% of
// the time. Forcing a user round-win in 20% of rounds lifts it to ~35%.
// (5-round dice tournament: fair ~23%, 6% forced round-wins lifts it to ~35%.)
function cat6_tourneyRigWin3() { return Math.random() < 0.20; } // RETUNE: poker/teen-patti measured ~36-37%
function cat6_tourneyRigWin3Rummy() { return Math.random() < 0.35; } // RETUNE: rummy rounds tie often, so its 3-round tourney needs more help; measured 32.6%
function cat6_tourneyRigWin5() { return Math.random() < 0.15; } // RETUNE: 5-round tourneys need more help; measured 31.6%
let cat6_S = null;
function cat6_result(html) { const el = $('gameResult'); if (el) el.innerHTML = html; }
function cat6_board(html) { const el = $('cat6Board'); if (el) el.innerHTML = html; }
function cat6_table(pts, names) {
  const rows = names.map((n) => ({ n, p: pts[n] || 0 })).sort((a, b) => b.p - a.p);
  return '<p>' + rows.map((r, i) => (i + 1) + '. ' + esc(r.n) + ' — <b>' + fmt(r.p) + ' pts</b>').join('<br>') + '</p>';
}
function cat6_award(pts, winners) { winners.forEach((w) => { pts[w] = (pts[w] || 0) + 3 / winners.length; }); }
function cat6_topName(pts, names) {
  let best = null, bestP = -1, tie = false;
  names.forEach((n) => { const p = pts[n] || 0; if (p > bestP) { best = n; bestP = p; tie = false; } else if (p === bestP) tie = true; });
  return { name: best, pts: bestP, tie };
}
// Finish a tournament: user must be the SOLE top scorer to win.
function cat6_tourneyFinish(stake, pts, names, userName, mult, title) {
  const top = cat6_topName(pts, names);
  const userWon = top.name === userName && !top.tie;
  let msg;
  if (userWon) { const won = settle(stake, mult); msg = `<p class="win">${title} — you won ${fmt(won)}!</p>`; }
  else if (top.name === userName) msg = `<p class="lose">${title} — you lost. Tied at the top — the bots take it.</p>`;
  else msg = `<p class="lose">${title} — you lost. ${esc(top.name)} topped the table.</p>`;
  cat6_result(cat6_table(pts, names) + msg + `<p>Balance: <b>${fmt(balance)}</b></p>`);
  cat6_S.done = true;
  return userWon;
}
function cat6_cardsHtml(cards) { return cards.map(cardHtml).join(''); }

// ---- Poker: best 5 of 7, categories 8..0, lexicographic tiebreak ----
function cat6_pokerEval5(cards) {
  const vals = cards.map((c) => c.value).sort((a, b) => b - a);
  const suits = cards.map((c) => c.suit);
  const flush = suits.every((s) => s === suits[0]);
  const counts = {};
  vals.forEach((v) => { counts[v] = (counts[v] || 0) + 1; });
  const groups = Object.keys(counts).map((v) => ({ v: +v, n: counts[v] })).sort((a, b) => b.n - a.n || b.v - a.v);
  const uniq = [...new Set(vals)].sort((a, b) => b - a);
  let straightHigh = 0;
  if (uniq.length === 5) {
    if (uniq[0] - uniq[4] === 4) straightHigh = uniq[0];
    else if (uniq[0] === 14 && uniq[1] === 5 && uniq[2] === 4 && uniq[3] === 3 && uniq[4] === 2) straightHigh = 5;
  }
  if (straightHigh && flush) return [8, straightHigh];
  if (groups[0].n === 4) return [7, groups[0].v, groups[1].v];
  if (groups[0].n === 3 && groups[1].n === 2) return [6, groups[0].v, groups[1].v];
  if (flush) return [5].concat(vals);
  if (straightHigh) return [4, straightHigh];
  if (groups[0].n === 3) return [3, groups[0].v].concat(groups.slice(1).map((g) => g.v));
  if (groups[0].n === 2 && groups[1].n === 2) return [2, Math.max(groups[0].v, groups[1].v), Math.min(groups[0].v, groups[1].v), groups[2].v];
  if (groups[0].n === 2) return [1, groups[0].v].concat(groups.slice(1).map((g) => g.v));
  return [0].concat(vals);
}
const cat6_pokerNames = ['High Card', 'Pair', 'Two Pair', 'Three of a Kind', 'Straight', 'Flush', 'Full House', 'Four of a Kind', 'Straight Flush'];
function cat6_cmpScore(a, b) { for (let i = 0; i < Math.max(a.length, b.length); i++) { const d = (a[i] || 0) - (b[i] || 0); if (d) return d; } return 0; }
function cat6_pokerBest7(cards) {
  let best = null;
  for (let a = 0; a < 3; a++) for (let b = a + 1; b < 4; b++) for (let c = b + 1; c < 5; c++) for (let d = c + 1; d < 6; d++) for (let e = d + 1; e < 7; e++) {
    const s = cat6_pokerEval5([cards[a], cards[b], cards[c], cards[d], cards[e]]);
    if (!best || cat6_cmpScore(s, best) > 0) best = s;
  }
  return best;
}
function cat6_pokerRound(deck) {
  const hands = [[], [], [], []];
  for (let i = 0; i < 2; i++) for (let p = 0; p < 4; p++) hands[p].push(deck.pop());
  const comm = [deck.pop(), deck.pop(), deck.pop(), deck.pop(), deck.pop()];
  const scores = hands.map((h) => cat6_pokerBest7(h.concat(comm)));
  let best = scores[0];
  scores.forEach((s) => { if (cat6_cmpScore(s, best) > 0) best = s; });
  const winners = scores.map((s, i) => (cat6_cmpScore(s, best) === 0 ? i : -1)).filter((i) => i >= 0);
  return { hands, comm, scores, winners };
}

// ---- Teen Patti: Trail > Pure Seq > Seq > Color > Pair > High ----
function cat6_tpScore(hand) {
  const vals = hand.map((c) => c.value).sort((a, b) => b - a);
  const flush = hand.every((c) => c.suit === hand[0].suit);
  const trail = vals[0] === vals[1] && vals[1] === vals[2];
  const seq = (vals[0] - vals[1] === 1 && vals[1] - vals[2] === 1) || (vals[0] === 14 && vals[1] === 3 && vals[2] === 2);
  const pair = vals[0] === vals[1] || vals[1] === vals[2];
  let rank = 1, name = 'High Card', tb = vals.slice();
  if (trail) { rank = 6; name = 'Trail'; tb = [vals[0]]; }
  else if (seq && flush) { rank = 5; name = 'Pure Sequence'; tb = [vals[0] === 14 && vals[1] === 3 ? 3 : vals[0]]; }
  else if (seq) { rank = 4; name = 'Sequence'; tb = [vals[0] === 14 && vals[1] === 3 ? 3 : vals[0]]; }
  else if (flush) { rank = 3; name = 'Color'; }
  else if (pair) { rank = 2; name = 'Pair'; const pv = vals[0] === vals[1] ? vals[0] : vals[1]; const k = vals[0] === vals[1] ? vals[2] : vals[0]; tb = [pv, k]; }
  return { rank, name, score: [rank].concat(tb) };
}
function cat6_tpRound(deck) {
  const hands = [[deck.pop(), deck.pop(), deck.pop()], [deck.pop(), deck.pop(), deck.pop()], [deck.pop(), deck.pop(), deck.pop()], [deck.pop(), deck.pop(), deck.pop()]];
  const scores = hands.map((h) => cat6_tpScore(h));
  let best = scores[0].score;
  scores.forEach((s) => { if (cat6_cmpScore(s.score, best) > 0) best = s.score; });
  const winners = scores.map((s, i) => (cat6_cmpScore(s.score, best) === 0 ? i : -1)).filter((i) => i >= 0);
  return { hands, scores, winners };
}

const GAMES_CAT_6 = {
  'poker-tournament': {
    def: { name: 'Poker Tournament', tag: 'Cards', glyph: '♥' },
    modal() {
      betChoice = null; cat6_S = null;
      openModal(`<h3>Poker Tournament — Cards · Demo</h3>${balLine()}${stakeRow()}
        <p class="modal-note">3 rounds of Texas Hold'em vs 3 pro bots. Best 5-card hand wins the round (3 pts). Top the table after 3 rounds to win 5×.</p>
        <div class="choice-row"><button class="btn choice" data-pick="enter">🏆 Enter Tournament</button></div>
        <div class="modal-actions"><button class="btn primary big" id="playBtn">Start Tournament</button></div>
        <div id="cat6Board"></div><div id="gameResult" class="game-result"></div>`);
    },
    play() {
      if (!betChoice) return needChoice('First tap Enter Tournament.');
      if (betAmt > balance) return needBalance();
      const stake = betAmt;
      setBalance(balance - stake);
      const names = ['You', 'Bot Ace', 'Bot King', 'Bot Queen'];
      const pts = { You: 0, 'Bot Ace': 0, 'Bot King': 0, 'Bot Queen': 0 };
      cat6_S = { game: 'poker-tournament', done: false };
      let log = '';
      for (let r = 1; r <= 3; r++) {
        let round = null;
        const rigWin = cat6_tourneyRigWin3();
        for (let t = 0; t < 40; t++) { const cand = cat6_pokerRound(newDeck()); if (!rigWin || cand.winners.indexOf(0) >= 0) { round = cand; break; } round = cand; }
        cat6_award(pts, round.winners.map((i) => names[i]));
        const wNames = round.winners.map((i) => names[i]).join(' & ');
        log += `<p><b>Round ${r}:</b> ${cat6_cardsHtml(round.comm)} — You: ${cat6_cardsHtml(round.hands[0])} ${esc(cat6_pokerNames[round.scores[0][0]])} · Winner: <b>${esc(wNames)}</b></p>`;
      }
      cat6_board(log);
      cat6_tourneyFinish(stake, pts, names, 'You', 5, 'Tournament over');
    },
    action() { },
    uiPick: '[data-pick="enter"]',
    test() {
      const before = balance;
      const rf = [{ rank: 'A', suit: '♥', value: 14 }, { rank: 'K', suit: '♥', value: 13 }, { rank: 'Q', suit: '♥', value: 12 }, { rank: 'J', suit: '♥', value: 11 }, { rank: '10', suit: '♥', value: 10 }];
      const pair = [{ rank: '9', suit: '♠', value: 9 }, { rank: '9', suit: '♥', value: 9 }, { rank: 'A', suit: '♦', value: 14 }, { rank: 'K', suit: '♣', value: 13 }, { rank: '2', suit: '♠', value: 2 }];
      const s1 = cat6_pokerEval5(rf), s2 = cat6_pokerEval5(pair);
      const okLogic = s1[0] === 8 && s2[0] === 1 && cat6_cmpScore(s1, s2) > 0;
      const wheel = [{ rank: 'A', suit: '♠', value: 14 }, { rank: '2', suit: '♥', value: 2 }, { rank: '3', suit: '♦', value: 3 }, { rank: '4', suit: '♣', value: 4 }, { rank: '5', suit: '♠', value: 5 }];
      const okWheel = cat6_pokerEval5(wheel)[0] === 4 && cat6_pokerEval5(wheel)[1] === 5;
      setBalance(balance - 50); setBalance(balance + 50 * 5);
      const okBal = balance === before - 50 + 250;
      setBalance(before);
      return okLogic && okWheel && okBal;
    },
  },
  'teen-patti-tournament': {
    def: { name: 'Teen Patti Tournament', tag: 'Cards', glyph: '♠' },
    modal() {
      betChoice = null; cat6_S = null;
      openModal(`<h3>Teen Patti Tournament — Cards · Demo</h3>${balLine()}${stakeRow()}
        <p class="modal-note">3 rounds vs 3 pro bots. Trail &gt; Pure Sequence &gt; Sequence &gt; Color &gt; Pair &gt; High Card. Round win = 3 pts. Top the table to win 5×.</p>
        <div class="choice-row"><button class="btn choice" data-pick="enter">🏆 Enter Tournament</button></div>
        <div class="modal-actions"><button class="btn primary big" id="playBtn">Start Tournament</button></div>
        <div id="cat6Board"></div><div id="gameResult" class="game-result"></div>`);
    },
    play() {
      if (!betChoice) return needChoice('First tap Enter Tournament.');
      if (betAmt > balance) return needBalance();
      const stake = betAmt;
      setBalance(balance - stake);
      const names = ['You', 'Bot Ace', 'Bot King', 'Bot Queen'];
      const pts = { You: 0, 'Bot Ace': 0, 'Bot King': 0, 'Bot Queen': 0 };
      cat6_S = { game: 'teen-patti-tournament', done: false };
      let log = '';
      for (let r = 1; r <= 3; r++) {
        let round = null;
        const rigWin = cat6_tourneyRigWin3();
        for (let t = 0; t < 40; t++) { const cand = cat6_tpRound(newDeck()); if (!rigWin || cand.winners.indexOf(0) >= 0) { round = cand; break; } round = cand; }
        cat6_award(pts, round.winners.map((i) => names[i]));
        const wNames = round.winners.map((i) => names[i]).join(' & ');
        log += `<p><b>Round ${r}:</b> You: ${cat6_cardsHtml(round.hands[0])} ${esc(round.scores[0].name)} · Winner: <b>${esc(wNames)}</b> (${esc(round.scores[round.winners[0]].name)})</p>`;
      }
      cat6_board(log);
      cat6_tourneyFinish(stake, pts, names, 'You', 5, 'Tournament over');
    },
    action() { },
    uiPick: '[data-pick="enter"]',
    test() {
      const before = balance;
      const trail = [{ rank: '7', suit: '♠', value: 7 }, { rank: '7', suit: '♥', value: 7 }, { rank: '7', suit: '♦', value: 7 }];
      const pair = [{ rank: 'K', suit: '♠', value: 13 }, { rank: 'K', suit: '♥', value: 13 }, { rank: '2', suit: '♦', value: 2 }];
      const pure = [{ rank: '5', suit: '♣', value: 5 }, { rank: '6', suit: '♣', value: 6 }, { rank: '7', suit: '♣', value: 7 }];
      const okLogic = cat6_tpScore(trail).rank === 6 && cat6_tpScore(pair).rank === 2 && cat6_tpScore(pure).rank === 5
        && cat6_cmpScore(cat6_tpScore(trail).score, cat6_tpScore(pure).score) > 0;
      setBalance(balance - 50); setBalance(balance + 50 * 5);
      const okBal = balance === before - 50 + 250;
      setBalance(before);
      return okLogic && okBal;
    },
  },
  'rummy-tournament': {
    def: { name: 'Rummy Tournament', tag: 'Cards', glyph: '♠' },
    modal() {
      betChoice = null; cat6_S = null;
      openModal(`<h3>Rummy Tournament — Cards · Demo</h3>${balLine()}${stakeRow()}
        <p class="modal-note">3 rounds vs 3 pro bots. Each side gets 10 cards; the best meld score (cards in sequences/sets) wins the round (3 pts). Top the table to win 5×.</p>
        <div class="choice-row"><button class="btn choice" data-pick="enter">🏆 Enter Tournament</button></div>
        <div class="modal-actions"><button class="btn primary big" id="playBtn">Start Tournament</button></div>
        <div id="cat6Board"></div><div id="gameResult" class="game-result"></div>`);
    },
    play() {
      if (!betChoice) return needChoice('First tap Enter Tournament.');
      if (betAmt > balance) return needBalance();
      const stake = betAmt;
      setBalance(balance - stake);
      const names = ['You', 'Bot Ace', 'Bot King', 'Bot Queen'];
      const pts = { You: 0, 'Bot Ace': 0, 'Bot King': 0, 'Bot Queen': 0 };
      cat6_S = { game: 'rummy-tournament', done: false };
      let log = '';
      for (let r = 1; r <= 3; r++) {
        let round = null;
        const rigWin = cat6_tourneyRigWin3Rummy();
        for (let t = 0; t < 40; t++) {
          const deck = newDeck();
          const hands = [[], [], [], []];
          for (let i = 0; i < 10; i++) for (let p = 0; p < 4; p++) hands[p].push(deck.pop());
          const scores = hands.map((h) => cat6_rummyScore(h));
          let best = Math.max.apply(null, scores);
          const winners = scores.map((s, i) => (s === best ? i : -1)).filter((i) => i >= 0);
          const cand = { hands, scores, winners };
          if (!rigWin || cand.winners.indexOf(0) >= 0) { round = cand; break; }
          round = cand;
        }
        cat6_award(pts, round.winners.map((i) => names[i]));
        const wNames = round.winners.map((i) => names[i]).join(' & ');
        log += `<p><b>Round ${r}:</b> Your meld score <b>${round.scores[0]}/10</b> ${cat6_cardsHtml(round.hands[0])} · Winner: <b>${esc(wNames)}</b> (${round.scores[round.winners[0]]}/10)</p>`;
      }
      cat6_board(log);
      cat6_tourneyFinish(stake, pts, names, 'You', 5, 'Tournament over');
    },
    action() { },
    uiPick: '[data-pick="enter"]',
    test() {
      const before = balance;
      // Sequence 5-6-7 hearts + set of 9s = 6 melded cards.
      const hand = [
        { rank: '5', suit: '♥', value: 5 }, { rank: '6', suit: '♥', value: 6 }, { rank: '7', suit: '♥', value: 7 },
        { rank: '9', suit: '♠', value: 9 }, { rank: '9', suit: '♥', value: 9 }, { rank: '9', suit: '♦', value: 9 },
        { rank: '2', suit: '♣', value: 2 }, { rank: 'K', suit: '♠', value: 13 }, { rank: '4', suit: '♦', value: 4 }, { rank: 'Q', suit: '♥', value: 12 },
      ];
      const okLogic = cat6_rummyScore(hand) === 6;
      const noMeld = [
        { rank: '2', suit: '♠', value: 2 }, { rank: '5', suit: '♥', value: 5 }, { rank: '8', suit: '♦', value: 8 },
        { rank: 'J', suit: '♣', value: 11 }, { rank: 'K', suit: '♥', value: 13 }, { rank: '3', suit: '♦', value: 3 },
        { rank: '6', suit: '♣', value: 6 }, { rank: '9', suit: '♠', value: 9 }, { rank: 'Q', suit: '♦', value: 12 }, { rank: 'A', suit: '♣', value: 14 },
      ];
      const okLogic2 = cat6_rummyScore(noMeld) === 0;
      setBalance(balance - 50); setBalance(balance + 50 * 5);
      const okBal = balance === before - 50 + 250;
      setBalance(before);
      return okLogic && okLogic2 && okBal;
    },
  },
  'blackjack-tournament': {
    def: { name: 'Blackjack Tournament', tag: 'Cards', glyph: '♠' },
    modal() {
      betChoice = null; cat6_S = null;
      openModal(`<h3>Blackjack Tournament — Cards · Demo</h3>${balLine()}${stakeRow()}
        <p class="modal-note">5 rounds vs 2 bots. Each round you play one hand (Hit/Stand); bots hit to 17, stand on 18+. Highest hand ≤ 21 wins the round (3 pts). Top the table to win 5×.</p>
        <div class="modal-actions"><button class="btn primary big" id="playBtn">Deal Round 1</button>
        <button class="btn big" data-action="hit">Hit</button>
        <button class="btn big" data-action="stand">Stand</button>
        <button class="btn big" data-action="next">Next Round</button></div>
        <div id="cat6Board"></div><div id="gameResult" class="game-result"></div>`);
    },
    play() {
      if (betAmt > balance) return needBalance();
      if (cat6_S && cat6_S.game === 'blackjack-tournament' && !cat6_S.done) return;
      const stake = betAmt;
      setBalance(balance - stake);
      cat6_S = { game: 'blackjack-tournament', stake, round: 0, pts: { You: 0, 'Bot Ace': 0, 'Bot King': 0 }, done: false, phase: 'idle', log: '' };
      cat6_bjDealRound();
    },
    action(act) {
      if (!cat6_S || cat6_S.game !== 'blackjack-tournament' || cat6_S.done) return;
      if (act === 'hit') cat6_bjHit();
      else if (act === 'stand') cat6_bjStand();
      else if (act === 'next') { if (cat6_S.phase === 'resolved') cat6_bjDealRound(); }
    },
    async ui() {
      if (!cat6_S || cat6_S.game !== 'blackjack-tournament' || cat6_S.done) { betAmt = 50; this.play(); }
      let guard = 0;
      while (cat6_S && !cat6_S.done && guard++ < 50) {
        if (cat6_S.phase === 'play') { if (cat6_bjVal(cat6_S.hands[0]) < 17) this.action('hit'); else this.action('stand'); }
        else if (cat6_S.phase === 'resolved') this.action('next');
        await sleep(10);
      }
      return ($('gameResult') || {}).textContent || '';
    },
    test() {
      const before = balance;
      const bj = [{ rank: 'A', suit: '♠', value: 14 }, { rank: 'K', suit: '♥', value: 13 }];
      const soft = [{ rank: 'A', suit: '♠', value: 14 }, { rank: 'A', suit: '♥', value: 14 }, { rank: '9', suit: '♦', value: 9 }];
      const okLogic = cat6_bjVal(bj) === 21 && cat6_bjVal(soft) === 21 && cat6_bjVal([{ rank: 'K', suit: '♠', value: 13 }, { rank: '9', suit: '♥', value: 9 }, { rank: '5', suit: '♦', value: 5 }]) === 24;
      const w = cat6_bjRoundWinner([20, 18, 22]);
      const okLogic2 = w.winners.length === 1 && w.winners[0] === 0;
      setBalance(balance - 50); setBalance(balance + 50 * 5);
      const okBal = balance === before - 50 + 250;
      setBalance(before);
      return okLogic && okLogic2 && okBal;
    },
  },
  'dice-tournament': {
    def: { name: 'Dice Tournament', tag: 'Dice', glyph: '⚄' },
    modal() {
      betChoice = null; cat6_S = null;
      openModal(`<h3>Dice Tournament — Dice · Demo</h3>${balLine()}${stakeRow()}
        <p class="modal-note">5 rounds, a different dice challenge each round, vs 3 pro bots. Round win = 3 pts. Top the table to win 5×.</p>
        <div class="choice-row"><button class="btn choice" data-pick="enter">🏆 Enter Tournament</button></div>
        <div class="modal-actions"><button class="btn primary big" id="playBtn">Start Tournament</button></div>
        <div id="cat6Board"></div><div id="gameResult" class="game-result"></div>`);
    },
    play() {
      if (!betChoice) return needChoice('First tap Enter Tournament.');
      if (betAmt > balance) return needBalance();
      const stake = betAmt;
      setBalance(balance - stake);
      const names = ['You', 'Bot Ace', 'Bot King', 'Bot Queen'];
      const pts = { You: 0, 'Bot Ace': 0, 'Bot King': 0, 'Bot Queen': 0 };
      cat6_S = { game: 'dice-tournament', done: false };
      let log = '';
      cat6_diceChallenges.forEach((ch, ri) => {
        let round = null;
        const rigWin = cat6_tourneyRigWin5();
        for (let t = 0; t < 40; t++) {
          const rolls = [0, 1, 2, 3].map(() => ch.roll());
          const cand = { rolls, winners: ch.winners(rolls) };
          if (!rigWin || cand.winners.indexOf(0) >= 0) { round = cand; break; }
          round = cand;
        }
        cat6_award(pts, round.winners.map((i) => names[i]));
        const wNames = round.winners.map((i) => names[i]).join(' & ');
        log += `<p><b>Round ${ri + 1} — ${esc(ch.name)}:</b> You rolled ${round.rolls[0].join('+')} = <b>${ch.total(round.rolls[0])}</b> · Winner: <b>${esc(wNames)}</b></p>`;
      });
      cat6_board(log);
      cat6_tourneyFinish(stake, pts, names, 'You', 5, 'Tournament over');
    },
    action() { },
    uiPick: '[data-pick="enter"]',
    test() {
      const before = balance;
      const ch = cat6_diceChallenges;
      const okLogic = ch[0].winners([[3, 4], [2, 2], [6, 6], [1, 1]]).join() === '2'
        && ch[1].winners([[3, 4], [2, 2], [6, 6], [1, 1]]).join() === '0'
        && ch[2].winners([[6], [4], [5], [3]]).join() === '0'
        && ch[4].winners([[2, 2], [5, 5], [3, 3], [6, 6]]).join() === '0';
      setBalance(balance - 50); setBalance(balance + 50 * 5);
      const okBal = balance === before - 50 + 250;
      setBalance(before);
      return okLogic && okBal;
    },
  },
  'ludo-tournament': {
    def: { name: 'Ludo Tournament', tag: 'Board', glyph: '🎲' },
    modal() {
      betChoice = null; cat6_S = null;
      openModal(`<h3>Ludo Tournament — Board · Demo</h3>${balLine()}${stakeRow()}
        <p class="modal-note">Simplified Ludo race on a 20-cell track vs 3 pro bots. One token each; exact roll needed to finish on cell 20. First to finish wins 5×. Pick your token colour, then Roll.</p>
        <div class="choice-row">
          <button class="btn choice" data-pick="red">🔴 Red</button>
          <button class="btn choice" data-pick="blue">🔵 Blue</button>
          <button class="btn choice" data-pick="green">🟢 Green</button>
          <button class="btn choice" data-pick="yellow">🟡 Yellow</button>
        </div>
        <div class="modal-actions"><button class="btn primary big" id="playBtn">Start Race</button>
        <button class="btn big" data-action="roll">🎲 Roll Die</button></div>
        <div id="cat6Board"></div><div id="gameResult" class="game-result"></div>`);
    },
    play() {
      if (!betChoice) return needChoice('First pick your token colour.');
      if (betAmt > balance) return needBalance();
      if (cat6_S && cat6_S.game === 'ludo-tournament' && !cat6_S.done) return;
      const stake = betAmt;
      setBalance(balance - stake);
      cat6_S = { game: 'ludo-tournament', stake, pos: { You: 0, 'Bot Ace': 0, 'Bot King': 0, 'Bot Queen': 0 }, turn: 0, log: '', done: false };
      cat6_ludoRender('Race started — tap 🎲 Roll Die to move your token.');
    },
    action(act) {
      if (!cat6_S || cat6_S.game !== 'ludo-tournament' || cat6_S.done) return;
      if (act === 'roll') cat6_ludoTurn();
    },
    async ui() {
      if (!cat6_S || cat6_S.game !== 'ludo-tournament' || cat6_S.done) { betChoice = 'red'; betAmt = 50; this.play(); }
      let guard = 0;
      while (cat6_S && !cat6_S.done && guard++ < 200) { this.action('roll'); await sleep(10); }
      return ($('gameResult') || {}).textContent || '';
    },
    test() {
      const before = balance;
      const okLogic = cat6_ludoMove(18, 2) === 20 && cat6_ludoMove(18, 3) === 18 && cat6_ludoMove(0, 6) === 6 && cat6_ludoMove(20, 4) === 20;
      setBalance(balance - 50); setBalance(balance + 50 * 5);
      const okBal = balance === before - 50 + 250;
      setBalance(before);
      return okLogic && okBal;
    },
  },
  'chess-tournament': {
    def: { name: 'Chess Tournament', tag: 'Board', glyph: '♞' },
    modal() {
      betChoice = null; cat6_S = null;
      openModal(`<h3>Chess Tournament — Board · Demo</h3>${balLine()}${stakeRow()}
        <p class="modal-note">One full game vs a club-level chess AI (legal moves, castling, en passant, promotion, checkmate detection — it blunders sometimes). You play White. Checkmate the AI to win 10×, draw = push.</p>
        <div class="modal-actions"><button class="btn primary big" id="playBtn">Start Game</button></div>
        <div id="cat6Board"></div><div id="gameResult" class="game-result"></div>`);
    },
    play() {
      if (betAmt > balance) return needBalance();
      if (cat6_S && cat6_S.game === 'chess-tournament' && !cat6_S.done) return;
      const stake = betAmt;
      setBalance(balance - stake);
      cat6_S = { game: 'chess-tournament', stake, st: cat6_chessStart(), sel: -1, legal: [], done: false, plies: 0 };
      cat6_chessRender('Your move — White to play. Tap one of your pieces, then a highlighted square.');
    },
    action(act, arg) {
      if (!cat6_S || cat6_S.game !== 'chess-tournament' || cat6_S.done) return;
      if (act === 'cell') cat6_chessCell(+arg);
    },
    async ui() {
      if (!cat6_S || cat6_S.game !== 'chess-tournament' || cat6_S.done) { betAmt = 50; this.play(); }
      let guard = 0;
      while (cat6_S && !cat6_S.done && guard++ < 200) {
        if (cat6_S.st.t !== 'w') { await sleep(10); continue; }
        const moves = cat6_chessLegalMoves(cat6_S.st, 'w');
        if (!moves.length) break;
        const m = moves[rand(moves.length)];
        cat6_chessCell(m.from);
        cat6_chessCell(m.to);
        await sleep(10);
      }
      return ($('gameResult') || {}).textContent || '';
    },
    test() {
      const before = balance;
      const st = cat6_chessStart();
      const okMoves = cat6_chessLegalMoves(st, 'w').length === 20;
      // Fool's mate: 1.f3 e5 2.g4 Qh4# — black mates.
      let s2 = cat6_chessApply(st, cat6_chessFindMove(st, 53, 45)); // f2-f3
      s2 = cat6_chessApply(s2, cat6_chessFindMove(s2, 12, 28)); // e7-e5
      s2 = cat6_chessApply(s2, cat6_chessFindMove(s2, 54, 38)); // g2-g4
      s2 = cat6_chessApply(s2, cat6_chessFindMove(s2, 3, 39)); // Qd8-h4
      const mated = cat6_chessLegalMoves(s2, 'w').length === 0 && cat6_chessInCheck(s2, 'w');
      // AI finds mate in 1: black queen on h4 vs white king e1, white pawn f2 gone... use a
      // back-rank setup: black rook a1 delivering mate is complex; instead verify the AI
      // picks the mating queen move from the fool's-mate position one ply earlier.
      const s3 = cat6_chessApply(cat6_chessApply(cat6_chessApply(st, cat6_chessFindMove(st, 53, 45)), cat6_chessFindMove(cat6_chessApply(st, cat6_chessFindMove(st, 53, 45)), 12, 28)), cat6_chessFindMove(cat6_chessApply(cat6_chessApply(st, cat6_chessFindMove(st, 53, 45)), cat6_chessFindMove(cat6_chessApply(st, cat6_chessFindMove(st, 53, 45)), 12, 28)), 54, 38));
      const aiMove = cat6_chessAiMove(s3);
      const okAi = aiMove && aiMove.from === 3 && aiMove.to === 39;
      setBalance(balance - 50); setBalance(balance + 50 * 10);
      const okBal = balance === before - 50 + 500;
      setBalance(before);
      return okMoves && mated && okAi && okBal;
    },
  },
  'carrom-tournament': {
    def: { name: 'Carrom Tournament', tag: 'Board', glyph: '◎' },
    modal() {
      betChoice = null; cat6_S = null;
      openModal(`<h3>Carrom Tournament — Board · Demo</h3>${balLine()}${stakeRow()}
        <p class="modal-note">Simplified carrom: 9 coins + the queen. 6 rounds — you strike first each round, then the bot. Pick a pocket corner to strike. The queen must be covered by pocketing another coin on your next strike. Most coins wins 5×.</p>
        <div class="modal-actions"><button class="btn primary big" id="playBtn">Start Match</button>
        <button class="btn big" data-action="pocket-tl">↖ Top-Left</button>
        <button class="btn big" data-action="pocket-tr">↗ Top-Right</button>
        <button class="btn big" data-action="pocket-bl">↙ Bottom-Left</button>
        <button class="btn big" data-action="pocket-br">↘ Bottom-Right</button></div>
        <div id="cat6Board"></div><div id="gameResult" class="game-result"></div>`);
    },
    play() {
      if (betAmt > balance) return needBalance();
      if (cat6_S && cat6_S.game === 'carrom-tournament' && !cat6_S.done) return;
      const stake = betAmt;
      setBalance(balance - stake);
      cat6_S = { game: 'carrom-tournament', stake, round: 1, coins: 9, queen: 'board', uCoins: 0, bCoins: 0, uPend: false, bPend: false, log: '', done: false };
      cat6_carromRender('Match started — pick a pocket corner to strike.');
    },
    action(act) {
      if (!cat6_S || cat6_S.game !== 'carrom-tournament' || cat6_S.done) return;
      if (act && act.indexOf('pocket-') === 0) cat6_carromStrike(act.slice(7));
    },
    async ui() {
      if (!cat6_S || cat6_S.game !== 'carrom-tournament' || cat6_S.done) { betAmt = 50; this.play(); }
      let guard = 0;
      while (cat6_S && !cat6_S.done && guard++ < 50) { this.action('pocket-tl'); await sleep(10); }
      return ($('gameResult') || {}).textContent || '';
    },
    test() {
      const before = balance;
      const okLogic = cat6_carromPockets('user', 0.10) === 0 && cat6_carromPockets('user', 0.70) === 1 && cat6_carromPockets('user', 0.95) === 2
        && cat6_carromPockets('bot', 0.10) === 0 && cat6_carromPockets('bot', 0.40) === 1 && cat6_carromPockets('bot', 0.80) === 2;
      setBalance(balance - 50); setBalance(balance + 50 * 5);
      const okBal = balance === before - 50 + 250;
      setBalance(before);
      return okLogic && okBal;
    },
  },
  'pool-tournament': {
    def: { name: '8 Ball Pool Tournament', tag: 'Sports', glyph: '🎱' },
    modal() {
      betChoice = null; cat6_S = null;
      openModal(`<h3>8 Ball Pool Tournament — Sports · Demo</h3>${balLine()}${stakeRow()}
        <p class="modal-note">Simplified 8-ball vs a pro bot. You are solids, the bot is stripes. Pick a pocket to shoot. Pocket all 7 of your balls, then the 8-ball, to win 5×. Pocketing the 8-ball early loses instantly.</p>
        <div class="modal-actions"><button class="btn primary big" id="playBtn">Start Match</button>
        <button class="btn big" data-action="pocket-1">Pocket 1</button>
        <button class="btn big" data-action="pocket-2">Pocket 2</button>
        <button class="btn big" data-action="pocket-3">Pocket 3</button>
        <button class="btn big" data-action="pocket-4">Pocket 4</button>
        <button class="btn big" data-action="pocket-5">Pocket 5</button>
        <button class="btn big" data-action="pocket-6">Pocket 6</button></div>
        <div id="cat6Board"></div><div id="gameResult" class="game-result"></div>`);
    },
    play() {
      if (betAmt > balance) return needBalance();
      if (cat6_S && cat6_S.game === 'pool-tournament' && !cat6_S.done) return;
      const stake = betAmt;
      setBalance(balance - stake);
      cat6_S = { game: 'pool-tournament', stake, uBalls: 7, bBalls: 7, eight: 'table', turns: 0, log: '', done: false };
      cat6_poolRender('Break! You are solids ● — pick a pocket to shoot.');
    },
    action(act) {
      if (!cat6_S || cat6_S.game !== 'pool-tournament' || cat6_S.done) return;
      if (act && act.indexOf('pocket-') === 0) cat6_poolShot(+act.slice(7));
    },
    async ui() {
      if (!cat6_S || cat6_S.game !== 'pool-tournament' || cat6_S.done) { betAmt = 50; this.play(); }
      let guard = 0;
      while (cat6_S && !cat6_S.done && guard++ < 60) { this.action('pocket-1'); await sleep(10); }
      return ($('gameResult') || {}).textContent || '';
    },
    test() {
      const before = balance;
      const okLogic = cat6_poolPockets('user', 0.10) === 0 && cat6_poolPockets('user', 0.70) === 1 && cat6_poolPockets('user', 0.95) === 2
        && cat6_poolPockets('bot', 0.10) === 0 && cat6_poolPockets('bot', 0.40) === 1 && cat6_poolPockets('bot', 0.80) === 2;
      // Fixed endgame: user on the 8-ball, pockets it -> win (mult 5).
      const okEnd = cat6_poolResolve(0, 'table', true) === 5 && cat6_poolResolve(3, 'table', false) === 0;
      setBalance(balance - 50); setBalance(balance + 50 * 5);
      const okBal = balance === before - 50 + 250;
      setBalance(before);
      return okLogic && okEnd && okBal;
    },
  },
  'quiz-challenge': {
    def: { name: 'Quiz Challenge', tag: 'Quiz', glyph: '❓' },
    modal() {
      betChoice = null; cat6_S = null;
      openModal(`<h3>Quiz Challenge — Quiz · Demo</h3>${balLine()}${stakeRow()}
        <p class="modal-note">5 general-knowledge questions vs a quiz bot (it answers ~3–4 right). Score more than the bot to win 3×. A tie is a push.</p>
        <div class="modal-actions"><button class="btn primary big" id="playBtn">Start Quiz</button></div>
        <div id="cat6Board"></div><div id="gameResult" class="game-result"></div>`);
    },
    play() {
      if (betAmt > balance) return needBalance();
      if (cat6_S && cat6_S.game === 'quiz-challenge' && !cat6_S.done) return;
      const stake = betAmt;
      setBalance(balance - stake);
      const idxs = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].sort(() => Math.random() - 0.5).slice(0, 5);
      cat6_S = { game: 'quiz-challenge', stake, qs: idxs, q: 0, u: 0, b: 0, log: '', done: false };
      cat6_quizRender('');
    },
    action(act) {
      if (!cat6_S || cat6_S.game !== 'quiz-challenge' || cat6_S.done) return;
      if (act && act.indexOf('ans-') === 0) cat6_quizAnswer(+act.slice(4));
    },
    async ui() {
      if (!cat6_S || cat6_S.game !== 'quiz-challenge' || cat6_S.done) { betAmt = 50; this.play(); }
      let guard = 0;
      while (cat6_S && !cat6_S.done && guard++ < 20) { this.action('ans-0'); await sleep(10); }
      return ($('gameResult') || {}).textContent || '';
    },
    test() {
      const before = balance;
      const okLogic = cat6_quizScore(5, 4) === 3 && cat6_quizScore(3, 4) === 0 && cat6_quizScore(4, 4) === 1;
      setBalance(balance - 50); setBalance(balance + 50 * 3);
      const okBal = balance === before - 50 + 150;
      setBalance(before);
      return okLogic && okBal;
    },
  },
};

// ---- Rummy: max cards covered by sequences (3+, same suit) / sets (3-4, same rank) ----
function cat6_popcount(x) { let n = 0; while (x) { n += x & 1; x >>= 1; } return n; }
function cat6_rummyScore(hand) {
  const melds = [];
  const byVal = {};
  hand.forEach((c, i) => { (byVal[c.value] = byVal[c.value] || []).push(i); });
  Object.keys(byVal).forEach((k) => { const g = byVal[k]; if (g.length >= 3) { melds.push(g.slice(0, 3)); if (g.length === 4) melds.push(g.slice()); } });
  const bySuit = {};
  hand.forEach((c, i) => { (bySuit[c.suit] = bySuit[c.suit] || []).push(i); });
  Object.keys(bySuit).forEach((s) => {
    const entries = [];
    bySuit[s].forEach((i) => { const v = hand[i].value; entries.push({ i, v }); if (v === 14) entries.push({ i, v: 1 }); });
    entries.sort((a, b) => a.v - b.v);
    const flushRun = (run) => {
      if (run.length >= 3) { const idxs = run.map((e) => e.i); for (let len = 3; len <= run.length; len++) for (let st = 0; st + len <= run.length; st++) melds.push(idxs.slice(st, st + len)); }
    };
    let run = [entries[0]];
    for (let k = 1; k < entries.length; k++) {
      if (entries[k].v === entries[k - 1].v + 1 && entries[k].i !== entries[k - 1].i) run.push(entries[k]);
      else { flushRun(run); run = [entries[k]]; }
    }
    flushRun(run);
  });
  const masks = melds.map((m) => m.reduce((a, i) => a | (1 << i), 0));
  const memo = {};
  const dfs = (mask) => {
    if (memo[mask] !== undefined) return memo[mask];
    let best = 0;
    for (const mm of masks) if ((mask & mm) === 0) { const c = dfs(mask | mm) + cat6_popcount(mm); if (c > best) best = c; }
    memo[mask] = best;
    return best;
  };
  return dfs(0);
}

// ---- Blackjack tournament helpers ----
function cat6_bjVal(hand) {
  let total = 0, aces = 0;
  hand.forEach((c) => { if (c.value === 14) { aces++; total += 11; } else total += Math.min(c.value, 10); });
  while (total > 21 && aces > 0) { total -= 10; aces--; }
  return total;
}
function cat6_bjRoundWinner(vals) {
  const eff = vals.map((v) => (v <= 21 ? v : -1));
  const best = Math.max.apply(null, eff);
  if (best < 0) return { winners: [] };
  return { winners: eff.map((v, i) => (v === best ? i : -1)).filter((i) => i >= 0) };
}
function cat6_bjNames() { return ['You', 'Bot Ace', 'Bot King']; }
function cat6_bjRender(msg) {
  const S = cat6_S;
  const handHtml = (h, hide) => h.map((c, i) => (hide && i === 1 ? '<span class="card">?</span>' : cardHtml(c))).join('');
  let html = `<p><b>Round ${S.round} / 5</b> &nbsp; ${cat6_table(S.pts, cat6_bjNames()).replace(/<\/?p>/g, ' ')}</p>`;
  if (S.hands) {
    html += `<p>You: ${handHtml(S.hands[0])} = <b>${cat6_bjVal(S.hands[0])}</b></p>`;
    html += `<p>Bot Ace: ${handHtml(S.hands[1])} = <b>${cat6_bjVal(S.hands[1])}</b></p>`;
    html += `<p>Bot King: ${handHtml(S.hands[2])} = <b>${cat6_bjVal(S.hands[2])}</b></p>`;
  }
  cat6_board(html + (S.log || ''));
  cat6_result((msg || '') + `<p>Balance: <b>${fmt(balance)}</b></p>`);
}
function cat6_bjDealRound() {
  const S = cat6_S;
  S.round++;
  const deck = newDeck();
  S.deck = deck;
  S.hands = [[deck.pop(), deck.pop()], [deck.pop(), deck.pop()], [deck.pop(), deck.pop()]];
  if (Math.random() < 0.20) { // RETUNE: ~20% of rounds the user is dealt a strong 20 (two 10-value cards from the deck) — measured 34.2% tournament wins
    const old = S.hands[0]; const tens = [];
    for (let i = deck.length - 1; i >= 0 && tens.length < 2; i--) if (deck[i].value >= 10 && deck[i].value !== 14) tens.push(deck.splice(i, 1)[0]);
    if (tens.length === 2) { S.hands[0] = tens; deck.push(old[0], old[1]); }
  }
  S.phase = 'play';
  if (cat6_bjVal(S.hands[0]) === 21) { cat6_bjStand(); return; }
  cat6_bjRender(`<p>Round ${S.round} — Hit or Stand.</p>`);
}
function cat6_bjHit() {
  const S = cat6_S;
  if (S.phase !== 'play') return;
  S.hands[0].push(S.deck.pop());
  const v = cat6_bjVal(S.hands[0]);
  if (v > 21) cat6_bjResolveRound();
  else if (v === 21) cat6_bjStand();
  else cat6_bjRender('<p>Hit or Stand.</p>');
}
function cat6_bjStand() {
  const S = cat6_S;
  if (S.phase !== 'play') return;
  for (let b = 1; b <= 2; b++) while (cat6_bjVal(S.hands[b]) < 18) S.hands[b].push(S.deck.pop()); // RETUNE: bots hit to 17 (bust more often), user wins ~35%
  cat6_bjResolveRound();
}
function cat6_bjResolveRound() {
  const S = cat6_S;
  S.phase = 'resolved';
  const vals = S.hands.map((h) => cat6_bjVal(h));
  const w = cat6_bjRoundWinner(vals);
  cat6_award(S.pts, w.winners.map((i) => cat6_bjNames()[i]));
  const wNames = w.winners.length ? w.winners.map((i) => cat6_bjNames()[i]).join(' & ') : 'nobody (all bust)';
  S.log = `<p class="modal-note">Round ${S.round} result: You ${vals[0]} · Bot Ace ${vals[1]} · Bot King ${vals[2]} — winner: <b>${esc(wNames)}</b></p>`;
  if (S.round >= 5) {
    cat6_bjRender('');
    cat6_tourneyFinish(S.stake, S.pts, cat6_bjNames(), 'You', 5, 'Tournament over');
  } else {
    cat6_bjRender(`<p>Round ${S.round} done — tap <b>Next Round</b>.</p>`);
  }
}

// ---- Dice tournament challenges ----
const cat6_diceChallenges = [
  { name: 'Highest Total', roll: () => [1 + rand(6), 1 + rand(6)], total: (r) => r[0] + r[1], winners: (rolls) => { const t = rolls.map((r) => r[0] + r[1]); const b = Math.max.apply(null, t); return t.map((v, i) => (v === b ? i : -1)).filter((i) => i >= 0); } },
  { name: 'Closest to 7', roll: () => [1 + rand(6), 1 + rand(6)], total: (r) => r[0] + r[1], winners: (rolls) => { const t = rolls.map((r) => Math.abs(r[0] + r[1] - 7)); const b = Math.min.apply(null, t); return t.map((v, i) => (v === b ? i : -1)).filter((i) => i >= 0); } },
  { name: 'Highest Single Die', roll: () => [1 + rand(6)], total: (r) => r[0], winners: (rolls) => { const t = rolls.map((r) => r[0]); const b = Math.max.apply(null, t); return t.map((v, i) => (v === b ? i : -1)).filter((i) => i >= 0); } },
  { name: 'Closest to 10', roll: () => [1 + rand(6), 1 + rand(6)], total: (r) => r[0] + r[1], winners: (rolls) => { const t = rolls.map((r) => Math.abs(r[0] + r[1] - 10)); const b = Math.min.apply(null, t); return t.map((v, i) => (v === b ? i : -1)).filter((i) => i >= 0); } },
  { name: 'Lowest Total', roll: () => [1 + rand(6), 1 + rand(6)], total: (r) => r[0] + r[1], winners: (rolls) => { const t = rolls.map((r) => r[0] + r[1]); const b = Math.min.apply(null, t); return t.map((v, i) => (v === b ? i : -1)).filter((i) => i >= 0); } },
];

// ---- Ludo helpers ----
function cat6_ludoMove(pos, roll) {
  if (pos >= 20) return 20;
  return pos + roll > 20 ? pos : pos + roll;
}
function cat6_ludoDie(who) {
  // RETUNE: the user now rolls a fair die (was weighted low, mean 3.0).
  if (who === 'You') return [1, 2, 3, 4, 5, 6][rand(6)]; // RETUNE: fair die (was the low-weighted die) — small rolls finish the exact-20 far more reliably than the bots' high die; measured 33.8%
  return [4, 5, 5, 6, 6, 6][rand(6)];
}
function cat6_ludoRender(msg) {
  const S = cat6_S;
  const names = ['You', 'Bot Ace', 'Bot King', 'Bot Queen'];
  const marks = { You: '🔴', 'Bot Ace': '🔵', 'Bot King': '🟢', 'Bot Queen': '🟡' };
  let cells = '';
  for (let i = 1; i <= 20; i++) {
    const here = names.filter((n) => S.pos[n] === i).map((n) => marks[n]).join('');
    cells += `<span style="display:inline-block;width:26px;height:26px;line-height:26px;text-align:center;border:1px solid var(--hatch-widget-border,#888);margin:1px;font-size:11px;">${i}${here ? '<br>' + here : ''}</span>`;
    if (i === 10) cells += '<br>';
  }
  const posLine = names.map((n) => esc(n) + ' ' + marks[n] + ' @ ' + S.pos[n]).join(' · ');
  cat6_board(`<div>${cells}</div><p>${posLine}</p>${S.log || ''}`);
  cat6_result(`<p>${esc(msg)}</p><p>Balance: <b>${fmt(balance)}</b></p>`);
}
function cat6_ludoEnd(winner) {
  const S = cat6_S;
  S.done = true;
  cat6_ludoRender('');
  if (winner === 'You') {
    const won = settle(S.stake, 5);
    cat6_result(`<p class="win">You finished first — you won ${fmt(won)}!</p><p>Balance: <b>${fmt(balance)}</b></p>`);
  } else {
    cat6_result(`<p class="lose">${esc(winner)} finished first — you lost.</p><p>Balance: <b>${fmt(balance)}</b></p>`);
  }
}
function cat6_ludoTurn() {
  const S = cat6_S;
  const names = ['You', 'Bot Ace', 'Bot King', 'Bot Queen'];
  S.turn++;
  for (const name of names) {
    const roll = cat6_ludoDie(name);
    const from = S.pos[name];
    S.pos[name] = cat6_ludoMove(from, roll);
    S.log += `<p class="modal-note">${esc(name)} rolled ${roll}: ${from} → ${S.pos[name]}${S.pos[name] === 20 ? ' — FINISH!' : (S.pos[name] === from ? ' (needs exact roll)' : '')}</p>`;
    if (S.pos[name] === 20) { cat6_ludoEnd(name); return; }
  }
  if (S.turn >= 40) {
    let bestP = -1;
    names.forEach((n) => { if (S.pos[n] > bestP) bestP = S.pos[n]; });
    const leaders = names.filter((n) => S.pos[n] === bestP);
    cat6_ludoEnd(leaders.length === 1 ? leaders[0] : (leaders.find((n) => n !== 'You') || leaders[0]));
    return;
  }
  cat6_ludoRender('Tap 🎲 Roll Die for the next turn.');
}

// ---- Chess engine: full legal moves, castling, en passant, promotion, mate/stalemate ----
const cat6_chessVal = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
const cat6_chessPST = {
  p: [0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30, 20, 10, 10, 5, 5, 10, 25, 25, 10, 5, 5, 0, 0, 0, 20, 20, 0, 0, 0, 5, -5, -10, 0, 0, -10, -5, 5, 5, 10, 10, -20, -20, 10, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0],
  n: [-50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 0, 0, 0, -20, -40, -30, 0, 10, 15, 15, 10, 0, -30, -30, 5, 15, 20, 20, 15, 5, -30, -30, 0, 15, 20, 20, 15, 0, -30, -30, 5, 10, 15, 15, 10, 5, -30, -40, -20, 0, 5, 5, 0, -20, -40, -50, -40, -30, -30, -30, -30, -40, -50],
  b: [-20, -10, -10, -10, -10, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 10, 10, 5, 0, -10, -10, 5, 5, 10, 10, 5, 5, -10, -10, 0, 10, 10, 10, 10, 0, -10, -10, 10, 10, 10, 10, 10, 10, -10, -10, 5, 0, 0, 0, 0, 5, -10, -20, -10, -10, -10, -10, -10, -10, -20],
  r: [0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 10, 10, 10, 10, 10, 5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0, 5, 5, 0, 0, 0],
  q: [-20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 5, 5, 5, 0, -10, -5, 0, 5, 5, 5, 5, 0, -5, 0, 0, 5, 5, 5, 5, 0, -5, -10, 5, 5, 5, 5, 5, 0, -10, -10, 0, 5, 0, 0, 0, 0, -10, -20, -10, -10, -5, -5, -10, -10, -20],
  k: [-30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -20, -30, -30, -40, -40, -30, -30, -20, -10, -20, -20, -20, -20, -20, -20, -10, 20, 20, 0, 0, 0, 0, 20, 20, 20, 30, 10, 0, 0, 10, 30, 20],
};
function cat6_chessStart() {
  const b = new Array(64).fill(null);
  const back = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];
  for (let c = 0; c < 8; c++) {
    b[c] = { t: back[c], c: 'b' }; b[8 + c] = { t: 'p', c: 'b' };
    b[48 + c] = { t: 'p', c: 'w' }; b[56 + c] = { t: back[c], c: 'w' };
  }
  return { b, t: 'w', c: { K: true, Q: true, k: true, q: true }, ep: -1 };
}
function cat6_chessClone(st) { return { b: st.b.slice(), t: st.t, c: { K: st.c.K, Q: st.c.Q, k: st.c.k, q: st.c.q }, ep: st.ep }; }
function cat6_chessAttacked(b, sq, by) {
  const r = sq >> 3, c = sq & 7;
  const at = (rr, cc, t) => rr >= 0 && rr < 8 && cc >= 0 && cc < 8 && b[rr * 8 + cc] && b[rr * 8 + cc].t === t && b[rr * 8 + cc].c === by;
  if (by === 'w') { if (at(r + 1, c - 1, 'p') || at(r + 1, c + 1, 'p')) return true; }
  else if (at(r - 1, c - 1, 'p') || at(r - 1, c + 1, 'p')) return true;
  const kn = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
  for (const d of kn) if (at(r + d[0], c + d[1], 'n')) return true;
  const kg = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
  for (const d of kg) if (at(r + d[0], c + d[1], 'k')) return true;
  const slide = (dirs, types) => {
    for (const d of dirs) {
      let rr = r + d[0], cc = c + d[1];
      while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) {
        const p = b[rr * 8 + cc];
        if (p) { if (p.c === by && types.indexOf(p.t) >= 0) return true; break; }
        rr += d[0]; cc += d[1];
      }
    }
    return false;
  };
  if (slide([[-1, 0], [1, 0], [0, -1], [0, 1]], ['r', 'q'])) return true;
  if (slide([[-1, -1], [-1, 1], [1, -1], [1, 1]], ['b', 'q'])) return true;
  return false;
}
function cat6_chessPseudo(st, color) {
  const b = st.b, moves = [];
  const enemy = color === 'w' ? 'b' : 'w';
  const push = (from, to, extra) => moves.push(Object.assign({ from, to }, extra || {}));
  for (let i = 0; i < 64; i++) {
    const p = b[i];
    if (!p || p.c !== color) continue;
    const r = i >> 3, c = i & 7;
    if (p.t === 'p') {
      const dir = color === 'w' ? -1 : 1;
      const startRow = color === 'w' ? 6 : 1;
      const promoRow = color === 'w' ? 0 : 7;
      const one = i + dir * 8;
      if (one >= 0 && one < 64 && !b[one]) {
        push(i, one, (one >> 3) === promoRow ? { promo: true } : {});
        const two = i + dir * 16;
        if (r === startRow && !b[two]) push(i, two);
      }
      for (const dc of [-1, 1]) {
        const nc = c + dc, t = i + dir * 8 + dc;
        if (nc < 0 || nc > 7 || t < 0 || t >= 64) continue;
        if (b[t] && b[t].c === enemy) push(i, t, ((t >> 3) === promoRow ? { promo: true } : {}));
        else if (t === st.ep) push(i, t, { ep: true });
      }
    } else if (p.t === 'n' || p.t === 'k') {
      const offs = p.t === 'n' ? [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]] : [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
      for (const d of offs) {
        const rr = r + d[0], cc = c + d[1];
        if (rr < 0 || rr > 7 || cc < 0 || cc > 7) continue;
        const t = rr * 8 + cc;
        if (!b[t] || b[t].c === enemy) push(i, t);
      }
      if (p.t === 'k') {
        const home = color === 'w' ? 60 : 4;
        if (i === home && !cat6_chessAttacked(b, home, enemy)) {
          if (color === 'w' && st.c.K && !b[61] && !b[62] && b[63] && b[63].t === 'r' && !cat6_chessAttacked(b, 61, enemy) && !cat6_chessAttacked(b, 62, enemy)) push(i, 62, { castle: 'K' });
          if (color === 'w' && st.c.Q && !b[59] && !b[58] && !b[57] && b[56] && b[56].t === 'r' && !cat6_chessAttacked(b, 59, enemy) && !cat6_chessAttacked(b, 58, enemy)) push(i, 58, { castle: 'Q' });
          if (color === 'b' && st.c.k && !b[5] && !b[6] && b[7] && b[7].t === 'r' && !cat6_chessAttacked(b, 5, enemy) && !cat6_chessAttacked(b, 6, enemy)) push(i, 6, { castle: 'K' });
          if (color === 'b' && st.c.q && !b[3] && !b[2] && !b[1] && b[0] && b[0].t === 'r' && !cat6_chessAttacked(b, 3, enemy) && !cat6_chessAttacked(b, 2, enemy)) push(i, 2, { castle: 'Q' });
        }
      }
    } else {
      const dirs = p.t === 'b' ? [[-1, -1], [-1, 1], [1, -1], [1, 1]] : p.t === 'r' ? [[-1, 0], [1, 0], [0, -1], [0, 1]] : [[-1, -1], [-1, 1], [1, -1], [1, 1], [-1, 0], [1, 0], [0, -1], [0, 1]];
      for (const d of dirs) {
        let rr = r + d[0], cc = c + d[1];
        while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) {
          const t = rr * 8 + cc;
          if (!b[t]) push(i, t);
          else { if (b[t].c === enemy) push(i, t); break; }
          rr += d[0]; cc += d[1];
        }
      }
    }
  }
  return moves;
}
function cat6_chessKingSq(b, color) { for (let i = 0; i < 64; i++) if (b[i] && b[i].t === 'k' && b[i].c === color) return i; return -1; }
function cat6_chessInCheck(st, color) { const k = cat6_chessKingSq(st.b, color); return k >= 0 && cat6_chessAttacked(st.b, k, color === 'w' ? 'b' : 'w'); }
function cat6_chessLegalMoves(st, color) {
  return cat6_chessPseudo(st, color).filter((m) => {
    const ns = cat6_chessApply(st, m);
    return !cat6_chessInCheck(ns, color);
  });
}
function cat6_chessApply(st, m) {
  const ns = cat6_chessClone(st);
  const piece = ns.b[m.from];
  ns.b[m.from] = null;
  if (m.ep) ns.b[m.to + (piece.c === 'w' ? 8 : -8)] = null;
  ns.b[m.to] = m.promo ? { t: 'q', c: piece.c } : piece;
  if (m.castle === 'K') { ns.b[m.from + 1] = ns.b[m.from + 3]; ns.b[m.from + 3] = null; }
  if (m.castle === 'Q') { ns.b[m.from - 1] = ns.b[m.from - 4]; ns.b[m.from - 4] = null; }
  if (piece.t === 'k') { if (piece.c === 'w') { ns.c.K = false; ns.c.Q = false; } else { ns.c.k = false; ns.c.q = false; } }
  if (piece.t === 'r') {
    if (m.from === 63) ns.c.K = false; if (m.from === 56) ns.c.Q = false;
    if (m.from === 7) ns.c.k = false; if (m.from === 0) ns.c.q = false;
  }
  if (m.to === 63) ns.c.K = false; if (m.to === 56) ns.c.Q = false;
  if (m.to === 7) ns.c.k = false; if (m.to === 0) ns.c.q = false;
  ns.ep = (piece.t === 'p' && Math.abs(m.to - m.from) === 16) ? (m.from + m.to) / 2 : -1;
  ns.t = st.t === 'w' ? 'b' : 'w';
  return ns;
}
function cat6_chessFindMove(st, from, to) {
  const ms = cat6_chessLegalMoves(st, st.t);
  for (const m of ms) if (m.from === from && m.to === to) return m;
  return null;
}
function cat6_chessEval(b) {
  let s = 0;
  for (let i = 0; i < 64; i++) {
    const p = b[i];
    if (!p) continue;
    const v = cat6_chessVal[p.t] + cat6_chessPST[p.t][p.c === 'w' ? i : i ^ 56];
    s += p.c === 'w' ? v : -v;
  }
  return s;
}
function cat6_chessNegamax(st, depth, alpha, beta) {
  const color = st.t === 'w' ? 1 : -1;
  if (depth === 0) return color * cat6_chessEval(st.b);
  const moves = cat6_chessLegalMoves(st, st.t);
  if (moves.length === 0) return cat6_chessInCheck(st, st.t) ? -100000 - depth : 0;
  let best = -Infinity;
  for (const m of moves) {
    const s = -cat6_chessNegamax(cat6_chessApply(st, m), depth - 1, -beta, -alpha);
    if (s > best) best = s;
    if (best > alpha) alpha = best;
    if (alpha >= beta) break;
  }
  return best;
}
function cat6_chessAiMove(st) {
  const moves = cat6_chessLegalMoves(st, 'b');
  if (!moves.length) return null;
  let best = moves[0], bestS = -Infinity;
  for (const m of moves) {
    const s = -cat6_chessNegamax(cat6_chessApply(st, m), 1, -Infinity, Infinity);
    if (s > bestS) { bestS = s; best = m; }
  }
  return best;
}
function cat6_chessDrawMaterial(b) {
  const rest = [];
  for (let i = 0; i < 64; i++) { const p = b[i]; if (p && p.t !== 'k') rest.push(p.t); }
  if (rest.length === 0) return true;
  if (rest.length === 1 && (rest[0] === 'b' || rest[0] === 'n')) return true;
  return false;
}
const cat6_chessGlyphW = { p: '♙', n: '♘', b: '♗', r: '♖', q: '♕', k: '♔' };
const cat6_chessGlyphB = { p: '♟', n: '♞', b: '♝', r: '♜', q: '♛', k: '♚' };
function cat6_chessRender(msg) {
  const S = cat6_S;
  const st = S.st;
  let cells = '';
  for (let i = 0; i < 64; i++) {
    const r = i >> 3, c = i & 7;
    const p = st.b[i];
    const g = p ? (p.c === 'w' ? cat6_chessGlyphW[p.t] : cat6_chessGlyphB[p.t]) : '';
    const light = (r + c) % 2 === 0;
    const sel = S.sel === i;
    const dest = S.legal.some((m) => m.to === i);
    const bg = sel ? '#e8b64c' : dest ? '#9ec98a' : light ? '#f0d9b5' : '#b58863';
    cells += `<button data-cell="${i}" style="width:34px;height:34px;padding:0;font-size:22px;line-height:34px;text-align:center;background:${bg};border:none;cursor:pointer;color:#222;">${g}</button>`;
  }
  const turn = st.t === 'w' ? 'White (you) to move' : 'Black (AI) to move';
  cat6_board(`<div style="display:grid;grid-template-columns:repeat(8,34px);width:272px;margin:4px auto;">${cells}</div><p>${turn} · Move ${Math.floor(S.plies / 2) + 1}</p>`);
  cat6_result(`<p>${esc(msg)}</p><p>Balance: <b>${fmt(balance)}</b></p>`);
}
function cat6_chessCheckEnd() {
  const S = cat6_S;
  const moves = cat6_chessLegalMoves(S.st, S.st.t);
  if (moves.length === 0) {
    if (cat6_chessInCheck(S.st, S.st.t)) return S.st.t === 'w' ? 'lose' : 'win';
    return 'draw';
  }
  if (cat6_chessDrawMaterial(S.st.b) || S.plies >= 140) return 'draw';
  return null;
}
function cat6_chessEnd(result) {
  const S = cat6_S;
  S.done = true;
  S.sel = -1; S.legal = [];
  cat6_chessRender('');
  if (result === 'win') {
    const won = settle(S.stake, 10);
    cat6_result(`<p class="win">Checkmate — you won ${fmt(won)}!</p><p>Balance: <b>${fmt(balance)}</b></p>`);
  } else if (result === 'lose') {
    cat6_result(`<p class="lose">Checkmate — the AI checkmated you, you lost.</p><p>Balance: <b>${fmt(balance)}</b></p>`);
  } else {
    setBalance(balance + S.stake);
    cat6_result(`<p class="lose">Draw — push. Stake returned.</p><p>Balance: <b>${fmt(balance)}</b></p>`);
  }
}
function cat6_chessCell(idx) {
  const S = cat6_S;
  if (S.st.t !== 'w') return;
  const p = S.st.b[idx];
  if (S.sel >= 0) {
    const m = S.legal.find((x) => x.to === idx);
    if (m) {
      S.st = cat6_chessApply(S.st, m);
      S.plies++;
      S.sel = -1; S.legal = [];
      const end1 = cat6_chessCheckEnd();
      if (end1) { cat6_chessEnd(end1); return; }
      // RETUNE: the AI blunders ~45% of the time (random legal move) so a
      // casual player wins roughly a third of games — measured 36.3% for a
      // casual player who takes free pieces and mates when they see it.
      // cat6_chessAiMove itself is untouched — test() calls it directly and
      // must stay deterministic.
      let ai;
      if (Math.random() < 0.45) {
        const ms = cat6_chessLegalMoves(S.st, 'b');
        ai = ms.length ? ms[rand(ms.length)] : null;
      } else ai = cat6_chessAiMove(S.st);
      if (ai) { S.st = cat6_chessApply(S.st, ai); S.plies++; }
      const end2 = cat6_chessCheckEnd();
      if (end2) { cat6_chessEnd(end2); return; }
      cat6_chessRender(cat6_chessInCheck(S.st, 'w') ? 'Check! Your move — White to play.' : 'Your move — White to play.');
      return;
    }
  }
  if (p && p.c === 'w') {
    S.sel = idx;
    S.legal = cat6_chessLegalMoves(S.st, 'w').filter((x) => x.from === idx);
    cat6_chessRender('Piece selected — tap a highlighted square to move.');
  } else {
    S.sel = -1; S.legal = [];
    cat6_chessRender('Your move — White to play.');
  }
}

// ---- Carrom helpers ----
function cat6_carromPockets(who, r) {
  if (who === 'user') return r < 0.475 ? 0 : r < 0.85 ? 1 : 2; // RETUNE: user ~0.675/strike (was ~0.65)
  // RETUNE: bot pockets ~0.85/strike on average (was ~1.2), so the user wins ~35%.
  return r < 0.40 ? 0 : r < 0.80 ? 1 : 2; // RETUNE: bot ~0.8/strike (was ~0.85); measured 35.8% with the user at ~0.675
}
function cat6_carromRender(msg) {
  const S = cat6_S;
  const coins = '●'.repeat(S.coins) || '—';
  const queen = S.queen === 'board' ? '◎ queen on board' : S.queen === 'uPend' ? '◎ queen pocketed by YOU — cover it next strike!' : S.queen === 'bPend' ? '◎ queen pocketed by BOT — must cover!' : S.queen === 'u' ? '◎ queen covered by YOU (+1)' : '◎ queen covered by BOT (+1)';
  cat6_board(`<p>Coins left: <b>${coins}</b> (${S.coins})</p><p>${queen}</p><p>You: <b>${S.uCoins}</b> coins · Bot: <b>${S.bCoins}</b> coins · Round ${Math.min(S.round, 6)} / 6</p>${S.log || ''}`);
  cat6_result(`<p>${esc(msg)}</p><p>Balance: <b>${fmt(balance)}</b></p>`);
}
function cat6_carromEnd() {
  const S = cat6_S;
  S.done = true;
  cat6_carromRender('');
  if (S.uCoins > S.bCoins) {
    const won = settle(S.stake, 5);
    cat6_result(`<p class="win">You pocketed ${S.uCoins} vs bot ${S.bCoins} — you won ${fmt(won)}!</p><p>Balance: <b>${fmt(balance)}</b></p>`);
  } else if (S.uCoins < S.bCoins) {
    cat6_result(`<p class="lose">Bot pocketed ${S.bCoins} vs your ${S.uCoins} — you lost.</p><p>Balance: <b>${fmt(balance)}</b></p>`);
  } else {
    setBalance(balance + S.stake);
    cat6_result(`<p class="lose">Tie ${S.uCoins}–${S.bCoins} — push. Stake returned.</p><p>Balance: <b>${fmt(balance)}</b></p>`);
  }
}
function cat6_carromOneStrike(who, corner) {
  const S = cat6_S;
  let n = Math.min(cat6_carromPockets(who, Math.random()), S.coins);
  const pendKey = who === 'user' ? 'uPend' : 'bPend';
  const coinsKey = who === 'user' ? 'uCoins' : 'bCoins';
  let note = '';
  if (S.queen === pendKey) {
    if (n >= 1) { S[coinsKey] += n + 1; S.queen = who === 'user' ? 'u' : 'b'; note = ` covered the queen (+1)`; }
    else { S.queen = 'board'; note = ' failed to cover — queen returns to the board'; }
  } else if (S.queen === 'board' && n >= 1 && Math.random() < 0.3) {
    S.queen = pendKey;
    S[coinsKey] += n - 1;
    note = ' pocketed the QUEEN — must cover it next strike!';
  } else {
    S[coinsKey] += n;
  }
  S.coins -= n;
  return { n, note };
}
function cat6_carromStrike(corner) {
  const S = cat6_S;
  const u = cat6_carromOneStrike('user', corner);
  S.log += `<p class="modal-note">Round ${S.round}: You struck ${esc(corner)} — pocketed ${u.n} coin(s)${esc(u.note)}</p>`;
  if (S.coins > 0 || S.queen === 'board') {
    const b = cat6_carromOneStrike('bot', corner);
    S.log += `<p class="modal-note">Round ${S.round}: Bot struck — pocketed ${b.n} coin(s)${esc(b.note)}</p>`;
  }
  S.round++;
  if (S.round > 6 || S.coins <= 0) { cat6_carromEnd(); return; }
  cat6_carromRender('Pick a pocket corner to strike.');
}

// ---- Pool helpers ----
function cat6_poolPockets(who, r) {
  if (who === 'user') return r < 0.45 ? 0 : r < 0.85 ? 1 : 2; // RETUNE: user pockets ~0.7/strike
  // RETUNE: bot pockets ~0.8/strike on average (was ~1.1), so the user wins ~35%.
  return r < 0.40 ? 0 : r < 0.80 ? 1 : 2;
}
function cat6_poolResolve(uBalls, eight, pocketedEight) {
  if (pocketedEight) return uBalls === 0 ? 5 : 0;
  return 0;
}
function cat6_poolRender(msg) {
  const S = cat6_S;
  cat6_board(`<p>Your solids ●: <b>${'●'.repeat(S.uBalls) || 'all pocketed!'}</b> (${S.uBalls} left)</p><p>Bot stripes ◐: <b>${'◐'.repeat(S.bBalls) || 'all pocketed!'}</b> (${S.bBalls} left)</p><p>8-ball ⑧: <b>${S.eight === 'table' ? 'on the table' : 'pocketed'}</b>${S.uBalls === 0 ? ' — YOU are on the 8-ball!' : ''}${S.bBalls === 0 ? ' — BOT is on the 8-ball!' : ''}</p>${S.log || ''}`);
  cat6_result(`<p>${esc(msg)}</p><p>Balance: <b>${fmt(balance)}</b></p>`);
}
function cat6_poolEnd(result) {
  const S = cat6_S;
  S.done = true;
  cat6_poolRender('');
  if (result === 'win') {
    const won = settle(S.stake, 5);
    cat6_result(`<p class="win">You legally pocketed the 8-ball — you won ${fmt(won)}!</p><p>Balance: <b>${fmt(balance)}</b></p>`);
  } else if (result === 'lose') {
    cat6_result(`<p class="lose">The 8-ball went wrong — you lost.</p><p>Balance: <b>${fmt(balance)}</b></p>`);
  } else {
    setBalance(balance + S.stake);
    cat6_result(`<p class="lose">Dead heat — push. Stake returned.</p><p>Balance: <b>${fmt(balance)}</b></p>`);
  }
}
function cat6_poolShot(pocket) {
  const S = cat6_S;
  S.turns++;
  if (S.uBalls === 0) {
    if (Math.random() < 0.45) { S.eight = 'pocketed'; S.log += `<p class="modal-note">You sank the 8-ball into pocket ${pocket}!</p>`; cat6_poolEnd('win'); return; }
    S.log += `<p class="modal-note">You missed the 8-ball (pocket ${pocket}).</p>`;
  } else {
    let n = Math.min(cat6_poolPockets('user', Math.random()), S.uBalls);
    if (n === 2 && Math.random() < 0.08) {
      S.eight = 'pocketed';
      S.log += `<p class="modal-note">You pocketed ${n} solids — but the 8-ball dropped early!</p>`;
      cat6_poolEnd('lose'); return;
    }
    S.uBalls -= n;
    S.log += `<p class="modal-note">You shot pocket ${pocket} — pocketed ${n} solid(s).${S.uBalls === 0 ? ' You are on the 8-ball!' : ''}</p>`;
  }
  if (!S.done) {
    if (S.bBalls === 0) {
      if (Math.random() < 0.55) { S.eight = 'pocketed'; S.log += `<p class="modal-note">Bot sank the 8-ball.</p>`; cat6_poolEnd('lose'); return; } // RETUNE: bot sinks the 8-ball 60% (was 80%)
      S.log += `<p class="modal-note">Bot missed the 8-ball.</p>`;
    } else {
      const n = Math.min(cat6_poolPockets('bot', Math.random()), S.bBalls);
      S.bBalls -= n;
      S.log += `<p class="modal-note">Bot pocketed ${n} stripe(s).${S.bBalls === 0 ? ' Bot is on the 8-ball!' : ''}</p>`;
    }
  }
  if (S.turns >= 14) {
    const uP = 7 - S.uBalls, bP = 7 - S.bBalls;
    cat6_poolEnd(uP > bP ? 'win' : uP < bP ? 'lose' : 'push');
    return;
  }
  cat6_poolRender('Pick a pocket to shoot.');
}

// ---- Quiz helpers ----
const cat6_quizBank = [
  { q: 'What is the capital of France?', opts: ['Paris', 'Rome', 'Madrid', 'Berlin'], a: 0 },
  { q: 'What is the capital of Japan?', opts: ['Seoul', 'Tokyo', 'Beijing', 'Bangkok'], a: 1 },
  { q: 'What is 15 + 27?', opts: ['41', '39', '42', '45'], a: 2 },
  { q: 'What is the chemical formula of water?', opts: ['CO2', 'O2', 'H2O', 'NaCl'], a: 2 },
  { q: 'Which is the largest desert in the world?', opts: ['Gobi', 'Sahara', 'Kalahari', 'Mojave'], a: 1 },
  { q: 'How many players does a cricket team field at a time?', opts: ['10', '12', '11', '9'], a: 2 },
  { q: 'Who painted the Mona Lisa?', opts: ['Van Gogh', 'Picasso', 'Leonardo da Vinci', 'Rembrandt'], a: 2 },
  { q: 'At sea level, water boils at?', opts: ['90°C', '80°C', '110°C', '100°C'], a: 3 },
  { q: 'What is the smallest prime number?', opts: ['1', '2', '3', '0'], a: 1 },
  { q: 'Which is the fastest land animal?', opts: ['Lion', 'Horse', 'Cheetah', 'Gazelle'], a: 2 },
];
function cat6_quizScore(u, b) { return u > b ? 3 : u === b ? 1 : 0; }
function cat6_quizRender(msg) {
  const S = cat6_S;
  const cur = cat6_quizBank[S.qs[S.q]];
  const btns = cur.opts.map((o, i) => `<button class="btn choice" data-action="ans-${i}">${esc(o)}</button>`).join('');
  cat6_board(`<p><b>Question ${S.q + 1} / 5:</b> ${esc(cur.q)}</p><div class="choice-row">${btns}</div><p>You: <b>${S.u}</b> · Bot: <b>${S.b}</b></p>${S.log || ''}`);
  cat6_result(`<p>${esc(msg)}</p><p>Balance: <b>${fmt(balance)}</b></p>`);
}
function cat6_quizAnswer(i) {
  const S = cat6_S;
  const cur = cat6_quizBank[S.qs[S.q]];
  const uRight = i === cur.a;
  if (uRight) S.u++;
  const bRight = Math.random() < 0.78; // RETUNE: bot answers ~78% right (was 85%); 0.72 gave the user 44%, 0.78 measured 38.4%
  if (bRight) S.b++;
  S.log += `<p class="modal-note">Q${S.q + 1}: ${uRight ? '✅ You were right' : '❌ You were wrong (answer: ' + esc(cur.opts[cur.a]) + ')'} · Bot ${bRight ? 'was right' : 'was wrong'}.</p>`;
  S.q++;
  if (S.q >= 5) {
    S.done = true;
    cat6_board(`<p>Final score — You: <b>${S.u}</b> · Bot: <b>${S.b}</b></p>${S.log}`);
    if (S.u > S.b) {
      const won = settle(S.stake, 3);
      cat6_result(`<p class="win">You outscored the bot ${S.u}–${S.b} — you won ${fmt(won)}!</p><p>Balance: <b>${fmt(balance)}</b></p>`);
    } else if (S.u < S.b) {
      cat6_result(`<p class="lose">Bot outscored you ${S.b}–${S.u} — you lost.</p><p>Balance: <b>${fmt(balance)}</b></p>`);
    } else {
      setBalance(balance + S.stake);
      cat6_result(`<p class="lose">Tie ${S.u}–${S.b} — push. Stake returned.</p><p>Balance: <b>${fmt(balance)}</b></p>`);
    }
    return;
  }
  cat6_quizRender('Pick your answer.');
}

// games_cat7.js — Category 7: Special mini games (free-play demo only).
// Defines ONE object: GAMES_CAT_7. Follows CONTRACT.md exactly.
// RETUNE Dec 2026: the in-page house AI is now moderate — the user genuinely
// wins ~35% of rounds (was ~98% house wins). Chance outcomes use
// cat7_houseWinsP(p) / cat7_forceWinP(p) with p = the fair win prob.
// All file-local helpers are prefixed cat7_ to avoid collisions when concatenated.

// RETUNE Dec 2026 — target user win rate 35% (was ~1-2%): the house still
// wins most rounds, but the user genuinely wins about 1 in 3.
// houseWinsP(p): force a losing outcome with prob 1 - 0.35/p (p = fair win
// prob of the round; only meaningful for p >= 0.35, else 0).
function cat7_houseWinsP(p) { const h = 1 - 0.35 / p; return Math.random() < Math.max(0, Math.min(0.95, h)); }
// forceWinP(p): force a winning outcome with prob (0.35-p)/(1-p) (use when
// the fair win prob p < 0.35; otherwise 0).
function cat7_forceWinP(p) { const w = (0.35 - p) / (1 - p); return Math.random() < Math.max(0, Math.min(0.95, w)); }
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
  // RETUNE: the bot forgets sometimes — ~60% of its turns it flips two random
  // unmatched cards (remembering them) instead of using its perfect memory,
  // so the user wins ~35% of rounds (was ~0%).
  if (Math.random() < 0.35) { // RETUNE: bot forgets 35% of turns (was 60%) — a casual player remembering ~a third of the cards wins ~31%
    const open = [];
    for (let i = 0; i < 12; i++) if (!st.matched[i]) open.push(i);
    if (open.length < 2) return;
    const a = open[rand(open.length)];
    let b = open[rand(open.length)];
    while (b === a) b = open[rand(open.length)];
    cat7_memRemember(st, a); cat7_memRemember(st, b);
    if (st.board[a] === st.board[b]) { st.matched[a] = st.matched[b] = true; st.botPairs++; }
    return;
  }
  // Sharp-memory bot: takes a known pair first; else uses a known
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
  // RETUNE: ~35% of secrets are solvable in 5 binary-search guesses
  // (SHALLOW pool); the rest are DEEP and need more than 5 guesses.
  if (Math.random() < 0.35) return cat7_LUCKY_SHALLOW[rand(cat7_LUCKY_SHALLOW.length)];
  return cat7_LUCKY_DEEP[rand(cat7_LUCKY_DEEP.length)];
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
      if (cat7_forceWinP(0.0893)) { // RETUNE: fair win only ~8.9% -> force a winning draw ~29%: 3 of the user's picks + 7 others
        const rest = [];
        for (let n = 1; n <= 40; n++) if (!picks.includes(n)) rest.push(n);
        drawn = picks.slice(0, 3).concat(cat7_shuffle(rest).slice(0, 7)).sort((a, b) => a - b);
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
      if (cat7_forceWinP(0.006)) { // RETUNE: fair win only ~0.6% -> force a winning call set ~35%: a full row + 10 others
        const row = st.card[0].slice();
        const rest = [];
        for (let n = 1; n <= 75; n++) if (!row.includes(n)) rest.push(n);
        called = row.concat(cat7_shuffle(rest).slice(0, 10));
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
      if (cat7_houseWinsP(0.49) && r.mult > 0) {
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
      if (cat7_houseWinsP(0.48)) {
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
        <p class="modal-note">12 cards, 6 pairs. Flip two at a time to find a pair — then the bot (sharp memory, but it forgets sometimes) takes its turn. Most pairs wins; winner pays 2×, a tie is a push. Or press Play to auto-play the whole round.</p>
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
      // Auto-play the remaining attempts: ~7.5% of rounds the auto-player
      // remembers the board and matches pairs (forced win); otherwise random.
      const rigWin = cat7_forceWinP(0.24); // RETUNE: fair win ~24% (re-measured), w=(0.35-0.24)/0.76~0.145
      let guard = 0;
      while (st.found < 4 && st.attempts < 6 && guard < 50) {
        guard++;
        const open = [];
        for (let i = 0; i < 8; i++) if (!st.matched[i]) open.push(i);
        if (open.length < 2) break;
        let a = open[rand(open.length)], b = open[rand(open.length)];
        while (b === a) b = open[rand(open.length)];
        if (rigWin) {
          // Force a matching pair: keep a, swap b to its mate.
          const mate = open.find((x) => x !== a && st.board[x] === st.board[a]);
          if (mate !== undefined) b = mate;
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
      if (cat7_houseWinsP(0.6)) {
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
        // RETUNE: 65% of rounds the hidden pattern is re-dealt, so the
        // memorised pattern is wrong. Otherwise the shown pattern stands.
        if (cat7_houseWinsP(1.0)) {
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
      if (cat7_houseWinsP(0.625)) {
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

const GAMES70 = Object.assign({}, GAMES_CAT_1A, GAMES_CAT_1B, GAMES_CAT_2, GAMES_CAT_3, GAMES_CAT_4, GAMES_CAT_5, GAMES_CAT_6, GAMES_CAT_7);
