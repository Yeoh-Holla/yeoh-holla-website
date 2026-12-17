'use strict';
/* Yeoh Holla AI - PHONE: alarms, timers, reminders and events (birthdays, weddings...).
   They ring while the app is open or in the background. A web page cannot wake a closed phone, so each alarm also has
   "ADD TO PHONE CLOCK", which hands it to the phone's own clock app (Android). */
const CH_NUM = [['zisanu ndi zinayi', 9], ['zisanu ndi zitatu', 8], ['zisanu ndi ziwiri', 7], ['zisanu ndi chimodzi', 6], ['khumi ndi zisanu', 15], ['makumi atatu', 30], ['makumi awiri', 20], ['chimodzi', 1], ['ziwiri', 2], ['zitatu', 3], ['zinayi', 4], ['zisanu', 5], ['khumi', 10]];
const WORD_NUM = {one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, fifteen: 15, twenty: 20, thirty: 30, forty: 40, 'forty five': 45, sixty: 60, an: 1, a: 1, half: 0.5};
const alarms = () => LS.get('alarms', []);
const saveAlarms = a => LS.set('alarms', a);
let ringing = null, ringTimer = null, audioCtx = null;

function toNumbers(t) {
  t = ' ' + t + ' ';
  for (const [w, n] of CH_NUM) t = t.replace(new RegExp(' ' + w + ' ', 'g'), ' ' + n + ' ');
  t = t.replace(/\b(forty five|one|two|three|four|five|six|seven|eight|nine|ten|fifteen|twenty|thirty|forty|sixty)\b/g, m => WORD_NUM[m]);
  return t.replace(/\s+/g, ' ').trim();
}
/* "in 2 minutes", "in 1 hour 30 minutes", "mu mphindi 5", "6:30 am", "18:30", "6 pm" -> a Date (or null) */
function parseWhen(text) {
  const t = toNumbers(text.toLowerCase());
  let ms = 0, found = false, m;
  const rel = /(?:(\d+(?:\.\d+)?) ?(hours?|hrs?|h|minutes?|mins?|m|seconds?|secs?|s|maola|mphindi|masekondi)|\b(an?|half an?) (hours?|hour|minutes?|mins?))\b/g;
  while ((m = rel.exec(t))) {
    const n = m[1] ? parseFloat(m[1]) : /half/.test(m[3]) ? 0.5 : 1, u = m[2] || m[4];
    if (/^h|ola|hour/.test(u)) ms += n * 3600000; else if (/^m(?!aso)|mphindi|min/.test(u)) ms += n * 60000; else ms += n * 1000; found = true;
  }
  const rel2 = /(mphindi|maola|masekondi) (\d+)/g;                          // Chichewa order: "mphindi 5" = 5 minutes
  while (!found && (m = rel2.exec(t))) { ms += parseInt(m[2], 10) * (m[1] === 'maola' ? 3600000 : m[1] === 'mphindi' ? 60000 : 1000); found = true; }
  if (found) return new Date(Date.now() + ms);
  m = t.match(/\b(?:at |for |by )?(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)?\b/);
  if (m && (m[2] || m[3] || /\b(at|for|by)\b/.test(t))) {
    let h = parseInt(m[1], 10), mi = parseInt(m[2] || '0', 10); const ap = (m[3] || '').replace(/\./g, '');
    if (ap === 'pm' && h < 12) h += 12; if (ap === 'am' && h === 12) h = 0; if (h > 23 || mi > 59) return null;
    const d = new Date(); d.setHours(h, mi, 0, 0); if (d <= new Date()) d.setDate(d.getDate() + 1); return d;
  }
  return null;
}
function addAlarm(when, label, kind) {
  const list = alarms(); const a = {id: Date.now() + Math.floor(Math.random() * 999), when: when.getTime(), label: label || (kind === 'timer' ? 'Timer' : 'Alarm'), done: false, kind: kind || 'alarm'};
  list.push(a); saveAlarms(list); renderAlarms(); return a;
}
const whenText = ms => { const d = new Date(ms), today = new Date(); const same = d.toDateString() === today.toDateString(); return (same ? 'today' : d.toLocaleDateString('en-GB', {weekday: 'short', day: 'numeric', month: 'short'})) + ' at ' + d.toLocaleTimeString('en-GB', {hour: '2-digit', minute: '2-digit'}); };
const leftText = ms => { const s = Math.max(0, Math.round((ms - Date.now()) / 1000)); return s >= 3600 ? Math.floor(s / 3600) + ' h ' + Math.floor(s % 3600 / 60) + ' min' : s >= 60 ? Math.floor(s / 60) + ' min ' + (s % 60) + ' s' : s + ' s'; };
function clockIntent(a) {                    // Android: hand the alarm to the phone's own clock app, so it also rings when this page is closed
  const d = new Date(a.when);
  return 'intent://#Intent;action=android.intent.action.SET_ALARM;i.android.intent.extra.alarm.HOUR=' + d.getHours() + ';i.android.intent.extra.alarm.MINUTES=' + d.getMinutes() + ';S.android.intent.extra.alarm.MESSAGE=' + encodeURIComponent(a.label) + ';B.android.intent.extra.alarm.SKIP_UI=false;end';
}

/* ---------- ringing ---------- */
function beepLoop() {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const beep = () => { const o = audioCtx.createOscillator(), g = audioCtx.createGain(); o.type = 'square'; o.frequency.value = 880; g.gain.value = 0.15; o.connect(g); g.connect(audioCtx.destination); o.start(); o.stop(audioCtx.currentTime + 0.25); };
    beep(); ringTimer = setInterval(() => { beep(); setTimeout(beep, 350); if (navigator.vibrate) navigator.vibrate([300, 150, 300]); }, 1500);
  } catch (e) { /* no sound available */ }
}
function ring(a) {
  ringing = a; let box = $('ringBox');
  if (!box) { box = document.createElement('div'); box.id = 'ringBox'; box.className = 'ringbox'; document.body.appendChild(box); }
  box.innerHTML = `<div class="ringcard"><div style="font-size:46px">⏰</div><h2>${YH.html(a.label)}</h2><p>${whenText(a.when)}</p><div class="row" style="justify-content:center"><button class="btn red" id="ringStop">STOP</button><button class="btn go" id="ringSnooze">SNOOZE 5 MIN</button></div></div>`;
  box.classList.add('on'); beepLoop();
  $('ringStop').onclick = () => stopRing(false); $('ringSnooze').onclick = () => stopRing(true);
  try { if ('Notification' in window && Notification.permission === 'granted') navigator.serviceWorker.ready.then(r => r.showNotification('Yeoh Holla AI - ' + a.label, {body: whenText(a.when), vibrate: [300, 150, 300], tag: 'yh-alarm'})); } catch (e) { /* ignore */ }
  try { speak(a.label + '. ' + a.label); } catch (e) { /* ignore */ }
}
function stopRing(snooze) {
  clearInterval(ringTimer); ringTimer = null; const box = $('ringBox'); if (box) box.classList.remove('on'); if (navigator.vibrate) navigator.vibrate(0);
  if (ringing && snooze) addAlarm(new Date(Date.now() + 300000), ringing.label + ' (snoozed)', 'alarm');
  ringing = null; renderAlarms();
}
setInterval(() => {
  const list = alarms(); let changed = false;
  for (const a of list) if (!a.done && a.when <= Date.now() && !ringing) { a.done = true; changed = true; ring(a); }
  if (changed) { saveAlarms(list); if (current === 'alarms') renderAlarms(); }
  if (current === 'alarms') document.querySelectorAll('[data-left]').forEach(el => { el.textContent = leftText(+el.dataset.left); });
}, 1000);

/* ---------- the Alarms page ---------- */
function buildAlarms() {
  YH.makePage('alarms', `<div class="h3">Alarms and timers</div>
  <div class="card"><h3>New</h3><div class="row"><input type="time" id="alTime" style="flex:1;min-width:120px"><input type="text" id="alLabel" placeholder="Label (optional)" style="flex:2;min-width:140px"></div>
  <div class="row" style="margin-top:8px"><button class="btn p" id="alAdd">SET ALARM</button><button class="chip" data-t="5">5 MIN</button><button class="chip" data-t="10">10 MIN</button><button class="chip" data-t="30">30 MIN</button><button class="chip" data-t="60">1 HOUR</button></div>
  <div class="small muted" style="margin-top:8px">You can also say: "set an alarm in 2 minutes", "set a timer for 10 minutes", "uike alarm mu mphindi zisanu".</div></div>
  <div id="alList"></div>
  <div class="card"><div class="row"><button class="btn" id="alNotif">ALLOW NOTIFICATIONS</button><button class="btn red" id="alClear">CANCEL ALL</button></div><div class="small muted" style="margin-top:8px">Alarms ring while the app is open or in the background. To ring when the phone is locked, press ADD TO PHONE CLOCK on an alarm.</div></div>`);
  $('alAdd').onclick = () => { const v = $('alTime').value; if (!v) { toast('Choose a time first.'); return; } const [h, m] = v.split(':').map(Number), d = new Date(); d.setHours(h, m, 0, 0); if (d <= new Date()) d.setDate(d.getDate() + 1); addAlarm(d, $('alLabel').value.trim() || 'Alarm', 'alarm'); $('alLabel').value = ''; toast('Alarm set for ' + whenText(d.getTime())); };
  document.querySelectorAll('#p-alarms [data-t]').forEach(b => b.onclick = () => { addAlarm(new Date(Date.now() + +b.dataset.t * 60000), b.textContent + ' timer', 'timer'); });
  $('alNotif').onclick = async () => { try { const r = await Notification.requestPermission(); toast(r === 'granted' ? 'Notifications are allowed.' : 'Notifications are blocked.'); } catch (e) { toast('This browser cannot show notifications.'); } };
  $('alClear').onclick = () => { if (confirm('Cancel all alarms?')) { saveAlarms([]); renderAlarms(); } };
  SHOW.alarms = renderAlarms;
}
function renderAlarms() {
  const box = $('alList'); if (!box) return; const list = alarms().filter(a => !a.done).sort((a, b) => a.when - b.when), past = alarms().filter(a => a.done).slice(-5).reverse();
  box.innerHTML = (list.length ? list : []).map(a => `<div class="card"><div class="row"><div style="flex:1"><b>${YH.html(a.label)}</b><div class="small muted">${whenText(a.when)} &middot; in <span data-left="${a.when}">${leftText(a.when)}</span></div></div><button class="btn red mini" data-x="${a.id}">DELETE</button></div>
    ${/android/i.test(navigator.userAgent) ? `<a class="btn mini" style="margin-top:8px" href="${clockIntent(a)}">ADD TO PHONE CLOCK</a>` : ''}</div>`).join('') || '<div class="card muted">No alarms. Set one above or say "set an alarm in 2 minutes".</div>';
  if (past.length) box.innerHTML += '<div class="h3" style="margin-top:6px">Rang already</div>' + past.map(a => `<div class="small muted" style="margin-bottom:4px">${YH.html(a.label)} - ${whenText(a.when)}</div>`).join('');
  box.querySelectorAll('[data-x]').forEach(b => b.onclick = () => { saveAlarms(alarms().filter(a => a.id !== +b.dataset.x)); renderAlarms(); });
}
YH.commands.push(async (raw, t) => {
  if (/^(show|list|what are|see)( me)?( all)?( my| the)? (alarms|timers|reminders)$|^my alarms$/.test(t)) {
    const l = alarms().filter(a => !a.done); YH.say(l.length ? 'Your alarms, ' + addressWord() + ':\n' + l.map(a => '- ' + a.label + ': ' + whenText(a.when)).join('\n') : 'You have no alarms, ' + addressWord() + '.'); return true;
  }
  if (/^(cancel|delete|remove|clear|stop)( all| every)?( my| the)? (alarms|timers|reminders)$|^cancel all$/.test(t)) { const n = alarms().filter(a => !a.done).length; saveAlarms([]); renderAlarms(); YH.say(n ? 'Done, ' + addressWord() + '. I cancelled ' + n + ' alarm(s).' : 'You have no alarms to cancel.'); return true; }
  let m = t.match(/^(?:please )?(?:remind me|reminder)\s+(.*?)\s+(?:to|that|about)\s+(.+)$/) || t.match(/^(?:please )?remind me to\s+(.+?)\s+((?:in|at|after|by)\s+.+)$/);
  let label = '', whenPart = '';
  if (m) { if (/^(in|at|after|by)\b/.test(m[2])) { label = m[1]; whenPart = m[2]; } else { whenPart = m[1]; label = m[2]; } }
  const isSet = /^(?:please )?(?:set|make|start|create|add|uike|ikani|ika|wake me)\b|\b(alarm|timer|alamu)\b/.test(t);
  if (!label && !isSet) return false;
  const d = parseWhen(whenPart || t); if (!d) { if (isSet || label) { YH.say('For what time, ' + addressWord() + '? For example: "set an alarm in 10 minutes" or "set an alarm for 6:30 am".'); return true; } return false; }
  const kind = /timer/.test(t) ? 'timer' : 'alarm'; const a = addAlarm(d, label ? label.replace(/\b(my|the)\b/g, '').trim() : (kind === 'timer' ? 'Timer' : 'Alarm'), kind);
  const secs = Math.round((d.getTime() - Date.now()) / 1000);
  YH.say(`${kind === 'timer' ? 'Timer' : 'Alarm'} set for ${secs < 3600 ? leftText(d.getTime()) + ' from now' : whenText(d.getTime())}${label ? ' (' + a.label + ')' : ''}, ${addressWord()}.`);
  try { if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission(); } catch (e) { /* ignore */ }
  return true;
});

/* ---------------------------------------------------------------- EVENTS */
const KINDS = {birthday: '🎂', wedding: '💍', anniversary: '💞', event: '📅'};
const events = () => LS.get('events', []);
const saveEvents = e => LS.set('events', e);
function nextDate(ev, now) {
  const [y, m, d] = ev.date.split('-').map(Number); const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let dt = new Date(ev.yearly ? now.getFullYear() : y, m - 1, d); if (ev.yearly && dt < today) dt = new Date(now.getFullYear() + 1, m - 1, d); return dt;
}
function daysLeft(ev) { const now = new Date(), t0 = new Date(now.getFullYear(), now.getMonth(), now.getDate()); return Math.round((nextDate(ev, now) - t0) / 86400000); }
function describeEv(ev) { const n = daysLeft(ev); return n === 0 ? 'TODAY' : n === 1 ? 'tomorrow' : n < 0 ? Math.abs(n) + ' days ago' : 'in ' + n + ' days'; }
let editEv = null;
function buildEvents() {
  YH.makePage('events', `<div class="h3">Events</div>
  <div class="card"><h3 id="evFormTitle">Add an event</h3>
   <label class="f" for="evKind">Kind</label><select id="evKind"><option value="birthday">Birthday</option><option value="wedding">Wedding</option><option value="anniversary">Anniversary</option><option value="event">Other event</option></select>
   <label class="f" for="evTitle">Name</label><input type="text" id="evTitle" placeholder="Happy Birthday Kate" autocomplete="off">
   <label class="f" for="evDate">Date</label><input type="date" id="evDate">
   <label class="f"><input type="checkbox" id="evYearly" checked> Repeat every year</label>
   <label class="f" for="evNote">Note (optional)</label><textarea id="evNote" placeholder="A message you want to remember"></textarea>
   <div class="row" style="margin-top:10px"><button class="btn p" id="evSave">SAVE</button><button class="btn" id="evNew">NEW</button></div></div><div id="evList"></div>`);
  $('evSave').onclick = () => {
    const title = $('evTitle').value.trim(), date = $('evDate').value; if (!title || !date) { toast('Type a name and choose a date.'); return; }
    const list = events(), rec = {id: editEv || Date.now(), kind: $('evKind').value, title, date, yearly: $('evYearly').checked, note: $('evNote').value.trim()};
    const i = list.findIndex(x => x.id === rec.id); if (i >= 0) list[i] = rec; else list.push(rec); saveEvents(list); editEv = null; $('evTitle').value = ''; $('evNote').value = ''; $('evFormTitle').textContent = 'Add an event'; renderEvents(); toast('Saved.');
  };
  $('evNew').onclick = () => { editEv = null; $('evTitle').value = ''; $('evNote').value = ''; $('evFormTitle').textContent = 'Add an event'; };
  SHOW.events = renderEvents;
}
function renderEvents() {
  const list = events().slice().sort((a, b) => daysLeft(a) - daysLeft(b));
  $('evList').innerHTML = list.length ? list.map(ev => `<div class="card"><div class="row"><div style="font-size:26px">${KINDS[ev.kind] || '📅'}</div><div style="flex:1"><b>${YH.html(ev.title)}</b><div class="small muted">${ev.date}${ev.yearly ? ' (every year)' : ''} &middot; <b style="color:${daysLeft(ev) === 0 ? '#FFB800' : 'inherit'}">${describeEv(ev)}</b></div>${ev.note ? `<div class="small" style="margin-top:4px">${YH.html(ev.note)}</div>` : ''}</div></div>
   <div class="row" style="margin-top:8px"><button class="btn mini" data-e="${ev.id}">EDIT</button><button class="btn red mini" data-x="${ev.id}">DELETE</button></div></div>`).join('') : '<div class="card muted">No events yet.</div>';
  $('evList').querySelectorAll('[data-e]').forEach(b => b.onclick = () => { const ev = events().find(x => x.id === +b.dataset.e); if (!ev) return; editEv = ev.id; $('evKind').value = ev.kind; $('evTitle').value = ev.title; $('evDate').value = ev.date; $('evYearly').checked = !!ev.yearly; $('evNote').value = ev.note || ''; $('evFormTitle').textContent = 'Edit this event'; $('p-events').scrollTop = 0; });
  $('evList').querySelectorAll('[data-x]').forEach(b => b.onclick = () => { if (confirm('Delete this event?')) { saveEvents(events().filter(x => x.id !== +b.dataset.x)); renderEvents(); } });
}
/* events that are today or tomorrow appear in the Home feed and as a chat greeting */
function eventsBanner() {
  const soon = events().filter(e => { const n = daysLeft(e); return n === 0 || n === 1; });
  const tips = $('tips'); if (!tips || !soon.length) return;
  tips.insertAdjacentHTML('afterbegin', soon.map(e => `<div class="tip"><i>${KINDS[e.kind] || '📅'}</i><span><b>${YH.html(e.title)}</b> - ${describeEv(e)}</span></div>`).join(''));
}
YH.commands.push(async (raw, t) => {
  if (/^(show|list|what are|see|open)( me)?( all)?( my| the| upcoming)? (events|birthdays|weddings|anniversaries)$|^(any )?(upcoming )?(events|birthdays) (soon|coming up)$/.test(t)) {
    const l = events().slice().sort((a, b) => daysLeft(a) - daysLeft(b)).slice(0, 6); YH.say(l.length ? 'Your next events, ' + addressWord() + ':\n' + l.map(e => '- ' + e.title + ': ' + describeEv(e)).join('\n') : 'You have no events yet, ' + addressWord() + '. Open More > Events to add one.'); return true;
  }
  return false;
});
function initAlarms() { buildAlarms(); buildEvents(); eventsBanner(); renderAlarms(); }
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initAlarms); else initAlarms();
