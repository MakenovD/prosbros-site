/* ProsBros landing analytics (PostHog). One script for every page of prosbros.app, all languages.
 * Load it in <head> WITHOUT defer/async: inline scripts after it may call posthog.* right away.
 *
 * - Replays: every input masked; e-mails, phone numbers and .ph-sensitive elements masked.
 * - Traffic source on every event (traffic_source, first_traffic_source); first touch kept in cookie pb_ft
 *   (shared with the app on .prosbros.app, read by the server at signup).
 * - Links into the app carry utm_*, ref, lr (referrer host), lp (landing language) and, on click, ph_did / ph_sid.
 * - landing_cta_clicked (sendBeacon), landing_language_switched, referral_landing_viewed.
 * - ?pb_internal=1 marks this browser as ours (=0 undoes). ?preview=1 and /before/ pages send nothing.
 * - Never send names, e-mails, phones or anything typed into a form.
 */
(function () {
  'use strict';
  var KEY = 'phc_qAn2hvdsVW6jbmNr34Cai64jjH8Tg7cp7eCmxoNk42ak';
  // TODO(proxy): GitHub Pages cannot proxy. When prosbros.app is served by our server, switch to '/ingest'
  // (the app already has the /ingest → PostHog proxy) so ad blockers stop dropping landing events.
  var API_HOST = 'https://us.i.posthog.com';
  var APP_HOSTS = /^(staging\.prosbros\.app|app\.prosbros\.app)$/;
  var me = document.currentScript;
  var VARIANT = (me && me.getAttribute('data-variant')) || '';
  var LANG = (document.documentElement.lang || 'en').slice(0, 5);
  var PARENT = /(^|\.)prosbros\.app$/.test(location.hostname) ? '; domain=.prosbros.app' : '';
  var SECURE = location.protocol === 'https:' ? '; secure' : '';
  var PREVIEW = /[?&]preview=1(&|$)/.test(location.search) || /^\/before\//.test(location.pathname);

  if (PREVIEW) {
    var noop = function () {};
    window.posthog = { capture: noop, register: noop, register_once: noop, unregister: noop, identify: noop, init: noop, reset: noop,
      get_distinct_id: function () { return ''; }, get_session_id: function () { return ''; } };
    return;
  }

  // TRAFFIC-SOURCE:BEGIN
  var PB_PARTNERS = ['eduard'];
  function classifySource(input) {
    var low = function (v) { return String(v || '').toLowerCase().trim().slice(0, 100); };
    var s = low(input && input.s), m = low(input && input.m), ref = low(input && input.ref), r = low(input && input.r).replace(/^www\./, '');
    var has = function (v, list) { for (var i = 0; i < list.length; i++) { if (v === list[i] || v.slice(-(list[i].length + 1)) === '.' + list[i] || v.indexOf(list[i] + '.') === 0) return list[i]; } return ''; };
    var AI = [['chatgpt.com', 'ai_chatgpt'], ['chat.openai.com', 'ai_chatgpt'], ['openai', 'ai_chatgpt'], ['chatgpt', 'ai_chatgpt'],
      ['claude.ai', 'ai_claude'], ['claude', 'ai_claude'], ['anthropic.com', 'ai_claude'],
      ['perplexity.ai', 'ai_perplexity'], ['perplexity', 'ai_perplexity'],
      ['gemini.google.com', 'ai_gemini'], ['gemini', 'ai_gemini'], ['bard.google.com', 'ai_gemini'],
      ['copilot.microsoft.com', 'ai_other'], ['you.com', 'ai_other'], ['phind.com', 'ai_other'], ['grok.com', 'ai_other'], ['deepseek.com', 'ai_other'], ['meta.ai', 'ai_other']];
    var SOCIAL = ['facebook.com', 'fb.com', 'm.facebook.com', 'l.facebook.com', 'lm.facebook.com', 'facebook', 'fb', 'instagram.com', 'instagram', 'ig',
      't.co', 'twitter.com', 'x.com', 'twitter', 'linkedin.com', 'lnkd.in', 'linkedin', 'reddit.com', 'reddit', 'youtube.com', 'youtu.be', 'youtube',
      'tiktok.com', 'tiktok', 'threads.net', 'threads.com', 'threads', 'nextdoor.com', 'nextdoor', 'pinterest.com', 'pinterest', 't.me', 'telegram', 'whatsapp.com', 'wa.me', 'whatsapp'];
    var SEARCH = ['google', 'bing.com', 'bing', 'duckduckgo.com', 'duckduckgo', 'search.yahoo.com', 'yahoo.com', 'yahoo', 'yandex.ru', 'yandex.com', 'yandex', 'ecosia.org', 'search.brave.com', 'baidu.com'];
    var host = function (v) { return v.replace(/^www\./, ''); };
    if (ref) return { source: 'partner', detail: PB_PARTNERS.indexOf(ref) >= 0 ? ref : 'ref_link' };
    if (/^(cpc|ppc|paid|paidsocial|paid_social|paid-social|display|ads?|cpm|retargeting)$/.test(m)) return { source: 'ads', detail: s || r || m };
    var i;
    for (i = 0; i < AI.length; i++) { if (s && (s === AI[i][0] || has(host(s), [AI[i][0]]))) return { source: AI[i][1], detail: host(s) }; }
    for (i = 0; i < AI.length; i++) { if (r && AI[i][0].indexOf('.') > 0 && has(r, [AI[i][0]])) return { source: AI[i][1], detail: r }; }
    if (m === 'email' || m === 'newsletter' || /^(email|newsletter|resend|mail)$/.test(s)) return { source: 'email', detail: s || m };
    if (s && has(host(s), SOCIAL)) return { source: 'social', detail: host(s) };
    if (r && has(r, SOCIAL)) return { source: 'social', detail: r };
    if (s && (has(host(s), SEARCH) || /^google\./.test(host(s)))) return { source: 'search', detail: host(s) };
    if (r && (has(r, SEARCH) || /(^|\.)google\.[a-z.]+$/.test(r))) return { source: 'search', detail: r };
    if ((s && has(host(s), ['thumbtack.com', 'thumbtack'])) || (r && has(r, ['thumbtack.com']))) return { source: 'thumbtack', detail: s ? host(s) : r };
    if (s) return { source: 'campaign', detail: s };
    if (r) return { source: 'referral', detail: r };
    return { source: 'direct', detail: '' };
  }
  // TRAFFIC-SOURCE:END

  // URL-SCRUB:BEGIN
  var KEEP_PARAMS = /^(utm_(source|medium|campaign|content|term)|lang)$/;
  var URL_PROPS = ['$current_url', '$referrer', '$initial_referrer', '$initial_current_url', '$session_entry_url', '$session_entry_referrer'];
  // Our own URLs lose every query parameter except utm_* and lang (no login tokens, codes or ids leave the browser).
  function cleanUrl(url, ownHost) {
    if (typeof url !== 'string' || (url.indexOf('?') < 0 && url.indexOf('#') < 0)) return url;
    try {
      var u = new URL(url);
      if (!/(^|\.)prosbros\.app$/.test(u.hostname) && !(ownHost && u.hostname === ownHost)) return url;
      var keep = new URLSearchParams();
      u.searchParams.forEach(function (v, k) { if (KEEP_PARAMS.test(k)) keep.append(k, v); });
      var qs = keep.toString();
      return u.origin + u.pathname + (qs ? '?' + qs : '');
    } catch (e) { return url.split(/[?#]/)[0]; }
  }
  function scrubEvent(ev, ownHost) {
    if (!ev) return ev;
    var fix = function (o) {
      if (!o || typeof o !== 'object') return;
      for (var i = 0; i < URL_PROPS.length; i++) if (typeof o[URL_PROPS[i]] === 'string') o[URL_PROPS[i]] = cleanUrl(o[URL_PROPS[i]], ownHost);
    };
    fix(ev.properties); fix(ev.$set); fix(ev.$set_once);
    if (ev.properties) { fix(ev.properties.$set); fix(ev.properties.$set_once); }
    return ev;
  }
  // URL-SCRUB:END

  var EMAIL = /[\w.+-]+@[\w-]+\.[\w.-]+/;
  var PHONE = /\+?\d[\d\s().-]{8,}\d/;
  function maskText(text, el) {
    var t = String(text || '');
    var node = el && (el.nodeType === 1 ? el : el.parentElement);
    var marked = false;
    try { marked = !!(node && node.closest && node.closest('.ph-sensitive, .ph-mask, .ph-no-capture, [data-ph-mask]')); } catch (e) { marked = true; }
    return marked || EMAIL.test(t) || PHONE.test(t) ? t.replace(/\S/g, '*') : t;
  }

  var q;
  try { q = new URLSearchParams(location.search); } catch (e) { q = { get: function () { return null; } }; }
  var store = function (k, v) { try { if (v === null) localStorage.removeItem(k); else if (v !== undefined) localStorage.setItem(k, v); return localStorage.getItem(k); } catch (e) { return null; } };

  // Our own browsers.
  var flag = q.get('pb_internal');
  if (flag === '1') { store('pb_internal', '1'); document.cookie = 'pb_internal=1; path=/; max-age=31536000; samesite=lax' + PARENT + SECURE; }
  if (flag === '0') { store('pb_internal', null); document.cookie = 'pb_internal=; path=/; max-age=0; samesite=lax' + PARENT + SECURE; }
  var internal = store('pb_internal') === '1' || /(?:^|;\s*)pb_internal=1(?:;|$)/.test(document.cookie);

  // Referral code: remembered 30 days on this device (the page script also keeps it in localStorage pb_ref).
  var refUrl = (q.get('ref') || '').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 32);
  if (refUrl) { store('pb_ref', refUrl); store('pb_ref_at', String(Date.now())); }
  var refAt = Number(store('pb_ref_at') || 0);
  var ref = refUrl || (Date.now() - refAt < 30 * 864e5 ? (store('pb_ref') || '') : '');

  var refHost = '';
  try { refHost = document.referrer ? new URL(document.referrer).hostname.toLowerCase() : ''; } catch (e) { refHost = ''; }
  if (/(^|\.)prosbros\.app$/.test(refHost)) refHost = '';
  var src = { s: q.get('utm_source') || '', m: q.get('utm_medium') || '', ref: refUrl, r: refHost };
  var visit = classifySource(src);

  // Official PostHog loader stub.
  !function(t,e){var o,n,p,r;e.__SV||(window.posthog=e,e._i=[],e.init=function(i,s,a){function g(t,e){var o=e.split(".");2==o.length&&(t=t[o[0]],e=o[1]),t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}}(p=t.createElement("script")).type="text/javascript",p.crossOrigin="anonymous",p.async=!0,p.src=s.api_host.replace(".i.posthog.com","-assets.i.posthog.com")+"/static/array.js",(r=t.getElementsByTagName("script")[0]).parentNode.insertBefore(p,r);var u=e;for(void 0!==a?u=e[a]=[]:a="posthog",u.people=u.people||[],u.toString=function(t){var e="posthog";return"posthog"!==a&&(e+="."+a),t||(e+=" (stub)"),e},u.people.toString=function(){return u.toString(1)+".people (stub)"},o="init capture register register_once register_for_session unregister unregister_for_session getFeatureFlag getFeatureFlagPayload isFeatureEnabled reloadFeatureFlags updateEarlyAccessFeatureEnrollment getEarlyAccessFeatures on onFeatureFlags onSessionId getSurveys getActiveMatchingSurveys renderSurvey canRenderSurvey getNextSurveyStep identify setPersonProperties group resetGroups setPersonPropertiesForFlags resetPersonPropertiesForFlags setGroupPropertiesForFlags resetGroupPropertiesForFlags reset get_distinct_id getGroups get_session_id get_session_replay_url alias set_config startSessionRecording stopSessionRecording sessionRecordingStarted captureException loadToolbar get_property getSessionProperty createPersonProfile opt_in_capturing opt_out_capturing has_opted_in_capturing has_opted_out_capturing clear_opt_in_out_capturing debug".split(" "),n=0;n<o.length;n++)g(u,o[n]);e._i.push([i,s,a])},e.__SV=1)}(document,window.posthog||[]);

  var ph = window.posthog;
  ph.init(KEY, {
    api_host: API_HOST,
    ui_host: 'https://us.posthog.com',
    defaults: '2026-05-30',
    person_profiles: 'identified_only',
    capture_exceptions: true,
    cross_subdomain_cookie: true,
    session_recording: { maskAllInputs: true, maskTextSelector: '*', maskTextFn: maskText, recordHeaders: false, recordBody: false },
    enable_recording_console_log: false,
    before_send: function (ev) { try { return scrubEvent(ev, location.hostname); } catch (e) { return ev; } },
    enable_heatmaps: true,
    capture_dead_clicks: true,
  });
  ph.register({ site: 'prosbros.app', landing_lang: LANG, is_internal: internal });
  if (VARIANT) ph.register_once({ landing_variant: VARIANT });
  if (src.s || src.ref || src.r) ph.register({ traffic_source: visit.source, traffic_source_detail: visit.detail });
  else ph.register_once({ traffic_source: 'direct', traffic_source_detail: '' });
  ph.register_once({ first_traffic_source: visit.source, first_traffic_source_detail: visit.detail });
  if (refUrl) ph.capture('referral_landing_viewed', { partner: visit.detail });

  // First touch for the app's signup event: set once, 90 days, shared with the app subdomain.
  try {
    if (document.cookie.indexOf('pb_ft=') < 0) {
      var ft = { s: src.s.slice(0, 100), m: src.m.slice(0, 100), c: (q.get('utm_campaign') || '').slice(0, 100), ref: ref, r: refHost, lp: location.pathname.slice(0, 60), t: Date.now() };
      document.cookie = 'pb_ft=' + encodeURIComponent(JSON.stringify(ft)) + '; path=/; max-age=7776000; samesite=lax' + PARENT + SECURE;
    }
  } catch (e) { /* cookies blocked */ }

  function isAppLink(a) {
    try {
      var u = new URL(a.getAttribute('href') || '', location.href);
      return APP_HOSTS.test(u.hostname) || (u.hostname === location.hostname && /^\/(login|app)(\/|$)/.test(u.pathname));
    } catch (e) { return false; }
  }
  // Links into the app keep attribution; the PostHog ids are added at click time.
  function decorate(a) {
    try {
      var u = new URL(a.getAttribute('href'), location.href);
      ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'].forEach(function (k) { if (q.get(k) && !u.searchParams.get(k)) u.searchParams.set(k, q.get(k)); });
      if (ref) u.searchParams.set('ref', ref);
      if (refHost) u.searchParams.set('lr', refHost);
      u.searchParams.set('lp', LANG);
      if (!u.searchParams.get('lang') && /^(en|es|ru|uk)$/.test(LANG)) u.searchParams.set('lang', LANG);
      a.setAttribute('href', u.toString());
    } catch (e) { /* leave the link as it is */ }
  }
  function ready(fn) { if (document.readyState !== 'loading') fn(); else document.addEventListener('DOMContentLoaded', fn); }
  ready(function () {
    var links = document.querySelectorAll('a[href]');
    for (var i = 0; i < links.length; i++) if (isAppLink(links[i])) decorate(links[i]);
  });

  function sectionOf(el) {
    var s = el.closest('section[id], header, footer, nav, .sticky, [data-section]');
    if (!s) return '';
    return (s.getAttribute('data-section') || s.id || s.className.split(' ')[0] || s.tagName).toLowerCase().slice(0, 40);
  }
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest && e.target.closest('a[href], button[data-cta]');
    if (!a) return;
    try {
      var app = a.tagName === 'A' && isAppLink(a);
      if (app) {
        var u = new URL(a.getAttribute('href'), location.href);
        var did = ph.get_distinct_id && ph.get_distinct_id(), sid = ph.get_session_id && ph.get_session_id();
        if (did) u.searchParams.set('ph_did', did);
        if (sid) u.searchParams.set('ph_sid', sid);
        a.setAttribute('href', u.toString());
      }
      var lang = a.getAttribute('data-lang');
      if (lang && a.closest('.lang')) { ph.capture('landing_language_switched', { to: lang, from: LANG }, { transport: 'sendBeacon' }); return; }
      var href = a.getAttribute('href') || '';
      var isCta = app || a.hasAttribute('data-cta') || /\bbtn\b/.test(a.className) || href === '#audit';
      if (!isCta) return;
      var target = app ? 'app' : href.charAt(0) === '#' ? href.slice(0, 40) : (function () { try { var x = new URL(href, location.href); return x.hostname === location.hostname ? x.pathname.slice(0, 60) : x.hostname; } catch (er) { return ''; } })();
      var section = sectionOf(a);
      ph.capture('landing_cta_clicked', {
        cta: (a.getAttribute('data-cta') || a.id || section + ':' + target).slice(0, 60),
        section: section, target: target,
        cta_text: (a.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60),
      }, { transport: 'sendBeacon' });
    } catch (err) { /* analytics never breaks a click */ }
  }, true);
})();
