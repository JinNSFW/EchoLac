'use strict';
// A short in-memory clip. This module never uploads; lib/directions-practice.js may score `clip` after consent.
function createDirectionsRecorder(onChange, maxMs = 30000) {
  let active, url, clip;
  const emit = state => onChange(state, url);
  const stopTracks = stream => stream?.getTracks().forEach(track => track.stop());

  function release(attempt) {
    if (active === attempt) active = undefined;
    clearTimeout(attempt.timer);
    stopTracks(attempt.stream);
  }

  function clearClip() {
    if (url) URL.revokeObjectURL(url);
    url = clip = undefined;
  }

  function reset() {
    if (active) release(active);
    clearClip();
    emit('idle');
  }

  function fail(attempt, state = 'failed') {
    if (active !== attempt) return;
    release(attempt);
    emit(state);
  }

  async function start() {
    if (active) return;
    clearClip();
    stopAudio();
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder !== 'function') {
      emit('unsupported');
      return;
    }
    const attempt = { chunks: [] };
    active = attempt;
    emit('requesting');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: ASR_MIC, video: false });
      if (active !== attempt) {
        stopTracks(stream);
        return;
      }
      attempt.stream = stream;
      const recorder = attempt.recorder = new MediaRecorder(stream);
      recorder.addEventListener('dataavailable', event => {
        if (active === attempt && event.data.size) attempt.chunks.push(event.data);
      });
      recorder.addEventListener('error', () => fail(attempt));
      recorder.addEventListener('stop', () => {
        if (active !== attempt) return;
        // Keep whatever was captured, even when the browser ended the mic itself (tab switch, call, track ended).
        if (!attempt.chunks.length) {
          fail(attempt);
          return;
        }
        try {
          clip = new Blob(attempt.chunks, { type: recorder.mimeType || attempt.chunks[0].type });
          url = URL.createObjectURL(clip);
          release(attempt);
          emit('ready');
        } catch {
          fail(attempt);
        }
      });
      recorder.start();
      attempt.timer = setTimeout(stop, maxMs);
      emit('recording');
    } catch (error) {
      fail(attempt, ['NotAllowedError', 'SecurityError'].includes(error?.name) ? 'denied' : 'failed');
    }
  }

  function stop() {
    const attempt = active;
    if (attempt && !attempt.recorder) { reset(); return; } // still waiting for the mic: cancel, never start hidden
    if (attempt?.recorder?.state !== 'recording') return;
    clearTimeout(attempt.timer);
    emit('finishing');
    try {
      attempt.recorder.stop();
    } catch {
      fail(attempt);
    }
  }

  return { start, stop, reset, get clip() { return clip; } };
}
