/*
 * storage.js
 * localStorageの読み書きだけを担当するファイル。
 * ポイント以外の保存はしない（Mustの範囲）。
 * ※ブラウザ標準の「Storage」と名前がぶつかるので、SaveData という名前にしている。
 */
const SaveData = {
  // 保存に使うキー名
  KEY: 'casinoGame.points',

  /**
   * 保存されているポイントを読み込む。
   * 保存がない・壊れている場合は defaultValue を返す。
   * ※0は正しい値（Game Over状態でリロードした場合）として扱う。
   */
  loadPoints(defaultValue) {
    try {
      const raw = localStorage.getItem(this.KEY);
      if (raw === null) return defaultValue;      // 初回起動
      if (!/^\d+$/.test(raw)) return defaultValue; // 数字以外・負数・小数は壊れた値とみなす
      const value = Number(raw);
      return Number.isSafeInteger(value) ? value : defaultValue;
    } catch (e) {
      // localStorageが使えない場合は初期値で動かす（リロードで戻る）
      return defaultValue;
    }
  },

  /** ポイントを保存する。失敗してもゲームは止めない。 */
  savePoints(value) {
    try {
      localStorage.setItem(this.KEY, String(value));
    } catch (e) {
      // 保存できなくても、メモリ上のポイントでそのまま遊べる
    }
  }
};
