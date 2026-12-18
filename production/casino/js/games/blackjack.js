/*
 * games/blackjack.js
 * ブラックジャック（ディーラー＝CPUと1対1）。
 * ヒットとスタンドのみ。ダブルダウン・スプリットなどは作らない。
 *
 * 画面の状態（phase）は3つ：
 *   'bet'    … ベット入力中
 *   'player' … プレイヤーがヒット／スタンドを選んでいる最中
 *   'dealer' … ディーラーがカードを1枚ずつ引いている最中（操作はできない）
 *   'result' … 結果表示中
 */
(function () {
  const SUITS = ['♠', '♥', '♦', '♣'];
  const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  const DEALER_LIMIT = 20;     // ディーラーはこの合計（20か21）になったら、プレイヤーの数字に関係なく止まる
  const DEFAULT_BET = 100;     // ベット入力欄の初期値
  const DEALER_DELAY = 800;    // ディーラーが1枚引くごとの待ち時間（ミリ秒）

  // 現在の勝負の状態
  const state = {
    phase: 'bet',
    bet: 0,
    deck: [],
    player: [],
    dealer: [],
    hideDealer: true   // trueの間はディーラーの2枚目を伏せる
  };

  /** HTML要素を短く取得するための関数 */
  function el(id) {
    return document.getElementById(id);
  }

  // ---------- デッキと手札の計算 ----------

  /** 52枚のデッキを作ってシャッフルする（Fisher-Yatesシャッフル） */
  function buildShuffledDeck() {
    const deck = [];
    SUITS.forEach(function (suit) {
      RANKS.forEach(function (rank) {
        deck.push({ suit: suit, rank: rank });
      });
    });
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = deck[i];
      deck[i] = deck[j];
      deck[j] = tmp;
    }
    return deck;
  }

  /** デッキから1枚引く */
  function draw() {
    return state.deck.pop();
  }

  /** カード1枚の点数（Aは最初は11として数える） */
  function cardValue(card) {
    if (card.rank === 'A') return 11;
    if (['10', 'J', 'Q', 'K'].indexOf(card.rank) !== -1) return 10;
    return Number(card.rank);
  }

  /** 手札の合計。21を超えるときはAを11→1に切り替えて調整する */
  function handTotal(cards) {
    let total = 0;
    let aces = 0;
    cards.forEach(function (card) {
      total += cardValue(card);
      if (card.rank === 'A') aces++;
    });
    while (total > 21 && aces > 0) {
      total -= 10;
      aces--;
    }
    return total;
  }

  /** ブラックジャック（最初の2枚で合計21）かどうか */
  function isBlackjack(cards) {
    return cards.length === 2 && handTotal(cards) === 21;
  }

  // ---------- 表示まわり ----------

  /** カード1枚のHTML要素を作る（hiddenがtrueなら裏面） */
  function makeCard(card, hidden) {
    const div = document.createElement('div');
    if (hidden) {
      div.className = 'card back';
      div.setAttribute('aria-label', '伏せたカード');
      return div;
    }
    const isRed = (card.suit === '♥' || card.suit === '♦');
    div.className = 'card' + (isRed ? ' red' : '');
    div.setAttribute('aria-label', card.suit + 'の' + card.rank);

    const rank = document.createElement('span');
    rank.className = 'rank';
    rank.textContent = card.rank;
    const suit = document.createElement('span');
    suit.className = 'suit';
    suit.textContent = card.suit;
    div.appendChild(rank);
    div.appendChild(suit);
    return div;
  }

  /** 手札をまとめて表示する。hideSecondがtrueなら2枚目を裏面にする */
  function renderCards(container, cards, hideSecond) {
    container.innerHTML = '';
    cards.forEach(function (card, index) {
      container.appendChild(makeCard(card, hideSecond && index === 1));
    });
  }

  /** 両方の手札と合計を画面に反映する（合計が21のときは数字を強調する） */
  function render() {
    renderCards(el('bj-player-cards'), state.player, false);
    renderCards(el('bj-dealer-cards'), state.dealer, state.hideDealer);

    const playerTotal = handTotal(state.player);
    el('bj-player-total').textContent = state.player.length ? '合計 ' + playerTotal : '';
    el('bj-player-total').className = 'role-name' + (state.player.length && playerTotal === 21 ? ' total-21' : '');

    const dealerTotalEl = el('bj-dealer-total');
    dealerTotalEl.className = 'role-name';
    if (!state.dealer.length) {
      dealerTotalEl.textContent = '';
    } else if (state.hideDealer) {
      dealerTotalEl.textContent = '合計 ?';   // 伏せカードがある間は合計を隠す
    } else {
      const dealerTotal = handTotal(state.dealer);
      dealerTotalEl.textContent = '合計 ' + dealerTotal;
      if (dealerTotal === 21) dealerTotalEl.className = 'role-name total-21';
    }
  }

  /** 画面の状態に合わせてボタンや入力欄の表示を切り替える */
  function setPhase(phase) {
    state.phase = phase;
    el('bj-bet-area').hidden = (phase !== 'bet');
    el('bj-hit').hidden = (phase !== 'player');
    el('bj-stand').hidden = (phase !== 'player');
    el('bj-next').hidden = (phase !== 'result');
    el('bj-change-bet').hidden = (phase !== 'result');
    // 勝負の途中でトップへ戻ると賭け金が消えるので、途中は押せないようにする
    el('bj-back').hidden = (phase === 'player' || phase === 'dealer');
  }

  /** 勝負前の状態に戻す */
  function resetTable() {
    state.player = [];
    state.dealer = [];
    state.hideDealer = true;
    render();
    el('bj-result').textContent = '';
    el('bj-result').className = 'result';
    el('bj-message').textContent = '';
    el('bj-hit').disabled = false;
    const lastBet = (state.bet > 0) ? state.bet : DEFAULT_BET;   // 前回の賭け金（なければ初期値）
    el('bj-bet').value = String(Math.min(lastBet, Math.max(Points.get(), 1)));
    setPhase('bet');
  }

  // ---------- 勝負の流れ ----------

  /** 「勝負開始」：入力されたベット額を検証して、勝負を始める */
  function startRound() {
    const bet = Points.parseBet(el('bj-bet').value);
    if (!bet.ok) {
      el('bj-message').textContent = bet.message;
      return;
    }
    beginRound(bet.amount, '');
  }

  /** 賭け金を引いてカードを配り、プレイヤーの番にする（noticeは画面に添える補足メッセージ） */
  function beginRound(amount, notice) {
    // 賭け金を先に引く（結果が出たら払い戻す）
    state.bet = amount;
    Points.sub(state.bet);
    App.refreshPoints();

    // 毎回シャッフルし直して、2枚ずつ配る
    state.deck = buildShuffledDeck();
    state.player = [draw(), draw()];
    state.dealer = [draw(), draw()];
    state.hideDealer = true;
    render();
    updateHitButton();

    // ブラックジャックが出ていても、その場では終わらせず、通常どおりスタンドで勝負する
    // （ディーラーの伏せカードはスタンドするまで公開しない）
    let guide = 'ヒットで1枚引くか、スタンドで勝負するかを選んでください。';
    if (isBlackjack(state.player)) {
      guide = 'ブラックジャック！スタンドを押して勝負しましょう。';
    }
    el('bj-message').textContent = (notice ? notice + ' ' : '') + guide;
    setPhase('player');
  }

  /** 合計が21以上のときは、これ以上引けないのでヒットを押せなくする */
  function updateHitButton() {
    el('bj-hit').disabled = (handTotal(state.player) >= 21);
  }

  /** 「ヒット」：プレイヤーが1枚引く */
  function hit() {
    if (state.phase !== 'player') return;
    state.player.push(draw());
    render();

    const total = handTotal(state.player);
    if (total > 21) {
      settle();          // バースト：その場で負け
    } else if (total === 21) {
      // 21になっても自動では勝負せず、スタンドを押して勝負する（ヒットだけ押せなくする）
      // 21の表示は render() で強調される
      updateHitButton();
      el('bj-message').textContent = '';
    }
  }

  /** 「スタンド」：伏せカードを開き、ディーラーが1枚ずつ引いて勝負する */
  function stand() {
    if (state.phase !== 'player') return;
    setPhase('dealer');          // ディーラーの番の間は操作できないようにする
    state.hideDealer = false;    // まず伏せカードを公開
    render();
    el('bj-message').textContent = 'ディーラーの番です…';
    setTimeout(dealerStep, DEALER_DELAY);
  }

  /**
   * ディーラーの1ステップ。
   * 「プレイヤーの合計を上回る」か「合計が20以上（20か21）になる」まで1枚ずつ引く。
   * 上回れず20未満の間は引き続け、21を超えたらバースト（その時点で止まる）。
   */
  function dealerStep() {
    const dealerTotal = handTotal(state.dealer);
    const playerTotal = handTotal(state.player);
    const shouldHit = (dealerTotal <= playerTotal) && (dealerTotal < DEALER_LIMIT);

    if (shouldHit) {
      state.dealer.push(draw());
      render();
      setTimeout(dealerStep, DEALER_DELAY);
    } else {
      settle();
    }
  }

  /** 勝敗を判定して、ポイントを精算する */
  function settle() {
    state.hideDealer = false;   // ディーラーの伏せカードを公開
    render();

    const p = handTotal(state.player);
    const d = handTotal(state.dealer);
    const bet = state.bet;
    const resultEl = el('bj-result');

    // 結果の種類：'win'（勝ち）/ 'push'（引き分け）/ 'lose'（負け）
    let kind;
    let gain = 0;       // 儲け（賭け金は含まない）
    let reason;

    if (isBlackjack(state.player) && isBlackjack(state.dealer)) {
      kind = 'push';
      reason = '両者ブラックジャックで引き分け。';
    } else if (isBlackjack(state.player)) {
      kind = 'win';
      gain = Math.floor(bet * 1.5);   // ブラックジャックは1.5倍（端数切り捨て）
      reason = 'ブラックジャック！';
    } else if (isBlackjack(state.dealer)) {
      kind = 'lose';
      reason = 'ディーラーがブラックジャック。';
    } else if (p > 21) {
      kind = 'lose';
      reason = 'バースト（' + p + '）。';
    } else if (d > 21) {
      kind = 'win';
      gain = bet;
      reason = 'ディーラーがバースト（' + d + '）。';
    } else if (p > d) {
      kind = 'win';
      gain = bet;
      reason = p + ' 対 ' + d + ' であなたの勝ち。';
    } else if (p === d) {
      kind = 'push';
      reason = '合計が同じ（' + p + '）で引き分け。';
    } else {
      kind = 'lose';
      reason = p + ' 対 ' + d + ' でディーラーの勝ち。';
    }

    if (kind === 'win') {
      Points.add(bet + gain);   // 賭け金＋儲けを受け取る
      resultEl.textContent = '勝ち！ ' + reason + ' +' + gain + ' ポイント';
      resultEl.className = 'result win';
    } else if (kind === 'push') {
      Points.add(bet);          // 賭け金を返す
      resultEl.textContent = reason + ' 賭けたポイントが戻りました。';
      resultEl.className = 'result';
    } else {
      // 負け：賭け金はすでに引いてあるので何もしない
      resultEl.textContent = '負け… ' + reason + ' -' + bet + ' ポイント';
      resultEl.className = 'result lose';
    }

    el('bj-message').textContent = '';
    App.refreshPoints();
    updateNextLabel();
    setPhase('result');
  }

  /** 「もう一度遊ぶ」：ポイントが残っていれば、前回と同じ賭け金ですぐ次の勝負を始める */
  function nextRound() {
    if (App.checkGameOver()) return;   // ポイントが0ならGame Overへ
    const amount = Math.min(state.bet, Points.get());
    // 前回の賭け金に足りない場合は、残りの全額で勝負する
    const notice = (amount < state.bet)
      ? 'ポイントが足りないため、全額（' + amount + '）で勝負します。'
      : '';
    resetTable();
    beginRound(amount, notice);
  }

  /** 「ベット額を変える」：ベット入力の画面に戻る */
  function changeBet() {
    if (App.checkGameOver()) return;
    resetTable();
  }

  /** 結果画面の「もう一度遊ぶ」ボタンに、次の賭け金を表示する */
  function updateNextLabel() {
    const amount = Math.min(state.bet, Points.get());
    el('bj-next').textContent = (amount > 0)
      ? 'もう一度遊ぶ（' + amount + 'ポイント）'
      : 'もう一度遊ぶ';
  }

  // ---------- 起動時の準備 ----------

  function init() {
    el('bj-start').addEventListener('click', startRound);
    el('bj-hit').addEventListener('click', hit);
    el('bj-stand').addEventListener('click', stand);
    el('bj-next').addEventListener('click', nextRound);
    el('bj-change-bet').addEventListener('click', changeBet);
    el('bj-back').addEventListener('click', function () { App.goTop(); });

    // ベット欄のショートカット
    el('bj-bet-min').addEventListener('click', function () { el('bj-bet').value = '1'; });
    el('bj-bet-all').addEventListener('click', function () { el('bj-bet').value = String(Points.get()); });
    // 入力欄でEnterを押しても勝負開始できる
    el('bj-bet').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') startRound();
    });
  }

  /** ブラックジャック画面を開く時に呼ばれる */
  function enter() {
    resetTable();
  }

  // アプリに登録（app.js が先に読み込まれている前提）
  App.registerGame({ id: 'blackjack', init: init, enter: enter });
})();
