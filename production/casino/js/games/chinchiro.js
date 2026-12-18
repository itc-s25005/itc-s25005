/*
 * games/chinchiro.js
 * チンチロ（親＝CPUと1対1）。
 *
 * 画面の状態（phase）は3つ：
 *   'bet'    … ベット入力中
 *   'player' … プレイヤーがサイコロを振っている最中
 *   'result' … 結果表示中
 */
(function () {
  const DICE_FACES = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅']; // 1〜6の目
  const MAX_ROLLS = 3;                                  // 振り直しを含めた最大回数
  const DEFAULT_BET = 100;                              // ベット入力欄の初期値

  // 現在の勝負の状態
  const state = {
    phase: 'bet',
    bet: 0,
    parent: null,    // { dice, role }
    player: null,    // { dice, role }
    rollsLeft: 0
  };

  /** HTML要素を短く取得するための関数 */
  function el(id) {
    return document.getElementById(id);
  }

  // ---------- サイコロと役の判定 ----------

  /** 1〜6のランダムな整数 */
  function rollOne() {
    return Math.floor(Math.random() * 6) + 1;
  }

  /** サイコロ3つを振る */
  function rollDice() {
    return [rollOne(), rollOne(), rollOne()];
  }

  /**
   * 出目から役を判定する。
   * 戻り値：
   *   name     … 表示用の役名
   *   strength … 強さ（大きいほど強い。同じなら引き分け）
   *   mult     … 勝った時の配当倍率
   *   isRole   … 役が成立したか（falseなら振り直せる）
   */
  function evaluate(dice) {
    const sorted = dice.slice().sort(function (a, b) { return a - b; });
    const a = sorted[0], b = sorted[1], c = sorted[2];

    // 3つ同じ：ピンゾロ（1）またはゾロ目（2〜6）
    if (a === c) {
      if (a === 1) return { name: 'ピンゾロ', strength: 100, mult: 5, isRole: true };
      return { name: 'ゾロ目（' + a + '）', strength: 80 + a, mult: 3, isRole: true };
    }
    // 4-5-6：シゴロ
    if (a === 4 && b === 5 && c === 6) {
      return { name: 'シゴロ', strength: 70, mult: 2, isRole: true };
    }
    // 1-2-3：ヒフミ（最弱。役が確定するので振り直せない）
    if (a === 1 && b === 2 && c === 3) {
      return { name: 'ヒフミ', strength: 0, mult: 0, isRole: true };
    }
    // 2つ同じ：目（残りの1つが目の数字）
    if (a === b) return { name: '目（' + c + '）', strength: 10 + c, mult: 1, isRole: true };
    if (b === c) return { name: '目（' + a + '）', strength: 10 + a, mult: 1, isRole: true };

    // 役なし（振り直せる。3回振っても出なければ「目なし」で負け）
    return { name: '役なし', strength: 0, mult: 0, isRole: false };
  }

  // ---------- 表示まわり ----------

  /** サイコロ3つを指定の場所に表示する */
  function renderDice(container, dice) {
    container.innerHTML = '';
    dice.forEach(function (n) {
      const die = document.createElement('span');
      die.className = 'die';
      die.textContent = DICE_FACES[n - 1];
      die.setAttribute('role', 'img');
      die.setAttribute('aria-label', n + 'の目');
      container.appendChild(die);
    });
  }

  /** 画面の状態に合わせてボタンや入力欄の表示を切り替える */
  function setPhase(phase) {
    state.phase = phase;
    el('chin-bet-area').hidden = (phase !== 'bet');
    el('chin-roll').hidden = (phase !== 'player');
    el('chin-next').hidden = (phase !== 'result');
    el('chin-change-bet').hidden = (phase !== 'result');
    // 勝負の途中でトップへ戻ると賭け金が消えるので、途中は押せないようにする
    el('chin-back').hidden = (phase === 'player');
  }

  /** 勝負前の状態に戻す */
  function resetTable() {
    state.parent = null;
    state.player = null;
    el('chin-parent-dice').innerHTML = '';
    el('chin-player-dice').innerHTML = '';
    el('chin-parent-role').textContent = '';
    el('chin-player-role').textContent = '';
    el('chin-result').textContent = '';
    el('chin-result').className = 'result';
    el('chin-message').textContent = '';
    const lastBet = (state.bet > 0) ? state.bet : DEFAULT_BET;   // 前回の賭け金（なければ初期値）
    el('chin-bet').value = String(Math.min(lastBet, Math.max(Points.get(), 1)));
    setPhase('bet');
  }

  // ---------- 勝負の流れ ----------

  /** 「勝負開始」：入力されたベット額を検証して、勝負を始める */
  function startRound() {
    const bet = Points.parseBet(el('chin-bet').value);
    if (!bet.ok) {
      el('chin-message').textContent = bet.message;
      return;
    }
    beginRound(bet.amount, '');
  }

  /** 賭け金を引いて親の番を進め、プレイヤーの番にする（noticeは画面に添える補足メッセージ） */
  function beginRound(amount, notice) {
    // 賭け金を先に引く（結果が出たら払い戻す）
    state.bet = amount;
    Points.sub(state.bet);
    App.refreshPoints();

    // 親は役が出るか3回振り終わるまで自動で振る
    let dice, role, count = 0;
    do {
      dice = rollDice();
      role = evaluate(dice);
      count++;
    } while (!role.isRole && count < MAX_ROLLS);
    if (!role.isRole) role.name = '目なし';
    state.parent = { dice: dice, role: role };

    renderDice(el('chin-parent-dice'), dice);
    el('chin-parent-role').textContent = role.name + '（' + count + '回目）';

    // 次はプレイヤーの番
    state.rollsLeft = MAX_ROLLS;
    el('chin-player-dice').innerHTML = '';
    el('chin-player-role').textContent = '';
    updateRollButton();
    const guide = '親の出目が出ました。サイコロを振ってください。';
    el('chin-message').textContent = (notice ? notice + ' ' : '') + guide;
    setPhase('player');
  }

  /** 振るボタンの文字（残り回数）を更新 */
  function updateRollButton() {
    el('chin-roll').textContent = 'サイコロを振る（残り' + state.rollsLeft + '回）';
  }

  /** 「サイコロを振る」：プレイヤーが1回振る */
  function playerRoll() {
    if (state.phase !== 'player') return;

    const dice = rollDice();
    const role = evaluate(dice);
    state.rollsLeft--;
    renderDice(el('chin-player-dice'), dice);

    // 役が出た、または3回振り終わったら、プレイヤーの番は終了
    if (role.isRole || state.rollsLeft === 0) {
      if (!role.isRole) role.name = '目なし';
      state.player = { dice: dice, role: role };
      el('chin-player-role').textContent = role.name;
      settle();
    } else {
      el('chin-player-role').textContent = role.name;
      el('chin-message').textContent = '役が出ませんでした。もう一度振れます。';
      updateRollButton();
    }
  }

  /** 親とプレイヤーの役を比べて、ポイントを精算する */
  function settle() {
    const p = state.player.role;
    const c = state.parent.role;
    const bet = state.bet;
    const resultEl = el('chin-result');

    if (p.strength > c.strength) {
      // 勝ち：賭け金＋配当（賭け金×倍率）を受け取る
      const gain = bet * p.mult;
      Points.add(bet + gain);
      resultEl.textContent = '勝ち！ ' + p.name + ' × ' + p.mult + '倍 で +' + gain + ' ポイント';
      resultEl.className = 'result win';
    } else if (p.strength === c.strength) {
      // 引き分け：賭け金を返す
      Points.add(bet);
      resultEl.textContent = '引き分け。賭けたポイントが戻りました。';
      resultEl.className = 'result';
    } else {
      // 負け：賭け金はすでに引いてあるので何もしない
      resultEl.textContent = '負け… -' + bet + ' ポイント';
      resultEl.className = 'result lose';
    }

    el('chin-message').textContent = '';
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
    el('chin-next').textContent = (amount > 0)
      ? 'もう一度遊ぶ（' + amount + 'ポイント）'
      : 'もう一度遊ぶ';
  }

  // ---------- 起動時の準備 ----------

  function init() {
    el('chin-start').addEventListener('click', startRound);
    el('chin-roll').addEventListener('click', playerRoll);
    el('chin-next').addEventListener('click', nextRound);
    el('chin-change-bet').addEventListener('click', changeBet);
    el('chin-back').addEventListener('click', function () { App.goTop(); });

    // ベット欄のショートカット
    el('chin-bet-min').addEventListener('click', function () { el('chin-bet').value = '1'; });
    el('chin-bet-all').addEventListener('click', function () { el('chin-bet').value = String(Points.get()); });
    // 入力欄でEnterを押しても勝負開始できる
    el('chin-bet').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') startRound();
    });
  }

  /** チンチロ画面を開く時に呼ばれる */
  function enter() {
    resetTable();
  }

  // アプリに登録（app.js が先に読み込まれている前提）
  App.registerGame({ id: 'chinchiro', init: init, enter: enter });
})();
