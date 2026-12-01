'use strict';

const voicePracticeCopy = {
  story: {
    title: ['Kể chuyện quê hương 1 phút', 'My hometown in one minute'],
    prompt: ['Kể bằng tiếng Anh về một nơi, món ăn hoặc kỷ niệm ở quê bạn.', 'Tell a short story in English about a place, a dish or a memory from your hometown.'],
    frames: ['In my hometown, there is…', 'One thing I remember is…', 'This is special to me because…'],
    check: [
      ['Giới thiệu chủ đề ngay từ đầu', 'I introduced the topic at the start'],
      ['Kể một chi tiết cụ thể', 'I shared one specific detail'],
      ['Kết lại bằng cảm nghĩ hoặc lý do', 'I ended with a feeling or a reason'],
    ],
    next: [
      ['Mở đầu bằng cách nói bạn sẽ kể về điều gì.', 'Start by saying what your story is about.'],
      ['Thêm một chi tiết cụ thể mà người nghe có thể hình dung.', 'Add one specific detail the listener can picture.'],
      ['Kết thúc bằng lý do điều này có ý nghĩa với bạn.', 'End by saying why it matters to you.'],
    ],
  },
  guide: {
    title: ['Hướng dẫn viên tập sự', 'Be a tour guide in 30 seconds'],
    prompt: ['Hãy tưởng tượng bạn đang giới thiệu nơi này cho một du khách bằng tiếng Anh.', 'Imagine you are introducing this place to a visitor in English.'],
    frames: ['Welcome to…', 'One thing you can see here is…', 'I would recommend…'],
    check: [
      ['Chào khách và nói tên địa danh', 'I greeted the visitor and named the place'],
      ['Mô tả một điểm khách có thể nhìn thấy', 'I described one thing a visitor can see'],
      ['Kết bằng một gợi ý cho khách', 'I ended with a suggestion for the visitor'],
    ],
    next: [
      ['Mở đầu bằng lời chào và tên địa danh.', 'Start with a greeting and the landmark name.'],
      ['Mô tả một chi tiết bạn nhìn thấy ở đó.', 'Describe one detail you can see there.'],
      ['Kết thúc bằng một gợi ý ngắn cho du khách.', 'End with one short suggestion for the visitor.'],
    ],
  },
};

function voiceGuideButton(placeId) {
  if (!loc(placeId)) return '';
  return `<button type="button" class="btn soft mt-16" aria-haspopup="dialog" data-click="openVoicePractice" data-args="${esc(JSON.stringify(['guide', placeId]))}">${icon('mic')} ${V('Hướng dẫn viên tập sự · 30 giây', 'Trainee guide · 30 seconds')}</button>`;
}

function voicePracticeHtml(spec, place, seconds) {
  const words = place?.vocab.slice(0, 3).filter(w => typeof w?.word === 'string') || [];
  return `<div id="voice-practice">
    <h2 id="voice-title" tabindex="-1">${V(...spec.title)}</h2>
    ${place ? `<p class="mt-8"><strong>${esc(L(place.name))}</strong></p>` : ''}
    <p class="mt-8">${V(...spec.prompt)}</p>
    ${place ? `<details class="mt-16"><summary>${V('Bài giới thiệu mẫu', 'Sample introduction')}</summary>
      <p class="mt-8" lang="en">${esc(voiceGuideScript(place))}</p>
      </details>
      <button class="btn soft mt-8" data-voice-listen type="button">${V('Nghe mẫu', 'Listen to the sample')}</button>
      <p class="small muted mt-8" data-voice-model-status role="status"></p>` : ''}
    <details class="mt-16"><summary>${V('Gợi ý để bắt đầu', 'Sentence starters')}</summary>
      <p class="mt-8" lang="en">${spec.frames.map(esc).join('<br>')}</p>
      ${words.length ? `<p class="mt-8"><span lang="en">${words.map(w => esc(w.word)).join(' · ')}</span></p>` : ''}
    </details>
    <p class="small muted mt-16">${V('Chỉ kể về nơi công cộng hoặc kỷ niệm chung. Tránh nói tên đầy đủ, trường học, địa chỉ hoặc thông tin liên hệ. Ghi âm để nghe lại được giữ tạm trên máy này.', 'Talk about a public place or a general memory. Avoid full names, schools, addresses and contact details. Recordings for playback are held temporarily on this device.')}</p>
    <p class="mt-16"><strong data-voice-time role="timer" aria-label="${V('Thời gian còn lại', 'Time remaining')}">${voicePracticeClock(seconds)}</strong></p>
    <p class="small muted mt-8" data-voice-status role="status"></p>
    <p class="small mt-8" data-voice-cefr-goal role="status" hidden></p>
    <button class="btn mt-8" type="button" data-voice-record>${icon('mic')} ${V('Ghi âm', 'Record')}</button>
    <button class="btn white mt-8" type="button" data-voice-timer>${V('Bấm giờ, không ghi âm', 'Start timer without recording')}</button>
    <audio class="mt-8" data-voice-audio hidden controls controlslist="nodownload noremoteplayback" disableremoteplayback preload="none" aria-label="${V('Nghe lại lượt nói', 'Replay this attempt')}"></audio>
    <fieldset class="mt-16 voice-checklist">
      <legend><strong>${V('Tự kiểm tra sau khi nói', 'Check your own attempt')}</strong></legend>
      ${spec.check.map(item => `<label class="row mt-8"><input type="checkbox" data-voice-check> ${V(...item)}</label>`).join('')}
    </fieldset>
    <div class="mt-16" data-voice-cloud hidden>
      ${place ? `<label class="row"><input type="checkbox" data-voice-reading> ${V('Tôi đã đọc bài mẫu trong bản ghi này.', 'I read the sample in this recording.')}</label>` : ''}
      <label class="row"><input type="checkbox" data-voice-consent> ${V('Tôi đồng ý gửi lượt ghi này tới Groq để chép lời. Với bài tự nói, AI dùng phần chữ đã kiểm tra để góp ý và có thể lưu ước lượng chưa kiểm định vào tài khoản.', 'I agree to send this recording to Groq for transcription. For free speaking, AI uses the screened transcript for feedback and may save an unvalidated estimate to my account.')}</label>
      <button class="btn soft mt-8" type="button" data-voice-send disabled>${V('Gửi để nhận góp ý', 'Send for feedback')}</button>
    </div>
    <div class="mt-8" data-voice-result aria-live="polite"></div>
    <button class="btn white mt-16" type="button" data-voice-close>${V('Đóng', 'Close')}</button>
  </div>`;
}

function voicePracticeClock(seconds) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

function openVoicePractice(mode, placeId) {
  const spec = Object.hasOwn(voicePracticeCopy, mode) && voicePracticeCopy[mode];
  const place = mode === 'guide' ? loc(placeId) : null;
  if (!spec || mode === 'guide' && !place) return;
  const seconds = voicePracticeSeconds[mode];
  let close = () => {};
  const opener = document.activeElement;
  openSheet(voicePracticeHtml(spec, place, seconds), () => {
    close();
    if (opener?.isConnected) opener.focus();
  });
  const root = $('#voice-practice'), sheet = root.closest('.sheet');
  sheet.setAttribute('aria-labelledby', 'voice-title');
  close = bindVoicePractice(root, mode, spec, seconds, place?.id);
  $('#voice-title').focus();
}

function bindVoicePractice(root, mode, spec, seconds, placeId) {
  const el = name => root.querySelector(`[data-voice-${name}]`);
  const time = el('time'), record = el('record'), timer = el('timer'), audio = el('audio');
  const consent = el('consent'), cloud = el('cloud'), send = el('send'), result = el('result');
  const listen = el('listen'), reading = el('reading');
  const controller = new AbortController(), { signal } = controller;
  let countdown, speaking = false, timed = false, eligible = false, sending = false, state = 'idle';
  let cefrAttempt;
  const message = text => { el('status').textContent = text; };
  const halt = () => clearInterval(countdown);
  const setTime = value => { time.textContent = voicePracticeClock(value); };
  const updateCloud = () => {
    cloud.hidden = !eligible || state !== 'ready';
    consent.disabled = sending;
    if (reading) reading.disabled = sending;
    send.disabled = sending || !consent.checked || cloud.hidden;
  };

  function countDown(done) {
    halt();
    const end = performance.now() + seconds * 1000;
    setTime(seconds);
    countdown = setInterval(() => {
      const remaining = Math.max(0, Math.ceil((end - performance.now()) / 1000));
      setTime(remaining);
      if (!remaining) { halt(); done(); }
    }, 250);
  }

  const recorder = createDirectionsRecorder((next, url) => {
    state = next;
    if (signal.aborted) return;
    if (state === 'recording') countDown(() => {});
    else halt();
    const active = state === 'recording' || state === 'requesting' || state === 'finishing';
    record.disabled = state === 'requesting' || state === 'finishing';
    timer.disabled = active;
    if (listen) listen.disabled = active;
    record.textContent = state === 'recording' ? V('Dừng ghi âm', 'Stop recording') : V('Ghi âm', 'Record');
    audio.hidden = state !== 'ready';
    if (url) audio.src = url;
    else audio.removeAttribute('src');
    const labels = {
      idle: '', requesting: V('Đang xin quyền micro…', 'Waiting for microphone access…'),
      recording: V('Đang ghi âm…', 'Recording…'), finishing: V('Đang chuẩn bị bản ghi…', 'Preparing the recording…'),
      ready: V('Bạn có thể nghe lại và tự kiểm tra.', 'Listen back and check your attempt.'),
      denied: V('Micro đang bị chặn. Bạn vẫn có thể bấm giờ để luyện nói.', 'Microphone access is blocked. You can still practise with the timer.'),
      unsupported: V('Trình duyệt chưa hỗ trợ ghi âm. Bạn vẫn có thể bấm giờ để luyện nói.', 'This browser cannot record audio. You can still practise with the timer.'),
      failed: V('Chưa thu được bản ghi. Thử lại hoặc luyện với đồng hồ.', 'No recording was captured. Try again or practise with the timer.'),
    };
    message(labels[state]);
    updateCloud();
  }, seconds * 1000);

  function resetAttempt() {
    audio.pause();
    stopAudio();
    recorder.reset();
    cefrAttempt = undefined;
    result.textContent = '';
    consent.checked = false;
    if (reading) reading.checked = false;
    root.querySelectorAll('[data-voice-check]').forEach(input => { input.checked = false; });
    setTime(seconds);
  }

  function stopTimer() {
    halt();
    timed = false;
    record.disabled = false;
    timer.textContent = V('Bấm giờ, không ghi âm', 'Start timer without recording');
    message(V('Bạn có thể tự kiểm tra lượt nói.', 'Check your attempt below.'));
  }

  record.onclick = () => {
    if (state === 'recording') return recorder.stop();
    if (sending) return;
    resetAttempt();
    void recorder.start();
  };
  timer.onclick = () => {
    if (timed) return stopTimer();
    if (sending) return;
    resetAttempt();
    timed = true;
    record.disabled = true;
    if (listen) listen.disabled = false;
    timer.textContent = V('Dừng đồng hồ', 'Stop timer');
    message(V('Đang bấm giờ…', 'Timer running…'));
    countDown(stopTimer);
  };
  if (listen) {
    const playLabel = V('Nghe mẫu', 'Listen to the sample');
    const status = el('model-status');
    const script = voiceGuideScript(loc(placeId));
    if (!('speechSynthesis' in window)) {
      listen.disabled = true;
      status.textContent = V('Chưa mở: trình duyệt này không có giọng đọc. Bạn có thể đọc bài mẫu ở trên.', 'Not available: this browser has no speech synthesis. You can read the script above.');
    }
    audio.onplay = () => { stopAudio(); speaking = false; listen.textContent = playLabel; };
    listen.onclick = async () => {
      if (speaking) { stopAudio(); return; }
      audio.pause();
      speaking = true;
      listen.textContent = V('Dừng mẫu', 'Pause the sample');
      await speakSynth(script);
      speaking = false;
      if (!signal.aborted) listen.textContent = playLabel;
    };
  }
  consent.onchange = updateCloud;
  if (reading) reading.onchange = () => { consent.checked = false; updateCloud(); };
  send.onclick = async () => {
    if (!eligible || !consent.checked || !recorder.clip || sending) return;
    sending = true;
    updateCloud();
    record.disabled = timer.disabled = true;
    result.textContent = V('Đang nhận góp ý…', 'Getting feedback…');
    const readSample = reading?.checked === true, owner = learningOwner, session = learningId;
    if (!readSample && !cefrAttempt && globalThis.crypto?.randomUUID) cefrAttempt = 'cefr:' + globalThis.crypto.randomUUID();
    try {
      const feedback = await voicePracticeFeedback(mode, recorder.clip, readSample, signal, placeId);
      if (!signal.aborted && owner === learningOwner && session === learningId && learningSessionCurrent()) {
        showVoicePracticeFeedback(result, spec, feedback);
        if (!readSample && !isTouristUI() && cefrAttempt && feedback.cefr) void saveVoiceCefr(cefrAttempt, feedback.cefr, owner, session);
      }
    } catch (error) {
      if (!signal.aborted) result.textContent = error?.reason === 'empty' && !readSample
        ? V('Chưa đủ dữ liệu để ước lượng. Hãy thử ghi lại ở nơi yên tĩnh.', 'Not enough data for an estimate. Try recording again in a quiet place.')
        : error?.reason === 'empty' ? V('Chưa nghe rõ lời nói. Hãy thử ghi lại ở nơi yên tĩnh.', 'Speech was unclear. Try recording again in a quiet place.')
        : V('Góp ý trực tuyến chưa mở lúc này. Bạn vẫn có thể nghe lại và tự kiểm tra.', 'Online feedback is unavailable right now. You can still listen back and check your attempt.');
    } finally {
      if (!signal.aborted) {
        sending = false;
        consent.checked = false;
        record.disabled = timer.disabled = false;
        updateCloud();
      }
    }
  };
  if (voicePracticeCloudAllowed()) void voicePracticeRequest({ mode }, signal).then(
    reply => { if (!signal.aborted) { eligible = reply.available === true; updateCloud(); } },
    () => {},
  );
  const keydown = event => {
    if (event.key === 'Escape') {
      event.preventDefault();
      if (root.classList.contains('voice-cefr-detail-open')) closeVoiceCefrDetails(root);
      else closeSheet();
    }
    if (event.key !== 'Tab') return;
    const focusable = [...root.querySelectorAll('button, summary, input, audio[controls]')]
      .filter(node => !node.disabled && !node.closest('[hidden]') && node.getClientRects().length);
    const first = focusable[0], last = focusable.at(-1);
    if (event.shiftKey && (document.activeElement === first || document.activeElement?.matches('#voice-title, #voice-cefr-detail-title'))) {
      event.preventDefault(); last?.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault(); first?.focus();
    }
  };
  el('close').onclick = closeSheet;
  root.addEventListener('keydown', keydown);
  window.addEventListener('storage', event => {
    if ((event.key === null || event.key === 'lt:user' || event.key === 'lt:cloud-owner') && !learningSessionCurrent()) {
      result.textContent = '';
      closeSheet();
    }
  }, { signal });
  document.addEventListener('visibilitychange', () => { if (document.hidden) closeSheet(); }, { signal });
  return () => {
    controller.abort();
    halt();
    audio.pause();
    stopAudio();
    audio.removeAttribute('src');
    recorder.reset();
  };
}

function showVoicePracticeFeedback(target, spec, data) {
  if (data.kind === 'read-aloud' && Number.isInteger(data.matched) && Number.isInteger(data.total)
    && data.matched >= 0 && data.total > 0 && data.matched <= data.total) {
    target.innerHTML = `<h3>${V('Đối chiếu từ với bài mẫu', 'Word match against the sample')}</h3>
      <p class="mt-8">${V(`Nhận dạng khớp ${data.matched}/${data.total} từ trong bài mẫu.`, `Speech recognition matched ${data.matched}/${data.total} words in the sample.`)}</p>
      <p class="small muted mt-8">${V('Kết quả có thể thay đổi theo tiếng ồn và cách hệ thống nhận dạng giọng nói.', 'The result can vary with background noise and speech recognition.')}</p>`;
    return;
  }
  const sections = ['opening', 'detail', 'closing'];
  const strong = sections.indexOf(data.strength), next = sections.indexOf(data.next);
  if (strong < 0 || next < 0 || typeof data.quote !== 'string' || typeof data.try !== 'string') throw asrFail('unavailable');
  target.innerHTML = `<div data-cefr-feedback><h3>${V('Góp ý từ bản chép lời', 'Feedback from the transcript')}</h3>
    <p class="mt-8">${V(...spec.check[strong])} <q lang="en">${esc(data.quote)}</q></p>
    <p class="mt-8">${V(...spec.next[next])}</p>
    <p class="mt-8">${V('Thử câu này', 'Try this sentence')} <q lang="en">${esc(data.try)}</q></p>
    ${Array.isArray(data.revisions) && data.revisions.length ? `<ul class="mt-8">
      ${data.revisions.slice(0, 2).map(({ from, to }) => `<li><del lang="en">${esc(from)}</del> → <q lang="en">${esc(to)}</q></li>`).join('')}
    </ul>` : ''}</div>${voiceCefrResultHtml(data)}`;
}
