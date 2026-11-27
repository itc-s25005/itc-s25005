document.addEventListener('DOMContentLoaded', () => {
    // --- ゲーム状態変数 ---
    let totalChips = 1000;
    let currentBet = 0;
    let gameCount = 0;
    let deck = [];
    let dealerHand = [];
    let playerHands = [[]]; // スプリットに対応するため配列の配列
    let handBets = [0];
    let activeHandIndex = 0;
    let isPlaying = false;
    let insuranceBet = 0;

    const suits = [
        { symbol: '♠', color: 'black' },
        { symbol: '♥', color: 'red' },
        { symbol: '♦', color: 'red' },
        { symbol: '♣', color: 'black' }
    ];

    // --- DOM要素取得 ---
    const totalChipsEl = document.getElementById('totalChips');
    const currentBetDisplay = document.getElementById('currentBetDisplay');
    const gameCountEl = document.getElementById('gameCount');
    const dealerCardsEl = document.getElementById('dealerCards');
    const dealerScoreEl = document.getElementById('dealerScore');
    const playerHandsContainer = document.getElementById('playerHandsContainer');
    const resultText = document.getElementById('resultText');
    const chipSection = document.getElementById('chipSection');
    const actionSection = document.getElementById('actionSection');
    const btnDeal = document.getElementById('btnDeal');
    const btnClearBet = document.getElementById('btnClearBet');
    const btnHit = document.getElementById('btnHit');
    const btnStand = document.getElementById('btnStand');
    const btnDouble = document.getElementById('btnDouble');
    const btnSplit = document.getElementById('btnSplit');
    const bankruptModal = document.getElementById('bankruptModal');
    const insuranceModal = document.getElementById('insuranceModal');

    // --- 山札の初期化 (6デッキシュー) ---
    function createDeck() {
        deck = [];
        for (let d = 0; d < 6; d++) {
            for (let suit of suits) {
                for (let rank = 1; rank <= 13; rank++) {
                    let value = rank;
                    let display = rank.toString();
                    if (rank === 1) display = 'A';
                    else if (rank === 11) { display = 'J'; value = 10; }
                    else if (rank === 12) { display = 'Q'; value = 10; }
                    else if (rank === 13) { display = 'K'; value = 10; }
                    else value = rank;

                    deck.push({ suit: suit.symbol, color: suit.color, rank, display, value });
                }
            }
        }
        // シャッフル
        for (let i = deck.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [deck[i], deck[j]] = [deck[j], deck[i]];
        }
    }

    // --- ベットコントロール ---
    document.querySelectorAll('.chip').forEach(chip => {
        chip.addEventListener('click', () => {
            if (isPlaying) return;
            const val = parseInt(chip.getAttribute('data-value'));
            if (totalChips >= currentBet + val) {
                currentBet += val;
                updateBetDisplay();
            }
        });
    });

    btnClearBet.addEventListener('click', () => {
        if (isPlaying) return;
        currentBet = 0;
        updateBetDisplay();
    });

    function updateBetDisplay() {
        currentBetDisplay.textContent = currentBet;
        btnDeal.disabled = currentBet <= 0;
    }

    // --- ゲーム開始 (DEAL) ---
    btnDeal.addEventListener('click', startGame);

    function startGame() {
        if (currentBet <= 0 || currentBet > totalChips) return;

        totalChips -= currentBet;
        totalChipsEl.textContent = totalChips;
        gameCount++;
        gameCountEl.textContent = gameCount;

        isPlaying = true;
        chipSection.style.display = 'none';
        actionSection.style.display = 'block';

        if (deck.length < 52) createDeck();

        dealerHand = [];
        playerHands = [[]];
        handBets = [currentBet];
        activeHandIndex = 0;
        insuranceBet = 0;

        renderPlayerHandsLayout();

        // 初期配札 (プレイヤー, ディーラー, プレイヤー, ディーラー)
        playerHands[0].push(drawCard());
        dealerHand.push(drawCard());
        playerHands[0].push(drawCard());
        dealerHand.push(drawCard(true)); // 2枚目は伏せカード

        renderBoard();

        // インシュアランスチェック (ディーラーの1枚目がA)
        if (dealerHand[0].rank === 1) {
            if (totalChips >= Math.floor(currentBet / 2)) {
                insuranceModal.style.display = 'flex';
                return;
            }
        }

        checkInitialBlackjack();
    }

    document.getElementById('btnInsuranceYes').addEventListener('click', () => {
        insuranceBet = Math.floor(currentBet / 2);
        totalChips -= insuranceBet;
        totalChipsEl.textContent = totalChips;
        insuranceModal.style.display = 'none';
        checkInitialBlackjack();
    });

    document.getElementById('btnInsuranceNo').addEventListener('click', () => {
        insuranceModal.style.display = 'none';
        checkInitialBlackjack();
    });

    function drawCard(isFaceDown = false) {
        const card = deck.pop();
        card.isFaceDown = isFaceDown;
        return card;
    }

    // --- 判定・スコア計算 ---
    function calculateScore(hand) {
        let score = 0;
        let aces = 0;

        for (let card of hand) {
            if (card.isFaceDown) continue;
            if (card.rank === 1) {
                aces++;
                score += 11;
            } else {
                score += card.value;
            }
        }

        while (score > 21 && aces > 0) {
            score -= 10;
            aces--;
        }

        return score;
    }

    function checkInitialBlackjack() {
        const pScore = calculateScore(playerHands[0]);
        const isPlayerBJ = pScore === 21 && playerHands[0].length === 2;

        if (isPlayerBJ) {
            dealerHand[1].isFaceDown = false;
            renderBoard();
            const dScore = calculateScore(dealerHand);
            const isDealerBJ = dScore === 21 && dealerHand.length === 2;

            if (isDealerBJ) {
                endGame("PUSH (両者ブラックジャック)", currentBet);
            } else {
                const payout = Math.floor(currentBet * 2.5); // 3:2 配当
                endGame(`BLACKJACK! (+${payout - currentBet} chips)`, payout);
            }
        } else {
            updateActionButtons();
            resultText.textContent = "アクションを選択してください";
        }
    }

    // --- アクションボタン ---
    btnHit.addEventListener('click', hit);
    btnStand.addEventListener('click', stand);
    btnDouble.addEventListener('click', doubleDown);
    btnSplit.addEventListener('click', splitHand);

    function hit() {
        if (!isPlaying) return;
        playerHands[activeHandIndex].push(drawCard());
        renderBoard();

        const score = calculateScore(playerHands[activeHandIndex]);
        if (score >= 21) {
            nextHandOrDealer();
        } else {
            updateActionButtons();
        }
    }

    function stand() {
        if (!isPlaying) return;
        nextHandOrDealer();
    }

    function doubleDown() {
        if (!isPlaying) return;
        const bet = handBets[activeHandIndex];
        if (totalChips < bet) return;

        totalChips -= bet;
        handBets[activeHandIndex] += bet;
        totalChipsEl.textContent = totalChips;

        playerHands[activeHandIndex].push(drawCard());
        renderBoard();

        nextHandOrDealer();
    }

    function splitHand() {
        if (!isPlaying) return;
        const currentHand = playerHands[activeHandIndex];
        const bet = handBets[activeHandIndex];

        if (currentHand.length !== 2 || currentHand[0].value !== currentHand[1].value || totalChips < bet) return;

        totalChips -= bet;
        totalChipsEl.textContent = totalChips;

        const card2 = currentHand.pop();
        playerHands.push([card2]);
        handBets.push(bet);

        currentHand.push(drawCard());
        playerHands[playerHands.length - 1].push(drawCard());

        renderPlayerHandsLayout();
        renderBoard();
        updateActionButtons();
    }

    function nextHandOrDealer() {
        if (activeHandIndex < playerHands.length - 1) {
            activeHandIndex++;
            renderPlayerHandsLayout();
            renderBoard();
            updateActionButtons();
        } else {
            dealerPlay();
        }
    }

    // --- ディーラーのターン ---
    function dealerPlay() {
        // 伏せカードを開く
        dealerHand[1].isFaceDown = false;
        renderBoard();

        // 全プレイヤーハンドがバーストしていないか確認
        const allBusted = playerHands.every(h => calculateScore(h) > 21);

        if (!allBusted) {
            // ソフト17ルール (17以上になるまで引く)
            let dScore = calculateScore(dealerHand);
            while (dScore < 17) {
                dealerHand.push(drawCard());
                dScore = calculateScore(dealerHand);
            }
            renderBoard();
        }

        evaluateAllHands();
    }

    // --- 勝敗判定 ---
    function evaluateAllHands() {
        const dScore = calculateScore(dealerHand);
        const isDealerBJ = dScore === 21 && dealerHand.length === 2;
        let totalReturn = 0;
        let summaryText = [];

        // インシュアランス配当処理
        if (insuranceBet > 0 && isDealerBJ) {
            totalReturn += insuranceBet * 3; // 2:1 配当 + 原本
        }

        playerHands.forEach((hand, idx) => {
            const pScore = calculateScore(hand);
            const bet = handBets[idx];

            if (pScore > 21) {
                summaryText.push(`H${idx + 1}: BUST (-${bet})`);
            } else if (dScore > 21) {
                summaryText.push(`H${idx + 1}: WIN (+${bet})`);
                totalReturn += bet * 2;
            } else if (pScore > dScore) {
                summaryText.push(`H${idx + 1}: WIN (+${bet})`);
                totalReturn += bet * 2;
            } else if (pScore < dScore) {
                summaryText.push(`H${idx + 1}: LOSE (-${bet})`);
            } else {
                summaryText.push(`H${idx + 1}: PUSH`);
                totalReturn += bet;
            }
        });

        const diff = totalReturn - handBets.reduce((a, b) => a + b, 0);
        endGame(summaryText.join(' | '), totalReturn, diff);
    }

    function endGame(message, payout, diff = 0) {
        isPlaying = false;
        totalChips += payout;
        totalChipsEl.textContent = totalChips;

        resultText.textContent = message;

        showPopupScore(diff);

        actionSection.style.display = 'none';
        chipSection.style.display = 'block';

        currentBet = 0;
        updateBetDisplay();

        if (totalChips <= 0) {
            setTimeout(() => { bankruptModal.style.display = 'flex'; }, 1000);
        }
    }

    // --- 描画ロジック ---
    function renderPlayerHandsLayout() {
        playerHandsContainer.innerHTML = '';
        playerHands.forEach((_, idx) => {
            const handDiv = document.createElement('div');
            handDiv.className = `hand-container ${idx === activeHandIndex && playerHands.length > 1 ? 'active' : ''}`;
            handDiv.id = `hand-${idx}`;
            handDiv.innerHTML = `
                <div class="area-label">
                    <span>PLAYER ${playerHands.length > 1 ? idx + 1 : ''}</span>
                    <span class="hand-score" id="playerScore-${idx}">-</span>
                </div>
                <div class="cards-wrapper" id="playerCards-${idx}"></div>
                <div class="hand-bet-tag" id="handBet-${idx}">BET: ${handBets[idx]}</div>
            `;
            playerHandsContainer.appendChild(handDiv);
        });
    }

    function renderBoard() {
        // ディーラー描画
        dealerCardsEl.innerHTML = '';
        dealerHand.forEach(card => dealerCardsEl.appendChild(createCardElement(card)));
        dealerScoreEl.textContent = dealerHand.some(c => c.isFaceDown) ? '?' : calculateScore(dealerHand);

        // プレイヤー描画
        playerHands.forEach((hand, idx) => {
            const cardsEl = document.getElementById(`playerCards-${idx}`);
            const scoreEl = document.getElementById(`playerScore-${idx}`);
            if (cardsEl && scoreEl) {
                cardsEl.innerHTML = '';
                hand.forEach(card => cardsEl.appendChild(createCardElement(card)));
                scoreEl.textContent = calculateScore(hand);
            }
        });
    }

    function createCardElement(card) {
        const el = document.createElement('div');
        if (card.isFaceDown) {
            el.className = 'card face-down';
        } else {
            el.className = `card ${card.color}`;
            el.innerHTML = `
                <div class="card-top">${card.display}<br>${card.suit}</div>
                <div class="card-suit">${card.suit}</div>
                <div class="card-bottom">${card.display}<br>${card.suit}</div>
            `;
        }
        return el;
    }

    function updateActionButtons() {
        const currentHand = playerHands[activeHandIndex];
        const canAfford = totalChips >= handBets[activeHandIndex];

        // ダブルダウン: 2枚の時のみ
        btnDouble.disabled = currentHand.length !== 2 || !canAfford;

        // スプリット: 2枚で同じ数字の時のみ
        btnSplit.disabled = !(currentHand.length === 2 && currentHand[0].value === currentHand[1].value && canAfford);
    }

    function showPopupScore(diff) {
        if (diff === 0) return;
        const container = document.getElementById('popupContainer');
        const popup = document.createElement('div');
        popup.className = `popup-score ${diff > 0 ? 'plus' : 'minus'}`;
        popup.textContent = `${diff > 0 ? '+' : ''}${diff}`;
        container.appendChild(popup);

        setTimeout(() => popup.remove(), 1200);
    }

    // --- リセット (破産時) ---
    document.getElementById('btnResetGame').addEventListener('click', () => {
        totalChips = 1000;
        gameCount = 0;
        currentBet = 0;
        totalChipsEl.textContent = totalChips;
        gameCountEl.textContent = 0;
        bankruptModal.style.display = 'none';
        resultText.textContent = "ベット額を選んで DEAL を押してください";
        updateBetDisplay();
    });

    // --- キーボードショートカット ---
    window.addEventListener('keydown', (e) => {
        if (e.code === 'Space') {
            e.preventDefault();
            if (!isPlaying && currentBet > 0) startGame();
            else if (isPlaying) hit();
        } else if (e.code === 'KeyS' && isPlaying) {
            stand();
        } else if (e.code === 'KeyD' && isPlaying && !btnDouble.disabled) {
            doubleDown();
        }
    });
});
