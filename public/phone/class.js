a'use strict';
/* Yeoh Holla AI - PHONE: CLASS RECORDER.
   - Records the whole lesson. The audio is saved in safe pieces of 5 minutes, so a closed tab or a flat battery never loses the lesson.
   - STOP works at once (no need to press PAUSE first).
   - The transcript is made AFTER recording by an online speech service, and parts where nobody speaks are thrown away, so silence never makes notes.
   - Short notes and whole notes are written by the AI from the transcript.
   - Each lesson can lose only its audio, only its short notes, only its whole notes, or everything. */
(function () {
  const SEG_MS = 5 * 60 * 1000;
  const FILLER = new Set(['the', 'a', 'an', 'uh', 'um', 'huh', 'hmm', 'mm', 'oh', 'ah', 'eh', 'and', 'i', 'it', 'is', 'to', 'you', 'yeah', 'so', 'okay', 'ok', 'bye', 'thank you', 'thanks', 'thank you.', 'thanks for watching', 'thanks for watching!', 'you.']);
  const rec = {state: 'idle', stream: null, mr: null, lesson: null, acc: 0, resumeAt: 0, segAcc: 0, segResume: 0, segTimer: null, stopping: false, tick: null, wake: null, mime: '', bytes: 0, muted: false};
  let lessons = [], viewing = null, playing = null;
  const saveFail = e => { setStatus('WARNING: the recording could not be saved on this phone (' + (e && e.message || e) + '). Free some storage space and try again.'); toast('Recording could not be saved. Free some space on the phone.', 5000); };
  const elapsed = () => (rec.acc + (rec.state === 'recording' ? Date.now() - rec.resumeAt : 0)) / 1000;
  const pickMime = () => ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'].find(m => window.MediaRecorder && MediaRecorder.isTypeSupported(m)) || '';
  const ext = m => /mp4/.test(m) ? 'm4a' : /ogg/.test(m) ? 'ogg' : 'webm';
  const sizeOf = l => (l.segments || []).reduce((a, b) => a + (b.size || 0), 0);
  const segs = l => l.segments || [];
  async function loadAll() { lessons = (await YH.db.all('lessons').catch(e => { setStatus('This phone could not open the lesson storage (' + (e && e.message || e) + '). Free some space or allow storage, then reopen the app.'); return []; })).sort((a, b) => b.id.localeCompare(a.id)); YH.lessonNotes = lessons.flatMap(l => [l.short && {name: l.title + ' (short notes)', text: l.short}, l.full && {name: l.title + ' (notes)', text: l.full}].filter(Boolean)); return lessons; }

  /* ---------------------------------------------------------------- recording */
  function startSegment() {
    const mr = new MediaRecorder(rec.stream, rec.mime ? {mimeType: rec.mime, audioBitsPerSecond: 32000} : {audioBitsPerSecond: 32000}), chunks = [];
    rec.mr = mr; rec.segAcc = 0; rec.segResume = Date.now();
    mr.ondataavailable = e => { if (e.data && e.data.size) { chunks.push(e.data); rec.bytes += e.data.size; } };
    mr.onstop = async () => {
      clearTimeout(rec.segTimer); const dur = rec.segAcc + (rec.state === 'recording' ? Date.now() - rec.segResume : 0);   // (a stopped or paused recording has already added its last piece)
      const blob = new Blob(chunks, {type: rec.mime || mr.mimeType});
      if (blob.size > 0) { rec.lesson.segments.push(blob); rec.lesson.segDur.push(Math.round(dur / 1000)); rec.lesson.seconds = Math.round(elapsed()); await YH.db.put('lessons', rec.lesson).catch(saveFail); }
      if (!rec.stopping && rec.stream && rec.stream.active) startSegment(); else finish();
    };
    mr.start(1000);
    rec.segTimer = setTimeout(() => { if (mr.state !== 'inactive') mr.stop(); }, SEG_MS);
  }
  async function startRec(title) {
    if (rec.state !== 'idle') return false;
    if (!navigator.mediaDevices || !window.MediaRecorder) { toast('This browser cannot record audio. Use Chrome.'); return false; }
    try { rec.stream = await navigator.mediaDevices.getUserMedia({audio: {echoCancellation: false, noiseSuppression: false, autoGainControl: true}}); } catch (e) { toast('Please allow the microphone to record the lesson.'); return false; }
    rec.bytes = 0; rec.muted = false; const tr = rec.stream.getAudioTracks()[0];
    if (tr) { tr.onmute = () => { rec.muted = true; }; tr.onunmute = () => { rec.muted = false; }; }          // the phone mutes the microphone when the screen goes off
    rec.mime = pickMime(); rec.stopping = false; rec.acc = 0; rec.resumeAt = Date.now(); rec.state = 'recording';
    const d = new Date(), id = 'L' + d.getTime();
    rec.lesson = {id, title: (title || '').trim().slice(0, 60) || 'Class lesson', date: d.toLocaleString('en-GB', {dateStyle: 'medium', timeStyle: 'short'}), seconds: 0, segments: [], segDur: [], mime: rec.mime, transcript: '', short: '', full: ''};
    await YH.db.put('lessons', rec.lesson).catch(saveFail);
    try { rec.wake = navigator.wakeLock ? await navigator.wakeLock.request('screen') : null; } catch (e) { rec.wake = null; }
    startSegment(); rec.tick = setInterval(draw, 500); draw(); return true;
  }
  function pauseRec() {
    if (rec.state === 'recording') { rec.acc += Date.now() - rec.resumeAt; rec.segAcc += Date.now() - rec.segResume; rec.state = 'paused'; clearTimeout(rec.segTimer); try { rec.mr.pause(); } catch (e) { /* ignore */ } }
    else if (rec.state === 'paused') { rec.state = 'recording'; rec.resumeAt = Date.now(); rec.segResume = Date.now(); try { rec.mr.resume(); } catch (e) { /* ignore */ } rec.segTimer = setTimeout(() => { if (rec.mr.state !== 'inactive') rec.mr.stop(); }, Math.max(1000, SEG_MS - rec.segAcc)); }
    draw();
  }
  function stopRec() {                                   // at once: no PAUSE needed
    if (rec.state === 'idle') return;
    if (rec.state === 'recording') { rec.acc += Date.now() - rec.resumeAt; rec.segAcc += Date.now() - rec.segResume; }
    rec.state = 'stopping'; rec.stopping = true; clearTimeout(rec.segTimer);
    try { if (rec.mr && rec.mr.state !== 'inactive') rec.mr.stop(); else finish(); } catch (e) { finish(); }
    setTimeout(() => { if (rec.state === 'stopping') finish(); }, 4000);          // if the phone never answers, save what we have
    draw();
  }
  async function finish() {
    clearInterval(rec.tick); try { rec.stream && rec.stream.getTracks().forEach(t => t.stop()); } catch (e) { /* ignore */ } try { rec.wake && rec.wake.release(); } catch (e) { /* ignore */ }
    const l = rec.lesson; rec.state = 'idle'; rec.stream = null; rec.mr = null; rec.wake = null; rec.lesson = null;
    if (l) { l.seconds = Math.round(l.segDur.reduce((a, b) => a + b, 0)); await YH.db.put('lessons', l).catch(saveFail); toast('Lesson saved.'); }
    await loadAll(); draw(); drawList();
    if (l && navigator.onLine && LS.get('autoTranscript', true) && (keys().groq)) makeTranscript(l.id, true);
  }

  /* ---------------------------------------------------------------- transcript (online speech service; silence is dropped) */
  const speechUrl = () => groqUrl().replace('/openai/v1/chat/completions', '/openai/v1/audio/transcriptions');
  const stampT = s => { s = Math.floor(s); return '[' + String(Math.floor(s / 3600)).padStart(2, '0') + ':' + String(Math.floor(s % 3600 / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0') + ']'; };
  function goodSegment(s) {
    const text = String(s.text || '').trim().toLowerCase(); if (!text) return false;
    if (s.no_speech_prob !== undefined && s.no_speech_prob > 0.55) return false;
    if (s.avg_logprob !== undefined && s.avg_logprob < -1.1) return false;
    const words = text.replace(/[.,!?]/g, '').split(/\s+/).filter(Boolean); if (!words.length) return false;
    if (FILLER.has(text) || words.every(w => FILLER.has(w))) return false;
    if (s.compression_ratio !== undefined && s.compression_ratio > 2.6) return false;
    return true;
  }
  async function transcribeSeg(blob, mime) {
    let last = null;
    for (let attempt = 1; attempt <= 3; attempt++) {                       // a weak connection often needs a second or third try
      try {
        const fd = new FormData(); fd.append('file', blob, 'part.' + ext(mime)); fd.append('model', 'whisper-large-v3-turbo'); fd.append('response_format', 'verbose_json'); fd.append('temperature', '0');
        const res = await fetch(speechUrl(), {method: 'POST', headers: {Authorization: 'Bearer ' + keys().groq}, body: fd});
        if (res.ok) return await res.json();
        let detail = ''; try { const j = await res.json(); detail = (j.error && (j.error.message || j.error)) || ''; } catch (e) { /* ignore */ }
        const err = new Error('speech service ' + res.status + (detail ? ' - ' + String(detail).slice(0, 100) : '')); err.fatal = [400, 401, 403, 413].includes(res.status); throw err;
      } catch (e) { last = e; if (e.fatal || attempt === 3) break; setStatus('The connection is weak. Trying again (' + (attempt + 1) + ' of 3)...'); await new Promise(r => setTimeout(r, 1500 * attempt)); }
    }
    throw last;
  }
  let working = null;
  async function makeTranscript(id, quiet) {
    const l = lessons.find(x => x.id === id); if (!l || working) return;
    if (!segs(l).length) { if (!quiet) toast('This lesson has no audio.'); return; }
    if (!keys().groq) { if (!quiet) toast(explainError(new Error('nokey'))); return; }
    working = id; const out = []; let offset = 0;
    try {
      for (let i = 0; i < l.segments.length; i++) {
        setStatus('Making the transcript: part ' + (i + 1) + ' of ' + l.segments.length + '...');
        const j = await transcribeSeg(l.segments[i], l.mime);
        for (const s of (j.segments || [])) if (goodSegment(s)) out.push(stampT(offset + (s.start || 0)) + ' ' + s.text.trim());
        offset += (l.segDur[i] || SEG_MS / 1000);
      }
      l.transcript = out.join('\n'); await YH.db.put('lessons', l); setStatus(out.length ? 'Transcript ready (' + out.length + ' lines).' : 'Nobody spoke in this recording, so there is no transcript.');
    } catch (e) { setStatus('The transcript could not be made (' + (e.message || e) + '). Your audio is safe on this phone. When the internet is better, press TRANSCRIPT on the lesson to try again.'); }
    working = null; await loadAll(); drawList(); if (viewing && viewing.id === id && viewing.which === 'transcript') view(id, 'transcript');
  }

  /* ---------------------------------------------------------------- notes (AI) */
  const NOTES_SYSTEM = "You turn lecture transcripts into clear study notes for a student of Refrigeration and Air Conditioning (also electrical work and thermodynamics) in Malawi. The transcript was written by a speech recogniser, so it has mistakes: fix obvious wrong technical words (for example compressor, condenser, evaporator, refrigerant, capacitor, thermostat, Ohm's law). Use only what the transcript says. Never invent facts. Plain text only, no markdown symbols except '- ' for bullet points.";
  function splitParts(tr, limit = 3000) { const parts = []; let buf = [], size = 0, first = '', last = ''; for (const line of tr.split('\n')) { const m = line.match(/^\[(\d\d:\d\d:\d\d)\]\s*(.*)$/); if (!m) continue; if (!buf.length) first = m[1]; buf.push(m[2]); last = m[1]; size += m[2].length + 1; if (size >= limit) { parts.push([first, last, buf.join(' ')]); buf = []; size = 0; } } if (buf.length) parts.push([first, last, buf.join(' ')]); return parts; }
  function plainNotes(tr) { const parts = []; let p = []; for (const line of tr.split('\n')) { const m = line.match(/^\[(\d\d:\d\d:\d\d)\]\s*(.*)$/); if (!m || !m[2].trim()) continue; p.push(m[2][0].toUpperCase() + m[2].slice(1)); if (p.length >= 5) { parts.push('[' + m[1] + '] ' + p.join('. ') + '.'); p = []; } } if (p.length) parts.push(p.join('. ') + '.'); return parts.join('\n\n'); }
  async function makeNotes(id, kind) {
    const l = lessons.find(x => x.id === id); if (!l) return;
    if (!l.transcript) { setStatus('There is no transcript yet. Press TRANSCRIPT first.'); view(id, 'transcript'); return; }
    if (l[kind]) { view(id, kind); return; }
    const parts = splitParts(l.transcript); if (!parts.length) { setStatus('There is no transcript for this lesson (nobody spoke).'); return; }
    working = id; const pieces = [];
    try {
      for (let i = 0; i < parts.length; i++) {
        setStatus('Making the ' + (kind === 'short' ? 'short' : 'whole') + ' notes: part ' + (i + 1) + ' of ' + parts.length + '...'); const [a, b, text] = parts[i];
        const prompt = kind === 'short' ? `Lecture part ${i + 1} of ${parts.length} (from ${a} to ${b}):\n${text}\n\nWrite SHORT STUDY NOTES for this part: 4 to 8 bullet points, each starting with '- '. Include key ideas, definitions, formulas, examples, and anything the teacher said to remember, revise, or do as homework or for a test.`
          : `Lecture part ${i + 1} of ${parts.length} (from ${a} to ${b}):\n${text}\n\nRewrite this as clean, complete class notes: correct punctuation and capital letters, short paragraphs, fix obvious recognition mistakes. Keep ALL the information; do not summarise.`;
        pieces.push('PART ' + (i + 1) + ' (' + a + ' - ' + b + ')\n' + tidy(await askOnce(prompt, NOTES_SYSTEM)).trim());
      }
      l[kind] = pieces.join('\n\n');
    } catch (e) { if (kind === 'full') { l.full = plainNotes(l.transcript); setStatus('No brain was ready, so the whole notes were made without AI.'); } else { setStatus(explainError(e)); working = null; return; } }
    await YH.db.put('lessons', l); working = null; await loadAll(); drawList(); view(id, kind);
  }

  /* ---------------------------------------------------------------- the page */
  function setStatus(t) { const n = $('clNote'); if (n) n.textContent = t; }
  function build() {
    YH.makePage('class', `<div class="h3">Class recorder - keeps the audio and makes notes</div>
    <div class="card"><input type="text" id="clTitle" placeholder="Lesson title (for example: Refrigeration - compressors)" autocomplete="off">
      <div class="row" style="margin-top:10px"><button class="btn p" id="clBtn">START RECORDING</button><button class="btn go" id="clPause" style="display:none">PAUSE</button><span id="clTime" class="clock-t"></span></div>
      <div class="small muted" id="clNote" style="margin-top:8px"></div></div>
    <div class="card" id="clLive" style="display:none;border-color:#ff5c6c"></div>
    <div class="row" style="margin:6px 0"><div class="h3" style="flex:1;margin:0">My lessons</div><button class="btn red mini" id="clAllDel">DELETE ALL</button></div>
    <div id="clList"></div>
    <div class="card" id="clView" style="display:none"><h3 id="clVT"></h3><div class="out" id="clVX" style="max-height:48vh;overflow:auto"></div><div class="row" style="margin-top:10px"><button class="btn" id="clCopy">COPY</button><button class="btn" id="clWord">SAVE AS WORD</button><button class="btn" id="clPdf">SAVE AS PDF</button><button class="btn" id="clTxt">SAVE AS TEXT</button></div></div>`);
    $('clBtn').onclick = () => rec.state === 'idle' ? startRec($('clTitle').value).then(ok => { if (ok) { $('clTitle').value = ''; YH.say('Recording the lesson, ' + addressWord() + '. Say or type "stop recording" when the class ends.'); } }) : stopRec();
    $('clPause').onclick = pauseRec;
    $('clAllDel').onclick = async () => { if (!lessons.length) { toast('No lessons to delete.'); return; } if (!confirm('Delete ALL ' + lessons.length + ' lessons with their audio and notes? This cannot be undone.')) return; for (const l of lessons) await YH.db.del('lessons', l.id); await loadAll(); drawList(); $('clView').style.display = 'none'; toast('Deleted.'); };
    $('clCopy').onclick = () => copyText($('clVX').textContent);
    const label = () => (viewing ? (lessons.find(l => l.id === viewing.id) || {}).title + ' - ' + $('clVT').textContent : 'Notes');
    $('clWord').onclick = () => YH.saveWord(label(), $('clVX').textContent); $('clPdf').onclick = () => YH.savePdf(label(), $('clVX').textContent);
    $('clTxt').onclick = () => saveBlob(new Blob([$('clVX').textContent], {type: 'text/plain'}), 'lesson_notes.txt');
    SHOW.class = async () => { await loadAll(); draw(); drawList(); };
    window.addEventListener('beforeunload', e => { if (rec.state !== 'idle') { e.preventDefault(); e.returnValue = ''; } });
  }
  function draw() {
    const b = $('clBtn'); if (!b) return; const on = rec.state === 'recording' || rec.state === 'paused';
    b.textContent = on ? 'STOP RECORDING' : rec.state === 'stopping' ? 'SAVING...' : 'START RECORDING'; b.classList.toggle('red', on); b.classList.toggle('p', !on);
    $('clPause').style.display = on ? '' : 'none'; $('clPause').textContent = rec.state === 'paused' ? 'RESUME' : 'PAUSE';
    $('clTime').textContent = on ? (rec.state === 'paused' ? 'PAUSED ' : '● REC ') + YH.fmtT(elapsed()) : '';
    if (on) setStatus(rec.muted ? 'The phone has muted the microphone (the screen went off or another app opened). Keep this screen on and open, or the lesson will have gaps.' : (elapsed() > 8 && !rec.bytes) ? 'No sound is reaching the recorder. Check that no other app is using the microphone, then press STOP and START again.' : 'Recording. Keep this screen on and open. The audio is saved every 5 minutes.');
    const lv = $('clLive'); if (lv) { lv.style.display = on ? 'block' : 'none'; if (on && rec.lesson) lv.innerHTML = `<b>${YH.html(rec.lesson.title)}</b><div class="small muted">${rec.state === 'paused' ? 'PAUSED' : '● RECORDING'} ${YH.fmtT(elapsed())} - ${rec.lesson.segments.length} part(s) already saved on this phone</div>`; }
  }
  function drawList() { try { drawListInner(); } catch (e) { const b = $('clList'); if (b) b.textContent = 'The lesson list could not be shown (' + (e && e.message || e) + ').'; console.error(e); } }
  function drawListInner() {
    const box = $('clList'); if (!box) return;
    box.innerHTML = lessons.length ? lessons.map(l => `<div class="card"><b>${YH.html(l.title)}</b><div class="small muted">${YH.html(l.date)} - ${YH.fmtT(l.seconds || 0)} - audio ${segs(l).length ? YH.mb(sizeOf(l)) : 'deleted'}${l.transcript ? ' - transcript ✓' : ''}</div>
      <div class="row" style="margin-top:8px"><button class="btn mini" data-a="play" data-i="${l.id}">PLAY AUDIO</button><button class="btn mini" data-a="short" data-i="${l.id}">SHORT NOTES${l.short ? ' ✓' : ''}</button><button class="btn mini" data-a="full" data-i="${l.id}">WHOLE NOTES${l.full ? ' ✓' : ''}</button><button class="btn mini" data-a="transcript" data-i="${l.id}">TRANSCRIPT</button><button class="btn red mini" data-a="menu" data-i="${l.id}">DELETE ▾</button></div>
      <div class="row" id="dm-${l.id}" style="margin-top:8px;display:none"><button class="btn mini" data-a="d-audio" data-i="${l.id}">AUDIO ONLY</button><button class="btn mini" data-a="d-short" data-i="${l.id}">SHORT NOTES ONLY</button><button class="btn mini" data-a="d-full" data-i="${l.id}">WHOLE NOTES ONLY</button><button class="btn red mini" data-a="d-all" data-i="${l.id}">THE WHOLE LESSON</button></div>
      <div id="au-${l.id}" style="margin-top:8px"></div></div>`).join('') : '<div class="card muted">No lessons yet. Press START RECORDING when the class begins.</div>';
    box.querySelectorAll('[data-a]').forEach(b => b.onclick = () => act(b.dataset.a, b.dataset.i));
  }
  async function act(a, id) {
    const l = lessons.find(x => x.id === id); if (!l) return;
    if (a === 'play') return play(l);
    if (a === 'short' || a === 'full') return makeNotes(id, a);
    if (a === 'transcript') return l.transcript ? view(id, 'transcript') : makeTranscript(id);
    if (a === 'menu') { const d = $('dm-' + id); d.style.display = d.style.display === 'none' ? 'flex' : 'none'; return; }
    if (a.startsWith('d-')) return deletePart(id, a.slice(2));
  }
  function view(id, which) { viewing = {id, which}; const l = lessons.find(x => x.id === id); $('clView').style.display = 'block'; $('clVT').textContent = {short: 'Short notes', full: 'Whole notes', transcript: 'Transcript'}[which]; $('clVX').textContent = (l && l[which]) || 'Nothing here yet.'; $('clView').scrollIntoView({behavior: 'smooth'}); }
  function play(l) {
    const box = $('au-' + l.id); if (!segs(l).length) { toast('This lesson has no audio.'); return; }
    box.innerHTML = '<audio controls autoplay style="width:100%"></audio><div class="small muted"></div>'; const au = box.querySelector('audio'), info = box.querySelector('div'); let i = 0;
    const next = () => { if (i >= l.segments.length) { info.textContent = 'The end.'; return; } if (playing) URL.revokeObjectURL(playing); playing = URL.createObjectURL(l.segments[i]); au.src = playing; info.textContent = 'Part ' + (i + 1) + ' of ' + l.segments.length; i++; au.play().catch(() => {}); };
    au.onended = next; next();
  }
  async function deletePart(id, which) {
    const l = lessons.find(x => x.id === id); if (!l) return;
    const name = {audio: 'the AUDIO', short: 'the SHORT NOTES', full: 'the WHOLE NOTES', all: 'the WHOLE LESSON'}[which];
    if (!confirm('Delete ' + (which === 'all' ? '' : 'only ') + name + ' of this lesson?' + (which === 'all' ? '' : ' The rest stays.') + ' This cannot be undone.')) return;
    if (which === 'all') await YH.db.del('lessons', id); else { if (which === 'audio') { l.segments = []; l.segDur = []; } else l[which] = ''; await YH.db.put('lessons', l); }
    $('clView').style.display = 'none'; await loadAll(); drawList(); toast('Deleted.');
  }
  /* ---------- commands ---------- */
  YH.commands.push(async (raw, t) => {
    if (/^(please )?((start|begin) (the |a |my )?(class |lesson |lecture )?record(ing)?|record (this|the|my) (class|lesson|lecture|session))\b/.test(t)) {
      if (rec.state !== 'idle') { YH.say('I am already recording, ' + addressWord() + '.'); return true; } go('class'); const ok = await startRec(''); YH.say(ok ? 'Recording the lesson, ' + addressWord() + '. Say or type "stop recording" when the class ends.' : 'I could not start the recording. Please allow the microphone.'); return true;
    }
    if (/^(please )?(stop|end|finish) (the |my )?(class |lesson |lecture )?(recording|lesson|class|lecture)$/.test(t)) { if (rec.state === 'idle') { YH.say('I am not recording at the moment, ' + addressWord() + '.'); return true; } stopRec(); YH.say('Lesson saved, ' + addressWord() + '. Open the Class page to make notes.'); return true; }
    let m;
    await loadAll();
    if ((m = t.match(/^(?:delete|remove|erase|clear) (?:the |my )?(audio|recording audio|short notes|whole notes|full notes|transcript)(?: (?:of|for|from|in))?(?: the| my)? ?(last|latest|newest|oldest|first)? ?(?:lesson|recording|class)? ?(.*)$/))) {
      if (!lessons.length) { YH.say('There are no lessons, ' + addressWord() + '.'); return true; }
      const which = {audio: 'audio', 'recording audio': 'audio', 'short notes': 'short', 'whole notes': 'full', 'full notes': 'full', transcript: 'transcript'}[m[1]], words = m[3].split(' ').filter(Boolean);
      const chosen = (m[2] === 'oldest' || m[2] === 'first') ? [lessons[lessons.length - 1]] : (m[2] || !words.length) ? [lessons[0]] : lessons.filter(l => words.every(w => (l.title + ' ' + l.id).toLowerCase().includes(w)));
      if (chosen.length !== 1) { YH.say('Which lesson, ' + addressWord() + '? Say for example: delete the audio of the last lesson.'); return true; }
      const l = chosen[0]; if (which === 'audio') { l.segments = []; l.segDur = []; } else l[which] = ''; await YH.db.put('lessons', l); await loadAll(); drawList(); YH.say('Done, ' + addressWord() + '. I deleted the ' + m[1] + ' of "' + l.title + '".'); return true;
    }
    if (/^(?:delete|remove|erase|clear) (?:all|every)(?: my| the)?(?: class)? (lessons|recordings|classes)$/.test(t)) { if (!lessons.length) { YH.say('There are no lessons to delete, ' + addressWord() + '.'); return true; } if (confirm('Delete ALL ' + lessons.length + ' lessons with their audio and notes?')) { for (const l of lessons) await YH.db.del('lessons', l.id); await loadAll(); drawList(); YH.say('Done, ' + addressWord() + '. All lessons are deleted.'); } else YH.say('Okay, I did not delete anything.'); return true; }
    if ((m = t.match(/^(?:delete|remove|erase) (?:the |my )?(last|latest|newest|oldest|first) (?:lesson|recording|class)$/))) { if (!lessons.length) { YH.say('There are no lessons to delete.'); return true; } const l = (m[1] === 'oldest' || m[1] === 'first') ? lessons[lessons.length - 1] : lessons[0]; if (confirm('Delete the lesson "' + l.title + '" with its audio and notes?')) { await YH.db.del('lessons', l.id); await loadAll(); drawList(); YH.say('Done, ' + addressWord() + '. I deleted "' + l.title + '".'); } else YH.say('Okay, I did not delete it.'); return true; }
    return false;
  });
  const init = () => { build(); loadAll(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  window.YH_CLASS = {startRec, stopRec, state: () => rec.state, goodSegment};
})();
