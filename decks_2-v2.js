/* Deck recipes are separate from the engine and can be imported/exported as JSON. */
window.HOLO_DECKS = {
  kronii: {
    id: 'kronii',
    name: 'オーロ・クロニー（Promise）',
    oshiId: 'hBP07-005_OSR',
    cheers: [['blue-cheer', 20]],
    main: [
      // Decklog 1Q491A ホロメン（画像の左から順）: 30枚
      ['hBP07-054_R', 2], ['hBP01-092_02_C', 4], ['hBP01-094_U', 4],
      ['hBP01-095_R', 1], ['hBP07-050_C', 4], ['hBP07-051_U', 4],
      ['hBP07-053_C', 4], ['hBP07-055_U', 3], ['hBP07-056_RR', 4],
      // Decklog 1Q491A サポート: 20枚
      ['hBP01-108_U', 1], ['hBP07-094_U', 2], ['hBP07-097_U', 4],
      ['hSD01-017_C', 3], ['hBP01-104_C', 4], ['hBP05-074_C', 3], ['hSD01-018_C', 3]
    ]
  }
};

/* カードごとのメタ情報（未入力の項目はフォールバック処理で補完） */
window.CARD_META = Object.assign({
  "hBP07-005_OSR": {
    name: "",
    imageUrl: "",
    detailUrl: ""
  },
  "blue-cheer": {
    name: "",
    imageUrl: "",
    detailUrl: ""
  },
  "hBP07-054_R": {
    name: "",
    imageUrl: "",
    detailUrl: ""
  },
  "hBP01-092_02_C": {
    name: "",
    imageUrl: "",
    detailUrl: ""
  },
  "hBP01-094_U": {
    name: "",
    imageUrl: "",
    detailUrl: ""
  },
  "hBP01-095_R": {
    name: "",
    imageUrl: "",
    detailUrl: ""
  },
  "hBP07-050_C": {
    name: "",
    imageUrl: "",
    detailUrl: ""
  },
  "hBP07-051_U": {
    name: "",
    imageUrl: "",
    detailUrl: ""
  },
  "hBP07-053_C": {
    name: "",
    imageUrl: "",
    detailUrl: ""
  },
  "hBP07-055_U": {
    name: "",
    imageUrl: "",
    detailUrl: ""
  },
  "hBP07-056_RR": {
    name: "",
    imageUrl: "",
    detailUrl: ""
  },
  "hBP01-108_U": {
    name: "",
    imageUrl: "",
    detailUrl: ""
  },
  "hBP07-094_U": {
    name: "",
    imageUrl: "",
    detailUrl: ""
  },
  "hBP07-097_U": {
    name: "",
    imageUrl: "",
    detailUrl: ""
  },
  "hSD01-017_C": {
    name: "",
    imageUrl: "",
    detailUrl: ""
  },
  "hBP01-104_C": {
    name: "",
    imageUrl: "",
    detailUrl: ""
  },
  "hBP05-074_C": {
    name: "",
    imageUrl: "",
    detailUrl: ""
  },
  "hSD01-018_C": {
    name: "",
    imageUrl: "",
    detailUrl: ""
  }
}, window.CARD_META || {});

/**
 * カードIDから表示用画像ソースと公式ページ遷移先URLを解決する。
 * 優先順位:
 *  画像: CARD_META[id].imageUrl -> CARD_IMAGES[id + '.png'] / CARD_IMAGES[id] -> null
 *  公式ページ: CARD_META[id].detailUrl -> 公式カードリストURL
 */
window.resolveHoloCardMedia = function resolveHoloCardMedia(cardId, options) {
  const opts = options || {};
  const cardImages = opts.cardImages || window.CARD_IMAGES || {};
  const cardMetaMap = opts.cardMetaMap || window.CARD_META || {};
  const fallbackCardlistUrl = opts.fallbackCardlistUrl || 'https://hololive-official-cardgame.com/cardlist/';

  const id = String(cardId || '').trim();
  const meta = cardMetaMap[id] || {};

  const imageSrc =
    (meta.imageUrl && String(meta.imageUrl).trim()) ||
    cardImages[`${id}.png`] ||
    cardImages[id] ||
    null;

  const officialUrl =
    (meta.detailUrl && String(meta.detailUrl).trim()) ||
    fallbackCardlistUrl;

  return {
    id,
    name: (meta.name && String(meta.name).trim()) || id || '不明なカード',
    imageSrc,
    officialUrl,
    hasImage: Boolean(imageSrc)
  };
};
