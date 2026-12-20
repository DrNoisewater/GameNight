// Compatibility layer for old TV browsers (LG webOS 5 = Chromium 68). Only loaded on browsers that can't
// run the normal modern code; esbuild lowers the JS syntax, this file fills in the missing APIs and CSS.
/* eslint-disable no-var */

// ---- JS / DOM APIs ---------------------------------------------------------------------------
if (!Element.prototype.replaceChildren) {
  var rc = function () { while (this.firstChild) this.removeChild(this.firstChild); this.append.apply(this, arguments); };
  Element.prototype.replaceChildren = rc; Document.prototype.replaceChildren = rc; DocumentFragment.prototype.replaceChildren = rc;
}
if (!Array.prototype.flat) {
  Object.defineProperty(Array.prototype, 'flat', { configurable: true, writable: true, value: function flat(depth) {
    var d = depth === undefined ? 1 : Number(depth), out = [];
    (function go(a, n) { for (var i = 0; i < a.length; i++) { if (!(i in a)) continue; if (Array.isArray(a[i]) && n > 0) go(a[i], n - 1); else out.push(a[i]); } })(this, d);
    return out;
  } });
}
if (!Array.prototype.flatMap) {
  Object.defineProperty(Array.prototype, 'flatMap', { configurable: true, writable: true, value: function flatMap(fn, self) { return Array.prototype.map.call(this, fn, self).flat(); } });
}
if (!Object.fromEntries) Object.fromEntries = function (it) { var o = {}; Array.from(it, function (p) { o[p[0]] = p[1]; }); return o; };
if (!String.prototype.replaceAll) {
  String.prototype.replaceAll = function (a, b) { return a instanceof RegExp ? this.replace(a, b) : this.split(a).join(typeof b === 'function' ? b(a) : b); };
}
if (!Array.prototype.at) Array.prototype.at = function (i) { i = Math.trunc(i) || 0; if (i < 0) i += this.length; return this[i]; };
if (typeof globalThis === 'undefined') window.globalThis = window;
if (!window.queueMicrotask) window.queueMicrotask = function (f) { Promise.resolve().then(f); };

// ---- CSS -------------------------------------------------------------------------------------
// Rewrites stylesheet text so Chromium 68 understands it, and remembers which rules need help at runtime
// (aspect-ratio and flex gap have no CSS fallback there, so a small layout pass fakes them).
var probe = document.createElement('div').style;
var NEED = {
  inset: !('inset' in probe),
  math: (function () { probe.width = 'min(1px, 2px)'; var ok = !!probe.width; probe.width = ''; return !ok; })(),
  aspect: !('aspectRatio' in probe),
  flexGap: true, // can't be feature-tested by CSS; Chromium < 84 lays out flex gap as 0
};
var arRules = [], gapRules = [];

function unitPx(tok) {
  var m = /^(-?[\d.]+)(px|vw|vh|vmin|vmax|rem)?$/.exec(tok.trim());
  if (!m) return null;
  var n = parseFloat(m[1]), u = m[2] || (n === 0 ? 'px' : '');
  var W = window.innerWidth, H = window.innerHeight;
  switch (u) {
    case 'px': return n; case 'vw': return n * W / 100; case 'vh': return n * H / 100;
    case 'vmin': return n * Math.min(W, H) / 100; case 'vmax': return n * Math.max(W, H) / 100;
    case 'rem': return n * 16;
  }
  return null;
}
function splitArgs(s) {
  var out = [], depth = 0, cur = '';
  for (var i = 0; i < s.length; i++) {
    var c = s[i];
    if (c === '(') depth++; else if (c === ')') depth--;
    if (c === ',' && depth === 0) { out.push(cur.trim()); cur = ''; } else cur += c;
  }
  out.push(cur.trim());
  return out;
}
// Evaluate min()/max()/clamp() with the TV's fixed viewport. When an argument can't be turned into
// pixels (%, em, var()), fall back to the most sensible single argument.
function evalMath(fn, args) {
  var px = args.map(unitPx);
  var known = px.filter(function (x) { return x !== null; });
  if (fn === 'clamp') {
    var lo = px[0], mid = px[1], hi = px[2];
    if (mid === null) return args[1];
    if (lo !== null) mid = Math.max(lo, mid);
    if (hi !== null) mid = Math.min(hi, mid);
    return mid + 'px';
  }
  if (!known.length) return args[0];
  return (fn === 'min' ? Math.min : Math.max).apply(null, known) + 'px';
}
function fixMath(v) {
  var re = /\b(min|max|clamp)\(/g, m, guard = 0;
  while ((m = re.exec(v)) && guard++ < 200) {
    // Find the innermost call starting here: scan to the matching paren.
    var start = m.index, open = start + m[1].length, depth = 0, end = -1;
    for (var i = open; i < v.length; i++) { if (v[i] === '(') depth++; else if (v[i] === ')') { depth--; if (!depth) { end = i; break; } } }
    if (end < 0) break;
    var inner = v.slice(open + 1, end);
    if (/\b(min|max|clamp)\(/.test(inner)) { re.lastIndex = open + 1; continue; } // do nested calls first
    v = v.slice(0, start) + evalMath(m[1], splitArgs(inner)) + v.slice(end + 1);
    re.lastIndex = 0;
  }
  return v;
}
function insetDecl(val) {
  var p = val.trim().split(/\s+/);
  var t = p[0], r = p[1] || t, b = p[2] || t, l = p[3] || r;
  return 'top:' + t + ';right:' + r + ';bottom:' + b + ';left:' + l;
}

function fixDecls(body, sel) {
  var info = { ar: null, gap: null, hasW: false, hasH: false };
  var out = body.split(';').map(function (d) {
    var i = d.indexOf(':');
    if (i < 0) return d;
    var prop = d.slice(0, i).trim().toLowerCase(), val = d.slice(i + 1);
    if (prop.indexOf('--') === 0) return NEED.math && /\b(min|max|clamp)\(/.test(val) ? prop + ':' + fixMath(val) : d;
    if (NEED.math && /\b(min|max|clamp)\(/.test(val)) val = fixMath(val);
    val = val.replace(/(\d)dvh/g, '$1vh').replace(/(\d)svh/g, '$1vh');
    if (prop === 'width') info.hasW = true;
    if (prop === 'height') info.hasH = true;
    if (prop === 'inset' && NEED.inset) return insetDecl(val);
    if (prop === 'aspect-ratio' && NEED.aspect) {
      var m = /([\d.]+)\s*(?:\/\s*([\d.]+))?/.exec(val);
      if (m) { info.ar = parseFloat(m[2] || 1) / parseFloat(m[1]); return '--lg-ar:' + info.ar; }
      return '';
    }
    if (prop === 'gap' && NEED.flexGap) { info.gap = val.trim(); return 'gap:' + val + ';--lg-gap:' + val; }
    return prop + ':' + val;
  }).join(';');
  if (sel) {
    var sels = sel.split(',').map(function (s) { return s.trim(); }).filter(function (s) {
      if (!s || s.indexOf('::') >= 0 || /^(from|to|[\d.]+%)$/.test(s)) return false;
      try { document.querySelector(s); return true; } catch (e) { return false; }
    });
    if (sels.length && info.ar) arRules.push({ sel: sels.join(','), fromH: info.hasH && !info.hasW });
    if (sels.length && info.gap) gapRules.push(sels.join(','));
  }
  return out;
}
function fixCss(css) {
  css = css.replace(/:focus-visible/g, ':focus');
  // Old Chromium draws these variable fonts with broken letter spacing: use the TV's own fonts instead.
  // Single-weight (static) faces are fine and stay: they give each game its own lettering.
  css = css.replace(/@font-face\s*\{[^}]*\}/g, function (m) { return /font-weight:\s*\d+\s+\d+/.test(m) ? '' : m; });
  return css.replace(/([^{}]*)\{([^{}]*)\}/g, function (all, sel, body) {
    var s = sel.trim();
    if (s.charAt(0) === '@') return all;
    return sel + '{' + fixDecls(body, s) + '}';
  });
}

function fixStyleEl(st) {
  if (st.getAttribute('data-lg')) return;
  st.setAttribute('data-lg', '1');
  st.textContent = fixCss(st.textContent);
}
function fixLink(link) {
  if (link.getAttribute('data-lg')) return;
  link.setAttribute('data-lg', '1');
  var x = new XMLHttpRequest();
  x.open('GET', link.href, false); // synchronous: we're replacing a stylesheet that's already applied
  try { x.send(); } catch (e) { return; }
  if (x.status !== 200) return;
  var base = link.href.replace(/[^/]*$/, '');
  var css = x.responseText.replace(/url\((['"]?)(?!data:|https?:|\/)/g, 'url($1' + base);
  var st = document.createElement('style');
  st.setAttribute('data-lg', '1');
  st.textContent = fixCss(css);
  link.parentNode.insertBefore(st, link.nextSibling);
  link.disabled = true;
}
Array.prototype.forEach.call(document.querySelectorAll('link[rel=stylesheet]'), fixLink);
Array.prototype.forEach.call(document.querySelectorAll('style'), fixStyleEl);
new MutationObserver(function (muts) {
  muts.forEach(function (m) { Array.prototype.forEach.call(m.addedNodes, function (n) { if (n.tagName === 'STYLE') fixStyleEl(n); }); });
  schedule();
}).observe(document.head, { childList: true });

// Inline styles set from JS: style.inset and style.gap / flex gap.
(function () {
  var P = CSSStyleDeclaration.prototype;
  if (NEED.inset) Object.defineProperty(P, 'inset', { configurable: true, get: function () { return ''; }, set: function (v) { var p = String(v).trim().split(/\s+/); this.top = p[0]; this.right = p[1] || p[0]; this.bottom = p[2] || p[0]; this.left = p[3] || p[1] || p[0]; } });
  var g = Object.getOwnPropertyDescriptor(P, 'gap');
  Object.defineProperty(P, 'gap', { configurable: true, get: function () { return this.getPropertyValue('gap'); }, set: function (v) { if (g && g.set) g.set.call(this, v); else this.setProperty('gap', v); this.setProperty('--lg-gap', v); } });
  if (NEED.math) {
    var sp = P.setProperty;
    P.setProperty = function (k, v, pr) { return sp.call(this, k, typeof v === 'string' && /\b(min|max|clamp)\(/.test(v) ? fixMath(v) : v, pr); };
    ['width', 'height', 'maxWidth', 'maxHeight', 'minWidth', 'minHeight', 'fontSize', 'padding', 'margin', 'top', 'left', 'right', 'bottom'].forEach(function (k) {
      var d = Object.getOwnPropertyDescriptor(P, k);
      if (!d || !d.set) return;
      Object.defineProperty(P, k, { configurable: true, get: d.get, set: function (v) { d.set.call(this, typeof v === 'string' && /\b(min|max|clamp)\(/.test(v) ? fixMath(v) : v); } });
    });
  }
})();

// ---- Runtime layout pass for aspect-ratio and flex gap --------------------------------------
function lenPx(tok, el) {
  tok = tok.trim();
  var n = parseFloat(tok);
  if (isNaN(n)) return 0;
  if (/em$/.test(tok) && !/rem$/.test(tok)) return n * parseFloat(getComputedStyle(el).fontSize);
  var v = unitPx(tok);
  return v === null ? n : v;
}
function applyGaps() {
  var sel = gapRules.concat(['[style*="--lg-gap"]']).join(',');
  var els;
  try { els = document.querySelectorAll(sel); } catch (e) { return; }
  for (var i = 0; i < els.length; i++) {
    var el = els[i], cs = getComputedStyle(el);
    if (cs.display !== 'flex' && cs.display !== 'inline-flex') continue;
    var raw = cs.getPropertyValue('--lg-gap').trim().split(/\s+/);
    var rowGap = lenPx(raw[0] || '0', el), colGap = lenPx(raw[1] || raw[0] || '0', el);
    var dir = cs.flexDirection, wrap = cs.flexWrap !== 'nowrap', col = dir.indexOf('column') === 0, rev = /reverse/.test(dir);
    var first = true;
    for (var c = el.firstElementChild; c; c = c.nextElementSibling) {
      var ccs = getComputedStyle(c);
      if (ccs.display === 'none' || ccs.position === 'absolute' || ccs.position === 'fixed') continue;
      var side = col ? (rev ? 'marginBottom' : 'marginTop') : (rev ? 'marginRight' : 'marginLeft');
      var cross = col ? 'marginLeft' : 'marginTop';
      var mine = c.getAttribute('data-lg-gap') === '1';
      var set = function (prop, px) {
        var cssProp = prop.replace(/[A-Z]/g, function (x) { return '-' + x.toLowerCase(); });
        if (!mine && (c.style[prop] || parseFloat(ccs.getPropertyValue(cssProp)) !== 0)) return; // keep the page's own margins (incl. inline auto)
        c.style[prop] = px + 'px';
        c.setAttribute('data-lg-gap', '1');
      };
      if (!first) set(side, col ? rowGap : colGap);
      if (wrap) set(cross, col ? colGap : rowGap);
      first = false;
    }
    if (wrap) { if (col) el.style.marginLeft = -colGap + 'px'; else el.style.marginTop = -rowGap + 'px'; }
  }
}
function applyAspect() {
  for (var r = 0; r < arRules.length; r++) {
    var els;
    try { els = document.querySelectorAll(arRules[r].sel); } catch (e) { continue; }
    for (var i = 0; i < els.length; i++) {
      var el = els[i], k = parseFloat(getComputedStyle(el).getPropertyValue('--lg-ar'));
      if (!k) continue;
      if (arRules[r].fromH) { var h = el.offsetHeight; if (h) el.style.width = (h / k) + 'px'; }
      else { var w = el.getBoundingClientRect().width / (el.getBoundingClientRect().width && el.offsetWidth ? el.getBoundingClientRect().width / el.offsetWidth : 1); if (w) el.style.height = (w * k) + 'px'; }
    }
  }
}
var queued = false;
function schedule() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(function () { queued = false; applyGaps(); applyAspect(); });
}
// New nodes are fixed in the observer callback itself: it runs before the browser paints, so a redrawn board
// never shows for a frame with zero-height cells or gapless rows (on the TV that looked like the board vanishing
// and side panels jumping on every move). Resizes and the safety interval can wait for the next frame.
function layoutNow() { queued = false; applyGaps(); applyAspect(); }
function startObserving() {
  new MutationObserver(layoutNow).observe(document.body, { childList: true, subtree: true });
  window.addEventListener('resize', schedule);
  setInterval(schedule, 1000);
  schedule();
}
if (document.body) startObserving(); else document.addEventListener('DOMContentLoaded', startObserving);
