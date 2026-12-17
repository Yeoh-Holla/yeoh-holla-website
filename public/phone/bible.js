'use strict';
/* Yeoh Holla AI - PHONE: the Bible (English and Chichewa). After the text is on the phone it works with no internet.
   English (King James): loaded from bible/english.json if that file is in the website folder, otherwise downloaded once.
   Chichewa: loaded from bible/chichewa.json if it is in the website folder, otherwise the person imports their own file (JSON or one-verse-per-line text). */
(function () {
  const KJV_URL = 'https://raw.githubusercontent.com/thiagobodruk/bible/master/json/en_kjv.json';
  const EN = ['Genesis', 'Exodus', 'Leviticus', 'Numbers', 'Deuteronomy', 'Joshua', 'Judges', 'Ruth', '1 Samuel', '2 Samuel', '1 Kings', '2 Kings', '1 Chronicles', '2 Chronicles', 'Ezra', 'Nehemiah', 'Esther', 'Job', 'Psalms', 'Proverbs', 'Ecclesiastes', 'Song of Solomon', 'Isaiah', 'Jeremiah', 'Lamentations', 'Ezekiel', 'Daniel', 'Hosea', 'Joel', 'Amos', 'Obadiah', 'Jonah', 'Micah', 'Nahum', 'Habakkuk', 'Zephaniah', 'Haggai', 'Zechariah', 'Malachi', 'Matthew', 'Mark', 'Luke', 'John', 'Acts', 'Romans', '1 Corinthians', '2 Corinthians', 'Galatians', 'Ephesians', 'Philippians', 'Colossians', '1 Thessalonians', '2 Thessalonians', '1 Timothy', '2 Timothy', 'Titus', 'Philemon', 'Hebrews', 'James', '1 Peter', '2 Peter', '1 John', '2 John', '3 John', 'Jude', 'Revelation'];
  const NY = ['Genesis', 'Eksodo', 'Levitiko', 'Numeri', 'Deuteronomo', 'Yoswa', 'Oweruza', 'Rute', '1 Samueli', '2 Samueli', '1 Mafumu', '2 Mafumu', '1 Mbiri', '2 Mbiri', 'Ezara', 'Nehemiya', 'Estere', 'Yobu', 'Masalmo', 'Miyambi', 'Mlaliki', 'Nyimbo', 'Yesaya', 'Yeremiya', 'Maliro', 'Ezekieli', 'Danieli', 'Hoseya', 'Yoweli', 'Amosi', 'Obadiya', 'Yona', 'Mika', 'Nahumu', 'Habakuku', 'Zefaniya', 'Hagai', 'Zekariya', 'Malaki', 'Mateyu', 'Marko', 'Luka', 'Yohane', 'Macitidwe', 'Aroma', '1 Akorinto', '2 Akorinto', 'Agalatiya', 'Aefeso', 'Afilipi', 'Akolose', '1 Atesalonika', '2 Atesalonika', '1 Timoteo', '2 Timoteo', 'Tito', 'Filemoni', 'Ahebri', 'Yakobo', '1 Petro', '2 Petro', '1 Yohane', '2 Yohane', '3 Yohane', 'Yuda', 'Cibvumbulutso'];
  const NY_EXTRA = {masalimo: 18, miyambo: 19, 'nyimbo ya solomo': 21, machitidwe: 43, filimoni: 56, chivumbulutso: 65, chibvumbulutso: 65, ezekiele: 25, mateo: 39};
  const ALIASES = {psalm: 18, 'song of songs': 21, songs: 21, revelations: 65, rev: 65, gen: 0, exo: 1, deut: 4, matt: 39, rom: 44, heb: 57, jas: 58, phil: 49, psa: 18, prov: 19, isa: 22, jer: 23};
  const norm = n => String(n).toLowerCase().replace(/[^a-z0-9 ]/g, '').trim();
  const NAMES = {};
  for (let i = 0; i < 66; i++) { NAMES[norm(EN[i])] = i; NAMES[norm(NY[i])] = i; }
  Object.entries(NY_EXTRA).forEach(([k, v]) => { NAMES[norm(k)] = v; }); Object.entries(ALIASES).forEach(([k, v]) => { NAMES[norm(k)] = v; });
  for (const num of ['1', '2', '3']) for (let i = 0; i < 66; i++) for (const list of [EN, NY]) { if (list[i].startsWith(num + ' ')) NAMES[norm(num + ' ' + list[i].split(' ').slice(1).join(' ').slice(0, 3))] = i; }
  const NAMEKEYS = Object.keys(NAMES);
  const BIBLE = {en: null, ny: null};
  function lev(a, b) { const m = a.length, n = b.length, d = Array.from({length: m + 1}, (_, i) => [i]); for (let j = 1; j <= n; j++) d[0][j] = j; for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[m][n]; }
  function bookIndex(name) { const k = norm(name); if (k in NAMES) return NAMES[k]; let best = null, score = 0; for (const c of NAMEKEYS) { const s = 1 - lev(k, c) / Math.max(k.length, c.length); if (s > score) { score = s; best = c; } } return score >= 0.8 ? NAMES[best] : null; }
  function cleanRef(ref) {
    ref = ref.toLowerCase().replace(/chapter/g, ' ').replace(/verses/g, ' ').replace(/verse/g, ' ');
    ref = ref.replace(/(\d+)\s*(?:vs|v|to|:|\.)\s*(\d+)/g, '$1:$2').replace(/(\d+)\s+(\d+)(?!:)/g, '$1:$2').replace(/(\d+:\d+)\s*(?:-|to|through)\s*(\d+)/g, '$1-$2');
    return ref.replace(/\s+/g, ' ').trim();
  }
  function parse(ref) {
    const m = cleanRef(ref).match(/^\s*((?:[123]\s*)?[A-Za-z' ]+?)\s*(\d+)?(?:\s*[:.]\s*(\d+)(?:\s*-\s*(\d+))?)?\s*$/);
    if (!m) return null; const b = bookIndex(m[1]); if (b === null) return null;
    return {b, c: +(m[2] || 1), v1: m[3] ? +m[3] : null, v2: m[4] ? +m[4] : null};
  }
  function fromText(raw) {
    const book = Array.from({length: 66}, () => []);
    for (const line of raw.split(/\r?\n/)) {
      const m = line.match(/^\s*((?:[123]\s*)?[A-Za-z' ]+?)\s+(\d+):(\d+)\s+(.*)$/); if (!m || !(norm(m[1]) in NAMES)) continue;
      const b = NAMES[norm(m[1])], c = +m[2], v = +m[3]; while (book[b].length < c) book[b].push([]); while (book[b][c - 1].length < v) book[b][c - 1].push(''); book[b][c - 1][v - 1] = m[4].trim();
    }
    return book;
  }
  function fromJson(raw) { const data = JSON.parse(raw.replace(/^\uFEFF/, '')); if (!Array.isArray(data) || data.length !== 66) throw new Error('That file is not a full Bible (66 books).'); return data.map(b => Array.isArray(b) ? b : b.chapters); }
  async function load(lang) {
    if (BIBLE[lang]) return BIBLE[lang];
    try { const rec = await YH.db.get('bible', lang); if (rec && rec.book) { BIBLE[lang] = rec.book; return rec.book; } } catch (e) { /* no cache yet */ }
    try {                                                                                   // a file placed in the website folder
      const res = await fetch('bible/' + (lang === 'en' ? 'english' : 'chichewa') + '.json', {cache: 'no-cache'});
      if (res.ok) { const book = fromJson(await res.text()); BIBLE[lang] = book; YH.db.put('bible', {id: lang, book}); return book; }
    } catch (e) { /* not there */ }
    if (lang === 'en' && navigator.onLine) {
      try { const res = await fetch(KJV_URL); if (res.ok) { const book = fromJson(await res.text()); BIBLE[lang] = book; YH.db.put('bible', {id: lang, book}); return book; } } catch (e) { /* offline */ }
    }
    return null;
  }
  async function importFile(lang, file) { const raw = await file.text(); const book = /\.txt$/i.test(file.name) ? fromText(raw) : fromJson(raw); BIBLE[lang] = book; await YH.db.put('bible', {id: lang, book}); return book; }
  async function read(ref, lang) {
    const p = parse(ref); if (!p) return {error: 'I could not understand that verse. Try: John 3:16, Psalm 23, Yohane 3:16 or 1 Cor 13:4-7.'};
    const book = await load(lang);
    if (!book) return {error: lang === 'ny' ? 'The Chichewa Bible is not on this phone yet. Open More > Bible and press IMPORT CHICHEWA BIBLE.' : 'The English Bible is not on this phone yet. Connect to the internet once and open it again.'};
    const verses = (book[p.b] || [])[p.c - 1]; if (!verses) return {error: 'That chapter does not exist.'};
    const names = lang === 'ny' ? NY : EN;
    if (!verses.some(v => String(v).trim())) return {error: 'This chapter has no text in this Bible file.'};
    let chosen, title;
    if (p.v1) { const v2 = p.v2 || p.v1; chosen = []; for (let n = p.v1; n <= Math.min(v2, verses.length); n++) if (String(verses[n - 1]).trim()) chosen.push([n, verses[n - 1]]); title = names[p.b] + ' ' + p.c + ':' + p.v1 + (v2 !== p.v1 ? '-' + v2 : ''); }
    else { chosen = verses.map((v, i) => [i + 1, v]).filter(x => String(x[1]).trim()); title = names[p.b] + ' ' + p.c; }
    if (!chosen.length) return {error: 'That verse does not exist.'};
    return {text: title + '\n' + chosen.map(([n, t]) => n + '  ' + t).join('\n')};
  }
  async function search(word, lang, limit = 25) {
    const book = await load(lang); if (!book) return {error: 'That Bible is not on this phone yet.'};
    const names = lang === 'ny' ? NY : EN, w = word.toLowerCase().trim(), found = [];
    outer: for (let b = 0; b < book.length; b++) for (let c = 0; c < book[b].length; c++) for (let v = 0; v < book[b][c].length; v++) if (String(book[b][c][v]).toLowerCase().includes(w)) { found.push(names[b] + ' ' + (c + 1) + ':' + (v + 1) + '  ' + book[b][c][v]); if (found.length >= limit) break outer; }
    return {text: found.length ? `Search '${word}' (${found.length >= limit ? 'first ' + limit : found.length + ' found'}):\n` + found.join('\n') : `No verse has '${word}'.`};
  }
  const VERSES = ['John 3:16', 'Psalms 23:1-3', 'Philippians 4:13', 'Proverbs 3:5-6', 'Jeremiah 29:11', 'Romans 8:28', 'Isaiah 41:10', 'Joshua 1:9', 'Psalms 46:1', 'Matthew 6:33', 'Romans 12:2', '1 Corinthians 13:4-7', 'Psalms 121:1-2', 'Isaiah 40:31', 'Matthew 11:28', 'Psalms 27:1', 'Proverbs 16:3', 'Galatians 5:22-23', 'Ephesians 2:8-9', 'Hebrews 11:1', 'James 1:5', '1 John 4:19', 'Psalms 34:8', 'Proverbs 22:6', 'Matthew 5:16', 'Romans 5:8', '2 Timothy 1:7', 'Psalms 37:4', 'Colossians 3:23', '1 Peter 5:7', 'Psalms 91:1-2', 'Proverbs 18:10', 'Micah 6:8', 'Lamentations 3:22-23', 'Psalms 119:105', 'Matthew 7:7', 'John 14:6', 'John 14:27', 'Romans 15:13', '2 Corinthians 5:7', 'Psalms 139:14', 'Ecclesiastes 3:1', 'Proverbs 27:17', 'Isaiah 26:3', 'Psalms 118:24', 'Matthew 28:20', 'Psalms 16:11', '1 Corinthians 16:14', 'Deuteronomy 31:6', 'Psalms 55:22', 'Nahum 1:7', 'Psalms 62:1', 'Proverbs 15:1', 'Philippians 4:6-7', 'Psalms 28:7', 'John 8:12', 'Romans 8:38-39', 'Psalms 100:4-5', 'Proverbs 4:23', 'James 4:8', 'Zephaniah 3:17'];
  async function votd(lang = 'both') {
    const ref = VERSES[Math.floor(Date.now() / 86400000) % VERSES.length], want = lang === 'both' ? ['en', 'ny'] : [lang], parts = [], missing = [];
    for (const l of want) { const r = await read(ref, l); if (r.text) parts.push((l === 'en' ? 'English' : 'Chichewa') + ' - ' + r.text); else missing.push(l === 'en' ? 'English' : 'Chichewa'); }
    if (!parts.length) return {error: 'The ' + missing.join(' and ') + ' Bible is not on this phone yet, so I cannot show the verse of the day. Open More > Bible.'};
    return {text: 'VERSE OF THE DAY\n\n' + parts.join('\n\n') + (missing.length ? '\n\n(The ' + missing.join(' and ') + ' Bible is not installed yet.)' : '')};
  }
  function guessLang(ref) {
    const p = parse(ref); const nyOnly = new Set(NY.map(norm).filter(x => !EN.map(norm).includes(x))); const m = cleanRef(ref).match(/^\s*((?:[123]\s*)?[A-Za-z' ]+?)\s*\d/); const name = norm(m ? m[1] : ref.split(' ')[0] || '');
    return (nyOnly.has(name) || (p && norm(NY[p.b]).slice(0, 5) === name.slice(0, 5) && norm(NY[p.b]) !== norm(EN[p.b]))) ? 'ny' : 'en';
  }
  window.YH_BIBLE = {read, search, votd, load, importFile, parse, guessLang};

  /* ---------- the Bible page ---------- */
  let lang = 'en';
  function build() {
    YH.makePage('bible', `<div class="h3">Bible</div>
    <div class="card"><div class="row"><button class="chip on" id="bEn">ENGLISH</button><button class="chip" id="bNy">CHICHEWA</button></div>
      <input type="text" id="bRef" placeholder="John 3:16 or Psalm 23, or a word to search (faith)" autocomplete="off" style="margin-top:10px">
      <div class="row" style="margin-top:10px"><button class="btn p" id="bGo">OPEN</button><button class="btn" id="bVotd">VERSE OF THE DAY</button><button class="btn" id="bCopy">COPY</button><button class="btn" id="bSpeak">READ ALOUD</button></div></div>
    <div class="card"><div class="out" id="bOut">Type a verse or a word and press OPEN.</div></div>
    <div class="card"><h3>Bible files</h3><div class="out small" id="bStatus"></div><div class="row" style="margin-top:8px"><button class="btn" id="bImport">IMPORT CHICHEWA BIBLE</button><input type="file" id="bFile" accept=".json,.txt" style="display:none"></div>
      <div class="small muted" style="margin-top:8px">The English Bible (King James) downloads once and then works offline. For Chichewa, import your own file (JSON list of books, or a text file with one verse per line like "Yohane 3:16 Pakuti Mulungu...").</div></div>`);
    const setLang = l => { lang = l; $('bEn').classList.toggle('on', l === 'en'); $('bNy').classList.toggle('on', l === 'ny'); };
    $('bEn').onclick = () => setLang('en'); $('bNy').onclick = () => setLang('ny');
    $('bGo').onclick = async () => { const q = $('bRef').value.trim(); if (!q) return; const l = parse(q) ? (guessLang(q) !== lang && /[a-z]/i.test(q) && guessLang(q) === 'ny' ? 'ny' : lang) : lang; const r = parse(q) ? await read(q, l) : await search(q, lang); $('bOut').textContent = r.text || r.error; };
    $('bVotd').onclick = async () => { const r = await votd('both'); $('bOut').textContent = r.text || r.error; };
    $('bCopy').onclick = () => copyText($('bOut').textContent); $('bSpeak').onclick = () => { try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance($('bOut').textContent.slice(0, 1500)); u.lang = lang === 'ny' ? 'en-US' : LS.get('lang', 'en-US'); speechSynthesis.speak(u); } catch (e) { /* ignore */ } };
    $('bRef').addEventListener('keydown', e => { if (e.key === 'Enter') $('bGo').click(); });
    $('bImport').onclick = () => $('bFile').click();
    $('bFile').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { await importFile('ny', f); toast('Chichewa Bible saved on this phone.'); setLang('ny'); } catch (err) { toast('That file did not work: ' + err.message); } status2(); };
    SHOW.bible = () => { status2(); };
  }
  async function status2() { const en = await load('en'), ny = await load('ny'); $('bStatus').textContent = 'English: ' + (en ? 'on this phone ✅' : 'not yet (needs internet once)') + '\nChichewa: ' + (ny ? 'on this phone ✅' : 'not yet (press IMPORT)'); }
  /* ---------- chat commands ---------- */
  YH.commands.push(async (raw, t) => {
    let m;
    if ((m = t.match(/^(?:(?:give|show|tell|read) me |what is |what's )?(?:the |today's |todays )?(?:bible )?verse of the day(?: in (chichewa|english|both))?(?: please)?$/))) { const r = await votd(m[1] === 'chichewa' ? 'ny' : m[1] === 'english' ? 'en' : 'both'); YH.say(r.text || r.error); return true; }
    if (/^(open|show|go to)( the| my)? bible( page)?$/.test(t)) return false;                                     // handled by the page opener
    if ((m = t.match(/^bible search (.+)$/))) { const r = await search(m[1], /chichewa|ny\b/.test(t) ? 'ny' : 'en'); YH.say(r.text || r.error); return true; }
    if ((m = t.match(/^(?:(?:open|read|show|go to|bible)\s+)+(.+?)(?: in (chichewa|english))?$/)) && parse(m[1]) && /\d/.test(m[1])) {
      const l = m[2] === 'chichewa' ? 'ny' : m[2] === 'english' ? 'en' : guessLang(m[1]); const r = await read(m[1], l); YH.say(r.text || r.error); return true;
    }
    return false;
  });
  const init = () => build();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
