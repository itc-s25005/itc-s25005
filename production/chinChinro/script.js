let totalPoints = 1000;
let currentBetMode = 10; // 数値 または 'ALL_IN'
let rollCount = 0;
let isRolling = false;

document.addEventListener('DOMContentLoaded', () => {
    // イベントリスナーの登録
    document.getElementById('rollBtn').addEventListener('click', roll);
    document.getElementById('resetBtn').addEventListener('click', resetGame);

    document.querySelectorAll('.btn-bet').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const rawVal = e.target.getAttribute('data-bet');
            const mode = rawVal === 'ALL_IN' ? 'ALL_IN' : parseInt(rawVal, 10);
            setBet(mode, e.target);
        });
    });

    // キーボード操作対応
    window.addEventListener('keydown', (e) => {
        if (e.code === 'Space' || e.code === 'Enter') {
            e.preventDefault();
            roll();
        }
    });
});

// サイコロを振るメイン処理
function roll() {
    if (isRolling) return;

    const betAmount = getBetAmount();
    if (betAmount <= 0 || totalPoints <= 0) {
        showBankruptModal();
        return;
    }

    isRolling = true;
    document.getElementById('rollBtn').disabled = true;
    clearHighlights();

    const diceElements = [
        document.getElementById('dice1'),
        document.getElementById('dice2'),
        document.getElementById('dice3')
    ];

    // ロールアニメーション
    let count = 0;
    const interval = setInterval(() => {
        diceElements.forEach(el => {
            const temp = Math.floor(Math.random() * 6) + 1;
            el.textContent = temp;
            el.className = 'dice';
        });
        count++;

        if (count >= 10) {
            clearInterval(interval);

            // 確定ダイス生成（約0.5%の確率で7）
            const dice = Array.from({length: 3}, () => {
                return Math.random() < 0.005 ? 7 : Math.floor(Math.random() * 6) + 1;
            }).sort((a, b) => a - b);

            // ダイス表示更新
            diceElements.forEach((el, idx) => {
                const val = dice[idx];
                el.textContent = val;
                el.className = 'dice';
                if (val === 1) el.classList.add('red-one');
                if (val === 7) el.classList.add('gold-seven');
            });

            // 役判定とスコア計算
            evaluateAndApply(dice, betAmount);

            rollCount++;
            document.getElementById('rollCount').textContent = rollCount;

            // ALL IN の場合は常に変動後の全額にベット表示を更新
            updateBetDisplay();

            isRolling = false;
            document.getElementById('rollBtn').disabled = false;
        }
    }, 50);
}

// ベット額の計算
function getBetAmount() {
    if (currentBetMode === 'ALL_IN') {
        return totalPoints;
    }
    return Math.min(currentBetMode, totalPoints);
}

// ベット設定切り替え
function setBet(mode, btnElement) {
    if (isRolling) return;

    currentBetMode = mode;
    document.querySelectorAll('.btn-bet').forEach(b => b.classList.remove('active'));
    btnElement.classList.add('active');

    updateBetDisplay();
}

// ベット表示の更新
function updateBetDisplay() {
    const display = document.getElementById('currentBetDisplay');
    if (currentBetMode === 'ALL_IN') {
        display.textContent = `ALL IN (${totalPoints})`;
        display.style.color = '#ffd700';
    } else {
        display.textContent = getBetAmount();
        display.style.color = '#fff';
    }
}

// 役判定＆配当計算
function evaluateAndApply(dice, bet) {
    const [d1, d2, d3] = dice;
    let handName = "";
    let pointDiff = 0;
    let highlightId = "";

    if (d1 === 7 && d2 === 7 && d3 === 7) {
        handName = "777 (スリーセブン)";
        pointDiff = bet * 100;
        highlightId = "hand-777";
    } else if (dice.includes(7)) {
        handName = "イカサマの7";
        pointDiff = bet * 10;
        highlightId = "hand-7";
    } else if (d1 === 1 && d2 === 1 && d3 === 1) {
        handName = "ピンゾロ";
        pointDiff = bet * 5;
        highlightId = "hand-111";
    } else if (d1 === d2 && d2 === d3) {
        handName = `${d1}のゾロ目`;
        pointDiff = bet * 3;
        highlightId = "hand-zoro";
    } else if (d1 === 4 && d2 === 5 && d3 === 6) {
        handName = "シゴロ";
        pointDiff = bet * 2;
        highlightId = "hand-456";
    } else if (d1 === 1 && d2 === 2 && d3 === 3) {
        handName = "ヒフミ";
        pointDiff = -bet * 2;
        highlightId = "hand-123";
    } else if (d1 === d2) {
        handName = `${d3}の目`;
        pointDiff = bet * d3;
        highlightId = "hand-normal";
    } else if (d2 === d3) {
        handName = `${d1}の目`;
        pointDiff = bet * d1;
        highlightId = "hand-normal";
    } else {
        handName = "目なし";
        pointDiff = -Math.floor(bet * 0.5);
        highlightId = "hand-none";
    }

    // ポイント適用
    totalPoints += pointDiff;
    if (totalPoints < 0) totalPoints = 0;

    document.getElementById('totalPoints').textContent = totalPoints;
    document.getElementById('resultText').textContent = `【${handName}】 ${pointDiff >= 0 ? '+' : ''}${pointDiff} pt`;

    // 得点表ハイライト
    if (highlightId) {
        document.getElementById(highlightId)?.classList.add('active');
    }

    // 浮遊演出
    showPopupScore(pointDiff);

    // 破産チェック
    if (totalPoints <= 0) {
        setTimeout(showBankruptModal, 800);
    }
}

function clearHighlights() {
    document.querySelectorAll('.payout-item').forEach(el => el.classList.remove('active'));
}

function showPopupScore(diff) {
    const container = document.getElementById('popupContainer');
    const popup = document.createElement('div');
    popup.className = `popup-score ${diff >= 0 ? 'plus' : 'minus'}`;
    popup.textContent = `${diff >= 0 ? '+' : ''}${diff}`;
    container.appendChild(popup);

    setTimeout(() => popup.remove(), 1200);
}

function showBankruptModal() {
    document.getElementById('bankruptModal').style.display = 'flex';
}

function resetGame() {
    totalPoints = 1000;
    rollCount = 0;
    document.getElementById('totalPoints').textContent = totalPoints;
    document.getElementById('rollCount').textContent = 0;
    document.getElementById('bankruptModal').style.display = 'none';
    document.getElementById('resultText').textContent = '賭け金を選んでサイコロを振ってください';
    updateBetDisplay();
}
