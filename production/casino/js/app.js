/*
 * app.js
 * 画面の切り替えと、起動処理を担当する。
 *
 * 各ゲームは App.registerGame() で自分を登録する。
 *   登録するもの：{ id: 'chinchiro', enter: 画面表示時に呼ぶ関数, init: 起動時に1度呼ぶ関数 }
 */
const App = {
  games: {}, // 登録されたゲーム（idがキー）

  /** ゲームを登録する（各ゲームのJSから呼ばれる） */
  registerGame(game) {
    this.games[game.id] = game;
  },

  /** 指定した画面だけを表示する（idは 'top' / 'chinchiro' / 'gameover' など） */
  showScreen(name) {
    document.querySelectorAll('.screen').forEach(function (section) {
      section.hidden = (section.id !== 'screen-' + name);
    });
  },

  /** ヘッダーの所持ポイント表示を最新にする */
  refreshPoints() {
    document.getElementById('points-display').textContent = Points.get();
  },

  /** トップ画面へ戻る */
  goTop() {
    this.refreshPoints();
    this.showScreen('top');
  },

  /** ゲームを開始する（トップ画面のボタンから） */
  enterGame(id) {
    const game = this.games[id];
    if (!game) return; // 未実装のゲームは何もしない
    this.refreshPoints();
    game.enter();
    this.showScreen(id);
  },

  /**
   * 1回の勝負が終わったあとに呼ぶ。
   * ポイントが0ならGame Over画面へ、まだあるならfalseを返して何もしない。
   */
  checkGameOver() {
    this.refreshPoints();
    if (Points.isGameOver()) {
      this.showScreen('gameover');
      return true;
    }
    return false;
  },

  /** 起動処理 */
  init() {
    Points.init();
    this.refreshPoints();

    // 各ゲームの初期化（ボタンのイベント登録など）
    Object.keys(this.games).forEach((id) => this.games[id].init());

    // トップ画面のゲーム選択ボタン
    document.querySelectorAll('[data-game]').forEach((button) => {
      button.addEventListener('click', () => this.enterGame(button.dataset.game));
    });

    // Game Overからのやり直し
    document.getElementById('gameover-restart').addEventListener('click', () => {
      Points.reset();
      this.goTop();
    });

    // 起動時にポイントが0なら（Game Over中にリロードした場合）Game Overから始める
    if (Points.isGameOver()) {
      this.showScreen('gameover');
    } else {
      this.showScreen('top');
    }
  }
};

document.addEventListener('DOMContentLoaded', function () {
  App.init();
});
