/* LUNA MOON JAR ARCHIVE — 아카이브 동작 (필터 · 검색 · 상세 모달 · HEX 복사) */
(function () {
  'use strict';

  var dataEl = document.getElementById('archive-data');
  var DATA = dataEl ? JSON.parse(dataEl.textContent) : null;
  var WORKS = DATA ? DATA.works : [];
  var byNo = {};
  WORKS.forEach(function (w) { byNo[w.no] = w; });

  function pad3(n) { return ('00' + n).slice(-3); }
  function norm(s) { return String(s == null ? '' : s).toLowerCase().normalize('NFC'); }

  /* ------------------------------------------------ toast + copy ------------- */
  var toastEl = document.getElementById('toast');
  var toastTimer = null;
  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('is-visible'); }, 1700);
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '0';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy') ? resolve() : reject(new Error('copy failed')); }
      catch (e) { reject(e); }
      document.body.removeChild(ta);
    });
  }

  document.addEventListener('click', function (e) {
    var btn = e.target.closest ? e.target.closest('[data-copy]') : null;
    if (!btn) return;
    var hex = btn.getAttribute('data-copy');
    copyText(hex).then(function () {
      showToast('복사됨 · ' + hex);
      btn.classList.add('is-copied');
      setTimeout(function () { btn.classList.remove('is-copied'); }, 1200);
    }).catch(function () {
      showToast('복사하지 못했습니다 · ' + hex);
    });
  });

  /* ------------------------------------------------ edition switch (pages) --- */
  document.querySelectorAll('.edition-switch[data-target]').forEach(function (sw) {
    var img = document.querySelector(sw.getAttribute('data-target'));
    if (!img) return;
    sw.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('.edition-btn') : null;
      if (!b) return;
      img.src = b.getAttribute('data-src');
      sw.querySelectorAll('.edition-btn').forEach(function (x) {
        var on = x === b;
        x.classList.toggle('is-active', on);
        x.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    });
  });

  /* ------------------------------------------------ index: filter/search ----- */
  var grid = document.getElementById('grid');
  if (!grid) return;

  var cards = Array.prototype.slice.call(grid.querySelectorAll('.card-wrap'));
  var filterBtns = Array.prototype.slice.call(document.querySelectorAll('.filter'));
  var searchInput = document.getElementById('search');
  var countEl = document.getElementById('result-count');
  var emptyEl = document.getElementById('empty');
  var total = WORKS.length;
  var state = { filter: 'all', query: '' };

  function searchBlob(w) {
    var parts = [w.num, String(w.no), w.title, w.titleEn, w.subtitle, w.subtitleEn,
      w.series, w.seriesKr, w.mode, w.modeLabel, w.note];
    w.colors.forEach(function (c) {
      parts.push(c.kr, c.en, c.hex, c.hex.replace('#', ''), c.role);
    });
    return norm(parts.filter(Boolean).join(' '));
  }
  WORKS.forEach(function (w) { w._s = searchBlob(w); });

  function applyFilter() {
    var tokens = norm(state.query).split(/\s+/).filter(Boolean);
    var visible = 0;
    cards.forEach(function (card) {
      var w = byNo[+card.getAttribute('data-no')];
      var okFilter = state.filter === 'all' ||
        (state.filter === 'featured' ? w.featured : w.mode === state.filter);
      var okQuery = tokens.every(function (t) { return w._s.indexOf(t) !== -1; });
      var show = okFilter && okQuery;
      card.hidden = !show;
      if (show) visible++;
    });
    countEl.textContent = visible + ' / ' + total + '점';
    emptyEl.hidden = visible !== 0;
  }

  filterBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      state.filter = btn.getAttribute('data-filter');
      filterBtns.forEach(function (b) {
        var on = b === btn;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      applyFilter();
    });
  });

  if (searchInput) {
    searchInput.addEventListener('input', function () {
      state.query = searchInput.value;
      applyFilter();
    });
  }

  /* ------------------------------------------------ modal -------------------- */
  var modal = document.getElementById('modal');
  if (!modal) return;
  var modalImg = document.getElementById('modal-img');
  var modalInfo = document.getElementById('modal-info');
  var modalEditions = document.getElementById('modal-editions');
  var closeBtn = modal.querySelector('.modal-close');
  var currentNo = null;
  var lastFocus = null;
  var pushedByUs = false;
  var hideTimer = null;

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function buildSwatch(c) {
    var b = el('button', 'swatch');
    b.type = 'button';
    b.setAttribute('data-copy', c.hex);
    b.setAttribute('aria-label', c.kr + (c.en ? ' / ' + c.en : '') + ' ' + c.hex + ' 복사');
    var chip = el('span', 'swatch-chip');
    chip.style.background = c.hex;
    chip.setAttribute('aria-hidden', 'true');
    var txt = el('span', 'swatch-text');
    var nm = el('span', 'swatch-name', c.kr);
    if (c.en) {
      var en = el('span', 'sw-en', c.en);
      nm.appendChild(en);
    }
    txt.appendChild(nm);
    txt.appendChild(el('span', 'swatch-hex', c.hex));
    b.appendChild(chip);
    b.appendChild(txt);
    return b;
  }

  function renderModal(w) {
    modalImg.src = w.image;
    modalImg.alt = w.num + ' ' + w.title + ' — 달항아리 컬러 아카이브 (' + w.modeLabel + ')';

    /* edition switch (NO.041 English edition) */
    modalEditions.textContent = '';
    modalEditions.hidden = !w.altImage;
    if (w.altImage) {
      var opts = [[w.image, '한국어·영문 병기판'], [w.altImage, 'English Edition']];
      opts.forEach(function (o, i) {
        var b = el('button', 'edition-btn' + (i === 0 ? ' is-active' : ''), o[1]);
        b.type = 'button';
        b.setAttribute('data-src', o[0]);
        b.setAttribute('aria-pressed', i === 0 ? 'true' : 'false');
        b.addEventListener('click', function () {
          modalImg.src = o[0];
          modalEditions.querySelectorAll('.edition-btn').forEach(function (x) {
            var on = x === b;
            x.classList.toggle('is-active', on);
            x.setAttribute('aria-pressed', on ? 'true' : 'false');
          });
        });
        modalEditions.appendChild(b);
      });
    }

    /* info */
    modalInfo.textContent = '';

    var eyebrow = el('p', 'm-eyebrow');
    eyebrow.appendChild(el('span', null, w.num));
    eyebrow.appendChild(el('span', null, w.modeLabel));
    eyebrow.appendChild(el('span', null, w.series + ' · ' + w.seriesKr));
    modalInfo.appendChild(eyebrow);

    var h = el('h2', 'm-title', w.title);
    h.id = 'modal-title';
    modalInfo.appendChild(h);
    if (w.titleEn) modalInfo.appendChild(el('p', 'm-title-en', w.titleEn));

    var verse = el('blockquote', 'verse');
    verse.appendChild(el('p', null, w.subtitle));
    if (w.subtitleEn) verse.appendChild(el('p', 'verse-en', w.subtitleEn));
    modalInfo.appendChild(verse);

    var sw = el('div', 'm-swatches');
    sw.setAttribute('aria-label', '팔레트 4색 — 클릭하면 HEX 복사');
    w.colors.forEach(function (c) { sw.appendChild(buildSwatch(c)); });
    modalInfo.appendChild(sw);

    var legal = el('div', 'm-legal');
    legal.appendChild(el('p', 'legal-copy', DATA.copyright));
    if (w.note) legal.appendChild(el('p', 'legal-note', w.note));
    modalInfo.appendChild(legal);

    var actions = el('div', 'm-actions');
    var a1 = el('a', 'btn-primary', 'Threads @lunaandthen ↗');
    a1.href = DATA.threads;
    a1.target = '_blank';
    a1.rel = 'noopener';
    var a2 = el('a', 'btn-ghost', '작품 페이지 ↗');
    a2.href = w.page;
    actions.appendChild(a1);
    actions.appendChild(a2);
    modalInfo.appendChild(actions);

    var idx = WORKS.indexOf(w);
    var nav = el('div', 'm-nav');
    var prev = el('button', null, '← 이전');
    prev.type = 'button';
    prev.disabled = idx <= 0;
    prev.addEventListener('click', function () { stepWork(-1); });
    var pos = el('span', 'm-nav-pos', w.num + ' · ' + (idx + 1) + ' / ' + total);
    var next = el('button', null, '다음 →');
    next.type = 'button';
    next.disabled = idx >= WORKS.length - 1;
    next.addEventListener('click', function () { stepWork(1); });
    nav.appendChild(prev);
    nav.appendChild(pos);
    nav.appendChild(next);
    modalInfo.appendChild(nav);

    modalInfo.scrollTop = 0;
  }

  function stepWork(dir) {
    if (currentNo == null) return;
    var idx = WORKS.findIndex(function (w) { return w.no === currentNo; });
    var t = WORKS[idx + dir];
    if (!t) return;
    renderModal(t);
    currentNo = t.no;
    history.replaceState({ no: t.no }, '', '#no' + pad3(t.no));
  }

  function openModal(no, opts) {
    opts = opts || {};
    var w = byNo[no];
    if (!w) return;
    clearTimeout(hideTimer);
    if (modal.hidden) {
      lastFocus = document.activeElement;
      modal.hidden = false;
      /* force reflow so the open transition plays */
      void modal.offsetWidth;
      requestAnimationFrame(function () { modal.classList.add('is-open'); });
      document.body.classList.add('modal-open');
    }
    renderModal(w);
    currentNo = no;
    if (opts.push) {
      history.pushState({ no: no }, '', '#no' + pad3(no));
      pushedByUs = true;
    } else if (opts.replace) {
      history.replaceState({ no: no }, '', '#no' + pad3(no));
    }
    if (!opts.keepFocus) closeBtn.focus();
  }

  function hideModal() {
    if (modal.hidden) return;
    modal.classList.remove('is-open');
    document.body.classList.remove('modal-open');
    currentNo = null;
    clearTimeout(hideTimer);
    hideTimer = setTimeout(function () {
      modal.hidden = true;
      if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus();
    }, 200);
  }

  function requestClose() {
    if (pushedByUs && history.state && history.state.no != null) {
      history.back();
    } else {
      if (location.hash) history.replaceState(null, '', location.pathname + location.search);
      pushedByUs = false;
      hideModal();
    }
  }

  function parseHash() {
    var m = /^#no(\d{3})$/.exec(location.hash);
    return m ? parseInt(m[1], 10) : null;
  }

  /* open from cards (featured + grid); allow modified clicks to follow the link */
  document.addEventListener('click', function (e) {
    var a = e.target.closest ? e.target.closest('a.card[data-no]') : null;
    if (!a) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    openModal(+a.getAttribute('data-no'), { push: true });
  });

  modal.addEventListener('click', function (e) {
    if (e.target.closest && e.target.closest('[data-close]')) {
      e.preventDefault();
      requestClose();
    }
  });

  document.addEventListener('keydown', function (e) {
    if (modal.hidden) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      requestClose();
    } else if (e.key === 'ArrowLeft') {
      stepWork(-1);
    } else if (e.key === 'ArrowRight') {
      stepWork(1);
    } else if (e.key === 'Tab') {
      var f = modal.querySelectorAll('button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])');
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  window.addEventListener('popstate', function () {
    var no = parseHash();
    if (no != null && byNo[no]) {
      pushedByUs = false;
      if (currentNo !== no) openModal(no, { keepFocus: false });
    } else {
      pushedByUs = false;
      hideModal();
    }
  });

  /* deep-link: index.html#no004 */
  (function () {
    var no = parseHash();
    if (no != null && byNo[no]) {
      openModal(no, { keepFocus: false });
    }
  })();
})();
