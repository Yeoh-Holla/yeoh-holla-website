'use strict';
/* Yeoh Holla AI - PHONE: open apps, call, message, maps, and play music or videos (on the phone or online).
   A web app cannot see the list of apps on a phone, but it CAN ask Android to open the common ones, and open links, calls and messages.
   (Opening apps works from the typed command or the voice command; the phone may ask you to confirm.) */
(function () {
  const ANDROID = /android/i.test(navigator.userAgent);
  const APPS = {
    whatsapp: {pkg: 'com.whatsapp', web: 'https://web.whatsapp.com/'}, 'whatsapp business': {pkg: 'com.whatsapp.w4b', web: 'https://web.whatsapp.com/'},
    youtube: {pkg: 'com.google.android.youtube', web: 'https://m.youtube.com/'}, gmail: {pkg: 'com.google.android.gm', web: 'https://mail.google.com/'},
    maps: {pkg: 'com.google.android.apps.maps', web: 'https://maps.google.com/'}, 'google maps': {pkg: 'com.google.android.apps.maps', web: 'https://maps.google.com/'},
    facebook: {pkg: 'com.facebook.katana', web: 'https://m.facebook.com/'}, messenger: {pkg: 'com.facebook.orca', web: 'https://www.messenger.com/'},
    instagram: {pkg: 'com.instagram.android', web: 'https://www.instagram.com/'}, tiktok: {pkg: 'com.zhiliaoapp.musically', web: 'https://www.tiktok.com/'},
    telegram: {pkg: 'org.telegram.messenger', web: 'https://web.telegram.org/'}, twitter: {pkg: 'com.twitter.android', web: 'https://x.com/'}, x: {pkg: 'com.twitter.android', web: 'https://x.com/'},
    spotify: {pkg: 'com.spotify.music', web: 'https://open.spotify.com/'}, chrome: {pkg: 'com.android.chrome', web: 'https://www.google.com/'}, google: {pkg: 'com.google.android.googlequicksearchbox', web: 'https://www.google.com/'},
    camera: {action: 'android.media.action.IMAGE_CAPTURE'}, calculator: {pkg: 'com.google.android.calculator', web: ''}, clock: {action: 'android.intent.action.SHOW_ALARMS'},
    calendar: {pkg: 'com.google.android.calendar', web: 'https://calendar.google.com/'}, photos: {pkg: 'com.google.android.apps.photos', web: 'https://photos.google.com/'},
    drive: {pkg: 'com.google.android.apps.docs', web: 'https://drive.google.com/'}, 'play store': {pkg: 'com.android.vending', web: 'https://play.google.com/'},
    airtel: {pkg: 'com.airtel.money', web: ''}, mpamba: {pkg: 'com.tnm.mpamba', web: ''}, settings: {action: 'android.settings.SETTINGS'}};
  function launch(name) {
    const a = APPS[name]; if (!a) return false;
    if (ANDROID) {
      const fb = a.web ? ';S.browser_fallback_url=' + encodeURIComponent(a.web) : '';
      location.href = a.action ? 'intent:#Intent;action=' + a.action + fb + ';end' : 'intent:#Intent;action=android.intent.action.MAIN;category=android.intent.category.LAUNCHER;package=' + a.pkg + fb + ';end';
    } else if (a.web) window.open(a.web, '_blank');
    else return false;
    return true;
  }
  const Q = s => encodeURIComponent(s);
  const go2 = url => { location.href = url; };
  YH.commands.push(async (raw, t) => {
    let m;
    // --- open an app or a website
    if ((m = t.match(/^(?:please )?(?:open|launch|start|run|go to)(?: the| my)? (.+?)(?: app| application)?$/))) {
      const name = m[1].trim();
      if (APPS[name]) { YH.say('Opening ' + name.replace(/\b\w/g, c => c.toUpperCase()) + ', ' + addressWord() + '.'); setTimeout(() => launch(name), 400); return true; }
      if (/^(www\.)?[a-z0-9-]+(\.[a-z0-9-]+)*\.(com|org|net|io|mw|co|app|dev|edu|gov|info|me|tv|ai)(\/\S*)?$/.test(name)) { YH.say('Opening ' + name + ', ' + addressWord() + '.'); setTimeout(() => window.open('https://' + name.replace(/^https?:\/\//, ''), '_blank'), 400); return true; }
    }
    // --- call, sms, whatsapp, email, directions
    if ((m = raw.trim().match(/^(?:please )?(?:call|phone|dial|ring)\s+([+\d][\d\s-]{5,})$/i))) { const n = m[1].replace(/[\s-]/g, ''); YH.say('Calling ' + n + ', ' + addressWord() + '.'); setTimeout(() => go2('tel:' + n), 400); return true; }
    if ((m = raw.trim().match(/^(?:please )?(?:sms|text|send (?:an )?sms to)\s+([+\d][\d\s-]{5,})\s+(?:saying|say|that says|message)?\s*(.*)$/i))) { const n = m[1].replace(/[\s-]/g, ''); YH.say('Opening your messages for ' + n + ', ' + addressWord() + '.'); setTimeout(() => go2('sms:' + n + (m[2] ? '?body=' + Q(m[2]) : '')), 400); return true; }
    if ((m = raw.trim().match(/^(?:please )?whats?app\s+([+\d][\d\s-]{5,})\s*(.*)$/i))) { const n = m[1].replace(/[\s+-]/g, ''); YH.say('Opening WhatsApp for ' + n + ', ' + addressWord() + '.'); setTimeout(() => go2('https://wa.me/' + n + (m[2] ? '?text=' + Q(m[2]) : '')), 400); return true; }
    if ((m = raw.trim().match(/^(?:please )?(?:email|mail|send (?:an )?email to)\s+([^\s@]+@[^\s@]+\.[^\s@]+)\s*(.*)$/i))) { YH.say('Opening your email for ' + m[1] + ', ' + addressWord() + '.'); setTimeout(() => go2('mailto:' + m[1] + (m[2] ? '?subject=' + Q(m[2]) : '')), 400); return true; }
    if ((m = t.match(/^(?:please )?(?:directions? to|navigate to|take me to|how do i get to|route to) (.+)$/)) && !YH.openPage(t)) { YH.say('Opening directions to ' + m[1] + ', ' + addressWord() + '.'); setTimeout(() => window.open('https://www.google.com/maps/dir/?api=1&destination=' + Q(m[1]), '_blank'), 400); return true; }
    if ((m = t.match(/^(?:please )?(?:where is|show me|find)(?: me)? (.+?) on (?:the )?(?:map|maps)$/))) { setTimeout(() => window.open('https://www.google.com/maps/search/' + Q(m[1]), '_blank'), 300); YH.say('Showing ' + m[1] + ' on the map, ' + addressWord() + '.'); return true; }
    // --- search the web
    if ((m = t.match(/^(?:please )?(?:google|search(?: the web)?(?: for)?|look up) (.+)$/))) { YH.say('Searching for ' + m[1] + ', ' + addressWord() + '.'); setTimeout(() => window.open('https://www.google.com/search?q=' + Q(m[1]), '_blank'), 400); return true; }
    // --- play music or a video: a file on this phone first (files.js handles that), then online
    if ((m = t.match(/^(?:please )?play (.+?)(?: (?:on|in) youtube| online)?$/)) && !/^(a |the )?(game|quiz)/.test(m[1])) {
      const what = m[1].trim(); if (!what || what.length < 2) return false;
      YH.say('Playing "' + what + '" on YouTube, ' + addressWord() + '. (Say "open file ' + what + '" to play a file stored in the app.)');
      setTimeout(() => { if (ANDROID) go2('intent://www.youtube.com/results?search_query=' + Q(what) + '#Intent;scheme=https;package=com.google.android.youtube;S.browser_fallback_url=' + Q('https://m.youtube.com/results?search_query=' + what) + ';end'); else window.open('https://www.youtube.com/results?search_query=' + Q(what), '_blank'); }, 500);
      return true;
    }
    return false;
  });

  /* ---------- the big TALK button: press, speak, and I answer (by voice too when the reply mode allows) ---------- */
  function talk() { go('chat'); try { micToggle(); } catch (e) { toast('Voice needs Chrome on Android.'); } }
  const wire = () => {
    ['talkBtn', 'talkHome'].forEach(id => { const b = $(id); if (b) b.onclick = talk; });
    setInterval(() => { document.querySelectorAll('.talk').forEach(b => b.classList.toggle('live', !!rec)); }, 300);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire); else wire();
})();
