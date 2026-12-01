'use strict';

const VOICE_CEFR_BANDS = ['A1', 'A2', 'B1', 'B2', 'C1'];
const VOICE_CEFR_CRITERIA = ['task', 'coherence', 'range', 'accuracy', 'fluency'];
const VOICE_CEFR_ITEM = /^cefr:[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const VOICE_CEFR_RETENTION = 10;

function voiceCefrSnapshot(data) {
  const { range, criteria, confidence, rubricVersion } = data || {};
  if (!Array.isArray(range) || range.length !== 2 || !VOICE_CEFR_BANDS.includes(range[0])
    || !VOICE_CEFR_BANDS.includes(range[1]) || !['medium', 'high'].includes(confidence)
    || typeof rubricVersion !== 'string' || !/^\d{4}-\d{2}-\d{2}-v\d+$/.test(rubricVersion)) return null;
  const width = VOICE_CEFR_BANDS.indexOf(range[1]) - VOICE_CEFR_BANDS.indexOf(range[0]);
  if (width < 0 || width > 1) return null;
  const ratings = {};
  for (const key of VOICE_CEFR_CRITERIA) {
    const band = criteria?.[key]?.band;
    if (!VOICE_CEFR_BANDS.includes(band)) return null;
    ratings[key] = { band };
  }
  return { range: [...range], criteria: ratings, confidence, rubricVersion };
}

function normalizeVoiceCefrRecord(data) {
  if (typeof data?.id !== 'string' || !VOICE_CEFR_ITEM.test(data.id) || typeof data.scoredAt !== 'string') return null;
  const at = Date.parse(data.scoredAt), value = voiceCefrSnapshot(data);
  if (!Number.isFinite(at) || at > Date.now() + 864e5 || !value) return null;
  return { id: data.id, scoredAt: new Date(at).toISOString(), ...value };
}

function latestVoiceCefr(records) {
  const known = new Map();
  for (const row of records) {
    const safe = normalizeVoiceCefrRecord(row);
    if (safe && !known.has(safe.id)) known.set(safe.id, safe);
  }
  return [...known.values()].sort((a, b) => b.scoredAt.localeCompare(a.scoredAt) || a.id.localeCompare(b.id)).slice(0, 3);
}

function voiceCefrHistory() {
  const rows = store.get('voice-cefr', []);
  return latestVoiceCefr(Array.isArray(rows) ? rows : []);
}

function voiceCefrMedian(records) {
  const recent = latestVoiceCefr(records);
  if (recent.length < 3) return null;
  return [0, 1].map(end => recent.map(row => VOICE_CEFR_BANDS.indexOf(row.range[end]))
    .sort((a, b) => a - b)[1]).map(index => VOICE_CEFR_BANDS[index]);
}

async function updateVoiceCefrHistory(owner, session, update) {
  const run = () => {
    if (!owner || owner !== learningOwner || session !== learningId || !learningSessionCurrent()) return;
    return update(voiceCefrHistory());
  };
  try { return await (navigator.locks?.request ? navigator.locks.request('echolac-cefr:' + owner, run) : run()); }
  catch { return undefined; }
}

function saveVoiceCefr(id, snapshot, owner, session) {
  const saved = normalizeVoiceCefrRecord({ ...snapshot, id, scoredAt: new Date().toISOString() });
  if (!saved) return;
  return updateVoiceCefrHistory(owner, session, history => {
    if (history.some(row => row.id === id)) return;
    if (!store.set('voice-cefr', latestVoiceCefr([saved, ...history]))) return;
    // The source constraint allows only lesson/user. Leave source at its lesson default;
    // item_id's cefr: prefix identifies estimate rows. Review only reads word:* keys.
    const { id: item_id, ...fsrs_state } = saved;
    if (queueUpsert('srs_cards', { item_id, fsrs_state, due: saved.scoredAt })) void flushSync();
  });
}

async function trimVoiceCefrRows(client, uid) {
  const ownerIsCurrent = () => cloudUserId() === uid && learningSessionCurrent();
  try {
    const batchSize = 100;
    while (ownerIsCurrent() && navigator.onLine !== false) {
      // Read outside the newest ten each time. Deleting by exact IDs is safe across retries and devices.
      const { data, error } = await withCloudSignal(client.from('srs_cards').select('item_id')
        .eq('user_id', uid).like('item_id', 'cefr:%').order('due', { ascending: false, nullsFirst: false })
        .order('item_id', { ascending: true }).range(VOICE_CEFR_RETENTION, VOICE_CEFR_RETENTION + batchSize - 1));
      if (error || !ownerIsCurrent() || !Array.isArray(data) || !data.length) return;
      const ids = data.map(row => row.item_id).filter(id => typeof id === 'string' && id.startsWith('cefr:'));
      if (!ids.length) return;
      const deleted = await withCloudSignal(client.from('srs_cards').delete().eq('user_id', uid)
        .like('item_id', 'cefr:%').in('item_id', ids).select('item_id'));
      if (deleted.error || !deleted.data?.length || data.length < batchSize) return;
    }
  } catch { /* another sync can retry cleanup */ }
}

function pullVoiceCefr(rows, owner, session) {
  return updateVoiceCefrHistory(owner, session, history => {
    const remote = rows.filter(row => typeof row?.item_id === 'string' && VOICE_CEFR_ITEM.test(row.item_id))
      .map(row => ({ ...row.fsrs_state, id: row.item_id }));
    if (remote.length) store.set('voice-cefr', latestVoiceCefr([...history, ...remote]));
  });
}
