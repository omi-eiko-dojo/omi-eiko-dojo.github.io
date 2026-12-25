/* =====================================================================
   近江栄光道場　script.js
   ---------------------------------------------------------------------
   ふだんの更新では、このファイルは編集しません（更新は data.js だけ）。
   このファイルの役割：
     1. スマートフォンのメニューの開閉
     2. data.js の内容（お知らせ・大会の結果・稽古日・料金・連絡先・テーマ・保護者の声）を各ページに表示
     3. 公開前チェック（「【要入力】」「【要確認】」が残っていたら黄色で知らせる）
   外部のサービスやライブラリは使っていません。
   ===================================================================== */
(function () {
  'use strict';

  var doc = document;
  doc.documentElement.classList.add('js');

  var D = window.DOJO || null;

  /* ---------- 小さな道具 ---------- */
  function $(sel, ctx) { return (ctx || doc).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || doc).querySelectorAll(sel)); }
  function el(tag, className, text) {
    var node = doc.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }
  function clear(node) { while (node.firstChild) node.removeChild(node.firstChild); }
  function str(v) { return (v === undefined || v === null) ? '' : String(v).trim(); }
  function list(v) { return Array.isArray(v) ? v : []; }
  function isPending(v) { return /【要(?:入力|確認)/.test(str(v)); }
  function isFilled(v) { return str(v) !== '' && !isPending(v); }
  function isHttpUrl(v) { return /^https?:\/\/\S+$/i.test(str(v)); }

  function parseDate(s) {
    var m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(str(s));
    return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
  }
  function formatDate(s) {
    var d = parseDate(s);
    return d ? d.getFullYear() + '年' + (d.getMonth() + 1) + '月' + d.getDate() + '日' : str(s);
  }
  function machineDate(s) {
    var d = parseDate(s);
    if (!d) return '';
    function pad(n) { return n < 10 ? '0' + n : String(n); }
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function paragraphs(parent, text, className) {
    str(text).split(/\n+/).forEach(function (line) {
      if (str(line) !== '') parent.appendChild(el('p', className || '', line));
    });
  }
  function externalLink(a) { a.target = '_blank'; a.rel = 'noopener'; }
  // 「・」「、」のあと、「（」の前、空白のところだけで改行し、語や時刻の途中では改行しない（体験の案内で使う）
  function keepWords(node, text) {
    var parts = str(text).replace(/([・、 ])/g, '$1\n').replace(/（/g, '\n（').split('\n');
    parts.forEach(function (part) { if (part) node.appendChild(el('span', 'nobr', part)); });
    return node;
  }
  function show(key, visible) {
    $$('[data-dojo-show="' + key + '"]').forEach(function (node) { node.hidden = !visible; });
  }
  function fill(key, render) {
    $$('[data-dojo="' + key + '"]').forEach(function (node) {
      try { render(node); } catch (e) { if (window.console) console.error('[dojo] ' + key, e); }
    });
  }

  /* ---------- 1. メニュー（スマートフォン） ---------- */
  var menuBtn = $('.menu-btn');
  var nav = $('#gnav');
  var header = $('.site-header');

  function setMenu(open) {
    if (!menuBtn || !nav) return;
    nav.classList.toggle('is-open', open);
    doc.body.classList.toggle('menu-open', open);
    menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    var label = $('.menu-btn__text', menuBtn);
    if (label) label.textContent = open ? '閉じる' : 'メニュー';
    if (open && header) {
      var bottom = header.getBoundingClientRect().bottom;
      nav.style.maxHeight = Math.max(200, window.innerHeight - bottom) + 'px';
    } else {
      nav.style.maxHeight = '';
    }
  }
  if (menuBtn && nav) {
    menuBtn.addEventListener('click', function () {
      setMenu(menuBtn.getAttribute('aria-expanded') !== 'true');
    });
    doc.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && menuBtn.getAttribute('aria-expanded') === 'true') {
        setMenu(false);
        menuBtn.focus();
      }
    });
    nav.addEventListener('click', function (e) {
      if (e.target && e.target.closest && e.target.closest('a')) setMenu(false);
    });
    window.addEventListener('resize', function () {
      if (menuBtn.getAttribute('aria-expanded') === 'true') setMenu(false);
    });
  }

  // 画面下の申し込みバー：同じボタンが画面内に見えている間は隠す
  var ctaBar = $('.cta-bar');
  if (ctaBar && 'IntersectionObserver' in window) {
    var seen = [];
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        var i = seen.indexOf(entry.target);
        if (entry.isIntersecting && i === -1) seen.push(entry.target);
        if (!entry.isIntersecting && i !== -1) seen.splice(i, 1);
      });
      ctaBar.classList.toggle('is-away', seen.length > 0);
    }, { threshold: 0.6 });
    $$('.header-cta, .hero__cta .btn, .band .btn, .gnav__cta .btn').forEach(function (btn) { observer.observe(btn); });
  }

  // よくある質問のカード：質問の数を数える／イラストのファイルがないカードは、イラストの枠を隠す
  $$('[data-dojo="qa-count"]').forEach(function (node) {
    var section = node.closest('section');
    var count = section ? $$('.qa__item', section).length : 0;
    if (count > 0) node.textContent = String(count);
  });
  $$('.qa__fig img').forEach(function (img) {
    function hideFigure() {
      var fig = img.closest('.qa__fig');
      if (fig) fig.hidden = true;
    }
    if (img.complete && img.naturalWidth === 0) hideFigure();
    else img.addEventListener('error', hideFigure);
  });

  /* ---------- 2. data.js の内容を表示 ---------- */

  // 今年のテーマ
  function renderTheme() {
    var t = D.theme || {};
    var words = list(t.words).map(str).filter(Boolean);
    if (!words.length) return;
    var label = (str(t.year) ? str(t.year) + '年のテーマ' : '今年のテーマ') + '「' + words.join('・') + '」';
    fill('theme-year', function (node) { if (str(t.year)) node.textContent = str(t.year); });
    fill('theme-words', function (node) {
      clear(node);
      words.forEach(function (w) { node.appendChild(el('span', '', w)); });
    });
    fill('theme-label', function (node) { node.textContent = label; });
    fill('theme-message', function (node) { if (str(t.message)) node.textContent = str(t.message); });
  }

  // お問い合わせ先
  function renderContact() {
    var c = D.contact || {};
    var methods = [
      {
        value: c.formUrl, kind: 'url',
        title: '申し込みフォーム',
        text: '',
        label: 'フォームを開く'
      },
      {
        value: c.lineUrl, kind: 'url',
        title: 'LINE',
        text: 'LINEで道場にメッセージをお送りいただけます。友だち追加のうえ、ご用件をお知らせください。',
        label: 'LINEで問い合わせる'
      },
      {
        value: c.email, kind: 'email',
        title: 'メール',
        text: 'メールでのお問い合わせは、こちらのアドレスへお送りください。',
        label: 'メールを送る'
      }
    ];

    // 申し込みボタンの下に出す案内（書かれているものだけ）
    var facts = [
      ['体験の費用', '無料です'],
      ['体験できる日', c.trialDays],
      ['持ち物', c.trialBring],
      ['お返事', c.replyNote ? str(c.replyNote).replace(/お返事します。?$/, 'メールでお返事します') : '']
    ].filter(function (f) { return str(f[1]) !== ''; });

    fill('contact', function (box) {
      clear(box);
      var count = 0;
      methods.forEach(function (m) {
        var value = str(m.value);
        if (value === '') return;
        var card = el('div', 'method' + (count === 0 ? ' method--main' : ''));
        card.appendChild(el('h3', 'method__title', m.title));
        if (m.text) card.appendChild(el('p', 'method__text', m.text));

        var valid = m.kind === 'email' ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) : isHttpUrl(value);
        if (isPending(value)) {
          card.appendChild(el('p', 'note', value));
        } else if (!valid) {
          card.appendChild(el('p', 'note', '【要確認：' + (m.kind === 'email' ? 'メールアドレス' : 'URL') + 'の書き方（data.js の contact）】'));
        } else {
          var a = el('a', 'btn btn--block' + (count === 0 ? ' btn--primary btn--large' : ''), m.label);
          if (m.kind === 'email') {
            a.href = 'mailto:' + value;
            card.appendChild(a);
            card.appendChild(el('p', 'note', value));
          } else {
            a.href = value;
            externalLink(a);
            card.appendChild(a);
          }
        }
        if (count === 0 && facts.length) {
          var dl = el('dl', 'method__facts');
          facts.forEach(function (f) {
            var row = el('div', 'method__fact');
            row.appendChild(el('dt', '', f[0]));
            row.appendChild(keepWords(el('dd'), f[1]));
            dl.appendChild(row);
          });
          card.appendChild(dl);
        }
        box.appendChild(card);
        count += 1;
      });
      if (count === 0) {
        box.appendChild(el('p', '', 'お問い合わせ窓口は、ただいま準備中です。'));
      }
    });

    fill('contact-reply', function (node) {
      var note = str(c.replyNote);
      if (note === '') { node.hidden = true; return; }
      node.textContent = note;
    });

    // 稽古日・場所のページ：体験できる日
    show('trial', str(c.trialDays) !== '');
    fill('trial-days', function (node) {
      if (str(c.trialDays) === '') return;
      clear(node);
      keepWords(node, c.trialDays);
    });
  }

  // SNS（Instagram・Facebook）。URLが正しく書かれているものだけを表示する
  // マーク（instagramIcon・facebookIcon）は、文字の左に出す。画像が見つからないときは、文字だけにする
  function renderSns() {
    var c = D.contact || {};
    var items = [
      { url: c.instagramUrl, icon: c.instagramIcon, label: 'Instagram' },
      { url: c.facebookUrl, icon: c.facebookIcon, label: 'Facebook' }
    ].filter(function (s) { return isHttpUrl(s.url); });

    show('sns', items.length > 0);
    fill('sns', function (ul) {
      clear(ul);
      var asButtons = ul.classList.contains('sns--buttons');
      items.forEach(function (s) {
        var li = el('li', 'sns__item');
        var a = el('a', asButtons ? 'btn sns__link' : 'sns__link');
        var label = el('span', 'sns__label', s.label);
        if (str(s.icon) && !isPending(s.icon)) {
          var img = doc.createElement('img');
          img.className = 'sns__icon';
          img.alt = '';   // 名前は文字（ページ下ではマークだけ表示し、文字は読み上げ用に残す）で伝える
          // ページ下のリンクは、マークだけを表示する。マークが読み込めないときは、文字を表示する
          if (!asButtons) { a.className += ' sns__link--icon'; label.className += ' vh'; }
          img.addEventListener('error', function () {
            if (img.parentNode) img.parentNode.removeChild(img);
            a.className = a.className.replace(' sns__link--icon', '');
            label.className = 'sns__label';
          });
          img.src = str(s.icon);
          a.appendChild(img);
        }
        a.appendChild(label);
        a.href = str(s.url);
        externalLink(a);
        li.appendChild(a);
        ul.appendChild(li);
      });
      ul.hidden = items.length === 0;
    });
  }

  // 稽古日・場所
  function mapHref(v) {
    if (isHttpUrl(v.mapUrl)) return str(v.mapUrl);
    if (isFilled(v.address)) {
      // 場所名の（　）の中は、地図の検索には使わない
      var name = isFilled(v.venue) ? str(v.venue).replace(/[（(][^）)]*[）)]/g, '').trim() : '';
      return 'https://www.google.com/maps/search/?api=1&query=' +
        encodeURIComponent((name ? name + ' ' : '') + str(v.address));
    }
    return '';
  }
  // 場所名の（　）の部分は、途中で改行されないよう、ひとかたまりにする
  function venueName(className, name) {
    var node = el('span', className);
    var m = /^(.+?)([（(][^（()）]*[）)])$/.exec(str(name));
    if (m) {
      node.appendChild(doc.createTextNode(m[1]));
      node.appendChild(el('span', 'venue__sub', m[2]));
    } else {
      node.textContent = str(name);
    }
    return node;
  }
  function venueRow(dl, label) {
    var row = el('div', 'venue__row');
    row.appendChild(el('dt', 'venue__label', label));
    var dd = el('dd', 'venue__value');
    row.appendChild(dd);
    dl.appendChild(row);
    return dd;
  }
  function renderSchedule() {
    var venues = list(D.schedule).filter(function (v) { return v && str(v.area) !== ''; });

    fill('schedule', function (box) {
      if (!venues.length) return;   // 何も書かれていないときは、ページにもとからある案内文を残す
      clear(box);
      venues.forEach(function (v) {
        var card = el('article', 'venue');

        // 写真（建物の外観）。ファイルが見つからないときは、枠ごと出さない
        if (str(v.photo)) {
          var fig = el('figure', 'venue__photo');
          var frame = el('div', 'photo photo--32');
          var img = doc.createElement('img');
          img.alt = (str(v.venue).replace(/[（(][^）)]*[）)]/g, '').trim() || str(v.area)) + 'の外観';
          img.loading = 'lazy';
          img.addEventListener('error', function () {
            fig.hidden = true;
            refreshPrecheck(refreshPrecheck.extra);
          });
          img.src = str(v.photo);
          frame.appendChild(img);
          fig.appendChild(frame);
          if (str(v.photoCredit)) fig.appendChild(el('figcaption', 'venue__credit', v.photoCredit));
          card.appendChild(fig);
        }

        card.appendChild(el('h3', 'venue__area', v.area));
        var dl = el('dl', 'venue__info');

        // 場所
        if (str(v.venue) || str(v.address)) {
          var place = venueRow(dl, '場所');
          if (str(v.venue)) place.appendChild(venueName('venue__name', v.venue));
          if (str(v.address)) place.appendChild(el('span', 'venue__addr', v.address));
          var href = mapHref(v);
          if (href) {
            var a = el('a', 'venue__map', '地図を見る（Googleマップ）');
            a.href = href;
            externalLink(a);
            place.appendChild(a);
          }
        }

        // 日時
        var sessions = list(v.sessions).filter(function (s) { return s && (str(s.day) !== '' || str(s.time) !== ''); });
        if (sessions.length || str(v.note)) {
          var when = venueRow(dl, '日時');
          if (sessions.length) {
            var ul = el('ul', 'sessions');
            sessions.forEach(function (s) {
              var li = el('li', 'sessions__item');
              var line = el('span', 'sessions__when');
              line.appendChild(el('span', 'sessions__day', s.day));
              line.appendChild(doc.createTextNode(' '));
              line.appendChild(el('span', 'sessions__time', s.time));
              li.appendChild(line);
              var label = str(s.label) || (str(s.target) ? '対象：' + str(s.target) : '');
              if (label) li.appendChild(el('span', 'sessions__label', label));
              ul.appendChild(li);
            });
            when.appendChild(ul);
          }
          if (str(v.note)) when.appendChild(el('p', 'venue__note', v.note));
        }

        // 対象
        if (str(v.target)) venueRow(dl, '対象').textContent = str(v.target);

        if (dl.childNodes.length) card.appendChild(dl);

        // 2枚目からの写真（入口・館内など）
        var more = list(v.photos).filter(function (p) { return p && isFilled(p.file); });
        if (more.length) {
          var gallery = el('ul', 'venue__more');
          more.forEach(function (p) {
            var item = el('li');
            var fig2 = el('figure');
            var frame2 = el('div', 'photo photo--32');
            var img2 = doc.createElement('img');
            img2.alt = '';   // 説明は下の文字で伝わる
            img2.loading = 'lazy';
            img2.addEventListener('error', function () { item.hidden = true; });
            img2.src = str(p.file);
            frame2.appendChild(img2);
            fig2.appendChild(frame2);
            if (str(p.text)) fig2.appendChild(el('figcaption', '', p.text));
            item.appendChild(fig2);
            gallery.appendChild(item);
          });
          card.appendChild(gallery);
        }
        box.appendChild(card);
      });
    });

    fill('schedule-brief', function (ul) {
      if (!venues.length) return;
      clear(ul);
      venues.forEach(function (v) {
        var li = el('li', 'brief__item');
        li.appendChild(el('span', 'brief__area', v.area));
        li.appendChild(venueName('brief__venue', v.venue));
        ul.appendChild(li);
      });
    });
  }

  // 料金
  function priceRows(rows) {
    var dl = el('dl', 'prices');
    list(rows).forEach(function (r) {
      if (!r || str(r.name) === '') return;
      var row = el('div', 'prices__row');
      row.appendChild(el('dt', 'prices__name', r.name));
      var dd = el('dd', 'prices__price');
      if (Array.isArray(r.price)) {
        r.price.forEach(function (line) { dd.appendChild(el('span', 'prices__line', line)); });
        row.className += ' prices__row--stack';
      } else {
        dd.textContent = str(r.price);
      }
      row.appendChild(dd);
      if (str(r.note)) row.appendChild(el('dd', 'prices__note', r.note));
      dl.appendChild(row);
    });
    return dl;
  }
  function planList(rows) {
    var ul = el('ul', 'plans');
    list(rows).forEach(function (r) {
      if (!r || str(r.name) === '') return;
      var li = el('li', 'plans__item');
      li.appendChild(el('span', 'plans__name', r.name));
      var price = el('span', 'plans__price', str(r.price));
      price.appendChild(el('span', 'plans__unit', '／月'));
      li.appendChild(price);
      ul.appendChild(li);
    });
    return ul;
  }
  function renderFees() {
    var f = D.fees || {};
    var groups = { 'fees-initial': f.initial, 'fees-gear': f.gear, 'fees-exam': f.exam };
    var notes = {
      'fees-monthly-note': f.monthlyNote, 'fees-payment-note': f.paymentNote,
      'fees-gear-note': f.gearNote, 'fees-other-note': f.otherNote
    };

    fill('fees-monthly', function (box) {
      if (!list(f.monthly).length) return;
      clear(box);
      box.appendChild(planList(f.monthly));
    });
    Object.keys(groups).forEach(function (key) {
      fill(key, function (box) {
        if (!list(groups[key]).length) return;
        clear(box);
        box.appendChild(priceRows(groups[key]));
      });
    });
    Object.keys(notes).forEach(function (key) {
      fill(key, function (node) {
        var text = str(notes[key]);
        if (text === '') { node.hidden = true; return; }
        node.textContent = text;
      });
    });
    fill('fees-asof', function (node) {
      var text = str(f.asOf);
      if (text === '') { node.hidden = true; return; }
      node.textContent = '※ 料金は ' + text + ' 現在のものです。';
    });
  }

  // お知らせ
  function sortedNews() {
    return list(D.news)
      .filter(function (n) { return n && str(n.title) !== ''; })
      .map(function (n, i) { return { item: n, index: i, time: parseDate(n.date) }; })
      .sort(function (a, b) {
        var ta = a.time ? a.time.getTime() : Infinity;   // 日付が未入力のものは先頭に置く
        var tb = b.time ? b.time.getTime() : Infinity;
        if (tb !== ta) return tb > ta ? 1 : -1;
        return a.index - b.index;
      });
  }
  function newsId(entry) {
    return 'news-' + (machineDate(entry.item.date) || 'draft') + '-' + (entry.index + 1);
  }
  function newsMeta(parent, n) {
    var time = el('time', 'news__date', formatDate(n.date));
    var machine = machineDate(n.date);
    if (machine) time.setAttribute('datetime', machine);
    parent.appendChild(time);
    if (str(n.category)) parent.appendChild(el('span', 'news__cat', n.category));
  }
  function renderNews() {
    var all = sortedNews();
    var hasNews = all.length > 0;
    $$('[data-nav="news"]').forEach(function (a) {
      var li = a.closest('li');
      if (li) li.hidden = !hasNews;
    });

    var site = D.site || {};
    var limit = Number(site.newsOnHome) > 0 ? Number(site.newsOnHome) : 3;
    var maxAge = Number(site.newsHomeMaxAgeDays) > 0 ? Number(site.newsHomeMaxAgeDays) : 0;
    var now = Date.now();
    var recent = all.filter(function (e) {
      if (!maxAge || !e.time) return true;
      return (now - e.time.getTime()) / 86400000 <= maxAge;
    }).slice(0, limit);

    show('news', recent.length > 0);
    fill('news-latest', function (ul) {
      clear(ul);
      recent.forEach(function (e) {
        var li = el('li', 'news__item');
        var a = el('a', 'news__link');
        a.href = 'news.html#' + newsId(e);
        newsMeta(a, e.item);
        a.appendChild(el('span', 'news__title', e.item.title));
        li.appendChild(a);
        ul.appendChild(li);
      });
    });

    fill('news-all', function (box) {
      if (!hasNews) return;   // 1件もないときは、ページにもとからある案内文を残す
      clear(box);
      all.forEach(function (e) {
        var n = e.item;
        var article = el('article', 'article');
        article.id = newsId(e);
        var meta = el('div', 'article__meta');
        newsMeta(meta, n);
        article.appendChild(meta);
        article.appendChild(el('h2', 'article__title', n.title));

        // 写真（大会の記事など）。ファイルが見つからないときは、枠ごと出さない
        if (isFilled(n.photo)) {
          var fig = el('figure', 'article__photo');
          var img = doc.createElement('img');
          img.alt = str(n.photoAlt) || str(n.title);
          img.loading = 'lazy';
          img.decoding = 'async';
          img.addEventListener('error', function () { fig.hidden = true; });
          img.src = str(n.photo);
          fig.appendChild(img);
          article.appendChild(fig);
        }
        if (str(n.body)) {
          var body = el('div', 'article__body');
          paragraphs(body, n.body);
          article.appendChild(body);
        }

        // 大会結果（groups：部ごとの結果）
        var groups = list(n.groups).map(function (g) {
          return { title: g ? str(g.title) : '', items: g ? list(g.items).map(str).filter(Boolean) : [] };
        }).filter(function (g) { return g.items.length > 0; });
        if (groups.length) {
          var res = el('div', 'article__results');
          res.appendChild(el('p', 'article__label', '大会結果'));
          groups.forEach(function (g) {
            if (g.title) res.appendChild(el('p', 'article__group', g.title));
            var ul = el('ul', 'plain-list');
            g.items.forEach(function (text) { ul.appendChild(el('li', '', text)); });
            res.appendChild(ul);
          });
          article.appendChild(res);
        }
        if (str(n.note)) {
          var note = el('div', 'article__note');
          paragraphs(note, n.note);
          article.appendChild(note);
        }
        if (isHttpUrl(n.linkUrl)) {
          var p = el('p', 'article__link');
          var a = el('a', 'more', str(n.linkLabel) || 'くわしく見る');
          a.href = str(n.linkUrl);
          externalLink(a);
          p.appendChild(a);
          article.appendChild(p);
        }
        box.appendChild(article);
      });
    });
  }

  // 保護者の声（トップページ）。1件もないときは、欄ごと出さない
  function renderVoices() {
    var voices = list(D.voices).filter(function (v) { return v && isFilled(v.text); });
    show('voices', voices.length > 0);
    fill('voices', function (ul) {
      clear(ul);
      voices.forEach(function (v) {
        var li = el('li', 'voices__item');
        li.appendChild(el('p', 'voices__text', v.text));
        if (str(v.who)) li.appendChild(el('p', 'voices__who', v.who));
        ul.appendChild(li);
      });
    });
  }

  /* ---------- 3. 公開前チェック ---------- */
  var TODO_ONE = /【要(?:入力|確認)[^】]*】/;
  var banner = null;

  function markTodos() {
    var walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT, null);
    var targets = [];
    var node;
    while ((node = walker.nextNode())) {
      var parent = node.parentNode;
      if (!parent || /^(SCRIPT|STYLE|NOSCRIPT|MARK|TEXTAREA|TITLE)$/.test(parent.nodeName)) continue;
      if (TODO_ONE.test(node.nodeValue)) targets.push(node);
    }
    targets.forEach(function (textNode) {
      var text = textNode.nodeValue;
      var frag = doc.createDocumentFragment();
      var re = /【要(?:入力|確認)[^】]*】/g;
      var last = 0;
      var m;
      while ((m = re.exec(text))) {
        if (m.index > last) frag.appendChild(doc.createTextNode(text.slice(last, m.index)));
        frag.appendChild(el('mark', 'todo', m[0]));
        last = m.index + m[0].length;
      }
      if (last < text.length) frag.appendChild(doc.createTextNode(text.slice(last)));
      textNode.parentNode.replaceChild(frag, textNode);
    });
  }

  function refreshPrecheck(extraMessages) {
    var count = $$('mark.todo').filter(function (m) { return !m.closest('[hidden]'); }).length;
    var messages = [];
    if (count > 0) {
      messages.push('公開前チェック：このページに、未入力・未確認の項目が ' + count + ' 件あります（黄色の部分）。');
    }
    list(extraMessages).forEach(function (t) { messages.push(t); });
    refreshPrecheck.extra = list(extraMessages);

    if (!messages.length) {
      if (banner) { banner.hidden = true; }
      return;
    }
    if (!banner) {
      banner = el('div', 'precheck');
      banner.setAttribute('role', 'status');
      doc.body.insertBefore(banner, doc.body.firstChild);
    }
    banner.hidden = false;
    banner.textContent = messages.join('　');
  }

  function siteUrlWarnings() {
    // 公開先のURLと、ページに書かれたURL（検索エンジン・SNS向け）が食い違っていないかを確認
    if (window.DOJO_PREVIEW) return [];
    var canonical = $('link[rel="canonical"]');
    if (!canonical || !/\.github\.io$/i.test(location.hostname)) return [];
    var a = doc.createElement('a');
    a.href = canonical.getAttribute('href') || '';
    if (a.hostname && a.hostname.toLowerCase() !== location.hostname.toLowerCase()) {
      return ['サイトのURL設定が、実際の公開先（' + location.hostname + '）と違っています。README.md の「サイトのURLを変えるとき」を確認してください。'];
    }
    return [];
  }

  /* ---------- 実行 ---------- */
  $$('[data-dojo="year"]').forEach(function (node) { node.textContent = String(new Date().getFullYear()); });

  var extra = [];
  if (D) {
    [renderTheme, renderContact, renderSns, renderSchedule, renderFees, renderNews, renderVoices].forEach(function (fn) {
      try { fn(); } catch (e) { if (window.console) console.error('[dojo]', e); }
    });
  } else {
    extra.push('サイト管理者の方へ：設定ファイル（data.js）を読み込めませんでした。直前に編集した箇所の , と " を確認してください。');
  }

  markTodos();
  refreshPrecheck(extra.concat(siteUrlWarnings()));

  // プレビュー用（全ページを1ファイルにまとめた確認用ページ）から使う入口
  window.DOJO_SITE = {
    closeMenu: function () { setMenu(false); },
    refreshPrecheck: function () { refreshPrecheck(refreshPrecheck.extra); }
  };
})();
