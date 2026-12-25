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
var arRules = [], gapRules = [], wRules = [], hRules = [], rulesVer = 0;
var autoRules = { marginTop: [], marginRight: [], marginBottom: [], marginLeft: [] }, SIDES = ['marginTop', 'marginRight', 'marginBottom', 'marginLeft'];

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
// Gradient colours with two positions ("red 0 10px") came in Chromium 71; before that the whole background was thrown
// away, so wooden boards, card backs and striped felts were simply missing on the TV. Write them out as two stops.
var LEN = /^(-?[\d.]+(px|%|em|rem|vw|vh|deg)?|calc\(.*\))$/;
function tokens(s) {
  var out = [], depth = 0, cur = '';
  for (var i = 0; i < s.length; i++) {
    var c = s[i];
    if (c === '(') depth++; else if (c === ')') depth--;
    if (/\s/.test(c) && depth === 0) { if (cur) out.push(cur); cur = ''; } else cur += c;
  }
  if (cur) out.push(cur);
  return out;
}
function fixGrad(v) {
  if (typeof v !== 'string' || v.indexOf('gradient(') < 0) return v;
  var out = '', i = 0;
  for (;;) {
    var at = v.indexOf('gradient(', i);
    if (at < 0) return out + v.slice(i);
    var open = at + 8, depth = 0, end = -1;
    for (var j = open; j < v.length; j++) { if (v[j] === '(') depth++; else if (v[j] === ')' && !--depth) { end = j; break; } }
    if (end < 0) return out + v.slice(i);
    out += v.slice(i, open + 1) + splitArgs(v.slice(open + 1, end)).map(function (a) {
      var t = tokens(a);
      return t.length === 3 && !LEN.test(t[0]) && LEN.test(t[1]) && LEN.test(t[2]) ? t[0] + ' ' + t[1] + ', ' + t[0] + ' ' + t[2] : a;
    }).join(', ') + ')';
    i = end + 1;
  }
}
function insetDecl(val) {
  var p = val.trim().split(/\s+/);
  var t = p[0], r = p[1] || t, b = p[2] || t, l = p[3] || r;
  return 'top:' + t + ';right:' + r + ';bottom:' + b + ';left:' + l;
}

function fixDecls(body, sel) {
  var info = { ar: null, gap: null, hasW: false, hasH: false, auto: [] };
  var out = body.split(';').map(function (d) {
    var i = d.indexOf(':');
    if (i < 0) return d;
    var prop = d.slice(0, i).trim().toLowerCase(), val = d.slice(i + 1);
    if (val.indexOf('gradient(') >= 0) { val = fixGrad(val); d = prop + ':' + val; }
    if (prop.indexOf('--') === 0) return NEED.math && /\b(min|max|clamp)\(/.test(val) ? prop + ':' + fixMath(val) : d;
    if (NEED.math && /\b(min|max|clamp)\(/.test(val)) val = fixMath(val);
    val = val.replace(/(\d)dvh/g, '$1vh').replace(/(\d)svh/g, '$1vh');
    if (prop === 'width' && !/^\s*auto/.test(val)) info.hasW = true;
    if (prop === 'height' && !/^\s*auto/.test(val)) info.hasH = true;
    if (prop === 'margin' && /auto/.test(val)) {
      var mp = val.replace('!important', '').trim().split(/\s+/), four = [mp[0], mp[1] || mp[0], mp[2] || mp[0], mp[3] || mp[1] || mp[0]];
      for (var q = 0; q < 4; q++) if (four[q] === 'auto') info.auto.push(SIDES[q]);
    } else if (/^margin-(top|right|bottom|left)$/.test(prop) && /auto/.test(val)) info.auto.push('margin' + prop.charAt(7).toUpperCase() + prop.slice(8));
    if (prop === 'inset' && NEED.inset) return insetDecl(val);
    if (prop === 'aspect-ratio' && NEED.aspect) {
      var m = /([\d.]+)\s*(?:\/\s*([\d.]+))?/.exec(val);
      if (m) { info.ar = parseFloat(m[2] || 1) / parseFloat(m[1]); return '--lg-ar:' + info.ar; }
      return '';
    }
    if (prop === 'gap' && NEED.flexGap) { info.gap = val.trim(); return 'gap:' + val + ';--lg-gap:' + val; }
    return prop + ':' + val;
  }).join(';');
  if (sel && (info.ar || info.gap || info.hasW || info.hasH || info.auto.length)) {
    var sels = sel.split(',').map(function (s) { return s.trim(); }).filter(function (s) {
      if (!s || s.indexOf('::') >= 0 || /^(from|to|[\d.]+%)$/.test(s)) return false;
      try { document.querySelector(s); return true; } catch (e) { return false; }
    });
    if (sels.length) {
      var joined = sels.join(',');
      if (info.ar) arRules.push(joined);
      if (info.gap) gapRules.push(joined);
      if (info.hasW) wRules.push(joined);
      if (info.hasH) hRules.push(joined);
      info.auto.forEach(function (side) { autoRules[side].push(joined); });
      rulesVer++;
    }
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
    var sp = P.setProperty, sa = Element.prototype.setAttribute;
    P.setProperty = function (k, v, pr) { return sp.call(this, k, typeof v === 'string' && /\b(min|max|clamp)\(/.test(v) ? fixMath(fixGrad(v)) : fixGrad(v), pr); };
    Element.prototype.setAttribute = function (k, v) { return sa.call(this, k, k === 'style' ? fixGrad(v) : v); };
    ['background', 'backgroundImage'].forEach(function (k) {
      var d = Object.getOwnPropertyDescriptor(P, k);
      if (d && d.set) Object.defineProperty(P, k, { configurable: true, get: d.get, set: function (v) { d.set.call(this, fixGrad(v)); } });
    });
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
// How this stays fast on the TV: only the parts of the page that were just added are looked at, and every pass
// reads all its measurements first and writes afterwards. (Reading and writing in turns made the TV lay the whole
// page out again for every single element, which was most of the delay between a tap on a phone and the TV.)
var joinedVer = -1, gapSel = '', arSel = '', wSel = '', hSel = '', autoSel = {};
function joinRules() {
  if (joinedVer === rulesVer) return;
  joinedVer = rulesVer;
  gapSel = gapRules.concat(['[style*="--lg-gap"]']).join(',');
  arSel = arRules.join(','); wSel = wRules.join(','); hSel = hRules.join(',');
  SIDES.forEach(function (s) { autoSel[s] = autoRules[s].join(','); });
}
function is(el, sel) { return !!sel && el.matches(sel); }
function collect(roots, sel, withParent) {
  var out = [], seen = new Set();
  function add(el) { if (!seen.has(el)) { seen.add(el); out.push(el); } }
  if (!sel) return out;
  for (var i = 0; i < roots.length; i++) {
    var r = roots[i];
    if (withParent && r.parentElement && r.parentElement.matches(sel)) add(r.parentElement);
    if (r.matches(sel)) add(r);
    var q = r.querySelectorAll(sel);
    for (var j = 0; j < q.length; j++) add(q[j]);
  }
  return out;
}
function setPx(el, prop, px) { var v = px === null ? '' : px + 'px'; if (el.style[prop] !== v) el.style[prop] = v; }

// Flex gap: children get margins, on top of any margin the page gave them, just like a real gap. el.__lg remembers the
// page's own margin (base) and what was added. A side with an auto margin is left alone: it takes up the free space.
function applyGaps(roots) {
  var els = collect(roots, gapSel, true), jobs = [];
  for (var i = 0; i < els.length; i++) {
    var el = els[i], cs = getComputedStyle(el);
    if (cs.display !== 'flex' && cs.display !== 'inline-flex') continue;
    var raw = cs.getPropertyValue('--lg-gap').trim().split(/\s+/);
    var rowGap = lenPx(raw[0] || '0', el), colGap = lenPx(raw[1] || raw[0] || '0', el);
    var dir = cs.flexDirection, wrap = cs.flexWrap !== 'nowrap', col = dir.indexOf('column') === 0, rev = /reverse/.test(dir);
    var side = col ? (rev ? 'marginBottom' : 'marginTop') : (rev ? 'marginRight' : 'marginLeft');
    var after = col ? (rev ? 'marginTop' : 'marginBottom') : (rev ? 'marginLeft' : 'marginRight');
    var cross = col ? 'marginLeft' : 'marginTop', first = true, last = null;
    for (var c = el.firstChild; c; c = c.nextSibling) {
      // Loose text counts as an item too, but can't have a margin: the element before it gets one on its other side.
      if (c.nodeType === 3 && c.data.trim()) { if (last) jobs.push([last, after, col ? rowGap : colGap, getComputedStyle(last)[after]]); first = false; last = null; continue; }
      if (c.nodeType !== 1) continue;
      var ccs = getComputedStyle(c);
      if (ccs.display === 'none' || ccs.position === 'absolute' || ccs.position === 'fixed') continue;
      jobs.push([c, side, first ? 0 : (col ? rowGap : colGap), ccs[side]]);
      if (wrap) jobs.push([c, cross, col ? colGap : rowGap, ccs[cross]]);
      first = false; last = c;
    }
    if (wrap) jobs.push([el, col ? 'marginLeft' : 'marginTop', -(col ? colGap : rowGap), cs[col ? 'marginLeft' : 'marginTop'], true]);
  }
  for (var k = 0; k < jobs.length; k++) {
    var j = jobs[k], n = j[0], prop = j[1], mem = n.__lg || (n.__lg = {}), m = mem[prop];
    if (!m) {
      var inline = n.style[prop];
      m = mem[prop] = { auto: inline ? inline === 'auto' : is(n, autoSel[prop]), base: parseFloat(j[3]) || 0, gap: 0, neg: 0 };
    }
    if (j[4]) m.neg = j[2]; else m.gap = j[2];
    if (m.auto || (!m.gap && !m.neg && !m.set)) continue;
    m.set = true;
    setPx(n, prop, m.base + m.gap + m.neg);
  }
}

// aspect-ratio: like a modern browser, it only counts when the width or the height is left open.
function applyAspect(roots) {
  var els = collect(roots, arSel), list = [];
  for (var i = 0; i < els.length; i++) {
    var el = els[i], k = parseFloat(getComputedStyle(el).getPropertyValue('--lg-ar'));
    if (!k) continue;
    var mem = el.__lgAr || (el.__lgAr = { w: !!el.style.width, h: !!el.style.height });
    var hasH = mem.h || is(el, hSel), hasW = mem.w || is(el, wSel);
    if (hasH && hasW && el.offsetHeight) continue;
    list.push([el, k, hasH && !hasW]);
  }
  // Sizes can depend on each other (a square inside a board): measure all, set all, and check once more.
  for (var pass = 0; pass < 3 && list.length; pass++) {
    var todo = [];
    for (var a = 0; a < list.length; a++) {
      var it = list[a], n = it[0], v = it[2] ? n.offsetHeight / it[1] : n.offsetWidth * it[1];
      if (v && it[3] !== v) { it[3] = v; todo.push(it); }
    }
    if (!todo.length) break;
    for (var b = 0; b < todo.length; b++) setPx(todo[b][0], todo[b][2] ? 'width' : 'height', todo[b][3]);
  }
}
function layout(roots) { joinRules(); if (roots.length) { applyGaps(roots); applyAspect(roots); } }
// Elements that morph() kept but gave another class or style (see net.js).
window.GN_RELAYOUT = layout;
var queued = false;
function schedule() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(function () { queued = false; layout([document.body]); });
}
// New nodes are fixed in the observer callback itself: it runs before the browser paints, so a redrawn board
// never shows for a frame with zero-height cells or gapless rows (on the TV that looked like the board vanishing
// and side panels jumping on every move). Changed text (a countdown ticking) needs no layout pass at all.
// Resizes and the safety check can wait for the next frame.
function onMutations(muts) {
  var roots = [];
  for (var i = 0; i < muts.length; i++) {
    var add = muts[i].addedNodes;
    for (var j = 0; j < add.length; j++) if (add[j].nodeType === 1 && add[j].isConnected && roots.indexOf(add[j]) < 0) roots.push(add[j]);
  }
  // Skip nodes that sit inside another new node: that one covers them.
  layout(roots.filter(function (r) { for (var p = r.parentElement; p; p = p.parentElement) if (roots.indexOf(p) >= 0) return false; return true; }));
}
function startObserving() {
  new MutationObserver(onMutations).observe(document.body, { childList: true, subtree: true });
  window.addEventListener('resize', schedule);
  setInterval(schedule, 2000);
  schedule();
}
if (document.body) startObserving(); else document.addEventListener('DOMContentLoaded', startObserving);
