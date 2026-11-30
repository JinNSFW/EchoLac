'use strict';
// Event delegation and style hydration so the CSP needs no 'unsafe-inline' (no on*= or style= attributes in markup).
//   <button data-click="fn" data-arg="x">       -> fn('x', event, el)
//   <button data-click="fn" data-args='[1,"a"]'> -> fn(1, 'a', event, el)   (JSON array, esc() it in templates)
//   events: data-click, data-input, data-change, data-submit, data-keydown, data-error (img), data-load
//   data-style="color:red" -> el.style.cssText; the CSSOM is allowed by CSP, style attributes are not.
// Only app functions are callable: native functions (eval, setTimeout, fetch…) are refused even if named in markup.
const DOM_EVENTS = ['click', 'input', 'change', 'submit', 'keydown', 'error', 'load'];
const DOM_NAME = /^[A-Za-z_$][\w$]*$/;

function domAction(name) {
  if (!DOM_NAME.test(name || '')) return null;
  const fn = window[name];
  return typeof fn === 'function' && !/\[native code\]\s*\}$/.test(Function.prototype.toString.call(fn)) ? fn : null;
}
function domArgs(el) {
  if (el.dataset.args != null) {
    try { const a = JSON.parse(el.dataset.args); return Array.isArray(a) ? a : [a]; } catch { return []; }
  }
  return el.dataset.arg != null ? [el.dataset.arg] : [];
}
function domRun(ev, el, key) {
  const fn = domAction(el.dataset[key]);
  if (!fn) return console.warn('[EchoLac] unknown action', el.dataset[key]);
  if (fn(...domArgs(el), ev, el) === false) ev.preventDefault();
}
// Like inline handlers: innermost first, then each ancestor, until a handler calls ev.stopPropagation().
function domDispatch(ev) {
  const key = ev.type, sel = `[data-${key}]`;
  for (let el = ev.target instanceof Element ? ev.target.closest(sel) : null; el && !ev.cancelBubble; el = el.parentElement?.closest(sel)) domRun(ev, el, key);
}
// error/load do not bubble: catch them in the capture phase and run only the element that fired them.
function domDispatchOwn(ev) {
  if (ev.target instanceof Element && ev.target.hasAttribute(`data-${ev.type}`)) domRun(ev, ev.target, ev.type);
}
DOM_EVENTS.forEach(type => (type === 'error' || type === 'load'
  ? document.addEventListener(type, domDispatchOwn, true) : document.addEventListener(type, domDispatch)));

function domStyle(root) {
  if (root.nodeType !== 1) return;
  const list = root.matches('[data-style]') ? [root, ...root.querySelectorAll('[data-style]')] : root.querySelectorAll('[data-style]');
  for (const el of list) { el.style.cssText = el.dataset.style; el.removeAttribute('data-style'); }
}
// Observer callbacks run as microtasks, before the next paint, so new markup never shows unstyled.
new MutationObserver(records => {
  for (const r of records) r.type === 'attributes' ? domStyle(r.target) : r.addedNodes.forEach(domStyle);
}).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-style'] });
domStyle(document.documentElement);

// Generated CSS (theme tokens, icon masks) as a constructed stylesheet: <style> elements need 'unsafe-inline'.
// shortcut: browsers without adoptedStyleSheets (Safari < 16.4) keep the default theme from base.css, without icon masks.
function domSheet(css) {
  if (typeof CSSStyleSheet !== 'function' || !('adoptedStyleSheets' in document)) return;
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(css);
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
}
