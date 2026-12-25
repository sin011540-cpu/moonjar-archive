/* LUNA MOON JAR ARCHIVE — 아카이브 동작 (필터 · 검색 · 상세 모달 · HEX 복사 · Selected Works) */
(function () {
  'use strict';

  var dataEl = document.getElementById('archive-data');
  var DATA = dataEl ? JSON.parse(dataEl.textContent) : null;
  var WORKS = DATA ? DATA.works : [];
  var ORIGINALS = DATA && DATA.originals ? DATA.originals : [];
  var byNo = {};
  WORKS.forEach(function (w) { byNo[w.no] = w; });
  var origById = {};
  ORIGINALS.forEach(function (o) { origById[o.id] = o; });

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
      w.series, w.seriesKr, w.mode, w.modeLabel, w.note, w.paletteName, w.textureKr, w.kintsugi];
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
        (state.filter === 'featured' ? w.featured :
         state.filter === 'road' ? !!w.isRoad : w.mode === state.filter);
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
  var currentOrig = null;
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

  function buildInquiry() {
    var box = el('div', 'work-inquiry work-inquiry--modal');
    var label = el('p', 'work-inquiry-label', '소장 · 협업 문의 ');
    label.appendChild(el('span', null, 'Private Inquiry'));
    box.appendChild(label);
    box.appendChild(el('p', 'work-inquiry-terms', '작품별 소장 가능 여부·가격은 개별 문의로 안내합니다. — Private Inquiry · pricing & availability upon request.'));
    var links = el('div', 'work-inquiry-links');
    var ig = el('a', 'inquiry-link', 'Instagram DM @lunaandthen ↗');
    if (DATA.instagram) ig.href = DATA.instagram;
    ig.target = '_blank';
    ig.rel = 'noopener';
    var th = el('a', 'inquiry-link', 'Threads DM @lunaandthen ↗');
    if (DATA.threads) th.href = DATA.threads;
    th.target = '_blank';
    th.rel = 'noopener';
    links.appendChild(ig);
    links.appendChild(th);
    box.appendChild(links);

    /* 주문제작 원화 안내 — 가격 없이 옵션·제작 기간·배송·가격 별도 문의만 */
    var cm = el('div', 'commission');
    var cmHead = el('div', 'commission-head');
    cmHead.appendChild(el('p', 'commission-title', '주문제작 원화 안내 · Made-to-Order Commissions'));
    cmHead.appendChild(el('p', 'commission-lead', '아카이브 작품은 주문 접수 후 작가가 캔버스에 직접 제작합니다. 가격은 DM으로 개별 문의해 주세요.'));
    cmHead.appendChild(el('p', 'commission-lead commission-lead--en', 'Selected works are painted to order on canvas. Pricing upon DM inquiry.'));
    cm.appendChild(cmHead);
    var cmGrid = el('dl', 'commission-grid');
    var cm1 = el('div', 'commission-item');
    cm1.appendChild(el('dt', null, '캔버스 크기 / Size'));
    cm1.appendChild(el('dd', null, '30호 F (90.9×72.7cm) · 50호 F (116.8×91.0cm) · 100호 F (162.2×130.3cm)'));
    var cm2 = el('div', 'commission-item');
    cm2.appendChild(el('dt', null, '재료 · 제작 기간 / Medium & Lead Time'));
    var cm2dd = el('dd', null, '아크릴 (Acrylic) · 2–3주');
    cm2dd.appendChild(el('br'));
    cm2dd.appendChild(document.createTextNode('유화 (Oil) · 4–6주'));
    cm2.appendChild(cm2dd);
    var cm3 = el('div', 'commission-item');
    cm3.appendChild(el('dt', null, '배송 / Shipping'));
    var cm3dd = el('dd', null, '국내 직배송 · 해외 지관통(Rolled Canvas) 발송 (배송 기간 별도)');
    cm3dd.appendChild(el('span', 'commission-en', 'Domestic delivery · International shipping rolled in tube (transit time separate)'));
    cm3.appendChild(cm3dd);
    cmGrid.appendChild(cm1);
    cmGrid.appendChild(cm2);
    cmGrid.appendChild(cm3);
    cm.appendChild(cmGrid);
    var cmPrice = el('p', 'commission-price', '가격 별도 문의 (Instagram · Threads @lunaandthen DM)');
    cmPrice.appendChild(el('span', 'commission-en', 'Price upon inquiry via DM'));
    cm.appendChild(cmPrice);
    box.appendChild(cm);
    return box;
  }

  function renderModal(w) {
    currentOrig = null;
    modalImg.width = 1080;
    modalImg.height = 1350;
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

    var edTotal = w.editionTotal || 500;
    var eyebrow = el('p', 'm-eyebrow');
    eyebrow.appendChild(el('span', null, w.num));
    eyebrow.appendChild(el('span', null, 'Edition ' + w.num + ' / ' + edTotal));
    eyebrow.appendChild(el('span', null, w.modeLabel));
    eyebrow.appendChild(el('span', null, w.series + ' · ' + w.seriesKr));
    modalInfo.appendChild(eyebrow);

    var h = el('h2', 'm-title', w.title);
    h.id = 'modal-title';
    modalInfo.appendChild(h);
    if (w.titleEn) modalInfo.appendChild(el('p', 'm-title-en', w.titleEn));
    if (w.paletteName && w.paletteName !== w.title) modalInfo.appendChild(el('p', 'm-title-en', w.paletteName));

    modalInfo.appendChild(el('p', 'm-label', 'Curatorial Note'));
    var verse = el('blockquote', 'verse');
    verse.appendChild(el('p', null, w.subtitle));
    if (w.subtitleEn) verse.appendChild(el('p', 'verse-en', w.subtitleEn));
    modalInfo.appendChild(verse);

    modalInfo.appendChild(el('p', 'm-label', 'Color Index / Pigment Study'));
    var sw = el('div', 'm-swatches');
    sw.setAttribute('aria-label', '팔레트 ' + w.colors.length + '색 — 클릭하면 HEX 복사');
    w.colors.forEach(function (c) { sw.appendChild(buildSwatch(c)); });
    modalInfo.appendChild(sw);

    modalInfo.appendChild(el('p', 'm-label', 'Provenance & Registration'));
    var legal = el('div', 'm-legal');
    legal.appendChild(el('p', 'legal-copy', DATA.copyright));
    if (w.note) legal.appendChild(el('p', 'legal-note', w.note));
    legal.appendChild(el('p', 'legal-note', w.legalLine || ('Archival Record — LUNA MOON JAR ARCHIVE · ' + w.num + ' / ' + edTotal + ' · Final artwork 1080 × 1350 px')));
    if (w.legalNote) legal.appendChild(el('p', 'legal-note', w.legalNote));
    modalInfo.appendChild(legal);

    modalInfo.appendChild(buildInquiry());

    var actions = el('div', 'm-actions');
    var a1 = el('a', 'btn-primary', 'Threads @lunaandthen ↗');
    a1.href = DATA.threads;
    a1.target = '_blank';
    a1.rel = 'noopener';
    var a1b = el('a', 'btn-ghost', 'Instagram @lunaandthen ↗');
    if (DATA.instagram) a1b.href = DATA.instagram;
    a1b.target = '_blank';
    a1b.rel = 'noopener';
    var a2 = el('a', 'btn-ghost', '작품 페이지 ↗');
    a2.href = w.page;
    actions.appendChild(a1);
    actions.appendChild(a1b);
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

  function renderOrig(o) {
    currentNo = null;
    modalImg.width = o.w;
    modalImg.height = o.h;
    modalImg.src = o.image;
    modalImg.alt = o.num + ' 「' + o.title + '」 — ' + o.titleEn + ' (' + o.mediumLine + ')';

    modalEditions.textContent = '';
    modalEditions.hidden = true;

    modalInfo.textContent = '';

    var eyebrow = el('p', 'm-eyebrow');
    eyebrow.appendChild(el('span', null, o.num));
    (o.eyebrowMeta || ['2024', 'Acrylic Impasto']).forEach(function (t) {
      eyebrow.appendChild(el('span', null, t));
    });
    modalInfo.appendChild(eyebrow);

    var h = el('h2', 'm-title', o.title);
    h.id = 'modal-title';
    modalInfo.appendChild(h);
    modalInfo.appendChild(el('p', 'm-title-en', o.titleEn));
    if (o.subtitleEn) modalInfo.appendChild(el('p', 'work-sub-en', o.subtitleEn));

    var spec = el('dl', 'spec-list');
    var rows = [['Medium', o.medium]];
    if (o.year) rows.push(['Date', String(o.year)]);
    rows.push(['Edition', 'Original work — unique (1 of 1)']);
    rows.forEach(function (row) {
      var d = el('div');
      d.appendChild(el('dt', null, row[0]));
      d.appendChild(el('dd', null, row[1]));
      spec.appendChild(d);
    });
    modalInfo.appendChild(spec);

    modalInfo.appendChild(el('p', 'm-label', 'Curatorial Note'));
    var cn = el('div', 'curatorial-note');
    cn.appendChild(el('p', 'note-kr', o.note));
    if (o.noteEn) cn.appendChild(el('p', 'note-en', o.noteEn));
    modalInfo.appendChild(cn);

    modalInfo.appendChild(el('p', 'm-label', 'Archival Record'));
    var legal = el('div', 'm-legal');
    legal.appendChild(el('p', 'legal-copy', DATA.copyright));
    legal.appendChild(el('p', 'legal-note', o.legalLine || ('Selected Works — ' + o.num + ' · ' + o.mediumLine)));
    modalInfo.appendChild(legal);

    modalInfo.appendChild(buildInquiry());

    var actions = el('div', 'm-actions');
    var a1 = el('a', 'btn-primary', 'Instagram @lunaandthen ↗');
    if (DATA.instagram) a1.href = DATA.instagram;
    a1.target = '_blank';
    a1.rel = 'noopener';
    var a2 = el('a', 'btn-ghost', '작품 페이지 ↗');
    a2.href = o.page;
    actions.appendChild(a1);
    actions.appendChild(a2);
    modalInfo.appendChild(actions);

    var idx = ORIGINALS.indexOf(o);
    var nav = el('div', 'm-nav');
    var prev = el('button', null, '← 이전');
    prev.type = 'button';
    prev.disabled = idx <= 0;
    prev.addEventListener('click', function () { stepOrig(-1); });
    var pos = el('span', 'm-nav-pos', o.num + ' · ' + (idx + 1) + ' / ' + ORIGINALS.length);
    var next = el('button', null, '다음 →');
    next.type = 'button';
    next.disabled = idx >= ORIGINALS.length - 1;
    next.addEventListener('click', function () { stepOrig(1); });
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

  function stepOrig(dir) {
    if (currentOrig == null) return;
    var idx = ORIGINALS.findIndex(function (o) { return o.id === currentOrig; });
    var t = ORIGINALS[idx + dir];
    if (!t) return;
    renderOrig(t);
    currentOrig = t.id;
    history.replaceState({ orig: t.id }, '', '#orig-' + t.id);
  }

  function showModalShell() {
    clearTimeout(hideTimer);
    if (modal.hidden) {
      lastFocus = document.activeElement;
      modal.hidden = false;
      /* force reflow so the open transition plays */
      void modal.offsetWidth;
      requestAnimationFrame(function () { modal.classList.add('is-open'); });
      document.body.classList.add('modal-open');
    }
  }

  function openModal(no, opts) {
    opts = opts || {};
    var w = byNo[no];
    if (!w) return;
    showModalShell();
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

  function openOrig(id, opts) {
    opts = opts || {};
    var o = origById[id];
    if (!o) return;
    showModalShell();
    renderOrig(o);
    currentOrig = id;
    if (opts.push) {
      history.pushState({ orig: id }, '', '#orig-' + id);
      pushedByUs = true;
    } else if (opts.replace) {
      history.replaceState({ orig: id }, '', '#orig-' + id);
    }
    if (!opts.keepFocus) closeBtn.focus();
  }

  function hideModal() {
    if (modal.hidden) return;
    modal.classList.remove('is-open');
    document.body.classList.remove('modal-open');
    currentNo = null;
    currentOrig = null;
    clearTimeout(hideTimer);
    hideTimer = setTimeout(function () {
      modal.hidden = true;
      if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus();
    }, 200);
  }

  function requestClose() {
    if (pushedByUs && history.state && (history.state.no != null || history.state.orig != null)) {
      history.back();
    } else {
      if (location.hash) history.replaceState(null, '', location.pathname + location.search);
      pushedByUs = false;
      hideModal();
    }
  }

  function parseHash() {
    var m = /^#no(\d{3})$/.exec(location.hash);
    if (m) return { type: 'work', no: parseInt(m[1], 10) };
    var o = /^#orig-([a-z0-9]+(?:-[a-z0-9]+)*)$/.exec(location.hash);
    if (o) return { type: 'orig', id: o[1] };
    return null;
  }

  /* open from cards (featured + grid + Selected Works); allow modified clicks to follow the link */
  document.addEventListener('click', function (e) {
    var a = e.target.closest ? e.target.closest('a.card[data-no], a.card[data-orig]') : null;
    if (!a) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    if (a.hasAttribute('data-orig')) openOrig(a.getAttribute('data-orig'), { push: true });
    else openModal(+a.getAttribute('data-no'), { push: true });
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
      if (currentOrig != null) stepOrig(-1); else stepWork(-1);
    } else if (e.key === 'ArrowRight') {
      if (currentOrig != null) stepOrig(1); else stepWork(1);
    } else if (e.key === 'Tab') {
      var f = modal.querySelectorAll('button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])');
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  window.addEventListener('popstate', function () {
    var st = parseHash();
    if (st && st.type === 'work' && byNo[st.no]) {
      pushedByUs = false;
      if (currentNo !== st.no || currentOrig !== null) openModal(st.no, { keepFocus: false });
    } else if (st && st.type === 'orig' && origById[st.id]) {
      pushedByUs = false;
      if (currentOrig !== st.id || currentNo !== null) openOrig(st.id, { keepFocus: false });
    } else {
      pushedByUs = false;
      hideModal();
    }
  });

  /* deep-link: index.html#no004 / index.html#orig-2024-01 */
  (function () {
    var st = parseHash();
    if (!st) return;
    if (st.type === 'work' && byNo[st.no]) openModal(st.no, { keepFocus: false });
    else if (st.type === 'orig' && origById[st.id]) openOrig(st.id, { keepFocus: false });
  })();
})();
