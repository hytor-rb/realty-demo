(function () {
  'use strict';
  var S = window.SITE || {lots: [], t: {}};
  var T = S.t;
  var params = new URLSearchParams(location.search);

  /* Встроенный браузер TikTok / Instagram. ?inapp=1 включает проверку, ?inapp=0 выключает */
  var forced = false;
  try {
    if (params.get('inapp') === '1') sessionStorage.setItem('inapp', '1');
    if (params.get('inapp') === '0') sessionStorage.removeItem('inapp');
    forced = sessionStorage.getItem('inapp') === '1';
  } catch (e) { /* хранилище недоступно */ }
  var inApp = forced || params.get('inapp') === '1' ||
    /musical_ly|tiktok|bytedance|instagram|fban|fbav|vkclient/i.test(navigator.userAgent || '');
  if (inApp) document.documentElement.classList.add('inapp');

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function pad(n) { return ('00' + n).slice(-3); }

  /* ---------------- проверки ввода ---------------- */
  var JUNK_PARTS = /йцук|фыва|ячсм|qwer|asdf|zxcv|фывап|пролд|олдж|ронеап|еапип/;
  var JUNK_WORDS = ['тест', 'test', 'ааа', 'папа'];
  function cleanText(value) { return String(value).replace(/\s+/g, ' ').trim(); }
  function isRealText(value, isName) {
    var text = cleanText(value), low = text.toLowerCase();
    if (text.length < 2 || text.length > 50) return false;
    if (!/^[a-zа-яёіў]+(?:[ -]+[a-zа-яёіў]+)*$/.test(low)) return false;
    if (!/[аеёиоуыэюяіaeiouy]/.test(low)) return false;
    if (!/[бвгджзйклмнпрстфхцчшщўbcdfghjklmnpqrstvwxz]/.test(low)) return false;
    if (/([a-zа-яёіў])\1\1/.test(low) || JUNK_PARTS.test(low)) return false;
    if (low.split(/[ -]+/).some(function (w) { return JUNK_WORDS.indexOf(w) !== -1; })) return false;
    return !(isName && /[бвгджзйклмнпрстфхцчшщўbcdfghjklmnpqrstvwxz]{4}/.test(low));
  }
  /* населённый пункт: допускаются "д.", "аг.", "р-н", цифры и скобки в названии */
  function isPlace(value) {
    return isRealText(cleanText(String(value).replace(/[.,()'’№0-9]+/g, ' ')), false);
  }
  function cleanPhone(value) {
    var plus = /^\s*\+/.test(value) ? '+' : '';
    return plus + String(value).replace(/\D/g, '');
  }
  function isPhone(value) {
    var phone = cleanPhone(value), digits = phone.replace('+', '');
    if (digits.indexOf('375') === 0) return digits.length === 12;
    return digits.length >= 9 && digits.length <= 15;
  }
  /* чистит поле при вводе и не даёт курсору прыгать в конец */
  function filterInput(input, clean) {
    input.addEventListener('input', function () {
      var value = input.value, next = clean(value);
      if (next === value) return;
      var pos = input.selectionStart;
      var head = pos === null ? next.length : clean(value.slice(0, pos)).length;
      input.value = next;
      if (pos !== null) input.setSelectionRange(head, head);
    });
  }

  var toastBox, toastTimer;
  function toast(text) {
    if (!toastBox) {
      toastBox = document.createElement('div');
      toastBox.className = 'toast';
      toastBox.setAttribute('role', 'status');
      document.body.appendChild(toastBox);
    }
    toastBox.textContent = text;
    toastBox.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastBox.hidden = true; }, 5000);
  }

  function copyOld(text) {
    var area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    area.setSelectionRange(0, text.length);
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    document.body.removeChild(area);
    toast(ok ? T.copied : T.copyFail + text);
  }
  function copy(text) {
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(function () { toast(T.copied); },
        function () { copyOld(text); });
    } else {
      copyOld(text);
    }
  }

  function openModal(box) { box.hidden = false; document.body.classList.add('locked'); }
  function closeModal(box) {
    box.hidden = true;
    if (!$$('.modal, .lightbox').some(function (m) { return !m.hidden; })) {
      document.body.classList.remove('locked');
    }
  }

  /* ---------------- поиск по номеру лота ---------------- */
  $$('form[data-search]').forEach(function (form) {
    var input = $('input', form), msg = $('.search-msg', form);
    filterInput(input, function (v) { return v.replace(/\D/g, '').slice(0, 3); });
    input.addEventListener('input', function () { msg.hidden = true; });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var m = /^\s*(?:(?:лот|lot)\s*)?(?:[#№]\s*)?(\d{1,6})\s*$/i.exec(input.value);
      var n = m ? parseInt(m[1], 10) : 0;
      if (n && S.lots.indexOf(n) !== -1) location.href = '/lot-' + pad(n) + '/';
      else msg.hidden = false;
    });
  });

  /* ---------------- поиск на /go/ ---------------- */
  $$('form[data-go-search]').forEach(function (form) {
    var input = $('input', form), msg = $('.go-msg', form), text = $('span', msg);
    var map = JSON.parse($('#go-lots').textContent);
    input.addEventListener('input', function () { msg.hidden = true; });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var m = /^\s*(?:(?:лот|lot)\s*)?(?:[#№]\s*)?(\d{1,6})\s*$/i.exec(input.value);
      var n = m ? String(parseInt(m[1], 10)) : '';
      if (Object.prototype.hasOwnProperty.call(map, n)) { location.href = map[n]; return; }
      text.textContent = n ? form.getAttribute('data-missing').replace('{n}', n) :
        form.getAttribute('data-bad');
      msg.hidden = false;
    });
  });

  /* ---------------- фильтры каталога ---------------- */
  var cards = $$('[data-card]');
  var chips = $$('.chip');
  var region = $('#f-region'), maxPrice = $('#f-price'), category = '';
  function applyFilters() {
    var shown = 0;
    var reg = region ? region.value : '';
    var max = maxPrice ? parseInt(maxPrice.value, 10) || 0 : 0;
    cards.forEach(function (c) {
      var price = parseInt(c.getAttribute('data-price'), 10);
      var ok = (!category || c.getAttribute('data-cat') === category) &&
        (!reg || c.getAttribute('data-region') === reg) &&
        (!max || (price > 0 && price <= max));
      c.hidden = !ok;
      if (ok) shown += 1;
    });
    var count = $('#sale-count');
    if (count) count.textContent = shown;
    var none = $('#no-match');
    if (none) none.hidden = shown > 0 || !cards.length;
  }
  var catTitle = $('[data-cat-title]');
  function setTitle(value) {
    if (catTitle) catTitle.textContent = S.titles[value] || S.titles[''];
  }
  function setCategory(value) {
    category = value;
    setTitle(value);
    chips.forEach(function (c) { c.classList.toggle('on', c.getAttribute('data-value') === value); });
    applyFilters();
  }
  chips.forEach(function (c) {
    c.addEventListener('click', function () { setCategory(c.getAttribute('data-value')); });
  });
  if (region) region.addEventListener('change', applyFilters);
  if (maxPrice) maxPrice.addEventListener('input', applyFilters);
  $$('[data-reset]').forEach(function (b) {
    b.addEventListener('click', function () {
      if (region) region.value = '';
      if (maxPrice) maxPrice.value = '';
      setCategory('');
    });
  });

  /* главная: кнопки категорий меняют заголовок и превью */
  var cats = $$('button.cat'), preview = $$('[data-preview]');
  function pickCategory(value) {
    var shown = 0;
    cats.forEach(function (b) {
      var on = b.getAttribute('data-value') === value;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on);
    });
    preview.forEach(function (c) {
      var ok = !value || c.getAttribute('data-preview') === value;
      c.hidden = !(ok && shown < S.preview);
      if (ok) shown += 1;
    });
    var empty = $('#preview-empty');
    if (empty) empty.hidden = shown > 0;
    var all = $('[data-all]');
    if (all) all.href = '/catalog/' + (value ? '?cat=' + value : '');
    setTitle(value);
  }
  cats.forEach(function (b) {
    b.addEventListener('click', function () { pickCategory(b.getAttribute('data-value')); });
  });

  /* категория из адреса: ?cat=house (старый ?category= тоже понимается) */
  var wanted = params.get('cat') || params.get('category');
  function has(list) {
    return list.some(function (c) { return c.getAttribute('data-value') === wanted; });
  }
  if (wanted && has(chips)) setCategory(wanted);
  if (wanted && has(cats)) pickCategory(wanted);

  /* ---------------- вкладки каталога ---------------- */
  var tabs = $$('.tab'), soldBlock = $('#sold');
  function markTab(hash) {
    tabs.forEach(function (t) { t.classList.toggle('on', t.getAttribute('href') === hash); });
  }
  if (location.hash === '#sold' && soldBlock) markTab('#sold');
  if (tabs.length && soldBlock) {
    window.addEventListener('scroll', function () {
      var end = window.scrollY > 0 &&
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      markTab(end || soldBlock.getBoundingClientRect().top < window.innerHeight * 0.4 ?
        '#sold' : '#sale');
    }, {passive: true});
    tabs.forEach(function (t) {
      t.addEventListener('click', function () { markTab(t.getAttribute('href')); });
    });
  }

  /* ---------------- галерея ---------------- */
  function initGallery(root) {
    var track = $('.gal-track', root), dots = $$('.dot', root);
    function index() { return Math.round(track.scrollLeft / (track.clientWidth || 1)); }
    function go(i) {
      var count = track.children.length;
      track.scrollTo({left: ((i + count) % count) * track.clientWidth, behavior: 'smooth'});
    }
    var thumbs = $$('.thumb', root.parentNode === document.body ? root : root.parentNode);
    var strip = thumbs.length ? thumbs[0].parentNode : null, counter = $('.gal-count', root), last = 0;
    track.addEventListener('scroll', function () {
      var i = index();
      dots.forEach(function (d, n) { d.classList.toggle('on', n === i); });
      thumbs.forEach(function (t, n) { t.classList.toggle('on', n === i); });
      if (counter) counter.textContent = (i + 1) + ' / ' + track.children.length;
      if (strip && i !== last) {
        strip.scrollLeft = thumbs[i].offsetLeft - (strip.clientWidth - thumbs[i].offsetWidth) / 2;
      }
      last = i;
    });
    thumbs.forEach(function (t, n) { t.addEventListener('click', function () { go(n); }); });
    /* полоса прокрутки скрыта, поэтому колесо мыши листает миниатюры вбок */
    if (strip && root !== document.body) {
      strip.addEventListener('wheel', function (e) {
        if (strip.scrollWidth <= strip.clientWidth || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
        var before = strip.scrollLeft;
        strip.scrollLeft += e.deltaY;
        if (strip.scrollLeft !== before) e.preventDefault();
      }, {passive: false});
    }
    $$('.gal-arrow', root).forEach(function (a) {
      a.addEventListener('click', function () {
        go(index() + (a.classList.contains('prev') ? -1 : 1));
      });
    });
    return {index: index};
  }
  var gallery = $('.gallery');
  if (gallery) {
    var main = initGallery(gallery);
    $$('.slide', gallery).forEach(function (slide) {
      slide.addEventListener('click', function () {
        var box = gallery.cloneNode(true);
        box.className = 'lightbox';
        var close = document.createElement('button');
        close.type = 'button';
        close.className = 'btn btn-small lb-close';
        close.textContent = T.close;
        close.addEventListener('click', function () {
          box.parentNode.removeChild(box);
          document.body.classList.remove('locked');
        });
        box.appendChild(close);
        document.body.appendChild(box);
        document.body.classList.add('locked');
        initGallery(box);
        var track = $('.gal-track', box);
        track.scrollLeft = main.index() * track.clientWidth;
      });
    });
  }

  /* ---------------- описание ---------------- */
  $$('[data-desc]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var shortText = $('#desc-short'), fullText = $('#desc-full');
      var open = fullText.hidden;
      fullText.hidden = !open;
      shortText.hidden = open;
      btn.textContent = open ? T.descLess : T.descMore;
    });
  });

  /* ---------------- веб-секретарь ---------------- */
  var boxes = $$('.modal[data-scenario]'), sec = boxes[0];
  var state = {}, history = [];

  function show(step) {
    $$('[data-step]', sec).forEach(function (s) {
      s.hidden = s.getAttribute('data-step') !== step;
      if (!s.hidden) {
        $('.sheet-head h2', sec).textContent = s.getAttribute('data-title');
        $('.sheet-head p', sec).textContent = s.getAttribute('data-sub');
      }
    });
    state.step = step;
    $('[data-back]', sec).hidden = !history.length;
    $('.sheet', sec).scrollTop = 0;
  }
  function go(step) { history.push(state.step); show(step); }

  /* ---------------- русский календарь ---------------- */
  var picked = null, calMonth = null;
  function today() {
    var n = new Date();
    return new Date(n.getFullYear(), n.getMonth(), n.getDate());
  }
  function two(n) { return ('0' + n).slice(-2); }
  function ruDate(d) { return two(d.getDate()) + '.' + two(d.getMonth() + 1) + '.' + d.getFullYear(); }
  function drawCalendar() {
    var grid = $('#cal-grid', sec), first = today();
    var y = calMonth.getFullYear(), m = calMonth.getMonth();
    var shift = (new Date(y, m, 1).getDay() + 6) % 7, days = new Date(y, m + 1, 0).getDate();
    $('#cal-month', sec).textContent = T.months.split('|')[m] + ' ' + y;
    grid.textContent = '';
    for (var i = 0; i < shift; i += 1) grid.appendChild(document.createElement('span'));
    for (var d = 1; d <= days; d += 1) {
      var date = new Date(y, m, d), cell = document.createElement('button');
      var on = !!picked && date.getTime() === picked.getTime();
      cell.type = 'button';
      cell.className = 'cal-day' + (on ? ' on' : '');
      cell.textContent = d;
      cell.disabled = date < first;
      cell.setAttribute('data-act', 'pick');
      cell.setAttribute('data-value', ruDate(date));
      cell.setAttribute('aria-label', ruDate(date));
      cell.setAttribute('aria-pressed', on);
      grid.appendChild(cell);
    }
    $('[data-act="cal-prev"]', sec).disabled = calMonth <= new Date(first.getFullYear(), first.getMonth(), 1);
    $('#visit-date', sec).value = picked ? ruDate(picked) : '';
    $('#cal-chosen', sec).textContent = picked ? T.dateChosen + ' ' + ruDate(picked) : '';
  }
  function pickDate(date) {
    picked = date;
    calMonth = new Date(date.getFullYear(), date.getMonth(), 1);
    status($('#date-status', sec), '');
    drawCalendar();
  }

  function openSecretary() {
    var scenario = sec.getAttribute('data-scenario');
    var lot = parseInt(sec.getAttribute('data-lot'), 10) || null;
    state = {scenario: scenario, lot: lot, visit: '', type: '', city: '', agreed: false};
    history = [];
    picked = null;
    $$('[data-act="type"]', sec).forEach(function (b) { b.classList.remove('btn-primary'); });
    var city = $('#sell-city', sec);
    if (city) city.value = '';
    $$('.status', sec).forEach(function (s) { s.textContent = ''; s.className = 'status'; });
    openModal(sec);
    show(scenario === 'sell' ? 'sell-type' : 'start');
  }

  /* прямая ссылка на лот; без лота (заявка на продажу) - пусто */
  function lotUrl() { return state.lot ? location.origin + location.pathname : ''; }

  function contact() {
    var parts = [T.msgHello];
    if (state.lot) parts.push(T.msgLot.replace('{code}', pad(state.lot)));
    if (state.scenario === 'viewing') parts.push(T.msgViewing + ' ' + state.visit + '.');
    if (state.scenario === 'question') parts.push(state.lot ? T.msgQuestion : T.msgAsk);
    if (state.scenario === 'sell') parts.push(T.msgSell + ' ' + state.type + ', ' + state.city + '.');
    if (state.lot) parts.push(lotUrl());
    var text = parts.join(' ');
    $('.summary p', sec).textContent = text;
    $('.summary button', sec).setAttribute('data-copy', text);
    $$('a[data-prefill]', sec).forEach(function (a) {
      a.href = a.getAttribute('data-prefill') + '?text=' + encodeURIComponent(text);
    });
    go('contact');
  }

  function status(el, text, kind) {
    el.textContent = text;
    el.className = 'status ' + (kind || '');
    if (text) el.scrollIntoView({block: 'nearest'});
  }

  boxes.forEach(function (box) {
    $('[data-back]', box).addEventListener('click', function () {
      if (history.length) show(history.pop());
    });
    box.addEventListener('click', function (e) {
      if (e.target === box) { closeModal(box); return; }
      var b = e.target.closest('[data-act]');
      if (!b) return;
      var act = b.getAttribute('data-act'), value = b.getAttribute('data-value');
      if (act === 'visit') { state.scenario = 'viewing'; go('time'); }
      if (act === 'question') { state.scenario = 'question'; state.visit = ''; contact(); }
      if (act === 'time') { state.visit = value; contact(); }
      if (act === 'date') {
        var now = today();
        calMonth = picked ? new Date(picked.getFullYear(), picked.getMonth(), 1) :
          new Date(now.getFullYear(), now.getMonth(), 1);
        drawCalendar();
        go('date');
      }
      if (act === 'day') {
        var t = today();
        pickDate(new Date(t.getFullYear(), t.getMonth(), t.getDate() + Number(value)));
      }
      if (act === 'pick') {
        var p = value.split('.');
        pickDate(new Date(+p[2], p[1] - 1, +p[0]));
        var chosen = $('.cal-day.on', sec);
        if (chosen) chosen.focus({preventScroll: true});
      }
      if (act === 'cal-prev' || act === 'cal-next') {
        calMonth = new Date(calMonth.getFullYear(), calMonth.getMonth() + (act === 'cal-prev' ? -1 : 1), 1);
        drawCalendar();
      }
      if (act === 'date-next') {
        if (!picked || picked < today()) {
          status($('#date-status', sec), T.dateMissing, 'err');
          return;
        }
        state.visit = T.msgDate + ' ' + $('#visit-date', sec).value;
        contact();
      }
      if (act === 'type') {
        state.type = value;
        $$('[data-act="type"]', sec).forEach(function (x) { x.classList.toggle('btn-primary', x === b); });
      }
      if (act === 'sell-next') {
        state.city = cleanText($('#sell-city', sec).value);
        if (!state.type) { status($('#sell-status', sec), T.sellMissing, 'err'); return; }
        if (!isPlace(state.city)) { status($('#sell-status', sec), T.badCity, 'err'); return; }
        status($('#sell-status', sec), '');
        go('terms');
      }
      if (act === 'agree') { state.agreed = true; contact(); }
    });

    var form = $('.lead-form', box);
    filterInput(form.elements.client_phone, cleanPhone);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var out = $('.status', form), send = $('button[type="submit"]', form);
      var name = cleanText(form.elements.client_name.value);
      var phone = cleanPhone(form.elements.client_phone.value);
      if (!isRealText(name, true)) { status(out, T.badName, 'err'); return; }
      if (!isPhone(phone)) { status(out, T.badPhone, 'err'); return; }
      var data = {
        realtor_id: S.realtorId,
        lot_number: state.lot,
        lot_url: lotUrl(),
        scenario: state.scenario,
        visit_time: state.visit,
        client_name: name,
        client_phone: phone,
        messenger: form.elements.messenger.value,
        details: state.scenario === 'sell' ? state.type + ', ' + state.city : '',
        agreed_terms: state.agreed,
        company_website: form.elements.company_website.value
      };
      if (!S.workerUrl) { status(out, T.testMode, 'warn'); return; }
      send.disabled = true;
      status(out, T.sending);
      fetch(S.workerUrl + '/lead', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(data)
      }).then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        form.reset();
        status(out, T.sent, 'ok');
      }).catch(function () {
        status(out, T.sendFail, 'err');
      }).then(function () { send.disabled = false; });
    });
  });

  /* ---------------- общие клики ---------------- */
  var hintBox = $('#inapp-modal');
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-messenger],[data-copy],[data-copy-page],[data-copy-site],[data-open],[data-close]');
    if (!el) return;
    if (el.hasAttribute('data-messenger')) {
      if (!inApp) return;
      e.preventDefault();
      var btn = $('#inapp-contact'), value = el.getAttribute('data-contact');
      btn.hidden = !value;
      btn.setAttribute('data-copy', value || '');
      openModal(hintBox);
      return;
    }
    if (el.hasAttribute('data-copy')) copy(el.getAttribute('data-copy'));
    if (el.hasAttribute('data-copy-page')) copy(location.origin + location.pathname);
    if (el.hasAttribute('data-copy-site')) copy(el.getAttribute('data-copy-site') || location.origin + '/');
    if (el.hasAttribute('data-open') && boxes.length) {
      sec = document.getElementById(el.getAttribute('data-open') || 'secretary');
      openSecretary();
    }
    if (el.hasAttribute('data-close')) closeModal(el.closest('.modal'));
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    var box = $('.lightbox .lb-close');
    if (box) { box.click(); return; }
    var open = $$('.modal').filter(function (m) { return !m.hidden; }).pop();
    if (open) closeModal(open);
  });
})();
