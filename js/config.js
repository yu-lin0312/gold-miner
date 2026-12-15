window.GoldGame = window.GoldGame || {};

/**
 * 遊戲全域常數與設定
 */
window.GoldGame.CONFIG = {
  GAME_VERSION: 'v1.4.1',
  CANVAS_WIDTH: 900,
  CANVAS_HEIGHT: 600,
  GROUND_Y: 110, // 地表高度（軌道位置）
  LEVEL_DURATION: 60, // 每關秒數

  CART: {
    WIDTH: 76,
    HEIGHT: 36,
    SPEED: 260, // 礦車左右移動速度（px/s）
    MIN_X: 60,
    MAX_X: 840,
  },

  HOOK: {
    BASE_LENGTH: 42,
    MAX_SWING_ANGLE: (75 * Math.PI) / 180, // 最大擺動角度（75 度）
    SWING_SPEED: 2.1, // 擺動角速度（rad/s）
    EXTEND_SPEED: 480, // 伸長速度（px/s）
    RETRACT_EMPTY_SPEED: 540, // 空鉤收回速度（px/s）
    BASE_PULL_SPEED: 380, // 基礎拉回速度（會除以物品重量）
    RADIUS: 10, // 鉤爪碰撞半徑
  },
};

/**
 * 地底物品規格表
 * @type {Record<string, {name: string, radius: number, value: number, weight: number, color: string}>}
 */
window.GoldGame.ITEM_TYPES = {
  gold_large: {
    name: '大金塊',
    radius: 36,
    value: 500,
    weight: 4.5,
    color: '#f5b82e',
  },
  gold_medium: {
    name: '中金塊',
    radius: 24,
    value: 250,
    weight: 2.5,
    color: '#f5b82e',
  },
  gold_small: {
    name: '小金塊',
    radius: 15,
    value: 100,
    weight: 1.3,
    color: '#f7c948',
  },
  rock_large: {
    name: '大石頭',
    radius: 32,
    value: 20,
    weight: 5.0,
    color: '#7c7874',
  },
  rock_small: {
    name: '小石頭',
    radius: 18,
    value: 11,
    weight: 2.4,
    color: '#8e8a85',
  },
  diamond: {
    name: '鑽石',
    radius: 13,
    value: 600,
    weight: 1.0,
    color: '#63d2ff',
  },
  bag: {
    name: '神秘袋',
    radius: 20,
    value: 0, // 撿到時隨機決定金額或道具
    weight: 1.8,
    color: '#c87d4b',
  },
  mole: {
    name: '土撥鼠',
    radius: 17,
    value: 2,
    weight: 1.2,
    color: '#8d5b3e',
    speed: 75,
  },
  mole_diamond: {
    name: '叼鑽石土撥鼠',
    radius: 17,
    value: 602,
    weight: 1.2,
    color: '#8d5b3e',
    speed: 95,
  },
  leprechaun: {
    name: '小精靈',
    radius: 18,
    value: 35,
    weight: 1.3,
    color: '#2f9e44',
    speed: 65,
  },
  tnt: {
    name: 'TNT炸藥桶',
    radius: 22,
    value: 0,
    weight: 1.0,
    color: '#e03131',
  },
  token: {
    name: '銀色代幣',
    radius: 15,
    value: 50,
    weight: 1.0,
    color: '#ced4da',
  },
  hourglass: {
    name: '時鐘沙漏',
    radius: 16,
    value: 20,
    weight: 1.0,
    color: '#3bc9db',
  },
  spike_ball: {
    name: '帶刺黑鐵球',
    radius: 18,
    value: -150,
    weight: 1.0,
    color: '#212529',
  },
  fossil: {
    name: '恐龍化石',
    radius: 30,
    value: 15,
    weight: 5.5,
    color: '#d8cfc4',
  },
  golden_beetle: {
    name: '黃金甲蟲',
    radius: 14,
    value: 850,
    weight: 0.9,
    color: '#fcc419',
    speed: 175,
  },
};

/**
 * 商店道具清單
 */
window.GoldGame.SHOP_ITEMS = [
  {
    id: 'bomb',
    name: '炸彈',
    description: '夾到不想要的物品時按上鍵炸毀它',
    basePrice: 120,
  },
  {
    id: 'strength',
    name: '力量藥水',
    description: '下一關拉回物品速度提升 50%',
    basePrice: 200,
  },
  {
    id: 'clover',
    name: '幸運草',
    description: '下一關神秘袋開出高價值獎勵的機率提高',
    basePrice: 150,
  },
  {
    id: 'rock_book',
    name: '石頭收藏書',
    description: '下一關所有石頭價值變為 4 倍',
    basePrice: 140,
  },
  {
    id: 'freeze',
    name: '冷凍箱',
    description: '下一關把地底動物全部凍住不會亂跑',
    basePrice: 180,
  },
  {
    id: 'diamond_radar',
    name: '鑽石探測儀',
    description: '下一關地底額外多出現 3 顆鑽石',
    basePrice: 240,
  },
];

/**
 * 實體兌換券門檻清單（跨局累積總財富解鎖）
 */
window.GoldGame.REWARD_COUPONS = [
  {
    id: 'massage',
    mode: 'cumulative',
    threshold: 10000,
    title: '專屬按摩券',
    description: '過關累積總財富達標，即可兌換肩頸 / 全身按摩一次',
  },
  {
    id: 'dinner',
    mode: 'single',
    threshold: 20000,
    title: '美味大餐兌換券',
    description: '單局內賺到目標金額，由我請客吃一頓大餐',
  },
  {
    id: 'shoes',
    mode: 'single',
    threshold: 200000,
    title: '夢幻新鞋兌換券',
    description: '單局無盡挑戰達標，挑選一雙喜歡的新鞋子帶回家',
  },
  {
    id: 'travel',
    mode: 'single',
    threshold: 1000000,
    title: '雙人出國旅遊兌換券',
    description: '終極傳說單局百萬挑戰！一起規劃快樂出國旅行',
  },
];

/**
 * 計算第 level 關的目標金額（隨關卡逐漸加速提升難度）
 * @param {number} level
 * @param {number} [playerCount=1]
 * @returns {number}
 */
window.GoldGame.getLevelTarget = function (level, playerCount = 1) {
  let base = 650;
  for (let i = 2; i <= level; i++) {
    base += 550 + (i - 2) * 120;
  }
  if (playerCount === 2) {
    return Math.round((base * 1.5) / 50) * 50;
  }
  return base;
};

/**
 * 計算第 level 關的限時秒數（第 4 關起縮短為 50 秒）
 * @param {number} level
 * @returns {number}
 */
window.GoldGame.getLevelDuration = function (level) {
  return level >= 4 ? 50 : window.GoldGame.CONFIG.LEVEL_DURATION;
};
