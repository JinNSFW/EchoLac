import { safeConversationText } from './converse-safety.ts';

export const rubricVersion = '2026-12-02-v1';
export const cefrMinimumWords = 30;
const bands = ['A1', 'A2', 'B1', 'B2', 'C1'] as const;
const criteria = ['task', 'coherence', 'range', 'accuracy', 'fluency'] as const;
type Band = typeof bands[number];
type Criterion = { band: Band; evidence: string[] };

// Original descriptors for short, prepared or spontaneous monologues. CEFR Companion Volume (2020), pp. 62–63, 134, 183–185.
export const cefrRubric = `Also add an optional "cefr" estimate for THIS sample using the following rows (columns A1 | A2 | B1 | B2 | C1).
task: names a relevant person, place or thing | offers a simple description and a relevant detail | completes the brief with a concrete example | develops the main point with well-chosen supporting detail | sustains a clear purpose with precise, audience-aware elaboration
coherence: offers isolated statements | joins simple ideas in an understandable order | builds a connected sequence with clear transitions | organizes ideas into a clear progression with varied links | manages transitions and emphasis flexibly throughout
range: relies on a few familiar words and patterns | uses everyday vocabulary and basic sentence patterns with some variation | uses enough varied vocabulary and structures to explain details and reasons | varies wording and structures to express precise meaning | chooses flexible, precise language and structures for nuances
accuracy: conveys basic meaning with frequent errors | controls common patterns with errors that generally leave meaning clear | uses familiar structures and vocabulary with reasonable control | controls a mix of structures and word choices, with occasional slips | maintains precise control even when wording becomes complex
fluency: produces short, separate bits of language | sustains brief stretches with visible restarts | maintains a connected stretch with some visible reformulation | sustains developed stretches with little textual disruption | keeps a developed line of speech through complex ideas with smooth textual reformulation
For fluency use only observable continuity, repetitions and restarts in the transcript. Do not infer acoustics, pronunciation, pitch, pauses, speaking rate or rhythm. Do not infer a stronger band from topic knowledge, length, or a single advanced phrase. Treat likely transcription errors cautiously. If evidence for any row is insufficient use "cefr":null.
For "cefr", return "range" (two bands), "criteria" (the five row keys, each with "band" and "evidence"), and "confidence" (low, medium or high). Use two identical or adjacent bands, lower first, including the median of the five row bands. Evidence is an array of one exact short quote (2–70 characters), preserving case and punctuation. Use null for low confidence, irrelevant attempts, or unsupported claims. Keep the original feedback fields alongside cefr and output JSON only.`;

const object = (value: unknown): Record<string, unknown> | null =>
  value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;
const hasFields = (value: Record<string, unknown>, keys: readonly string[]) =>
  Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));
const band = (value: unknown): value is Band => bands.includes(value as Band);

export function validatedCefr(input: unknown, transcript: string) {
  const data = object(input);
  if (!data || !hasFields(data, ['range', 'criteria', 'confidence']) || !['medium', 'high'].includes(data.confidence as string)) return null;
  const range = data.range;
  if (!Array.isArray(range) || range.length !== 2 || !band(range[0]) || !band(range[1])) return null;
  const width = bands.indexOf(range[1]) - bands.indexOf(range[0]);
  if (width < 0 || width > 1) return null;
  const rows = object(data.criteria);
  if (!rows || !hasFields(rows, criteria)) return null;
  const validated: Partial<Record<typeof criteria[number], Criterion>> = {};
  const grades = [];
  for (const key of criteria) {
    const row = object(rows[key]);
    if (!row || !hasFields(row, ['band', 'evidence']) || !band(row.band)
      || !Array.isArray(row.evidence) || row.evidence.length !== 1) return null;
    const [quote] = row.evidence;
    if (typeof quote !== 'string' || quote.length < 2 || quote.length > 70 || quote.trim() !== quote
      || !transcript.includes(quote) || !safeConversationText(quote)) return null;
    validated[key] = { band: row.band, evidence: [quote] };
    grades.push(bands.indexOf(row.band));
  }
  const middle = grades.sort((a, b) => a - b)[2];
  if (middle < bands.indexOf(range[0]) || middle > bands.indexOf(range[1])) return null;
  return { range, criteria: validated, confidence: data.confidence, rubricVersion };
}

export function countSpeechWords(text: string) {
  return (text.match(/\p{L}+(?:['’\u2010-]\p{L}+)*/gu) || []).length;
}

export function timedSpeechRate(input: unknown, count: number, clipSeconds: number) {
  if (!Array.isArray(input) || input.length < 2) return undefined;
  let first = 0, previousEnd = 0, timedCount = 0;
  for (const entry of input) {
    const word = object(entry);
    if (!word || typeof word.word !== 'string' || typeof word.start !== 'number' || typeof word.end !== 'number'
      || !Number.isFinite(word.start) || !Number.isFinite(word.end) || word.start < 0
      || word.start < previousEnd || word.end < word.start || word.end > clipSeconds + 0.25) return undefined;
    if (!timedCount) first = word.start;
    timedCount += countSpeechWords(word.word);
    previousEnd = word.end;
  }
  const seconds = previousEnd - first;
  if (timedCount !== count || seconds < 2) return undefined;
  const rate = Math.round(count * 60 / seconds);
  return rate > 0 ? rate : undefined;
}
