'use strict';
/* Yeoh Holla AI - PHONE: DEBATE. I take a side, you take the other, we argue, then I judge honestly and we reach common ground. */
(function () {
  const DEBATE = "You are a sharp, fair and honest debate partner for a student, rapper and technician. You argue the side you were given with the strongest real arguments, on any topic (politics, religion, society, music, school, technology), respectfully. Rules: answer the point he just made directly, add 1 or 2 new points for your side, use simple words and short sentences, 4 to 6 sentences, plain text, no markdown. Be honest: never invent statistics, studies or quotes. If something he said is correct, admit it in one short sentence and then explain why your side still matters. End with one short challenge question for him. Strong opinions are fine, insults are not.";
  const JUDGE = "You are an honest, impartial judge. You care about what is true and well supported, not about who sounded better. Plain text only, no markdown. Never invent facts and say clearly when something is uncertain.";
  let topic = '', mine = '', hist = [], on = false;
  const tr = () => hist.slice(-12).map(h => (h.who === 'me' ? 'USER: ' : 'AI: ') + h.text.slice(0, 1500)).join('\n');
  function add(text, who) { const d = document.createElement('div'); d.className = 'm ' + (who === 'me' ? 'u' : 'a'); d.textContent = text; $('dbMsgs').appendChild(d); $('dbMsgs').scrollTop = 1e9; return d; }
  function build() {
    YH.makePage('debate', `<div class="h3">Debate</div>
    <div class="card"><label class="f" for="dbTopic">Topic</label><input type="text" id="dbTopic" placeholder="School uniforms should be compulsory" autocomplete="off">
    <label class="f">Your side</label><div class="row"><button class="chip on" data-s="random">RANDOM</button><button class="chip" data-s="for">FOR</button><button class="chip" data-s="against">AGAINST</button><button class="btn p" id="dbStart" style="margin-left:auto">START</button></div></div>
    <div class="msgs" id="dbMsgs" style="min-height:120px;max-height:46vh;overflow:auto"></div>
    <div class="composer" id="dbComp" style="display:none"><input type="text" id="dbIn" placeholder="Make your point..." autocomplete="off" enterkeyhint="send"><button class="round send" id="dbSend" aria-label="Send"><svg class="i"><use href="#i-send"/></svg></button></div>
    <div class="row" style="margin-top:8px"><button class="btn go" id="dbEnd" style="display:none">CONCLUDE THE DEBATE</button><button class="btn" id="dbCopy" style="display:none">COPY</button></div>`);
    let side = 'random'; document.querySelectorAll('#p-debate [data-s]').forEach(b => b.onclick = () => { side = b.dataset.s; document.querySelectorAll('#p-debate [data-s]').forEach(x => x.classList.toggle('on', x === b)); });
    $('dbStart').onclick = () => start($('dbTopic').value.trim(), side);
    $('dbSend').onclick = point; $('dbIn').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); point(); } });
    $('dbEnd').onclick = conclude; $('dbCopy').onclick = () => copyText([...$('dbMsgs').children].map(m => m.textContent).join('\n\n'));
  }
  function start(t, side) {
    if (!t) { toast('Type the topic of the debate first.'); return; } topic = t; mine = side === 'random' ? (Math.random() < .5 ? 'for' : 'against') : side; hist = []; on = true; $('dbMsgs').innerHTML = '';
    const ai = mine === 'for' ? 'against' : 'for';
    add(`The motion: ${topic}.${side === 'random' ? ' I chose my side first, so you take ' + mine.toUpperCase() + '.' : ''} You argue ${mine.toUpperCase()} and I argue ${ai.toUpperCase()}. Raise your first point, ${addressWord()}. When you are ready for the verdict, press CONCLUDE.`, 'ai');
    $('dbComp').style.display = 'flex'; $('dbEnd').style.display = ''; $('dbCopy').style.display = ''; $('dbIn').focus();
  }
  async function point() {
    const text = $('dbIn').value.trim(); if (!text || !on || busy) return; $('dbIn').value = ''; add(text, 'me'); hist.push({who: 'me', text}); const box = add('...', 'ai'); const ai = mine === 'for' ? 'against' : 'for';
    try { const out = tidy(await askOnce(`Motion: ${topic}\nYour side (the AI): ${ai.toUpperCase()} the motion. The user's side: ${mine.toUpperCase()} the motion.\nDEBATE SO FAR:\n${tr()}\n\nWrite your next reply as the AI debater.`, DEBATE)); box.textContent = out; hist.push({who: 'ai', text: out}); speak(out); }
    catch (e) { box.textContent = explainError(e); }
  }
  async function conclude() {
    if (!on || !hist.length) { toast('Debate first, then conclude.'); return; } const box = add('Judging the debate...', 'ai'); const ai = mine === 'for' ? 'against' : 'for';
    try {
      const out = tidy(await askOnce(`Motion: ${topic}\nYour side (the AI): ${ai.toUpperCase()} the motion. The user's side: ${mine.toUpperCase()} the motion.\nDEBATE:\n${tr()}\n\nThe debate is over. Step out of your side and judge it honestly. Use exactly these headings, each on its own line: STRONGEST POINTS FOR / STRONGEST POINTS AGAINST / WHAT THE FACTS BEST SUPPORT / COMMON GROUND / CONCLUSION. Give 2 to 4 short sentences under each. Under WHAT THE FACTS BEST SUPPORT say which claims are well supported, which are uncertain and which were weak: do not just split the difference. COMMON GROUND is what both sides really agree on. CONCLUSION is one balanced position that both sides could accept. Speak directly to the person who debated and address them as ${addressWord()}. Never write the word 'user'.`, JUDGE));
      box.textContent = out; on = false; speak(out);
    } catch (e) { box.textContent = explainError(e); }
  }
  YH.commands.push(async (raw, t) => {
    let m = t.match(/^(?:start|begin|open|let'?s have|lets have|let us have|i want|i would like|can we have)(?: to have)?(?: a| the)? debate(?: (?:about|on|with me about|with me on|over))?(?: (.+))?$/);
    if (m) { go('debate'); if (m[1]) { setTimeout(() => { $('dbTopic').value = m[1]; }, 200); } YH.say('Opening the Debate page, ' + addressWord() + '.' + (m[1] ? ' The topic is: ' + m[1] + '. Choose your side and press START.' : ' Type a topic, choose your side and press START.')); return true; }
    if (/^(please )?(conclude|end|finish|wrap up)( the)? debate$/.test(t) && on) { go('debate'); conclude(); return true; }
    return false;
  });
  const init = () => build();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
