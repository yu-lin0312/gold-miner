window.GoldGame = window.GoldGame || {};

(function (ns) {
  const {
    CONFIG,
    SHOP_ITEMS,
    REWARD_COUPONS,
    getLevelTarget,
    getLevelDuration,
    generateLevelItems,
    updateItems,
    drawItem,
    Cart,
  } = ns;

  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');

  // HUD 與 UI 元件
  const hudLevel = document.getElementById('hud-level');
  const hudMoney = document.getElementById('hud-money');
  const hudTarget = document.getElementById('hud-target');
  const hudTime = document.getElementById('hud-time');
  const hudBombs = document.getElementById('hud-bombs');
  const hudTokens = document.getElementById('hud-tokens');
  const btnBomb = document.getElementById('btn-bomb');
  const btnCoupons = document.getElementById('btn-coupons');
  const couponBadge = document.getElementById('coupon-badge');

  const overlayStart = document.getElementById('overlay-start');
  const overlayShop = document.getElementById('overlay-shop');
  const overlayGameOver = document.getElementById('overlay-gameover');
  const overlayStory = document.getElementById('overlay-story');
  const overlayVictory = document.getElementById('overlay-victory');
  const overlayCoupons = document.getElementById('overlay-coupons');

  const shopMoneyEl = document.getElementById('shop-money');
  const shopTokensEl = document.getElementById('shop-tokens');
  const shopItemsEl = document.getElementById('shop-items');
  const btnSpin = document.getElementById('btn-spin');
  const slotReel1 = document.getElementById('slot-reel-1');
  const slotReel2 = document.getElementById('slot-reel-2');
  const slotReel3 = document.getElementById('slot-reel-3');
  const slotResultEl = document.getElementById('slot-result');
  const gameOverLevelEl = document.getElementById('gameover-level');
  const gameOverMoneyEl = document.getElementById('gameover-money');
  const storyTitleEl = document.getElementById('story-title');
  const storyTextEl = document.getElementById('story-text');
  const victoryMoneyEl = document.getElementById('victory-money');

  const btnStart1p = document.getElementById('btn-start-1p');
  const btnStart2p = document.getElementById('btn-start-2p');
  const btnNextLevel = document.getElementById('btn-next-level');
  const btnRestart = document.getElementById('btn-restart');
  const btnStoryGo = document.getElementById('btn-story-go');
  const btnEndless = document.getElementById('btn-endless');
  const btnVictoryRestart = document.getElementById('btn-victory-restart');
  const totalWealthEl = document.getElementById('total-wealth');
  const bestSingleRunEl = document.getElementById('best-single-run');
  const couponListEl = document.getElementById('coupon-list');
  const btnCloseCoupons = document.getElementById('btn-close-coupons');
  const touchControls = document.querySelector('.touch-controls');
  const btnLeft = document.getElementById('btn-left');
  const btnRight = document.getElementById('btn-right');
  const btnGrab = document.getElementById('btn-grab');

  const STORY_CHAPTERS = {
    1: {
      title: '第一章：澳洲荒野',
      text: '老礦工：「百年老礦場快被黑心財團收購了！趁現在先從澳洲荒野把金塊通通挖起來，湊足旅費去下一站！」',
    },
    4: {
      title: '第二章：夏威夷海灘',
      text: '老礦工：「太好了，船票錢已經賺到！聽說夏威夷海島地底埋著傳說中的藍鑽，這次一定要滿載而歸！」',
    },
    7: {
      title: '第三章：賭城維加斯',
      text: '老礦工：「最後一關卡來到維加斯！只要撐過第 9 關賺滿資金，就能徹底贖回我們的百年老礦場，衝啊！」',
    },
  };

  const REWARD_STORAGE_KEY = 'gold_miner_rewards_v1';

  /**
   * 讀取跨局累積財富、單局最高紀錄與兌換紀錄
   * @returns {{totalWealth: number, bestSingleRun: number, redeemed: Record<string, string>}}
   */
  function loadRewardData() {
    try {
      const raw = localStorage.getItem(REWARD_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          totalWealth: Number(parsed.totalWealth) || 0,
          bestSingleRun: Number(parsed.bestSingleRun) || 0,
          redeemed: parsed.redeemed && typeof parsed.redeemed === 'object' ? parsed.redeemed : {},
        };
      }
    } catch {
      // 忽略瀏覽器隱私模式或讀取錯誤
    }
    return { totalWealth: 0, bestSingleRun: 0, redeemed: {} };
  }

  function saveRewardData(data) {
    try {
      localStorage.setItem(REWARD_STORAGE_KEY, JSON.stringify(data));
    } catch {
      // 忽略寫入失敗
    }
  }

  const rewardData = loadRewardData();
  let phaseBeforeCoupons = null;

  /**
   * 遊戲狀態物件
   */
  const state = {
    phase: 'start', // 'start' | 'story' | 'playing' | 'shop' | 'gameover' | 'victory'
    storyCompleted: false,
    playerCount: 1,
    level: 1,
    money: 0,
    levelStartMoney: 0,
    target: getLevelTarget(1, 1),
    timeLeft: CONFIG.LEVEL_DURATION,
    bombs: 1,
    tokens: 0,
    hasStrength: false,
    hasClover: false,
    hasRockBook: false,
    hasFreeze: false,
    hasDiamondRadar: false,
    boughtThisShop: {
      strength: false,
      clover: false,
      rock_book: false,
      freeze: false,
      diamond_radar: false,
    },
    isSpinning: false,
    items: [],
    floatingTexts: [],
    explosions: [],
    particles: [],
    bgPebbles: [],
    elapsedTime: 0,
    cheatMode: false,
    combo: 0,
    carts: [],
    moveInputs: [
      { left: false, right: false },
      { left: false, right: false },
    ],
    lastTimestamp: 0,
  };

  /**
   * 依玩家人數建立礦車
   * @param {number} playerCount
   * @returns {Array<Cart>}
   */
  function createCarts(playerCount) {
    if (playerCount === 2) {
      return [
        new Cart({
          startX: CONFIG.CANVAS_WIDTH * 0.3,
          bodyColor: '#b54434',
          strokeColor: '#5c1f16',
          label: '1P',
        }),
        new Cart({
          startX: CONFIG.CANVAS_WIDTH * 0.7,
          bodyColor: '#3c6e91',
          strokeColor: '#1f3b4f',
          label: '2P',
        }),
      ];
    }
    return [new Cart()];
  }

  state.carts = createCarts(1);

  /**
   * 初始化新遊戲（從第 1 關開始）
   * @param {number} [playerCount]
   */
  function startNewGame(playerCount) {
    if (playerCount === 1 || playerCount === 2) {
      state.playerCount = playerCount;
    }
    state.carts = createCarts(state.playerCount);
    touchControls.style.display = state.playerCount === 2 ? 'none' : 'flex';

    state.level = 1;
    state.money = 0;
    state.bombs = state.playerCount === 2 ? 2 : 1;
    state.tokens = 0;
    state.hasStrength = false;
    state.hasClover = false;
    state.hasRockBook = false;
    state.hasFreeze = false;
    state.hasDiamondRadar = false;
    state.storyCompleted = false;
    startLevel(1);
  }

  /**
   * 產生背景固定地底紋理（鵝卵石與土塊）
   */
  function generateBackgroundDetails() {
    const pebbles = [];
    for (let i = 0; i < 48; i++) {
      pebbles.push({
        x: Math.random() * CONFIG.CANVAS_WIDTH,
        y: CONFIG.GROUND_Y + 24 + Math.random() * (CONFIG.CANVAS_HEIGHT - CONFIG.GROUND_Y - 36),
        r: 2 + Math.random() * 5,
        color: Math.random() < 0.5 ? 'rgba(35, 22, 12, 0.32)' : 'rgba(130, 96, 68, 0.22)',
      });
    }
    return pebbles;
  }

  /**
   * 開始指定關卡
   * @param {number} level
   */
  function startLevel(level) {
    state.level = level;
    state.levelStartMoney = state.money;
    state.target = getLevelTarget(level, state.playerCount);
    state.timeLeft = getLevelDuration(level);
    state.items = generateLevelItems(level, state.playerCount, state.hasDiamondRadar);
    state.floatingTexts = [];
    state.explosions = [];
    state.particles = [];
    state.bgPebbles = generateBackgroundDetails();
    state.combo = 0;
    clearMoveInputs();
    for (const c of state.carts) {
      c.reset(level);
    }

    state.phase = 'playing';
    hideAllOverlays();
    updateHud();

    if (STORY_CHAPTERS[level]) {
      state.phase = 'story';
      storyTitleEl.textContent = STORY_CHAPTERS[level].title;
      storyTextEl.textContent = STORY_CHAPTERS[level].text;
      overlayStory.classList.remove('hidden');
      return;
    }

    announceLevelStart(level);
  }

  /**
   * 顯示關卡開頭的地區與進化提示
   * @param {number} level
   */
  function announceLevelStart(level) {
    if (level === 3 || level === 6 || level === 9) {
      const evoNames = {
        3: '鋼鐵探照礦車',
        6: '渦輪黃金戰車',
        9: '維加斯傳說大亨',
      };
      addFloatingText(
        CONFIG.CANVAS_WIDTH / 2,
        CONFIG.GROUND_Y + 42,
        `主人翁進化：${evoNames[level]}!`,
        '#ffe066'
      );
      for (const c of state.carts) {
        spawnParticles(c.x, c.y - 10, '#ffe066', 14, 110);
      }
    }

    if (level % 3 === 0) {
      addFloatingText(CONFIG.CANVAS_WIDTH / 2, CONFIG.GROUND_Y + 70, '獎勵關卡：鑽石狂歡!', '#63d2ff');
    } else if (getThemeIndex(level) === 1) {
      addFloatingText(CONFIG.CANVAS_WIDTH / 2, CONFIG.GROUND_Y + 70, '夏威夷海灘', '#ffe066');
    } else if (getThemeIndex(level) === 2) {
      addFloatingText(CONFIG.CANVAS_WIDTH / 2, CONFIG.GROUND_Y + 70, '賭城維加斯', '#63d2ff');
    } else {
      addFloatingText(CONFIG.CANVAS_WIDTH / 2, CONFIG.GROUND_Y + 70, '澳洲荒野礦區', '#ffe066');
    }
  }

  /**
   * 依關卡取得地區主題索引（0: 澳洲, 1: 夏威夷, 2: 維加斯）
   * @param {number} level
   * @returns {number}
   */
  function getThemeIndex(level) {
    if (level <= 3) return 0;
    if (level <= 6) return 1;
    if (level <= 9) return 2;
    return (level - 1) % 3;
  }

  function clearMoveInputs() {
    for (const input of state.moveInputs) {
      input.left = false;
      input.right = false;
    }
  }

  function hideAllOverlays() {
    overlayStart.classList.add('hidden');
    overlayShop.classList.add('hidden');
    overlayGameOver.classList.add('hidden');
    overlayStory.classList.add('hidden');
    overlayVictory.classList.add('hidden');
  }

  /**
   * 更新頂部狀態列
   */
  function updateHud() {
    hudLevel.textContent = state.cheatMode ? `${state.level} ★` : String(state.level);
    hudMoney.textContent = `$${state.money}`;
    hudTarget.textContent = `$${state.target}`;
    const secondsLeft = Math.max(0, Math.ceil(state.timeLeft));
    hudTime.textContent = String(secondsLeft);
    hudTime.classList.toggle('danger', state.phase === 'playing' && secondsLeft <= 10);
    hudBombs.textContent = String(state.bombs);
    hudTokens.textContent = String(state.tokens);

    const hasGrabbingCart = state.carts.some(
      (c) => c.hookState === 'retract' && c.grabbedItem !== null
    );
    const canUseBomb =
      state.phase === 'playing' &&
      state.bombs > 0 &&
      hasGrabbingCart;
    btnBomb.disabled = !canUseBomb;

    const unclaimedCount = REWARD_COUPONS.filter((c) => {
      const val = c.mode === 'single' ? rewardData.bestSingleRun : rewardData.totalWealth;
      return val >= c.threshold && !rewardData.redeemed[c.id];
    }).length;
    couponBadge.textContent = String(unclaimedCount);
    couponBadge.classList.toggle('hidden', unclaimedCount === 0);
  }

  /**
   * 累加金錢並檢查是否刷新單局最高紀錄（作弊模式不計入）
   * @param {number} amount
   */
  function addEarnedMoney(amount) {
    state.money += amount;
    if (state.cheatMode || amount <= 0) return;

    if (state.money > rewardData.bestSingleRun) {
      const prevBest = rewardData.bestSingleRun;
      rewardData.bestSingleRun = state.money;
      saveRewardData(rewardData);

      for (const coupon of REWARD_COUPONS) {
        if (
          coupon.mode === 'single' &&
          prevBest < coupon.threshold &&
          rewardData.bestSingleRun >= coupon.threshold
        ) {
          addFloatingText(
            CONFIG.CANVAS_WIDTH / 2,
            CONFIG.GROUND_Y + 95,
            `解鎖兌換券：${coupon.title}!`,
            '#ff8787'
          );
        }
      }
    }
  }

  /**
   * 只有當關成功過關時，才把本關淨賺金額存入累積財富（防刷關）
   */
  function recordLevelClearWealth() {
    if (state.cheatMode) return;
    const earnedThisLevel = Math.max(0, state.money - state.levelStartMoney);
    if (earnedThisLevel <= 0) return;

    const prevWealth = rewardData.totalWealth;
    rewardData.totalWealth += earnedThisLevel;
    saveRewardData(rewardData);

    for (const coupon of REWARD_COUPONS) {
      if (
        coupon.mode === 'cumulative' &&
        prevWealth < coupon.threshold &&
        rewardData.totalWealth >= coupon.threshold
      ) {
        addFloatingText(
          CONFIG.CANVAS_WIDTH / 2,
          CONFIG.GROUND_Y + 95,
          `解鎖兌換券：${coupon.title}!`,
          '#ff8787'
        );
      }
    }
    updateHud();
  }

  /**
   * 開啟實體兌換券視窗（遊玩中自動暫停）
   */
  function openCoupons() {
    if (state.phase === 'coupons') return;
    phaseBeforeCoupons = state.phase;
    if (state.phase === 'playing') {
      state.phase = 'coupons';
      clearMoveInputs();
    }
    renderCoupons();
    overlayCoupons.classList.remove('hidden');
  }

  function closeCoupons() {
    overlayCoupons.classList.add('hidden');
    if (phaseBeforeCoupons) {
      state.phase = phaseBeforeCoupons;
      phaseBeforeCoupons = null;
    }
  }

  function renderCoupons() {
    totalWealthEl.textContent = `$${rewardData.totalWealth.toLocaleString()}`;
    bestSingleRunEl.textContent = `$${rewardData.bestSingleRun.toLocaleString()}`;
    couponListEl.innerHTML = '';

    for (const coupon of REWARD_COUPONS) {
      const currentVal =
        coupon.mode === 'single' ? rewardData.bestSingleRun : rewardData.totalWealth;
      const unlocked = currentVal >= coupon.threshold;
      const redeemedAt = rewardData.redeemed[coupon.id];

      const card = document.createElement('div');
      card.className = `coupon-card${unlocked ? ' unlocked' : ''}`;

      const info = document.createElement('div');
      info.className = 'coupon-info';
      const title = document.createElement('h3');
      const modeTag = coupon.mode === 'single' ? '單局達標' : '過關累積';
      title.textContent = `${coupon.title}（${modeTag} $${coupon.threshold.toLocaleString()}）`;
      const desc = document.createElement('p');
      desc.textContent = coupon.description;
      const prog = document.createElement('div');
      prog.className = 'coupon-progress';

      if (redeemedAt) {
        prog.textContent = `已於 ${redeemedAt} 兌換`;
      } else if (unlocked) {
        prog.textContent = '已達成！可隨時兌換';
      } else {
        const remaining = coupon.threshold - currentVal;
        prog.textContent = `還差 $${remaining.toLocaleString()}`;
      }

      info.appendChild(title);
      info.appendChild(desc);
      info.appendChild(prog);
      card.appendChild(info);

      if (redeemedAt) {
        const status = document.createElement('span');
        status.className = 'coupon-status';
        status.textContent = '已兌換';
        card.appendChild(status);
      } else {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn-buy';
        btn.textContent = unlocked ? '立即兌換' : '未解鎖';
        btn.disabled = !unlocked;
        btn.addEventListener('click', () => {
          if (!unlocked || rewardData.redeemed[coupon.id]) return;
          if (!window.confirm(`確定要現在兌換「${coupon.title}」嗎？兌換後請給對方看或截圖留念！`)) {
            return;
          }
          const now = new Date();
          rewardData.redeemed[coupon.id] = `${now.getFullYear()}/${now.getMonth() + 1}/${now.getDate()}`;
          saveRewardData(rewardData);
          updateHud();
          renderCoupons();
        });
        card.appendChild(btn);
      }

      couponListEl.appendChild(card);
    }
  }

  /**
   * 新增飄浮提示文字
   * @param {number} x
   * @param {number} y
   * @param {string} text
   * @param {string} color
   */
  function addFloatingText(x, y, text, color) {
    state.floatingTexts.push({
      x,
      y,
      text,
      color,
      life: 1.1,
      maxLife: 1.1,
    });
  }

  /**
   * 產生爆炸或慶祝粒子
   * @param {number} x
   * @param {number} y
   * @param {string} color
   * @param {number} count
   * @param {number} speed
   */
  function spawnParticles(x, y, color, count, speed) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const spd = speed * (0.4 + Math.random() * 0.8);
      const life = 0.35 + Math.random() * 0.35;
      state.particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        size: 2 + Math.random() * 3,
        color,
        life,
        maxLife: life,
      });
    }
  }

  /**
   * 切換作弊模式（隱藏後門）
   */
  function toggleCheatMode() {
    state.cheatMode = !state.cheatMode;
    if (state.cheatMode) {
      state.bombs = 99;
      state.money += 2000;
      if (state.phase === 'playing') {
        state.timeLeft = Math.max(state.timeLeft, 99);
      }
      addFloatingText(CONFIG.CANVAS_WIDTH / 2, CONFIG.GROUND_Y + 60, '超強作弊模式已開啟!', '#ffe066');
    } else {
      addFloatingText(CONFIG.CANVAS_WIDTH / 2, CONFIG.GROUND_Y + 60, '作弊模式已關閉', '#ced4da');
    }
    updateHud();
  }

  /**
   * 空鉤收回時中斷連擊
   */
  function handleMiss() {
    state.combo = 0;
  }

  /**
   * 處理拉回物品後的獎勵結算
   * @param {Object} item
   * @param {Cart} sourceCart
   */
  function handleCollectItem(item, sourceCart) {
    const tipX = sourceCart.x;
    const tipY = sourceCart.y + 30;
    spawnParticles(tipX, tipY, item.type === 'diamond' ? '#63d2ff' : '#f6c445', 8, 95);

    const isTrash =
      item.type === 'rock_large' ||
      item.type === 'rock_small' ||
      item.type === 'mole' ||
      item.type === 'fossil';
    if (isTrash) {
      state.combo = 0;
    } else {
      state.combo += 1;
    }

    const comboMult = state.combo >= 2 ? 1 + 0.1 * Math.min(5, state.combo - 1) : 1;
    const comboTag = state.combo >= 2 ? ` (${state.combo}連擊!)` : '';

    if (item.type === 'hourglass') {
      state.timeLeft += 8;
      addEarnedMoney(item.value);
      addFloatingText(tipX, tipY, `時間 +8秒!${comboTag}`, '#66d9e8');
    } else if (item.type === 'token') {
      state.tokens += 1;
      const earned = Math.round(item.value * comboMult);
      addEarnedMoney(earned);
      addFloatingText(tipX, tipY, `+$${earned} 代幣+1${comboTag}`, '#e9ecef');
    } else if (item.type === 'bag') {
      const roll = Math.random();
      if (state.hasClover && roll < 0.45) {
        const bonus = Math.round((500 + Math.floor(Math.random() * 4) * 100) * comboMult);
        addEarnedMoney(bonus);
        addFloatingText(tipX, tipY, `+$${bonus}${comboTag}`, '#63d2ff');
      } else if (roll < 0.25) {
        state.bombs += 1;
        addFloatingText(tipX, tipY, `炸彈 +1${comboTag}`, '#ff8c42');
      } else if (roll < 0.45 && !state.hasStrength) {
        state.hasStrength = true;
        addFloatingText(tipX, tipY, `力量提升!${comboTag}`, '#8ce99a');
      } else {
        const bonus = Math.round((150 + Math.floor(Math.random() * 6) * 50) * comboMult);
        addEarnedMoney(bonus);
        addFloatingText(tipX, tipY, `+$${bonus}${comboTag}`, '#f6c445');
      }
    } else {
      let baseVal = item.value;
      if (state.hasRockBook && (item.type === 'rock_large' || item.type === 'rock_small')) {
        baseVal *= 4;
      }
      const earned = Math.round(baseVal * comboMult);
      addEarnedMoney(earned);
      addFloatingText(tipX, tipY, `+$${earned}${comboTag}`, '#f6c445');
    }

    updateHud();
  }

  /**
   * 鉤爪碰到 TNT 炸藥桶時引爆周圍物品（含連鎖引爆）
   * @param {Object} tntItem
   */
  function handleTntExplosion(tntItem) {
    state.combo = 0;
    const queue = [tntItem];
    const blastRadius = 135;

    while (queue.length > 0) {
      const current = queue.shift();
      state.explosions.push({
        x: current.x,
        y: current.y,
        radius: 18,
        life: 0.45,
        maxLife: 0.45,
      });
      spawnParticles(current.x, current.y, '#ff6b2b', 22, 210);
      spawnParticles(current.x, current.y, '#ffe066', 12, 150);

      for (let i = state.items.length - 1; i >= 0; i--) {
        const target = state.items[i];
        const dx = target.x - current.x;
        const dy = target.y - current.y;
        if (dx * dx + dy * dy <= blastRadius * blastRadius) {
          state.items.splice(i, 1);
          if (target.type === 'tnt') {
            queue.push(target);
          }
        }
      }
    }
    addFloatingText(tntItem.x, tntItem.y - 10, 'BOOM!', '#ff6b2b');
    updateHud();
  }

  /**
   * 鉤爪碰到帶刺黑鐵球時扣錢並暈眩
   * @param {Object} spikeItem
   */
  function handleSpikeHit(spikeItem) {
    state.combo = 0;
    state.money = Math.max(0, state.money - 150);
    spawnParticles(spikeItem.x, spikeItem.y, '#fa5252', 14, 150);
    spawnParticles(spikeItem.x, spikeItem.y, '#495057', 10, 120);
    addFloatingText(spikeItem.x, spikeItem.y - 10, '-$150 暈眩!', '#ff6b6b');
    updateHud();
  }

  /**
   * 觸發炸彈炸毀指定礦車（或任一正在拉回物品的礦車）抓到的物品
   * @param {number} [cartIndex]
   */
  function triggerBomb(cartIndex) {
    if (state.phase !== 'playing' || state.bombs <= 0) return;

    const targetCarts =
      typeof cartIndex === 'number' ? [state.carts[cartIndex]] : state.carts;

    for (const c of targetCarts) {
      if (!c) continue;
      const boomPos = c.detonateGrabbed();
      if (boomPos) {
        state.bombs -= 1;
        state.explosions.push({
          x: boomPos.x,
          y: boomPos.y,
          radius: 10,
          life: 0.35,
          maxLife: 0.35,
        });
        spawnParticles(boomPos.x, boomPos.y, '#ff922b', 16, 170);
        spawnParticles(boomPos.x, boomPos.y, '#ffe066', 8, 120);
        updateHud();
        return;
      }
    }
  }

  /**
   * 關卡時間結束時的結算
   */
  function handleTimeUp() {
    if (state.money >= state.target) {
      recordLevelClearWealth();
      if (state.level === 9 && !state.storyCompleted) {
        state.storyCompleted = true;
        state.phase = 'victory';
        victoryMoneyEl.textContent = `$${state.money}`;
        overlayVictory.classList.remove('hidden');
        return;
      }
      openShop();
    } else {
      state.phase = 'gameover';
      gameOverLevelEl.textContent = String(state.level);
      gameOverMoneyEl.textContent = `$${state.money}`;
      overlayGameOver.classList.remove('hidden');
    }
  }

  /**
   * 開啟過關商店
   */
  function openShop() {
    state.phase = 'shop';
    // 單關型道具進商店後重置，供下一關重新購買
    state.hasStrength = false;
    state.hasClover = false;
    state.hasRockBook = false;
    state.hasFreeze = false;
    state.hasDiamondRadar = false;
    state.boughtThisShop = {
      strength: false,
      clover: false,
      rock_book: false,
      freeze: false,
      diamond_radar: false,
    };
    slotResultEl.textContent = '';

    renderShop();
    overlayShop.classList.remove('hidden');
  }

  /**
   * 商店拉霸機抽獎
   */
  function spinSlotMachine() {
    if (state.isSpinning || state.tokens < 1) return;
    state.tokens -= 1;
    state.isSpinning = true;
    slotResultEl.textContent = '轉動中...';
    updateHud();
    renderShop();

    const symbols = ['7', '金', '鑽', '炸'];
    let ticks = 0;
    const timer = setInterval(() => {
      slotReel1.textContent = symbols[Math.floor(Math.random() * symbols.length)];
      slotReel2.textContent = symbols[Math.floor(Math.random() * symbols.length)];
      slotReel3.textContent = symbols[Math.floor(Math.random() * symbols.length)];
      ticks += 1;

      if (ticks >= 12) {
        clearInterval(timer);
        const r1 = slotReel1.textContent;
        const r2 = slotReel2.textContent;
        const r3 = slotReel3.textContent;

        if (r1 === r2 && r2 === r3) {
          if (r1 === '炸') {
            state.bombs += 3;
            slotResultEl.textContent = '大獎：炸彈 +3!';
          } else {
            const prize = r1 === '7' ? 800 : 500;
            addEarnedMoney(prize);
            slotResultEl.textContent = `大獎：+$${prize}!`;
          }
        } else if (r1 === r2 || r2 === r3 || r1 === r3) {
          addEarnedMoney(200);
          slotResultEl.textContent = '中獎：+$200!';
        } else {
          addEarnedMoney(50);
          slotResultEl.textContent = '安慰獎：+$50';
        }

        state.isSpinning = false;
        updateHud();
        renderShop();
      }
    }, 60);
  }

  /**
   * 繪製商店道具清單
   */
  function renderShop() {
    shopMoneyEl.textContent = `$${state.money}`;
    shopTokensEl.textContent = String(state.tokens);
    btnSpin.disabled = state.isSpinning || state.tokens < 1;
    shopItemsEl.innerHTML = '';

    for (const item of SHOP_ITEMS) {
      const price = item.basePrice + (state.level - 1) * 30;
      const alreadyBought =
        (item.id === 'strength' && state.boughtThisShop.strength) ||
        (item.id === 'clover' && state.boughtThisShop.clover) ||
        (item.id === 'rock_book' && state.boughtThisShop.rock_book) ||
        (item.id === 'freeze' && state.boughtThisShop.freeze) ||
        (item.id === 'diamond_radar' && state.boughtThisShop.diamond_radar);

      const row = document.createElement('div');
      row.className = 'shop-row';

      const info = document.createElement('div');
      info.className = 'shop-info';

      const title = document.createElement('h3');
      title.textContent = `${item.name}（$${price}）`;
      const desc = document.createElement('p');
      desc.textContent = item.description;
      info.appendChild(title);
      info.appendChild(desc);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn-buy';
      btn.textContent = alreadyBought ? '已購買' : '購買';
      btn.disabled = alreadyBought || state.money < price;

      btn.addEventListener('click', () => {
        if (state.money < price || alreadyBought) return;
        state.money -= price;
        if (item.id === 'bomb') {
          state.bombs += 1;
        } else if (item.id === 'strength') {
          state.hasStrength = true;
          state.boughtThisShop.strength = true;
        } else if (item.id === 'clover') {
          state.hasClover = true;
          state.boughtThisShop.clover = true;
        } else if (item.id === 'rock_book') {
          state.hasRockBook = true;
          state.boughtThisShop.rock_book = true;
        } else if (item.id === 'freeze') {
          state.hasFreeze = true;
          state.boughtThisShop.freeze = true;
        } else if (item.id === 'diamond_radar') {
          state.hasDiamondRadar = true;
          state.boughtThisShop.diamond_radar = true;
        }
        updateHud();
        renderShop();
      });

      row.appendChild(info);
      row.appendChild(btn);
      shopItemsEl.appendChild(row);
    }
  }

  /**
   * 更新單幀邏輯
   * @param {number} dt
   */
  function update(dt) {
    state.elapsedTime += dt;
    if (state.phase !== 'playing') return;

    state.timeLeft -= dt;
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      updateHud();
      handleTimeUp();
      return;
    }

    updateItems(dt, state.items, state.hasFreeze);

    for (let i = 0; i < state.carts.length; i++) {
      const c = state.carts[i];
      c.update(
        dt,
        state.moveInputs[i],
        state.items,
        state.hasStrength,
        (item) => handleCollectItem(item, c),
        state.cheatMode,
        handleMiss,
        handleTntExplosion,
        handleSpikeHit
      );

      // 拉回高價值物品或處於階段 4（維加斯傳說大亨）時冒出閃光星塵
      if (
        c.hookState === 'retract' &&
        c.grabbedItem &&
        (c.tier >= 4 ||
          c.grabbedItem.type === 'diamond' ||
          c.grabbedItem.type === 'gold_large' ||
          c.grabbedItem.type === 'gold_medium') &&
        Math.random() < (c.tier >= 4 ? 0.4 : 0.25)
      ) {
        const pColor = c.grabbedItem.type === 'diamond' ? '#a5f3fc' : '#ffe066';
        spawnParticles(c.grabbedItem.x, c.grabbedItem.y, pColor, 1, 35);
      }
    }

    // 更新飄浮文字
    for (let i = state.floatingTexts.length - 1; i >= 0; i--) {
      const ft = state.floatingTexts[i];
      ft.y -= 35 * dt;
      ft.life -= dt;
      if (ft.life <= 0) state.floatingTexts.splice(i, 1);
    }

    // 更新爆炸效果
    for (let i = state.explosions.length - 1; i >= 0; i--) {
      const ex = state.explosions[i];
      ex.radius += 180 * dt;
      ex.life -= dt;
      if (ex.life <= 0) state.explosions.splice(i, 1);
    }

    // 更新粒子
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 90 * dt;
      p.life -= dt;
      if (p.life <= 0) state.particles.splice(i, 1);
    }

    updateHud();
  }

  /**
   * 繪製整體遊戲畫面
   */
  function render() {
    const w = CONFIG.CANVAS_WIDTH;
    const h = CONFIG.CANVAS_HEIGHT;
    const groundY = CONFIG.GROUND_Y;

    // 依關卡切換地區主題背景（0: 澳洲荒野, 1: 夏威夷海灘, 2: 維加斯夜景）
    drawThemeSky(ctx, w, groundY, getThemeIndex(state.level), state.elapsedTime);

    // 下方地底土層（優先使用卡通土層背景圖）
    const soilBg = ns.getSprite ? ns.getSprite('bg_soil') : null;
    if (soilBg) {
      ctx.drawImage(soilBg, 0, groundY, w, h - groundY);
    } else {
      ctx.fillStyle = '#5c3c24';
      ctx.fillRect(0, groundY, w, h - groundY);
      ctx.fillStyle = '#4d311c';
      ctx.fillRect(0, groundY + 165, w, h - groundY - 165);
      ctx.fillStyle = '#3f2716';
      ctx.fillRect(0, groundY + 330, w, h - groundY - 330);

      // 地底鵝卵石與土塊紋理
      for (const p of state.bgPebbles) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.fill();
      }
    }

    // 地表木頭橫樑軌道（粗黑描邊卡通風格）
    ctx.fillStyle = '#a87143';
    ctx.fillRect(0, groundY - 4, w, 14);
    ctx.strokeStyle = '#1b1410';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, groundY - 4);
    ctx.lineTo(w, groundY - 4);
    ctx.moveTo(0, groundY + 10);
    ctx.lineTo(w, groundY + 10);
    ctx.stroke();

    // 軌道小鐵條
    ctx.fillStyle = '#9aa5b1';
    ctx.fillRect(0, groundY - 7, w, 3);

    // 地底物品
    for (const item of state.items) {
      drawItem(ctx, item, state.elapsedTime, state.hasFreeze);
    }

    // 礦車與鉤爪
    for (const c of state.carts) {
      c.draw(ctx, state.elapsedTime);
    }

    // 粒子特效
    for (const p of state.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 爆炸特效
    for (const ex of state.explosions) {
      const alpha = ex.life / ex.maxLife;
      ctx.beginPath();
      ctx.arc(ex.x, ex.y, ex.radius, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 140, 50, ${alpha * 0.7})`;
      ctx.fill();
    }

    // 飄浮得分文字
    for (const ft of state.floatingTexts) {
      const alpha = ft.life / ft.maxLife;
      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }
  }

  /**
   * 繪製不同地區主題的上方背景
   */
  function drawThemeSky(ctx, w, groundY, themeIndex, elapsedTime) {
    if (themeIndex === 1) {
      // 夏威夷海灘（卡通向量精繪）
      ctx.fillStyle = '#8ce0ff';
      ctx.fillRect(0, 0, w, groundY);

      // 卡通雲朵（粗黑描邊）
      drawCartoonCloud(ctx, 110, 32, 0.9);
      drawCartoonCloud(ctx, 430, 24, 0.75);
      drawCartoonCloud(ctx, 730, 34, 1.0);

      // 海平面與海浪
      ctx.fillStyle = '#339af0';
      ctx.fillRect(0, groundY - 28, w, 28);
      ctx.strokeStyle = '#1b1410';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, groundY - 28);
      ctx.lineTo(w, groundY - 28);
      ctx.stroke();

      // 沙灘小島與雙側椰子樹
      drawPalmIsland(ctx, 160, groundY);
      drawPalmIsland(ctx, 760, groundY);
    } else if (themeIndex === 2) {
      // 維加斯夜景
      const vegasBg = ns.getSprite ? ns.getSprite('bg_vegas') : null;
      if (vegasBg) {
        ctx.drawImage(vegasBg, 0, 0, w, groundY);
        return;
      }
      ctx.fillStyle = '#222042';
      ctx.fillRect(0, 0, w, groundY);
      const buildings = [
        [40, 52, 46],
        [95, 68, 38],
        [210, 48, 54],
        [330, 62, 44],
        [520, 56, 52],
        [640, 74, 42],
        [760, 50, 56],
      ];
      ctx.fillStyle = '#312e59';
      for (const [bx, bh, bw] of buildings) {
        ctx.fillRect(bx, groundY - bh, bw, bh);
      }
      for (let i = 0; i < 12; i++) {
        const blink = Math.sin(elapsedTime * 4 + i) > 0;
        ctx.fillStyle = blink ? '#ff6b6b' : '#ffd43b';
        ctx.fillRect(55 + i * 72, 22 + (i % 3) * 14, 4, 4);
      }
    } else {
      // 澳洲荒野
      const ausBg = ns.getSprite ? ns.getSprite('bg_australia') : null;
      if (ausBg) {
        ctx.drawImage(ausBg, 0, 0, w, groundY);
        return;
      }
      ctx.fillStyle = '#edd287';
      ctx.fillRect(0, 0, w, groundY);
      ctx.fillStyle = '#d18e54';
      ctx.beginPath();
      ctx.moveTo(0, groundY);
      ctx.lineTo(140, 48);
      ctx.lineTo(310, groundY);
      ctx.lineTo(520, 40);
      ctx.lineTo(720, groundY);
      ctx.lineTo(860, 54);
      ctx.lineTo(w, groundY);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawCartoonCloud(ctx, cx, cy, scale) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#1b1410';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(-14, 4, 10, Math.PI * 0.5, Math.PI * 1.5);
    ctx.arc(0, -2, 13, Math.PI * 1.0, Math.PI * 2.0);
    ctx.arc(15, 4, 10, Math.PI * 1.5, Math.PI * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawPalmIsland(ctx, ix, groundY) {
    ctx.fillStyle = '#f3d082';
    ctx.strokeStyle = '#1b1410';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(ix, groundY, 38, Math.PI, 0);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#8d5b3e';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(ix, groundY - 34);
    ctx.quadraticCurveTo(ix + 8, groundY - 58, ix + 18, groundY - 68);
    ctx.stroke();

    ctx.fillStyle = '#40c057';
    ctx.strokeStyle = '#1b1410';
    ctx.lineWidth = 2;
    for (const [dx, dy, rot] of [
      [-12, -2, -0.4],
      [12, 0, 0.4],
      [0, -8, 0],
    ]) {
      ctx.save();
      ctx.translate(ix + 18 + dx, groundY - 68 + dy);
      ctx.rotate(rot);
      ctx.beginPath();
      ctx.ellipse(0, 0, 14, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  /**
   * 主動畫迴圈
   * @param {number} timestamp
   */
  function loop(timestamp) {
    if (!state.lastTimestamp) state.lastTimestamp = timestamp;
    const dt = Math.min(0.05, (timestamp - state.lastTimestamp) / 1000);
    state.lastTimestamp = timestamp;

    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  // 鍵盤事件
  window.addEventListener('keydown', (e) => {
    const key = e.key;

    // 隱藏後門熱鍵：F9 或 Ctrl+Shift+G
    if (key === 'F9' || (e.ctrlKey && e.shiftKey && (key === 'g' || key === 'G'))) {
      e.preventDefault();
      toggleCheatMode();
      return;
    }

    if (state.phase !== 'playing') return;

    // 作弊模式下按 N 直接過關進商店（第 9 關觸發結局）
    if (state.cheatMode && (key === 'n' || key === 'N')) {
      e.preventDefault();
      state.money = Math.max(state.money, state.target);
      handleTimeUp();
      return;
    }

    if (state.playerCount === 1) {
      if (key === 'ArrowLeft' || key === 'a' || key === 'A') {
        state.moveInputs[0].left = true;
      } else if (key === 'ArrowRight' || key === 'd' || key === 'D') {
        state.moveInputs[0].right = true;
      } else if (key === 'ArrowDown' || key === 's' || key === 'S' || key === ' ') {
        e.preventDefault();
        state.carts[0].launch();
      } else if (key === 'ArrowUp' || key === 'w' || key === 'W') {
        e.preventDefault();
        triggerBomb(0);
      }
    } else {
      // 雙人模式：1P (A/D/S/W)，2P (方向鍵)
      if (key === 'a' || key === 'A') {
        state.moveInputs[0].left = true;
      } else if (key === 'd' || key === 'D') {
        state.moveInputs[0].right = true;
      } else if (key === 's' || key === 'S') {
        state.carts[0].launch();
      } else if (key === 'w' || key === 'W') {
        triggerBomb(0);
      } else if (key === 'ArrowLeft') {
        state.moveInputs[1].left = true;
      } else if (key === 'ArrowRight') {
        state.moveInputs[1].right = true;
      } else if (key === 'ArrowDown') {
        e.preventDefault();
        state.carts[1].launch();
      } else if (key === 'ArrowUp') {
        e.preventDefault();
        triggerBomb(1);
      }
    }
  });

  window.addEventListener('keyup', (e) => {
    const key = e.key;
    if (state.playerCount === 1) {
      if (key === 'ArrowLeft' || key === 'a' || key === 'A') {
        state.moveInputs[0].left = false;
      } else if (key === 'ArrowRight' || key === 'd' || key === 'D') {
        state.moveInputs[0].right = false;
      }
    } else {
      if (key === 'a' || key === 'A') {
        state.moveInputs[0].left = false;
      } else if (key === 'd' || key === 'D') {
        state.moveInputs[0].right = false;
      } else if (key === 'ArrowLeft') {
        state.moveInputs[1].left = false;
      } else if (key === 'ArrowRight') {
        state.moveInputs[1].right = false;
      }
    }
  });

  // 視窗失焦時清除按鍵狀態，避免車子持續滑行
  window.addEventListener('blur', clearMoveInputs);

  // 滑鼠 / 觸控按鈕事件（僅單人模式觸發點擊下鉤）
  canvas.addEventListener('pointerdown', () => {
    if (state.phase === 'playing' && state.playerCount === 1) {
      state.carts[0].launch();
    }
  });

  function bindHoldButton(btn, dirKey) {
    const startMove = (e) => {
      e.preventDefault();
      state.moveInputs[0][dirKey] = true;
    };
    const stopMove = () => {
      state.moveInputs[0][dirKey] = false;
    };
    btn.addEventListener('pointerdown', startMove);
    btn.addEventListener('pointerup', stopMove);
    btn.addEventListener('pointerleave', stopMove);
    btn.addEventListener('pointercancel', stopMove);
  }

  bindHoldButton(btnLeft, 'left');
  bindHoldButton(btnRight, 'right');

  btnGrab.addEventListener('click', () => {
    if (state.phase === 'playing' && state.playerCount === 1) {
      state.carts[0].launch();
    }
  });

  btnBomb.addEventListener('click', () => triggerBomb());
  btnCoupons.addEventListener('click', openCoupons);
  btnCloseCoupons.addEventListener('click', closeCoupons);
  btnSpin.addEventListener('click', spinSlotMachine);
  btnStart1p.addEventListener('click', () => startNewGame(1));
  btnStart2p.addEventListener('click', () => startNewGame(2));
  btnNextLevel.addEventListener('click', () => startLevel(state.level + 1));
  btnRestart.addEventListener('click', () => startNewGame());
  btnStoryGo.addEventListener('click', () => {
    overlayStory.classList.add('hidden');
    state.phase = 'playing';
    announceLevelStart(state.level);
  });
  btnEndless.addEventListener('click', () => {
    overlayVictory.classList.add('hidden');
    openShop();
  });
  btnVictoryRestart.addEventListener('click', () => startNewGame());

  // 隱藏後門：2 秒內連點左上角「關卡」5 下
  let secretClicks = 0;
  let secretTimer = null;
  hudLevel.parentElement.addEventListener('click', () => {
    secretClicks += 1;
    clearTimeout(secretTimer);
    if (secretClicks >= 5) {
      secretClicks = 0;
      toggleCheatMode();
      return;
    }
    secretTimer = setTimeout(() => {
      secretClicks = 0;
    }, 2000);
  });

  // 啟動畫面渲染
  const versionEl = document.getElementById('game-version');
  if (versionEl) {
    versionEl.textContent = CONFIG.GAME_VERSION;
  }
  updateHud();
  requestAnimationFrame(loop);
})(window.GoldGame);
