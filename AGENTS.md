# AGENTS.md

このリポジトリで作業する AI（Claude Code・Codex など）向けの指示。決まりの元は My海馬の `20_開発/アプリ開発の規格.md`。

## 1. アプリの概要
しんごのポートフォリオサイト（https://mamamaki12.github.io/）。トップに「いま」（My海馬から自動で入る最近の更新）を出す。

## 2. 技術構成と Node のバージョン
- ビルドなしの HTML だけのサイト。`index.html` がトップ、`works/<作品名>/index.html` が作品の詳細、`images/` が画面写真
- 公開は GitHub Pages（`.github/workflows/pages.yml`。`main` への push と毎朝 6:07 に実行）
- `scripts/*.mjs` は Node 標準だけの小さなスクリプト。`package.json` は無く、Node のバージョンは指定していない（Actions の `ubuntu-latest` 同梱の Node を使う）。規格は Node 24。

## 3. セットアップ・テスト・ビルド
```sh
python3 -m http.server 4173      # http://localhost:4173 を開いて見る
node --test scripts/*.test.mjs   # 「いま」のしくみと SEO（sitemap・構造化データ）のテスト
```
- 作品を足したら `sitemap.xml` にも足し、構造化データも同じ形で入れる（`scripts/seo.test.mjs` が確かめる）。
- `googledacb7bfdaa89fa1d.html` は Google Search Console の確認用。消さない。
- 「いま」は公開サイトにそのまま出る。元は My海馬の `20_開発/ポートフォリオのいま.md`（書き方はそのノート）。

## 4. PRの作り方
- Anthropic 公式の `commit-commands` プラグインの `/commit-push-pr`（コミット・push・PR 作成を一度に行う）で作る。使うには `gh` の認証済みと、`git remote origin` の設定が必要。
- ブランチ名は「種類/短い説明」（`feat/` `fix/` `docs/` `chore/`）。AI が作る `claude/` と `codex/` もそのまま使ってよい。
- コミット文は日本語で、先頭に種類を付ける（例：`feat: ○○を追加`、`fix: ○○を直す`）。種類のあとのコロンは半角 `:`。

## 5. ローカルで確かめてから push する
- 変更は、まず上の手順でローカルで動かして確かめてから push する。
- ローカルで確かめられないときは、push の前にユーザーに伝えて、どうするか聞く。
- 本番のデータベース・本番の設定（環境変数など）・本番へのデプロイを、確かめる目的で直接さわらない。
- 作業の終わりに、ローカルで何を確かめたか（動かしたコマンドと結果）を伝える。

## 6. My海馬を最初に読む
このアプリの記録は、`mamamaki12/my-kaiba-ai`（Obsidian の保管庫）の `20_開発/進行中/mamamaki12.github.io/` にまだ無い（2026-12-06 時点）。

- 作業を始める前に、my-kaiba-ai の `AGENTS.md` と `エージェント共有/学び.md` を読む。
- そのフォルダーの `概要.md` を読む（必要なときだけ `機能.md`・`要望と不具合.md`）。
- 記録のフォルダーが無いときは、記録なしで作業し、記録を作るかをユーザーに聞く（フォルダーを勝手に作らない）。
- 作業が一区切りしたら（push した・プルリクエストを作った）、利用者に見える変更や大事な決定を記録して、my-kaiba-ai の main に push する。ユーザーに毎回頼まれなくてよい。
- 細かい手順は my-kaiba-ai の `AGENTS.md` の「アプリのリポジトリから使うとき」に従う。
- my-kaiba-ai が手元になければ取り込む。取り込めなければ記録なしで作業し、最後にそう伝える。
