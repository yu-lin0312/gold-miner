window.GoldGame = window.GoldGame || {};

(function (ns) {
  const ASSET_FILES = {
    miner_1p: 'assets/miner_1p.png',
    miner_2p: 'assets/miner_2p.png',
    gold: 'assets/gold.png',
    rock: 'assets/rock.png',
    diamond: 'assets/diamond.png',
    mole: 'assets/mole.png',
    leprechaun: 'assets/leprechaun.png',
    tnt: 'assets/tnt.png',
    bg_australia: 'assets/bg_australia.png',
    bg_vegas: 'assets/bg_vegas.png',
    bg_soil: 'assets/bg_soil.png',
  };

  /** @type {Record<string, HTMLImageElement>} */
  const sprites = {};

  for (const [key, src] of Object.entries(ASSET_FILES)) {
    const img = new Image();
    img.src = src;
    sprites[key] = img;
  }

  /**
   * 取得已載入完成的圖片，若尚未就緒則回傳 null
   * @param {string} key
   * @returns {HTMLImageElement | null}
   */
  ns.getSprite = function (key) {
    const img = sprites[key];
    if (img && img.complete && img.naturalWidth > 0) {
      return img;
    }
    return null;
  };
})(window.GoldGame);
