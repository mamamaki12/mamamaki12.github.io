// 全ページ共通の動き（見出しのタイピング・数字のカウントアップ・マーキー・フェードイン・メニュー）。
// 見た目は site.css。「視差効果を減らす」設定の人には、メニューの開閉以外は動かさない。
(function () {
  document.documentElement.classList.add('js');
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var each = function (sel, fn) { document.querySelectorAll(sel).forEach(fn); };
  var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };

  // data-type="かごしま>鹿児島|で、|/|…"：| で区切った順に打つ。「読み>漢字」は変換、/ は改行
  async function type(h1) {
    var box = document.createElement('span'), typing = document.createElement('u');
    var done = document.createTextNode('');
    box.className = 'typed';
    box.setAttribute('aria-hidden', 'true');
    box.append(done, typing, document.createElement('i'));
    h1.append(box);
    await Promise.race([document.fonts.ready, wait(1000)]);
    for (var part of h1.dataset.type.split('|')) {
      if (part === '/') { done.data += '\n'; await wait(120); continue; }
      var pair = part.split('>');
      for (var c of pair[0]) {
        if (pair[1]) typing.textContent += c; else done.data += c;
        await wait(75);
      }
      if (pair[1]) {
        await wait(180);
        typing.textContent = '';
        done.data += pair[1];
        await wait(180);
      }
    }
    await wait(1500);
    h1.classList.add('done');
    box.remove();
  }

  function count(el) {
    var to = Number(el.dataset.count), start = performance.now();
    requestAnimationFrame(function tick(now) {
      var t = Math.min(Math.max(now - start, 0) / 1600, 1);
      el.textContent = Math.round(to * (1 - Math.pow(1 - t, 3)));
      if (t < 1) requestAnimationFrame(tick);
    });
  }

  // 画面に入ったら 1 回だけ fn を呼ぶ
  function onEnter(els, fn) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        io.unobserve(e.target);
        fn(e.target);
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    els.forEach(function (el) { io.observe(el); });
  }

  function marquee(el) {
    var row = el.querySelector('.marquee-row');
    row.style.animationDuration = row.offsetWidth / 60 + 's'; // 画面の幅が変わっても、1 秒に 60px の速さにそろえる
    var copy = row.cloneNode(true); // 2 回分並べて、半分流れたら頭に戻す
    copy.querySelectorAll('a').forEach(function (a) { a.tabIndex = -1; a.setAttribute('aria-hidden', 'true'); }); // 2 回目は押せるだけ。Tab と読み上げは 1 回目だけ
    row.append.apply(row, copy.childNodes);
    // Tab で選んだ名前まで動かす。離れたら流れる位置に戻す
    row.addEventListener('focusin', function (e) { if (e.target.matches(':focus-visible')) e.target.scrollIntoView({ block: 'nearest', inline: 'center' }); });
    row.addEventListener('focusout', function () { row.parentNode.scrollLeft = 0; });
    el.classList.add('on');
  }

  function menu() {
    var open = document.createElement('button'), d = document.createElement('dialog');
    open.type = 'button';
    open.className = 'menu-btn';
    open.textContent = 'メニュー';
    open.setAttribute('aria-haspopup', 'dialog');
    d.className = 'drawer';
    d.setAttribute('aria-label', 'メニュー');
    d.innerHTML = '<div class="drawer-in"><button type="button" class="menu-btn">閉じる</button><nav aria-label="サイト内"><ul>' +
      [['/', 'トップ'], ['/#works', '作品'], ['/about/', '自己紹介'], ['/#contact', '連絡']].map(function (x) {
        return '<li><a href="' + x[0] + '"' + (x[0] === location.pathname ? ' aria-current="page"' : '') + '>' + x[1] + '</a></li>';
      }).join('') + '</ul></nav></div>';
    open.addEventListener('click', function () { d.showModal(); });
    // 閉じるボタン・リンク・外側（dialog 自身が押されたとき）で閉じる。Esc は dialog の標準の動き
    d.addEventListener('click', function (e) { if (e.target === d || e.target.closest('button, a')) d.close(); });
    document.querySelector('header').append(open);
    document.body.append(d);
  }

  document.addEventListener('DOMContentLoaded', function () {
    menu();
    if (still) return;
    each('h1[data-type]', type);
    each('.marquee', marquee);

    var nums = document.querySelectorAll('[data-count]');
    nums.forEach(function (el) { el.style.minWidth = 'calc(' + el.dataset.count.length + ' * (1ch - .03em))'; el.textContent = '0'; });
    onEnter(nums, count);

    // 開いたときに見えている所はそのまま。下にある所だけ、現れるまで隠しておく
    var rows = [].filter.call(document.querySelectorAll('main > section > :not(ol), main > section > ol > li, main > a, main > .shots'), function (el) {
      return el.getBoundingClientRect().top >= innerHeight;
    });
    rows.forEach(function (el) { el.classList.add('wait'); });
    onEnter(rows, function (el) {
      el.classList.remove('wait');
      el.animate([{ opacity: 0, transform: 'translateY(24px)' }, { opacity: 1, transform: 'none' }], { duration: 600, easing: 'cubic-bezier(.2,.8,.2,1)' });
    });
  });
})();
