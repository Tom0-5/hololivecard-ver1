# ホロカ画像出力 修正版

このZIPは、アップロードされた hololivecard-ver1-main.zip の内容を基準に、画像参照だけを修正した差し替え用ファイルです。

## GitHubで置き換えるファイル
1. `moona-cards.js`
2. `cheer-cards.js`
3. `deck-image-export.js`

`index.html` は元の読み込み順を保った確認用コピーです。元の index.html はすでに
`moona-cards.js` → `cheer-cards.js` → `card-registry.js` → `decks.js` → `script.js` → `site.js` → `deck-image-export.js`
の順なので、通常は置き換え不要です。

## 変更点
- ZIP内で実在を確認した日本語ファイル名をカード番号に対応付けました。
- ムーナ画像を `assets/cards/` 前提から、リポジトリ直下の実ファイル名参照に変更しました。
- 青エールの正しいカードID `hY04-001_C` を使います。
- 画像出力は登録済み画像 → ZIP内で確認した対応画像 → GitHub全体画像一覧 → カード番号/名前検索の順で探します。
- 対戦エンジン、デッキ保存、Decklog読み込み処理は変更していません。

## 注意
アップロードされたZIP内には `hY04-001_C.png` というローカル画像は含まれていません。
そのため青エールは `cheer-cards.js` の公式画像URLを使います。外部サイト側の画像URLやCORS設定によっては、PNG出力時に青エールだけ代替表示になる可能性があります。
