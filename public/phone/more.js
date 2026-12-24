'use strict';
/* Yeoh Holla AI - PHONE EDITION, part 2: the pages that make the phone match the laptop.
   Framework + commands + guide + chat tools + hands-free + song finder + brain (online / offline) + cleaner.
   Other files add: alarms.js (alarms, timers, events), bible.js, class.js, files.js, debate.js. */
const YH = window.YH = {commands: [], show: {}, say: null};
const SHOW = YH.show;
window.YH_SHOW = name => { if (SHOW[name]) SHOW[name](); };
YH.say = (text, who) => addMsg(text, who || 'a');
YH.norm = t => String(t || '').toLowerCase().replace(/[^a-z0-9' :.+-]+/g, ' ').replace(/\s+/g, ' ').trim();
YH.fmtT = s => { s = Math.floor(s); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ':' : '') + String(m).padStart(2, '0') + ':' + String(x).padStart(2, '0'); };
YH.mb = b => (b / 1048576).toFixed(b > 1073741824 ? 1 : 1) + ' MB';
YH.html = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
YH.makePage = (id, html) => { const s = document.createElement('section'); s.className = 'page'; s.id = 'p-' + id; s.innerHTML = html; document.querySelector('main').appendChild(s); return s; };

/* ---------------------------------------------------------------- IndexedDB (lessons, files and Bible text are too big for localStorage) */
YH.db = (() => {
  let opened;
  const open = () => opened || (opened = new Promise((res, rej) => {
    const r = indexedDB.open('yh_phone', 1);
    r.onupgradeneeded = () => { const d = r.result; ['files', 'lessons', 'bible'].forEach(n => { if (!d.objectStoreNames.contains(n)) d.createObjectStore(n, {keyPath: 'id'}); }); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  }));
  const run = async (store, mode, fn) => {
    const d = await open();
    return new Promise((res, rej) => { const t = d.transaction(store, mode), req = fn(t.objectStore(store)); t.oncomplete = () => res(req ? req.result : undefined); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); });
  };
  return {put: (s, v) => run(s, 'readwrite', st => st.put(v)), get: (s, id) => run(s, 'readonly', st => st.get(id)), all: s => run(s, 'readonly', st => st.getAll()), del: (s, id) => run(s, 'readwrite', st => st.delete(id)), clear: s => run(s, 'readwrite', st => st.clear())};
})();

/* ---------------------------------------------------------------- the MORE list: every page of the laptop app */
const MORE_ITEMS = [
  ['debate', '⚔️', 'Debate', 'I take a side, you take the other, then we reach a conclusion'], ['files', '📁', 'Files', 'Your files on this phone: find, open, read aloud'],
  ['class', '🎓', 'Class', 'Record a lesson, make short or whole notes'], ['cleaner', '🧹', 'Cleaner', 'Free space used by this app, find duplicates'],
  ['alarms', '⏰', 'Alarms', 'Alarms and timers'], ['events', '🎁', 'Events', 'Birthdays, weddings and countdowns'],
  ['brain', '🧠', 'Brain', 'Online or offline brain, notes, status'], ['guide', '📖', 'Guide', 'Every command in one box'], ['bible', '✝️', 'Bible', 'English and Chichewa, verse of the day']];
function buildMore() {
  const list = document.querySelector('#p-more .list'); if (!list || list.dataset.done) return; list.dataset.done = '1';
  const anchor = list.querySelector('[data-go="studio"]');
  const html = MORE_ITEMS.map(([k, e, n, d]) => `<button class="li" data-go="${k}"><span class="e">${e}</span><span>${n}<small>${d}</small></span></button>`).join('');
  anchor.insertAdjacentHTML('beforebegin', html);
}

/* ---------------------------------------------------------------- page words for "open brain", "go to class" ... */
const PAGE_WORDS = {
  home: ['home', 'dashboard', 'main page', 'home page', 'command centre', 'command center'], chat: ['chat', 'conversation'], quiz: ['quiz', 'quizzes', 'test'],
  debate: ['debate', 'debates', 'debate page', 'debate mode'], notes: ['notes', 'my notes'], files: ['files', 'file finder', 'my files', 'find files'],
  class: ['class', 'classroom', 'class recorder', 'class recording', 'class recordings', 'lessons', 'my lessons', 'recorder'], cleaner: ['cleaner', 'clean up', 'cleanup', 'junk cleaner'],
  studio: ['studio', 'music studio'], games: ['games', 'game page', 'arcade'], alarms: ['alarms', 'alarm', 'timers', 'alarm page', 'reminders'], events: ['events', 'event', 'birthdays', 'calendar'],
  brain: ['brain', 'brain page', 'ai brain'], guide: ['guide', 'help page', 'commands', 'all commands', 'command list', 'tour'], bible: ['bible', 'the bible', 'bible page', 'scripture'], settings: ['settings', 'setting', 'options', 'preferences']};
YH.openPage = t => {
  const m = t.match(/^(?:please )?(?:can you |could you )?(?:show me|take me to|open|go to|goto|show|switch to|launch|bring up|start|visit|display)(?: up)?(?: the| my)? ([a-z ]+?)(?: page| section| tab| screen)?(?: please)?$/);
  if (!m) return null; const w = m[1].trim(); if (/^(a )?recording/.test(w)) return null;
  for (const [page, names] of Object.entries(PAGE_WORDS)) if (names.includes(w)) return page;
  return null;
};
YH.commands.push(async (raw, t) => {
  const page = YH.openPage(t); if (!page) return false;
  YH.say('Opening ' + (page === 'class' ? 'the Class recorder' : page) + ', ' + addressWord() + '.'); setTimeout(() => go(page), 350); return true;
});

/* ---------------------------------------------------------------- one router for every typed or spoken command */
YH.route = async raw => {
  const t = YH.norm(raw);
  for (const fn of YH.commands) { try { if (await fn(raw, t)) return true; } catch (e) { console.error(e); YH.say('That command had a problem (' + (e.message || e) + ').'); return true; } }
  return false;
};
window.YH_COMMAND = raw => YH.route(raw);

/* ---------------------------------------------------------------- the GUIDE: every command in one box */
const CMDS = [
  ['Open a page', ['open home', 'open chat', 'open quiz', 'open debate', 'open notes', 'open files', 'open class', 'open class recording', 'open cleaner', 'open studio', 'open games', 'open alarms', 'open events', 'open brain', 'open guide', 'open bible', 'open settings']],
  ['Class recording', ['start recording', 'start class recording', 'record this lesson', 'stop recording', 'delete all lessons', 'delete the last lesson', 'delete the audio of the last lesson', 'delete short notes of the last lesson', 'delete whole notes of the last lesson']],
  ['Debate', ['start a debate about school uniforms', 'open debate', 'conclude the debate']],
  ['Alarms and timers', ['set an alarm in 2 minutes', 'set an alarm for 6:30 am', 'set a timer for 10 minutes', 'show my alarms', 'cancel all alarms', 'remind me in 20 minutes to call mom', 'uike alarm mu mphindi zisanu']],
  ['Brain', ['use the online brain', 'use the offline brain', 'use auto brain', 'notes on', 'notes off']],
  ['Bible', ['open bible', 'open matthew 1:2', 'bible John 3:16', 'bible Yohane 3:16', 'bible psalm 23 in chichewa', 'bible search faith', 'verse of the day']],
  ['Games', ['play snake', 'play space soldiers', 'play street racer', 'play football', 'play blocks', 'play memory match', 'play beat tap']],
  ['Files', ['find my cv', 'open file <name>', 'show my files']],
  ['Chat tools', ['clear the chat', 'save chat as pdf', 'save chat as word', 'what song is this', 'turn on hands-free', 'turn off hands-free', 'draw a picture of a lion', 'describe the photo']],
  ['Time and help', ['what time is it', 'what is the date', 'help', 'take the quiz']]];
YH.cmds = CMDS;
function buildGuide() {
  const page = YH.makePage('guide', `<div class="h3">Guide - what I can do</div>
  <div class="card"><h3>All commands (tap one to put it in the chat)</h3><input type="text" id="cmdFilter" placeholder="Search a command, e.g. brain, class, alarm..." autocomplete="off"><div id="allCmds" style="margin-top:10px"></div></div>
  <div class="card"><h3>Tips</h3><div class="out small">Say thanks or goodbye and I answer in one warm line. Send a photo, then ask "describe the photo". Press the microphone to speak to me. On the laptop version the same commands work too.</div></div>`);
  const draw = () => {
    const q = ($('cmdFilter').value || '').toLowerCase();
    $('allCmds').innerHTML = CMDS.map(([g, l]) => { const f = l.filter(c => !q || c.toLowerCase().includes(q) || g.toLowerCase().includes(q)); return f.length ? `<div class="cmdgrp"><b>${g}</b>${f.map(c => `<a href="#" data-c="${YH.html(c)}">${YH.html(c)}</a>`).join('')}</div>` : ''; }).join('') || '<span class="muted">No command matches.</span>';
    $('allCmds').querySelectorAll('[data-c]').forEach(a => a.onclick = e => { e.preventDefault(); go('chat'); $('ci').value = a.dataset.c; $('ci').focus(); });
  };
  $('cmdFilter').oninput = draw; SHOW.guide = draw; draw();
}

/* ---------------------------------------------------------------- chat tools: copy, Word, PDF, stop typing */
function chatText() { return [...document.querySelectorAll('#msgs .m')].map(m => (m.classList.contains('u') ? 'You: ' : 'Yeoh Holla AI: ') + m.textContent.replace(/\s+/g, ' ').trim()).join('\n\n'); }
function saveBlob(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); }
YH.saveWord = (title, body) => saveBlob(new Blob(['<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>' + YH.html(title) + '</title></head><body><h1 style="color:#0B5FA5">' + YH.html(title) + '</h1>' + body.split('\n').map(l => '<p>' + YH.html(l) + '</p>').join('') + '</body></html>'], {type: 'application/msword'}), title.replace(/[^A-Za-z0-9 _-]+/g, '').trim().replace(/ /g, '_') + '.doc');
YH.savePdf = (title, body) => {
  const w = window.open('', '_blank'); if (!w) { toast('Allow pop-ups to save a PDF.'); return; }
  w.document.write('<html><head><meta charset="utf-8"><title>' + YH.html(title) + '</title><style>body{font:14px Arial;margin:28px;line-height:1.5}h1{color:#0B5FA5;font-size:20px}p{margin:0 0 8px;white-space:pre-wrap}</style></head><body><h1>' + YH.html(title) + '</h1>' + body.split('\n').map(l => '<p>' + YH.html(l) + '</p>').join('') + '<p style="color:#888">Choose "Save as PDF" in the print window.</p></body></html>');
  w.document.close(); setTimeout(() => { try { w.focus(); w.print(); } catch (e) { /* ignore */ } }, 500);
};
function buildChatTools() {
  const bar = document.querySelector('.chattools'); if (!bar || bar.dataset.done) return; bar.dataset.done = '1';
  const mk = (id, text, fn) => { const b = document.createElement('button'); b.className = 'btn mini'; b.id = id; b.textContent = text; b.onclick = fn; bar.insertBefore(b, $('clearChat')); };
  mk('copyChat', 'COPY', async () => { const t = chatText(); if (!t) { toast('Nothing to copy yet.'); return; } copyText(t); });
  mk('wordChat', 'WORD', () => { const t = chatText(); if (!t) { toast('Nothing to save yet.'); return; } YH.saveWord('Yeoh Holla AI chat', t); });
  mk('pdfChat', 'PDF', () => { const t = chatText(); if (!t) { toast('Nothing to save yet.'); return; } YH.savePdf('Yeoh Holla AI chat', t); });
  const h = document.createElement('button'); h.className = 'btn mini'; h.id = 'handsBtn'; h.textContent = 'HANDS-FREE: OFF'; h.onclick = () => YH.hands.toggle(); bar.insertBefore(h, $('copyChat'));
}
YH.commands.push(async (raw, t) => {
  if (/^(save|export|make|create|download)( the| my)? (chat|conversation)( as| to| in| into)? (a )?(pdf|word|docx|doc)( file)?$/.test(t)) { const w = /pdf/.test(t) ? 'pdf' : 'word'; YH.say('Making your ' + (w === 'pdf' ? 'PDF' : 'Word') + ' file, ' + addressWord() + '.'); const x = chatText(); (w === 'pdf' ? YH.savePdf : YH.saveWord)('Yeoh Holla AI chat', x); return true; }
  if (/^(stop typing|stop talking|be quiet|shut up|stop)$/.test(t)) { if (busy && abort) abort.abort(); try { speechSynthesis.cancel(); } catch (e) { /* ignore */ } YH.say('Stopped, ' + addressWord() + '.'); return true; }
  return false;
});

/* ---------------------------------------------------------------- hands-free: say "Yeoh Holla ..." (works while this screen is open) */
YH.hands = (() => {
  let on = false, r = null, awaiting = 0;
  const WAKE = /\b(yeoh holla|yeo holla|yo holla|yo hola|yeah hola|yewo hola|yeoh hola|yewo holla|hey yeoh|ok yeoh|yeoh|yewo)\b/;
  function ui() { const b = $('handsBtn'); if (b) { b.textContent = 'HANDS-FREE: ' + (on ? 'ON' : 'OFF'); b.classList.toggle('go', on); } }
  function start() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { toast('Hands-free needs Chrome on Android (voice typing).'); return false; }
    on = true; ui(); LS.set('hands', true);
    const begin = () => {
      if (!on) return; r = new SR(); r.lang = LS.get('lang', 'en-US'); r.continuous = true; r.interimResults = false;
      r.onresult = e => {
        for (let i = e.resultIndex; i < e.results.length; i++) {
          if (!e.results[i].isFinal) continue; const said = e.results[i][0].transcript.trim(), low = said.toLowerCase();
          if (Date.now() < awaiting) { awaiting = 0; go('chat'); sendChat(said); continue; }
          const m = low.match(WAKE);
          if (m) { const rest = low.slice(low.indexOf(m[0]) + m[0].length).replace(/^[ ,.]*(hola|holla|ola)?[ ,.]*/, '').trim(); if (rest.length > 2) { go('chat'); sendChat(rest); } else { awaiting = Date.now() + 8000; YH.say('Yes, ' + addressWord() + '?'); speak('Yes?'); } }
        }
      };
      r.onerror = e => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { on = false; ui(); toast('Please allow the microphone.'); } };
      r.onend = () => { if (on) setTimeout(begin, 400); };
      try { r.start(); } catch (e) { setTimeout(begin, 1000); }
    };
    begin(); toast('Hands-free is ON. Say "Yeoh Holla" and then your command.'); return true;
  }
  function stop(msg) { on = false; LS.set('hands', false); try { r && r.abort(); } catch (e) { /* ignore */ } r = null; ui(); if (msg) YH.say(msg); }
  return {toggle: () => on ? stop('Hands-free is OFF, ' + addressWord() + '.') : start(), start, stop, isOn: () => on};
})();
YH.commands.push(async (raw, t) => {
  if (/^(please )?(turn on|start|enable|switch on)( the)? (hands ?free|listening)( mode)?$/.test(t)) { YH.say(YH.hands.start() ? 'Hands-free is ON, ' + addressWord() + '. Say "Yeoh Holla" and your command while this screen is open.' : 'Hands-free needs Chrome on Android.'); return true; }
  if (/^(please )?(turn off|stop|disable|switch off)( the)? (hands ?free|listening)( mode)?$/.test(t)) { YH.hands.stop('Hands-free is OFF, ' + addressWord() + '.'); return true; }
  return false;
});

/* ---------------------------------------------------------------- what song is this? (records 12 seconds, asks the song service through the Worker) */
YH.commands.push(async (raw, t) => {
  if (!/^(what|which) (song|music|track) is (this|that|playing)$|^who (sings|sang|is singing) (this|that)$|^(identify|recogni[sz]e|shazam)( this| that| the)?( song| music| track)?$|^name (this|that) (song|music|track)$/.test(t)) return false;
  if (!PROXY || !CFG.song) { YH.say('Song finding needs the online song service, ' + addressWord() + '. It is not switched on in this app yet.'); return true; }
  if (!navigator.mediaDevices) { YH.say('I cannot use the microphone here.'); return true; }
  const el = YH.say('Listening to the music for 12 seconds... hold the phone near the speaker.');
  try {
    const stream = await navigator.mediaDevices.getUserMedia({audio: true}), mime = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : 'audio/mp4', rec = new MediaRecorder(stream, {mimeType: mime}), chunks = [];
    rec.ondataavailable = e => chunks.push(e.data); const done = new Promise(r => rec.onstop = r); rec.start(); await new Promise(r => setTimeout(r, 12000)); rec.stop(); await done; stream.getTracks().forEach(x => x.stop());
    setBody(el, 'Searching for the song...');
    const fd = new FormData(); fd.append('file', new Blob(chunks, {type: mime}), 'clip.' + (mime === 'audio/webm' ? 'webm' : 'mp4'));
    const res = await fetch(CFG.proxyUrl.replace(/\/$/, '') + '/song', {method: 'POST', headers: {'x-yh-app': CFG.token}, body: fd}); const j = await res.json();
    setBody(el, j.title ? `This is "${j.title}" by ${j.artist || 'an unknown artist'}, ${addressWord()}.` : 'I could not recognise that song. Hold the music closer to the microphone, keep the room quiet, and try again.');
  } catch (e) { setBody(el, 'I could not listen (' + (e.message || e) + '). Please allow the microphone.'); }
  return true;
});

/* ---------------------------------------------------------------- BRAIN: online / offline / auto, notes, offline model download */
const OFFLINE_MODEL = 'Llama-3.2-1B-Instruct-q4f16_1-MLC';
const OFFLINE_LIB = 'https://esm.run/@mlc-ai/web-llm';
YH.offline = (() => {
  let engine = null, loading = null;
  const state = {progress: 0, text: ''};
  async function load(onProgress) {
    if (engine) return engine;
    if (!navigator.gpu) throw new Error('This browser has no WebGPU. Update Chrome, or use a newer phone.');
    if (loading) return loading;
    loading = (async () => {
      const web = await import(OFFLINE_LIB);
      engine = await web.CreateMLCEngine(OFFLINE_MODEL, {initProgressCallback: p => { state.progress = p.progress || 0; state.text = p.text || ''; if (onProgress) onProgress(state); }});
      LS.set('offlineReady', true); return engine;
    })();
    try { return await loading; } finally { loading = null; }
  }
  async function download(onProgress) {                                  // the model is saved piece by piece, so every new try carries on where the last one stopped
    let last = null;
    for (let attempt = 1; attempt <= 6; attempt++) {
      try { return await load(s => { if (onProgress) onProgress(s, attempt); }); }
      catch (e) {
        last = e; if (/WebGPU/i.test(String(e && e.message))) throw e;
        state.text = 'The connection dropped. Trying again (' + attempt + ' of 6)...'; if (onProgress) onProgress(state, attempt);
        await new Promise(r => setTimeout(r, 4000 * attempt));
      }
    }
    throw last;
  }
  const providers = () => [{name: 'Offline brain', kind: 'offline', run: async function* (msgs, signal) {
    const eng = await load(); const small = [msgs[0], ...msgs.slice(1).slice(-6)];
    const stream = await eng.chat.completions.create({messages: small, stream: true, temperature: 0.7, max_tokens: 700});
    for await (const c of stream) { if (signal && signal.aborted) { try { eng.interruptGenerate(); } catch (e) { /* ignore */ } break; } const t = c.choices[0] && c.choices[0].delta && c.choices[0].delta.content; if (t) yield t; }
  }}];
  const forget = async () => { try { for (const k of await caches.keys()) if (/webllm|mlc/i.test(k)) await caches.delete(k); } catch (e) { /* ignore */ } engine = null; LS.set('offlineReady', false); };
  return {load, download, providers, forget, state, ready: () => !!LS.get('offlineReady', false), supported: () => !!navigator.gpu};
})();
window.YH_OFFLINE = YH.offline;
function buildBrain() {
  YH.makePage('brain', `<div class="h3">Brain</div>
  <div class="card"><h3>Which brain should I use?</h3><div class="row" id="brainModes"></div><div class="small muted" id="brainNote" style="margin-top:8px"></div></div>
  <div class="card"><h3>Online brain</h3><div class="out small" id="onlineInfo"></div></div>
  <div class="card"><h3>Offline brain (works with no internet)</h3><div class="out small" id="offInfo"></div>
    <div class="progress" id="offBar" style="display:none"><i id="offFill"></i></div><div class="small muted" id="offText"></div>
    <div class="row" style="margin-top:10px"><button class="btn p" id="offGet">DOWNLOAD THE OFFLINE BRAIN</button><button class="btn red" id="offDel">REMOVE IT</button></div></div>
  <div class="card"><h3>My notes</h3><div class="row"><button class="chip" id="notesOn">USE MY NOTES: ON</button></div><div class="small muted" style="margin-top:8px">When ON, I look in your Notes, Class notes and text files for answers, but only when your question is really about them.</div></div>`);
  SHOW.brain = renderBrain;
}
function renderBrain() {
  const mode = LS.get('brainMode', 'auto'), own = ownKeys();
  $('brainModes').innerHTML = [['auto', 'AUTO'], ['online', 'ONLINE'], ['offline', 'OFFLINE']].map(([k, n]) => `<button class="chip ${mode === k ? 'on' : ''}" data-m="${k}">${n}</button>`).join('');
  $('brainModes').querySelectorAll('[data-m]').forEach(b => b.onclick = () => { LS.set('brainMode', b.dataset.m); if (b.dataset.m === 'offline' && !YH.offline.ready()) toast('The offline brain is not installed yet, so chat uses the online brain until it is.', 4500); renderBrain(); status(); });
  $('brainNote').textContent = {auto: 'AUTO: online when there is internet, the offline brain when there is none.', online: 'ONLINE: always the online brain.', offline: 'OFFLINE: always the offline brain on this phone.'}[mode];
  $('onlineInfo').textContent = PROXY && !own.groq && !own.gemini ? 'Ready. The online brain is provided by Yeoh Holla AI. You do not need any key.' : (own.groq || own.gemini) ? 'Ready with your own key (More > Settings).' : 'No online key. Paste a free Groq or Gemini key in More > Settings.';
  const ready = YH.offline.ready();
  $('offInfo').textContent = !YH.offline.supported() ? 'This phone or browser has no WebGPU, so the offline brain cannot run here. Chat, quiz, games, Bible and notes still work offline. Update Chrome or try a newer phone.' :
    ready ? 'Installed on this phone. It answers with no internet (slower and simpler than the online brain).' : 'Not installed. One download of about 0.7 GB (use Wi-Fi). After that it works with no internet. Needs a phone with 4 GB RAM or more.';
  $('offGet').style.display = YH.offline.supported() && !ready ? '' : 'none'; $('offDel').style.display = ready ? '' : 'none';
  $('offGet').onclick = async () => {
    $('offBar').style.display = 'block'; $('offGet').disabled = true;
    try { await YH.offline.download(s => { $('offFill').style.width = Math.round(s.progress * 100) + '%'; $('offText').textContent = s.text; }); toast('The offline brain is ready.'); }
    catch (e) { $('offText').textContent = /Failed to fetch|NetworkError|Load failed/i.test(String(e && e.message)) ? 'The download stopped because the connection failed. What was already downloaded is kept. Press DOWNLOAD again when the Wi-Fi is better.' : 'Could not install it: ' + (e.message || e); }
    $('offGet').disabled = false; renderBrain(); status();
  };
  $('offDel').onclick = async () => { if (confirm('Remove the offline brain from this phone?')) { await YH.offline.forget(); renderBrain(); status(); } };
  const nOn = LS.get('useNotes', true); $('notesOn').textContent = 'USE MY NOTES: ' + (nOn ? 'ON' : 'OFF'); $('notesOn').classList.toggle('on', nOn);
  $('notesOn').onclick = () => { LS.set('useNotes', !LS.get('useNotes', true)); renderBrain(); };
}
YH.commands.push(async (raw, t) => {
  let m = t.match(/^(?:please )?(?:use|switch to|change to|turn on)(?: the| my)? (online|offline|auto|automatic)(?: brain| mode)?$/);
  if (m) { const k = m[1] === 'automatic' ? 'auto' : m[1]; LS.set('brainMode', k); status(); YH.say(k === 'offline' && !YH.offline.ready() ? 'The offline brain is not installed yet, ' + addressWord() + '. Open More > Brain and press DOWNLOAD (once, with Wi-Fi).' : 'Done, ' + addressWord() + '. Brain mode: ' + k.toUpperCase() + '.'); return true; }
  if (/^notes (on|off)$/.test(t)) { LS.set('useNotes', /on$/.test(t)); YH.say('Notes are ' + (/on$/.test(t) ? 'ON' : 'OFF') + ', ' + addressWord() + '.'); return true; }
  return false;
});
/* the notes the AI may read: only when the question really is about them */
window.YH_NOTES = text => {
  try {
    if (!LS.get('useNotes', true) || !window.YH_SENSE || !window.YH_SENSE.wantsNotes(text)) return '';
    const words = new Set(YH.norm(text).split(' ').filter(w => w.length > 3)); if (words.size < 1) return '';
    const pool = (LS.get('notes', []) || []).map(n => ({name: 'note', text: n.text})).concat((YH.lessonNotes || []), (YH.fileNotes || []));
    const scored = pool.map(n => ({n, s: [...words].filter(w => n.text.toLowerCase().includes(w)).length})).filter(x => x.s >= Math.min(2, words.size)).sort((a, b) => b.s - a.s).slice(0, 3);
    return scored.length ? '\n\nNotes (use them ONLY if they directly help answer the question above; otherwise ignore them and never mention them):\n' + scored.map(x => '[' + x.n.name + '] ' + x.n.text.slice(0, 700)).join('\n---\n') : '';
  } catch (e) { return ''; }
};

/* ---------------------------------------------------------------- CLEANER: what THIS app stores on the phone */
function buildCleaner() {
  YH.makePage('cleaner', `<div class="h3">Cleaner</div>
  <div class="card"><h3>Storage used by Yeoh Holla AI</h3><div class="out small" id="clTotal">Checking...</div></div>
  <div id="clList"></div>
  <div class="card"><h3>Duplicate files in My Files</h3><div class="out small" id="clDup">Press FIND to look.</div><div class="row" style="margin-top:8px"><button class="btn" id="clFind">FIND DUPLICATES</button><button class="btn red" id="clDupDel" style="display:none">DELETE THE EXTRA COPIES</button></div></div>
  <div class="card"><div class="small muted">A web app can only clean what it stores itself. Android and iPhone do not let a web page scan the rest of the phone. For the whole phone use Files by Google (Android) or Settings > Storage (iPhone).</div></div>`);
  SHOW.cleaner = renderCleaner;
}
async function renderCleaner() {
  let used = 0, quota = 0; try { const e = await navigator.storage.estimate(); used = e.usage || 0; quota = e.quota || 0; } catch (e) { /* ignore */ }
  $('clTotal').textContent = quota ? `Using ${YH.mb(used)} of the ${YH.mb(quota)} the browser allows.` : 'The browser does not tell how much space is used.';
  const lessons = await YH.db.all('lessons').catch(() => []), files = await YH.db.all('files').catch(() => []);
  const lsSize = k => (localStorage.getItem('yh_' + k) || '').length * 2;
  let cacheCount = 0; try { for (const k of await caches.keys()) { if (!/webllm|mlc/i.test(k)) cacheCount += (await (await caches.open(k)).keys()).length; } } catch (e) { /* ignore */ }
  const rows = [
    ['hist', 'Chat history', YH.mb(lsSize('hist')), () => { LS.set('hist', []); }], ['lessons', `Class lessons (${lessons.length})`, YH.mb(lessons.reduce((a, l) => a + (l.segments || []).reduce((x, b) => x + b.size, 0), 0)), async () => { await YH.db.clear('lessons'); }],
    ['files', `My Files (${files.length})`, YH.mb(files.reduce((a, f) => a + (f.size || 0), 0)), async () => { await YH.db.clear('files'); }],
    ['qstats', 'Quiz scores and records', YH.mb(lsSize('qstats') + lsSize('qgames')), () => { LS.set('qstats', {}); LS.set('qgames', []); }],
    ['pages', `Saved pages and pictures (${cacheCount} items)`, '', async () => { for (const k of await caches.keys()) if (!/webllm|mlc/i.test(k)) await caches.delete(k); }]];
  $('clList').innerHTML = rows.map(([k, n, s]) => `<div class="card"><div class="row"><div style="flex:1"><b>${n}</b><div class="small muted">${s}</div></div><button class="btn red mini" data-k="${k}">CLEAR</button></div></div>`).join('');
  $('clList').querySelectorAll('[data-k]').forEach(b => b.onclick = async () => { const r = rows.find(x => x[0] === b.dataset.k); if (!confirm('Clear: ' + r[1] + '? This cannot be undone.')) return; await r[3](); toast('Cleared.'); renderCleaner(); });
  $('clFind').onclick = findDuplicates;
}
let dupExtra = [];
async function findDuplicates() {
  const files = await YH.db.all('files').catch(() => []), groups = {};
  for (const f of files) { const key = f.size + ':' + (f.sig || f.name); (groups[key] = groups[key] || []).push(f); }
  const dups = Object.values(groups).filter(g => g.length > 1); dupExtra = dups.flatMap(g => g.sort((a, b) => a.added - b.added).slice(1));
  $('clDup').textContent = dups.length ? dups.map(g => g[0].name + ' x' + g.length).join('\n') + '\n\nI keep the oldest copy of each.' : 'No duplicate files found.';
  $('clDupDel').style.display = dupExtra.length ? '' : 'none';
  $('clDupDel').onclick = async () => { if (!confirm('Delete ' + dupExtra.length + ' extra copies?')) return; for (const f of dupExtra) await YH.db.del('files', f.id); dupExtra = []; toast('Done.'); findDuplicates(); };
}
YH.commands.push(async (raw, t) => {
  if (/^(scan|clean|check)( my| the)?( phone| storage| app| laptop)?( for)?( junk| duplicates| space)?$|^(delete|find|remove) (the )?(duplicates|duplicate files|junk)$|^(free|clean) (up )?(space|storage)$/.test(t) && /(scan|clean|junk|duplicate|space|storage)/.test(t)) { YH.say('Opening the Cleaner, ' + addressWord() + '. I clean what this app stores on the phone and find duplicate files.'); setTimeout(() => go('cleaner'), 350); return true; }
  return false;
});

/* ---------------------------------------------------------------- start */
function initMore() {
  buildMore(); buildGuide(); buildBrain(); buildCleaner(); buildChatTools();
  if (LS.get('hands', false)) { /* browsers need a tap before the microphone: the button shows OFF until the person turns it on */ }
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initMore); else initMore();

/* ---------------------------------------------------------------- first run: offer the offline brain, so nobody has to hunt for it */
(function () {
  const o = window.YH_OFFLINE; if (!o) return;
  function startBackground() {
    toast('Downloading the offline brain in the background. Keep the app open.', 5000);
    let shown = -20;
    o.download(s => {
      const p = Math.round((s.progress || 0) * 100), f = $('offFill');
      if (f) { f.style.width = p + '%'; $('offBar').style.display = 'block'; $('offText').textContent = s.text; }
      if (p >= shown + 20) { shown = p; toast('Offline brain: ' + p + '%'); }
    }).then(() => { toast('The offline brain is ready. Chat now also works with no internet.', 5000); status(); })
      .catch(() => toast('The offline brain download stopped. Open More > Brain and press DOWNLOAD to carry on.', 6000));
  }
  setTimeout(() => {
    if (!o.supported() || o.ready() || LS.get('offlineAsked', false) || !navigator.onLine) return;
    LS.set('offlineAsked', true);
    const mobile = navigator.connection && navigator.connection.type === 'cellular';
    if (confirm('Get the OFFLINE BRAIN now?\n\nIt is one download of about 0.7 GB. After that, chat also works with no internet.' + (mobile ? '\n\nYou seem to be on mobile data. Wi-Fi is better.' : ''))) startBackground();
  }, 6000);
})();
