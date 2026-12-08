/* ホロカ デッキ画像出力 修正版
 * - 埋め込み画像(HOLO_CARD_IMAGES)を優先して取得
 * - GitHub Pagesの相対パスを正しく解決
 * - 同一オリジン画像に不要なCORS指定をしない
 * - DECKLOGの青エール(hY04-001)を既存の青エールカードに対応
 * - 既存のデッキ作成・保存・対戦処理には手を加えない
 */
(() => {
  'use strict';

  const CARD_DB = () => window.HOLO_CARD_LIBRARY || {};
  const STORE_KEY = 'holoca_user_decks_v1';

  // cards.jsの青エールは共通カードIDを使っているため、
  // DECKLOGのカード番号で照合できるように補完する。
  function patchKnownCheerNumber() {
    const db = CARD_DB();
    const blue = db['blue-cheer'];
    if (blue && blue.kind === 'cheer') {
      // DECKLOG照合はsite.jsで行われるため、ページ初期化時点で番号を補完する。
      blue.cardNumber = blue.cardNumber || 'hY04-001';
      blue.name = blue.name || '青エール';
      blue.color = blue.color || 'blue';
      // 公式カードリストで確認した青エール画像。
      blue.image = blue.image || 'https://hololive-official-cardgame.com/wp-content/images/cardlist/hEB01/hY04-001_S.png';
    }
    // 将来カードデータ側で別の青エールIDを使っても名前・色で補完できるようにする。
    for (const c of Object.values(db)) {
      if (c?.kind === 'cheer' && !c.cardNumber && /青エール/.test(c.name || '') && c.color === 'blue') {
        c.cardNumber = 'hY04-001';
      }
    }
  }

  function readSavedDecks() {
    try {
      const value = JSON.parse(localStorage.getItem(STORE_KEY) || '[]');
      return Array.isArray(value) ? value : [];
    } catch {
      return [];
    }
  }

  function card(id) {
    return CARD_DB()[id] || null;
  }

  function entriesToPairs(value) {
    if (Array.isArray(value)) return value;
    if (value && typeof value === 'object') return Object.entries(value);
    return [];
  }

  function normalizeDeck(deck) {
    if (!deck) return null;
    return {
      name: deck.name || 'マイデッキ',
      oshiId: deck.oshiId || '',
      main: entriesToPairs(deck.main)
        .map(([id, n]) => [id, Math.floor(Number(n) || 0)])
        .filter(x => x[1] > 0),
      cheers: entriesToPairs(deck.cheers)
        .map(([id, n]) => [id, Math.floor(Number(n) || 0)])
        .filter(x => x[1] > 0)
    };
  }

  function readBuilderDeck() {
    const root = document.querySelector('#builder-summary');
    if (!root) return null;

    const main = {};
    const cheers = {};
    const zones = root.querySelectorAll('.summary-zones > div');

    zones.forEach((zone, index) => {
      const target = index === 0 ? main : cheers;
      zone.querySelectorAll('button[data-id]').forEach(button => {
        const id = button.dataset.id;
        const p = button.closest('p');
        const match = p?.textContent.match(/×\s*(\d+)/);
        if (id && match) target[id] = Number(match[1]);
      });
    });

    return normalizeDeck({
      name: root.querySelector('#draft-name')?.value?.trim() || 'マイデッキ',
      oshiId: root.querySelector('#draft-oshi')?.value || '',
      main,
      cheers
    });
  }

  function getSavedDeckFromArticle(article) {
    const title = article.querySelector('h3')?.textContent?.trim();
    const saved = readSavedDecks().map(normalizeDeck).filter(Boolean);
    const deck = saved.find(d => d.name === title);
    if (deck) return deck;

    const db = window.HOLO_DECKS || {};
    return Object.values(db).map(normalizeDeck).filter(Boolean)
      .find(d => d.name === title) || null;
  }

  function basename(value) {
    return String(value || '').split(/[?#]/)[0].replace(/\\/g, '/').split('/').pop();
  }

  function imageCandidates(cardData) {
    const map = window.HOLO_CARD_IMAGES || {};
    const raw = cardData?.image;
    const file = basename(raw);
    const id = String(cardData?.id || '');
    const number = String(cardData?.cardNumber || '');
    const setFolder = number.match(/^(h(?:BP|SD|EB)\d+)/i)?.[1];
    const officialImage = setFolder && file
      ? `https://hololive-official-cardgame.com/wp-content/images/cardlist/${setFolder}/${file}`
      : null;
    const values = [
      raw,
      file ? map[file] : null,
      file ? map[file.toLowerCase()] : null,
      id ? map[id] : null,
      id ? map[`${id}.png`] : null,
      id ? map[`${id}.webp`] : null,
      number ? map[number] : null,
      officialImage
    ];
    const seen = new Set();
    return values.filter(value => {
      if (typeof value !== 'string' || !value.trim() || seen.has(value)) return false;
      seen.add(value);
      return true;
    });
  }

  function loadImage(src) {
    return new Promise(resolve => {
      let resolved = false;
      const finish = value => {
        if (resolved) return;
        resolved = true;
        resolve(value);
      };

      const img = new Image();
      img.onload = () => finish(img);
      img.onerror = () => finish(null);

      try {
        // 相対パスはGitHub Pagesのサブディレクトリを基準に解決する。
        const absolute = /^(data:|blob:|https?:)/i.test(src)
          ? src
          : new URL(src.replace(/^\.?\//, ''), document.baseURI).href;

        // 別オリジン画像だけCORSを要求する。同一オリジン・埋め込み画像には付けない。
        if (/^https?:/i.test(absolute)) {
          try {
            if (new URL(absolute).origin !== location.origin) img.crossOrigin = 'anonymous';
          } catch {}
        }
        img.src = absolute;
      } catch {
        finish(null);
      }
    });
  }

  async function imageFor(cardData) {
    for (const src of imageCandidates(cardData)) {
      const img = await loadImage(src);
      if (img) return img;
    }
    return null;
  }

  function roundedRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') ctx.roundRect(x, y, w, h, r);
    else ctx.rect(x, y, w, h);
  }

  function drawFallback(ctx, item, x, y, w, h) {
    ctx.fillStyle = '#eef2f7';
    roundedRect(ctx, x, y, w, h, 8);
    ctx.fill();
    ctx.fillStyle = '#1d2939';
    ctx.font = 'bold 17px sans-serif';
    const text = String(item?.name || 'カード画像なし');
    const maxWidth = w - 20;
    let line = '', lines = [];
    for (const ch of text) {
      if (ctx.measureText(line + ch).width > maxWidth && line) {
        lines.push(line);
        line = ch;
      } else line += ch;
    }
    if (line) lines.push(line);
    lines.slice(0, 5).forEach((value, i) => ctx.fillText(value, x + 10, y + 55 + i * 23));
    ctx.font = '12px sans-serif';
    ctx.fillText(item?.cardNumber || '', x + 10, y + h - 12);
  }

  async function exportDeck(deckInput, button) {
    patchKnownCheerNumber();
    const deck = normalizeDeck(deckInput);
    if (!deck) {
      alert('デッキ情報を読み取れませんでした。');
      return;
    }

    const oshi = card(deck.oshiId);
    const main = deck.main.flatMap(([id, count]) =>
      Array.from({ length: count }, () => card(id)).filter(Boolean));
    const cheers = deck.cheers.flatMap(([id, count]) =>
      Array.from({ length: count }, () => card(id)).filter(Boolean));

    if (!oshi && !main.length && !cheers.length) {
      alert('出力するカードがありません。');
      return;
    }

    const oldLabel = button?.textContent;
    if (button) {
      button.disabled = true;
      button.textContent = '画像を作成中…';
    }

    try {
      const unique = [...new Map([oshi, ...main, ...cheers]
        .filter(Boolean).map(c => [c.id, c])).values()];
      const imagePairs = await Promise.all(unique.map(async c => [c.id, await imageFor(c)]));
      const imageMap = new Map(imagePairs);

      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('画像作成用Canvasを利用できません。');

      const margin = 56, cardW = 148, cardH = 207, gap = 16, cols = 10;
      const rowHeight = cardH + 42;
      const mainRows = Math.ceil(main.length / cols);
      const cheerRows = Math.ceil(cheers.length / cols);
      const oshiBlock = oshi ? 285 : 0;
      const mainTitleY = margin + 92 + oshiBlock;
      const cheerTitleY = mainTitleY + 55 + mainRows * rowHeight + 55;

      canvas.width = margin * 2 + cols * cardW + (cols - 1) * gap;
      canvas.height = cheerTitleY + 45 + cheerRows * rowHeight + margin;

      ctx.fillStyle = '#101827';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 42px sans-serif';
      ctx.fillText(deck.name, margin, margin + 40);
      ctx.fillStyle = '#c4cfdd';
      ctx.font = '21px sans-serif';
      ctx.fillText(
        `推しホロメン ${oshi ? 1 : 0}枚　/　メインデッキ ${main.length}枚　/　エールデッキ ${cheers.length}枚`,
        margin, margin + 76
      );

      function drawCard(item, x, y, number) {
        const img = imageMap.get(item.id);
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,.35)';
        ctx.shadowBlur = 10;
        ctx.fillStyle = '#263449';
        roundedRect(ctx, x, y, cardW, cardH, 8);
        ctx.fill();
        ctx.shadowBlur = 0;

        if (img) {
          try {
            ctx.save();
            roundedRect(ctx, x, y, cardW, cardH, 8);
            ctx.clip();
            const scale = Math.max(cardW / img.width, cardH / img.height);
            const dw = img.width * scale, dh = img.height * scale;
            ctx.drawImage(img, x + (cardW - dw) / 2, y + (cardH - dh) / 2, dw, dh);
            ctx.restore();
          } catch {
            drawFallback(ctx, item, x, y, cardW, cardH);
          }
        } else {
          drawFallback(ctx, item, x, y, cardW, cardH);
        }

        ctx.fillStyle = '#f5c451';
        roundedRect(ctx, x + cardW - 38, y + 7, 30, 27, 7);
        ctx.fill();
        ctx.fillStyle = '#172033';
        ctx.font = 'bold 17px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(String(number), x + cardW - 23, y + 26);
        ctx.textAlign = 'left';
        ctx.restore();
      }

      function section(label, count, y) {
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 29px sans-serif';
        ctx.fillText(label, margin, y);
        ctx.fillStyle = '#c4cfdd';
        ctx.font = '20px sans-serif';
        ctx.fillText(`${count}枚`, margin + 265, y);
      }

      if (oshi) {
        section('推しホロメン', 1, margin + 125);
        drawCard(oshi, margin, margin + 145, 1);
      }

      section('メインデッキ', main.length, mainTitleY);
      main.forEach((item, i) => {
        drawCard(item, margin + (i % cols) * (cardW + gap),
          mainTitleY + 22 + Math.floor(i / cols) * rowHeight, i + 1);
      });

      section('エールデッキ', cheers.length, cheerTitleY);
      cheers.forEach((item, i) => {
        drawCard(item, margin + (i % cols) * (cardW + gap),
          cheerTitleY + 22 + Math.floor(i / cols) * rowHeight, i + 1);
      });

      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
      if (!blob) throw new Error('PNGを作成できませんでした。画像の読み込み元に問題がある可能性があります。');

      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${deck.name.replace(/[\\/:*?"<>|]/g, '_')}_デッキ.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch (error) {
      console.error('[deck-image-export]', error);
      alert(`画像出力に失敗しました。\n${error.message || error}`);
    } finally {
      if (button) {
        button.disabled = false;
        button.textContent = oldLabel || 'デッキ画像を出力（PNG）';
      }
    }
  }

  function addBuilderExportButton() {
    const root = document.querySelector('#builder-summary');
    if (!root || root.querySelector('#deck-image-export-builder')) return;
    const button = document.createElement('button');
    button.id = 'deck-image-export-builder';
    button.className = 'primary';
    button.type = 'button';
    button.textContent = 'デッキ画像を出力（PNG）';
    button.addEventListener('click', () => exportDeck(readBuilderDeck(), button));
    const save = root.querySelector('#save-draft');
    if (save) save.insertAdjacentElement('afterend', button);
    else root.append(button);
  }

  function addSavedDeckExportButtons() {
    const root = document.querySelector('#decks-list');
    if (!root) return;
    root.querySelectorAll('article.saved-deck').forEach(article => {
      if (article.querySelector('.deck-image-export-saved')) return;
      const button = document.createElement('button');
      button.className = 'deck-image-export-saved';
      button.type = 'button';
      button.textContent = 'デッキ画像を出力（PNG）';
      button.addEventListener('click', () => exportDeck(getSavedDeckFromArticle(article), button));
      article.append(button);
    });
  }

  function init() {
    // 必ずsite.jsのDECKLOG読込ボタンを使う前に補完する。
    patchKnownCheerNumber();
    const builder = document.querySelector('#builder-summary');
    const decks = document.querySelector('#decks-list');
    if (builder) new MutationObserver(addBuilderExportButton).observe(builder, { childList: true, subtree: true });
    if (decks) new MutationObserver(addSavedDeckExportButtons).observe(decks, { childList: true, subtree: true });
    addBuilderExportButton();
    addSavedDeckExportButtons();
  }

  // script.js / site.jsの読み込み後、ユーザー操作より先にカードDBを補完する。
  patchKnownCheerNumber();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
