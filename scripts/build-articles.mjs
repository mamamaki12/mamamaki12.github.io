// articles/*.md から記事ページと記事一覧を作る（公開のたびに動く。依存なし）
//   node scripts/build-articles.mjs <記事のフォルダー> <出力先（_site）>
// 出力：<出力先>/articles/index.html、<出力先>/articles/<名前>/index.html
// 出力先に sitemap.xml があれば、記事のページを足す
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync } from 'node:fs';
import { join, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

export const SITE = 'https://mamamaki12.github.io';

export const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// 先頭の --- 〜 --- から title / date / summary を読む
export function parseArticle(src, file = '') {
  const m = src.replace(/\r\n/g, '\n').match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!m) throw new Error(`${file}: 先頭に --- で囲んだ title・date が要ります`);
  const meta = {};
  for (const line of m[1].split('\n')) {
    const kv = line.match(/^(\w+):\s*(.*)$/);
    if (kv) meta[kv[1]] = kv[2].trim().replace(/^["「](.*)["」]$/, '$1');
  }
  if (!meta.title) throw new Error(`${file}: title がありません`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(meta.date ?? '')) throw new Error(`${file}: date は YYYY-MM-DD で書いてください`);
  return { meta, body: m[2] };
}

const safeUrl = (u) => (/^(https?:\/\/|\/|#|mailto:|\.{0,2}\/?[\w%-][^:]*$)/.test(u) ? u : '#');

// 文の中：コード・画像・リンク・太字・斜体
export function inline(text) {
  const codes = [];
  let s = text.replace(/`([^`]+)`/g, (_, c) => `\u0000${codes.push(`<code>${esc(c)}</code>`) - 1}\u0000`);
  s = esc(s);
  s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_, a, u) => `<img src="${safeUrl(u)}" alt="${a}" loading="lazy">`);
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t, u) => `<a href="${safeUrl(u)}">${t}</a>`);
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>');
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => codes[i]);
}

// 文章のかたまり：見出し・段落・箇条書き・引用・コード・表・区切り線
export function markdown(src) {
  const lines = src.replace(/\r\n/g, '\n').split('\n');
  const out = [];
  let i = 0;
  const para = [];
  const flush = () => { if (para.length) { out.push(`<p>${inline(para.join(' '))}</p>`); para.length = 0; } };
  const cells = (l) => l.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
  while (i < lines.length) {
    const l = lines[i];
    let m;
    if ((m = l.match(/^```(\w*)\s*$/))) {
      flush();
      const code = [];
      for (i++; i < lines.length && !/^```\s*$/.test(lines[i]); i++) code.push(lines[i]);
      i++;
      out.push(`<pre><code${m[1] ? ` class="lang-${m[1]}"` : ''}>${esc(code.join('\n'))}</code></pre>`);
    } else if ((m = l.match(/^(#{1,4})\s+(.*)$/))) {
      flush();
      const n = Math.max(m[1].length + 1, 2); // 記事の題名が h1 なので、本文の # は h2 から
      out.push(`<h${n}>${inline(m[2])}</h${n}>`);
      i++;
    } else if (/^(-{3,}|\*{3,})\s*$/.test(l)) {
      flush(); out.push('<hr>'); i++;
    } else if (/^>\s?/.test(l)) {
      flush();
      const q = [];
      for (; i < lines.length && /^>\s?/.test(lines[i]); i++) q.push(lines[i].replace(/^>\s?/, ''));
      out.push(`<blockquote>${markdown(q.join('\n'))}</blockquote>`);
    } else if (/^\s*([-*]|\d+\.)\s+/.test(l)) {
      flush();
      const ordered = /^\s*\d+\./.test(l);
      const items = [];
      for (; i < lines.length && /^\s*([-*]|\d+\.)\s+/.test(lines[i]); i++) items.push(lines[i].replace(/^\s*([-*]|\d+\.)\s+/, ''));
      const tag = ordered ? 'ol' : 'ul';
      out.push(`<${tag}>${items.map((t) => `<li>${inline(t)}</li>`).join('')}</${tag}>`);
    } else if (/^\|.*\|\s*$/.test(l) && /^\|?\s*:?-{2,}/.test(lines[i + 1] ?? '')) {
      flush();
      const head = cells(l);
      i += 2;
      const rows = [];
      for (; i < lines.length && /^\|.*\|\s*$/.test(lines[i]); i++) rows.push(cells(lines[i]));
      out.push(`<div class="table"><table><thead><tr>${head.map((c) => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
    } else if (l.trim() === '') {
      flush(); i++;
    } else {
      para.push(l.trim()); i++;
    }
  }
  flush();
  return out.join('\n');
}

const CSS = `
:root{--accent:#FF4B1F}
html{scroll-behavior:smooth}
body{margin:0;background:#0C0C0C;color:#EDEAE3;font-family:'Zen Kaku Gothic New',sans-serif;font-size:16px;line-height:1.8}
a{color:#EDEAE3}a:hover{color:var(--accent)}
a:focus-visible{outline:2px solid var(--accent);outline-offset:4px}
img{max-width:100%;height:auto}
header,main,footer{max-width:760px;margin:0 auto;padding-left:24px;padding-right:24px;box-sizing:border-box}
header{display:flex;align-items:center;justify-content:space-between;gap:24px;padding-top:20px;padding-bottom:20px;font-size:14px}
header a{display:inline-flex;align-items:center;min-height:44px;font-weight:700;text-decoration:none}
header span{font-family:'Archivo',sans-serif;font-stretch:125%;font-weight:600;letter-spacing:.08em;color:#9A968D}
main{padding-bottom:96px}
footer{padding-bottom:40px;font-size:13px;color:#9A968D}
.kicker{margin:32px 0 0;font-size:14px;font-weight:700;letter-spacing:.2em;color:var(--accent)}
h1{margin:8px 0 0;font-size:clamp(28px,5vw,44px);font-weight:900;line-height:1.35;overflow-wrap:anywhere}
.date{margin:12px 0 0;color:#9A968D;font-size:14px}
.body{margin-top:40px}
.body h2{margin:56px 0 0;padding-top:24px;border-top:1px solid #2A2926;font-size:clamp(22px,3.2vw,28px);line-height:1.5}
.body h3{margin:40px 0 0;font-size:20px;line-height:1.5}
.body h4{margin:32px 0 0;font-size:17px}
.body p,.body ul,.body ol,.body pre,.body blockquote,.body .table{margin:20px 0 0}
.body p,.body li{line-height:2;color:#DAD6CD;overflow-wrap:anywhere}
.body ul,.body ol{padding-left:1.4em}
.body li+li{margin-top:6px}
.body code{padding:.1em .4em;border-radius:4px;background:#1D1C1A;font-size:.9em}
.body pre{padding:16px;border:1px solid #2A2926;border-radius:6px;background:#141413;overflow-x:auto;line-height:1.6}
.body pre code{padding:0;background:none;font-size:14px}
.body blockquote{padding:4px 20px;border-left:3px solid var(--accent);color:#B8B4AA}
.body blockquote p{margin:12px 0}
.body hr{margin:48px 0;border:0;border-top:1px solid #2A2926}
.body .table{overflow-x:auto}
.body table{border-collapse:collapse;font-size:15px}
.body th,.body td{padding:8px 14px;border:1px solid #2A2926;text-align:left}
.body th{background:#141413}
.list{margin:40px 0 0;padding:0;list-style:none;border-bottom:1px solid #2A2926}
.list li{border-top:1px solid #2A2926}
.list a{display:block;padding:24px 0;text-decoration:none}
.list time{display:block;font-size:13px;color:#9A968D}
.list strong{display:block;margin-top:4px;font-size:clamp(18px,2.4vw,22px);line-height:1.5}
.list a:hover strong{color:var(--accent)}
.list span{display:block;margin-top:6px;font-size:14px;color:#B8B4AA;line-height:1.8}
.empty{margin-top:40px;color:#9A968D}
`;

const FONTS = `<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,100..900&amp;family=Zen+Kaku+Gothic+New:wght@400;500;700;900&amp;display=swap" rel="stylesheet">`;

function page({ title, desc, url, back, label, inner, ld }) {
  return `<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:type" content="${ld['@type'] === 'BlogPosting' ? 'article' : 'website'}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}/images/avatar.png">
<meta name="twitter:card" content="summary">
<meta name="theme-color" content="#0C0C0C">
<link rel="canonical" href="${url}">
${FONTS}
<style>${CSS}</style>
<script type="application/ld+json">
${JSON.stringify(ld, null, 2).replace(/</g, '\\u003c')}
</script>
</head>
<body>
<header>
<a href="${back.href}">${back.text}</a>
<span>${label}</span>
</header>
<main>
${inner}
</main>
<footer><a href="/about/">牧浦 慎悟</a>｜<a href="/">作品の一覧</a></footer>
</body>
</html>
`;
}

const person = { '@type': 'Person', '@id': `${SITE}/#person`, name: '牧浦 慎悟', url: `${SITE}/about/` };

export function renderArticle(slug, { meta, body }) {
  const url = `${SITE}/articles/${slug}/`;
  const desc = meta.summary || `${meta.title}｜牧浦慎悟の記事`;
  return page({
    title: `${meta.title}｜しんごの記事`,
    desc,
    url,
    back: { href: '/articles/', text: '← 記事一覧' },
    label: 'ARTICLE',
    inner: `<p class="kicker">記事</p>
<h1>${esc(meta.title)}</h1>
<p class="date"><time datetime="${meta.date}">${meta.date}</time></p>
<div class="body">
${markdown(body)}
</div>`,
    ld: {
      '@context': 'https://schema.org',
      '@type': 'BlogPosting',
      headline: meta.title,
      description: desc,
      datePublished: meta.date,
      inLanguage: 'ja',
      mainEntityOfPage: url,
      author: person,
    },
  });
}

export function renderIndex(items) {
  const url = `${SITE}/articles/`;
  const list = items.length
    ? `<ul class="list">\n${items.map((a) => `<li><a href="/articles/${a.slug}/"><time datetime="${a.meta.date}">${a.meta.date}</time><strong>${esc(a.meta.title)}</strong>${a.meta.summary ? `<span>${esc(a.meta.summary)}</span>` : ''}</a></li>`).join('\n')}\n</ul>`
    : '<p class="empty">まだ記事はありません。</p>';
  return page({
    title: '記事一覧｜しんご',
    desc: 'アプリを作る中で思いついたことや学んだことを書いています。',
    url,
    back: { href: '/', text: '← しんご' },
    label: 'ARTICLES',
    inner: `<p class="kicker">記事</p>
<h1>思いついたこと・学んだこと</h1>
<p class="date">アプリを作る中で気づいたことを、書き留めています。</p>
${list}`,
    ld: { '@context': 'https://schema.org', '@type': 'Blog', name: 'しんごの記事', url, inLanguage: 'ja', author: person },
  });
}

// articles/*.md を読む。新しい順
export function load(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith('.md') && !f.startsWith('_'))
    .map((f) => {
      const slug = basename(f, '.md');
      if (!/^[a-z0-9][a-z0-9-]*$/.test(slug)) throw new Error(`${f}: ファイル名は英小文字・数字・ハイフンだけにしてください（URL になります）`);
      return { slug, ...parseArticle(readFileSync(join(dir, f), 'utf8'), f) };
    })
    .sort((a, b) => b.meta.date.localeCompare(a.meta.date) || a.slug.localeCompare(b.slug));
}

export function build(srcDir, outDir) {
  const items = load(srcDir);
  mkdirSync(join(outDir, 'articles'), { recursive: true });
  writeFileSync(join(outDir, 'articles', 'index.html'), renderIndex(items));
  for (const a of items) {
    mkdirSync(join(outDir, 'articles', a.slug), { recursive: true });
    writeFileSync(join(outDir, 'articles', a.slug, 'index.html'), renderArticle(a.slug, a));
  }
  const sm = join(outDir, 'sitemap.xml');
  if (existsSync(sm)) {
    const add = [{ loc: `${SITE}/articles/`, date: items[0]?.meta.date }, ...items.map((a) => ({ loc: `${SITE}/articles/${a.slug}/`, date: a.meta.date }))]
      .map((u) => `  <url>\n    <loc>${u.loc}</loc>${u.date ? `\n    <lastmod>${u.date}</lastmod>` : ''}\n  </url>\n`)
      .join('');
    writeFileSync(sm, readFileSync(sm, 'utf8').replace('</urlset>', `${add}</urlset>`));
  }
  return items;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [src = 'articles', out = '_site'] = process.argv.slice(2);
  const items = build(src, out);
  console.log(`記事 ${items.length} 件を ${out}/articles/ に作りました`);
}
