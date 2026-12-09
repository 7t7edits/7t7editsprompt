/* 7t7editsPROMPT — library app (no dependencies, no tracking) */
(function () {
  'use strict';

  /* ---------- config / base url ---------- */
  var HASH = !!window.__HASHROUTE__; // used only by the single-file preview
  var self = document.currentScript;
  var BASE = window.__BASE__ ||
    (self && self.src ? new URL('../', self.src).href : location.href.split(/[?#]/)[0]);
  var PAGE = 12;

  var SITE = null, REELS = [], CATS = [], CAT_BY_ID = {};
  var state = { q: '', cat: 'all', sort: 'new', shown: PAGE };
  var homeScroll = 0, activeStop = null;

  /* ---------- tiny helpers ---------- */
  function h(tag, props) {
    var e = document.createElement(tag), kids = Array.prototype.slice.call(arguments, 2);
    if (props) Object.keys(props).forEach(function (k) {
      var v = props[k];
      if (v == null || v === false) return;
      if (k === 'class') e.className = v;
      else if (k === 'text') e.textContent = v;
      else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v === true ? '' : v);
    });
    (function add(list) {
      list.forEach(function (c) {
        if (c == null || c === false) return;
        if (Array.isArray(c)) return add(c);
        e.append(c.nodeType ? c : document.createTextNode(c));
      });
    })(kids);
    return e;
  }
  var ICONS = {
    play: '<path d="M7 4.5v15l13-7.5z"/>',
    copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
    x: '<path d="M18 6L6 18M6 6l12 12"/>',
    left: '<path d="M19 12H5M12 19l-7-7 7-7"/>',
    expand: '<path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>',
    check: '<path d="M20 6L9 17l-5-5"/>',
    flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.4-.5-2-1-3-1.1-2.1-.2-4 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.2.4-2.4 1-3 0 1.4.8 2.5 2.5 2.5z"/>',
    film: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M7 3v18M17 3v18M3 8h4M3 16h4M17 8h4M17 16h4"/>',
    instagram: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17.2 6.8h.01"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/>'
  };
  function icon(n) {
    var s = document.createElement('span'); s.className = 'ico'; s.setAttribute('aria-hidden', 'true');
    s.innerHTML = '<svg viewBox="0 0 24 24">' + ICONS[n] + '</svg>'; return s;
  }
  function pad(n) { n = String(n); return n.length < 3 ? ('000' + n).slice(-3) : n; }
  function byNum(a, b) { return parseInt(a.id, 10) - parseInt(b.id, 10); }
  function resolve(u) { try { return new URL(u, BASE).href; } catch (e) { return u; } }
  function $(s, r) { return (r || document).querySelector(s); }

  /* ---------- routing ---------- */
  function homeHref() { return HASH ? '#/' : BASE; }
  function promptHref(id) { return HASH ? '#/prompt/' + id : BASE + 'prompt/' + id + '/'; }
  function shareUrl(id) {
    if (HASH) return location.href.split('#')[0] + '#/prompt/' + id;
    return (SITE && SITE.siteUrl ? SITE.siteUrl.replace(/\/+$/, '') + '/' : BASE) + 'prompt/' + id + '/';
  }
  function route() {
    var m, hs = location.hash.replace(/^#\/?/, '');
    if ((m = hs.match(/^prompt\/(\d+)/i))) return { page: 'prompt', id: m[1] };
    var q = new URLSearchParams(location.search).get('p');
    if (q && /^\d+$/.test(q)) return { page: 'prompt', id: q };
    if (!HASH) {
      var bp = new URL(BASE).pathname, p = location.pathname;
      if (p.indexOf(bp) === 0) p = p.slice(bp.length);
      if ((m = p.replace(/^\/+/, '').match(/^prompt\/(\d+)\/?(index\.html)?$/i))) return { page: 'prompt', id: m[1] };
    }
    return { page: 'home' };
  }
  function go(href, opts) {
    if (route().page === 'home') homeScroll = window.scrollY;
    if (HASH) { location.hash = href.replace(/^#/, ''); return; }
    try { history.pushState({}, '', href); } catch (e) { location.href = href; return; }
    render(opts);
  }
  function linkify(a, href) {
    a.setAttribute('href', href);
    a.addEventListener('click', function (e) {
      if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault(); go(href);
    });
    return a;
  }
  function goHome(scrollId) {
    var run = function () { if (scrollId) setTimeout(function () { var t = document.getElementById(scrollId); if (t) t.scrollIntoView({ behavior: 'smooth' }); }, 60); else window.scrollTo(0, 0); };
    if (route().page === 'home') return run();
    if (HASH) { location.hash = '/'; } else { try { history.pushState({}, '', BASE); } catch (e) { location.href = BASE; return; } render({ keepScroll: true }); }
    run();
  }

  /* ---------- clipboard / share / toast ---------- */
  function copyText(t) {
    function fallback() {
      var ta = document.createElement('textarea'), ok = false;
      ta.value = t; ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px';
      document.body.appendChild(ta); ta.focus(); ta.select();
      try { ta.setSelectionRange(0, t.length); ok = document.execCommand('copy'); } catch (e) { ok = false; }
      ta.remove(); return ok;
    }
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(t).then(function () { return true; }, function () { return fallback(); });
    }
    return Promise.resolve(fallback());
  }
  var toastTimer;
  function toast(msg, kind) {
    var t = $('#toast'); t.className = 'toast ' + (kind || '');
    t.textContent = ''; t.append(icon(kind === 'err' ? 'x' : kind === 'info' ? 'info' : 'check'), h('span', { text: msg }));
    void t.offsetWidth; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2400);
  }
  function doCopy(r, btn) {
    copyText(r.prompt).then(function (ok) {
      if (ok) {
        toast('Prompt copied successfully!');
        if (btn) {
          var old = btn.innerHTML; btn.classList.add('done'); btn.innerHTML = '';
          btn.append(icon('check'), 'Copied!');
          setTimeout(function () { btn.classList.remove('done'); btn.innerHTML = old; }, 1900);
        }
      } else toast('Could not copy automatically. Please select the prompt text and copy it.', 'err');
    });
  }
  function doShare(r) {
    var url = shareUrl(r.id), data = { title: '#' + r.id + ' ' + r.title, text: 'Prompt #' + r.id + ' — ' + r.title, url: url };
    var fallback = function () { copyText(url).then(function (ok) { toast(ok ? 'Reel link copied!' : url, ok ? 'info' : 'err'); }); };
    if (navigator.share) navigator.share(data).catch(function (e) { if (e && e.name !== 'AbortError') fallback(); });
    else fallback();
  }

  /* ---------- generated poster art (used until a real thumbnail exists) ---------- */
  function art(r) {
    var n = parseInt(r.id, 10) || 1, seed = n * 9301 + 49297;
    function rnd() { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }
    var hue = { 'ai-video': 268, 'cinematic-reels': 285, 'lyrics-reels': 305, 'paper-cut-lightbox': 255, 'ai-photography': 275, 'other-creative': 295 }[r.category] || 270;
    var b = '', i;
    for (i = 0; i < 3; i++) b += '<circle cx="' + (60 + rnd() * 240) + '" cy="' + (80 + rnd() * 480) + '" r="' + (90 + rnd() * 90) + '" fill="hsl(' + (hue + i * 22 - 20) + ' 85% ' + (38 + i * 6) + '%)" opacity=".55"/>';
    var m = '';
    if (r.category === 'paper-cut-lightbox') for (i = 0; i < 4; i++) m += '<path d="M0 ' + (330 + i * 60) + ' L60 ' + (270 + i * 50 + rnd() * 30) + ' L130 ' + (340 + i * 50) + ' L200 ' + (250 + i * 55) + ' L280 ' + (330 + i * 45) + ' L360 ' + (280 + i * 50) + ' V640 H0Z" fill="hsl(' + (hue + i * 8) + ' 60% ' + (14 - i * 2) + '%)" opacity=".8"/>';
    else if (r.category === 'cinematic-reels') m = '<rect y="0" width="360" height="70" fill="#000"/><rect y="570" width="360" height="70" fill="#000"/><circle cx="180" cy="300" r="60" fill="none" stroke="#fff" stroke-opacity=".25" stroke-width="2"/>';
    else if (r.category === 'lyrics-reels') for (i = 0; i < 6; i++) m += '<rect x="' + (60 + rnd() * 30) + '" y="' + (200 + i * 40) + '" width="' + (120 + rnd() * 120) + '" height="8" rx="4" fill="#fff" opacity="' + (0.12 + rnd() * .2) + '"/>';
    else if (r.category === 'ai-photography') m = '<path d="M60 160V100h60M300 160V100h-60M60 480v60h60M300 480v60h-60" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="3"/>';
    else m = '<circle cx="180" cy="320" r="90" fill="none" stroke="#fff" stroke-opacity=".18" stroke-width="2"/><circle cx="180" cy="320" r="140" fill="none" stroke="#fff" stroke-opacity=".1" stroke-width="2"/>';
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 640" preserveAspectRatio="xMidYMid slice"><defs><filter id="f"><feGaussianBlur stdDeviation="46"/></filter></defs><rect width="360" height="640" fill="#0a0814"/><g filter="url(#f)">' + b + '</g>' + m + '</svg>';
    return 'url("data:image/svg+xml;utf8,' + encodeURIComponent(svg) + '")';
  }

  /* ---------- video ---------- */
  function videoKind(u) {
    if (!u) return null; var m;
    if ((m = u.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{6,})/i)))
      return { type: 'embed', src: 'https://www.youtube-nocookie.com/embed/' + m[1] + '?autoplay=1&playsinline=1&rel=0&modestbranding=1', label: 'YouTube' };
    if ((m = u.match(/instagram\.com\/(?:[\w.]+\/)?(?:reels?|p|tv)\/([\w-]+)/i)))
      return { type: 'embed', src: 'https://www.instagram.com/reel/' + m[1] + '/embed', label: 'Instagram' };
    if ((m = u.match(/vimeo\.com\/(?:.*\/)?(\d{5,})/i)))
      return { type: 'embed', src: 'https://player.vimeo.com/video/' + m[1] + '?autoplay=1&playsinline=1', label: 'Vimeo' };
    if ((m = u.match(/drive\.google\.com\/file\/d\/([\w-]+)/i)))
      return { type: 'embed', src: 'https://drive.google.com/file/d/' + m[1] + '/preview', label: 'Drive' };
    return { type: 'file', src: resolve(u), label: 'MP4' };
  }
  function enterFs(w) {
    var v = w.querySelector('video');
    var req = w.requestFullscreen || w.webkitRequestFullscreen;
    if (req) { var p = req.call(w); if (p && p.catch) p.catch(function () { if (v && v.webkitEnterFullscreen) v.webkitEnterFullscreen(); }); }
    else if (v && v.webkitEnterFullscreen) v.webkitEnterFullscreen();
  }
  function Player(r, o) {
    o = o || {};
    var kind = videoKind(r.video);
    var w = h('div', { class: 'player', 'data-kind': kind ? kind.type : 'none' });
    var poster = h('div', { class: 'poster' });
    poster.style.backgroundImage = art(r);
    if (r.thumbnail) {
      var img = h('img', { src: resolve(r.thumbnail), alt: 'Thumbnail for Reel #' + r.id + ': ' + r.title, loading: o.eager ? 'eager' : 'lazy', decoding: 'async' });
      img.addEventListener('error', function () { img.remove(); });
      poster.append(img);
    }
    w.append(poster);
    if (!kind) {
      w.append(h('div', { class: 'soon' }, icon('film'), h('span', { text: 'Video coming soon' })));
      return w;
    }
    var fs = h('button', { class: 'fsbtn', type: 'button', 'aria-label': 'Fullscreen', onclick: function () { enterFs(w); } }, icon('expand'));
    var media = null;
    function stop() {
      if (media) { if (media.pause) media.pause(); media.remove(); media = null; }
      var er = w.querySelector('.err'); if (er) er.remove();
      w.classList.remove('playing'); if (fs.parentNode) fs.remove();
      if (activeStop === stop) activeStop = null;
    }
    function start() {
      if (activeStop && activeStop !== stop) activeStop();
      activeStop = stop;
      if (kind.type === 'file') {
        media = h('video', { controls: true, playsinline: true, preload: 'auto', poster: '', controlslist: 'nodownload', 'aria-label': 'Reel #' + r.id + ' video' });
        media.removeAttribute('poster');
        media.src = kind.src;
        media.addEventListener('error', function () {
          w.append(h('div', { class: 'err' }, h('span', { text: "This video couldn't be loaded." }), h('a', { href: kind.src, target: '_blank', rel: 'noopener noreferrer', text: 'Open video link' })));
        });
        w.append(media); w.classList.add('playing'); w.append(fs);
        var pr = media.play(); if (pr && pr.catch) pr.catch(function () { /* user can press play */ });
      } else {
        media = h('iframe', { src: kind.src, title: 'Reel #' + r.id + ' video', allow: 'autoplay; encrypted-media; fullscreen; picture-in-picture', allowfullscreen: true, referrerpolicy: 'strict-origin-when-cross-origin' });
        w.append(media); w.classList.add('playing'); w.append(fs);
      }
    }
    w.append(h('button', { class: 'play', type: 'button', 'aria-label': 'Play reel #' + r.id + ': ' + r.title, onclick: start }, icon('play')));
    return w;
  }
  function stopAll() { if (activeStop) activeStop(); }

  /* ---------- cards ---------- */
  function catName(id) { return CAT_BY_ID[id] ? CAT_BY_ID[id].name : id; }
  function PromptBlock(r) {
    var copyBtn = h('button', { class: 'btn btn-primary', type: 'button', onclick: function () { doCopy(r, copyBtn); } }, icon('copy'), 'Copy Prompt');
    return h('div', { class: 'prompt' },
      h('h4', { text: 'PROMPT #' + r.id }),
      h('div', { class: 'prompt-text', tabindex: '0', role: 'region', 'aria-label': 'Prompt ' + r.id, text: r.prompt }),
      h('div', { class: 'actions' },
        copyBtn,
        h('button', { class: 'btn', type: 'button', onclick: function () { openModal(r); } }, icon('eye'), 'View Full'),
        h('button', { class: 'btn', type: 'button', onclick: function () { doShare(r); } }, icon('share'), 'Share Reel')));
  }
  function Card(r) {
    return h('article', { class: 'card reveal', id: 'reel-' + r.id },
      h('div', { class: 'card-top' },
        h('span', { class: 'num', text: '#' + r.id }),
        r.trending ? h('span', { class: 'badge' }, icon('flame'), 'Trending') : null),
      Player(r),
      h('div', { class: 'info' },
        h('h3', null, linkify(h('a', { text: r.title }), promptHref(r.id))),
        h('div', { class: 'meta' },
          h('button', { class: 'cat', type: 'button', title: 'Show this category', onclick: function () { setCat(r.category, true); } }, catName(r.category)),
          r.date ? h('span', { text: r.date }) : null),
        r.description ? h('p', { class: 'desc', text: r.description }) : null,
        r.tags && r.tags.length ? h('div', { class: 'tags' }, r.tags.map(function (t) { return h('span', { class: 'tag', text: t }); })) : null),
      PromptBlock(r));
  }
  function Mini(r) {
    var a = h('a', { class: 'mini', 'aria-label': '#' + r.id + ' ' + r.title },
      Player(r), h('div', { class: 'shade' }),
      h('span', { class: 'm-num', text: '#' + r.id }),
      h('span', { class: 'm-title' }, h('span', { class: 'm-cat', text: catName(r.category) }), r.title));
    var pl = a.querySelector('.play'); if (pl) pl.remove();
    var fsb = a.querySelector('.fsbtn'); if (fsb) fsb.remove();
    return linkify(a, promptHref(r.id));
  }

  /* ---------- modal ---------- */
  function openModal(r) {
    var m = $('#modal'); m.textContent = '';
    var copyBtn = h('button', { class: 'btn btn-primary', type: 'button', onclick: function () { doCopy(r, copyBtn); } }, icon('copy'), 'Copy Prompt');
    m.append(
      h('div', { class: 'm-head' },
        h('div', null, h('h3', { id: 'modalTitle', text: 'PROMPT #' + r.id }), h('p', { text: r.title })),
        h('button', { class: 'x', type: 'button', 'aria-label': 'Close', onclick: function () { m.close(); } }, icon('x'))),
      h('div', { class: 'm-body' }, h('div', { class: 'prompt-text', text: r.prompt })),
      h('div', { class: 'm-foot' }, copyBtn,
        h('button', { class: 'btn', type: 'button', onclick: function () { doShare(r); } }, icon('share'), 'Share'),
        linkify(h('a', { class: 'btn', onclick: function () { m.close(); } }, 'Open'), promptHref(r.id))));
    document.documentElement.classList.add('lock');
    if (m.showModal) m.showModal(); else m.setAttribute('open', '');
  }
  function initModal() {
    var m = $('#modal');
    m.addEventListener('click', function (e) { if (e.target === m) m.close(); });
    m.addEventListener('close', function () { document.documentElement.classList.remove('lock'); });
  }

  /* ---------- search / filter ---------- */
  function hay(r) { return [('#' + r.id), r.title, r.description, catName(r.category), (r.tags || []).join(' '), r.prompt].join(' ').toLowerCase(); }
  function filtered() {
    var q = state.q.trim().toLowerCase(), list = REELS.slice();
    if (state.cat !== 'all') list = list.filter(function (r) { return r.category === state.cat; });
    if (q) {
      var num = q.replace(/^(prompt|reel)?\s*#?\s*/, '');
      if (/^\d+$/.test(num)) {
        var n = parseInt(num, 10);
        var exact = list.filter(function (r) { return parseInt(r.id, 10) === n; });
        if (exact.length) return exact;
        var part = list.filter(function (r) { return r.id.indexOf(num) !== -1; });
        if (part.length) return part.sort(byNum).reverse();
      }
      var toks = q.replace(/#/g, ' ').split(/\s+/).filter(Boolean);
      list = list.filter(function (r) { var t = hay(r); return toks.every(function (k) { return t.indexOf(k) !== -1; }); });
    }
    list.sort(function (a, b) {
      if (state.sort === 'old') return byNum(a, b);
      if (state.sort === 'trend') return (b.trending ? 1 : 0) - (a.trending ? 1 : 0) || byNum(b, a);
      return (b.date || '').localeCompare(a.date || '') || byNum(b, a);
    });
    return list;
  }
  function setCat(c, scroll) { state.cat = c; state.shown = PAGE; if (route().page !== 'home') { goHome(); } updateAll(); if (scroll) { var t = document.getElementById('library'); if (t) t.scrollIntoView({ behavior: 'smooth' }); } }

  var ui = {};
  function updateAll() {
    if (!ui.grid) return;
    var list = filtered(), active = state.q.trim() || state.cat !== 'all';
    ui.title.textContent = active ? (state.q.trim() ? 'Results' : catName(state.cat)) : 'Latest Reels';
    ui.sub.textContent = list.length + (list.length === 1 ? ' reel' : ' reels') + (state.q.trim() ? ' for “' + state.q.trim() + '”' : '') + (state.cat !== 'all' && state.q.trim() ? ' in ' + catName(state.cat) : '');
    ui.chips.forEach(function (c) { c.el.setAttribute('aria-pressed', String(c.id === state.cat)); });
    ui.clear.hidden = !state.q;
    if (ui.trending) ui.trending.hidden = !!active;
    ui.grid.textContent = ''; ui.more.textContent = '';
    if (!list.length) {
      ui.grid.append(h('div', { class: 'empty', style: 'grid-column:1/-1' }, h('h3', { text: 'Nothing found' }),
        h('p', { text: state.q ? 'No reel matches “' + state.q.trim() + '”. Try a prompt number like #002, or a different word.' : 'No reels in this category yet. Check back soon.' }),
        h('button', { class: 'btn btn-primary', type: 'button', onclick: function () { state.q = ''; state.cat = 'all'; ui.input.value = ''; updateAll(); } }, 'Show everything')));
      return;
    }
    list.slice(0, state.shown).forEach(function (r) { ui.grid.append(Card(r)); });
    if (list.length > state.shown) ui.more.append(h('button', { class: 'btn', type: 'button', onclick: function () { state.shown += PAGE; updateAll(); } }, 'Show more (' + (list.length - state.shown) + ' left)'));
    observe();
  }
  var io;
  function observe() {
    var els = document.querySelectorAll('.reveal:not(.in)');
    if (!('IntersectionObserver' in window)) { els.forEach(function (e) { e.classList.add('in'); }); return; }
    if (!io) io = new IntersectionObserver(function (en) { en.forEach(function (x) { if (x.isIntersecting) { x.target.classList.add('in'); io.unobserve(x.target); } }); }, { rootMargin: '0px 0px -6% 0px' });
    els.forEach(function (e) { io.observe(e); });
  }

  /* ---------- pages ---------- */
  function setMeta(title, desc, id) {
    document.title = title;
    var set = function (sel, attr, v) { var el = $(sel); if (el && v) el.setAttribute(attr, v); };
    set('meta[name="description"]', 'content', desc);
    set('meta[property="og:title"]', 'content', title);
    set('meta[property="og:description"]', 'content', desc);
  }
  function countUp(el, to) {
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = to; return; }
    var t0 = performance.now(), d = 900;
    (function f(t) { var p = Math.min(1, (t - t0) / d); el.textContent = Math.round(to * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(f); })(t0);
  }

  function renderHome(opts) {
    var app = $('#app'); app.textContent = ''; stopAll();
    setMeta(SITE.name + ' | AI Reel & Prompt Library', SITE.description);
    var latest = REELS.slice().sort(byNum).reverse().slice(0, 4);
    var trending = REELS.filter(function (r) { return r.trending; }).sort(byNum).reverse();

    var input = h('input', { type: 'search', id: 'q', placeholder: 'Search name or #number', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', enterkeyhint: 'search', 'aria-label': 'Search prompts by name or number', value: state.q });
    var clear = h('button', { class: 'clear', type: 'button', 'aria-label': 'Clear search', hidden: true, onclick: function () { state.q = ''; input.value = ''; updateAll(); input.focus(); } }, icon('x'));
    var timer;
    input.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(function () { state.q = input.value; state.shown = PAGE; updateAll(); }, 110); });
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); state.q = input.value; updateAll(); input.blur(); var l = document.getElementById('latest'); if (l) l.scrollIntoView({ behavior: 'smooth' }); } });

    var statN = h('b', { text: '0' });
    var hero = h('section', { class: 'hero view' },
      h('div', { class: 'aurora', 'aria-hidden': 'true' }, h('i'), h('i'), h('i')),
      h('div', { class: 'wrap' },
        h('span', { class: 'eyebrow', text: SITE.tagline }),
        h('h1', null, 'Create ', h('span', { text: 'Something Unreal.' })),
        h('p', { class: 'sub', text: 'Discover AI Reels. Explore Prompts. Create Your Own.' }),
        h('div', { class: 'search', id: 'library' }, h('span', { class: 's-ico' }, icon('search')), input, clear),
        latest.length ? h('div', { class: 'jump' }, h('span', { text: 'Jump to' }), latest.map(function (r) { return h('button', { type: 'button', text: '#' + r.id, onclick: function () { state.q = r.id; state.cat = 'all'; input.value = '#' + r.id; updateAll(); var l = document.getElementById('latest'); if (l) l.scrollIntoView({ behavior: 'smooth' }); } }); })) : null,
        SITE.instagram ? h('a', { class: 'btn ig-follow', href: igUrl(), target: '_blank', rel: 'noopener noreferrer' }, icon('instagram'), 'Follow @' + SITE.instagram.replace(/^@/, '') + ' on Instagram') : null,
        h('div', { class: 'stats' },
          h('div', { class: 'stat' }, statN, h('span', { text: 'Published prompts' })),
          h('div', { class: 'stat' }, h('b', { text: String(CATS.length) }), h('span', { text: 'Categories' })),
          h('div', { class: 'stat' }, h('b', { text: 'Free' }), h('span', { text: 'To copy & use' })))));

    var trendSec = trending.length ? h('section', { class: 'section', id: 'trending' }, h('div', { class: 'wrap' },
      h('div', { class: 'sec-head' }, h('div', null, h('h2', null, icon('flame'), 'Trending Prompts'), h('p', { text: 'The reels everyone is copying right now.' }))),
      h('div', { class: 'rail' }, trending.map(Mini)))) : null;

    var chips = [{ id: 'all', name: 'All' }].concat(CATS).map(function (c) {
      var n = c.id === 'all' ? REELS.length : REELS.filter(function (r) { return r.category === c.id; }).length;
      var el = h('button', { class: 'chip', type: 'button', 'aria-pressed': String(c.id === state.cat), onclick: function () { state.cat = c.id; state.shown = PAGE; updateAll(); } }, c.name, h('small', { text: String(n) }));
      return { id: c.id, el: el };
    });
    var sort = h('select', { class: 'sort', 'aria-label': 'Sort reels', onchange: function (e) { state.sort = e.target.value; updateAll(); } },
      h('option', { value: 'new', text: 'Newest first' }), h('option', { value: 'old', text: 'Oldest first' }), h('option', { value: 'trend', text: 'Trending first' }));
    sort.value = state.sort;
    var title = h('span'), sub = h('p'), grid = h('div', { class: 'grid' }), more = h('div', { class: 'more' });
    var lib = h('section', { class: 'section', id: 'latest' }, h('div', { class: 'wrap' },
      h('div', { class: 'chips', role: 'group', 'aria-label': 'Filter by category' }, chips.map(function (c) { return c.el; })),
      h('div', { class: 'sec-head' }, h('div', null, h('h2', null, title), sub), sort),
      grid, more));

    app.append(hero, trendSec, lib);
    ui = { grid: grid, more: more, title: title, sub: sub, chips: chips, clear: clear, input: input, trending: trendSec };
    countUp(statN, REELS.length);
    updateAll();
    if (opts && opts.restore) window.scrollTo(0, homeScroll); else if (!(opts && opts.keepScroll)) window.scrollTo(0, 0);
  }

  function renderPrompt(id) {
    var app = $('#app'); app.textContent = ''; stopAll(); ui = {};
    var n = parseInt(id, 10), r = REELS.filter(function (x) { return parseInt(x.id, 10) === n; })[0];
    var back = linkify(h('a', { class: 'back' }, icon('left'), 'Back to gallery'), homeHref());
    if (!r) {
      setMeta('Prompt #' + pad(id) + ' not found | ' + SITE.name, 'This prompt number does not exist yet.');
      app.append(h('div', { class: 'wrap detail-wrap view' }, back, h('div', { class: 'empty', style: 'margin-top:28px' },
        h('h3', { text: 'Prompt #' + pad(id) + ' not found' }), h('p', { text: "That number isn't published (yet). Try searching the library." }),
        linkify(h('a', { class: 'btn btn-primary' }, 'Open the library'), homeHref()))));
      window.scrollTo(0, 0); return;
    }
    setMeta('#' + r.id + ' ' + r.title + ' | ' + SITE.name, r.description || ('Copy the exact AI prompt for Reel #' + r.id + ': ' + r.title + '.'));
    var list = REELS.slice().sort(byNum), i = list.indexOf(r);
    var prev = list[i - 1], next = list[i + 1];
    var copyBtn = h('button', { class: 'btn btn-primary btn-lg', type: 'button', onclick: function () { doCopy(r, copyBtn); } }, icon('copy'), 'Copy Prompt #' + r.id);
    var related = REELS.filter(function (x) { return x.category === r.category && x !== r; }).sort(byNum).reverse().slice(0, 4);
    app.append(h('div', { class: 'wrap detail-wrap view' }, back,
      h('div', { class: 'detail' },
        h('div', { class: 'player-col' }, Player(r, { eager: true })),
        h('div', null,
          h('span', { class: 'num', text: '#' + r.id }),
          h('h1', { text: r.title }),
          h('div', { class: 'meta' }, h('button', { class: 'cat', type: 'button', onclick: function () { state.cat = r.category; state.q = ''; goHome('latest'); updateAll(); } }, catName(r.category)), r.trending ? h('span', { class: 'badge' }, icon('flame'), 'Trending') : null, r.date ? h('span', { text: r.date }) : null),
          r.description ? h('p', { class: 'desc', style: 'margin-top:14px', text: r.description }) : null,
          r.tags && r.tags.length ? h('div', { class: 'tags' }, r.tags.map(function (t) { return h('span', { class: 'tag', text: t }); })) : null,
          h('div', { class: 'prompt' },
            h('h4', { text: 'PROMPT #' + r.id }),
            h('div', { class: 'prompt-text', tabindex: '0', text: r.prompt }),
            h('div', { class: 'actions' }, copyBtn,
              h('div', { class: 'row' },
                h('button', { class: 'btn', type: 'button', onclick: function () { doShare(r); } }, icon('share'), 'Share Reel'),
                linkify(h('a', { class: 'btn' }, icon('left'), 'Gallery'), homeHref())))),
          h('div', { class: 'pn' },
            prev ? linkify(h('a', { text: '← #' + prev.id }), promptHref(prev.id)) : h('a', { class: 'off', text: '←' }),
            next ? linkify(h('a', { text: '#' + next.id + ' →' }), promptHref(next.id)) : h('a', { class: 'off', text: '→' })))),
      related.length ? h('section', { class: 'related' }, h('div', { class: 'sec-head' }, h('h2', { text: 'More in ' + catName(r.category) })), h('div', { class: 'rail' }, related.map(Mini))) : null));
    window.scrollTo(0, 0);
  }

  function render(opts) {
    if (!SITE) return;
    var r = route();
    document.querySelectorAll('[data-home]').forEach(function (a) { a.setAttribute('href', homeHref()); });
    if (r.page === 'prompt') renderPrompt(r.id);
    else renderHome(opts);
  }

  function igUrl() { return SITE && SITE.instagram ? 'https://www.instagram.com/' + SITE.instagram.replace(/^@/, '') + '/' : '#'; }

  /* ---------- boot ---------- */
  function boot() {
    $('#year').textContent = new Date().getFullYear();
    initModal();
    document.querySelectorAll('[data-home]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
        e.preventDefault(); goHome(a.getAttribute('data-scroll'));
      });
    });
    var load = window.__DATA__ ? Promise.resolve(window.__DATA__) :
      Promise.all([fetch(BASE + 'data/site.json', { cache: 'no-cache' }), fetch(BASE + 'data/reels.json', { cache: 'no-cache' })]).then(function (rs) {
        rs.forEach(function (x) { if (!x.ok) throw new Error('data'); });
        return Promise.all(rs.map(function (x) { return x.json(); }));
      }).then(function (a) { return { site: a[0], reels: a[1] }; });
    load.then(function (d) {
      SITE = d.site; CATS = SITE.categories || [];
      CATS.forEach(function (c) { CAT_BY_ID[c.id] = c; });
      var seen = {};
      REELS = (d.reels || []).filter(function (r) {
        if (!r || r.published === false || !r.id) return false;
        r.id = pad(String(r.id).replace(/\D/g, ''));
        if (seen[r.id]) { console.warn('Duplicate reel id ' + r.id + ' ignored'); return false; }
        seen[r.id] = 1; r.tags = r.tags || []; return true;
      });
      var pill = $('#countPill'); pill.textContent = REELS.length + ' prompts'; pill.hidden = false;
      if (SITE.instagram) {
        var handle = SITE.instagram.replace(/^@/, '');
        document.querySelectorAll('[data-ig]').forEach(function (a) { a.href = igUrl(); a.hidden = false; });
        document.querySelectorAll('[data-ig-name]').forEach(function (n) { n.textContent = '@' + handle; });
      }
      var q = new URLSearchParams(location.search), p = q.get('p');
      if (p && !HASH && /^\d+$/.test(p)) { try { history.replaceState({}, '', promptHref(pad(p))); } catch (e) { /* ignore */ } }
      render();
      window.addEventListener('popstate', function () { render(route().page === 'home' ? { restore: true } : undefined); });
      window.addEventListener('hashchange', function () { if (HASH) render(); });
      document.addEventListener('keydown', function (e) {
        if (e.key === '/' && !/input|textarea|select/i.test((document.activeElement || {}).tagName || '') && ui.input) { e.preventDefault(); ui.input.focus(); }
      });
    }).catch(function (err) {
      console.error(err);
      var b = $('#app'); b.textContent = '';
      b.append(h('div', { class: 'wrap' }, h('div', { class: 'empty', style: 'margin-top:80px' }, h('h3', { text: "Couldn't load the library" }),
        h('p', { text: 'Please refresh the page. If you are opening the files directly from your computer, run tools/serve_local.py instead.' }))));
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
