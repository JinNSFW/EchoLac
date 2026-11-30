'use strict';
// signup screen (X-01 step 1): no email or password; the account starts anonymous on this device (email is added later in Profile).
// The field shows dd/mm/yyyy (Vietnamese order); the app stores ISO yyyy-mm-dd as before.
const dobIso = v => { const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(v); return m ? `${m[3]}-${m[2]}-${m[1]}` : v; };
const dobShow = v => (/^\d{4}-\d{2}-\d{2}$/.test(v || '') ? v.split('-').reverse().join('/') : v || '');
function maskDob(el) {
  const d = el.value.replace(/\D/g, '').slice(0, 8);
  el.value = [d.slice(0, 2), d.slice(2, 4), d.slice(4)].filter(Boolean).join('/');
}
function signupAge(dob) {
  dob = dobIso(dob);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dob)) return -1;
  const [year, month, day] = dob.split('-').map(Number), today = new Date();
  const birth = new Date(year, month - 1, day);
  if (birth.getFullYear() !== year || birth.getMonth() !== month - 1 || birth.getDate() !== day || birth > today) return -1;
  const beforeBirthday = today.getMonth() < birth.getMonth()
    || (today.getMonth() === birth.getMonth() && today.getDate() < day);
  return today.getFullYear() - year - Number(beforeBirthday);
}

VIEWS.signup = {
    init() { if (S.user?.placeId) location.replace('#signin'); },
    render: () => `
      ${steps(1)}
      ${authHead(V('Tạo tài khoản', 'Create Account'), V('Kể chuyện quê hương bằng ngoại ngữ', 'Tell your hometown’s story in another language'), 'authReload')}
      <form id="f" class="mt-32" novalidate>
        ${field('name', V('Họ và tên', 'Full name'), 'person', 'text', V('Nhập họ và tên', 'Enter your full name'), 0, { ac: 'name', attrs: 'maxlength="60"' })}
        ${field('dob', V('Ngày sinh', 'Date of birth'), 'cal', 'text', 'dd/mm/yyyy', 60, { ac: 'bday', attrs: 'inputmode="numeric" maxlength="10" data-input="maskDobInput"' })}
        <div class="field reveal" data-style="--d:120ms"><span class="label" id="g-lbl">${V('Giới tính (không bắt buộc)', 'Gender (optional)')}</span>
          <div class="choice-row" role="radiogroup" aria-labelledby="g-lbl" data-keydown="radioKeys">${GENDERS.map(([k, vi, en], i) => `<button type="button" class="choice ${F.gender === k ? 'on' : ''}" role="radio" aria-checked="${F.gender === k}" tabindex="${F.gender === k || (!F.gender && i === 0) ? 0 : -1}" data-v="${k}" data-click="pickGender" data-arg="${k}">${V(vi, en)}</button>`).join('')}</div>
        </div>
        <div class="field reveal" data-style="--d:140ms"><span class="label" id="r-lbl">${V('Bạn dùng EchoLạc với vai trò nào?', 'How will you use EchoLạc?')}</span>
          <div class="choice-row" id="role-row" role="radiogroup" aria-labelledby="r-lbl" data-keydown="radioKeys">${[['student', 'Học viên', 'Learner'], ['tourist', 'Du khách', 'Tourist']].map(([k, vi, en]) => `<button type="button" class="choice ${F.role === k ? 'on' : ''}" role="radio" aria-checked="${F.role === k}" tabindex="${F.role === k ? 0 : -1}" data-v="${k}" data-click="pickRole" data-arg="${k}">${V(vi, en)}</button>`).join('')}</div>
          <p class="tiny muted mt-8">${V('Du khách dùng giao diện tiếng Anh và tìm hướng dẫn viên địa phương. Có thể đổi trong Hồ sơ khi chưa xác minh.', 'Tourists get an English interface and find local guides. You can change this in Profile until verified.')}</p></div>
        <p class="small muted">${V('Ngày sinh đầy đủ và giới tính được lưu trên máy này. Khi có mạng, EchoLạc có thể đồng bộ tên, năm sinh, thông tin đồng ý, lựa chọn học tập và tiến độ với tài khoản ẩn danh.', 'Your full date of birth and gender stay on this device. When online, EchoLạc can sync your name, birth year, consent, learning preferences, and progress to an anonymous account.')}</p>
        <label class="check-box reveal"><input type="checkbox" id="terms"><span>${V('Tôi đồng ý để EchoLạc lưu và đồng bộ dữ liệu như mô tả ở trên.', 'I agree to EchoLạc saving and syncing my data as described above.')}</span></label>
        <label class="check-box" id="guardian-box" hidden><input type="checkbox" id="guardian"><span>${V('Mình dưới 18 tuổi và cha mẹ hoặc người giám hộ đã đồng ý cho mình dùng EchoLạc.', 'I am under 18 and my parent or guardian agrees to me using EchoLạc.')}</span></label>
        <button class="btn mt-24 reveal" id="submit" disabled>${V('Tạo tài khoản', 'Create Account')} ${icon('right')}</button>
      </form>
      ${deviceNote()}
      ${S.user ? '' : `<div class="switch-auth reveal">${V('Đã gắn email trên máy khác?', 'Added an email on another device?')} <a href="#signin">${V('Đăng nhập', 'Sign in')}</a></div>`}`,
    mount() {
      if (S.user?.placeId) return;
      const f = $('#f'), val = id => $('#' + id).value.trim(), u = S.user;
      if (u) { // back from step 2: keep everything already typed
        $('#name').value = u.name || ''; $('#dob').value = dobShow(u.dob);
        if (u.gender) pickGender(u.gender);
        $('#terms').checked = !!u.consent?.terms; $('#guardian').checked = !!u.consent?.guardian;
      }
      const check = () => {
        const age = signupAge($('#dob').value), minor = age >= 0 && age < 18;
        const ok = { name: val('name').length >= 2 && val('name').length <= 60, dob: age >= 6 && age <= 100 };
        Object.entries(ok).forEach(([k, v]) => $(`[data-ok="${k}"]`)?.classList.toggle('on', v));
        $('#guardian-box').hidden = !minor;
        $('#submit').disabled = !(ok.name && ok.dob && $('#terms').checked && (!minor || $('#guardian').checked));
        return !$('#submit').disabled;
      };
      window.signupCheck = check;
      f.addEventListener('input', check); f.addEventListener('change', check);
      check();
      f.addEventListener('submit', e => {
        e.preventDefault(); if (!check()) return;
        const minor = signupAge($('#dob').value) < 18;
        // dob stays on this device; the cloud profile gets the birth year only
        const user = { ...S.user, name: val('name'), dob: dobIso($('#dob').value), gender: F.gender, consent: { terms: true, guardian: minor && $('#guardian').checked } };
        if (S.user) {
          if (!learningSessionCurrent()) return;
          S.user = user;
        } else {
          if (store.get('user', null)) return;
          startLearningAccount(user);
        }
        save(); if (F.role === 'tourist') applyTouristRole(); location.hash = '#place'; syncAccount();
      });
    },
  };
function maskDobInput(ev, el) { maskDob(el); }
