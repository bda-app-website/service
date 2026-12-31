/* Prarthana Bhavan service app (service.prarthanabhavan.com)
   /          control: songs, Bible, prayer points, announcements, timer, history, themes
   /screen    the projector screen (open it on the laptop and drag it to the projector)
   /overlay   a strip for the livestream (add it as a browser source in OBS, 1920 x 1080, transparent)
   The control sends what is live to the screen instantly on the same laptop, and through Firebase to any other device. */
'use strict';
const MODE = /^\/screen/.test(location.pathname) ? 'screen' : /^\/overlay/.test(location.pathname) ? 'overlay' : 'control';
const FB = { apiKey: 'AIzaSyAEygarwzM_-wKenS5Ybmdu_QEgNSz_Hpw', authDomain: 'prarthana-bhavan.firebaseapp.com', projectId: 'prarthana-bhavan', storageBucket: 'prarthana-bhavan.firebasestorage.app', messagingSenderId: '188132771031', appId: '1:188132771031:web:07ae5e3f2ffdf18628dc92' };
const SONGS_FB = { apiKey: 'AIzaSyCbnVxAR3k9IRT8At5nwaWq3_vefBvP1ns', authDomain: 'prarthana-bhavan-songbook.firebaseapp.com', databaseURL: 'https://prarthana-bhavan-songbook-default-rtdb.asia-southeast1.firebasedatabase.app', projectId: 'prarthana-bhavan-songbook', appId: '1:725904401908:web:5e24f0c6ffe4d6c37b85a1' };
const OWNERS = ['matthewperike@gmail.com', 'michaelperiker@gmail.com'];
const HANDS = 'M272 191.91c-17.6 0-32 14.4-32 32v80c0 8.84-7.16 16-16 16s-16-7.16-16-16v-76.55c0-17.39 4.72-34.47 13.69-49.39l77.75-129.59c9.09-15.16 4.19-34.81-10.97-43.91-14.45-8.67-32.72-4.3-42.3 9.21-.2.23-.62.21-.79.48l-117.26 175.9C117.56 205.9 112 224.31 112 243.29v80.23l-90.12 30.04A31.974 31.974 0 0 0 0 383.91v96c0 10.82 8.52 32 32 32 2.69 0 5.41-.34 8.06-1.03l179.19-46.62C269.16 449.99 304 403.8 304 351.91v-128c0-17.6-14.4-32-32-32zm346.12 161.73L528 323.6v-80.23c0-18.98-5.56-37.39-16.12-53.23L394.62 14.25c-.18-.27-.59-.24-.79-.48-9.58-13.51-27.85-17.88-42.3-9.21-15.16 9.09-20.06 28.75-10.97 43.91l77.75 129.59c8.97 14.92 13.69 32 13.69 49.39V304c0 8.84-7.16 16-16 16s-16-7.16-16-16v-80c0-17.6-14.4-32-32-32s-32 14.4-32 32v128c0 51.89 34.84 98.08 84.75 112.34l179.19 46.62c2.65.69 5.37 1.03 8.06 1.03 23.48 0 32-21.18 32-32v-96c0-13.77-8.81-25.99-21.88-30.35z';
const THEMES = [
  { id: 'church', name: 'Church', sw: 'radial-gradient(circle at 50% 20%,#6a1620,#1a0507)', fg: '#FFF8EE', dark: true },
  { id: 'gold', name: 'Soft Gold', sw: 'linear-gradient(135deg,#FFFDF8,#EEC980)', fg: '#1A1A1A', dark: false },
  { id: 'sunrise', name: 'Sunrise', sw: 'linear-gradient(180deg,#FFF1DC,#FFB48A)', fg: '#4A2410', dark: false },
  { id: 'ocean', name: 'Ocean', sw: 'linear-gradient(180deg,#EAF8FD,#6DB7DA)', fg: '#0B3550', dark: false },
  { id: 'forest', name: 'Forest', sw: 'linear-gradient(180deg,#F4FAEC,#9CCB7C)', fg: '#1F3A1F', dark: false },
  { id: 'night', name: 'Night', sw: 'linear-gradient(160deg,#0A0E2E,#2D1B63)', fg: '#FFF6EA', dark: true },
  { id: 'ember', name: 'Ember', sw: 'linear-gradient(0deg,#6A1018,#1A060C)', fg: '#FFF3E0', dark: true },
  { id: 'light', name: 'White', sw: '#FFFFFF', fg: '#1A1A1A', dark: false },
  { id: 'dark', name: 'Black', sw: '#0B0B0F', fg: '#F2F2F2', dark: true }
];
const $ = (s, el) => (el || document).querySelector(s);
const $$ = (s, el) => [...(el || document).querySelectorAll(s)];
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
const T = v => v == null ? '' : typeof v === 'string' ? v : (v.en || v.kn || '');
const istDay = (d = new Date()) => new Date(d.getTime() + 330 * 60000).toISOString().slice(0, 10);
function toast(msg) { const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 2600); }

firebase.initializeApp(FB);
const fs = firebase.firestore();
const LIVE = fs.collection('service').doc('live');
const bc = 'BroadcastChannel' in window ? new BroadcastChannel('pb-service') : null;

/* =================================== drawing a live state (projector, previews, livestream strip) =================================== */
// live = {seq, theme, still, scale, textOff, info, kind:'logo'|'blank'|'song'|'verse'|'text'|'timer', title, text, ref, refKn, en, kn, langs, timerEnd, timerLabel, idx, total, strip}
const BLANK_LIVE = { seq: 0, theme: 'church', still: false, scale: 1, textOff: false, info: true, kind: 'logo', langs: 'both', strip: true };
function stageHtml() {
  let b = ''; for (let i = 0; i < 24; i++) b += `<b style="--x:${(Math.random() * 96 + 2).toFixed(1)};--y:${(Math.random() * 92 + 2).toFixed(1)};--dx:${((Math.random() - .5) * 80).toFixed(0)}px;animation-delay:${(-Math.random() * 9).toFixed(2)}s;animation-duration:${(6 + Math.random() * 7).toFixed(1)}s"></b>`;
  return `<div class="bg"><i></i><i></i><i></i><s></s><s></s><s></s>${b}</div><div class="content"><div class="inner"></div></div><div class="tag"></div>`;
}
function makeStage(host) { const st = document.createElement('div'); st.className = 'stage'; st.innerHTML = stageHtml(); host.appendChild(st); return st; }
function clockText(live) { const ms = Math.max(0, (live.timerEnd || 0) - Date.now()), s = Math.ceil(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
function innerHtml(L) {
  switch (L.kind) {
    case 'song': return `<div class="lyr">${esc(L.text)}</div>`;
    case 'verse': {
      const en = L.langs !== 'kn' && L.en, kn = L.langs !== 'en' && L.kn;
      const ref = L.langs === 'kn' ? (L.refKn || L.ref) : L.langs === 'en' ? L.ref : L.ref + (L.refKn ? ' · ' + L.refKn : '');
      return `<div class="ref">${esc(ref)}</div>${en ? `<div class="ven">${esc(en)}</div>` : ''}${en && kn ? '<div class="rule"></div>' : ''}${kn ? `<div class="vkn">${esc(kn)}</div>` : ''}`;
    }
    case 'text': return `${L.title ? `<div class="ttl">${esc(L.title)}</div>` : ''}<div class="lyr">${esc(L.text)}</div>`;
    case 'timer': return `${L.timerLabel ? `<div class="clabel">${esc(L.timerLabel)}</div>` : ''}<div class="clock">${clockText(L)}</div>`;
    case 'logo': return `<div class="logo"><svg viewBox="0 0 640 512"><path d="${HANDS}"/></svg><div class="l1">Prarthana Bhavan</div><div class="l2">ಪ್ರಾರ್ಥನಾ ಭವನ</div></div>`;
    default: return '';
  }
}
// biggest text size that fits the screen
function fit(st, L) {
  const inner = $('.inner', st), box = $('.content', st);
  const W = box.clientWidth * .86, H = box.clientHeight * .82;
  if (!W || !H) return;
  const max = Math.min(H / (L.kind === 'logo' ? 4 : L.kind === 'timer' ? 4.6 : 2.2), W / 6) * (L.scale || 1);
  let lo = 8, hi = Math.max(12, max);
  for (let k = 0; k < 14; k++) { const mid = (lo + hi) / 2; inner.style.fontSize = mid + 'px'; if (inner.scrollHeight <= H && inner.scrollWidth <= W + 1) lo = mid; else hi = mid; }
  inner.style.fontSize = Math.floor(lo) + 'px';
}
function paint(st, L, opt = {}) {
  const th = THEMES.find(t => t.id === L.theme) || THEMES[0];
  THEMES.forEach(t => st.classList.toggle('theme-' + t.id, t === th));
  st.classList.toggle('pdark', th.dark); st.style.setProperty('--pfg', th.fg);
  st.classList.toggle('still', !!L.still);
  st.classList.toggle('text-off', !!L.textOff);
  const html = innerHtml(L), inner = $('.inner', st);
  const tag = L.info && L.kind === 'song' && L.title ? `${L.title} · ${L.idx + 1} / ${L.total}` : L.info && L.kind === 'verse' ? (L.langs === 'en' ? 'KJV' : L.langs === 'kn' ? 'IRV ಕನ್ನಡ' : 'KJV · IRV ಕನ್ನಡ') : '';
  $('.tag', st).textContent = tag;
  const key = L.kind + '|' + html + '|' + L.scale + '|' + L.theme;
  if (st._key === key && L.kind !== 'timer') return;
  const swap = () => { inner.innerHTML = html; fit(st, L); st._key = key; };
  if (opt.animate && st._key && L.kind !== 'timer' && st._key.split('|')[0] !== 'timer') { st.classList.add('fade'); setTimeout(() => { swap(); st.classList.remove('fade'); }, 180); }
  else swap();
}

/* =================================== the projector screen =================================== */
function runScreen() {
  document.body.classList.add('screen');
  const st = makeStage($('#root'));
  let L = Object.assign({}, BLANK_LIVE, store.get('svc_live', {}));
  const apply = n => { if (!n || (n.seq || 0) < (L.seq || 0)) return; L = n; paint(st, L, { animate: true }); };
  paint(st, L);
  if (bc) bc.onmessage = e => apply(e.data);
  LIVE.onSnapshot(s => s.exists && apply(s.data()), () => {});
  addEventListener('resize', () => { st._key = ''; paint(st, L); });
  setInterval(() => { if (L.kind === 'timer') $('.clock', st) && ($('.clock', st).textContent = clockText(L)); }, 250);
  // full screen on click or F; the mouse pointer hides when still
  const hint = document.createElement('div'); hint.className = 'fshint'; hint.textContent = 'Click anywhere or press F for full screen'; document.body.appendChild(hint);
  setTimeout(() => hint.style.opacity = 0, 4000);
  const fsOn = () => { if (!document.fullscreenElement) document.documentElement.requestFullscreen && document.documentElement.requestFullscreen().catch(() => {}); hint.remove(); };
  addEventListener('click', fsOn); addEventListener('keydown', e => { if (e.key === 'f' || e.key === 'F') fsOn(); });
  let ct; addEventListener('mousemove', () => { document.body.classList.add('cur'); clearTimeout(ct); ct = setTimeout(() => document.body.classList.remove('cur'), 2000); });
  // stay awake during the service
  const wake = () => navigator.wakeLock && navigator.wakeLock.request('screen').catch(() => {}); wake(); document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && wake());
  if (bc) bc.postMessage({ hello: 'screen' });
}

/* =================================== livestream strip =================================== */
function runOverlay() {
  document.body.classList.add('overlay'); document.documentElement.style.background = 'transparent';
  const q = new URLSearchParams(location.search), only = q.get('lang');   // ?lang=en or ?lang=kn for one language
  $('#root').innerHTML = '<div class="strip gone"><div class="sr"></div><div class="sx"></div><div class="sk"></div></div>';
  const s = $('.strip'); let L = {};
  const draw = n => {
    if (!n || (n.seq || 0) < (L.seq || 0)) return; L = n;
    const show = L.strip !== false && !L.textOff && (L.kind === 'song' || L.kind === 'verse' || L.kind === 'text');
    s.classList.toggle('gone', !show); if (!show) return;
    if (L.kind === 'song') { $('.sr', s).textContent = L.title || ''; $('.sx', s).textContent = L.text; $('.sk', s).textContent = ''; }
    else if (L.kind === 'text') { $('.sr', s).textContent = L.title || ''; $('.sx', s).textContent = L.text; $('.sk', s).textContent = ''; }
    else {
      const langs = only || L.langs;
      $('.sr', s).textContent = langs === 'kn' ? (L.refKn || L.ref) : L.ref + (langs !== 'en' && L.refKn ? ' · ' + L.refKn : '');
      $('.sx', s).textContent = langs === 'kn' ? '' : L.en; $('.sk', s).textContent = langs === 'en' ? '' : L.kn;
    }
  };
  if (bc) bc.onmessage = e => draw(e.data);
  LIVE.onSnapshot(x => x.exists && draw(x.data()), () => {});
}

/* =================================== control =================================== */
const C = {
  user: null, live: Object.assign({}, BLANK_LIVE, store.get('svc_live', {})),
  tab: store.get('svc_tab', 'songs'),
  songs: store.get('svc_songs', []), today: store.get('svc_today', []),
  site: store.get('svc_site', {}),
  deck: null,          // {kind, title, slides:[live fragments], idx, key}
  bible: { en: null, kn: null, loading: null, book: null, chapter: null },
  lists: store.get('svc_lists', { prayer: [], announce: [] }),
  history: [], heard: [], timer: { mins: 5, label: 'We begin in' },
  script: false, sung: new Set(store.get('svc_sung_' + istDay(), []))
};
let seqN = 0;
function send(patch, opt = {}) {
  C.live = Object.assign({}, C.live, patch, { seq: Date.now() * 100 + (seqN++ % 100) });
  store.set('svc_live', C.live);
  if (bc) bc.postMessage(C.live);
  if (C.user) LIVE.set(C.live).catch(e => { if (!send.warned) { send.warned = 1; toast('Could not reach the internet. The screen on this laptop still works.'); } });
  drawPreviews(opt.animate !== false);
}
// settings that stay when the slide changes
const keep = () => ({ theme: C.live.theme, still: C.live.still, scale: C.live.scale, info: C.live.info, langs: C.live.langs, strip: C.live.strip });

/* ---------- songs from the Songbook (read only) ---------- */
let songsDb = null;
function loadSongs() {
  try { songsDb = firebase.initializeApp(SONGS_FB, 'songs').database(); } catch (e) { songsDb = firebase.app('songs').database(); }
  songsDb.ref('songbook/songs').on('value', s => {
    const v = s.val(); C.songs = (Array.isArray(v) ? v : v ? Object.values(v) : []).filter(x => x && x.id && x.title);
    store.set('svc_songs', C.songs); if (C.tab === 'songs' || C.tab === 'history') renderMain();
  }, () => {});
  songsDb.ref('songbook/todaysSong').on('value', s => {
    const v = s.val() || {}; C.today = v.songIds || (v.songId ? [v.songId] : []);
    store.set('svc_today', C.today); if (C.tab === 'songs') renderMain();
  }, () => {});
}
const SCRIPT = { Hindi: /[\u0900-\u097F]/, Kannada: /[\u0C80-\u0CFF]/, Telugu: /[\u0C00-\u0C7F]/ };
function songAlt(s) {   // the other way of writing a song, when the Songbook has made it (English letters <-> own script)
  const native = SCRIPT[s.language] && SCRIPT[s.language].test(s.lyrics || '');
  if (!native && s.nativeLyrics && s.nativeSrc === s.lyrics) return s.nativeLyrics;
  if (native && s.translitLyrics) return s.translitLyrics;
  return '';
}
const CHORD = /^\s*(?:[A-G](?:#|b)?(?:m|maj|min|sus|dim|aug|add)?\d*(?:\/[A-G](?:#|b)?)?\s*)+$/;
function songPages(text) {   // the Songbook's own way of cutting a song into slides
  const raw = String(text || '').split('\n').filter(l => !CHORD.test(l) || !l.trim()).join('\n').trim();
  if (!raw) return ['(No lyrics added yet)'];
  const NUM = /^\s*[\(\[]?[0-9\u0966-\u096F\u0CE6-\u0CEF\u0C66-\u0C6F]{1,2}\s*(?:[.)\]:\-]|$)/;
  const LAB = /^\s*[\(\[]?\s*(?:chorus|refrain|verse|stanza|bridge|pallavi|anupallavi|charana|charanam|ಪಲ್ಲವಿ|ಅನುಪಲ್ಲವಿ|ಚರಣ|పల్లవి|అనుపల్లవి|చరణం|कोरस|टेक|पल्लवी|अनुपल्लवी|स्थायी|अंतरा|चरण)(?=[\s:.)\]\-\u2013]|$)/i;
  const out = []; raw.split('\n').forEach(line => { if ((NUM.test(line) || LAB.test(line)) && out.length && out[out.length - 1].trim() !== '') out.push(''); out.push(line); });
  const pages = [];
  out.join('\n').split(/\n\s*\n+/).map(x => x.trim()).filter(Boolean).forEach(st => { const ls = st.split('\n'); for (let i = 0; i < ls.length; i += 8) pages.push(ls.slice(i, i + 8).join('\n')); });
  return pages.length ? pages : [raw];
}
function openSong(s, startIdx = 0) {
  const alt = songAlt(s), text = C.script && alt ? alt : s.lyrics;
  const pages = songPages(text);
  C.deck = { kind: 'song', key: 'song:' + s.id, song: s, title: s.title, slides: pages.map((p, i) => ({ kind: 'song', title: s.title, text: p, idx: i, total: pages.length })), idx: -1 };
  goSlide(startIdx);
  if (!C.sung.has(s.id)) { C.sung.add(s.id); store.set('svc_sung_' + istDay(), [...C.sung]); const h = { songId: s.id, title: s.title, num: s.fixedNumber || null, language: s.language || '', day: istDay(), at: Date.now() }; C.history.unshift(h); fs.collection('serviceHistory').add(h).catch(() => {}); }
}

/* ---------- the Bible: KJV and Kannada IRV ---------- */
function loadBible() {
  if (C.bible.loading) return C.bible.loading;
  return C.bible.loading = Promise.all(['/bible/en-kjv.json', '/bible/kn-irv.json'].map(u => fetch(u).then(r => r.json()))).then(([en, kn]) => {
    C.bible.en = en; C.bible.kn = kn; PBRef.addKannadaNames(kn.books); if (C.tab === 'bible') renderMain();
  }).catch(() => { C.bible.loading = null; toast('Could not load the Bible. Check the internet and try again.'); });
}
const maxVerse = (b, c) => { const ch = C.bible.en && C.bible.en.books[b].ch[c - 1]; return ch ? ch.length : 0; };
const bookEn = b => PBRef.EN[b].replace(/^Psalms$/, 'Psalm');
const bookKn = b => C.bible.kn ? C.bible.kn.books[b].n : '';
function verseText(b, c, v) {   // a verse joined with the next ones when the Kannada text joins them
  const en = (C.bible.en.books[b].ch[c - 1] || [])[v - 1] || '';
  let kn = (C.bible.kn.books[b].ch[c - 1] || [])[v - 1] || '';
  if (!kn) { for (let k = v - 1; k >= 1; k--) { const t = (C.bible.kn.books[b].ch[c - 1] || [])[k - 1]; if (t) { kn = t; break; } } }
  return { en, kn };
}
function openChapter(b, c, v = 1, v2 = null) {
  if (!C.bible.en) { loadBible().then(() => C.bible.en && openChapter(b, c, v, v2)); return; }
  const n = maxVerse(b, c); if (!n) return toast('That chapter is not in the Bible.');
  const slides = [];
  for (let i = 1; i <= n; i++) { const t = verseText(b, c, i); slides.push({ kind: 'verse', ref: `${bookEn(b)} ${c}:${i}`, refKn: `${bookKn(b)} ${c}:${i}`, en: t.en, kn: t.kn, b, c, v: i }); }
  // a range like John 3:16-18 becomes one slide when it is short enough
  if (v2 && v2 > v) {
    const part = slides.slice(v - 1, v2), en = part.map(x => x.en).join(' '), kn = [...new Set(part.map(x => x.kn))].join(' ');
    if (en.length < 520) slides.splice(v - 1, v2 - v + 1, { kind: 'verse', ref: `${bookEn(b)} ${c}:${v}-${v2}`, refKn: `${bookKn(b)} ${c}:${v}-${v2}`, en, kn, b, c, v, v2 });
  }
  C.bible.book = b; C.bible.chapter = c;
  C.deck = { kind: 'verse', key: `bible:${b}:${c}`, title: `${bookEn(b)} ${c}`, slides, idx: -1 };
  goSlide(slides.findIndex(x => x.v === v));
  if (C.tab === 'bible') renderMain();
}
function showRef(r) { if (!r) return; openChapter(r.b, r.c, r.chapterOnly ? 1 : r.v, r.v2); }

/* ---------- moving through slides ---------- */
function goSlide(i) {
  const d = C.deck; if (!d || !d.slides.length) return;
  i = Math.max(0, Math.min(d.slides.length - 1, i)); d.idx = i;
  send(Object.assign({ textOff: false }, d.slides[i], keep()));
  markSlides();
}
function next() { if (C.live.kind === 'timer' || !C.deck) return; if (C.deck.idx < C.deck.slides.length - 1) goSlide(C.deck.idx + 1); }
function back() { if (C.live.kind === 'timer' || !C.deck) return; if (C.deck.idx > 0) goSlide(C.deck.idx - 1); }
function markSlides() {
  $$('[data-slide]').forEach(el => { const i = +el.dataset.slide, on = C.deck && el.dataset.deck === C.deck.key; el.classList.toggle('live', on && i === C.deck.idx && C.live.kind === C.deck.kind); el.classList.toggle('next', on && i === C.deck.idx + 1); });
  const lv = $('.vr.live'); if (lv && C.tab === 'bible') lv.scrollIntoView({ block: 'nearest' });
}

/* ---------- control screen ---------- */
const NAV = [['songs', 'Songs', 'M9 18V5l12-2v13M9 18a3 3 0 11-6 0 3 3 0 016 0zm12-2a3 3 0 11-6 0 3 3 0 016 0z'], ['bible', 'Bible', 'M4 19.5A2.5 2.5 0 016.5 17H20V3H6.5A2.5 2.5 0 004 5.5v14zM4 19.5A2.5 2.5 0 006.5 22H20v-5'], ['prayer', 'Prayer points', 'M12 21s-7-4.35-7-10a4 4 0 017-2.65A4 4 0 0119 11c0 5.65-7 10-7 10z'], ['announce', 'Announcements', 'M3 11l15-5v12L3 13v-2zm4 2v5a2 2 0 004 0v-3'], ['timer', 'Timer', 'M12 8v5l3 2M9 2h6M12 22a8 8 0 100-16 8 8 0 000 16z'], ['history', 'Song history', 'M3 12a9 9 0 109-9 9.75 9.75 0 00-6.74 2.74L3 8M3 3v5h5M12 7v5l4 2'], ['look', 'Look and settings', 'M12 3a9 9 0 000 18c1 0 1.5-.8 1.5-1.5 0-.4-.2-.8-.4-1.1-.3-.3-.4-.6-.4-1 0-.8.7-1.4 1.5-1.4H16a5 5 0 005-5c0-4.4-4-8-9-8zM6.5 12a1.5 1.5 0 110-3 1.5 1.5 0 010 3zm3-4a1.5 1.5 0 110-3 1.5 1.5 0 010 3zm5 0a1.5 1.5 0 110-3 1.5 1.5 0 010 3zm3 4a1.5 1.5 0 110-3 1.5 1.5 0 010 3z']];
const ico = (d, s = 18) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
function runControl() {
  $('#root').innerHTML = `<div class="gate" id="gate"><div class="box"><svg width="54" height="44" viewBox="0 0 640 512" fill="#C9A227"><path d="${HANDS}"/></svg><h1>Service</h1><p>Songs, Bible verses, prayer points and announcements on the projector.</p>
    <button class="gbtn" id="gbtn"><svg width="20" height="20" viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>Continue with Google</button>
    <div class="err" id="gerr" hidden></div></div></div><div id="app" hidden></div>`;
  $('#gbtn').onclick = () => { const p = new firebase.auth.GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' }); firebase.auth().signInWithPopup(p).catch(e => { if (/popup/.test(e.code || '')) firebase.auth().signInWithRedirect(p); else { $('#gerr').hidden = false; $('#gerr').textContent = 'Could not sign in. Please try again.'; } }); };
  firebase.auth().onAuthStateChanged(u => {
    if (!u) { $('#gate').hidden = false; $('#app').hidden = true; return; }
    if (!OWNERS.includes(String(u.email || '').toLowerCase())) { $('#gerr').hidden = false; $('#gerr').textContent = 'This app is only for the service leader. You are signed in as ' + u.email + '.'; firebase.auth().signOut(); return; }
    C.user = u; $('#gate').hidden = true; $('#app').hidden = false; buildControl();
  });
}
function buildControl() {
  if (buildControl.done) return; buildControl.done = 1;
  $('#app').innerHTML = `<div class="ctl">
    <aside class="side"><div class="brand"><svg width="28" height="22" viewBox="0 0 640 512" fill="#C9A227"><path d="${HANDS}"/></svg><span>Service</span></div>
      ${NAV.map(([k, n, d]) => `<button class="nav" data-tab="${k}">${ico(d)}<span>${n}</span></button>`).join('')}
      <div class="grow"></div>
      <div class="listen mini" id="listen"><div class="lt"><span class="dot"></span><span id="lsT">Listen for verses</span><button id="lsBtn">Start</button></div>
        <select id="lsLang"><option value="en-IN">Preacher speaks English</option><option value="kn-IN">Preacher speaks Kannada</option><option value="hi-IN">Preacher speaks Hindi</option></select>
        <div class="heard" id="heard"></div><div class="chips" id="chips"></div></div>
      <div class="who"><span>${esc((C.user.displayName || C.user.email).split(' ')[0])}</span><button id="signout">Sign out</button></div></aside>
    <main class="main" id="main"></main>
    <aside class="right">
      <div class="status" id="scrStatus"><i></i><span>Projector screen not open</span></div>
      <div class="lbl" style="margin:0">On the projector now</div><div class="pv" id="pvLive"></div>
      <div class="big"><button class="btn" id="bBack">◀ Back</button><button class="btn red" id="bNext">Next ▶</button></div>
      <div class="btns3"><button class="btn" id="bLogo">Logo</button><button class="btn" id="bBlank">Blank</button><button class="btn" id="bOff">Text off</button>
        <button class="btn" id="bMinus">A−</button><button class="btn" id="bPlus">A+</button><button class="btn" id="bScript" title="Switch the song between English letters and its own script">Script</button></div>
      <div class="lbl" style="margin:6px 0 0">Coming next</div><div class="pv nxt" id="pvNext"></div>
      <button class="btn" id="bOpen">Open projector screen ⧉</button>
      <div class="note" style="font-size:12.5px">Keys: Space or → next, ← back, B blank, L logo, T text off, F open screen, / search. A presentation clicker works too.</div>
    </aside></div>
    <div class="mbar"><button class="btn" id="mBack">◀</button><button class="btn" id="mBlank">Blank</button><button class="btn" id="mLogo">Logo</button><button class="btn red" id="mNext">Next ▶</button></div>`;
  C.pvLive = makeStage($('#pvLive')); C.pvNext = makeStage($('#pvNext'));
  $$('.nav').forEach(b => b.onclick = () => { C.tab = b.dataset.tab; store.set('svc_tab', C.tab); renderMain(); });
  $('#signout').onclick = () => firebase.auth().signOut().then(() => location.reload());
  $('#bNext').onclick = $('#mNext').onclick = next; $('#bBack').onclick = $('#mBack').onclick = back;
  $('#bLogo').onclick = $('#mLogo').onclick = () => send(Object.assign({ kind: 'logo', textOff: false }, keep()));
  $('#bBlank').onclick = $('#mBlank').onclick = () => send(Object.assign({ kind: 'blank', textOff: false }, keep()));
  $('#bOff').onclick = () => send({ textOff: !C.live.textOff });
  $('#bMinus').onclick = () => send({ scale: Math.max(.5, +(C.live.scale - .1).toFixed(2)) }, { animate: false });
  $('#bPlus').onclick = () => send({ scale: Math.min(1.6, +(C.live.scale + .1).toFixed(2)) }, { animate: false });
  $('#bScript').onclick = () => { C.script = !C.script; if (C.deck && C.deck.kind === 'song') openSong(C.deck.song, C.deck.idx); $('#bScript').classList.toggle('on', C.script); };
  $('#bOpen').onclick = openScreen;
  setupKeys(); setupListen();
  loadSongs(); loadSite(); loadLists(); loadHistory();
  if (bc) bc.onmessage = e => { if (e.data && e.data.hello === 'screen') { setScreen(true); bc.postMessage(C.live); } };
  setInterval(() => { if (C.live.kind === 'timer') { drawPreviews(false); const tb = $('#tclock'); if (tb) tb.textContent = clockText(C.live); } }, 500);
  addEventListener('resize', () => { C.pvLive._key = C.pvNext._key = ''; drawPreviews(false); });
  renderMain(); drawPreviews(false);
  if (C.live.seq) send({});   // the screen shows what was last live
}
let scrWin = null;
function setScreen(on) { const s = $('#scrStatus'); s.classList.toggle('ok', on); $('span', s).textContent = on ? 'Projector screen is open' : 'Projector screen not open'; }
async function openScreen() {
  // Chrome on a laptop with the projector connected: open straight on the projector when the browser allows it
  let feat = 'popup,width=1280,height=720';
  try { if (window.getScreenDetails) { const d = await window.getScreenDetails(); const ext = d.screens.find(s => s !== d.currentScreen) || null; if (ext) feat = `popup,left=${ext.availLeft},top=${ext.availTop},width=${ext.availWidth},height=${ext.availHeight}`; } } catch (e) {}
  scrWin = window.open('/screen', 'pbscreen', feat);
  if (!scrWin) toast('Allow pop-ups for this site, then press it again.');
  setTimeout(() => setScreen(!!(scrWin && !scrWin.closed)), 1500);
}
function drawPreviews(animate) {
  if (!C.pvLive) return;
  paint(C.pvLive, C.live, { animate });
  const d = C.deck, n = d && d.idx < d.slides.length - 1 && C.live.kind === d.kind ? Object.assign({}, C.live, d.slides[d.idx + 1], { textOff: false }) : Object.assign({}, C.live, { kind: 'blank', textOff: false });
  paint(C.pvNext, n);
  $('#bOff') && $('#bOff').classList.toggle('on', !!C.live.textOff);
  $('#bLogo') && $('#bLogo').classList.toggle('on', C.live.kind === 'logo');
  $('#bBlank') && $('#bBlank').classList.toggle('on', C.live.kind === 'blank');
}

/* ---------- the middle part, one screen per section ---------- */
function renderMain() {
  $$('.nav').forEach(b => b.classList.toggle('on', b.dataset.tab === C.tab));
  const m = $('#main'); if (!m) return;
  ({ songs: viewSongs, bible: viewBible, prayer: () => viewList('prayer'), announce: viewAnnounce, timer: viewTimer, history: viewHistory, look: viewLook })[C.tab](m);
  markSlides();
}
function slidesHtml(d) {
  return `<div class="slides">${d.slides.map((s, i) => `<button class="sl" data-deck="${esc(d.key)}" data-slide="${i}">${esc(s.text)}<i>${i + 1}</i></button>`).join('')}</div>`;
}
function bindSlides(m, open) { $$('[data-slide]', m).forEach(el => el.onclick = () => { if (!C.deck || C.deck.key !== el.dataset.deck) open(+el.dataset.slide); else goSlide(+el.dataset.slide); }); }

function viewSongs(m) {
  const q = (C.songQ || '').trim().toLowerCase();
  const byId = id => C.songs.find(s => s.id === id);
  const today = C.today.map(byId).filter(Boolean);
  let list = [];
  if (q) {
    const num = /^\d+$/.test(q) ? +q : null;
    list = C.songs.filter(s => num ? s.fixedNumber === num || String(s.fixedNumber || '').startsWith(q) : (s.title || '').toLowerCase().includes(q) || (s.lyrics || '').toLowerCase().includes(q) || (s.translitTitle || '').toLowerCase().includes(q));
    list.sort((a, b) => ((b.title || '').toLowerCase().startsWith(q) ? 1 : 0) - ((a.title || '').toLowerCase().startsWith(q) ? 1 : 0) || (a.fixedNumber || 0) - (b.fixedNumber || 0));
  }
  const cur = C.deck && C.deck.kind === 'song' ? C.deck.song : null;
  m.innerHTML = `<input class="search" id="songQ" placeholder="Search song name, number or words, for example 98" value="${esc(C.songQ || '')}" autocomplete="off">
    ${today.length ? `<div class="lbl">Today's songs from the Songbook</div><div class="row">${today.map((s, i) => `<button class="pill${cur && cur.id === s.id ? ' on' : ''}" data-song="${esc(s.id)}">${i + 1}. ${esc(s.title)}</button>`).join('')}</div>` : (C.songs.length ? '<div class="lbl">Today\'s songs</div><div class="note">No songs set for today in the Songbook. Search above.</div>' : '<div class="lbl">Songs</div><div class="note">Loading the Songbook…</div>')}
    ${q ? `<div class="lbl">${list.length} found</div>${list.length ? `<div class="list">${list.slice(0, 40).map(s => `<button class="li" data-song="${esc(s.id)}"><span class="n">#${s.fixedNumber || ''}</span><span class="t">${esc(s.title)}</span><span class="m">${esc([s.category, s.language].filter(Boolean).join(' · '))}</span></button>`).join('')}</div>` : '<div class="empty">No song found. Try a different word or the song number.</div>'}` : ''}
    ${cur ? `<div class="lbl">${esc(cur.title)} · #${cur.fixedNumber || ''} · ${esc(cur.language || '')} · tap a slide to show it</div>${songAlt(cur) ? `<div class="note" style="margin:-2px 0 8px">This song can also be shown in ${SCRIPT[cur.language] && SCRIPT[cur.language].test(cur.lyrics || '') ? 'English letters' : cur.language + ' script'}: press Script on the right.</div>` : ''}${slidesHtml(C.deck)}` : ''}`;
  const inp = $('#songQ'); inp.oninput = () => { C.songQ = inp.value; const pos = inp.selectionStart; viewSongs(m); markSlides(); const i2 = $('#songQ'); i2.focus(); i2.setSelectionRange(pos, pos); };
  inp.onkeydown = e => { if (e.key === 'Enter') { const f = $('[data-song]', m.querySelector('.list') || m); if (f) f.click(); } if (e.key === 'Escape') inp.blur(); };
  $$('[data-song]', m).forEach(b => b.onclick = () => { const s = byId(b.dataset.song); if (s) { openSong(s); C.songQ = ''; viewSongs(m); markSlides(); } });
  if (cur) bindSlides(m, i => openSong(cur, i));
}

function viewBible(m) {
  if (!C.bible.en) { m.innerHTML = '<h2>Bible</h2><div class="note">Loading the Bible (KJV and Kannada IRV)… the first time takes a few seconds, then it works without internet.</div>'; loadBible(); return; }
  const b = C.bible.book, c = C.bible.chapter;
  const OT = PBRef.EN.slice(0, 39), NT = PBRef.EN.slice(39);
  let body = '';
  if (b == null) body = `<div class="lbl">Old Testament</div><div class="grid66">${OT.map((n, i) => `<button data-book="${i}">${esc(n)}<br><small style="color:var(--faint)">${esc(bookKn(i))}</small></button>`).join('')}</div>
     <div class="lbl">New Testament</div><div class="grid66">${NT.map((n, i) => `<button data-book="${i + 39}">${esc(n)}<br><small style="color:var(--faint)">${esc(bookKn(i + 39))}</small></button>`).join('')}</div>`;
  else if (c == null) body = `<div class="row" style="margin:8px 0"><button class="btn sm" id="bkAll">◀ All books</button><b style="font-size:18px">${esc(PBRef.EN[b])} · ${esc(bookKn(b))}</b></div><div class="lbl">Chapter</div><div class="gridN">${C.bible.en.books[b].ch.map((_, i) => `<button data-ch="${i + 1}">${i + 1}</button>`).join('')}</div>`;
  else {
    const d = C.deck && C.deck.key === `bible:${b}:${c}` ? C.deck : null;
    const vs = d ? d.slides : C.bible.en.books[b].ch[c - 1].map((en, i) => ({ v: i + 1, en, kn: verseText(b, c, i + 1).kn }));
    body = `<div class="row" style="margin:8px 0"><button class="btn sm" id="bkAll">◀ Books</button><button class="btn sm" id="bkCh">◀ Chapters</button><b style="font-size:18px">${esc(bookEn(b))} ${c}</b>
      <span style="flex:1"></span><button class="btn sm" id="chPrev" ${c > 1 ? '' : 'disabled'}>◀ ${c - 1 || ''}</button><button class="btn sm" id="chNext" ${c < C.bible.en.books[b].ch.length ? '' : 'disabled'}>${c + 1} ▶</button></div>
      <div class="lbl">Tap a verse to show it · Next and Back move verse by verse</div>
      <div class="verses">${vs.map((s, i) => `<button class="vr" data-deck="bible:${b}:${c}" data-slide="${i}"><b>${s.v2 ? s.v + '-' + s.v2 : s.v}</b><span>${esc(s.en)}<span class="kn">${esc(s.kn)}</span></span></button>`).join('')}</div>`;
  }
  m.innerHTML = `<input class="search" id="refQ" placeholder="Type a verse: john 3 16, ps 23, ಯೋಹಾನ 3 16, यूहन्ना 3 16" autocomplete="off">
    <div class="row" style="margin-top:10px"><span class="note">Show on screen:</span>${[['both', 'English + ಕನ್ನಡ'], ['en', 'English only'], ['kn', 'ಕನ್ನಡ only']].map(([k, n]) => `<button class="pill${C.live.langs === k ? ' on' : ''}" data-langs="${k}">${n}</button>`).join('')}</div>${body}`;
  const q = $('#refQ');
  q.onkeydown = e => { if (e.key === 'Enter') { const r = PBRef.findAll(q.value, maxVerse)[0]; if (r) { showRef(r); q.value = ''; } else toast('Could not find that verse. Try like: john 3 16'); } };
  $$('[data-langs]', m).forEach(x => x.onclick = () => { send({ langs: x.dataset.langs }); if (C.deck && C.deck.kind === 'verse') C.deck.slides.forEach(s => s.langs = x.dataset.langs); viewBible(m); });
  $$('[data-book]', m).forEach(x => x.onclick = () => { C.bible.book = +x.dataset.book; C.bible.chapter = null; if (C.bible.en.books[C.bible.book].ch.length === 1) C.bible.chapter = 1; viewBible(m); });
  $$('[data-ch]', m).forEach(x => x.onclick = () => { C.bible.chapter = +x.dataset.ch; viewBible(m); });
  const ba = $('#bkAll'); if (ba) ba.onclick = () => { C.bible.book = C.bible.chapter = null; viewBible(m); };
  const bc2 = $('#bkCh'); if (bc2) bc2.onclick = () => { C.bible.chapter = null; viewBible(m); };
  const cp = $('#chPrev'); if (cp) cp.onclick = () => { C.bible.chapter--; viewBible(m); };
  const cn = $('#chNext'); if (cn) cn.onclick = () => { C.bible.chapter++; viewBible(m); };
  if (b != null && c != null) bindSlides(m, i => { const v = i + 1; openChapter(b, c, v); });
}

/* prayer points and your own announcement lists: one point per line, each line is a slide */
function viewList(kind, host) {
  const m = host || $('#main');
  const lists = C.lists[kind] || [];
  const id = C['sel_' + kind] || (lists[0] && lists[0].id);
  const L = lists.find(x => x.id === id);
  const title = kind === 'prayer' ? 'Prayer points' : 'Your announcements';
  const deckKey = 'list:' + (L && L.id);
  const slides = L ? L.items.filter(x => x.trim()).map((t, i, a) => ({ kind: 'text', title: L.name, text: t, idx: i, total: a.length })) : [];
  const html = `${host ? '' : `<h2>${title}</h2>`}<div class="row">${lists.map(x => `<button class="pill${x.id === id ? ' on' : ''}" data-list="${x.id}">${esc(x.name)}</button>`).join('')}<button class="btn sm" id="lNew">+ New list</button></div>
    ${L ? `<div class="lbl">Tap a point to show it</div>${slides.length ? `<div class="slides">${slides.map((s, i) => `<button class="sl v" data-deck="${esc(deckKey)}" data-slide="${i}">${esc(s.text)}<i>${i + 1}</i></button>`).join('')}</div>` : '<div class="empty">No points yet. Type them below, one per line.</div>'}
      <div class="lbl">Edit · one point per line</div><input class="tx" id="lName" value="${esc(L.name)}" style="width:100%;margin-bottom:8px">
      <textarea class="ed" id="lItems" placeholder="${kind === 'prayer' ? 'Pray for the sick in our church\nPray for the Sunday School children' : 'Sunday School annual day on 10 January\nWomen\'s meeting this Thursday at 12 noon'}">${esc(L.items.join('\n'))}</textarea>
      <div class="row" style="margin-top:8px"><button class="btn red" id="lSave">Save</button><button class="btn" id="lDel">Delete list</button></div>`
      : `<div class="empty" style="margin-top:10px">${kind === 'prayer' ? 'Make a list for the whole night prayer or any meeting. Each line becomes one slide.' : 'Type announcements that are not on the church calendar. Each line becomes one slide.'}</div>`}`;
  if (host) host.innerHTML = html; else m.innerHTML = html;
  $$('[data-list]', m).forEach(b => b.onclick = () => { C['sel_' + kind] = b.dataset.list; renderMain(); });
  $('#lNew', m).onclick = () => { const n = { id: 'l' + Date.now().toString(36), name: kind === 'prayer' ? 'Prayer points' : 'Announcements', items: [] }; C.lists[kind] = [n, ...lists]; C['sel_' + kind] = n.id; saveLists(); renderMain(); };
  if (L) {
    $('#lSave', m).onclick = () => { L.name = $('#lName', m).value.trim() || L.name; L.items = $('#lItems', m).value.split('\n').map(x => x.trim()).filter(Boolean); saveLists(); toast('Saved.'); if (C.deck && C.deck.key === deckKey) C.deck = null; renderMain(); };
    $('#lDel', m).onclick = () => { if (!confirm('Delete the list "' + L.name + '"?')) return; C.lists[kind] = lists.filter(x => x !== L); C['sel_' + kind] = null; saveLists(); renderMain(); };
    $$('[data-slide]', m).forEach(el => el.onclick = () => { if (!C.deck || C.deck.key !== deckKey) C.deck = { kind: 'text', key: deckKey, title: L.name, slides, idx: -1 }; goSlide(+el.dataset.slide); });
  }
}
function loadLists() { fs.collection('serviceData').doc('lists').get().then(s => { if (s.exists) { C.lists = Object.assign({ prayer: [], announce: [] }, s.data()); store.set('svc_lists', C.lists); if (C.tab === 'prayer' || C.tab === 'announce') renderMain(); } }).catch(() => {}); }
function saveLists() { store.set('svc_lists', C.lists); fs.collection('serviceData').doc('lists').set(C.lists).catch(() => toast('Saved on this device. It will save online when the internet is back.')); }

/* announcements: the church calendar from the homepage, plus your own list */
function loadSite() {
  fetch('https://firestore.googleapis.com/v1/projects/' + FB.projectId + '/databases/(default)/documents/site/main?key=' + FB.apiKey + '&mask.fieldPaths=json')
    .then(r => r.json()).then(j => { const raw = j && j.fields && j.fields.json && j.fields.json.stringValue; if (raw) { C.site = JSON.parse(raw); store.set('svc_site', C.site); if (C.tab === 'announce') renderMain(); } }).catch(() => {});
}
function viewAnnounce(m) {
  const today = istDay(), until = istDay(new Date(Date.now() + 35 * 864e5));
  const pretty = k => new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(k + 'T00:00:00Z'));
  const evs = (C.site.events || []).filter(e => e && e.date && (e.endDate || e.date) >= today && e.date <= until && T(e.title)).sort((a, b) => a.date.localeCompare(b.date));
  const N = C.site.notice || {};
  const slides = [];
  if (N.show && T(N.text) && (!N.until || N.until >= today)) slides.push({ kind: 'text', title: 'Notice', text: [T(N.text), N.text && N.text.kn && N.text.kn !== T(N.text) ? N.text.kn : ''].filter(Boolean).join('\n\n') });
  evs.forEach(e => { const kn = e.title && e.title.kn && e.title.kn !== T(e.title) ? e.title.kn : ''; slides.push({ kind: 'text', title: pretty(e.date) + (T(e.time) ? ' · ' + T(e.time) : ''), text: T(e.title) + (kn ? '\n' + kn : '') + (T(e.venue) ? '\n' + T(e.venue) : '') }); });
  slides.forEach((s, i) => { s.idx = i; s.total = slides.length; });
  m.innerHTML = `<h2>Announcements</h2><div class="lbl">From the church calendar (next 5 weeks)</div>
    ${slides.length ? `<div class="slides">${slides.map((s, i) => `<button class="sl v" data-deck="site" data-slide="${i}"><b style="color:#E3C27A">${esc(s.title)}</b>\n${esc(s.text)}<i>${i + 1}</i></button>`).join('')}</div>` : '<div class="empty">No events on the calendar for the next five weeks. Add them in prarthanabhavan.com/admin.</div>'}
    <div id="ownAnn" style="margin-top:22px"></div>`;
  $$('[data-deck="site"]', m).forEach(el => el.onclick = () => { if (!C.deck || C.deck.key !== 'site') C.deck = { kind: 'text', key: 'site', title: 'Announcements', slides, idx: -1 }; goSlide(+el.dataset.slide); });
  const own = $('#ownAnn'); own.innerHTML = '<div class="lbl">Your own announcements</div><div></div>'; viewList('announce', own.lastChild);
}

/* timer */
function viewTimer(m) {
  const on = C.live.kind === 'timer' && C.live.timerEnd > Date.now();
  m.innerHTML = `<h2>Timer</h2><div class="note">A countdown on the projector, for example before the service starts or for a time of prayer.</div>
    <div class="lbl">Minutes</div><div class="row">${[1, 2, 3, 5, 10, 15, 20, 30].map(n => `<button class="pill${C.timer.mins === n ? ' on' : ''}" data-min="${n}">${n}</button>`).join('')}<input class="tx" id="tMin" type="number" min="1" max="180" style="width:90px" value="${C.timer.mins}"></div>
    <div class="lbl">Words above the clock (optional)</div><input class="tx" id="tLabel" style="width:100%" value="${esc(C.timer.label)}" placeholder="We begin in">
    <div class="row" style="margin-top:6px">${['We begin in', 'Time of prayer', 'Break', ''].map(x => `<button class="pill" data-lab="${esc(x)}">${x || 'No words'}</button>`).join('')}</div>
    <div class="timerbig" id="tclock">${on ? clockText(C.live) : C.timer.mins + ':00'}</div>
    <div class="row"><button class="btn red" id="tGo" style="flex:1;padding:14px">${on ? 'Restart' : 'Start on the screen'}</button>${on ? '<button class="btn" id="tAdd">+1 min</button><button class="btn" id="tStop">Stop</button>' : ''}</div>`;
  $$('[data-min]', m).forEach(b => b.onclick = () => { C.timer.mins = +b.dataset.min; viewTimer(m); });
  $$('[data-lab]', m).forEach(b => b.onclick = () => { C.timer.label = b.dataset.lab; viewTimer(m); });
  $('#tMin').onchange = e => { C.timer.mins = Math.max(1, Math.min(180, +e.target.value || 5)); viewTimer(m); };
  $('#tLabel').oninput = e => { C.timer.label = e.target.value; };
  $('#tGo').onclick = () => { send(Object.assign({ kind: 'timer', textOff: false, timerEnd: Date.now() + C.timer.mins * 60000, timerLabel: C.timer.label }, keep())); viewTimer(m); };
  const ad = $('#tAdd'); if (ad) ad.onclick = () => send({ timerEnd: C.live.timerEnd + 60000 }, { animate: false });
  const sp = $('#tStop'); if (sp) sp.onclick = () => { send(Object.assign({ kind: 'logo' }, keep())); viewTimer(m); };
}

/* song history: what was sung, and what has been sung a lot lately */
function loadHistory() { fs.collection('serviceHistory').orderBy('at', 'desc').limit(400).get().then(s => { C.history = s.docs.map(d => d.data()); if (C.tab === 'history') renderMain(); }).catch(() => {}); }
function viewHistory(m) {
  const days = {}; C.history.forEach(h => { (days[h.day] = days[h.day] || []).push(h); });
  const since = istDay(new Date(Date.now() - 56 * 864e5)), count = {};
  C.history.filter(h => h.day >= since).forEach(h => { count[h.songId] = count[h.songId] || { t: h.title, n: 0 }; count[h.songId].n++; });
  const top = Object.values(count).sort((a, b) => b.n - a.n).slice(0, 12);
  const pretty = k => new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(k + 'T00:00:00Z'));
  m.innerHTML = `<h2>Song history</h2><div class="note">Every song you put on the projector is noted once a day.</div>
    <div class="lbl">Sung most in the last 8 weeks</div>${top.length ? `<div class="top10">${top.map(x => `<span>${esc(x.t)}</span><b>${x.n}×</b>`).join('')}</div>` : '<div class="empty">Nothing yet. It fills up as you use the app.</div>'}
    <div class="lbl">By date</div><div class="hist">${Object.keys(days).sort().reverse().slice(0, 20).map(d => `<div class="day">${pretty(d)}</div><div class="songs">${days[d].slice().reverse().map(h => esc(h.title)).join(' · ')}</div>`).join('') || '<div class="empty">No songs yet.</div>'}</div>`;
}

/* look: themes from the Songbook, moving background, text, livestream strip, keys */
function viewLook(m) {
  const L = C.live, ov = location.origin + '/overlay';
  m.innerHTML = `<h2>Look and settings</h2><div class="lbl">Projector background (the Songbook themes)</div>
    <div class="swatches">${THEMES.map(t => `<button class="sw${L.theme === t.id ? ' on' : ''}" data-theme="${t.id}" style="background:${t.sw}"><em>${t.name}</em></button>`).join('')}</div>
    <div class="row" style="margin-top:12px"><button class="btn${L.still ? '' : ' on'}" id="sMove">Moving background: ${L.still ? 'off' : 'on'}</button><button class="btn${L.info ? ' on' : ''}" id="sInfo">Song name in the corner: ${L.info ? 'on' : 'off'}</button></div>
    <div class="lbl">Text size</div><div class="row"><button class="btn" data-sc="-">A−</button><b style="min-width:60px;text-align:center">${Math.round(L.scale * 100)}%</b><button class="btn" data-sc="+">A+</button><button class="btn sm" data-sc="0">Reset</button></div>
    <div class="lbl">Livestream strip</div><div class="note">For the YouTube live: in OBS (or any streaming app) add a <b>Browser source</b> with this link, size 1920 × 1080. The song line or verse shows as a strip at the bottom of the video, with a see-through background.</div>
    <div class="row" style="margin-top:8px"><input class="tx" value="${ov}" readonly style="flex:1;min-width:220px" id="ovLink"><button class="btn" id="ovCopy">Copy</button><button class="btn${L.strip !== false ? ' on' : ''}" id="ovOn">Strip: ${L.strip !== false ? 'on' : 'off'}</button></div>
    <div class="note" style="margin-top:6px">Add <b>?lang=en</b> or <b>?lang=kn</b> to the link to show verses in one language only on the stream.</div>
    <div class="lbl">Keyboard and clicker</div><div class="kbd"><kbd>Space</kbd><span>Next slide (→ and Page Down too, so a presentation clicker works)</span><kbd>←</kbd><span>Back</span><kbd>B</kbd><span>Blank screen</span><kbd>L</kbd><span>Church logo</span><kbd>T</kbd><span>Text off (keeps the background)</span><kbd>F</kbd><span>Open the projector screen</span><kbd>/</kbd><span>Search songs or type a verse</span><kbd>1-9</kbd><span>Go to slide 1 to 9</span><kbd>+ −</kbd><span>Bigger or smaller text</span></div>
    <div class="lbl">Bible versions</div><div class="note">English: King James Version (public domain).<br>Kannada: Indian Revised Version (IRV) Kannada, 2019, by Bridge Connectivity Solutions Pvt. Ltd., licensed CC BY-SA 4.0.</div>`;
  $$('[data-theme]', m).forEach(b => b.onclick = () => { send({ theme: b.dataset.theme }); viewLook(m); });
  $('#sMove').onclick = () => { send({ still: !L.still }, { animate: false }); viewLook(m); };
  $('#sInfo').onclick = () => { send({ info: !L.info }, { animate: false }); viewLook(m); };
  $$('[data-sc]', m).forEach(b => b.onclick = () => { const v = b.dataset.sc; send({ scale: v === '0' ? 1 : Math.max(.5, Math.min(1.6, +(C.live.scale + (v === '+' ? .1 : -.1)).toFixed(2))) }, { animate: false }); viewLook(m); });
  $('#ovCopy').onclick = () => { navigator.clipboard.writeText(ov).then(() => toast('Link copied.')); };
  $('#ovOn').onclick = () => { send({ strip: L.strip === false }, { animate: false }); viewLook(m); };
}

/* ---------- keyboard and clicker ---------- */
function setupKeys() {
  addEventListener('keydown', e => {
    const typing = /INPUT|TEXTAREA|SELECT/.test(e.target.tagName);
    if (typing) { if (e.key === 'Escape') e.target.blur(); return; }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key;
    if (k === ' ' || k === 'ArrowRight' || k === 'ArrowDown' || k === 'PageDown') { e.preventDefault(); next(); }
    else if (k === 'ArrowLeft' || k === 'ArrowUp' || k === 'PageUp') { e.preventDefault(); back(); }
    else if (k === 'b' || k === 'B' || k === '.') $('#bBlank').click();
    else if (k === 'l' || k === 'L') $('#bLogo').click();
    else if (k === 't' || k === 'T') $('#bOff').click();
    else if (k === 'f' || k === 'F') openScreen();
    else if (k === '+' || k === '=') $('#bPlus').click();
    else if (k === '-') $('#bMinus').click();
    else if (k === '/') { e.preventDefault(); if (C.tab !== 'songs' && C.tab !== 'bible') { C.tab = 'songs'; renderMain(); } const s = $('#songQ') || $('#refQ'); s && s.focus(); }
    else if (/^[1-9]$/.test(k) && C.deck) goSlide(+k - 1);
  });
}

/* ---------- listening for Bible references while the preacher speaks (Chrome) ---------- */
function setupListen() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const box = $('#listen'), btn = $('#lsBtn'), sel = $('#lsLang');
  sel.value = store.get('svc_lslang', 'en-IN'); sel.onchange = () => { store.set('svc_lslang', sel.value); if (rec) { stop(); start(); } };
  if (!SR) { btn.onclick = () => toast('Listening works in Google Chrome on the laptop or an Android phone.'); return; }
  let rec = null, want = false, lastHeard = '';
  const start = () => {
    if (!C.bible.en) loadBible();
    rec = new SR(); rec.lang = sel.value; rec.continuous = true; rec.interimResults = true; rec.maxAlternatives = 1;
    rec.onresult = e => {
      let fin = '', interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) (e.results[i].isFinal ? (fin += e.results[i][0].transcript + ' ') : (interim += e.results[i][0].transcript));
      $('#heard').textContent = (fin || interim).trim().slice(-120);
      const text = (lastHeard + ' ' + fin).trim();
      if (fin && C.bible.en) {
        PBRef.findAll(text, maxVerse).forEach(r => {
          const lab = PBRef.label(r);
          if (C.heard[0] && C.heard[0].lab === lab) return;
          C.heard = [{ r, lab }, ...C.heard.filter(x => x.lab !== lab)].slice(0, 5); drawChips();
        });
        lastHeard = fin.split(' ').slice(-6).join(' ');   // a reference split between two pieces of speech is still found
      }
    };
    rec.onerror = e => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { want = false; toast('Allow the microphone for this site to use listening.'); set(false); } };
    rec.onend = () => { if (want) setTimeout(() => { try { rec.start(); } catch (x) {} }, 250); else set(false); };
    try { rec.start(); want = true; set(true); } catch (x) {}
  };
  const stop = () => { want = false; try { rec && rec.stop(); } catch (x) {} set(false); };
  const set = on => { box.classList.toggle('on', on); box.classList.toggle('mini', !on); btn.textContent = on ? 'Stop' : 'Start'; $('#lsT').textContent = on ? 'Listening' : 'Listen for verses'; };
  btn.onclick = () => want ? stop() : start();
}
function drawChips() {
  $('#chips').innerHTML = C.heard.map((h, i) => `<button class="chip" data-h="${i}">${esc(h.lab)}<span>Show ▶</span></button>`).join('');
  $$('#chips [data-h]').forEach(b => b.onclick = () => { const h = C.heard[+b.dataset.h]; showRef(h.r); if (C.tab !== 'bible') { C.tab = 'bible'; renderMain(); } });
}

/* =================================== start =================================== */
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
if (MODE === 'screen') runScreen(); else if (MODE === 'overlay') runOverlay(); else runControl();
