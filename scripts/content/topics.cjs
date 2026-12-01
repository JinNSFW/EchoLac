'use strict';
// Grammar topics A1-B2. Topic selection follows the CEFR-J Grammar Profile (cefrjRef = its item ID); rule wording is our own.
// Each topic has a CURATED closed choice set (choices) so wrong options read naturally; the gap token is regex group 1.
const MONTHS = 'january|february|march|april|may|june|july|august|september|october|november|december';
const DAYS = 'monday|tuesday|wednesday|thursday|friday|saturday|sunday';
const t = (id, level, vi, en, ruleVi, ruleEn, ex, choices, match, cefrjRef, long) =>
  ({ id, level, title: { vi, en }, rule: { vi: `${ruleVi}\nVí dụ: ${ex}`, en: `${ruleEn}\nExample: ${ex}` }, choices, match: match.source, cefrjRef, ...(long && { long: true }) });

const TOPICS = [
  t('be-present', 'A1', 'am / is / are', 'am / is / are', 'I đi với am; he, she, it và danh từ số ít đi với is.', 'Use am with I; is with he, she, it and singular nouns.',
    'She is a teacher. We are friends.', ['am', 'is', 'are'], /\b(am|is|are)\b/, '1'),
  t('have-has', 'A1', 'have / has', 'have / has', 'Chủ ngữ he, she, it dùng has; các chủ ngữ còn lại dùng have.', 'Use has with he, she, it; use have with all other subjects.',
    'He has a bike. They have two cats.', ['have', 'has'], /\b(have|has)\b/, '60'),
  t('a-an', 'A1', 'a / an', 'a / an', 'Dùng an trước âm nguyên âm, dùng a trước âm phụ âm.', 'Use an before a vowel sound and a before a consonant sound.',
    'an apple, a book.', ['a', 'an'], /\b(a|an)\b/, '13'),
  t('this-that', 'A1', 'this / that', 'this / that', 'This chỉ vật ở gần người nói, that chỉ vật ở xa.', 'This points to something near the speaker; that to something farther away.',
    'This is my phone. That is your bag.', ['this', 'that'], /\b(this|that)\b/, '8'),
  t('do-does', 'A1', 'do / does', 'do / does', 'Câu hỏi và phủ định ở hiện tại đơn: does với he, she, it; do với các chủ ngữ còn lại.', 'In present simple questions and negatives, use does with he, she, it and do with the rest.',
    'Does she like tea? Do you like tea?', ['do', 'does'], /\b(do|does)\b/, '59'),
  t('was-were', 'A1', 'was / were', 'was / were', 'Quá khứ của be: was đi với I, he, she, it; were đi với we, you, they.', 'Past of be: was with I, he, she, it; were with we, you, they.',
    'I was tired. They were late.', ['was', 'were'], /\b(was|were)\b/, '64'),
  t('can-cant', 'A1', "can / can't", "can / can't", 'Can nói về khả năng, can\'t nói về điều không thể; sau cả hai là động từ nguyên mẫu.', "Can is for ability and can't says something is not possible; a base verb follows both.",
    "I can swim. He can't drive.", ['can', "can't"], /\b(can't|can)\b/, '123'),
  t('there-is-are', 'A1', 'there is / there are', 'there is / there are', 'There is đi với danh từ số ít hoặc không đếm được; there are đi với danh từ số nhiều.', 'Use there is with singular or uncountable nouns and there are with plural nouns.',
    'There is a park. There are two parks.', ['is', 'are'], /\bthere (is|are)\b/, '146'),
  t('present-continuous', 'A1', 'Hiện tại tiếp diễn: am / is / are + V-ing', 'Present continuous: am / is / are + -ing', 'Việc đang xảy ra: be (am/is/are theo chủ ngữ) + động từ thêm -ing.', 'For actions happening now: the right form of be + verb with -ing.',
    'He is reading. We are eating.', ['am', 'is', 'are'], /\b(am|is|are) (?:not )?\w+ing\b/, '61'),
  t('in-on-at', 'A1', 'in / on / at (thời gian)', 'in / on / at (time)', 'At với giờ, on với thứ và ngày, in với tháng, năm, mùa và buổi trong ngày.', 'Use at for clock times, on for days and dates, in for months, years, seasons and parts of the day.',
    'at 7 o\'clock, on Monday, in July.', ['in', 'on', 'at'],
    new RegExp(`\\b(in|on|at) (?:the (?:morning|afternoon|evening)|night|noon|midnight|\\d{1,2}(?::\\d\\d)?(?: ?o'clock)?|(?:${DAYS})s?|(?:${MONTHS})|summer|winter|spring|autumn|\\d{4})\\b`), '21'),
  t('some-any', 'A1', 'some / any', 'some / any', 'Dùng some trong câu khẳng định; dùng any trong câu phủ định và câu hỏi.', 'Use some in positive sentences and any in negatives and questions.',
    'I have some milk. I don\'t have any milk.', ['some', 'any'], /\b(some|any)\b/, '15'),

  t('much-many', 'A2', 'much / many', 'much / many', 'Many đi với danh từ đếm được số nhiều; much đi với danh từ không đếm được.', 'Use many with plural countable nouns and much with uncountable nouns.',
    'many books, much water.', ['much', 'many'], /\b(much|many)\b/, '18'),
  t('comparative-than', 'A2', 'So sánh hơn: -er / more ... than', 'Comparatives: -er / more ... than', 'Tính từ ngắn thêm -er, tính từ dài dùng more; cả hai đều đi với than để so sánh hai đối tượng.',
    'Short adjectives take -er and long ones use more; both are followed by than to compare two things.',
    'Tom is taller than Ann. This book is more interesting than that one.', ['than', 'then', 'as'], /\b(?:\w{3,}er|more \w+|less \w+|better|worse) (than)\b/, '39'),
  t('past-did', 'A2', 'Quá khứ đơn: did', 'Past simple: did', 'Câu hỏi và phủ định ở quá khứ đơn dùng did cho mọi chủ ngữ, theo sau là động từ nguyên mẫu.', 'Past simple questions and negatives use did with every subject, followed by the base verb.',
    'Did you call her yesterday?', ['did', 'do', 'does'], /\b(did)\b(?= (?:you|he|she|they|we|it|i|not)\b)(?=[^.?!]*\b(?:yesterday|ago|last (?:night|week|year|month|summer)|in (?:19|20)\d\d)\b)/, '54'),
  t('there-was-were', 'A2', 'there was / there were', 'there was / there were', 'Quá khứ của there is/are: there was với số ít, there were với số nhiều.', 'Past of there is/are: there was with singular nouns, there were with plural nouns.',
    'There was a storm. There were many people.', ['was', 'were'], /\bthere (was|were)\b/, '146'),
  t('past-continuous', 'A2', 'Quá khứ tiếp diễn: was / were + V-ing', 'Past continuous: was / were + -ing', 'Việc đang diễn ra tại một lúc trong quá khứ: was/were + động từ thêm -ing.', 'For actions in progress at a moment in the past: was/were + verb with -ing.',
    'I was cooking when he called.', ['was', 'were'], /\b(was|were) (?:not )?\w+ing\b/, '66'),

  t('will-going-to', 'B1', 'will / be going to', 'will / be going to', 'Going to cho kế hoạch hoặc dự đoán có dấu hiệu; will cho quyết định tức thì, lời hứa hoặc dự đoán chung.',
    'Going to is for plans and predictions with evidence; will is for instant decisions, promises and general predictions.', 'I\'m going to study tonight. I\'ll help you.', ['will', 'going to'],
    /\b(will|going to)\b(?! (?:the|a|an|my|his|her|our|your|their|school|work|bed|church|be)\b)/, '122'),
  t('for-since', 'B1', 'for / since', 'for / since', 'For + khoảng thời gian; since + mốc thời gian, thường dùng với hiện tại hoàn thành.', 'Use for with a length of time and since with a starting point, often with the present perfect.',
    'for two years, since 2020.', ['for', 'since'],
    /\b(for|since) (?:\d+|an?|two|three|four|five|six|seven|eight|nine|ten|many|several|last|yesterday|monday|january|childhood|then|christmas)\b/, '62'),
  t('first-conditional', 'B1', 'Câu điều kiện loại 1: if ..., will', 'First conditional: if ..., will', 'Điều kiện có thể xảy ra ở tương lai: mệnh đề if dùng hiện tại, mệnh đề chính dùng will.', 'A real possibility in the future: present tense in the if-clause, will in the main clause.',
    'If it rains, we will stay home.', ['will', 'would'], /\bif\b[^,.?!]*, (?:\w+ )?(will)\b/, '141-1', true),

  t('passive-by', 'B2', 'Câu bị động: be + V3 + by', 'Passive: be + past participle + by', 'Chủ ngữ chịu tác động: be + phân từ quá khứ; người thực hiện hành động đứng sau by.', 'The subject receives the action: be + past participle; the doer comes after by.',
    'The window was broken by a boy.', ['by', 'with'], /\b(?:is|are|was|were) (?:written|built|made|painted|killed|destroyed|invented|stolen|caused|eaten|broken|taken|chosen|bitten|attacked|followed|bought|sold|designed|founded|discovered|cooked|cleaned|opened|arrested|poisoned|created|loved|beaten|done|sent|called|hit|hurt) (by)\b/, '73-1'),
  t('present-perfect-continuous', 'B2', 'Hiện tại hoàn thành tiếp diễn: have/has been + V-ing', 'Present perfect continuous: have/has been + -ing', 'Việc bắt đầu trong quá khứ và còn kéo dài đến nay: have/has + been + động từ thêm -ing.', 'For something that started in the past and continues now: have/has + been + verb with -ing.',
    'She has been working here since May.', ['been', 'be', 'being'], /\b(?:have|has) (been) \w+ing\b/, '63'),
  t('second-conditional', 'B2', 'Câu điều kiện loại 2: if ..., would', 'Second conditional: if ..., would', 'Tình huống không có thật ở hiện tại: mệnh đề if dùng quá khứ, mệnh đề chính dùng would.', 'An unreal situation now: past tense in the if-clause, would in the main clause.',
    'If I had more time, I would travel.', ['would', 'will'], /\bif\b(?![^.?!]*\bhad (?:had|been|known|\w+ed)\b)[^.?!]*\b(?:were|had|knew|could|did|didn't|wasn't|weren't|\w+ed)\b[^.?!]*\b(would)\b(?! (?:not )?have\b)/, '215', true),
  t('relative-who', 'B2', 'Mệnh đề quan hệ: who / which', 'Relative clauses: who / which', 'Who thay cho người, which thay cho vật; cả hai nối mệnh đề phụ với danh từ đứng trước.', 'Who refers to people and which to things; both link a clause to the noun before it.',
    'The man who called is my uncle.', ['who', 'which'], /\b(?:man|men|woman|women|person|people|girl|boy|friend|friends|teacher|student|students|children|anyone|someone|everyone) (who)\b/, '172'),
];

module.exports = { TOPICS };
