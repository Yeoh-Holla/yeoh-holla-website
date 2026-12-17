'use strict';
/* Yeoh Holla AI - PHONE: FILES. A web page cannot see the whole phone, so you ADD the files you want (documents, PDFs, songs, videos, photos).
   They are kept inside this app on the phone, work offline, and can be found by name, opened, read aloud, and used as notes. */
(function () {
  const TEXT = /\.(txt|md|csv|json|log)$/i;
  let files = [], current = null, urlNow = null;
  const STOP = new Set(['the', 'a', 'an', 'my', 'please', 'video', 'videos', 'movie', 'song', 'songs', 'music', 'audio', 'file', 'files', 'document', 'documents', 'photo', 'photos', 'picture', 'pictures', 'image', 'images', 'pdf', 'named', 'called', 'one', 'of']);
  const plain = s => String(s).toLowerCase().replace(/\.[a-z0-9]{1,5}$/, '').replace(/[^a-z0-9]+/g, ' ').trim();
  const kindOf = f => /^image\//.test(f.type) ? '🖼️' : /^video\//.test(f.type) ? '🎬' : /^audio\//.test(f.type) ? '🎵' : /pdf/.test(f.type) ? '📕' : /word|document/.test(f.type) ? '📘' : '📄';
  async function sigOf(blob) { try { const buf = await blob.slice(0, 65536).arrayBuffer(); const h = await crypto.subtle.digest('SHA-1', buf); return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join(''); } catch (e) { return ''; } }
  async function loadAll() {
    files = (await YH.db.all('files').catch(() => [])).sort((a, b) => b.added - a.added);
    YH.fileNotes = [];
    for (const f of files) if (f.type.startsWith('text/') || TEXT.test(f.name)) { try { YH.fileNotes.push({name: f.name, text: (await f.blob.text()).slice(0, 4000)}); } catch (e) { /* skip */ } }
    return files;
  }
  function score(name, q) {
    const n = plain(name), words = q.split(' ').filter(w => w && !STOP.has(w)); if (!words.length) return 0; const qq = words.join(' ');
    if (n === qq) return 100; if ((' ' + n + ' ').includes(' ' + qq + ' ')) return 80;
    const nw = new Set(n.split(' ')); if (words.every(w => nw.has(w))) return 60; if (words.every(w => w.length >= 3 && [...nw].some(x => x.startsWith(w)))) return 45; return 0;
  }
  const find = q => files.map(f => ({f, s: score(f.name, plain(q))})).filter(x => x.s > 0).sort((a, b) => b.s - a.s);
  function build() {
    YH.makePage('files', `<div class="h3">Files</div>
    <div class="card"><div class="row"><button class="btn p" id="fAdd">ADD FILES</button><input type="file" id="fPick" multiple style="display:none"><input type="text" id="fQ" placeholder="Search by name..." autocomplete="off" style="flex:1;min-width:140px"></div>
    <div class="small muted" style="margin-top:8px">Add documents, PDFs, songs, videos and photos from your phone. They stay on this phone and open with no internet. You can also say "open file <name>".</div></div>
    <div id="fList"></div><div class="card" id="fView" style="display:none"><h3 id="fVT"></h3><div id="fVB"></div><div class="row" style="margin-top:10px" id="fVA"></div></div>`);
    $('fAdd').onclick = () => $('fPick').click();
    $('fPick').onchange = async e => { const list = [...e.target.files]; e.target.value = ''; let n = 0; for (const f of list) { await YH.db.put('files', {id: 'F' + Date.now() + Math.floor(Math.random() * 9999), name: f.name, type: f.type || 'application/octet-stream', size: f.size, added: Date.now(), sig: await sigOf(f), blob: f}); n++; } await loadAll(); draw(); toast(n + ' file(s) added.'); };
    $('fQ').oninput = draw; SHOW.files = async () => { await loadAll(); draw(); };
  }
  function draw() {
    const box = $('fList'); if (!box) return; const q = plain($('fQ').value || ''); const list = q ? find(q).map(x => x.f) : files;
    box.innerHTML = list.length ? list.map(f => `<div class="card"><div class="row"><div style="font-size:26px">${kindOf(f)}</div><div style="flex:1;min-width:0"><b style="overflow-wrap:anywhere">${YH.html(f.name)}</b><div class="small muted">${YH.mb(f.size)}</div></div><button class="btn mini" data-o="${f.id}">OPEN</button><button class="btn red mini" data-x="${f.id}">DELETE</button></div></div>`).join('') : `<div class="card muted">${q ? 'No file has that name.' : 'No files yet. Press ADD FILES.'}</div>`;
    box.querySelectorAll('[data-o]').forEach(b => b.onclick = () => open(b.dataset.o)); box.querySelectorAll('[data-x]').forEach(b => b.onclick = async () => { if (confirm('Delete this file from the app?')) { await YH.db.del('files', b.dataset.x); await loadAll(); draw(); } });
  }
  async function open(id) {
    const f = files.find(x => x.id === id); if (!f) return; current = f; if (urlNow) URL.revokeObjectURL(urlNow); urlNow = URL.createObjectURL(f.blob);
    $('fView').style.display = 'block'; $('fVT').textContent = f.name; const b = $('fVB'), a = $('fVA'); a.innerHTML = '';
    if (/^image\//.test(f.type)) b.innerHTML = `<img src="${urlNow}" style="max-width:100%;border-radius:10px">`;
    else if (/^video\//.test(f.type)) b.innerHTML = `<video src="${urlNow}" controls autoplay playsinline style="width:100%;border-radius:10px"></video>`;
    else if (/^audio\//.test(f.type)) b.innerHTML = `<audio src="${urlNow}" controls autoplay style="width:100%"></audio>`;
    else if (/pdf/.test(f.type)) { b.innerHTML = `<div class="small muted">PDF files open in the phone's viewer.</div>`; a.innerHTML = `<a class="btn p" href="${urlNow}" target="_blank" rel="noopener">OPEN THE PDF</a>`; }
    else if (f.type.startsWith('text/') || TEXT.test(f.name)) { const t = await f.blob.text(); b.innerHTML = '<div class="out" id="fText" style="max-height:44vh;overflow:auto"></div>'; $('fText').textContent = t.slice(0, 60000); a.innerHTML = '<button class="btn" id="fRead">READ ALOUD</button><button class="btn" id="fNote">SAVE TO NOTES</button>'; $('fRead').onclick = () => { try { speechSynthesis.cancel(); speechSynthesis.speak(new SpeechSynthesisUtterance(t.slice(0, 4000))); } catch (e) { /* ignore */ } }; $('fNote').onclick = () => saveNote(f.name + '\n\n' + t.slice(0, 8000)); }
    else { b.innerHTML = '<div class="small muted">This type of file cannot be shown here. You can save it back to the phone.</div>'; }
    a.insertAdjacentHTML('beforeend', `<a class="btn" href="${urlNow}" download="${YH.html(f.name)}">SAVE A COPY</a><button class="btn" id="fClose">CLOSE</button>`); $('fClose').onclick = () => { $('fView').style.display = 'none'; b.innerHTML = ''; };
    $('fView').scrollIntoView({behavior: 'smooth'});
  }
  YH.commands.push(async (raw, t) => {
    const m = t.match(/^(?:please )?(?:open|play|find|show|read|search for|look for)(?: me)?(?: the| my)?(?: file| video| movie| song| music| audio| document| pdf| photo| picture| image)?(?: named| called)? (.+)$/);
    if (!m || /^(my )?(files|file finder)( page)?$/.test(m[1])) return false;
    await loadAll(); const hits = find(m[1]); if (!hits.length) return false;
    if (hits.length === 1 || hits[0].s >= 95 || (hits[0].s >= 60 && hits[0].s - hits[1].s >= 8)) { YH.say('Opening ' + hits[0].f.name + ', ' + addressWord() + '.'); go('files'); setTimeout(() => open(hits[0].f.id), 400); return true; }
    YH.say('More than one file fits, ' + addressWord() + ':\n' + hits.slice(0, 6).map((x, i) => (i + 1) + '. ' + x.f.name).join('\n') + '\nSay "open file" and more of the name, or open the Files page.'); return true;
  });
  const init = () => { build(); loadAll(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
