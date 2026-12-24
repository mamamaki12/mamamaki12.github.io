import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { markdown, inline, parseArticle, build } from './build-articles.mjs';

test('HTML は無害にして、コードの中は変換しない', () => {
  assert.equal(inline('<script>alert(1)</script>'), '&lt;script&gt;alert(1)&lt;/script&gt;');
  assert.equal(inline('`**a** <b>`'), '<code>**a** &lt;b&gt;</code>');
});

test('危ないリンクは使えない', () => {
  assert.match(inline('[x](javascript:alert(1))'), /href="#"/);
  assert.match(inline('[x](https://example.com/a?b=1&c=2)'), /href="https:\/\/example.com\/a\?b=1&amp;c=2"/);
});

test('見出し・箇条書き・コード・表・引用', () => {
  const html = markdown('# 題\n\n本文 **太字**\n\n- a\n- b\n\n1. x\n\n```js\nconst a = "<b>";\n```\n\n> 引用\n\n| 列1 | 列2 |\n| --- | --- |\n| 1 | 2 |');
  assert.match(html, /<h2>題<\/h2>/);
  assert.match(html, /<strong>太字<\/strong>/);
  assert.match(html, /<ul><li>a<\/li><li>b<\/li><\/ul>/);
  assert.match(html, /<ol><li>x<\/li><\/ol>/);
  assert.match(html, /<pre><code class="lang-js">const a = &quot;&lt;b&gt;&quot;;<\/code><\/pre>/);
  assert.match(html, /<blockquote><p>引用<\/p><\/blockquote>/);
  assert.match(html, /<th>列1<\/th>[\s\S]*<td>2<\/td>/);
});

test('title と date が無いと止まる', () => {
  assert.throws(() => parseArticle('本文だけ', 'a.md'), /title/);
  assert.throws(() => parseArticle('---\ntitle: a\ndate: きょう\n---\n', 'a.md'), /date/);
});

test('記事ページと一覧ができ、_ の下書きと名前の悪いものは扱いが違う', () => {
  const d = mkdtempSync(join(tmpdir(), 'art-'));
  const src = join(d, 'articles'), out = join(d, '_site');
  mkdirSync(src); mkdirSync(out);
  writeFileSync(join(out, 'sitemap.xml'), '<urlset>\n</urlset>\n');
  writeFileSync(join(src, 'old.md'), '---\ntitle: 古い\ndate: 2026-01-01\n---\n本文A');
  writeFileSync(join(src, 'new.md'), '---\ntitle: 新しい\ndate: 2026-02-01\nsummary: 要約\n---\n本文B');
  writeFileSync(join(src, '_draft.md'), '---\ntitle: 下書き\ndate: 2026-03-01\n---\n');
  build(src, out);
  const index = readFileSync(join(out, 'articles/index.html'), 'utf8');
  assert.ok(index.indexOf('新しい') < index.indexOf('古い'));
  assert.ok(!index.includes('下書き'));
  assert.ok(!existsSync(join(out, 'articles/_draft')));
  assert.match(readFileSync(join(out, 'articles/new/index.html'), 'utf8'), /BlogPosting/);
  const sm = readFileSync(join(out, 'sitemap.xml'), 'utf8');
  assert.match(sm, /\/articles\/new\//);
  assert.match(sm, /\/articles\/old\//);
  writeFileSync(join(src, 'Bad Name.md'), '---\ntitle: a\ndate: 2026-01-01\n---\n');
  assert.throws(() => build(src, out), /ファイル名/);
});
