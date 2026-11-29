'use strict';
// Score criteria and interface choices.

// Four criteria, PRD §7.1
const CRIT = [
  { k: 'fluency', icon: 'speech', name: { vi: 'Lưu loát', en: 'Fluency' }, d: { vi: 'Tốc độ & ngắt nghỉ', en: 'Pace & pauses' } },
  { k: 'vocab', icon: 'books', name: { vi: 'Từ vựng', en: 'Vocabulary' }, d: { vi: 'Độ đa dạng & từ mục tiêu', en: 'Range & target words' } },
  { k: 'grammar', icon: 'brain', name: { vi: 'Ngữ pháp', en: 'Grammar' }, d: { vi: 'Thì & hoà hợp chủ–vị', en: 'Tense & agreement' } },
  { k: 'pron', icon: 'mic', name: { vi: 'Phát âm', en: 'Pronunciation' }, d: { vi: 'Âm cuối & trọng âm', en: 'Final sounds & stress' } },
];
const CEFR = [[90, 'C1', { vi: 'Giải thích và diễn giải chủ đề văn hoá trôi chảy, chính xác', en: 'Explains and interprets cultural topics fluently and precisely' }], [75, 'B2', { vi: 'Giao tiếp trôi chảy, tự nhiên về nhiều chủ đề', en: 'Interacts fluently on a range of topics' }], [60, 'B1', { vi: 'Mô tả trải nghiệm và địa điểm khá trôi chảy', en: 'Describes experiences and places with reasonable fluency' }], [40, 'A2', { vi: 'Trao đổi ngắn về chủ đề quen thuộc', en: 'Manages short exchanges on familiar topics' }], [0, 'A1', { vi: 'Trao đổi rất đơn giản, đã luyện trước', en: 'Handles very simple, rehearsed exchanges' }]];
const JOURNEY = ['dragon', 'hoian', 'bridge', 'han', 'food', 'mykhe', 'marble', 'homestay', 'directions', 'lantern'];
const RATES = { slow: 0.75, medium: 0.95, fast: 1.15 };
const ACCENTS = [['en-GB', 'Anh', 'UK'], ['en-US', 'Mỹ', 'US'], ['en-IN', 'Ấn', 'IN'], ['en-AU', 'Úc', 'AU']];
const GENDERS = [['male', 'Nam', 'Male'], ['female', 'Nữ', 'Female'], ['other', 'Khác', 'Other']];
