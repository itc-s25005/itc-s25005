/*
 * games/highlow.js
 * ハイアンドロー（連続型）。
 *
 * 遊び方：
 *   場のカードに対して、次のカードが「高い／低い」かを当てる。
 *   当たるたびに受け取り額が「賭け金ぶん」増え、めくったカードが次の場のカードになって続く。
 *   同じ数字のときは当たり外れなしでそのまま続行。外したらすべて失って終了。
 *   1回以上当てたあとは「降りる」で、その時点の受け取り額をもらって終了できる。
 *   受け取り額 ＝ 賭け金 × (連続で当てた回数 ＋ 1)
 *
 * 画面の状態（phase）は4つ：
 *   'bet'    … ベット入力中
 *   'choose' … ハイ／ロー／降りるを選んでいる最中
 *   'reveal' … 次のカードをめくっている最中（操作はできない）
 *   'result' … 結果表示中
 *
 * ※カードの作り方はブラックジャックと同じ内容を、このファイル内にも持っている。
 */
(function () {
  const SUITS = ['♠', '♥', '♦', '♣'];
  const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  const DEFAULT_BET = 100;      // ベット入力欄の初期値
  const REVEAL_DELAY = 700;     // 次のカードをめくるまでの待ち時間（ミリ秒）
  const CONTINUE_DELAY = 1100;  // 当たり／同数のあと、次の予想に進むまでの待ち時間（ミリ秒）

  // 現在の勝負の状態
  const state = {
    phase: 'bet',
    bet: 0,
    deck: [],
    base: null,        // 場のカード
    next: null,        // 次のカード
    revealed: false,   // trueになったら次のカードを表向きにする
    streak: 0          // 連続で当てた回数
  };

  /** HTML要素を短く取得するための関数 */
  function el(id) {
    return document.getElementById(id);
  }

  // ---------- デッキとカードの強さ ----------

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

  /** カードの強さ：A=1（最弱）〜 K=13（最強）。マークは関係ない */
  function strength(card) {
    return RANKS.indexOf(card.rank) + 1;
  }

  /** いま降りた時に受け取れる額（賭け金 × (連続回数 ＋ 1)） */
  function potNow() {
    return state.bet * (state.streak + 1);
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

  /** 場のカードと次のカードを画面に反映する（次のカードはめくるまで裏面） */
  function render() {
    const baseBox = el('hl-base-card');
    const nextBox = el('hl-next-card');
    baseBox.innerHTML = '';
    nextBox.innerHTML = '';
    if (state.base) baseBox.appendChild(makeCard(state.base, false));
    if (state.next) nextBox.appendChild(makeCard(state.next, !state.revealed));
  }

  /** 連続回数と受け取り額の表示、「降りる」ボタンの文字を更新する */
  function updateStreak() {
    if (!state.base) {
      el('hl-streak').textContent = '';
      return;
    }
    if (state.streak === 0) {
      el('hl-streak').textContent = '連続 0 回（1回当てると「降りる」が使えます）';
    } else {
      el('hl-streak').textContent = '連続 ' + state.streak + ' 回　いま降りると ' + potNow() + ' ポイント受け取れます';
    }
    el('hl-cashout').textContent = '降りる（' + potNow() + 'ポイント受け取る）';
  }

  /** 画面の状態に合わせてボタンや入力欄の表示を切り替える */
  function setPhase(phase) {
    state.phase = phase;
    el('hl-bet-area').hidden = (phase !== 'bet');
    el('hl-high').hidden = (phase !== 'choose');
    el('hl-low').hidden = (phase !== 'choose');
    // 「降りる」は、1回以上当てたあとの予想待ちの時だけ出す
    el('hl-cashout').hidden = !(phase === 'choose' && state.streak >= 1);
    el('hl-next').hidden = (phase !== 'result');
    el('hl-change-bet').hidden = (phase !== 'result');
    // 勝負の途中でトップへ戻ると賭け金が消えるので、途中は押せないようにする
    el('hl-back').hidden = (phase === 'choose' || phase === 'reveal');
  }

  /** 勝負前の状態に戻す */
  function resetTable() {
    state.base = null;
    state.next = null;
    state.revealed = false;
    state.streak = 0;
    render();
    updateStreak();
    el('hl-result').textContent = '';
    el('hl-result').className = 'result';
    el('hl-message').textContent = '';
    const lastBet = (state.bet > 0) ? state.bet : DEFAULT_BET;   // 前回の賭け金（なければ初期値）
    el('hl-bet').value = String(Math.min(lastBet, Math.max(Points.get(), 1)));
    setPhase('bet');
  }

  // ---------- 勝負の流れ ----------

  /** 「勝負開始」：入力されたベット額を検証して、勝負を始める */
  function startRound() {
    const bet = Points.parseBet(el('hl-bet').value);
    if (!bet.ok) {
      el('hl-message').textContent = bet.message;
      return;
    }
    beginRound(bet.amount, '');
  }

  /** 賭け金を引いてカードを2枚用意し、予想を待つ（noticeは画面に添える補足メッセージ） */
  function beginRound(amount, notice) {
    // 賭け金を先に引く（結果が出たら払い戻す）
    state.bet = amount;
    Points.sub(state.bet);
    App.refreshPoints();

    // 毎回シャッフルし直して、場のカードと次のカードを決める（次のカードは伏せておく）
    state.deck = buildShuffledDeck();
    state.base = state.deck.pop();
    state.next = state.deck.pop();
    state.revealed = false;
    state.streak = 0;
    render();
    updateStreak();

    const guide = '次のカードは、場のカードより高い？ 低い？';
    el('hl-message').textContent = (notice ? notice + ' ' : '') + guide;
    setPhase('choose');
  }

  /** 「ハイ」「ロー」：予想を決めて、少し待ってから次のカードをめくる */
  function choose(guess) {   // guessは 'high' か 'low'
    if (state.phase !== 'choose') return;
    setPhase('reveal');        // めくっている間は操作できないようにする
    el('hl-message').textContent = '予想は「' + (guess === 'high' ? 'ハイ' : 'ロー') + '」。次のカードをめくります…';
    setTimeout(function () {
      state.revealed = true;
      render();
      judge(guess);
    }, REVEAL_DELAY);
  }

  /** めくったカードを見て、当たり／同数（続行）／外れ を判定する */
  function judge(guess) {
    const baseValue = strength(state.base);
    const nextValue = strength(state.next);
    const flow = state.base.rank + ' → ' + state.next.rank;   // 例：「7 → K」

    if (nextValue === baseValue) {
      // 同じ数字：ハイでもローでも当たり外れなし。そのまま続行
      continueRound('同じ数字（' + flow + '）！ 当たり外れなしで続行します。');
    } else if ((guess === 'high' && nextValue > baseValue) || (guess === 'low' && nextValue < baseValue)) {
      // 当たり：連続回数が増えて、受け取り額が賭け金ぶん増える
      state.streak++;
      updateStreak();
      continueRound('当たり！ ' + flow + '（連続 ' + state.streak + ' 回）');
    } else {
      // 外れ：賭け金はすでに引いてあるので、積み上げた分が消えて終了
      const resultEl = el('hl-result');
      resultEl.textContent = (state.streak > 0)
        ? '外れ… ' + flow + '。積み上げた分も消えて -' + state.bet + ' ポイント'
        : '外れ… ' + flow + ' で -' + state.bet + ' ポイント';
      resultEl.className = 'result lose';
      endRound();
    }
  }

  /** 当たり／同数のあと：少し待ってから、めくったカードを新しい場のカードにして次の予想へ */
  function continueRound(message) {
    el('hl-message').textContent = message;

    // 山札が尽きた場合は、これ以上続けられないので、その時点の受け取り額で終了する
    if (state.deck.length === 0) {
      setTimeout(function () {
        finishWithPayout('山札がなくなったので、ここで終了です。');
      }, CONTINUE_DELAY);
      return;
    }

    setTimeout(function () {
      state.base = state.next;          // めくったカードが新しい場のカードになる
      state.next = state.deck.pop();    // 新しい次のカード（伏せる）
      state.revealed = false;
      render();
      updateStreak();
      el('hl-message').textContent = message + '　次のカードは、場のカードより高い？ 低い？';
      setPhase('choose');
    }, CONTINUE_DELAY);
  }

  /** 「降りる」：その時点の受け取り額をもらって終了する */
  function cashOut() {
    if (state.phase !== 'choose' || state.streak < 1) return;
    finishWithPayout('');
  }

  /** 受け取り額（賭け金×(連続回数＋1)）を払い戻して終了する */
  function finishWithPayout(prefix) {
    const payout = potNow();
    Points.add(payout);
    const resultEl = el('hl-result');
    resultEl.textContent = (prefix ? prefix + ' ' : '') +
      (state.streak > 0
        ? state.streak + '回連続！ ' + payout + ' ポイントを受け取り（+' + (payout - state.bet) + ' ポイント）'
        : '賭けたポイントが戻りました。');
    resultEl.className = (state.streak > 0) ? 'result win' : 'result';
    endRound();
  }

  /** 結果表示に切り替える（共通の後処理） */
  function endRound() {
    el('hl-message').textContent = '';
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
    el('hl-next').textContent = (amount > 0)
      ? 'もう一度遊ぶ（' + amount + 'ポイント）'
      : 'もう一度遊ぶ';
  }

  // ---------- 起動時の準備 ----------

  function init() {
    el('hl-start').addEventListener('click', startRound);
    el('hl-high').addEventListener('click', function () { choose('high'); });
    el('hl-low').addEventListener('click', function () { choose('low'); });
    el('hl-cashout').addEventListener('click', cashOut);
    el('hl-next').addEventListener('click', nextRound);
    el('hl-change-bet').addEventListener('click', changeBet);
    el('hl-back').addEventListener('click', function () { App.goTop(); });

    // ベット欄のショートカット
    el('hl-bet-min').addEventListener('click', function () { el('hl-bet').value = '1'; });
    el('hl-bet-all').addEventListener('click', function () { el('hl-bet').value = String(Points.get()); });
    // 入力欄でEnterを押しても勝負開始できる
    el('hl-bet').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') startRound();
    });
  }

  /** ハイアンドロー画面を開く時に呼ばれる */
  function enter() {
    resetTable();
  }

  // アプリに登録（app.js が先に読み込まれている前提）
  App.registerGame({ id: 'highlow', init: init, enter: enter });
})();
