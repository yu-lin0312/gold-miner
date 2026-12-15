window.GoldGame = window.GoldGame || {};

(function (ns) {
  const { CONFIG } = ns;

  /**
   * 依關卡計算主人翁進化階段（1～4）
   * @param {number} level
   * @returns {number}
   */
  ns.getEvolutionTier = function (level) {
    if (level >= 9) return 4;
    if (level >= 6) return 3;
    if (level >= 3) return 2;
    return 1;
  };

  /**
   * 礦車與鉤爪控制器
   */
  class Cart {
    /**
     * @param {{startX?: number, bodyColor?: string, strokeColor?: string, label?: string}} [options]
     */
    constructor(options = {}) {
      this.startX = options.startX ?? CONFIG.CANVAS_WIDTH / 2;
      this.bodyColor = options.bodyColor ?? '#b54434';
      this.strokeColor = options.strokeColor ?? '#5c1f16';
      this.label = options.label ?? '';
      this.tier = 1;
      this.reset(1);
    }

    /**
     * 重置礦車與鉤爪到關卡初始狀態
     * @param {number} [level=1]
     */
    reset(level = 1) {
      this.tier = ns.getEvolutionTier(level);
      this.x = this.startX;
      this.y = CONFIG.GROUND_Y - 12;
      this.wheelAngle = 0;
      this.winchAngle = 0;
      this.moveDir = 0;
      this.stunTimer = 0;

      this.hookState = 'swing'; // 'swing' | 'extend' | 'retract'
      this.angle = 0;
      this.swingDir = 1;
      this.length = CONFIG.HOOK.BASE_LENGTH;
      this.grabbedItem = null;
    }

    /**
     * 取得繩索起點座標（捲線輪下方出線口）
     * @returns {{x: number, y: number}}
     */
    getOrigin() {
      return {
        x: this.x - 14,
        y: this.y - 14,
      };
    }

    /**
     * 取得目前鉤爪尖端座標
     * @returns {{x: number, y: number}}
     */
    getHookTip() {
      const origin = this.getOrigin();
      return {
        x: origin.x + Math.sin(this.angle) * this.length,
        y: origin.y + Math.cos(this.angle) * this.length,
      };
    }

    /**
     * 發射鉤爪
     */
    launch() {
      if (this.hookState === 'swing' && this.stunTimer <= 0) {
        this.hookState = 'extend';
      }
    }

    /**
     * 炸毀目前夾到的物品
     * @returns {{x: number, y: number} | null} 爆炸座標，若無法使用則回傳 null
     */
    detonateGrabbed() {
      if (this.hookState === 'retract' && this.grabbedItem) {
        const pos = { x: this.grabbedItem.x, y: this.grabbedItem.y };
        this.grabbedItem = null;
        return pos;
      }
      return null;
    }

    /**
     * 更新礦車移動與鉤爪狀態
     * @param {number} dt 經過秒數
     * @param {{left: boolean, right: boolean}} moveInput
     * @param {Array<Object>} items 場上物品清單
     * @param {boolean} hasStrength 是否擁有力量藥水加成
     * @param {(item: Object) => void} onCollect 拉回物品時的回呼
     * @param {boolean} [isCheat=false] 是否開啟作弊模式
     * @param {() => void} [onMiss] 空鉤收回時的回呼
     * @param {(item: Object) => void} [onTntHit] 碰到 TNT 時的引爆回呼
     * @param {(item: Object) => void} [onSpikeHit] 碰到帶刺黑鐵球時的回呼
     */
    update(
      dt,
      moveInput,
      items,
      hasStrength,
      onCollect,
      isCheat = false,
      onMiss,
      onTntHit,
      onSpikeHit
    ) {
      if (this.stunTimer > 0) {
        this.stunTimer = Math.max(0, this.stunTimer - dt);
      }

      // 只有鉤爪在擺動待機且未暈眩時，礦車才能左右移動
      if (this.hookState === 'swing') {
        let dir = 0;
        if (this.stunTimer <= 0) {
          if (moveInput.left) dir -= 1;
          if (moveInput.right) dir += 1;
        }
        this.moveDir = dir;

        if (dir !== 0) {
          const prevX = this.x;
          const tierSpeedMult = this.tier >= 4 ? 1.3 : this.tier === 3 ? 1.2 : 1.0;
          const cartSpeed = (isCheat ? CONFIG.CART.SPEED * 1.6 : CONFIG.CART.SPEED) * tierSpeedMult;
          this.x += dir * cartSpeed * dt;
          this.x = Math.max(CONFIG.CART.MIN_X, Math.min(CONFIG.CART.MAX_X, this.x));
          const moved = this.x - prevX;
          this.wheelAngle += moved / 10;
        }

        // 擺動角度更新
        this.angle += this.swingDir * CONFIG.HOOK.SWING_SPEED * dt;
        if (this.angle >= CONFIG.HOOK.MAX_SWING_ANGLE) {
          this.angle = CONFIG.HOOK.MAX_SWING_ANGLE;
          this.swingDir = -1;
        } else if (this.angle <= -CONFIG.HOOK.MAX_SWING_ANGLE) {
          this.angle = -CONFIG.HOOK.MAX_SWING_ANGLE;
          this.swingDir = 1;
        }
        return;
      }

      if (this.hookState === 'extend') {
        const extendSpeed = isCheat ? CONFIG.HOOK.EXTEND_SPEED * 1.8 : CONFIG.HOOK.EXTEND_SPEED;
        this.length += extendSpeed * dt;
        this.winchAngle -= 10 * dt;
        const tip = this.getHookTip();

        // 碰撞地底物品判定（隨進化階段與作弊模式擴大抓取半徑）
        const tierRadiusBonus = this.tier >= 4 ? 5 : this.tier === 3 ? 3 : 0;
        const hookRadius =
          (isCheat ? CONFIG.HOOK.RADIUS * 2.2 : CONFIG.HOOK.RADIUS) + tierRadiusBonus;
        for (let i = 0; i < items.length; i++) {
          const item = items[i];
          const dx = tip.x - item.x;
          const dy = tip.y - item.y;
          const hitDist = hookRadius + item.radius;
          if (dx * dx + dy * dy <= hitDist * hitDist) {
            items.splice(i, 1);
            if (item.type === 'tnt') {
              this.hookState = 'retract';
              if (onTntHit) onTntHit(item);
              return;
            }
            if (item.type === 'spike_ball') {
              this.hookState = 'retract';
              this.stunTimer = 2.0;
              if (onSpikeHit) onSpikeHit(item);
              return;
            }
            this.grabbedItem = item;
            this.hookState = 'retract';
            return;
          }
        }

        // 超出邊界則空鉤收回
        if (
          tip.x <= 10 ||
          tip.x >= CONFIG.CANVAS_WIDTH - 10 ||
          tip.y >= CONFIG.CANVAS_HEIGHT - 10
        ) {
          this.hookState = 'retract';
        }
        return;
      }

      if (this.hookState === 'retract') {
        let speed = isCheat
          ? CONFIG.HOOK.RETRACT_EMPTY_SPEED * 1.8
          : CONFIG.HOOK.RETRACT_EMPTY_SPEED;
        if (this.grabbedItem) {
          const tierPullMult =
            this.tier >= 4 ? 1.45 : this.tier === 3 ? 1.3 : this.tier === 2 ? 1.15 : 1.0;
          const strengthBoost = (isCheat ? 5.0 : hasStrength ? 1.5 : 1.0) * tierPullMult;
          speed = (CONFIG.HOOK.BASE_PULL_SPEED / this.grabbedItem.weight) * strengthBoost;
        }

        this.length -= speed * dt;
        this.winchAngle += (speed / 28) * dt;
        if (this.length <= CONFIG.HOOK.BASE_LENGTH) {
          this.length = CONFIG.HOOK.BASE_LENGTH;
          this.hookState = 'swing';
          if (this.grabbedItem) {
            const collected = this.grabbedItem;
            this.grabbedItem = null;
            onCollect(collected);
          } else if (onMiss) {
            onMiss();
          }
          return;
        }

        // 讓抓到的物品跟隨鉤爪尖端
        if (this.grabbedItem) {
          const tip = this.getHookTip();
          const offset = this.grabbedItem.radius * 0.65;
          this.grabbedItem.x = tip.x + Math.sin(this.angle) * offset;
          this.grabbedItem.y = tip.y + Math.cos(this.angle) * offset;
        }
      }
    }

    /**
     * 繪製礦車、繩索與鉤爪
     * @param {CanvasRenderingContext2D} ctx
     * @param {number} [elapsedTime=0]
     */
    draw(ctx, elapsedTime = 0) {
      const origin = this.getOrigin();
      const tip = this.getHookTip();

      // 1. 若有抓到物品，先畫物品在繩索末端
      if (this.grabbedItem) {
        ns.drawItem(ctx, this.grabbedItem, elapsedTime);
      }

      // 2. 畫繩索
      ctx.beginPath();
      ctx.moveTo(origin.x, origin.y);
      ctx.lineTo(tip.x, tip.y);
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#1b1410';
      ctx.stroke();

      // 3. 畫鉤爪（粗黑描邊卡通風）
      ctx.save();
      ctx.translate(tip.x, tip.y);
      ctx.rotate(-this.angle);
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';

      // 先畫黑色外框，再畫進化後的鉤爪內層
      const clawColor =
        this.tier >= 4
          ? '#63d2ff'
          : this.tier === 3
            ? '#f6c445'
            : this.tier === 2
              ? '#e9ecef'
              : '#cfd4da';
      ctx.beginPath();
      ctx.moveTo(0, -4);
      ctx.lineTo(-11, 6);
      ctx.lineTo(-6, 15);
      ctx.moveTo(0, -4);
      ctx.lineTo(11, 6);
      ctx.lineTo(6, 15);
      ctx.lineWidth = 6.5;
      ctx.strokeStyle = '#1b1410';
      ctx.stroke();
      ctx.lineWidth = 3;
      ctx.strokeStyle = clawColor;
      ctx.stroke();

      // 鉤環
      ctx.beginPath();
      ctx.arc(0, -5, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = this.tier >= 3 ? '#f6c445' : '#adb5bd';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#1b1410';
      ctx.stroke();
      ctx.restore();

      // 4. 畫礦車底座、捲線輪與白鬍子老礦工
      ctx.save();
      ctx.translate(this.x, this.y);
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';

      const w = CONFIG.CART.WIDTH;

      // 階段 3+ 渦輪推進器與移動藍火
      if (this.tier >= 3) {
        ctx.fillStyle = '#495057';
        ctx.strokeStyle = '#1b1410';
        ctx.lineWidth = 2.5;
        ctx.fillRect(-w / 2 - 8, -1, 10, 8);
        ctx.strokeRect(-w / 2 - 8, -1, 10, 8);
        if (this.hookState === 'swing' && this.moveDir !== 0) {
          const flameLen = 10 + Math.sin(elapsedTime * 35) * 4;
          const flameDir = this.moveDir > 0 ? -1 : 1;
          const fx = flameDir < 0 ? -w / 2 - 8 : w / 2 + 2;
          ctx.fillStyle = '#4dabf7';
          ctx.beginPath();
          ctx.moveTo(fx, 0);
          ctx.lineTo(fx + flameDir * flameLen, 3);
          ctx.lineTo(fx, 6);
          ctx.closePath();
          ctx.fill();
        }
      }

      // 車台底座板（隨進化換材質：木頭 -> 鋼鐵 -> 黃金）
      ctx.fillStyle = this.tier >= 3 ? '#f2b729' : this.tier === 2 ? '#868e96' : '#9c6239';
      ctx.strokeStyle = '#1b1410';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(-w / 2, -2, w, 10, 4);
      ctx.fill();
      ctx.stroke();

      // 階段 2+ 金屬鉚釘 / 階段 4 鑽石徽章
      if (this.tier >= 2) {
        ctx.fillStyle = this.tier >= 3 ? '#fff3bf' : '#dee2e6';
        for (let rx = -w * 0.38; rx <= w * 0.38; rx += w * 0.19) {
          ctx.beginPath();
          ctx.arc(rx, 3, 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      if (this.tier >= 4) {
        ctx.fillStyle = '#63d2ff';
        ctx.strokeStyle = '#1b1410';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, -4);
        ctx.lineTo(6, 3);
        ctx.lineTo(0, 10);
        ctx.lineTo(-6, 3);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // 左右輪子
      drawWheel(ctx, -w * 0.3, 10, 9, this.wheelAngle);
      drawWheel(ctx, w * 0.3, 10, 9, this.wheelAngle);

      // 老礦工（站在車台右側操作捲線輪）
      drawOldMiner(ctx, 16, -2, this.bodyColor, this.winchAngle, this.tier, elapsedTime);

      // 暈眩狀態：頭頂旋轉黃色小星星
      if (this.stunTimer > 0) {
        for (let s = 0; s < 3; s++) {
          const sa = elapsedTime * 6 + (s * Math.PI * 2) / 3;
          const sx = 16 + Math.cos(sa) * 16;
          const sy = -68 + Math.sin(sa) * 5;
          ctx.fillStyle = '#ffe066';
          ctx.strokeStyle = '#1b1410';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(sx, sy, 3.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }

      // 捲線輪絞盤（架在車台左側，對應繩索起點 x - 14）
      drawWinch(ctx, -14, -18, this.winchAngle, this.tier);

      // 雙人模式時標示 1P / 2P
      if (this.label) {
        ctx.fillStyle = '#1b1410';
        ctx.font = 'bold 14px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(this.label, 8, -68);
      }

      ctx.restore();
    }
  }

  /**
   * 繪製白鬍子老礦工（粗黑描邊卡通風，含進化頭飾與墨鏡）
   */
  function drawOldMiner(ctx, mx, baseY, shirtColor, winchAngle, tier, elapsedTime) {
    ctx.save();
    ctx.translate(mx, baseY);
    const outline = '#1b1410';
    const shirt = shirtColor === '#3c6e91' ? '#427aa1' : '#cc7e33';

    const spriteKey = shirtColor === '#3c6e91' ? 'miner_2p' : 'miner_1p';
    const sprite = ns.getSprite ? ns.getSprite(spriteKey) : null;
    if (sprite) {
      const targetH = 66;
      const drawW = (sprite.naturalWidth / sprite.naturalHeight) * targetH;
      const bob = Math.abs(Math.sin(winchAngle)) * 2;
      ctx.drawImage(sprite, -drawW / 2, -targetH + 4 - bob, drawW, targetH);

      // 階段 4 頭頂黃金皇冠
      if (tier >= 4) {
        ctx.fillStyle = '#f6c445';
        ctx.strokeStyle = outline;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(-10, -targetH + 4 - bob);
        ctx.lineTo(-11, -targetH - 8 - bob);
        ctx.lineTo(-5, -targetH - 2 - bob);
        ctx.lineTo(0, -targetH - 11 - bob);
        ctx.lineTo(5, -targetH - 2 - bob);
        ctx.lineTo(11, -targetH - 8 - bob);
        ctx.lineTo(10, -targetH + 4 - bob);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
      return;
    }

    // 雙腳與褲子
    ctx.fillStyle = '#7a4f2d';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-12, 0);
    ctx.lineTo(-10, -14);
    ctx.lineTo(10, -14);
    ctx.lineTo(14, 0);
    ctx.lineTo(4, 0);
    ctx.lineTo(1, -8);
    ctx.lineTo(-3, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 身體上衣
    ctx.fillStyle = shirt;
    ctx.beginPath();
    ctx.roundRect(-12, -32, 24, 20, 6);
    ctx.fill();
    ctx.stroke();

    // 頭部皮膚
    ctx.fillStyle = '#f2c69b';
    ctx.beginPath();
    ctx.arc(-2, -40, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 右側小耳朵
    ctx.beginPath();
    ctx.arc(10, -40, 4, -Math.PI * 0.6, Math.PI * 0.6);
    ctx.fill();
    ctx.stroke();

    // 蓬鬆白髮
    ctx.fillStyle = '#e6e8ea';
    ctx.beginPath();
    ctx.moveTo(-16, -44);
    ctx.lineTo(-22, -47);
    ctx.lineTo(-14, -52);
    ctx.lineTo(-17, -57);
    ctx.lineTo(-5, -55);
    ctx.quadraticCurveTo(10, -56, 10, -44);
    ctx.quadraticCurveTo(-2, -48, -16, -44);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 藍色眼睛與進化墨鏡
    if (tier >= 3) {
      // 酷炫墨鏡
      ctx.fillStyle = '#1b1410';
      ctx.fillRect(-11, -43, 6, 4);
      ctx.fillRect(-4, -43, 6, 4);
      ctx.fillRect(-5, -42, 2, 1.5);
    } else {
      ctx.fillStyle = '#1d4e89';
      ctx.beginPath();
      ctx.arc(-7, -41, 2, 0, Math.PI * 2);
      ctx.arc(-1, -41, 2, 0, Math.PI * 2);
      ctx.fill();
    }

    // 階段 2~3 探照安全帽 / 階段 4 黃金皇冠
    if (tier === 2 || tier === 3) {
      ctx.fillStyle = '#f6c445';
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(-2, -46, 11, Math.PI, 0);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff3bf';
      ctx.fillRect(-14, -47, 24, 3.5);
      ctx.strokeRect(-14, -47, 24, 3.5);
      // 探照頭燈與光點
      ctx.fillStyle = '#ffe066';
      ctx.beginPath();
      ctx.arc(-9, -51, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (tier >= 4) {
      ctx.fillStyle = '#f6c445';
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-11, -48);
      ctx.lineTo(-12, -59);
      ctx.lineTo(-6, -54);
      ctx.lineTo(-2, -62);
      ctx.lineTo(3, -54);
      ctx.lineTo(9, -59);
      ctx.lineTo(8, -48);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // 皇冠寶石
      ctx.fillStyle = '#63d2ff';
      ctx.beginPath();
      ctx.arc(-2, -52, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // 大白鬍子
    ctx.fillStyle = '#e6e8ea';
    ctx.beginPath();
    ctx.moveTo(-13, -36);
    ctx.quadraticCurveTo(-15, -20, -2, -18);
    ctx.quadraticCurveTo(9, -20, 8, -36);
    ctx.quadraticCurveTo(0, -33, -13, -36);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 圓圓的大鼻子
    ctx.fillStyle = '#f2c69b';
    ctx.beginPath();
    ctx.arc(-6, -37, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 轉動搖柄的手臂（隨 winchAngle 擺動）
    const handX = -15 + Math.cos(winchAngle) * 4;
    const handY = -20 + Math.sin(winchAngle) * 4;
    ctx.beginPath();
    ctx.moveTo(6, -26);
    ctx.quadraticCurveTo(14, -22, handX, handY);
    ctx.lineWidth = 7;
    ctx.strokeStyle = outline;
    ctx.stroke();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = shirt;
    ctx.stroke();

    // 手掌
    ctx.fillStyle = '#f2c69b';
    ctx.beginPath();
    ctx.arc(handX, handY, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = outline;
    ctx.stroke();

    ctx.restore();
  }

  /**
   * 繪製捲線輪絞盤（隨進化階段換材質）
   */
  function drawWinch(ctx, wx, wy, winchAngle, tier) {
    ctx.save();
    ctx.translate(wx, wy);
    const outline = '#1b1410';

    // 支架腳
    ctx.strokeStyle = outline;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-14, 0);
    ctx.lineTo(-17, 16);
    ctx.moveTo(14, 0);
    ctx.lineTo(17, 16);
    ctx.stroke();
    ctx.strokeStyle = '#adb5bd';
    ctx.lineWidth = 2;
    ctx.stroke();

    // 中央捲軸（深灰線圈）
    ctx.fillStyle = '#3d3a38';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-13, -10, 26, 20, 3);
    ctx.fill();
    ctx.stroke();

    // 線圈紋路
    ctx.strokeStyle = '#252321';
    ctx.lineWidth = 2;
    for (let sx = -8; sx <= 8; sx += 5) {
      ctx.beginPath();
      ctx.moveTo(sx, -8);
      ctx.lineTo(sx + 2, 8);
      ctx.stroke();
    }

    // 左右絞盤圓盤（木頭 -> 鋼鐵 -> 黃金）
    ctx.fillStyle = tier >= 3 ? '#f2b729' : tier === 2 ? '#868e96' : '#9c6239';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(-13, 0, 4.5, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(13, 0, 4.5, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 右側轉動搖柄
    const crankX = 15 + Math.cos(winchAngle) * 5;
    const crankY = Math.sin(winchAngle) * 5;
    ctx.beginPath();
    ctx.moveTo(13, 0);
    ctx.lineTo(crankX, crankY);
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = outline;
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#ced4da';
    ctx.stroke();

    ctx.restore();
  }

  function drawWheel(ctx, wx, wy, radius, angle) {
    ctx.save();
    ctx.translate(wx, wy);
    ctx.rotate(angle);

    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fillStyle = '#343a40';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#adb5bd';
    ctx.stroke();

    // 輪輻
    ctx.beginPath();
    ctx.moveTo(-radius + 2, 0);
    ctx.lineTo(radius - 2, 0);
    ctx.moveTo(0, -radius + 2);
    ctx.lineTo(0, radius - 2);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#868e96';
    ctx.stroke();

    ctx.restore();
  }

  ns.Cart = Cart;
})(window.GoldGame);
