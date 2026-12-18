/*
 * points.js
 * 全ゲーム共通のポイント管理。増減のたびに自動で保存する。
 *
 * ベットの流れ（各ゲーム共通）：
 *   1. parseBet() で入力を検証
 *   2. sub(賭け額) で賭け金を先に引く
 *   3. 勝ったら add(賭け金 + 儲け)、引き分けなら add(賭け金) で払い戻す
 *   4. 結果表示のあと、isGameOver() がtrueならGame Over画面へ
 *   ※オールインで0になっても、その回の結果が出るまではGame Overにしない
 */
const Points = {
  INITIAL: 1000, // 初期ポイント
  _value: 1000,  // 現在のポイント（直接触らず、get/add/subを使う）

  /** 起動時に保存データを読み込む */
  init() {
    this._value = SaveData.loadPoints(this.INITIAL);
  },

  /** 現在のポイントを返す */
  get() {
    return this._value;
  },

  /** ポイントが0以下ならtrue */
  isGameOver() {
    return this._value <= 0;
  },

  /**
   * 入力されたベット額を検証する。
   * 戻り値：{ ok: true, amount: 数値 } か { ok: false, message: 理由 }
   */
  parseBet(rawText) {
    const text = String(rawText).trim();
    if (!/^\d+$/.test(text)) {
      return { ok: false, message: 'ベット額は1以上の整数で入力してください。' };
    }
    const amount = Number(text);
    if (amount < 1) {
      return { ok: false, message: 'ベット額は1ポイント以上にしてください。' };
    }
    if (amount > this._value) {
      return { ok: false, message: '所持ポイント（' + this._value + '）より多くは賭けられません。' };
    }
    return { ok: true, amount: amount };
  },

  /** ポイントを増やして保存 */
  add(n) {
    this._value += n;
    SaveData.savePoints(this._value);
  },

  /** ポイントを減らして保存 */
  sub(n) {
    this._value -= n;
    SaveData.savePoints(this._value);
  },

  /** Game Over後のやり直し：初期ポイントに戻して保存 */
  reset() {
    this._value = this.INITIAL;
    SaveData.savePoints(this._value);
  }
};
