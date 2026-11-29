'use strict';

const voicePracticeSeconds = { story: 60, guide: 30 };
// Same builder as the server's guide-scripts.json; a test checks they match for every place.
function voiceGuideScript(place) {
  const facts = (place.interestingFacts || []).slice(0, 2).map(f => f.en);
  return [`Welcome to ${place.name.en}.`, place.description.en, ...facts, 'Thank you for visiting with me.'].join(' ');
}

function voicePracticeCloudAllowed() {
  const account = S.user;
  return Boolean(account?.voiceConsentAt && cloudUserId()
    && (!account.dob || signupAge(account.dob) >= 18) && navigator.onLine !== false);
}

async function voicePracticeRequest(payload, signal) {
  if (!voicePracticeCloudAllowed()) throw asrFail('privacy');
  const client = await cloudClient();
  const session = (await client?.auth.getSession())?.data?.session;
  if (!session?.access_token || session.user?.id !== cloudUserId()) throw asrFail('auth');
  if (!voicePracticeCloudAllowed() || signal.aborted) throw asrFail('privacy');
  const response = await fetch(CLOUD.url + '/functions/v1/voice-practice', {
    method: 'POST', signal: AbortSignal.any([signal, cloudSignal(), AbortSignal.timeout(50000)]),
    headers: { Authorization: 'Bearer ' + session.access_token, apikey: CLOUD.key, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw asrFail(body.error || 'unavailable');
  return body;
}

async function voicePracticeFeedback(mode, clip, readSample, signal, placeId) {
  let samples, wav;
  try {
    const maxSamples = voicePracticeSeconds[mode] * ASR_RATE;
    samples = await asrDecode(clip, maxSamples);
    if (!pronAudible(samples)) throw asrFail('empty');
    wav = pronWav(samples);
    return await voicePracticeRequest({ mode, consent: true, audio: pronBase64(wav), ...(readSample && { readSample: true, place: placeId }) }, signal);
  } finally {
    samples?.fill(0);
    wav?.fill(0);
  }
}
