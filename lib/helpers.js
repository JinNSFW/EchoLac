'use strict';
// Shared formatting and template helpers.

const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const iso = (d = new Date()) => d.toLocaleDateString('sv-SE');
// Every shown date is dd/mm/yyyy (24-hour time), Vietnam time, in both languages (owner, 02/12/2026).
function dmy(at, time) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric',
    ...(time && { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }) }).formatToParts(new Date(at)).map(x => [x.type, x.value]));
  return `${p.day}/${p.month}/${p.year}` + (time ? ` ${p.hour}:${p.minute}` : '');
}
// "dd/mm/yyyy hh:mm" typed in Vietnam time → ISO with +07:00; '' when it is not a real date and time.
function parseDmy(value) {
  const v = String(value).trim(), m = /^(\d{2})\/(\d{2})\/(\d{4}) (\d{2}):(\d{2})$/.exec(v);
  if (!m) return '';
  const s = `${m[3]}-${m[2]}-${m[1]}T${m[4]}:${m[5]}:00+07:00`;
  return !Number.isNaN(Date.parse(s)) && dmy(s, true) === v ? s : '';
}
function maskDateTime(ev, el) { // data-input: digits become dd/mm/yyyy hh:mm
  const d = el.value.replace(/\D/g, '').slice(0, 12);
  el.value = d.replace(/^(\d{2})(\d)/, '$1/$2').replace(/^(\d{2}\/\d{2})(\d)/, '$1/$2')
    .replace(/^(\d{2}\/\d{2}\/\d{4})(\d)/, '$1 $2').replace(/^(\d{2}\/\d{2}\/\d{4} \d{2})(\d)/, '$1:$2');
}
// Tourists are foreign visitors: their screens are always English (owner decision 26/11/2026).
// Uses the server role, or the last known role hint before the profile loads; learners keep S.lang.
const isTouristUI = () => (S.connect?.me ? S.connect.me.role === 'tourist'
  : typeof connectHint !== 'undefined' && connectHint === 'tourist');
const uiLang = () => (isTouristUI() ? 'en' : S.lang);
const hhmm = () => new Date().toLocaleTimeString(uiLang() === 'vi' ? 'vi-VN' : 'en-US', { hour: '2-digit', minute: '2-digit' });
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const V = (vi, en) => (uiLang() === 'vi' ? vi : en);
const L = o => (o && typeof o === 'object' ? o[uiLang()] ?? o.en : o);
const fmt = n => n.toLocaleString(uiLang() === 'vi' ? 'vi-VN' : 'en-US');
