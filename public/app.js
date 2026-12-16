(() => {
  'use strict';

  /* ---------- Config ---------- */
  const KEY_EV = 'mm.events.v1';
  const KEY_SET = 'mm.settings.v1';
  const DAY = 86400000;

  const THEMES = [
    { id: 'clean',   name: 'Simple & clean',    desc: 'Calm, minimal, easy to read', pv: '12 <small style="font-size:.7rem;color:#6b6f85">days</small>' },
    { id: 'classic', name: 'Classic countdown', desc: 'Flip-board digits, after dark', pv: '12:04:33' },
    { id: 'clock',   name: 'Hour clock',        desc: 'A clock face with a progress ring', pv: miniClock() },
    { id: 'wacky',   name: 'Wacky',             desc: 'Loud, bouncy, gloriously silly', pv: '12 DAYS!!' },
    { id: 'cute',    name: 'Cute critter',      desc: 'Mochi counts down with you', pv: critterSVG('happy', 64) },
  ];
  const EMOJIS = ['🎉', '🎓', '💍', '👶', '✈️', '🏠', '🎂', '💼', '🏖️', '🏃', '❤️', '🎄', '🚀', '🍾', '📚', '🍕'];
  const STICKERS = ['🌈', '🦄', '🍕', '🤪', '💥', '🐸', '🌮', '👽', '🎸', '🦖', '🍩', '🐙'];

  // Running inside the Play Store (Android) app? The app opens the site with ?app=android.
  // Only there can a countdown be pinned to the home screen as a widget.
  const IN_ANDROID_APP = (() => {
    try {
      if (/[?&]app=android\b/.test(location.search) || document.referrer.startsWith('android-app://')) localStorage.setItem('mm.android', '1');
      return localStorage.getItem('mm.android') === '1';
    } catch { return false; }
  })();

  /* ---------- Helpers ---------- */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const pad = (n) => String(n).padStart(2, '0');
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36);
  const todayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const load = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch { return d; } };
  const hash = (str) => { let h = 2166136261; for (const ch of str) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

  function parts(ms) {
    const t = Math.max(0, ms), s = Math.floor(t / 1000);
    return { total: s, d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 };
  }
  function humanLeft(ms) {
    if (ms <= 0) return 'no time at all';
    const p = parts(ms);
    if (p.d >= 1) return plural(p.d, 'day');
    if (p.h >= 1) return plural(p.h, 'hour');
    if (p.m >= 1) return plural(p.m, 'minute');
    return 'a few seconds';
  }
  function longSub(p) {
    const hms = `${pad(p.h)}:${pad(p.m)}:${pad(p.s)}`;
    if (p.d >= 365) {
      const y = Math.floor(p.d / 365), mo = Math.floor((p.d % 365) / 30.44);
      return `≈ ${plural(y, 'year')}${mo ? `, ${mo} mo` : ''} · ${Math.floor(p.d / 7)} weeks`;
    }
    if (p.d >= 14) return `${Math.floor(p.d / 7)} wks ${p.d % 7} d · ${hms}`;
    return `+ ${hms}`;
  }
  function fmtDate(iso) {
    const d = new Date(iso), now = new Date();
    return new Intl.DateTimeFormat(undefined, {
      weekday: 'short', month: 'short', day: 'numeric',
      year: d.getFullYear() !== now.getFullYear() ? 'numeric' : undefined,
      hour: 'numeric', minute: '2-digit',
    }).format(d);
  }
  const fmtTime = (iso) => new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(new Date(iso));

  /* ---------- State ---------- */
  let events = load(KEY_EV, []);
  const settings = Object.assign(
    { theme: 'clean', notify: false, push: false, notifyTime: '09:00', sound: true, movies: true, lastDaily: '', lastNotified: '' },
    load(KEY_SET, {})
  );
  const saveEvents = () => { localStorage.setItem(KEY_EV, JSON.stringify(events)); syncPush(); };
  const saveSettings = () => localStorage.setItem(KEY_SET, JSON.stringify(settings));
  const byId = (id) => events.find((e) => e.id === id);

  /* ---------- Quotes ---------- */
  // "mixed" (A bit of both) draws from the serious and silly pools together.
  const tonesOf = (tone) => (tone === 'mixed' ? ['serious', 'silly'] : [tone === 'silly' ? 'silly' : 'serious']);
  const TONE_LABEL = { serious: 'Serious', silly: 'Silly', mixed: 'Both' };
  function fill(text, ev) {
    return text.replaceAll('{title}', ev.title).replaceAll('{left}', humanLeft(new Date(ev.target) - Date.now()));
  }
  function pickQuote(ev, salt = '') {
    const ms = new Date(ev.target) - Date.now();
    const sources = settings.movies ? [QUOTES, MOVIE_QUOTES] : [QUOTES];
    let pool = [];
    for (const src of sources) {
      for (const tone of tonesOf(ev.tone)) {
        if (ms <= 0) pool = pool.concat(src.done[tone]);
        else if (ms < DAY) pool = pool.concat(src.soon[tone], src[tone]);
        else pool = pool.concat(src[tone]);
      }
    }
    const [t, a] = pool[hash(ev.id + todayKey() + salt) % pool.length];
    return { text: fill(t, ev), author: a };
  }
  const quoteHTML = (q) => `“${esc(q.text)}”${q.author ? `<cite>— ${esc(q.author)}</cite>` : ''}`;

  /* ---------- Character ---------- */
  function critterSVG(mood = 'happy', size) {
    const s = size ? ` width="${size}" height="${size}"` : '';
    return `<svg class="critter ${mood}" viewBox="0 0 120 120"${s} aria-hidden="true">
      <ellipse cx="60" cy="110" rx="34" ry="5" fill="rgba(0,0,0,.08)"/>
      ${fluffyEar(30, 36)}${fluffyEar(90, 36)}
      <g fill="#ffe27a">
        <ellipse cx="60" cy="70" rx="42" ry="38"/>
        <circle cx="52" cy="34" r="6"/><circle cx="60" cy="31" r="7"/><circle cx="68" cy="34" r="6"/>
      </g>
      <ellipse cx="60" cy="80" rx="25" ry="20" fill="#fff6cc"/>
      <g class="not-sleepy">
        <circle cx="45" cy="62" r="6" fill="#4a3a1f"/><circle cx="75" cy="62" r="6" fill="#4a3a1f"/>
        <circle cx="47" cy="60" r="2" fill="#fff"/><circle cx="77" cy="60" r="2" fill="#fff"/>
      </g>
      <g class="only-sleepy" stroke="#4a3a1f" stroke-width="3" stroke-linecap="round" fill="none">
        <path d="M39 63 Q45 67 51 63"/><path d="M69 63 Q75 67 81 63"/>
      </g>
      <ellipse cx="34" cy="74" rx="7" ry="4" fill="#ffa877" opacity=".6"/><ellipse cx="86" cy="74" rx="7" ry="4" fill="#ffa877" opacity=".6"/>
      <path class="only-happy" d="M53 73 Q60 80 67 73" stroke="#4a3a1f" stroke-width="3" fill="none" stroke-linecap="round"/>
      <path class="only-sleepy" d="M56 76 L64 76" stroke="#4a3a1f" stroke-width="3" stroke-linecap="round"/>
      <path class="only-big" d="M51 72 Q60 88 69 72 Z" fill="#4a3a1f"/><path class="only-big" d="M55 78 Q60 84 65 78 Z" fill="#ff9a6b"/>
      <g class="only-sleepy" fill="#a08a5a" font-family="sans-serif" font-weight="700"><text x="96" y="22" font-size="12">z</text><text x="105" y="13" font-size="9">z</text></g>
      <g class="only-party"><path d="M60 0 L47 30 L73 30 Z" fill="#6cc5b0"/><circle cx="60" cy="1" r="4" fill="#ff9f1c"/><path d="M51 23 L69 23" stroke="#fff" stroke-width="3"/></g>
      <g class="only-excited" fill="#ff9f1c"><path d="M10 54 l3 -7 l3 7 l-3 7 z"/><path d="M104 50 l3 -7 l3 7 l-3 7 z"/></g>
    </svg>`;
  }
  // A round ear with a ring of little tufts around it, so it looks fluffy.
  function fluffyEar(cx, cy) {
    let tufts = '';
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      tufts += `<circle cx="${(cx + Math.cos(a) * 14).toFixed(1)}" cy="${(cy + Math.sin(a) * 14).toFixed(1)}" r="5.5"/>`;
    }
    return `<g fill="#ffd24d">${tufts}<circle cx="${cx}" cy="${cy}" r="15"/></g>
      <circle cx="${cx}" cy="${cy}" r="8.5" fill="#ffb347"/><circle cx="${cx - 2}" cy="${cy - 2}" r="3" fill="#ffc97a"/>`;
  }

  function moodFor(ms) {
    if (ms <= 0) return 'party';
    if (ms < DAY) return 'excited';
    if (ms > 60 * DAY) return 'sleepy';
    return 'happy';
  }

  function miniClock() {
    return `<svg width="56" height="56" viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" fill="#fffaf1" stroke="#e9e1d2" stroke-width="10"/><circle cx="60" cy="60" r="52" fill="none" stroke="#c2553a" stroke-width="10" stroke-dasharray="327" stroke-dashoffset="110" stroke-linecap="round" transform="rotate(-90 60 60)"/><line x1="60" y1="60" x2="60" y2="32" stroke="#2b2620" stroke-width="6" stroke-linecap="round" transform="rotate(50 60 60)"/><line x1="60" y1="66" x2="60" y2="22" stroke="#2f7d6d" stroke-width="3" stroke-linecap="round" transform="rotate(200 60 60)"/></svg>`;
  }

  /* ---------- Rendering ---------- */
  const grid = $('#grid');
  const RING_C = 2 * Math.PI * 52;
  let renderedDay = todayKey();
  const handState = new Map(); // id -> {base, startTotal}

  function faceHTML(theme, ev) {
    switch (theme) {
      case 'classic':
        return [['d', 'Days'], ['h', 'Hours'], ['m', 'Mins'], ['s', 'Secs']]
          .map(([k, l]) => `<div class="flip"><b data-f="${k}">00</b><span>${l}</span></div>`).join('');
      case 'clock': {
        let ticks = '';
        for (let i = 0; i < 60; i++) {
          const major = i % 5 === 0;
          ticks += `<line class="tickmark${major ? ' major' : ''}" x1="60" y1="${major ? 15 : 17}" x2="60" y2="21" transform="rotate(${i * 6} 60 60)"/>`;
        }
        return `<svg viewBox="0 0 120 120" aria-hidden="true">
            <circle class="ring-bg" cx="60" cy="60" r="52" fill="none" stroke-width="8"/>
            <circle class="ring" data-f="ring" cx="60" cy="60" r="52" fill="none" stroke-width="8" stroke-linecap="round"
              stroke-dasharray="${RING_C}" stroke-dashoffset="${RING_C}" transform="rotate(-90 60 60)"/>
            ${ticks}
            <line class="hand-h" data-f="hh" x1="60" y1="60" x2="60" y2="36" style="transform-origin:60px 60px"/>
            <line class="hand-s" data-f="hs" x1="60" y1="68" x2="60" y2="24" style="transform-origin:60px 60px"/>
            <circle class="hub" cx="60" cy="60" r="3.5"/>
          </svg>
          <div class="readout"><div class="d"><span data-f="main"></span><small data-f="unit"></small></div>
          <div class="hms" data-f="hms"></div><div class="pct" data-f="pct"></div></div>`;
      }
      case 'wacky': {
        const h = hash(ev.id);
        return `<span class="sticker s1">${STICKERS[h % STICKERS.length]}</span><span class="sticker s2">${STICKERS[(h >>> 4) % STICKERS.length]}</span>
          <div class="big" data-f="main"></div><span class="unit" data-f="unit"></span><div class="sub" data-f="sub"></div>`;
      }
      case 'cute':
        return `${critterSVG('happy')}<div class="bubble-wrap"><div class="bubble" data-f="bubble"></div>
          <div class="count"><span data-f="main"></span> <small data-f="unit"></small></div><div class="hms" data-f="hms"></div></div>`;
      default:
        return `<div class="big"><span data-f="main"></span><small data-f="unit"></small></div><div class="sub" data-f="sub"></div>`;
    }
  }

  function cardEl(ev) {
    const el = document.createElement('article');
    el.className = 'card';
    el.dataset.id = ev.id;
    el.innerHTML = `
      <div class="card-head">
        <div class="card-emoji" aria-hidden="true">${esc(ev.emoji || '🎉')}</div>
        <div style="flex:1;min-width:0">
          <h3 class="card-title">${esc(ev.title)}</h3>
          <div class="card-meta"><span class="tag ${ev.tone === 'serious' ? '' : esc(ev.tone)}">${TONE_LABEL[ev.tone] || 'Serious'}</span>${esc(fmtDate(ev.target))}</div>
        </div>
        <div class="card-tools">
          ${IN_ANDROID_APP ? `<button class="icon-btn" type="button" data-act="pin" aria-label="Put ${esc(ev.title)} on your home screen" title="Home screen widget">📌</button>` : ''}
          <button class="icon-btn" type="button" data-act="edit" aria-label="Edit ${esc(ev.title)}">✏️</button>
          <button class="icon-btn" type="button" data-act="del" aria-label="Delete ${esc(ev.title)}">🗑️</button>
        </div>
      </div>
      <div class="face face-${settings.theme}">${faceHTML(settings.theme, ev)}</div>
      ${settings.theme === 'clock' ? '' : '<div class="progress" aria-hidden="true"><i data-f="bar"></i></div>'}
      <p class="quote">${quoteHTML(pickQuote(ev))}</p>`;
    el._f = {};
    $$('[data-f]', el).forEach((n) => (el._f[n.dataset.f] = n));
    el._critter = $('.critter', el);
    return el;
  }

  function sortKey(ev) {
    const t = +new Date(ev.target);
    return t <= Date.now() ? 1e15 - t : t; // upcoming soonest first, finished at the end (newest first)
  }

  function render() {
    document.body.className = 'theme-' + settings.theme;
    renderedDay = todayKey();
    handState.clear();
    const sorted = [...events].sort((a, b) => sortKey(a) - sortKey(b));
    grid.replaceChildren(...sorted.map(cardEl));
    $('#empty').hidden = events.length > 0;
    tick();
  }

  function setText(node, val) { if (node && node.textContent !== val) node.textContent = val; }

  function updateCard(el, ev, now) {
    const target = +new Date(ev.target);
    const ms = target - now;
    const done = ms <= 0;
    const p = parts(ms);
    const f = el._f;
    const span = Math.max(1, target - (ev.created || target - DAY));
    const prog = Math.min(1, Math.max(0, 1 - ms / span));
    const hms = `${pad(p.h)}:${pad(p.m)}:${pad(p.s)}`;
    const short = p.h ? hms : `${pad(p.m)}:${pad(p.s)}`;
    el.classList.toggle('is-done', done);

    let main, unit, sub;
    if (done) { main = settings.theme === 'wacky' ? 'NOW!!' : "It's here!"; unit = ''; sub = `Since ${fmtDate(ev.target)}`; }
    else if (p.d >= 1) { main = String(p.d); unit = p.d === 1 ? 'day' : 'days'; sub = longSub(p); }
    else { main = short; unit = 'left'; sub = `until ${fmtTime(ev.target)}`; }
    if (settings.theme === 'wacky' && !done) { main += '!'; unit = unit.toUpperCase(); }

    setText(f.main, main); setText(f.unit, unit); setText(f.sub, sub);
    setText(f.hms, done ? '' : (p.d ? `+ ${hms}` : `until ${fmtTime(ev.target)}`));
    if (f.bar) f.bar.style.width = (prog * 100).toFixed(2) + '%';

    // classic flip digits
    for (const k of ['d', 'h', 'm', 's']) {
      const n = f[k];
      if (!n || n.tagName === 'SPAN') continue;
      const v = pad(p[k]);
      if (n.textContent !== v) { n.textContent = v; n.classList.remove('tick'); void n.offsetWidth; n.classList.add('tick'); }
    }

    // clock
    if (f.ring) {
      f.ring.style.strokeDashoffset = (RING_C * (1 - prog)).toFixed(2);
      setText(f.pct, done ? 'Complete ✓' : `${Math.floor(prog * 100)}% of the way there`);
      let hs = handState.get(ev.id);
      if (!hs) { hs = { start: p.total, base: ((-p.total * 6) % 360 + 360) % 360 }; handState.set(ev.id, hs); }
      const secAngle = done ? 0 : hs.base + (hs.start - p.total) * 6; // always sweeps clockwise
      f.hs.style.transform = `rotate(${secAngle}deg)`;
      f.hh.style.transform = `rotate(${((p.h % 12) + p.m / 60) * 30}deg)`;
    }

    // cute character
    if (el._critter) {
      const mood = moodFor(ms);
      if (el.dataset.mood !== mood) {
        el.dataset.mood = mood;
        el._critter.setAttribute('class', 'critter ' + mood);
        const lines = CRITTER_LINES[mood];
        setText(f.bubble, fill(lines[hash(ev.id + todayKey()) % lines.length], ev));
      }
    }

    if (done && !ev.celebrated) {
      ev.celebrated = true;
      saveEvents();
      celebrate(ev);
      setTimeout(render, 0); // refresh quote + move the card to the "finished" end
    }
  }

  function tick() {
    const now = Date.now();
    if (todayKey() !== renderedDay) { render(); checkDaily(); return; }
    for (const el of grid.children) {
      const ev = byId(el.dataset.id);
      if (ev) updateCard(el, ev, now);
    }
    checkNotify();
  }

  /* ---------- Add / edit ---------- */
  const dlgEvent = $('#dlgEvent');
  const form = $('#formEvent');
  let editingId = null;

  function buildEmojiRow(selected) {
    const row = $('#emojiRow');
    row.innerHTML = EMOJIS.map((e) => `<button type="button" data-emoji="${e}" aria-pressed="${e === selected}" aria-label="${e}">${e}</button>`).join('');
    form.emoji.value = selected;
  }
  function setMode(mode) {
    form.querySelector(`input[name=mode][value=${mode}]`).checked = true;
    $('.mode-date', form).hidden = mode !== 'date';
    $('.mode-quick', form).hidden = mode !== 'quick';
  }
  function openEvent(ev) {
    editingId = ev ? ev.id : null;
    form.reset();
    $('#formError').textContent = '';
    $('#formTitle').textContent = ev ? 'Edit countdown' : 'New countdown';
    $('#btnSave').textContent = ev ? 'Save changes' : 'Start countdown';
    form.date.min = todayKey();
    const t = ev ? new Date(ev.target) : new Date(Date.now() + 30 * DAY);
    form.date.value = todayKey(t);
    form.time.value = ev ? `${pad(t.getHours())}:${pad(t.getMinutes())}` : '09:00';
    form.title.value = ev ? ev.title : '';
    form.querySelector(`input[name=tone][value=${ev ? ev.tone : 'serious'}]`).checked = true;
    buildEmojiRow(ev ? ev.emoji : '🎉');
    setMode('date');
    dlgEvent.showModal();
    setTimeout(() => form.title.focus(), 50);
  }

  $('#emojiRow').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-emoji]');
    if (!b) return;
    $$('button', $('#emojiRow')).forEach((x) => x.setAttribute('aria-pressed', x === b));
    form.emoji.value = b.dataset.emoji;
  });
  form.addEventListener('change', (e) => { if (e.target.name === 'mode') setMode(e.target.value); });
  $('#quickChips').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-min]');
    if (!b) return;
    let m = +b.dataset.min;
    form.qd.value = Math.floor(m / 1440); m %= 1440;
    form.qh.value = Math.floor(m / 60);
    form.qm.value = m % 60;
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const err = $('#formError');
    const title = form.title.value.trim();
    if (!title) { err.textContent = 'Give it a name first.'; return; }
    const mode = form.querySelector('input[name=mode]:checked').value;
    let target;
    if (mode === 'date') {
      if (!form.date.value) { err.textContent = 'Pick a date.'; return; }
      target = new Date(`${form.date.value}T${form.time.value || '00:00'}`);
    } else {
      const mins = (+form.qd.value || 0) * 1440 + (+form.qh.value || 0) * 60 + (+form.qm.value || 0);
      if (mins <= 0) { err.textContent = 'Set at least one minute.'; return; }
      target = new Date(Date.now() + mins * 60000);
    }
    if (isNaN(target) || target <= Date.now()) { err.textContent = "That moment has already passed — pick a time in the future."; return; }

    const data = {
      title,
      emoji: form.emoji.value || '🎉',
      tone: form.querySelector('input[name=tone]:checked').value,
      target: target.toISOString(),
    };
    if (editingId) {
      const ev = byId(editingId);
      if (ev.target !== data.target) { ev.celebrated = false; if (+new Date(ev.created) >= target || new Date(ev.target) <= Date.now()) ev.created = Date.now(); }
      Object.assign(ev, data);
      toast(IN_ANDROID_APP ? 'Saved ✓ If it has a widget, tap 📌 to update it' : 'Saved ✓');
    } else {
      events.push({ id: uid(), created: Date.now(), celebrated: false, ...data });
      toast({
        silly: 'Countdown started. Let the waiting games begin 😎',
        mixed: 'Countdown started — big moment, light heart 🌗',
      }[data.tone] || 'Countdown started ✨');
    }
    saveEvents();
    dlgEvent.close();
    render();
  });

  // Hands the countdown to the Android app, which adds (or updates) a home screen widget.
  // Countdowns that have been put on a home screen widget (Android app).
  function pinnedIds() {
    try { const v = JSON.parse(localStorage.getItem('mm.pinned')); return Array.isArray(v) ? v : []; } catch { return []; }
  }

  // 📌 first asks which size: small (countdown) or wide (countdown + daily quote).
  const dlgPin = $('#dlgPin');
  let pinning = null;
  function pinWidget(ev) {
    if (new Date(ev.target) <= Date.now()) { toast('That one has already happened 🎉'); return; }
    pinning = ev;
    $('#pinFor').textContent = `${ev.emoji || '🎉'} ${ev.title}`;
    dlgPin.showModal();
  }
  dlgPin.addEventListener('click', (e) => {
    const b = e.target.closest('[data-pin]');
    if (!b || !pinning) return;
    const ev = pinning;
    dlgPin.close();
    // th = style from 🎨; c = start time for the progress bar; w = wide; to + mv = which quotes.
    const q = Object.entries({
      id: ev.id, t: ev.title, e: ev.emoji || '🎉', d: +new Date(ev.target), c: +new Date(ev.created) || Date.now(),
      th: settings.theme, w: b.dataset.pin === 'wide' ? 1 : 0, to: ev.tone || 'serious', mv: settings.movies ? 1 : 0,
    }).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');
    try {
      localStorage.setItem('mm.widgets', '1');
      const ids = pinnedIds().filter((x) => events.some((e) => e.id === x));
      if (!ids.includes(ev.id)) ids.push(ev.id);
      localStorage.setItem('mm.pinned', JSON.stringify(ids));
    } catch {}
    syncPush();
    location.href = `intent://widget?${q}#Intent;scheme=mmwidget;end`;
  });

  grid.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    const ev = byId(b.closest('.card').dataset.id);
    if (!ev) return;
    if (b.dataset.act === 'edit') openEvent(ev);
    if (b.dataset.act === 'pin') pinWidget(ev);
    if (b.dataset.act === 'del' && confirm(`Delete “${ev.title}”?`)) {
      events = events.filter((x) => x !== ev);
      saveEvents();
      render();
      toast('Deleted');
    }
  });

  function addSamples() {
    const now = Date.now();
    const at = (days, h = 9) => { const d = new Date(now + days * DAY); d.setHours(h, 0, 0, 0); return d.toISOString(); };
    events.push(
      { id: uid(), title: 'Last day at work', emoji: '💼', tone: 'silly', target: at(23, 17), created: now - 40 * DAY, celebrated: false },
      { id: uid(), title: 'Graduation day', emoji: '🎓', tone: 'serious', target: at(160, 10), created: now - 200 * DAY, celebrated: false },
      { id: uid(), title: 'Pizza is ready', emoji: '🍕', tone: 'silly', target: new Date(now + 12 * 60000).toISOString(), created: now - 3 * 60000, celebrated: false },
      { id: uid(), title: 'Our wedding', emoji: '💍', tone: 'serious', target: at(420, 15), created: now - 30 * DAY, celebrated: false },
    );
    saveEvents();
    render();
  }

  /* ---------- Settings ---------- */
  const dlgSettings = $('#dlgSettings');
  function buildThemes() {
    $('#themeGrid').innerHTML = THEMES.map((t) => `
      <button type="button" class="theme-opt" data-theme="${t.id}" aria-pressed="${settings.theme === t.id}">
        <span class="pv pv-${t.id}">${t.pv}</span>
        <span class="nm">${t.name}</span><span class="ds">${t.desc}</span>
      </button>`).join('');
  }
  $('#themeGrid').addEventListener('click', (e) => {
    const b = e.target.closest('[data-theme]');
    if (!b) return;
    const changed = settings.theme !== b.dataset.theme;
    settings.theme = b.dataset.theme;
    saveSettings();
    $$('.theme-opt').forEach((x) => x.setAttribute('aria-pressed', x === b));
    render();
    // Restyle home screen widgets to match (only once some have been pinned).
    if (changed && IN_ANDROID_APP && localStorage.getItem('mm.widgets') === '1') {
      location.href = `intent://widget?restyle=1&th=${encodeURIComponent(settings.theme)}#Intent;scheme=mmwidget;end`;
    }
  });
  function openSettings() {
    buildThemes();
    $('#setNotify').checked = settings.notify && 'Notification' in window && Notification.permission === 'granted';
    $('#setNotifyTime').value = settings.notifyTime;
    $('#setSound').checked = settings.sound;
    $('#setMovies').checked = settings.movies;
    updateNotifyHint();
    dlgSettings.showModal();
  }
  $('#setNotify').addEventListener('change', async (e) => {
    const box = e.target;
    if (!box.checked) {
      settings.notify = false; saveSettings();
      await unsubscribePush();
      updateNotifyHint();
      return;
    }
    if (!('Notification' in window)) {
      box.checked = false;
      toast(isIOS() ? 'On iPhone, add the app to your Home Screen first, then open it from there.' : "This browser can't show notifications.");
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') { box.checked = false; toast('Notifications are blocked — allow them in your browser settings.'); return; }
    settings.notify = true; saveSettings();
    box.disabled = true;
    const ok = await subscribePush();
    box.disabled = false;
    if (ok) {
      toast('🔔 Reminders on — even when the app is closed');
    } else {
      notify('🔔 Daily reminders are on', `We'll nudge you at ${settings.notifyTime} whenever the app is open.`, 'mm-test');
      toast('Reminders on while the app is open (background push unavailable here)');
    }
    updateNotifyHint();
  });
  $('#setNotifyTime').addEventListener('change', (e) => { settings.notifyTime = e.target.value || '09:00'; settings.lastNotified = ''; saveSettings(); syncPush(); });

  function updateNotifyHint() {
    const hint = $('#notifyHint');
    if (settings.notify && settings.push) {
      hint.textContent = `✅ Background reminders are on for this device. You'll get a daily quote at ${settings.notifyTime} and an alert when a countdown finishes, even with the app closed.`;
    } else if (settings.notify) {
      hint.textContent = 'Reminders show while the app is open. Background push needs the app to be online at its Netlify address' + (isIOS() ? ', added to your Home Screen.' : '.');
    } else {
      hint.textContent = 'Your daily quote also pops up the first time you open the app each day.' +
        (isIOS() ? ' On iPhone, add the app to your Home Screen (Share → Add to Home Screen) to get notifications.' : '');
    }
  }
  const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) && !window.navigator.standalone;
  $('#setSound').addEventListener('change', (e) => { settings.sound = e.target.checked; saveSettings(); });
  $('#setMovies').addEventListener('change', (e) => { settings.movies = e.target.checked; saveSettings(); render(); syncPush(); });

  /* ---------- Daily quote popup ---------- */
  const dlgDaily = $('#dlgDaily');
  let shuffle = 0;
  function upcoming() {
    return events.filter((e) => new Date(e.target) > Date.now()).sort((a, b) => new Date(a.target) - new Date(b.target));
  }
  function fillDaily() {
    $('#dailyDate').textContent = new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date());
    const list = upcoming().slice(0, 5);
    const salt = shuffle ? 's' + shuffle : '';
    if (!list.length) {
      const q = pickQuote({ id: 'general', title: 'your next big thing', tone: shuffle % 2 ? 'silly' : 'serious', target: new Date(Date.now() + 30 * DAY).toISOString() }, salt);
      $('#dailyList').innerHTML = `<div class="daily-item"><p class="quote">${quoteHTML(q)}</p></div>`;
      return;
    }
    $('#dailyList').innerHTML = list.map((ev) => `
      <div class="daily-item">
        <div class="dh"><span>${esc(ev.emoji)} ${esc(ev.title)}</span><span>${esc(humanLeft(new Date(ev.target) - Date.now()))}</span></div>
        <p class="quote">${quoteHTML(pickQuote(ev, salt))}</p>
      </div>`).join('');
  }
  function openDaily() { shuffle = 0; fillDaily(); if (!dlgDaily.open) dlgDaily.showModal(); }
  $('#btnShuffle').addEventListener('click', () => { shuffle++; fillDaily(); });
  function checkDaily() {
    if (settings.lastDaily === todayKey() || !events.length) return;
    if (document.querySelector('dialog[open]')) return;
    settings.lastDaily = todayKey();
    saveSettings();
    setTimeout(openDaily, 600);
  }

  /* ---------- Background push (Netlify functions) ---------- */
  const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && location.protocol.startsWith('http');
  function b64urlToBytes(s) {
    const b = atob((s + '='.repeat((4 - (s.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/'));
    return Uint8Array.from(b, (c) => c.charCodeAt(0));
  }
  async function api(path, body) {
    const res = await fetch('/api/' + path, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {});
    if (!res.ok) throw new Error(`${path}: ${res.status}`);
    return res.json();
  }
  function pushPayload(sub, extra) {
    return Object.assign({
      subscription: sub.toJSON(),
      notifyTime: settings.notifyTime,
      movies: settings.movies,
      tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
      // widget: on a home screen widget, which pops up its own "it's here!" right on time,
      // so the server skips its (later) alert for it and nobody gets two.
      events: events.map(({ id, title, emoji, tone, target, celebrated }) => ({ id, title, emoji, tone, target, celebrated, widget: pinnedIds().includes(id) })),
    }, extra);
  }
  async function subscribePush() {
    if (!pushSupported()) return false;
    try {
      const reg = await navigator.serviceWorker.ready;
      const { publicKey } = await api('vapid');
      let sub = await reg.pushManager.getSubscription();
      if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64urlToBytes(publicKey) });
      await api('subscribe', pushPayload(sub, { test: true }));
      settings.push = true; saveSettings();
      return true;
    } catch (err) {
      console.warn('Background push unavailable:', err);
      settings.push = false; saveSettings();
      return false;
    }
  }
  async function unsubscribePush() {
    settings.push = false; saveSettings();
    if (!pushSupported()) return;
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = reg && (await reg.pushManager.getSubscription());
      if (!sub) return;
      await api('unsubscribe', { endpoint: sub.endpoint }).catch(() => {});
      await sub.unsubscribe();
    } catch { /* ignore */ }
  }
  // Keep the server's copy of your countdowns current (debounced).
  let syncTimer;
  function syncPush() {
    if (!settings.notify || !settings.push || !pushSupported()) return;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(async () => {
      try {
        const reg = await navigator.serviceWorker.ready;
        const sub = await reg.pushManager.getSubscription();
        if (!sub) { settings.push = false; saveSettings(); return; }
        await api('subscribe', pushPayload(sub));
      } catch (err) { console.warn('Sync failed, will retry on next change:', err); }
    }, 800);
  }

  /* ---------- Notifications ---------- */
  async function notify(title, body, tag) {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    const opts = { body, icon: 'icon-192.png', badge: 'icon-192.png', tag: tag || 'mm-' + title };
    try {
      const reg = 'serviceWorker' in navigator && (await navigator.serviceWorker.getRegistration());
      if (reg) return await reg.showNotification(title, opts);
    } catch { /* fall through */ }
    try { new Notification(title, opts); } catch { /* ignore */ }
  }
  function checkNotify() {
    // With background push on, the server sends the daily reminder instead (no doubles).
    if (!settings.notify || settings.push || settings.lastNotified === todayKey()) return;
    const [hh, mm] = settings.notifyTime.split(':').map(Number);
    const now = new Date();
    if (now.getHours() * 60 + now.getMinutes() < hh * 60 + mm) return;
    settings.lastNotified = todayKey();
    saveSettings();
    const next = upcoming()[0];
    if (next) {
      const q = pickQuote(next);
      notify(`${next.emoji} ${humanLeft(new Date(next.target) - Date.now())} until ${next.title}`, q.text, 'mm-daily');
    } else {
      notify('⏳ Milestone Moments', 'No countdowns running. What are you looking forward to next?');
    }
  }

  /* ---------- Celebration ---------- */
  const dlgDone = $('#dlgDone');
  function celebrate(ev) {
    $('#doneEmoji').textContent = ev.emoji || '🎉';
    $('#doneTitle').textContent = `${ev.title} — it's here!`;
    $('#doneQuote').innerHTML = quoteHTML(pickQuote(ev));
    if (!dlgDone.open) { $$('dialog[open]').forEach((d) => d.close()); dlgDone.showModal(); }
    confetti();
    if (settings.sound) chime();
    // Same tag as the server's alert, so you never get two for one countdown.
    if (document.hidden) notify(`${ev.emoji} ${ev.title} — it's here!`, "The countdown is over! 🎉", `mm-done-${ev.id}`);
  }
  function chime() {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'triangle'; o.frequency.value = f;
        const t = ctx.currentTime + i * 0.13;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
        o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.65);
      });
      setTimeout(() => ctx.close(), 1500);
    } catch { /* audio not available */ }
  }
  function confetti() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const c = $('#confetti'), ctx = c.getContext('2d');
    const W = (c.width = innerWidth * devicePixelRatio), H = (c.height = innerHeight * devicePixelRatio);
    const colors = ['#ff3d7f', '#ffe14d', '#5b5bd6', '#00b3a4', '#f28c28', '#8fc9a8'];
    const ps = Array.from({ length: 180 }, () => ({
      x: W / 2 + (Math.random() - 0.5) * W * 0.3, y: H * 0.35,
      vx: (Math.random() - 0.5) * 22 * devicePixelRatio, vy: (-Math.random() * 18 - 6) * devicePixelRatio,
      r: (4 + Math.random() * 6) * devicePixelRatio, a: Math.random() * 6, va: (Math.random() - 0.5) * 0.4,
      col: colors[(Math.random() * colors.length) | 0],
    }));
    const end = performance.now() + 3800;
    (function frame(t) {
      ctx.clearRect(0, 0, W, H);
      for (const p of ps) {
        p.vy += 0.5 * devicePixelRatio; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.a += p.va;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.fillStyle = p.col; ctx.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2); ctx.restore();
      }
      if (t < end) requestAnimationFrame(frame); else ctx.clearRect(0, 0, W, H);
    })(performance.now());
  }

  /* ---------- Misc UI ---------- */
  let toastTimer;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
  }
  $$('[data-close]').forEach((b) => b.addEventListener('click', () => b.closest('dialog').close()));
  $$('dialog').forEach((d) => d.addEventListener('click', (e) => { if (e.target === d) d.close(); }));
  $('#btnAdd').addEventListener('click', () => openEvent());
  $('#btnSettings').addEventListener('click', openSettings);
  $('#btnQuote').addEventListener('click', openDaily);
  $('#empty').addEventListener('click', (e) => {
    const a = e.target.closest('[data-action]');
    if (a?.dataset.action === 'add') openEvent();
    if (a?.dataset.action === 'samples') addSamples();
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { tick(); checkDaily(); } });

  /* ---------- Boot ---------- */
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
  render();
  setInterval(tick, 1000);
  checkDaily();
  syncPush(); // refresh time zone / countdowns on the server each time the app opens
})();
