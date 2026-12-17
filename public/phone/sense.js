'use strict';
/* Yeoh Holla AI - CHAT SENSE (phone edition). The same brain-rules as the laptop version:
   understands when a message CLOSES the chat (thanks, bye, "I enjoyed talking to you"), is a small acknowledgement, or is a real question. */
(function () {
  const REQUEST = /\b(what|whats|who|whom|whose|when|where|which|why|how|can you|could you|would you|will you|do you|are you|is it|is there|tell me|explain|show|give|write|make|create|draw|open|play|set|start|stop|read|find|search|help|teach|list|translate|summari[sz]e|define|describe|calculate|remind|call|send|delete|clean|record|quiz|debate|continue|go on|more|another|next|again|but|however|also|and then|one more|please)\b/;
  const CHICHEWA = /\b(zikomo|ndathokoza|tionana|zabho|zabwino|muli bwanji|moni|bwanji|kwambiri|ndiyamika|chonde|inde|ayi)\b/;
  const CLOSING = /\b(thanks? (a lot |so much |very much )?for (your|the) (time|help|company|chat|talk|assistance|support)|(i )?(really )?enjoyed (talking|chatting|speaking)|enjoyed (our|the) (talk|chat|conversation)|(have|had) a (good|great|nice|lovely|blessed|wonderful) (day|night|evening|morning|afternoon|weekend|one)|good ?bye|bye( bye)?|see (you|ya)( later| soon| tomorrow)?|talk (to you )?(later|soon|tomorrow)|catch you later|until next time|that('s| is| will be) (all|it)( for now)?|(i am|im|i m) (done|finished|leaving|going)( now| for now)?|(i )?(have|got) to go|gotta go|i must go|we are done|that is everything|nothing else|no more questions|good ?night|sleep well|take care|stay blessed|ndathokoza|tionana|usiku wabwino|ndikupita|pitirizani bwino)\b/;
  const THANKS = /\b(thanks?|thank you|thank u|thx|cheers|much appreciated|i appreciate( it| that| you)?|appreciated|well done|good job|great job|zikomo|ndathokoza|ndiyamika)\b/;
  const ACK = /^(ok(ay)?|k|kk|alright|all right|cool|nice|great|good|fine|sure|yes|yeah|yep|yup|no|nope|nah|hmm+|mm+|aha|i see|got it|understood|noted|fair enough|makes sense|perfect|awesome|wow|lol|haha+|right|exactly|true|all (is |are )?(well|good|fine|great)( (bro|man|sir|boss|dude|chief))?|(i am|im|i m) (good|fine|great|well|okay|ok|alright)( (bro|man|sir|boss))?|no (problem|worries)|never ?mind|forget it|it is fine|its fine|that is fine|that's fine|good to know|thats good|that is good|nice one|zabwino|zabho|inde|chabwino)$/;
  const ACK_WORDS = new Set('ok okay k kk alright all right cool nice great good fine sure yes yeah yep yup no nope nah hmm mm aha i see got it understood noted fair enough makes sense perfect awesome wow lol haha right exactly true well bro man sir boss dude chief zabwino zabho inde chabwino oh ah ooh'.split(' '));
  const NAME = /\b(yeoh holla ai|yeoh holla|jarvis|bro|man|boss|chief|dude|my friend|buddy|sir|please|pls)\b/g;
  const CHIT = /\b(how are you|how r u|how are u|hows it going|how is it going|how's it going|whats up|what's up|wassup|who are you|what is your name|how was your|are you (ok|okay|good|there|sleeping|real|alive)|i am (good|fine|well|okay)|im (good|fine|well|okay)|doing (good|well|fine)|how is your (day|night)|how was (your|the) (day|night)|nice to meet you|good (morning|afternoon|evening)|hello|hi there|hey there)\b/;
  const NOTE_ASK = /\b(my (notes?|cv|resume|files?|documents?|lessons?|lecture|school|course|class)|knowledge folder|in my (notes|files|documents)|from my (notes|files|documents|cv)|according to (my|the) (notes|files|document)|read (my|the) (notes|cv|file|document)|the (document|pdf|file|note|chapter|slides?|lecture))\b/;
  const norm = t => String(t || '').toLowerCase().replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim();
  const strip = (t, rx) => t.replace(new RegExp(rx.source, 'g'), ' ').replace(NAME, ' ').replace(/\b(a|an|the|you|your|to|for|so|very|much|now|then|as|of|well|just|and|i|me|my|we|it|is|am|are|was|that|this|today|again|too|also)\b/g, ' ').split(/\s+/).filter(Boolean);
  function kind(text) {
    const t = norm(text); if (!t || t.split(' ').length > 22) return '';
    const plain = t.replace(NAME, ' ').replace(/\s+/g, ' ').trim(); if (!plain) return '';
    if (ACK.test(plain)) return 'ack';
    const ws = plain.split(' '); if (ws.length <= 4 && ws.every(w => ACK_WORDS.has(w))) return 'ack';
    const asked = /\?/.test(String(text)) || REQUEST.test(plain);
    if (CLOSING.test(plain)) { const rest = strip(strip(plain, CLOSING).join(' '), THANKS); return (asked && rest.length > 2) ? '' : 'closing'; }
    if (THANKS.test(plain)) { const rest = strip(plain, THANKS); if (asked && rest.length > 1) return ''; if (rest.length <= 3) return 'thanks'; }
    return '';
  }
  const pick = a => a[Math.floor(Math.random() * a.length)];
  function reply(text, who) {
    const k = kind(text); if (!k) return ''; const t = norm(text), ny = CHICHEWA.test(t); who = who || 'friend';
    const h = new Date().getHours(), part = h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening';
    if (k === 'closing') {
      if (ny) return pick([`Zikomo kwambiri, ${who}. Ndakondwa kuyankhula nanu. Mukandifuna ndili pano.`, `Zabwino, ${who}. Tionana pambuyo. Khalani ndi tsiku labwino.`]);
      if (/good ?night|sleep well/.test(t)) return pick([`Good night, ${who}. Sleep well, and I'll be here tomorrow.`, `Sleep well, ${who}. Good night.`]);
      if (/enjoyed|thanks? .*time|chat|talk/.test(t)) return pick([`It was a pleasure talking with you too, ${who}. I'm here whenever you need me.`, `I enjoyed it as well, ${who}. Call me anytime.`]);
      if (/good ?bye|bye|see (you|ya)|talk|later|go|leaving|done|finished|that/.test(t)) return pick([`Goodbye, ${who}. I'll be here when you need me.`, `See you later, ${who}. Take care.`, `Alright, ${who}. Have a good ${part}.`]);
      return pick([`You too, ${who}. Have a good ${part}.`, `Thank you, ${who}. Enjoy the rest of your ${part}.`]);
    }
    if (k === 'thanks') return ny ? pick([`Palibe vuto, ${who}.`, `Zili bwino, ${who}. Ndili pano mukandifuna.`]) : pick([`You're welcome, ${who}.`, `Anytime, ${who}.`, `My pleasure, ${who}.`, `Glad to help, ${who}.`]);
    if (ny) return pick([`Zabwino, ${who}.`, `Chabwino, ${who}. Ndili pano mukandifuna.`]);
    if (/\b(well|good|fine|great|okay|ok|alright)\b/.test(t) && /\b(i am|im|i m|all)\b/.test(t)) return pick([`Glad to hear it, ${who}. I'm here if you need anything.`, `Good to hear, ${who}.`]);
    return pick([`Alright, ${who}.`, `Got it, ${who}.`, `Okay, ${who}. Tell me whenever you need something.`]);
  }
  const wantsNotes = text => { const t = norm(text); if (!t || kind(text) || CHIT.test(t)) return false; return NOTE_ASK.test(t) || t.split(' ').length >= 5; };
  const GUARD = "\n\n(Conversation rules: answer ONLY what the person just wrote. If the message is only thanks, a goodbye or a small remark, reply in one short, warm sentence and stop. Never add summaries, briefings, notes, lists or unrelated topics.)";
  window.YH_SENSE = {kind, reply, wantsNotes, GUARD};
})();
