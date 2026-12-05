**PRODUCT REQUIREMENTS DOCUMENT**

**EchoLạc**

*An AI-powered English speaking platform for telling the story of our hometown*

*Slogan: “Nói tiếng Anh tự tin, vươn ra thế giới” (Speak English with confidence, reach the world). See Section 1.4 for the name and logo.*

| Item | Detail |
| :---- | :---- |
| Document version | 2.0 (describes the v26 build) |
| Date | 26 October 2026 (original draft) |
| Last revised | 2 December 2026 (`echolac-v29`): Local Guide Connect 1:1 deployed with the pilot closed (migrations 0015–0018) and the E-04 AI CEFR estimate shipped. 1 December 2026: the PRD now describes the product that exists in `echolac-v26`. Features that are built but closed say **Chưa mở** with the reason. Planned work sits in Section 13. Requirements with no build and no plan were deleted (Section 13.3). |
| Previous revisions | 30 November 2026 (v19 speaking activities, daily review, reminders). 27 November 2026 (Local Guide Connect moves verification to global admins, migration 0008). 26 November 2026 (Local Guide Connect, role navigation). 24 November 2026 (Da Nang directions slice). |
| Live build | [echolac.dlgamer6585.workers.dev](https://echolac.dlgamer6585.workers.dev/), service worker `echolac-v26` |
| Context | National-level science and engineering research competition (submission 28 October 2026, pitch 30 October 2026) |
| Pilot site | Phan Chau Trinh High School, Da Nang |
| Team / authors | \[To be completed by the team\] |
| Supervisor | \[To be completed by the team\] |

# Document Purpose and Ownership

This Product Requirements Document is the source of truth for **what EchoLạc does**: users, problems, objectives, scope, functionality, product behaviour, acceptance criteria, design and research evaluation.

[AGENTS.md](AGENTS.md) governs how development agents work. [README.md](README.md) explains how the code runs and how to configure services.

**How to read status.** Each requirement carries one status:

- **Shipped**: in the v26 code and reachable by a learner. The text describes what the build does now.
- **Chưa mở**: built, but closed in the product, with the reason shown to the user and written here.
- **Roadmap**: approved or intended, not built. Listed only in Section 13 and described elsewhere only as plans.

When this document and the code disagree, trust the code and fix this document. File paths in parentheses point agents to the code that holds a number. A1–C1 describes lesson difficulty. E-04 shows an unvalidated AI estimate for eligible free-speaking samples.


# **1\. Purpose and Context**

## **1.1 Problem Statement**

Many Vietnamese high school students learn English mainly through grammar, reading and written exam practice. They rarely get the chance to speak with fluent speakers, so they lack confidence even when their vocabulary and grammar knowledge are adequate. Pronunciation errors typical of Vietnamese speakers, such as dropped final consonants, are rarely corrected individually because one teacher cannot listen to every student.

At the same time, Da Nang and Hoi An welcome large numbers of international visitors. Local students and tourism workers are well placed to introduce their hometown’s culture and landmarks, yet most general-purpose English apps teach generic content (airports, offices, Western restaurants) rather than the conversations they actually need to have.

## **1.2 Product Vision**

A web-based learning platform where learners practise speaking English in realistic local situations with an AI conversation partner, receive personalised correction of their pronunciation and grammar, and see their progress clearly, using content rooted in Vietnamese culture and the landmarks of Da Nang and Hoi An.

The first check of that vision is whether a listener can act on the learner's English in a new local task after practice. In the Da Nang directions slice, the listener must identify a turn, a landmark and a destination. Section 5.8 defines the slice and Section 10.3 defines the study proposal.

## **1.3 Product Objectives**

The following objectives are proposed so that the project has measurable outcomes the judges can evaluate. Targets in Section 10 are proposals to be confirmed after the pilot design is finalised.

| ID | Objective | How it is measured |
| :---- | :---- | :---- |
| O1 | Increase learners’ speaking confidence in everyday and tourism conversations. | Pre/post self-confidence questionnaire (5-point Likert scale). |
| O2 | Reduce pronunciation errors that are typical of Vietnamese speakers. | Change in pronunciation score on items logged in the Tutor module. |
| O3 | Enable learners to introduce local culture and landmarks in English. | Teacher-rated storytelling task before and after the pilot. |
| O4 | Demonstrate that AI scoring is reliable enough to guide learners. | Agreement between AI scores and human teacher ratings. |
| O5 | Sustain regular voluntary practice. | Weekly active learners, sessions per learner, streak length. |
| O6 | Transfer targeted speaking practice to a new local communication task. | Number of turn, landmark and destination details understood independently at day 7, compared with fixed-schedule practice (Section 10.3). |

## **1.4 Product Name and Logo**

**Final name: EchoLạc.** “Echo” is the learner’s voice: listening, repeating and being heard, the core of speaking practice. “Lạc” is the Lạc bird of the Đông Sơn bronze drums, a symbol of the Lạc Việt ancestors and of Vietnamese cultural identity. Together they mean a Vietnamese voice that carries out into the world.

**Logo:** a Đông Sơn Lạc bird in gold (`#C98A1B`) flying around a bronze globe (`#6B3F1D`), on a cream background (`#FFF4E1`). The wordmark sets “Echo” in bronze and “Lạc” in gold. The source file is `echolac-logo.html`, and the exported app files are in `assets/logo.svg` and `assets/logo-*.png`.

Names considered earlier:

| Name | Idea behind it |
| :---- | :---- |
| LanternTalk (earlier working name) | Hoi An’s lanterns as a symbol of local culture; easy for foreigners to say and remember. |
| HeriTalk | “Heritage” \+ “talk”: speaking about heritage. |
| SpeakQuê | “Quê” means hometown in Vietnamese; bilingual and memorable for local users. |
| Hometown Voice | Plain English, directly states the mission. |

## **1.5 Scientific Contribution and Novelty**

The proposed research contribution is to test whether practice selected from a learner's observed error improves a new local speaking task. Roleplay, feedback and pronunciation exercises provide the teaching mechanism. Sections 5.8 and 10.3 define the first test and the evidence needed to support the claim.

* **Closed-loop remediation pipeline.** In the target product, verified errors in conversation lead to focused exercises and a new speaking task, with results informing the next recommendation. The first slice uses listener judgement for this step.

* **Vietnamese-learner error taxonomy.** The pronunciation and grammar feedback is organised around error patterns specific to Vietnamese speakers (Section 6\) rather than generic scores.

* **Culturally grounded tasks.** Local information determines what a listener should understand or do. Real landmark, food and tradition facts used in a released lesson must pass R-04.

* **Separate validation.** Compare automated feedback with human ratings before relying on it. Measure learning transfer on a new task with a listener who does not know the learner's study assignment (Sections 7.4 and 10).

# **2\. Target Users**

## **2.1 User Groups**

| Group | Description | Main need |
| :---- | :---- | :---- |
| Primary: high school students | Students aged roughly 15–18, pilot at Phan Chau Trinh High School. English levels from beginner (A1) to advanced (C1). Struggle with speaking confidence and have no native-speaker practice environment. | A safe, private space to practise speaking without fear of being judged, with clear guidance on what to fix. |
| Extended: local tourism workers | Homestay staff and local vendors in Da Nang and Hoi An. | Short, practical conversations they can use with guests the same day. |
| Supporting: English teachers | Teachers at the pilot school who review content and rate recordings for the validity study. | Verified fact sheets and lesson plans; the app has no teacher accounts. |

## **2.2 Personas**

**Persona A – Lan, 16, Grade 11 student.** Lan scores well on written English tests but freezes when a foreign tourist asks her a question at the Dragon Bridge. She wants to practise at home in the evening, on her phone, for 10–15 minutes at a time. She often drops final sounds (“nice” becomes “nai”) without noticing.

**Persona B – Minh, 34, homestay owner in Hoi An.** Minh speaks basic English learned on the job. He wants to explain check-in rules, recommend local food such as cao lầu, and tell guests the history of the Japanese Covered Bridge. He has little time and needs practical phrases, not grammar lessons.

**Persona C – Huy, 17, Grade 12 student in an English-specialised class.** Huy already handles everyday conversation at around B2. He wants to explain to visitors why Da Nang has long been a gateway port, discuss how the city balances growth with conservation, and give a short talk on what local food says about the region. He needs feedback on fluency, precise vocabulary and natural phrasing rather than basic sentence patterns.

## **2.3 Proficiency Level and Learning Goal**

* **Level:** CEFR A1 (beginner) to C1 (advanced). C2 is outside this version. Each band has a different practice focus and AI conversation style:

| Band | What learners practise | AI conversation style |
| :---- | :---- | :---- |
| A1 | Name places, dishes and weather; very short rehearsed sentences (“It is…”, “I like…”) | Very short, slow, simple sentences; one question per reply |
| A2 | Give simple directions, times, steps and visitor rules; describe familiar routines | Short sentences on familiar topics; offers choices when the learner is stuck |
| B1 | Describe, compare and explain the meaning of landmarks, dishes and festivals | Connected sentences; asks for reasons and examples |
| B2 | Explain causes and effects, summarise history briefly, argue for a recommendation | Natural pace; follow-up “why” questions; some idiomatic language |
| C1 | Interpret heritage, weigh trade-offs and give extended explanations to visitors | Extended, nuanced replies; politely challenges ideas; expects precise vocabulary |

* **Goal:** confident everyday conversation, and the ability to introduce and tell stories about hometown culture and landmarks to international visitors.

* **Interface language:** English practice content with a Vietnamese/English toggle for instructions and explanations, since beginners may not understand feedback written only in English.

<a id="product-scope"></a>

# **3\. Scope and Priorities**

| Status | Features |
| :---- | :---- |
| Shipped | 29 scenario cards (A1–C1, all unverified); vocabulary preparation; scripted roleplay; live AI roleplay with on-device speech-to-text; speech-rate, accent and subtitle settings; Tutor queue with word-match pronunciation scoring and AI explanations; sentence check (“Kiểm tra câu”); grammar by topic (A1–B2); 5-minute daily review with learner-added words; Error Radar with “Practise this”; Da Nang quiz and directions slice; Hometown Story and Trainee Guide; camera recognition of five Da Nang landmarks with manual selection; landmark result card; place themes; anonymous accounts with email OTP; cloud sync; Web Push reminders; Sources & licences page; installable PWA. |
| Chưa mở | Local Guide Connect 1:1, deployed with the pilot switch closed (Section 5.9); published landmark lessons, including Ngũ Hành Sơn · Ma Nhai (Section 5.7). |
| Roadmap | Listed in Section 13.2. |
| Won't (this version) | Native iOS/Android apps; live human tutors; payments; leaderboards between strangers; languages other than English; schools, classes, teacher accounts and a teacher dashboard (removed in migration 0008); advertising or analytics SDKs. |

# **4\. System Overview**

## **4.1 The Three Modules**

| Module | Vietnamese name | Role in the loop |
| :---- | :---- | :---- |
| Module 1 – Roleplay | Nhập vai & Trò chuyện | Where learners practise speaking and where some errors are saved. |
| Module 2 – Tutor | Gia sư | Where saved words and sentences are practised, scored and reviewed. |
| Module 3 – Error Radar | Bản đồ lỗi | Where current scores are shown and the next practice is suggested. |

**Navigation (`lib/router.js`).** Students have three tabs: Học/Home, Nhập vai/Roleplay and Hồ sơ/Profile. Home opens Tutor, Error Radar, Camera and Roleplay. The Roleplay tab opens a menu: Luyện tập (Da Nang quiz and grammar by topic), Luyện tập nói (directions slice), Nhập vai chỉ đường (directions roleplay), Nhập vai văn hoá (cultural journey) and Kể chuyện quê hương 1 phút (`components/play-menu.js`). Profile holds settings, account, Sources & licences and the closed Connect entry. Tourists have Khám phá/Discover, Kết nối/Connections and Hồ sơ/Profile.

## **4.2 Learning Loop As Built**

1. The learner opens a scenario from the cultural journey or the library, reviews its target words, then practises a scripted or live conversation.
2. Errors reach the Tutor queue from four places: Tutor read-aloud word mismatches, the `have`/`has` directions exercise, sentence-check matches (“Kiểm tra câu”) and wrong answers in grammar by topic. Live roleplay turns are not scored and create no error items.
3. In Tutor, the learner listens to a sample, records, gets a word-match score and can ask the AI tutor for an explanation of a saved item.
4. A valid read-aloud score updates the Pronunciation row of Error Radar. Fluency, Vocabulary and Grammar stay empty until a validated scoring method exists.
5. Radar offers “Practise this” for each criterion. Saved words return in the 5-minute daily review.

Automatic error capture from spoken roleplay turns and the four-criterion assessment are Roadmap items (Section 13.2).

## **4.3 AI Tutor**

The AI tutor explains a saved Tutor item on request (“Hỏi Gia sư AI”, `pages/practice.js`). It uses the same `converse` service as live roleplay and the same eligibility rules (Section 9). If the service is unavailable, the item's written tip stays visible. A persistent tutor panel on every tab is a Roadmap item.

## **4.4 Core Data Objects**

| Object | Key fields | Where it lives |
| :---- | :---- | :---- |
| Learner | display name, birth year (full date of birth and gender stay on the device), role, place theme, voice settings, voice-upload consent | Supabase `profiles` plus account-scoped browser storage |
| Progress | XP, streak, completed journey stops, minutes, sessions, skill scores, quiz and lesson progress | Browser storage under `lt:learning:<owner>:` (device only) |
| Scenario | id, title, CEFR level, persona, opening line, facts, sources, target vocabulary, verified flag | `content/scenarios.js`, `content/curriculum/` |
| Error item | word or sentence, category (Section 6 id or grammar category), source scenario, attempts, best score, mastery days, status | Browser storage; profile errors sync to the cloud |
| Review card | item id, SM-2 state, due day, `source` (`lesson` or `user`) | Browser storage, synced to `srs_cards` |
| Landmark and lesson catalog | landmarks, published lessons, sources | `assets/data/landmark-learning.v1.json` |
| Camera model release | model files, labels in output order, threshold, margin, hold time | `model/`, `lib/camera/config.js` |
| Connect records | role, verification, level, age group, availability, requests, blocks, reports, admin audit | Supabase tables from migrations 0003–0009 |

<a id="functional-requirements"></a>

# **5\. Functional Requirements**

Each table lists only Shipped and Chưa mở requirements. Roadmap parts of a requirement are named in its row and detailed in Section 13.2.

## **5.1 Module 1 – Roleplay and Interactive Chatbot**

| ID | Requirement | Status | What the build does (acceptance) |
| :---- | :---- | :---- | :---- |
| R-01 | Cultural scenario cards. | Shipped | The library has 29 scenarios at A1–C1: 10 in `content/scenarios.js` and 19 from the Đà Nẵng curriculum and camera landmarks (`content/curriculum/`). Each card has a title, illustration, CEFR level and short description. The library filters by category and searches by name. All 29 are marked unverified. |
| R-02 | Vocabulary preparation before speaking. | Shipped | Each scenario has 4–10 target words, each with IPA, Vietnamese meaning, an example sentence and audio. The learner can skip or start. |
| R-03 | Conversation with an AI character. | Shipped (eligible accounts) | Scripted roleplay works for everyone, with fixed turns and no scoring. Live roleplay: the learner taps the mic, `whisper-tiny.en` transcribes up to 15 seconds on the device, the learner edits the text and sends it. The character replies in text and voice, in English, in one or two short sentences at the scenario's CEFR level (`supabase/functions/_shared/converse.ts`). Live mode needs an online, eligible session (Section 9). On quota exhaustion or service failure the screen switches to scripted practice. |
| R-04 | Factual grounding for cultural content. | Shipped (content unverified) | The server builds each character's prompt from that scenario's facts (`supabase/functions/_shared/scenarios.json`, generated by `scripts/ai-scenarios.cjs`). The prompt tells the character to use only those facts. Every scenario is still labelled unverified. Time-sensitive facts need an “as of” date and a source, and a teacher must verify the content before a school study. |
| R-05 | Speech-rate setting. | Shipped | Slow, medium and fast (playback rate 0.75, 0.95 and 1.15, `content/progress.js`). The change applies to the next line played. |
| R-06 | Accent selection. | Shipped | British, American, Indian and Australian options in Profile → Settings and in the scenario screen. Pre-rendered Kokoro clips exist for British and American English (`assets/audio/lines/`). Indian and Australian use the browser's speech synthesis. Cloud sync stores British or American only (`lib/cloud/sync.js`). |
| R-07 | Subtitles. | Shipped | AI text appears as it arrives. The subtitle toggle in Settings applies to every bubble at once. |
| R-08 | Grammar feedback. | Shipped (typed text) | “Kiểm tra câu” checks a typed English sentence in Tutor, Directions roleplay and the landmark Speak step (Section 5.6). Feedback on each spoken roleplay turn is Roadmap. |
| R-09 | Hint and model answer. | Shipped | “Gợi ý / Help me” in scripted roleplay shows the model answer for the learner's next turn. |
| R-10 | Error capture. | Shipped (partial) | Error items are saved from Tutor read-aloud mismatches, the directions `have`/`has` exercise, sentence-check matches and wrong grammar-topic answers. Capture from spoken roleplay turns is Roadmap. |
| R-11 | Camera-based cultural learning. | Shipped | Section 5.5. |
| R-13 | Leveled cultural curriculum. | Shipped (content unverified) | Section 5.7. |

## **5.2 Module 2 – Pronunciation Tutor**

| ID | Requirement | Status | What the build does (acceptance) |
| :---- | :---- | :---- | :---- |
| T-01 | Error queue. | Shipped | Tutor lists saved items, open items first, then newest, with a category filter and the source scenario (`components/tutor-queue.js`). Tutor also holds the dictionary lookup, “Thêm từ của bạn” and the sentence check. |
| T-03 | AI-guided correction. | Shipped (eligible accounts) | “Hỏi Gia sư AI” explains a saved item in text through `converse`. When AI is unavailable, the written tip remains. |
| T-04 | Sample audio and scoring. | Shipped | The learner plays a sample (Kokoro clip or browser voice), records up to 6 seconds and receives a 0–100 word-match score (Section 7.2) from `pronounce`, which uses Groq `whisper-large-v3-turbo`. The first upload asks for consent. Silence or low confidence asks for another attempt and stores no score. The 3-second response target is not yet measured. Phoneme-level feedback is Roadmap (T-02). |
| T-05 | Mastery rule. | Shipped | An item is mastered after a score of 80 or more on two distinct calendar days in Asia/Ho_Chi_Minh time (`lib/pron/constants.js`). |
| T-06 | Spaced-repetition review. | Shipped | Section 5.6, “Ôn tập 5 phút”. |
| T-07 | Streaks. | Shipped | Home shows the streak and a practice calendar. Journey stops open in order as earlier stops are completed (`data/state.js`). |

## **5.3 Module 3 – Error Radar**

| ID | Requirement | Status | What the build does (acceptance) |
| :---- | :---- | :---- | :---- |
| E-01 | Four-criteria assessment. | Shipped (Pronunciation only) | Radar lists Fluency, Vocabulary, Grammar and Pronunciation. Only Pronunciation has a score: the read-aloud word match, labelled “Độ khớp từ khi đọc”. The other three stay empty until a validated scoring method exists (Roadmap). |
| E-02 | Radar chart. | Shipped | The chart draws when at least one criterion has a score. With no score, Radar shows “Chưa có điểm kỹ năng” (`pages/radar.js`). The previous-period overlay is Roadmap. |
| E-04 | Estimated CEFR band for free speaking. | Shipped · ước lượng AI chưa kiểm định | The two free-speaking activities show eligible estimates and evidence. Profile and Radar aggregate the last three eligible samples (Section 7.3). |
| E-05 | Practise from the radar. | Shipped | Each criterion has a “Luyện ngay / Practise this” button. The Grammar row links to the saved directions sentence when one exists. |
| E-06 | Progress totals. | Shipped | Radar shows practice sessions and minutes spoken. A line chart over time is Roadmap. |

## **5.4 Cross-Cutting Features**

| ID | Requirement | Status | What the build does (acceptance) |
| :---- | :---- | :---- | :---- |
| X-01 | Learner accounts. | Shipped | Two-step onboarding (Appendix C.4) with no email. A date of birth under 18 adds a guardian-consent checkbox. The account starts as an anonymous Supabase session after the learner agrees to the terms. An optional Cloudflare Turnstile check runs first when a site key is configured. A new account starts with 0 XP, a 0-day streak and an empty error list. Profile → Gắn email links an email by one-time code and keeps the same account. On another device, email sign-in restores the profile, place, voice settings, consent, synced error items and review cards. XP, streak and lesson progress stay on the device. Each account has its own browser storage, so a second account on the same browser cannot see the first account's progress. |
| X-03 | Bilingual interface. | Shipped | Vietnamese is the default. Instructions, feedback and explanations follow the Vietnamese/English toggle. Practice content stays English. The tourist role always uses English. |
| X-06 | Place-themed interface. | Shipped | Onboarding step 2, “Nơi gắn bó với bạn”, has a Quê hương / Điểm đến toggle and 10 cards: Đà Nẵng, Hội An, Huế, Hà Nội, Hạ Long, Sa Pa, Đà Lạt, TP. Hồ Chí Minh, Nha Trang and Nơi khác (`THEMES` in `app.js`). Picking one repaints the app with that place's colours, frame, full-height scenery and ambient animation. The choice `{placeType, placeId, themeId}` persists and can be changed in Profile → Settings. Details are in Appendix C.3. |

## **5.5 Camera-Based Cultural Learning**

### 5.5.1 Scope

Learners photograph a landmark, or scan it live, and get a likely landmark name and its result card. The model is **single-label image classification** over five classes, run in the browser with TensorFlow.js: Cá chép rồng, Cầu Rồng, Cầu Sông Hàn, Công viên APEC and Tượng Quan Âm – Chùa Linh Ứng (`model/metadata.json`, model v4, MobileNetV3Large). It does not detect objects, recognise other places or prove the learner's location. There is no trained “other” (`khac`) class.

Entry: Home → Camera. The app checks GPS first (`components/location-status.js`). If GPS finds no nearby match, the screen shows “Không khớp GPS” and “Tiếp: mở camera” still opens the viewfinder. If GPS is denied or unavailable, the camera still opens. In both cases the learner can take a photo and confirm the landmark. Manual place selection is always available.

Judging demo: open `/?demo=1` to reach the location screen without signing in. “Mở camera demo” opens the real viewfinder from a tap, with or without a GPS fix. GPS can be checked separately. The photo result is image-only and requires manual confirmation, even if GPS finds a nearby place. Camera permission is still required for the live viewfinder.

### 5.5.2 Acceptance

| ID | Requirement | Status | What the build does (acceptance) |
| :---- | :---- | :---- | :---- |
| C-01 | Landmark image classification. | Shipped (5 classes) | Each image or live frame returns the top label and its score, indexed by the labels in `model/metadata.json`. Classification works without GPS permission. The 25-landmark release with `khac` is Roadmap. |
| C-02 | Manual selection and retry. | Shipped | Retake and manual place selection are offered for uncertain results, failed model loading and denied or unavailable camera. Manual selection never claims recognition. |
| C-03 | Camera capture. | Shipped | Camera use is explained before the permission prompt, which is requested within the tap. Live preview, capture, retake, close and a flash toggle where the device supports it. Errors (blocked, in use, no HTTPS) offer “Thử lại”. Footage is not uploaded or stored. |
| C-04 | Confidence rules. | Shipped | A landmark is accepted only with score ≥ 0.85 and a lead of at least 0.20 over the second class. Live scan also needs 800 ms of stable predictions (`lib/camera/config.js`). The app shows real scores, called model confidence. A rejected result never opens a lesson by itself. |
| C-05 | Content and release management. | Shipped | Place facts and sources live in `assets/data/locations.js` and `assets/data/locations-danang.js`. Lessons come only from the local authoring tool after owner approval (Section 5.7). A new class needs new training data, retraining and a new model release in `model/`. |
| C-06 | Location lesson. | Chưa mở | The result card shows the place's facts and sources. Its learning ways show “Chưa mở” with the reason, because the published catalog has no lesson yet (Section 5.7). |

### 5.5.3 Recognition Outcomes

| Situation | Learner sees | Lesson access |
| --- | --- | --- |
| Accepted landmark that agrees with GPS | The landmark, its model confidence and its result card | Result card |
| Score or lead below the rules, or live result not yet stable | “Không chắc chắn / Not sure”, with retake or manual selection | None until the learner confirms a place |
| No GPS, or GPS finds no supported place in range after a photo | The image result marked as needing confirmation; the learner confirms or picks the place (`lib/camera/matching.js`, cases D and F) | After confirmation |
| Camera denied, model failed to load or inference failed | A specific error and next step, with no invented score | Manual selection |

The 0.85 threshold and 0.20 margin were chosen on 41 evaluation images, 36 of them with AI-assisted labels awaiting team confirmation ([v4 evaluation](docs/camera-v4-diagnosis.md)). They are not a calibrated guarantee. Place content stays labelled unverified until a teacher checks it (R-04).

## **5.6 Conversation, Feedback and Practice Features**

**Live roleplay rules (R-03, R-04).** The server reads the character's persona, the scenario's facts, level and target words. Replies are English, one or two short sentences, then one simple question. The character stays in character, uses only the scenario facts, never asks for names, age, school, contact details or location, and turns off-topic requests back to the lesson. The server screens the learner's input and the full reply for contact details and personal questions, and discards client-sent history before calling a provider (Section 9).

**Directions roleplay exercise (R-08, R-10, E-05).** A written subject–verb agreement exercise on a fictional bridge checks `have` and `has`. A recognised mistake is saved with its correction to Tutor. The Radar Grammar row links to it, and retrying updates its review status.

**Kiểm tra câu (sentence check, R-08).** In Tutor, Directions roleplay and the landmark Speak step, the learner types an English sentence and taps “Kiểm tra câu”. Before the first check the learner must agree that the sentence goes to LanguageTool (Germany). No request is sent before consent. The `grammar-check` function sends the text to the public LanguageTool API (en-US) and returns each error's position, message and up to three suggestions. The app underlines each error. Tapping one opens a sheet with the suggestion and a short Vietnamese explanation from the AI tutor; without AI, LanguageTool's own message is shown. Each match that maps to a grammar category and has a suggested fix is saved to Tutor as a grammar item (closed grammar categories, Section 6; `recordGrammarErrors()` in `lib/grammar-check.js`). Limits (`supabase/functions/_shared/grammar-check.ts`, migration 0014): 300 characters per sentence, 20 checks per account and 200 per project per UTC day, 20 per minute project-wide, 8-second provider timeout. When a limit is reached, the box shows “Chưa mở” with the reason.

**Ngữ pháp theo chủ đề (grammar by topic).** Roleplay menu → Luyện tập → “Ngữ pháp theo chủ đề”. The learner picks a level (A1–B2), then one of 23 topics (`content/grammar/index.json`: 11 at A1, 5 at A2, 3 at B1, 4 at B2) taken from the CEFR-J Grammar Profile. Each topic has a short self-written rule, five English–Vietnamese example sentences from Tatoeba with their author and a play button, and five exercises (fill the gap, order the words) built from Tatoeba sentences. A wrong answer is saved to Tutor. A score of 80% or more marks the topic learned (`components/grammar-practice.js`).

**Ôn tập 5 phút (daily review, T-06).** Home and the notification bell offer up to five due words per day (`data/pron-review.js`). The learner listens and self-rates each word, and SM-2 schedules the next review. Cards sync to `srs_cards` when a cloud session exists; the newer review wins. Learners can add their own words with “+ Thêm vào ôn tập” on a dictionary result or “Thêm từ của bạn” in Tutor, up to 500 per account (`components/user-words.js`). A learner-added card keeps the meaning, IPA, an NGSL level tag when one exists, and `source = 'user'`. Learners edit or delete their words in the review screen.

**Hometown Story and Trainee Guide.** Hometown Story opens from the Roleplay menu and the Home place card: a 60-second timer, recording and local replay. Online feedback gives one main suggestion and up to two rewrites whose quoted originals must appear in the transcript. Trainee Guide opens from a recognised or confirmed place that has a guide script: the script is read by browser speech synthesis, and the learner practises for up to 30 seconds; feedback is word match against the script. Both send audio only with the server eligibility flag, the Profile voice-upload setting and consent for that clip (Section 9). Neither estimates a CEFR level.

**Nhắc học (reminders).** Profile → Settings lets the learner opt in, pick a time in the device's time zone and turn reminders off. The browser asks for notification permission only after opt-in. A cron job calls the `reminders` function every five minutes, and the notification opens Home with fixed text. The setting shows “Chưa mở” with the reason when the browser lacks Web Push, the session is not synced, VAPID is missing or the server has not confirmed a recent cron run.

**Nguồn & giấy phép (Sources & licences).** Profile → Settings lists every external source with its author, licence and link (`assets/data/learning/sources.json`): CEFR-J Grammar Profile, Tatoeba, NGSL, the Free Dictionary API (Wiktionary data), LanguageTool and CMUdict.

**Feedback tone.** Feedback follows Appendix C.7. Low-confidence speech recognition asks for another try and records no score. Feedback never blames the learner for a recognition error.

## **5.7 Leveled Cultural Curriculum (R-13)**

The first curriculum module is Đà Nẵng. Its draft lesson plan is `Giáo án văn hoá Đà Nẵng - Học văn hoá Việt Nam bằng tiếng Anh (A1-C1).pdf` (30 lessons, six per level), derived from the source notes `phôi giáo án.txt`. Both files are drafts, not verified fact sheets. The lesson list lives in those files, not in this PRD.

- **Strands.** Lessons follow six topic strands that recur at higher levels with more depth: landmarks; food; weather and climate; culture and heritage; history and place names (context for culture, with key dates only at B2–C1); location, people and present-day life.
- **Intake rule.** A lesson becomes a scenario only after: (1) each fact has been matched to its source and copied into the fact sheet with that source; (2) time-sensitive facts carry an “as of” date (R-04); (3) the lesson has been reframed as a conversation in which the learner explains, recommends or interprets for a visitor (Objective O3); (4) it has R-02 vocabulary and a pronunciation focus whose category is a Section 6 id, linked where possible to the matching unit of the pronunciation lesson plan; and (5) a teacher has set its verified flag.
- **App activities.** Classroom activities that the app cannot deliver, such as tasting food, are replaced with an app interaction: describing a photo, roleplay with an AI character or a Tutor drill.
- **Sensitive topics.** War, colonial history and administrative or political decisions are presented factually and neutrally as background to culture. Activities ask learners to describe and explain, not to judge political decisions.
- **Level selection.** Learners choose the level themselves. Placement (X-02) is Roadmap. E-04 is a practice estimate independent of lesson access, placement and the admin-set Connect level.
- **Status.** The 29 scenarios in R-01, including 19 from this curriculum and the camera landmarks, are shipped and labelled unverified. No scenario has its verified flag set.
- **One place, many ways to learn (owner, 01/12/2026).** Learners reach a landmark through the Camera, not a map:
  1. They take a photo of the landmark. If the image model is not sure, or GPS is off or finds no supported place in range, they confirm or pick the place by hand (case F asks them to confirm; it no longer rejects).
  2. The result card shows the place's facts and sources first.
  3. Below the facts, the card offers the ways to learn that place: Read & listen, Speak, Quiz and Trainee guide. Each one opens its step of the landmark lesson at `#learn/<id>`.
  4. A place with no published lesson still shows its facts. Its learning buttons show "Chưa mở" with the reason.
  - Lessons come from the local authoring tool (`npm run authoring`) and are published only after the owner approves them. The first lesson is Ngũ Hành Sơn (`marble-mountains`), on the Ma Nhai cliff inscriptions, at A2 and B1. Layout is mobile only (360–430 px). Spec: [docs/landmark-learning-spec.md](docs/landmark-learning-spec.md).
  - In Supabase mode, the authoring tool keeps sources, drafts and review records in the Admin workspace. An approved publication updates the public catalog in the same transaction. The learner web reads the catalog and listens for publication changes via Realtime. The project owner's judge accounts have learner access and can open existing learning stops without completing earlier stops. The Admin role, MFA and service eligibility checks follow their existing rules.
  - **Chưa mở:** the published catalog (`assets/data/landmark-learning.v1.json`) lists nine landmarks and no lesson, so every learning way on the result card shows “Chưa mở” with the reason. Reason: the Ma Nhai lesson is still a draft fixture awaiting owner approval. The app loads a fixture catalog only on localhost (`data/landmark-catalog.js`). Trainee guide opens wherever the place has a guide script (Section 5.6).

## **5.8 Da Nang Directions and Speaking Transfer**

The first slice is for a Da Nang high school learner practising at A2. A2 describes task difficulty. The task uses a clearly labelled fictional map near the Dragon Bridge, with no live directions, GPS or verified claims about streets. Real routes or cultural facts need R-04 verification before being used for a school study. The slice is shipped (Roleplay menu → Luyện tập nói, `#practice/directions`) and connects R-03, T-03, E-05 and X-03.

| Behaviour | Slice acceptance criteria |
| :---- | :---- |
| First speaking task | Learner sees a map, meeting point and English visitor question with no model answer. The learner can speak to a listener or record on an explicit action after a mic explanation. Unsupported, denied or interrupted microphone access leaves the live speaking path available. |
| Listener checks what they understood | The listener sees no route map or answer key and submits the heard turn, landmark and destination, including an option for unclear answers. Display the number of correct details over three. Solo practice can skip this step, which records no score. |
| One focused follow-up | After the baseline listener choices are submitted, the listener can classify the target word's final /t/ as present or acceptable, clearly missing, or uncertain. An observed omission offers a short U01-based model and retry. An uncertain, absent or skipped observation offers general practice without a diagnosis. No automatic phoneme classification is enabled in the slice. |
| Immediate and delayed transfer | A third map is used immediately after the follow-up. The delayed task uses the unused map from the baseline/delayed pair and is available seven days after completing the immediate task. Each run keeps the pair order on reload. Neither transfer map shows a model answer before speaking. Future research must predefine balanced assignment and comparable tasks. |
| Data and progress | Keep the versioned map order, listener choices, drill state and delayed unlock time on the device. Keep the recording in memory for replay in the current task. Stop capture when the tab is hidden. Release the clip when leaving or completing the assessment. The optional word-match check sends up to the first six seconds after upload consent and compares them with a sample sentence. Listener task outcomes and the optional word-match result stay separate from Radar and XP. |
| Interface | Vietnamese and English controls and explanations, with English for the practice prompt and model words. The map and listener form are keyboard accessible and usable on a 360px viewport. |

Listener results stay on the device and never feed Radar, XP or automatic error capture.

## **5.9 Local Guide Connect (R-14 to R-18)**

Local Guide Connect lets tourists meet a local learner for English practice at an approved public landmark. **Status: Shipped · Chưa mở.** The 1:1 pilot was deployed on 2 December 2026 (migrations 0015–0018) with the server switch closed. It opens after an MFA admin approves each participant's 18+ declaration, sets the learner's level to A2 or higher and turns the switch on. Connect requires an account and internet access. The first pilot uses appointment cards. Chat, contact exchange and payments are outside the first pilot. See [the Connect plan](docs/connect-plan.md).

**Roles and admission (R-14).** The server owns both roles. Students open Connect from Profile and keep the existing navigation. Tourists use Discover, Connections and Profile in English. Both roles link an email, confirm it by OTP, declare that they are 18 or older, and wait for an admin to approve that declaration in the local MFA console. Email OTP confirms the email address. An admin approval records a self-declaration and does not establish identity or independently establish age. The console shows “Admin đã duyệt khai báo 18+”. Students need A2 or above, set by the admin at approval time. The new private approval record is independent of the AI metadata. Admin actions are audited and the console stays local.

**Journey (R-15).** A student adds one-hour time slots at approved places. A tourist chooses a place and time and sends an optional English note of at most 300 characters. The student sees the request before the availability section and can accept or decline it. The accepted card shows the display name, public place and time. A learner can review up to three self-selected English sentences from their own notes using Tutor. After the scheduled end, either party can rate the meeting or report that the other person did not show up.

**Server rules (R-16 and R-17).** The server requires confirmed email and rejects anonymous users on both sides. It checks the two approvals, role, A2 minimum, blocks, approved place and slot at request and acceptance. Participants see no profiles, requests or cards from a blocked pair. One-hour appointments fit between 07:00 and 19:00 Vietnam time. Store timestamps as timestamptz and display Vietnam time. The server allows five active pending requests and ten successful requests per tourist per Vietnam calendar day, and three active accepted appointments per learner. It applies the limits transactionally and returns the existing result for a retry with the same request key. Reporting and blocking remain available to participants when the pilot closes. Admin moderation is separate from participant access.

**Discovery and privacy (R-18).** The guide list shows public display name, admin-set level, selected interests and the available time. The pilot orders by available time. Distance remains unavailable until there is a suitable coarse data source. There are no participant coordinates or contact fields. The best-effort contact filter rejects common patterns in the optional note. Participants can report content it misses. Notes expire from participant reads and are scrubbed 30 days after the scheduled meeting ends. Reports are kept beyond that cutoff for moderation. Push uses the browser subscription from practice reminders and a separate Connect preference. Lock-screen notifications contain only a generic new-request notice.

| Acceptance | Expected behaviour |
| --- | --- |
| AC-1 | Tourist sends an eligible request. Opted-in learner receives generic push. Both parties see the appointment card after acceptance. |
| AC-2 | Server rejects anonymous, unconfirmed, known under-18 or unapproved accounts, and blocked pairs. Participant errors avoid disclosing a block. |
| AC-3 | Server rejects common phone, email and link patterns. Report is available for content the filter misses. |
| AC-4 | All three quota limits are atomic and have distinct UI messages. |
| AC-5 | Admin sees reports and no-shows. Closing the pilot stops new activity and leaves reporting and blocking available. |
| AC-6 | Local PostgreSQL and 360/390 px browser checks cover the workflow. Test two accounts on hosted Supabase before opening. |

# **6\. Vietnamese-Learner Pronunciation Error Taxonomy**

Vietnamese is a tonal, syllable-timed language. A syllable has at most one final consonant, final /p t k/ are unreleased, there are no consonant clusters and there is no native /θ ð ʃ ʒ tʃ dʒ/. Vietnamese speakers of English therefore show predictable error patterns. The Tutor classifies each pronunciation error into exactly one of the closed categories below. The stored ids are in code font; the app's Vietnamese and English labels live in `ERR_CAT`. Priority follows intelligibility: P1 errors most often cause misunderstanding, while P3 errors mainly affect naturalness or listening. Evidence, examples and practice items for every category are in the pronunciation lesson plan `docs/giao-an-phat-am.md`; its data is in `content/pronunciation/`.

| Category | Group (E-03) | Typical Vietnamese realisation | Detection signal | Detection confidence | Priority |
| :---- | :---- | :---- | :---- | :---- | :---- |
| `final_consonant` — Dropped, unreleased or glottalised final consonant (including final /l/) | Endings | “cat” → [kæ] or [kæʔ]; “nice” → [naɪ]; “ball” → [bɔː] | Expected final consonant missing, or heard as a glottal stop | High | P1 |
| `s_ed_ending` — Missing or wrong -s/-es/-’s and -ed endings | Endings | “books” → [bʊk]; “played” → [pleɪ]; “liked” → [laɪkɪd] | Expected suffix sounds missing when the target text is known (overlap rule below) | High | P1 |
| `final_voicing` — Final voiced consonant devoiced | Endings | “bed” → [bɛt]; “bag” → [bæk]; “eyes” → [aɪs] | Final /b d ɡ v z ʒ dʒ/ heard as its voiceless pair | Medium | P2 |
| `cluster` — Consonant cluster broken by an extra vowel or simplified | Clusters | “street” → [sə.tɹiːt] or [tɹiːt]; “first” → [fɜːs] | Inserted vowel inside or before the cluster, or one cluster consonant missing | High | P1 |
| `th` — “th” sounds /θ/ and /ð/ | Consonants | “think” → [tɪŋk]; “this” → [zɪs] or [dɪs] | /θ/ heard as /t s f/; /ð/ heard as /d z/ | High | P3 |
| `sibilant` — /ʃ ʒ tʃ dʒ/ versus /s z/ | Consonants | “ship” → [sɪp]; “she” → [siː]; “job” → [zɑːp] | Substitution among /s z ʃ ʒ tʃ dʒ/ | High | P1 |
| `consonant_sub` — Other substitutions: /v w j b/, /z j dʒ/, /l n ɹ/, initial /p/ | Consonants | “very” → [jɛɹi]; “yes” → [zɛs]; “light” → [naɪt]; “pig” → [bɪk] | Substitution within these sets (a trilled r is accepted) | Medium | P2 |
| `vowel_length` — Tense/lax pairs /iː–ɪ/ and /uː–ʊ/ | Vowels | “ship” and “sheep” both [ʃiːp]; “full” → [fuːl] | Vowel heard as the other member of the pair (by quality; duration is not judged) | Medium | P1 |
| `vowel_quality` — /æ ɛ ʌ/ and diphthongs /eɪ oʊ aɪ aʊ/ | Vowels | “cat” → [kɛt]; “cut” → [kɑːt]; “day” → [de]; “go” → [ɡo] | Vowel substitution, or a diphthong heard as a single vowel | Medium | P2 |
| `word_stress` — Wrong stressed syllable, including compounds, suffix shifts and noun/verb pairs | Word stress | “hotel” stressed on the first syllable; “photography” stressed like “photograph” | Relative length, loudness and pitch of each syllable versus the expected stress | Medium | P2 |
| `rhythm` — Syllable-by-syllable rhythm | Speech flow | Every syllable given equal length; a pause after each word | Variation of vowel lengths and pauses between words | Low | P3 |
| `weak_form` — Unstressed syllables and function words not reduced | Speech flow | “to” → [tuː]; “and” → [æn]; “a cup of tea” with full vowels | Strong vowel heard where a schwa or weak form is expected | Low | P3 |
| `linking` — Words not linked; glottal stop or pause before a vowel-initial word | Speech flow | “pick it up” → [pɪk ʔɪt ʔʌp] | Glottal stop, pause or inserted vowel at an expected linking point | Low | P3 |
| `intonation` — Tone-like pitch, wrong final rise or fall, or nucleus on the wrong word | Speech flow | A yes/no question ending in a fall; a high rise on every stressed word | Pitch direction at the end of the phrase; position of the main pitch movement | Medium (final rise/fall); Low (nucleus) | P2 |

**Detection confidence.** These ratings are design estimates and must be measured (Section 7.4).
- *High* and *Medium* categories may label error items (R-10) and lower the pronunciation score; Medium feedback is worded as a likely, not a certain, error.
- *Low* categories show a clearly labelled **reference score** and practice tips. They never become the category of an automatic error item, never count towards the radar or a unit pass, and their score is stored separately as a reference score.
- A category is moved to a lower confidence level if its agreement with teacher labels is below the pilot target (Section 14).

**Overlap rules.**
- Each mismatched sound gets one category. Precedence: `s_ed_ending` > `cluster` > `final_consonant` > `final_voicing` > the other categories.
- When the target text is known (Tutor, read-aloud), a missing ending is `s_ed_ending`. In free Roleplay speech, a transcript without the inflection (“three ticket”, “I visit yesterday”) is a grammar error, and no pronunciation error is logged for that word. A word never receives both.

**Accent and dialect.**
- Reference IPA is American (CMUdict). Non-rhotic, British, Australian and other accepted variants listed with each practice item are not errors. The aim is intelligibility, not a native accent.
- Vietnamese dialects differ. Northern speakers may say d/gi/r as [z]; Southern speakers may say v/d/gi as [j]. Central speakers, including Đà Nẵng, are reported to keep more of these distinctions; this report is unverified.
- The app does not detect or label dialect; it reports only the categories above.

*Validation of this taxonomy: collect a sample of student recordings at the pilot school and have an English teacher label the errors. Then report, per category, how often it occurs and how well the system detects it (precision and recall against the teacher's labels).*

Grammar issues use a separate closed set: `tense`, `agreement`, `article`, `word_order`, `other`. These are distinct from the pronunciation categories; a generic grammar label is not a pronunciation category.

<a id="assessment"></a>

# **7\. Scoring and Assessment Method**

## **7.1 Criteria and Sub-Criteria**

The four criteria follow the qualitative aspects of spoken language described in the Common European Framework of Reference for Languages (CEFR).

| Criterion | Sub-criteria (analysed in the background) | Source of the signal |
| :---- | :---- | :---- |
| Fluency | Speech rate (words per minute); number and length of long pauses; hesitations and self-corrections; ability to keep the conversation going | Audio timing from speech recognition; pronunciation-assessment fluency score |
| Vocabulary | Range of words used; use of the scenario’s target words; appropriateness of word choice | LLM analysis of the transcript against the target word list |
| Grammar | Errors per 100 words; tense and agreement accuracy; sentence complexity | LLM grammar analysis of the transcript |
| Pronunciation | Phoneme accuracy grouped as in Section 6: endings, clusters, consonants, vowels, word stress and speech flow (intonation). Low-confidence categories (rhythm, weak forms, linking) give a reference score and feedback only | Pronunciation assessment at phoneme and word level against the expected text; syllable length, loudness and pitch for stress and intonation |

## **7.2 Score Calculation**

Section 7.1 and the four-criterion rules below describe the assessment method EchoLạc is working towards (E-01, Roadmap). The shipped numerical score covers read-aloud word match. The free-speaking estimate uses the separate rubric in Section 7.3.

**Shipped pronunciation score (`lib/pron/`, `supabase/functions/_shared/pronounce.ts`).** Tutor sends a consented recording for transcription, then compares the recognised words with the exercise text. Completeness is 100 × matched words ÷ reference words. The score is 100 × matched words ÷ (reference words + extra words). Both are rounded. Unclear results, including attempts matching under half the reference, receive no score. A valid result can update the overall Pronunciation criterion and an existing review item's attempts. It gives no phoneme-level diagnosis. Recognition may normalise a mispronunciation, so the score measures word recognition against the reference and requires independent validation (Section 7.4).

**Target scoring method (E-01, Roadmap).** The rules below describe the intended four-criterion assessment once the required signals are available.

* Each criterion is scored 0–100% per session as the average of its sub-criteria.

* The radar chart shows a rolling average of the learner’s last 5 sessions, so one bad session does not swing the chart.

* Tutor scores contribute to the Pronunciation criterion with lower weight than Roleplay scores, because repeating an isolated word is easier than pronouncing it in conversation. The initial Tutor contribution weight is **0.3** (`TUTOR_WEIGHT`).

* The initial pronunciation error-capture threshold is **60/100** (`PRON_THRESHOLD`): a word below this threshold creates an error item under R-10.

* `TUTOR_WEIGHT`, `PRON_THRESHOLD` and the mastery values live in `lib/pron/constants.js`. The shipped build already uses `TUTOR_WEIGHT` to blend each valid read-aloud score into the Pronunciation criterion (`lib/pron/score.js`).

* These weights and thresholds are pilot starting assumptions, not validated findings. Recalibrate them using teacher-rated evidence (Section 7.4). Mastery uses the separate rule in T-05.

## **7.3 Indicative CEFR for Free Speaking (E-04)**

The 60-second Hometown Story and 30-second Trainee Guide free-speaking attempts use an original A1–C1 rubric in the existing voice-practice feedback call. It covers task fulfilment, coherence, vocabulary and structure range, accuracy, and continuity visible in the transcript. Word count and timing-derived words per minute are descriptive only. Read-aloud uses the word-match path in Section 7.2.

The server returns a one- or two-level range including the median criterion band. A sample needs at least 30 words, the existing speech-recognition quality check, medium or high AI confidence, and an exact excerpt for each criterion. Invalid estimates are omitted while valid practice feedback is preserved. Each displayed estimate includes “Ước lượng của AI, chưa được giáo viên kiểm định. Không phải chứng chỉ.” Details show the five excerpts for the current result only. Profile and Radar display the median of each endpoint over the latest three eligible attempts and show how many more are needed until then. The estimate serves practice feedback and does not determine lesson access, placement or Connect eligibility.

See the [decision and rubric notes](docs/cefr-estimate-options.md) and the [CEFR Companion Volume](https://rm.coe.int/cefr-companion-volume-with-new-descriptors-2020/16809ea0d4). Teacher validation remains planned under Section 7.4.

## **7.4 Validity Check**

To show the judges that the AI scoring is trustworthy, the team should run a simple reliability study:

1. Collect 30–50 short recordings from pilot students across several scenarios and CEFR levels, including some B2–C1 learners.

2. Have two English teachers rate each recording on the four criteria independently, using the same 0–100 rubric.

3. Compute agreement between the two teachers, then between the teachers’ average and the AI score (e.g., Pearson correlation).

4. Report the results honestly, including criteria where the AI is less reliable, and adjust weights or thresholds accordingly.

<a id="technology"></a>

# **8\. Technology**

## **8.1 Platform Decision**

EchoLạc is a responsive web app, installable as a Progressive Web App. It runs on students' phones and school computers without app-store approval, and browsers give it microphone and camera access. Native apps are outside this version (Section 3).

## **8.2 Current Stack**

These are the services and libraries the v26 code uses. How to configure them is in [README.md](README.md).

| Layer | What runs |
| :-- | :-- |
| App | Static HTML, CSS and plain JavaScript with no framework. Scripts load with `defer` in `index.html`. The CSP has no `'unsafe-inline'`; markup uses `data-click`/`data-style` (`lib/dom-actions.js`). PWA: `manifest.webmanifest`, `sw.js` and `lib/pwa.js`. |
| Build and hosting | `node scripts/build-site.cjs` copies the allowlisted public files (`scripts/site.cjs`) into `dist/` and writes `config.js` and `_headers`. Cloudflare Workers static assets serves `dist/` (`wrangler.jsonc`) and rebuilds on every push to `main`. Netlify credits ran out on 1 December 2026, so `echolac.netlify.app` stays at v24 and is no longer deployed. |
| Accounts and data | Supabase: anonymous sign-in, email one-time codes, Postgres with row-level security, local-first sync from `lt:` browser storage (`lib/cloud/`). The browser holds only the publishable key. Optional Cloudflare Turnstile before anonymous sign-in. |
| Server functions | Supabase Edge Functions: `converse`, `pronounce`, `voice-practice`, `grammar-check`, `reminders`, `connect-request`, `connect-respond`. Request bodies and provider JSON are checked with `zod` before use. |
| Live roleplay and AI tutor | `converse` calls Groq Chat Completions with `openai/gpt-oss-20b` (low reasoning effort, 1,024-token limit) and falls back to Cloudflare Workers AI `@cf/google/gemma-4-26b-a4b-it` (1,024 tokens) when Groq fails and Cloudflare is configured; 15-second timeout per provider (`supabase/functions/_shared/ai.ts`). The full reply is validated before the app shows it. |
| Speech-to-text on the device | `onnx-community/whisper-tiny.en` (q8) in a Web Worker through Transformers.js 3.7.6 (`lib/asr-worker.js`). About 65 MB on first use, then cached. Audio never leaves the device. |
| Cloud speech scoring | `pronounce` and `voice-practice` send consented 16 kHz mono WAV to Groq `whisper-large-v3-turbo`. The app scores words as in Section 7.2. |
| Text-to-speech | Pre-rendered Kokoro-82M clips for lesson samples and fixed lines (`assets/audio/`), British and American. Browser speech synthesis plays everything else. |
| Sentence check | `grammar-check` calls the public LanguageTool API. |
| Dictionary | Free Dictionary API (`api.dictionaryapi.dev`, Wiktionary data) from `lib/dictionary.js`. |
| Camera | TensorFlow.js in the browser, model v4 in `model/` (Section 5.5). |
| Spaced repetition | SM-2 in `data/pron-review.js`, synced to `srs_cards`. |
| Reminders | Web Push with VAPID keys. A `pg_cron` job (`echolac-learning-reminders`, every 5 minutes) calls `reminders/dispatch` through `pg_net`. |
| Local-only tools | Connect admin page (`npm run admin`, `admin/`) and lesson authoring tool (`npm run authoring`). Neither is built or deployed. |
| Tests | `npm run check` (syntax, asset paths, 300-line limit), `npm test` (Node test runner, `tests/`), `npm run test:e2e` (Playwright at 360 px). |

Applied Supabase migrations are 0001–0010, 0012, 0013 (reminder cron, applied in production without a file) and 0014. 0021 (landmark authoring) was applied directly and is not in the migration history. The unapplied draft `0011_reviewed_adult.sql` was deleted on 06/12/2026; it would have removed the adult flag the AI functions still read.

<a id="current-prototype-status"></a>

## **8.3 Current Prototype Status**

**Release evidence, 1 December 2026** ([handoff](docs/handoff-codex.md), top section). The Cloudflare site served `sw.js` with `echolac-v26`. `/index.html` redirected to `/`, and the page, scripts and `config.js` carried the CSP header. Chrome offered to install EchoLạc. Locally, `npm.cmd run check` passed and `npm.cmd test` passed 229 cases. Playwright passed 34 cases; the admin case passed when run again with CDN access.

| Area | Evidence | Still to verify |
| --- | --- | --- |
| Hosting and PWA | Cloudflare Workers v26 live; install prompt seen in Chrome. | Install and offline use on target phones. |
| Accounts and sync | Profile, place, voice settings, consent, error items and review cards sync through Supabase. Gmail SMTP is configured for one-time codes. | Code delivery to a real inbox and sign-in on a second device. |
| Live roleplay and AI tutor | A live `converse` reply through Groq returned HTTP 200 on 30 November. | Mic-to-text on phones, subtitles while a reply arrives, fallback and Tutor explanations. |
| Read-aloud and speaking activities | `pronounce` and `voice-practice` are deployed; `voice-practice` v5 (2 December 2026) adds the E-04 estimate. | Scored attempts on a phone, latency, comparison with teacher ratings. |
| Sentence check and grammar by topic | `grammar-check` deployed, migration 0014 applied (as 0014a and 0014b in production). Playwright on Cloudflare at 390 px: A2 “Comparative + than” showed the rule, five sourced examples and five exercises. | A real check with an eligible adult account (“She go to school yesterday.” should underline “go” and suggest “went”). |
| Learner-added words | Playwright added “lantern” from the Tutor dictionary. | The same word on a second device. |
| Daily review and reminders | Chrome on Windows showed a reminder at the scheduled time, and turning reminders off worked. | The `learning_reminders` row, cron responses and delivery on a phone. |
| Camera and landmarks | Model v4 runs in the browser. Manual selection opened Ngũ Hành Sơn on Cloudflare. | Phone permissions and speed, out-of-range GPS on a real phone, independently labelled test photos. |
| Discover photos | Place photos come from Wikimedia Commons with author and licence, plus four photos the owner supplied and accepted the rights risk for. | Rights records for the owner-supplied photos. |
| Cultural curriculum | 29 scenarios, 19 with source entries, all unverified. The published landmark catalog has nine landmarks and no lesson. | Teacher review of facts; owner approval of the Ma Nhai lesson. |
| Local Guide Connect | 1:1 pilot deployed 2 December 2026 (migrations 0015–0018, `reminders` v6 for Connect push); switch closed. Tourists can browse Discover and Connections. The admin page runs on localhost with MFA. | Two real accounts on hosted Supabase: request, accept, appointment card, report, block and push on a phone. |

<a id="non-functional"></a>

## **8.4 Non-Functional Requirements**

| Area | Requirement |
| :---- | :---- |
| Response time | Target: AI reply starts within about 3 seconds of the learner sending a turn; pronunciation score within about 3 seconds. Neither is measured yet. |
| Connectivity | Account creation, sync and every cloud service need internet. After the service worker installs, the app shell works offline and changes stay local until reconnection. Scenes, models and lesson resources load on demand and are not guaranteed offline. |
| Devices | Recent Android and iOS phone browsers and desktop Chrome/Edge; usable at 360 px wide. |
| Cost control | Free plans only. Daily limits per UTC day, reserved before any provider call, and counted even if the provider fails: `converse` 40 turns per account and 100 per project (migration 0006); `pronounce` 30 attempts per account and 150 per project (migration 0010); `voice-practice` takes one `pronounce` unit per 15 seconds of audio and one `converse` unit for written feedback; `grammar-check` 20 per account, 200 per project and 20 per minute project-wide (migration 0014). Provider quotas are separate. When the project ceiling is reached, the app reports “busy”, not “out of turns”. |
| Accessibility | Subtitles, adjustable speech rate, touch targets ≥ 44 px, text contrast ≥ 4.5:1, readable font sizes, reduced-motion support. Details in Appendix C. |
| Interface states | Screens provide loading, empty, error and “Chưa mở” states. Recording shows idle, listening, processing and scored. |
| Camera performance | Model load time, inference latency and memory on target phones are not yet measured. |

<a id="camera-model"></a>

## **8.5 Camera Model, Data, Training and Deployment Specification**

**Status.** The shipped model v4 uses the 8.5.1 backbone and input size (MobileNetV3Large, 224×224, per `model/metadata.json`) with five classes, exported to TensorFlow.js in `model/` by `model v3/diagnosis/export_tfjs.py`. Sections 8.5.2–8.5.6 are the plan for the Roadmap release of 25 landmarks plus `khac` (C-01). Training values are the owner's proposed configuration, not a validated optimum.

### 8.5.1 Architecture and Input/Output Contract

| Element | Target specification |
| --- | --- |
| Task | Multi-class, single-label classification; final release has 26 outputs: 25 landmarks plus khac |
| Backbone | MobileNetV3Large, ImageNet-pretrained, original classification head removed (`include_top=False`) |
| New head | Global average pooling → Dropout 0.3 → Dense(K, softmax), where K equals the exact class count in that model release |
| Input | RGB, 224×224; float32 pixels in the 0–255 range, normally supplied as a batch of one image for browser inference |
| Preprocessing | Retain MobileNetV3's internal normalization (`include_preprocessing=True`). Do not divide pixels by 255 again. Verify that the exported graph includes the same preprocessing and that RGB conversion, crop/resize, channel order and input signature match training |
| Output | K softmax scores; label at index i is exactly line i of the paired labels.txt. Return top-1 label and score to the application, which may reject the result under Section 5.5.3 |
| Package size | Approximately 25 MB for .keras is the owner's estimate, not a measured release size. Measure the training artifact and the complete web bundle separately, including all weight shards |

The 0–255 input contract is conditional on internal preprocessing actually being present; Keras documents that behaviour for MobileNetV3 with preprocessing enabled. An export that changes it requires an explicit contract update and parity check. [Keras MobileNet documentation](https://keras.io/api/applications/mobilenet/mobilenet_models/).

Training-only augmentation: horizontal flip, rotation factor approximately ±0.05 of a full turn, zoom around 15%, contrast variation around 20% and brightness variation around 20%. Record exact layer parameters and pixel ranges in the training configuration. In Keras, rotation factor 0.05 means up to approximately **±18°**, not ±5°; confirm whether that matches the intended “±5%” setting. Do not silently reinterpret it as five degrees. Validation and inference must be deterministic with augmentation disabled. [Keras RandomRotation documentation](https://keras.io/api/layers/preprocessing_layers/image_augmentation/random_rotation/).

### 8.5.2 Dataset Requirements

- Organise labelled data as `train/<class-name>/` and `val/<class-name>/`. Preserve one explicit class-index order across training, validation, export and labels.txt; do not independently infer incompatible directory orders.
- Aim for **150–300 training images per landmark** and at least **20–30 validation images per landmark**. The proposed `khac` collection is **300–500 images**; its training/validation allocation and an independent test set still need to be specified.
- Cover different viewpoints, distances, times of day, weather, lighting, devices and partial occlusions. Include plausible unsupported landmarks and ordinary non-landmark scenes in khac rather than treating a narrow background set as representative of every unknown input.
- Split by **capture day/session**, keeping near-duplicate photographs, adjacent video frames and derivatives of one source in the same split. Do not randomly split nearly identical frames between training and validation. Apply augmentation only after assigning source images to the training split.
- Log per-class counts, capture-session grouping, image provenance/permission, dataset version and duplicate checks. Location content and image labels require review; historical/cultural fact verification remains separate from image-classification accuracy.
- Collect fresh real-world images on different capture sessions for an independent field-test set. Do not use that set to choose thresholds, checkpoints or augmentation settings.

### 8.5.3 Proposed Training Procedure

Run training on a Google Colab GPU, record framework versions, dataset/split version, random seed, model settings and training history. Use sparse categorical crossentropy with integer class labels. Initial batch size is **32**; consider **8–16** for the very small-data trial or resource constraints, and measure the effect rather than assuming smaller batches improve accuracy.

| Stage | Trainable components | Optimizer / learning rate | Proposed limit and callbacks |
| --- | --- | --- | --- |
| 1 — Train the new head | Backbone frozen; pooling/classification head attached | Adam, 1e-3 | Up to 10 epochs; EarlyStopping monitors val_loss and restores best weights |
| 2 — Optional fine-tuning | Unfreeze roughly the final 30 backbone layers while keeping BatchNorm frozen | Adam, 1e-5; recompile after changing trainable layers | Up to 20 epochs; EarlyStopping on val_loss plus ReduceLROnPlateau |

The initial sample workflow monitored val_accuracy; the revised proposal uses **val_loss** for early stopping. Patience, learning-rate reduction settings and the exact trainable-layer list remain to be recorded. Skip stage 2 when data is insufficient or validation does not justify fine-tuning; do not infer that it was run for the reported experiment. The 26-image trial is a pipeline check, not evidence that either schedule generalises.

### 8.5.4 Evaluation and Release Evidence

- On validation data, report `classification_report` (precision, recall, F1 and support per class), macro/weighted summaries, top-1 accuracy and a confusion matrix. Keep prediction order aligned with ground-truth labels and labels.txt.
- Use validation to select the checkpoint, confidence threshold and live-smoothing configuration. Report **0.7 as provisional** until selected and documented; do not tune on the independent field-test set.
- Test the frozen release on fresh real-world images captured on different days/sessions from development data, including varied views of wide locations such as Hội An Ancient Town.
- Include supported-landmark accuracy, acceptance coverage, uncertain/rejected cases, khac recall and false acceptance of unsupported images as a landmark. A high aggregate accuracy alone does not establish reliable unknown rejection.
- Evaluate live-frame stability and delay on phones, and report failures separately from still-image accuracy. Repeat evaluation after conversion or quantization; compare label order and predictions against the original model on the same fixed fixtures within a documented tolerance.
- Attach dataset/split identifiers, per-class counts, reports, training logs and the tested artifact version. Numeric release targets, tolerances and minimum field-test sample sizes remain **to be agreed by the team**; do not invent passing results.

### 8.5.5 Browser Deployment and Versioned Artifacts

The web delivery target is static hosting with HTTPS, currently **Cloudflare Workers static assets** (Section 8.2). Export the trained model to SavedModel, then use `tensorflowjs_converter` to produce a TensorFlow.js model.json and weight files for **on-device browser inference**. Record the export signature, runtime/converter versions and output format; a converted GraphModel must be loaded through the matching graph-model API. Conversion must check supported operations, and a successful conversion alone does not prove prediction parity or phone compatibility. [TensorFlow.js conversion guide](https://www.tensorflow.org/js/guide/conversion).

Each release is an inseparable versioned package: **model + all weights + labels.txt + metadata**. Metadata records the input contract, output class count/order, class-to-location mapping, confidence threshold, smoothing settings, dataset/split version, metrics and checksums. A two-class experimental package must declare K=2; the final package must declare K=26 including khac. Do not label one as the other.

Load the model and labels from the same release path and deploy them together. Check artifact versions, label count, unique labels, required khac coverage for the final release and mapping to enabled location records. Fail safely if validation fails; do not guess label indices or mix cached weights with a newer labels file. Train again only with a new documented release and repeat the conversion/parity checks.

Measure bundle size, cold loading time, warm latency and peak memory on the supported phone/browser matrix. Quantized or float16 artifacts may reduce download size, but file-size savings, runtime speed, memory use and accuracy must be measured for each export; float16 storage does not guarantee float16 execution or a faster browser. Future LiteRT/TFLite export should follow the tooling's then-current quantization path. [Google AI Edge float16 guidance](https://developers.google.com/edge/litert/conversion/tensorflow/quantization/post_training_float16_quant).

### 8.5.6 Future Mobile and Class Expansion Options

The immediate phone target is the web app in a mobile browser. TFLite/LiteRT or Core ML on iOS is a **future research/export option** if a native-app phase is separately approved; native apps remain excluded from the present version (Section 3).

Adding a recognition class requires labelled data, classifier retraining/fine-tuning, evaluation and a new paired model/labels release. For frequent catalogue expansion, embedding-based retrieval with a model such as CLIP or DINOv2 may be researched later. It is not the current architecture or evidence of better performance on this dataset.

<a id="privacy"></a>

# **9\. Data Privacy and Safety**

Most primary users are under 18, and the product records their voices, so privacy and safety must be designed in from the start.

> **Testing policy (26 November 2026): adults only.** Signup uses a self-reported birth date and shows an agreement checkbox for under-18 accounts. Migration `0007` automatically sets `app_metadata.echolac_verified_adult` without checking the date. Live dialogue, the AI tutor, cloud pronunciation, cloud speaking feedback and the sentence check (`grammar-check`) check this flag. Age verification and verifiable guardian approval still require a server-enforced flow before extending testing to minors. R-17 governs the adult-only 1:1 Connect pilot separately.

**Eligibility decision (30 November 2026).** The `0007` flag stays. The draft migration `0011_reviewed_adult.sql` was never applied and was deleted on 06/12/2026. A future server approval flow requires a separate owner decision.

**Vietnam pilot review.** Personal Data Protection Law 91/2025/QH15 and Decree 356/2025/NĐ-CP took effect on 1 January 2026. Before using real learner data, have the school and project owner confirm controller and processor responsibilities, age and representative approval, withdrawal and retention procedures, and the applicability of processing and cross-border transfer impact assessments. Review Articles 20, 21 and 24 of the Law and Articles 18 and 19 of the Decree for the intended data flow. Record the pilot approval and the teacher assessment protocol before collecting recordings. [Law 91/2025/QH15](https://vanban.chinhphu.vn/?docid=214590&pageid=27160) · [Decree 356/2025/NĐ-CP](https://vanban.chinhphu.vn/?classid=1&docid=216387&pageid=27160)

* **Consent:** obtain approval from the school and consent from parents or guardians before students take part in the pilot, in line with Vietnam’s personal data protection regulations.

* **Data minimisation.** Roleplay transcription runs on the device and the learner submits reviewed text. Cloud scoring sends audio through an EchoLạc Edge Function to Groq after revocable consent in Profile. Hometown Story and Trainee Guide also ask for consent for each clip. EchoLạc does not store or log raw recordings. Groq processes uploads under its own terms. The sentence check sends only the typed sentence to LanguageTool (Germany), after the learner accepts a one-time notice; the function does not log the text. Dictionary lookups send the looked-up word to the Free Dictionary API. Research recordings require a separately approved flow and consent.

* **Speaking estimate (E-04).** The screened transcript goes through the existing consented feedback call. The current result can show brief exact excerpts in memory. Account sync stores the range, criterion bands, confidence, rubric version and timestamp. Estimate records exclude transcript, excerpts and audio.

* **No advertising or data sale:** learner data is used only to provide the service and, with consent, for anonymised research analysis. Do not include advertising or analytics SDKs.

* **Camera and location.** Explain each permission before requesting it. Run inference in the browser and keep camera images and precise coordinates on the device. A denied or unavailable GPS request still allows camera classification (image-only, confirmed by the learner) and manual selection (Section 5.5). Reusing learner photographs as training data requires separate contribution or research consent and documentation of image rights and any identifiable people.

* **Web Push.** The learner explicitly opts in. The server stores the browser subscription, local time, time zone and language. Turning off reminders removes the subscription, and the scheduler removes expired endpoints. The notification opens Home and carries fixed reminder copy.

* **AI guardrails.** Characters stay on topic, use age-appropriate language and decline inappropriate requests. The server requires the account eligibility flag before processing a live turn. Sessions without the flag fall back to scripted practice and make no provider call. The server screens current input and the complete reply for recognised contact details and unsafe requests, and discards client-supplied conversation history before calling a provider. Verify that accounts of unknown age and under-18 accounts cannot send live text or recordings before treating age eligibility as enforced.

* **Anonymised reporting:** results presented at the competition use aggregated or anonymised data only.

* **Access control:** row-level security applies to every learner-data table. Learners, including anonymous accounts, read and write only their own rows. There is no teacher or class access (Section 3). Global admins (R-14) read only the Local Guide Connect tables, through RLS that requires an MFA (`aal2`) session; learner progress tables have no admin access.

* **Local Guide Connect (R-14 to R-18).** Both parties confirm email ownership by OTP and need a separate admin-approved 18+ declaration before joining. The server rechecks both parties and the approved public place at request and acceptance. Keep contact details out of the pilot. Reports and blocks stay available with the pilot closed.

* **Microphone explanation:** before the browser permission prompt, show a short Vietnamese/English explanation of why audio access is needed.

* **Service access and cost:** private service credentials stay on the server. The browser receives only the Supabase publishable key (or legacy anon key), with RLS enabled, and the optional public Turnstile and VAPID keys; it never receives a service-role key. Daily usage limits are enforced on the server (Section 8.4).

# **10\. Success Metrics and Pilot Evaluation Plan**

## **10.1 Pilot Design (Proposed)**

* **Participants:** about 40 volunteer students at Phan Chau Trinh High School; if possible, a comparison group of similar size who continue normal lessons only.

* **Duration:** 4 weeks, with a suggested 15 minutes of practice at least 4 days per week.

* **Before and after:** a 2-minute speaking task (introduce a local landmark) rated by teachers, plus a confidence questionnaire.

* **Ongoing:** usage data and score trends from the platform.

## **10.2 Key Metrics and Proposed Targets**

| Metric | Linked objective | Proposed target |
| :---- | :---- | :---- |
| Change in self-reported speaking confidence | O1 | Average increase of at least 1 point on a 5-point scale |
| Pronunciation score on logged error items | O2 | Average increase of 15 points or more between first and last attempt |
| Teacher-rated landmark storytelling task | O3 | Statistically meaningful improvement versus the comparison group |
| Agreement between AI and teacher scores | O4 | Correlation of 0.7 or higher on at least Pronunciation and Fluency |
| Learners practising at least 3 days per week | O5 | 60% or more of participants in week 4 |

*These targets are proposals for planning. The team should present whatever results the pilot actually produces, including any targets that were not met and why.*

## **10.3 Directions Slice Feasibility and Study**

1. Check the task first with a small group after school approval and the applicable permissions in Section 9. Check whether a final /t/ omission is observable and useful to address in this task. Revisit the target if vocabulary or map comprehension causes most difficulty.
2. Before enabling automatic error reports, have two teachers independently label acceptable variants, confirmed omissions and unclear tokens. Keep validation speakers separate from calibration speakers. Predefine tolerances and report false error flags, recall of labelled omissions, abstentions, and device latency with denominators. Assess on target Android/iOS devices and keep human feedback or self-practice available if the automatic option fails the gate.
3. For the learning study, use parallel map forms, counterbalanced order and group assignment after baseline where practical. Match speaking opportunities, practice time and vocabulary exposure between arms. The intervention selects a drill using the learner's error, and the active control follows a fixed drill schedule. Study administration is external to the first slice. It uses Section 9's approval and consent process and a live listener procedure compatible with no retained audio.
4. Primary outcome is the count of three instruction details independently understood on a new map at day 7. A reader of the map who does not know the study assignment marks turn, landmark and destination. Secondary outcomes include immediate transfer, production of previously unpractised target words and learner confidence. Predefine a useful effect and how missing results will be handled. Report counts, listener agreement, between-group change, uncertainty, dropouts and feasibility limits. Without a comparison arm, report feasibility and observed change.
5. Expand scenarios and calibrated error categories once there is credible new-task improvement and the feedback is usable on target devices. Rework the drill if gains appear only in practised words. Camera recognition and its contribution to finding a lesson have a separate evidence track.

# **11\. Social Impact and Sustainability**

## **11.1 Social Impact**

The platform gives local students and tourism workers a digital tool to introduce their heritage and cultural identity confidently to international visitors. It aims to improve foreign-language confidence among young people and contribute to the quality of local tourism services, while encouraging pride in local culture.

## **11.2 Implementation and Sustainability Model**

* **Phase 1 – free for education:** free access for students at the pilot school to encourage adoption and collect research data.

* **Phase 2 – freemium:** core features free; advanced features (more scenarios, unlimited AI minutes, additional characters) paid.

* **Phase 2 – sponsored deployment:** schools, local tourism associations or the city’s tourism department sponsor access for students and workers.

Phase 2 funding options are future directions requiring a later scope decision. They do not authorise payments or paid-feature implementation in the current version, whose exclusions remain in Section 3.

# **12\. Risks and Mitigation**

| Risk | Impact | Mitigation |
| :---- | :---- | :---- |
| Speech recognition misreads accented speech and blames the learner for its own error | Unfair scores; learner frustration | Use pronunciation assessment against the expected text where possible; flag low-confidence results instead of scoring them; validate with teacher ratings |
| Automatic detection mislabels stress, rhythm or connected-speech errors, or flags acceptable accent and dialect variants as errors | Wrong feedback; learners practise the wrong thing or lose trust | Give every Section 6 category a detection confidence; low-confidence categories give a labelled reference score and tips only, never error items or radar points; accept listed accent variants; measure per-category agreement with teacher labels (Section 7.4) before raising a category's confidence |
| Pronunciation lesson content contains wrong IPA, false minimal pairs or unsuitable explanations | Learners practise wrong models | Generate IPA from CMUdict, check minimal pairs automatically, and keep every unit unverified until an English teacher reviews it with the checklist in `docs/giao-an-phat-am.md` |
| Free providers (Groq, Cloudflare Workers AI, public LanguageTool API) hit their limits, change terms or go down | No live reply, score or sentence check | Per-account and project daily limits (Section 8.4); scripted practice, self-check and “Chưa mở” states when a service fails; the LanguageTool public API is non-commercial only (Section 14) |
| Hosting credits run out | Site cannot be deployed | Netlify ran out on 1 December 2026; the site moved to Cloudflare Workers static assets, built from the same `scripts/build-site.cjs` |
| AI gives wrong facts about landmarks or history | Learners repeat misinformation to tourists | Ground every scenario in a teacher-verified fact sheet; instruct the AI to stay within it |
| Curriculum source material mixes outdated and current facts or contains errors (for example, wrong compass directions, or pre- and post-2025 administrative data) | Learners study wrong or outdated facts | Match each fact to its source, add “as of” dates and require teacher verification before release (R-04, R-13) |
| Scores for advanced learners (B2–C1) are less reliable than for lower bands | Misleading level estimates for advanced learners | Present bands as estimates; include advanced learners in the validity study (Section 7.4) |
| Camera recognition identifies the wrong landmark | Learner studies the wrong content | Apply provisional confidence rejection and measured frame-stability rules; show the proposed label and let learners retake or browse manually. GPS is optional context, never proof that the image is correctly classified |
| Small or leaking image dataset inflates validation accuracy | Misleading claims; poor field performance | Separate capture sessions and near-duplicate groups, report per-class support and evaluate on fresh independent field images. Treat the v4 threshold, chosen on 41 images, as provisional |
| Closed-set softmax confidently assigns an unsupported image to a landmark | Wrong lessons even when the displayed score is high. Measured on 14 November 2026: 5 of 10 CC-licensed photos of the Cá chép hoá Rồng statue beside Dragon Bridge were accepted as the Lady Buddha (scores 0.79–0.97) even under the 0.75 + margin rule. Model v4 (16 November 2026) adds that statue as a class and recognises all 5 distinct photos, but unrelated places still have no khac class | Train a diverse khac class (including look-alike statues and the other Han River bridges near supported places), calibrate rejection using validation data and measure unknown false-acceptance rate. Neither khac nor a fixed threshold guarantees rejection of every unfamiliar image |
| A broad location has many visually different scenes, such as Hội An Ancient Town | Low recall or confusion with similar places | Collect varied views and occlusions, inspect per-class confusion and document the recognisable coverage; avoid extrapolating from distinctive structures to every scene |
| Conversion, preprocessing or model/labels versions do not match | Silent class swaps, wrong confidence or failed inference | Version artifacts together, validate input range and label order, use the correct TensorFlow.js loader and run fixed-fixture parity tests after conversion/quantization |
| Model is slow or memory-heavy on phones | Camera stalls or model fails to load | Measure the complete download, cold loading, warm latency and peak memory on target devices; adjust sampling and export settings only with measured accuracy/performance evidence |
| Location catalogue grows without retraining the classifier | New destinations appear selectable but cannot be recognised | Separate content management from recognition coverage; retrain and publish a paired model/labels release for new classes. Keep embedding retrieval as a future research option |
| Reference imagery is used outside its licence | Legal and attribution problems | Use supported APIs and permitted references; do not scrape or permanently copy Street View imagery; use team-owned photographs where possible |
| Local Guide Connect puts a minor in contact with an adult stranger (R-14 to R-18) | Child-safety harm; pilot and school approval withdrawn | Adults-only pilot with admin-approved age declarations and confirmed email on both sides, server rechecks before sending or accepting, and persistent moderation access (Section 9). Self-declaration alone leaves residual age risk. |
| An unbuilt check is mistaken for a real one | False sense of safety; unsafe real-world meetings | No simulated checks in the app; eligibility comes only from the server; unbuilt parts (tourist verification, guardian consent, one-to-one) show "Chưa mở" and stay off |
| Matching or place detail leaks exact location or contact details | Privacy harm to students | Distance as approximate band only; no coordinates, phone or email stored or shown; approved places only |
| AI response delay breaks the conversation | Poor experience | Stream replies; show subtitles as soon as text arrives; choose fast models |
| API costs exceed budget | Service limits during pilot | Daily usage caps; cache TTS for fixed sentences such as vocabulary audio |
| Privacy concerns about recording minors | Pilot not approved | Consent process, no stored recordings, anonymised reporting (Section 9\) |
| Learners lose motivation after the first week | Weak pilot data | Short sessions, streaks, 5-minute daily review, opt-in reminders, teacher encouragement |

<a id="roadmap"></a>

# **13\. Roadmap**

## 13.1 Phases

| Phase | Timing | Deliverables |
| :---- | :---- | :---- |
| Proposal and pitch | 28 and 30 October 2026 | Done |
| Testing build | November–December 2026 | The v26 build in Section 8.3 |
| Pilot | \[Team to set\] | 4-week pilot at Phan Chau Trinh High School and scoring validity study (Sections 7.4 and 10) |
| Extension | After the pilot | Items in Section 13.2, chosen by pilot evidence |

## 13.2 Not Built Yet

These items are intended and have no code yet. Each moves into Section 5 when it ships.

| ID | Item | Depends on |
| :---- | :---- | :---- |
| R-08 | Grammar feedback on each spoken roleplay turn, with an end-of-session summary | Validated structured feedback |
| R-10 | Automatic error items from spoken roleplay: words under the 60/100 pronunciation threshold (`PRON_THRESHOLD`) and sentences with grammar errors | Turn-level scoring |
| T-02 | Phoneme-level breakdown by the Section 6 categories, with the faulty sound highlighted | A recogniser that reports sounds; Whisper reports words only |
| E-01 | Fluency, Vocabulary and Grammar scores using Section 7 | Validated rubric (Section 7.4) |
| E-02 | Previous-period overlay on the radar | E-01 |
| E-03 | Tap an axis to see its sub-criteria and the six Section 6 groups | T-02 |
| E-06 | Line chart of each criterion over time | E-01 |
| X-02 | A 2–3 minute speaking placement task that sets the default lesson level | Validated rubric |
| X-04 | A persistent AI tutor panel on every tab that knows the learner's recent errors | Owner decision on scope |
| C-01 | Release classifier for 25 landmarks plus a `khac` class (Section 8.5) | Team class list and dataset |
| C-07, C-08 | Landmark vocabulary cards and a live AI conversation about the place | A published landmark lesson; live mode limited to approved facts |
| R-13 | More Đà Nẵng curriculum lessons and teacher verification of all facts | A named teacher reviewer |
| Connect | Adult-only one-to-one pilot (Section 5.9) | Hosted verification, moderation and release approval |
| Age | Server-checked age and guardian approval before minors use cloud services (Section 9) | Owner decision |
| Offline | Full offline learning | Precaching budget |

## 13.3 Removed Requirements

These IDs are retired. Do not reuse them.

| ID | Was | Why removed |
| :---- | :---- | :---- |
| R-12 | Learner avatar in scenarios | Never built; no plan |
| X-05 | Teacher dashboard (already “Won't”) | Schools, classes and teacher accounts were removed in migration 0008; the exclusion now sits in Section 3 |
| C-09 | Camera Demo Mode with simulated output | Removed. The judging demo in §5.5 processes real images with the same model. |

Also removed, without IDs: the unbuilt target stack (Next.js, Tailwind, Recharts, Claude API, Azure AI Speech, `ts-fsrs`, `next-intl`); the on-device wav2vec2 scorer (removed in v21); Hugging Face ZeroGPU scoring; streak rewards that unlock characters; the owner-reported two-class camera trial and model v3 history (kept in `docs/camera-v3-diagnosis.md`).

# **14\. Open Questions**

1. Team members and their roles (front end, back end, AI, content, research).
2. The competition's official report template, if one exists.
3. Whether the pilot school has approved the study, and how many students can take part.
4. Budget for AI and speech services beyond free plans during the pilot.
5. Who verifies the cultural fact sheets, and who approves the Ngũ Hành Sơn · Ma Nhai lesson for publication.
6. Which Đà Nẵng curriculum lessons enter the first release (Section 5.7).
7. The exact 25-landmark class list, the stable label order and the mapping from each class to a verified lesson.
8. The `khac` dataset, independent field-test size and the final threshold, margin and live-stability rule.
9. Target phone and browser versions, and model load, latency and memory budgets.
10. How B2–C1 learners will be recruited for the scoring validity study (Section 7.4).
11. Which English teacher reviews the pronunciation lesson plan (`docs/giao-an-phat-am.md`), and which reference accent the review uses.
12. The per-category detection accuracy required before a Section 6 category may label error items or count towards scores.
13. Which dialect features (Section 6) Đà Nẵng pilot students actually show.
14. Whether to keep the public LanguageTool API, whose terms allow non-commercial use only, if EchoLạc's use changes.
15. Which address is the long-term home after Netlify's deploy lock ends on 26 December 2026.

# **Appendix A. Pitch Slide Outline (30 October 2026\)**

Historical: the outline used for the 30 October 2026 pitch. It describes the pitch, not the current build.

| \# | Slide | Key message |
| :---- | :---- | :---- |
| 1 | Title | EchoLạc logo and name, slogan “Nói tiếng Anh tự tin, vươn ra thế giới”, team names, school |
| 2 | The problem | Students know English on paper but cannot speak it confidently; no practice environment |
| 3 | The opportunity | International visitors in Da Nang and Hoi An; local people are the best storytellers of their hometown |
| 4 | Our solution | AI speaking partner with local-culture scenarios, personalised correction and progress tracking |
| 5 | The closed loop | Diagram: Roleplay → Tutor → Error Radar → back to practice (main innovation) |
| 6 | Demo: Roleplay | Short live or recorded conversation at a Hoi An landmark |
| 7 | Demo: Tutor and Radar | An error being captured, corrected and reflected in the radar chart |
| 8 | Vietnamese-learner focus | Error taxonomy: final sounds, clusters, “th”, word stress |
| 9 | Technology | LLM \+ speech recognition \+ pronunciation assessment \+ TTS \+ spaced repetition |
| 10 | Evaluation plan | Pilot at Phan Chau Trinh; AI vs teacher scoring validity; target metrics |
| 11 | Impact and sustainability | Students, tourism workers, local tourism; free for education, then freemium or sponsorship |
| 12 | Next steps and thank you | Roadmap; what support the team needs |

# **Appendix B. Glossary**

| Term | Meaning |
| :---- | :---- |
| ASR | Automatic speech recognition: converting speech to text |
| CEFR | Common European Framework of Reference for Languages: levels A1 (beginner) to C2 (mastery) |
| FSRS / SM-2 | Spaced-repetition algorithms that schedule reviews just before an item is likely to be forgotten |
| IPA | International Phonetic Alphabet |
| LLM | Large language model, the AI that generates conversation and feedback |
| MVP | Minimum viable product: the smallest version that demonstrates the core idea |
| PWA | Progressive Web App: a website that can be installed and used like an app |
| TTS | Text-to-speech: converting text to spoken audio |
| Single-label multi-class image classification | Assigning one top-1 class to an image from a fixed class set; the application can still reject that prediction |
| khac | The explicit “other / not a supported landmark” class; it is not a destination and does not cover every possible unfamiliar image perfectly |
| Softmax confidence | A model score relative to its known classes, not automatically an empirically calibrated probability that its answer is correct |

<a id="product-ui"></a>

# Appendix C. Product Design and Interaction Requirements

These detailed specifications were transferred from AGENTS.md. They refine existing requirements and do not change their MoSCoW priority. Implementation mechanics remain in AGENTS.md.

## C.1 Visual Language and References

**References:** the 22 phone mockups in `c:\Users\HI\Desktop\Nam\Design\`. They come from a generic study app, so take the visual language from them and replace the content with EchoLạc's.

**Logo:** a gold Đông Sơn Lạc bird flying around a bronze globe. The source is `echolac-logo.html`, and the exported files are `assets/logo.svg` (in-app use) and `assets/logo-32.png` / `logo-192.png` / `logo-512.png` (favicon, home-screen icon). It appears on the auth screens, the splash, the browser tab and as the AI Tutor avatar. The name is always written **EchoLạc**, with the Vietnamese "ạ". In file names and code identifiers use `EchoLac` or `echolac`. The wordmark uses the logo's own colours: "Echo" in bronze `#6B3F1D`, "Lạc" in gold `#C98A1B`. Use these two colours only for the logo and wordmark, not for UI.

**Colour reference:** `Design\Thiết kế chưa có tên.png`. It is the Home screen recoloured in a warm cream-and-taupe palette, and it overrides the blue of the other mockups. Take layout and components from the 22 mockups and colour from this one.

**Mood:** calm, soft, encouraging, warm like lantern light on old Hoi An walls. A safe place where a nervous 16-year-old dares to speak out loud.

## C.2 Design Tokens

| Token | Value | Use |
| :-- | :-- | :-- |
| `bg-gradient` | `#FFF4E2` → `#FEF6E8` → `#FCF9F3` → `#F1EFEB`, top to bottom | Every screen background |
| `taupe` | `#726958` (`--navy` in `styles.css`) | Headings, primary text, bottom nav, "Lv" badge, skill rings, user chat bubble, active chips and tabs |
| `primary` | `#9C8466` | Progress bars, play buttons, links |
| `primary-soft` | `#F3E6D0` | Soft buttons, highlight tints |
| `cream` | `#FFF4E1` | Skill cards, the "today's practice" hero card, the "Continue" card |
| `surface` | `rgba(255,255,255,0.88)` + `backdrop-blur` | White cards (streak, calendar), inputs, icon buttons |
| `today` | `#F9E9CF` | Today's date in the calendar |
| `text-muted` | `#6E6453` | Secondary text. Darker than the mockup's `#9C917D`, so it meets WCAG AA on cream |
| `text-faint` | `#776C5B` | Day labels, timestamps, placeholders. Still real text, so it must also reach 4.5:1 |
| `line` | `#EFE8DC` | Dividers, empty progress tracks |
| `success` | `#1FAF6E` | Valid input, mastered items, earned achievements (on a `#E6F8EE` tint) |
| `lantern` | `#F59E2B` → `#EF5B2A` | **Signature warm glow**, after Hội An's lanterns: streak flames, XP, celebrations, "needs practice" highlights |
| `gold` | `#F5B400` | XP and level chips |
| `danger` | `#E5484D` | System errors only |

- **Font:** Lexend from Google Fonts, `latin` + `vietnamese` subsets. Headings bold in taupe. Body text is at least 15px on phones and never below 13px.
- **Shape:** cards use a 24px radius. Inputs and buttons use 16px or a full pill. Icon buttons are 44px white circles.
- **Shadow:** soft and taupe-tinted, `0 8px 24px rgba(114,105,88,0.08)`.
- **Primary button:** taupe gradient `#8E8473` → `#7A705F` → `#5E5647`, full width, 56px tall. While the action is unavailable it shows a muted warm grey (`#E6E1D8`).
- **Charts:** use `success`, `lantern-a` (`#F59E2B`), `taupe` and a muted teal `#5E9EA0` for series that must be told apart. Taupe and `primary` are too close to sit side by side.
- **Off-palette exceptions:** the scenario cards keep their pastel gradients, since they act as illustrations. Stat-tile icon badges use gold, orange, caramel (`#E3B47A` → `#C08A4A`) and green.

## C.3 Place Themes (X-06)

The cream-and-taupe palette above is the default theme (`other`, "Nơi khác"). Picking a place in onboarding step 2, or later in Profile → Settings, repaints the whole app.

Colour, scenery, frame and ambient effect transition together over **400 ms**. Implementation details for the single theme source are in AGENTS.md.

| id | Place | Scenery (`land`) | Main `--navy` | `--primary` + `--accent` | Frame pattern | Ambient effect (`fx`) |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| `danang` | Đà Nẵng | Cầu Rồng arches, sun, sea | `#1F4E79` | sea blue `#2E8BC7` + dragon gold `#E2B23A` | blue / gold diagonal stripes | Moving sea waves |
| `hoian` | Hội An | Old-town roofs with lanterns | `#6E3410` | turmeric `#D99A16` + lantern red `#C8372D` | red / yellow lantern dots | Lantern garland swaying at the top |
| `hue` | Huế | Ngọ Môn gate, river | `#4B2A6B` | Huế purple `#8C5CC0` + royal gold `#C9A227` | gold lattice on purple | Faint royal pattern + gentle river waves |
| `hanoi` | Hà Nội | Thê Húc bridge, Tháp Rùa | `#2F4F2A` | moss `#6B8E45` + vermilion `#C0392B` | red / moss stripes | Lake ripples |
| `halong` | Hạ Long | Limestone islands, sea | `#0F5B57` | emerald `#17A08F` + sail red `#C8553D` | emerald gradient | Sailboats drifting across |
| `sapa` | Sa Pa | Rice terraces | `#3B5320` | rice green `#7FA637` + cloud white | green / white terrace bands | Clouds drifting sideways |
| `dalat` | Đà Lạt | Pine hills | `#2F4A40` | cherry pink `#D46A93` + pine `#2F6B4F` | pink dots on pine | Falling petals + light mist |
| `hcm` | TP. Hồ Chí Minh | Skyline, Bitexco, blinking windows | `#2B1F4A` | neon orange `#FF7A2F` + neon purple `#B05CFF` | neon dashes | Blinking city lights |
| `nhatrang` | Nha Trang | Tháp Trầm Hương and Nhà thờ Núi scenes | `#14506B` | `#2A9BC0` + `#8E6BB8` | not specified | not specified |
| `other` | Nơi khác | EchoLạc emblem (bird + globe, `assets/logo.svg`) in logo bronze `#6B3F1D` at ~10% opacity on the cream ground, where other places show their scene | `#726958` | taupe `#9C8466` + logo gold `#C98A1B` | none | none |

Theme acceptance:
- Text contrast is at least 4.5:1 for navy/muted/faint text on the theme background, muted text on cards, faint text on white, and white text on the darker primary action surface.
- Pattern and landmark scenery span the full page height and remain behind content; ambient effects stay fixed to the viewport.
- Under reduced motion, ambient movement stops; theme colours still change.
- Picking a place gives a short colour burst from the tapped card, subject to reduced-motion preferences.

## C.4 Onboarding (X-01, X-06)

1. **Step 1 · `#signup` "Tạo tài khoản".** Testing-stage fields: name (2–60 characters), date of birth (age 6–100), optional gender (radio group), and required agreement to the described local saving and anonymous synchronization. No email, password, Google sign-in or class code is collected (X-01). Determine age by calendar birthday; under 18 requires a second "parent or guardian agrees" checkbox. Save locally and go to step 2 without waiting for the network; full date of birth and gender stay on the device, while only birth year goes into the cloud profile. Voice upload requires separate, revocable consent.
2. **Step 2 · `#place` "Nơi gắn bó với bạn".**
   - **Toggle:** Quê hương / Điểm đến (`role="radiogroup"`, arrow keys). The subtitle changes with it.
   - **Place grid:** 10 cards (`<button aria-pressed>`; same grid in Settings), each with the place's first scene as its thumbnail (theme icon until scene images exist), its name and "N địa danh · names" for the supported landmarks, at most 2 lines. A ring and a tick mark the choice; tapping previews the theme, with a "Giao diện: …" line below.
   - **Landmark line art:** the five camera landmarks use owner-drawn line icons (`assets/landmarks/<location id>.png`), tinted with the theme's navy, on the recognition sheet and place lists.
   - **Icon set:** all interface icons follow the owner-drawn black line style (calligraphic, tapered strokes), tinted by the theme: 24 navigation/UI icons (`assets/icons/ui/`), 23 lesson illustrations (`assets/icons/lesson/`, replacing the glossy 3D set where a drawing exists) and 10 place icons for the place picker (`assets/icons/place/`). Names not yet drawn keep the previous icon. The 26 painted 2.5D scenes (`assets/scenes/<place>/`) are the page background when a place is chosen.
   - **Navigation:** Back returns to step 1 with everything kept. **Bỏ qua** uses the default theme. **Bắt đầu hành trình**, enabled only once a place is picked, saves and opens Home.
3. **Saved data:** `{ placeType: 'hometown' | 'destination', placeId, themeId }` on the learner account. The theme persists after reload. A preview is saved only when the learner presses a step-2 button.
- A progress indicator (`steps(n)`, "Bước 1/2" / "Bước 2/2") sits at the top of both steps.

## C.5 Cold-Start Splash

- **Colours:** logo colours only: `--echo-cream #FFF4E1`, `--echo-bronze #6B3F1D`, `--echo-gold #C98A1B`, plus their `rgba()` tints. Theme colours never apply here. Ground: cream; wordmark "Echo" in bronze, "Lạc" in gold; the slowly turning drum pattern behind the logo tile is bronze at low opacity.
- **Timing:** it stays at least 2.4s (1.8s with reduced motion), waits for fonts, and never stays past 4s.
- **Exit:** the first screen renders underneath, then the splash fades out (400ms), so that screen's own entrance plays in view.
- **Reduced motion:** logo and text fade only. No particles, rotation, sheen or pulse.

## C.6 Screen Patterns

| Reference pattern | EchoLạc screen |
| :-- | :-- |
| Full-width bottom bar (Figma "Home", 390×844): icon + label per tab, a short navy bar marks the current tab, white 94% with blur | **Student:** Home, Roleplay and Profile. Profile links to the closed Connect pilot. Tutor and Radar open from Home. **Tourist:** Discover, Connections and Profile. The Roleplay menu opens Luyện tập (Da Nang quiz and grammar by topic), the directions speaking slice, Directions Roleplay, the cultural landmark journey and Hometown Story. The close button, outside tap and Escape dismiss the menu. |
| Auth form: label above the field, icon at the start, inline green check, terms checkbox, gradient CTA enabled once the form is valid | Onboarding step 1 (C.4) starts without email. Returning learners can continue the local account or enter an email linked in Profile to request a sign-in code (X-01). See Section 8.3 for delivery status. |
| "Welcome!" success screen with a check badge and 3 feature rows | Not used. Onboarding goes straight from step 2 to Home |
| Home (Figma file 4gfregjNxYiakVtWeSTKiD, "Screens & Motion"): floating cards over the place scene: initials avatar + bell; "Chuỗi học" card (streak days · XP); location pill naming the scene on screen; 4 round shortcuts (Roleplay, AI Tutor, Camera, Error map) | Home has no full-width practice buttons. A compact **Tiếp tục · <lesson>** card (next open journey stop, today's minutes toward the 15-minute goal) sits above the streak card (`resumeHtml()` in `components/journey.js`). "Nhiệm vụ hôm nay / Today's mission" appears in the Notifications panel opened from the bell: review open Tutor items, or try the next journey scenario (`todayMission()` in `components/play-menu.js`). The bell also offers the daily review when words are due. The streak row, calendar and the 5-minute review entry follow below. Cards: radius 28, white 92% + blur 10, soft navy shadow |
| Journey path: winding line, numbered nodes, padlocked locked nodes, "Your Progress" summary card | **Landmark journey** (Roleplay → Nhập vai văn hoá): scenarios as stops across Da Nang and Hoi An. A stop opens once the stop before it is completed (T-07) |
| Search bar + filter chips + image cards with a duration badge | Scenario library, searchable and filtered by Địa danh / Ẩm thực & chợ / Đón khách (R-01). The level filter button is not active yet |
| Course details: header card with progress, "Continue Learning" card, expandable unit list | Scenario detail + vocabulary prep list: word, IPA, play button, Vietnamese meaning (R-02) |
| Lesson screen: media header, summary card with tags, soft full-width CTA | Scenario intro: landmark photo, short fact summary, vocab tags, "Start talking" |
| AI chat: bot avatar + white bubble on the left, taupe bubble on the right, suggestion chips, 2×2 quick-start cards, disclaimer line | Roleplay conversation. Mic as the main input in live mode, with the transcript editable before sending and a text field as fallback. Subtitle toggle and "Gợi ý / Help me" (R-09) |
| Profile: 2×2 stat tiles with coloured icon badges; achievements list (earned = green tint, locked = muted) | Profile: stats and achievements, then Settings (language, accent, speech rate, subtitles, place, reminders, install, Sources & licences, reset) and Account (sync status, email, voice consent, sign out) |
| Leaderboard podium | Not used (Won't in PRD §3) |

The references have no screens for **Tutor** or **Radar**. Build them in the same visual language:

- **Tutor card:** the word in large type with its IPA, a "Listen" button, a large record button and a 0–100 word-match score with missing and extra words. The AI explanation appears below when requested. Highlighting a faulty phoneme waits for T-02 (Roadmap).
- **Radar:** a white card holding the chart of current scores, then one row per criterion with its score or an empty value and a "Luyện ngay / Practise this" button (E-05), then session and minute totals. A separate E-04 card shows the latest speaking estimate with the unvalidated label, or how many more eligible attempts are needed.

## C.7 Friendly UX

- Feedback opens with what went well, then gives exactly one thing to fix. Errors are framed as "words to practise", shown in warm `lantern`; green marks success.
- One primary action per screen.
- Recording is always visible as one of four states: idle → listening (pulsing ring) → processing → scored.
- Loading uses skeleton cards. Each empty state names the next step, e.g. empty Tutor queue: "Nothing to fix yet — go have a conversation!"
- Motion is gentle (150–250 ms, ease-out). Milestones get a short lantern-glow celebration. Honour `prefers-reduced-motion`.
- Completed journey stops have a static, theme-coloured halo and soft shadow around the icon. The completion check and text remain visible, and open and locked stops do not receive this halo.
- Touch targets are at least 44px. Text contrast meets WCAG AA. Every icon-only button has an `aria-label` in both languages.
- Illustrations: the owner-drawn line icons in Appendix C.4, showing local subjects (lantern, Dragon Bridge, bowl of mì Quảng, Japanese Covered Bridge). Landmark photos must be licensed, with attribution stored next to the image (`referenceImages` in `assets/data/locations*.js`) and listed on Sources & licences where it is a shared source.
- **Date & time format (02/12/2026):** Every date and time shown or typed anywhere in the product — across both Vietnamese and English UIs and all roles including Admin/Teacher — must use `dd/mm/yyyy` (and 24-hour `dd/mm/yyyy hh:mm`) in Vietnam time (`Asia/Ho_Chi_Minh`). Other display formats such as `YYYY-MM-DD`, `MM/DD/YYYY`, or 12-hour AM/PM are strictly forbidden on screen; ISO-8601 is reserved for internal storage and API/database payloads.
