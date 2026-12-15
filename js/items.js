window.GoldGame = window.GoldGame || {};

(function (ns) {
  const { CONFIG, ITEM_TYPES } = ns;

  /**
   * 產生指定範圍內的隨機數
   * @param {number} min
   * @param {number} max
   * @returns {number}
   */
  function randomRange(min, max) {
    return Math.random() * (max - min) + min;
  }

  /**
   * 檢查新物品是否與現有物品重疊
   * @param {number} x
   * @param {number} y
   * @param {number} radius
   * @param {Array<Object>} existing
   * @returns {boolean}
   */
  function isOverlapping(x, y, radius, existing) {
    const padding = 8;
    for (const item of existing) {
      const dx = x - item.x;
      const dy = y - item.y;
      const minDist = radius + item.radius + padding;
      if (dx * dx + dy * dy < minDist * minDist) {
        return true;
      }
    }
    return false;
  }

  /**
   * 根據關卡編號與玩家人數生成地底物品清單
   * @param {number} level
   * @param {number} [playerCount=1]
   * @param {boolean} [hasDiamondRadar=false]
   * @returns {Array<Object>}
   */
  ns.generateLevelItems = function (level, playerCount = 1, hasDiamondRadar = false) {
    const items = [];
    const pool = [];
    const mult = playerCount === 2 ? 1.4 : 1;
    const extraDiamonds = hasDiamondRadar ? (playerCount === 2 ? 4 : 3) : 0;

    // 每 3 關為「鑽石狂歡」獎勵特殊關
    if (level % 3 === 0) {
      const diamondCount = Math.round(7 * mult) + extraDiamonds;
      const moleDiamondCount = Math.round(3 * mult);
      const medGoldCount = Math.round(3 * mult);
      const smallGoldCount = Math.round(4 * mult);
      const bagCount = 2;
      const tokenCount = 1 + (playerCount === 2 ? 1 : 0);

      for (let i = 0; i < diamondCount; i++) pool.push('diamond');
      for (let i = 0; i < moleDiamondCount; i++) pool.push('mole_diamond');
      for (let i = 0; i < medGoldCount; i++) pool.push('gold_medium');
      for (let i = 0; i < smallGoldCount; i++) pool.push('gold_small');
      for (let i = 0; i < bagCount; i++) pool.push('bag');
      for (let i = 0; i < tokenCount; i++) pool.push('token');
      pool.push('hourglass');
      pool.push('golden_beetle');
    } else {
      // 第 1 關增加石頭路障數量，第 2 關起大量出現陷阱、TNT 與障礙物提高難度
      const largeGoldCount = Math.round((2 + Math.min(2, Math.floor(level / 2))) * mult);
      const medGoldCount = Math.round((2 + Math.min(3, level)) * mult);
      const smallGoldCount = Math.round((3 + Math.min(3, level)) * mult);
      const rockLargeCount = Math.round((3 + Math.min(4, Math.floor((level + 1) / 2))) * mult);
      const rockSmallCount = 5 + Math.min(4, level);
      const bagCount = level === 1 ? 1 : 1 + (level % 2) + (playerCount === 2 ? 1 : 0);

      const hourglassCount = level === 1 || level >= 3 ? 1 : 0;
      const diamondCount =
        (level >= 2 ? Math.min(4, Math.floor(level / 2) + (playerCount === 2 ? 1 : 0)) : 0) +
        extraDiamonds;
      const moleCount = level >= 2 ? Math.min(4, 1 + Math.floor(level / 2)) : 0;
      const tokenCount = level >= 2 ? 1 + (level % 2) : 0;
      const fossilCount = level >= 2 ? Math.min(3, 1 + Math.floor(level / 2)) : 0;
      const spikeCount = level >= 2 ? Math.min(4, Math.floor((level + 1) / 2)) : 0;
      const tntCount = level >= 2 ? Math.min(3, Math.floor((level + 1) / 2)) : 0;

      const moleDiamondCount = level >= 4 ? Math.min(2, Math.floor(level / 3)) : 0;
      const leprechaunCount = level >= 4 ? Math.min(2, Math.floor(level / 3)) : 0;
      const beetleCount = level >= 4 ? 1 : 0;

      // 優先放入特別物品與新元素，確保不會因空間滿而被略過
      for (let i = 0; i < hourglassCount; i++) pool.push('hourglass');
      for (let i = 0; i < spikeCount; i++) pool.push('spike_ball');
      for (let i = 0; i < beetleCount; i++) pool.push('golden_beetle');
      for (let i = 0; i < fossilCount; i++) pool.push('fossil');
      for (let i = 0; i < tntCount; i++) pool.push('tnt');
      for (let i = 0; i < leprechaunCount; i++) pool.push('leprechaun');
      for (let i = 0; i < moleDiamondCount; i++) pool.push('mole_diamond');
      for (let i = 0; i < moleCount; i++) pool.push('mole');
      for (let i = 0; i < tokenCount; i++) pool.push('token');
      for (let i = 0; i < diamondCount; i++) pool.push('diamond');
      for (let i = 0; i < bagCount; i++) pool.push('bag');
      for (let i = 0; i < largeGoldCount; i++) pool.push('gold_large');
      for (let i = 0; i < medGoldCount; i++) pool.push('gold_medium');
      for (let i = 0; i < smallGoldCount; i++) pool.push('gold_small');
      for (let i = 0; i < rockLargeCount; i++) pool.push('rock_large');
      for (let i = 0; i < rockSmallCount; i++) pool.push('rock_small');
    }

    const minY = CONFIG.GROUND_Y + 95;
    const maxY = CONFIG.CANVAS_HEIGHT - 45;

    for (const typeKey of pool) {
      const spec = ITEM_TYPES[typeKey];
      const minX = spec.radius + 25;
      const maxX = CONFIG.CANVAS_WIDTH - spec.radius - 25;

      // 大物品放在較深處，增加挑戰感
      const depthBias = spec.weight >= 4 ? minY + 130 : minY;

      let placed = false;
      for (let attempt = 0; attempt < 60; attempt++) {
        const x = randomRange(minX, maxX);
        const y = randomRange(depthBias, maxY);
        if (!isOverlapping(x, y, spec.radius, items)) {
          const isMover =
            typeKey.startsWith('mole') ||
            typeKey === 'leprechaun' ||
            typeKey === 'golden_beetle';
          const dir = Math.random() < 0.5 ? 1 : -1;
          items.push({
            type: typeKey,
            name: spec.name,
            x,
            y,
            radius: spec.radius,
            value: spec.value,
            weight: spec.weight,
            color: spec.color,
            rotation: randomRange(0, Math.PI * 2),
            sparklePhase: randomRange(0, Math.PI * 2),
            vx: isMover ? spec.speed * dir : 0,
            minX: minX,
            maxX: maxX,
          });
          placed = true;
          break;
        }
      }
      // 若找不到不重疊的位置則略過，避免畫面過於擁擠
      if (!placed) continue;
    }

    return items;
  };

  /**
   * 更新場上會移動的物品（土撥鼠、小精靈）
   * @param {number} dt
   * @param {Array<Object>} items
   * @param {boolean} [isFrozen=false]
   */
  ns.updateItems = function (dt, items, isFrozen = false) {
    if (isFrozen) return;
    for (const item of items) {
      if (!item.vx) continue;
      item.x += item.vx * dt;
      if (item.x <= item.minX) {
        item.x = item.minX;
        item.vx = Math.abs(item.vx);
      } else if (item.x >= item.maxX) {
        item.x = item.maxX;
        item.vx = -Math.abs(item.vx);
      }
    }
  };

  /**
   * 繪製單一地底物品
   * @param {CanvasRenderingContext2D} ctx
   * @param {Object} item
   * @param {number} [elapsedTime=0] 遊戲經過時間（用於閃光動畫）
   * @param {boolean} [isFrozen=false] 是否被冷凍箱凍住
   */
  ns.drawItem = function (ctx, item, elapsedTime = 0, isFrozen = false) {
    ctx.save();
    ctx.translate(item.x, item.y);

    if (item.type.startsWith('gold')) {
      drawGold(ctx, item.radius, item.color, item.rotation, item.sparklePhase, elapsedTime);
    } else if (item.type.startsWith('rock')) {
      drawRock(ctx, item.radius, item.color, item.rotation);
    } else if (item.type === 'diamond') {
      drawDiamond(ctx, item.radius, item.color, item.sparklePhase, elapsedTime);
    } else if (item.type === 'bag') {
      drawBag(ctx, item.radius, item.color);
    } else if (item.type.startsWith('mole')) {
      drawMole(ctx, item, isFrozen ? 0 : elapsedTime);
    } else if (item.type === 'leprechaun') {
      drawLeprechaun(ctx, item, isFrozen ? 0 : elapsedTime);
    } else if (item.type === 'tnt') {
      drawTnt(ctx, item.radius);
    } else if (item.type === 'token') {
      drawToken(ctx, item.radius, item.sparklePhase, elapsedTime);
    } else if (item.type === 'hourglass') {
      drawHourglass(ctx, item.radius, item.sparklePhase, elapsedTime);
    } else if (item.type === 'spike_ball') {
      drawSpikeBall(ctx, item.radius);
    } else if (item.type === 'fossil') {
      drawFossil(ctx, item.radius, item.rotation);
    } else if (item.type === 'golden_beetle') {
      drawGoldenBeetle(ctx, item, isFrozen ? 0 : elapsedTime);
    }

    // 冷凍箱結冰效果（覆蓋半透明冰塊）
    if (isFrozen && item.vx) {
      ctx.fillStyle = 'rgba(135, 224, 255, 0.48)';
      ctx.strokeStyle = '#e3fafc';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-item.radius * 1.15, -item.radius * 1.15, item.radius * 2.3, item.radius * 2.3, 6);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  };

  /**
   * 繪製十字星芒閃光
   */
  function drawSparkle(ctx, x, y, size, alpha) {
    if (alpha <= 0.05) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -size);
    ctx.lineTo(size * 0.25, -size * 0.25);
    ctx.lineTo(size, 0);
    ctx.lineTo(size * 0.25, size * 0.25);
    ctx.lineTo(0, size);
    ctx.lineTo(-size * 0.25, size * 0.25);
    ctx.lineTo(-size, 0);
    ctx.lineTo(-size * 0.25, -size * 0.25);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  /**
   * 依原始比例置中繪製圖片素材
   */
  function drawSpriteCentered(ctx, img, targetSize) {
    const aspect = img.naturalWidth / img.naturalHeight;
    let drawW = targetSize;
    let drawH = targetSize;
    if (aspect > 1) {
      drawH = targetSize / aspect;
    } else {
      drawW = targetSize * aspect;
    }
    ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
  }

  function drawGold(ctx, r, color, rotation, sparklePhase, elapsedTime) {
    const sprite = ns.getSprite ? ns.getSprite('gold') : null;
    if (sprite) {
      ctx.save();
      ctx.rotate(rotation * 0.15);
      drawSpriteCentered(ctx, sprite, r * 2.15);
      ctx.restore();
    } else {
      ctx.save();
      ctx.rotate(rotation * 0.25);
      ctx.beginPath();
      const sides = 7;
      for (let i = 0; i < sides; i++) {
        const angle = (i / sides) * Math.PI * 2;
        const dist = r * (i % 2 === 0 ? 1 : 0.84);
        const px = Math.cos(angle) * dist;
        const py = Math.sin(angle) * dist;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#99680b';
      ctx.stroke();

      // 底部暗面陰影
      ctx.beginPath();
      ctx.arc(r * 0.12, r * 0.18, r * 0.65, 0.2, Math.PI - 0.2);
      ctx.fillStyle = 'rgba(130, 78, 0, 0.28)';
      ctx.fill();

      // 高光
      ctx.beginPath();
      ctx.arc(-r * 0.28, -r * 0.25, r * 0.22, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 250, 210, 0.6)';
      ctx.fill();
      ctx.restore();
    }

    // 定期閃出星芒
    const pulse = Math.sin(elapsedTime * 2.6 + sparklePhase);
    if (pulse > 0.72) {
      const alpha = (pulse - 0.72) / 0.28;
      drawSparkle(ctx, -r * 0.35, -r * 0.35, r * 0.38, alpha);
    }
  }

  function drawRock(ctx, r, color, rotation) {
    const sprite = ns.getSprite ? ns.getSprite('rock') : null;
    if (sprite) {
      ctx.rotate(rotation * 0.15);
      drawSpriteCentered(ctx, sprite, r * 2.1);
      return;
    }

    ctx.rotate(rotation);
    ctx.beginPath();
    const points = 6;
    for (let i = 0; i < points; i++) {
      const angle = (i / points) * Math.PI * 2;
      const dist = r * (i % 2 === 0 ? 0.96 : 0.78);
      const px = Math.cos(angle) * dist;
      const py = Math.sin(angle) * dist;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#4e4b48';
    ctx.stroke();

    // 岩面裂紋與亮面
    ctx.beginPath();
    ctx.moveTo(-r * 0.35, -r * 0.2);
    ctx.lineTo(0, r * 0.05);
    ctx.lineTo(r * 0.3, -r * 0.1);
    ctx.strokeStyle = 'rgba(60, 56, 52, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  function drawDiamond(ctx, r, color, sparklePhase, elapsedTime) {
    const sprite = ns.getSprite ? ns.getSprite('diamond') : null;
    if (sprite) {
      drawSpriteCentered(ctx, sprite, r * 2.25);
    } else {
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(r * 0.95, -r * 0.15);
      ctx.lineTo(0, r);
      ctx.lineTo(-r * 0.95, -r * 0.15);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#d4f5ff';
      ctx.stroke();

      // 內部切面線
      ctx.beginPath();
      ctx.moveTo(-r * 0.95, -r * 0.15);
      ctx.lineTo(r * 0.95, -r * 0.15);
      ctx.moveTo(0, -r);
      ctx.lineTo(0, r);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // 鑽石閃光（頻率比金塊高）
    const pulse = Math.sin(elapsedTime * 4.0 + sparklePhase);
    if (pulse > 0.45) {
      const alpha = (pulse - 0.45) / 0.55;
      drawSparkle(ctx, r * 0.45, -r * 0.45, r * 0.65, alpha);
    }
  }

  function drawBag(ctx, r, color) {
    // 袋身
    ctx.beginPath();
    ctx.roundRect(-r * 0.8, -r * 0.45, r * 1.6, r * 1.4, 6);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#754322';
    ctx.stroke();

    // 袋口
    ctx.beginPath();
    ctx.moveTo(-r * 0.45, -r * 0.45);
    ctx.lineTo(-r * 0.6, -r * 0.9);
    ctx.lineTo(r * 0.6, -r * 0.9);
    ctx.lineTo(r * 0.45, -r * 0.45);
    ctx.closePath();
    ctx.fillStyle = '#a86437';
    ctx.fill();
    ctx.stroke();

    // 束口繩結
    ctx.fillStyle = '#f6c445';
    ctx.fillRect(-r * 0.48, -r * 0.48, r * 0.96, 3);

    // 問號標記
    ctx.fillStyle = '#f6c445';
    ctx.font = `bold ${Math.round(r * 0.9)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, r * 0.25);
  }

  function drawMole(ctx, item, elapsedTime) {
    const r = item.radius;
    const facing = item.vx < 0 ? -1 : 1;
    const runCycle = Math.sin(elapsedTime * 14);
    ctx.scale(facing, 1);

    const sprite = ns.getSprite ? ns.getSprite('mole') : null;
    if (sprite) {
      const bob = elapsedTime > 0 ? Math.abs(runCycle) * 2.5 : 0;
      ctx.save();
      ctx.translate(0, -bob);
      drawSpriteCentered(ctx, sprite, r * 2.4);
      ctx.restore();
    } else {
      // 奔跑小腳
      ctx.fillStyle = '#e0a988';
      ctx.beginPath();
      ctx.ellipse(-6 + runCycle * 3, r * 0.65, 5, 3, 0, 0, Math.PI * 2);
      ctx.ellipse(6 - runCycle * 3, r * 0.65, 5, 3, 0, 0, Math.PI * 2);
      ctx.fill();

      // 圓滾身體
      ctx.fillStyle = item.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.05, r * 0.78, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#4a2c1b';
      ctx.stroke();

      // 淺色肚皮
      ctx.fillStyle = '#c89e82';
      ctx.beginPath();
      ctx.ellipse(2, r * 0.18, r * 0.55, r * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();

      // 小耳朵
      ctx.fillStyle = '#6b422b';
      ctx.beginPath();
      ctx.arc(-4, -r * 0.62, 4, 0, Math.PI * 2);
      ctx.fill();

      // 眼睛
      ctx.fillStyle = '#1b1410';
      ctx.beginPath();
      ctx.arc(r * 0.45, -r * 0.22, 2.3, 0, Math.PI * 2);
      ctx.fill();

      // 粉紅小鼻子
      ctx.fillStyle = '#f48fb1';
      ctx.beginPath();
      ctx.arc(r * 0.98, -r * 0.02, 3.2, 0, Math.PI * 2);
      ctx.fill();

      // 門牙
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(r * 0.65, r * 0.14, 3, 4);
    }

    // 叼著鑽石的土撥鼠
    if (item.type === 'mole_diamond') {
      ctx.save();
      ctx.translate(r * 1.05, r * 0.15);
      drawDiamond(ctx, 8, '#63d2ff', item.sparklePhase, elapsedTime);
      ctx.restore();
    }
  }

  function drawLeprechaun(ctx, item, elapsedTime) {
    const r = item.radius;
    const facing = item.vx < 0 ? -1 : 1;
    const swing = Math.sin(elapsedTime * 10) * 0.35;
    ctx.scale(facing, 1);

    const sprite = ns.getSprite ? ns.getSprite('leprechaun') : null;
    if (sprite) {
      const bob = elapsedTime > 0 ? Math.abs(Math.sin(elapsedTime * 10)) * 2.5 : 0;
      ctx.save();
      ctx.translate(0, -bob);
      drawSpriteCentered(ctx, sprite, r * 2.7);
      ctx.restore();
      return;
    }

    // 綠色身體
    ctx.fillStyle = '#2f9e44';
    ctx.strokeStyle = '#1b1410';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-9, -4, 18, 18, 5);
    ctx.fill();
    ctx.stroke();

    // 頭部與橘紅鬍子
    ctx.fillStyle = '#f2c69b';
    ctx.beginPath();
    ctx.arc(0, -10, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#e8590c';
    ctx.beginPath();
    ctx.arc(2, -6, 6, 0, Math.PI);
    ctx.fill();

    // 綠色高帽
    ctx.fillStyle = '#2b8a3e';
    ctx.fillRect(-11, -17, 22, 4);
    ctx.fillRect(-7, -27, 14, 10);
    ctx.strokeRect(-7, -27, 14, 10);
    ctx.fillStyle = '#f6c445';
    ctx.fillRect(-7, -20, 14, 3);

    // 揮動十字鎬
    ctx.save();
    ctx.translate(8, 0);
    ctx.rotate(swing);
    ctx.strokeStyle = '#8d5b3e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 4);
    ctx.lineTo(0, -14);
    ctx.stroke();
    ctx.strokeStyle = '#adb5bd';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-7, -12);
    ctx.quadraticCurveTo(0, -16, 7, -12);
    ctx.stroke();
    ctx.restore();
  }

  function drawTnt(ctx, r) {
    const sprite = ns.getSprite ? ns.getSprite('tnt') : null;
    if (sprite) {
      drawSpriteCentered(ctx, sprite, r * 2.35);
      return;
    }

    // 紅色炸藥木桶
    ctx.fillStyle = '#e03131';
    ctx.strokeStyle = '#1b1410';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(-r * 0.78, -r * 0.9, r * 1.56, r * 1.8, 5);
    ctx.fill();
    ctx.stroke();

    // 白色標籤帶
    ctx.fillStyle = '#f8f9fa';
    ctx.fillRect(-r * 0.75, -r * 0.34, r * 1.5, r * 0.68);

    // 上下鐵箍
    ctx.fillStyle = '#495057';
    ctx.fillRect(-r * 0.78, -r * 0.65, r * 1.56, 4);
    ctx.fillRect(-r * 0.78, r * 0.5, r * 1.56, 4);

    // TNT 文字
    ctx.fillStyle = '#c92a2a';
    ctx.font = `bold ${Math.round(r * 0.56)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('TNT', 0, 1);
  }

  function drawToken(ctx, r, sparklePhase, elapsedTime) {
    // 銀色代幣圓盤
    ctx.fillStyle = '#dee2e6';
    ctx.strokeStyle = '#495057';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 內圈
    ctx.strokeStyle = '#adb5bd';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
    ctx.stroke();

    // 中央五角星
    ctx.fillStyle = '#f6c445';
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const angle = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const dist = i % 2 === 0 ? r * 0.5 : r * 0.22;
      const px = Math.cos(angle) * dist;
      const py = Math.sin(angle) * dist;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();

    const pulse = Math.sin(elapsedTime * 3.5 + sparklePhase);
    if (pulse > 0.6) {
      drawSparkle(ctx, -r * 0.35, -r * 0.35, r * 0.4, (pulse - 0.6) / 0.4);
    }
  }

  function drawHourglass(ctx, r, sparklePhase, elapsedTime) {
    ctx.lineJoin = 'round';
    // 上下木框
    ctx.fillStyle = '#a86437';
    ctx.strokeStyle = '#1b1410';
    ctx.lineWidth = 2.5;
    ctx.fillRect(-r * 0.72, -r * 0.92, r * 1.44, 4);
    ctx.strokeRect(-r * 0.72, -r * 0.92, r * 1.44, 4);
    ctx.fillRect(-r * 0.72, r * 0.68, r * 1.44, 4);
    ctx.strokeRect(-r * 0.72, r * 0.68, r * 1.44, 4);

    // 玻璃沙漏體
    ctx.fillStyle = '#99e9f2';
    ctx.beginPath();
    ctx.moveTo(-r * 0.56, -r * 0.68);
    ctx.lineTo(r * 0.56, -r * 0.68);
    ctx.lineTo(2, 0);
    ctx.lineTo(r * 0.56, r * 0.68);
    ctx.lineTo(-r * 0.56, r * 0.68);
    ctx.lineTo(-2, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 黃色沙子
    ctx.fillStyle = '#ffe066';
    ctx.beginPath();
    ctx.moveTo(-r * 0.4, r * 0.64);
    ctx.lineTo(r * 0.4, r * 0.64);
    ctx.lineTo(0, r * 0.16);
    ctx.closePath();
    ctx.fill();

    const pulse = Math.sin(elapsedTime * 3.5 + sparklePhase);
    if (pulse > 0.5) {
      drawSparkle(ctx, 0, -r * 0.35, r * 0.35, (pulse - 0.5) / 0.5);
    }
  }

  function drawSpikeBall(ctx, r) {
    ctx.lineJoin = 'round';
    // 尖刺
    ctx.fillStyle = '#adb5bd';
    ctx.strokeStyle = '#1b1410';
    ctx.lineWidth = 2;
    const spikes = 8;
    for (let i = 0; i < spikes; i++) {
      const a = (i / spikes) * Math.PI * 2;
      ctx.save();
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(-4, -r * 0.62);
      ctx.lineTo(0, -r * 1.08);
      ctx.lineTo(4, -r * 0.62);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 黑鐵球本體
    ctx.fillStyle = '#343a40';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 紅色警告中心點
    ctx.fillStyle = '#fa5252';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.25, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawFossil(ctx, r, rotation) {
    ctx.rotate(rotation * 0.2);
    ctx.lineJoin = 'round';
    // 深色岩塊底
    ctx.fillStyle = '#6c584c';
    ctx.strokeStyle = '#1b1410';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.02, r * 0.82, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 白色大骨頭化石
    ctx.fillStyle = '#f1ebe1';
    ctx.strokeStyle = '#1b1410';
    ctx.lineWidth = 2;
    ctx.fillRect(-r * 0.48, -4, r * 0.96, 8);
    ctx.strokeRect(-r * 0.48, -4, r * 0.96, 8);
    for (const [bx, by] of [
      [-r * 0.52, -5],
      [-r * 0.52, 5],
      [r * 0.52, -5],
      [r * 0.52, 5],
    ]) {
      ctx.beginPath();
      ctx.arc(bx, by, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  function drawGoldenBeetle(ctx, item, elapsedTime) {
    const r = item.radius;
    const facing = item.vx < 0 ? -1 : 1;
    const scuttle = Math.sin(elapsedTime * 24);
    ctx.scale(facing, 1);

    // 細小甲蟲腳
    ctx.strokeStyle = '#1b1410';
    ctx.lineWidth = 2;
    for (const lx of [-5, 0, 5]) {
      ctx.beginPath();
      ctx.moveTo(lx, r * 0.35);
      ctx.lineTo(lx + scuttle * 2, r * 0.85);
      ctx.stroke();
    }

    // 亮金色甲殼
    ctx.fillStyle = '#fcc419';
    ctx.strokeStyle = '#1b1410';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.05, r * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 頭部與大眼反光
    ctx.fillStyle = '#e67700';
    ctx.beginPath();
    ctx.arc(r * 0.72, 0, r * 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#1b1410';
    ctx.beginPath();
    ctx.arc(r * 0.85, -3, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(r * 0.88, -4, 1, 0, Math.PI * 2);
    ctx.fill();
  }
})(window.GoldGame);
