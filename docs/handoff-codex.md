# Bàn giao cho Codex — tích hợp giáo án phát âm vào app EchoLạc

## Kiểm tra v26 trên Cloudflare ngày 01/12/2026

- `sw.js` trên Cloudflare trả HTTP 200 và chứa `echolac-v26`. `/index.html` trả 307 về `/`. Trang chủ, script và `config.js` có header CSP. Chrome hiện nút cài EchoLạc.
- Ban đầu **Bật nhắc học** bị vô hiệu hóa vì Turnstile trả `110200` và app không lấy được phiên. Hostname Management của widget EchoLac chỉ có tên miền Netlify. Đã thêm `echolac.dlgamer6585.workers.dev` theo quyền chủ dự án cấp. Sau khi tải lại, Chrome cho lưu giờ nhắc và báo đã lưu trên thiết bị.
- Nhắc học #30 trên Chrome/Windows: đặt lịch 15:38 giờ Việt Nam. Nhật ký Notifications của Chrome ghi `Notification displayed` từ tên miền EchoLạc lúc 15:40:13. Sau khi bấm Tắt, giao diện trở về **Bật nhắc học**. Chưa đối chiếu trực tiếp hàng `learning_reminders`, phản hồi cron hoặc giao thông báo trên điện thoại.
- Playwright trên bản Cloudflare ở 390 px, dùng hồ sơ thử cục bộ và tắt đồng bộ: A2 So sánh hơn có quy tắc, 5 ví dụ có ghi nguồn và 5 bài tập. Chọn thủ công từ Camera mở Ngũ Hành Sơn. Không thấy lỗi CSP trong hai luồng này. Tra từ `lantern` trong Gia sư và thêm thành công vào mục Từ của bạn.
- Cục bộ: `npm.cmd run check`, 229 ca `npm.cmd test` và test `dom-actions-target` chạy riêng đều đạt. Lượt Playwright đầu có 34 ca đạt và ca admin thiếu SDK. Chạy lại riêng ca admin với quyền kết nối CDN thì đạt. Chưa xác minh kiểm tra câu bằng dịch vụ thật, đồng bộ từ giữa hai thiết bị hoặc quét Camera ngoài vùng GPS trên điện thoại thật.

> **01/12 (Claude) — CODEX TEST BẢN NÀY: `main` `b92b0b5`, `echolac-v26`, web https://echolac.dlgamer6585.workers.dev/.**
> - **Hosting:** Netlify hết credit ngày 01/12, đã khoá deploy production tới 26/12. echolac.netlify.app vẫn sống nhưng đứng ở v24, không deploy lại được.
>   - Từ giờ web là Cloudflare Workers static assets. Cấu hình ở `wrangler.jsonc`, build bằng `node scripts/build-site.cjs`.
>   - Cloudflare tự build khi push `main`. Có 3 build variables lấy từ Netlify.
>   - Đã kiểm `config.js`, CSP `_headers` và service worker v26 active.
> - **Đã lên ở v24–v26** (spec [feature-prompt-sources.md](feature-prompt-sources.md); PRD §5.7):
>   - Kiểm tra câu: edge fn `grammar-check` (LanguageTool public API, chủ dự án chấp nhận điều khoản phi thương mại). Migration 0014 đã áp; trên prod là 0014a+0014b, nội dung như file.
>   - Ngữ pháp theo chủ đề (CEFR-J + Tatoeba).
>   - Tự thêm từ vào Ôn tập (đồng bộ `srs_cards`).
>   - Nguồn & giấy phép: Hồ sơ → Cài đặt.
>   - Camera: case F không còn từ chối, người học tự xác nhận.
>   - Ảnh Discover: Commons, kèm 4 ảnh chủ dự án cung cấp và chấp nhận rủi ro.
>   - Bài Ngũ Hành Sơn · Ma Nhai: vẫn là fixture, chờ chủ dự án duyệt.
> - **Sửa ở v25–v26:**
>   - Nút "Bật nhắc học" không làm gì. `dom-actions` uỷ quyền từ `document` nên `event.currentTarget` là `document`; nay handler nhận phần tử ở tham số cuối. Test `tests/dom-actions-target.test.cjs` chặn lỗi này quay lại.
>   - PWA không cài được trên Cloudflare: `/index.html` bị 307 sang `/`, precache từ chối response redirect. Nay precache `/`.
> - **Cần test** (checklist [test-checklist.md](test-checklist.md); ưu tiên trên điện thoại thật):
>   - Nhắc học #30: bật → cho phép → chờ cron 5 phút → nhận thông báo → tắt. Kiểm `learning_reminders` có dòng mới.
>   - Kiểm tra câu với tài khoản người lớn đã xác minh: "She go to school yesterday." → gạch "go", gợi ý "went".
>   - Ngữ pháp A2 → so sánh hơn.
>   - Thêm từ ở máy A, thấy ở máy B.
>   - Camera ngoài vùng GPS.
>   - Toàn app sau CSP (#31).
> - **Không áp `0011_reviewed_adult.sql`.** Không deploy lên Netlify. Commit chỉ khi chủ dự án giao; quét key trước khi commit.

> **30/11 tối (Claude điều phối) — bản `echolac-v21`.** (A) Ôn tập 5 phút đồng bộ `srs_cards` khi có phiên cloud: ghi qua hàng đợi `queueUpsert`, kéo về trong `pullOnSignIn`; mỗi thẻ bản có `reviewedAt` mới hơn thắng, hoà giữ bản trên máy; dòng từ server được kiểm tra trước khi gộp (`data/pron-review.js`). `item_id` = `word:<từ>`, `fsrs_state` = `{repetitions, ease, interval, lastDay, dueDay, reviewedAt}`, `due` = 00:00 giờ VN của `dueDay`. Không cần migration. Chưa thử với Supabase thật. (B1) Đã xoá bộ chấm phát âm trên máy: `lib/pron/engine.js`, `lib/pron/ctc.js`, `lib/pron-worker.js`, hằng số model wav2vec2; `pronAudible` chuyển sang `lib/pron/score.js`; whisper-tiny vẫn giữ. (B2) `.gitattributes` đặt `content/pronunciation/**` về LF, test đọc bỏ CR; đạt trên bản clone sạch. (B3) CSP không còn `'unsafe-inline'` (bỏ `script-src-attr` và ở `style-src`): markup dùng `data-click`/`data-input`/`data-change`/`data-submit`/`data-keydown`/`data-error` + `data-arg(s)` và `data-style`, xử lý trong `lib/dom-actions.js` (chỉ gọi hàm `function` của app, từ chối hàm native); CSS sinh ra (theme, mặt nạ icon) dùng `domSheet()` (adoptedStyleSheets; Safari < 16.4 giữ theme mặc định, không có mặt nạ icon). `tests/build.test.cjs` chặn `on*=`/`style=` và tên hàm không khai báo bằng `function`; Playwright đánh trượt khi Console có lỗi CSP. (C) Lời nhắc tải 65 MB trong AI Talk: **chủ dự án huỷ ngày 30/11**, thay đổi đã hoàn tác, không commit. (D) Đề xuất ước lượng CEFR: [cefr-estimate-options.md](cefr-estimate-options.md), chưa làm. **Còn lại:** thử trên điện thoại thật mọi nút/form sau đợt đổi CSP (đặc biệt Kết nối, mã OTP, ô ngày sinh, cài đặt giọng), đồng bộ `srs_cards` với hai thiết bị cùng tài khoản.

**Điểm tiếp tục sau khi cập nhật tài liệu ngày 30/11/2026.** Dùng [PRD §8.3](../EchoLac_PRD.md#current-prototype-status) để xem hiện trạng, [README](../README.md) để dựng môi trường và [checklist](test-checklist.md) để ghi kết quả. Mốc bàn giao buổi chiều bên dưới thay thế các mục chờ cấu hình Gmail, VAPID và xóa `env-check` trong các ghi chú trước đó. Việc tiếp theo là xác nhận nhận OTP, cron trả HTTP 200 sau `1ee09d9` và push đến PWA thật. Kiểm tra mã tại `1ee09d9` đạt 191/191 test tự động.

> **30/11 chiều (Claude):** chủ dự án đã làm xong Gmail SMTP, VAPID secrets, Vault `echolac_reminder_service_role`, xoá env-check, thu hồi token sbp_. Cron `echolac-learning-reminders` (0013, 5 phút) chạy; bị 403 vì SUPABASE_SERVICE_ROLE_KEY trong runtime khác JWT legacy → sửa `jwtRole()` (commit 1ee09d9, reminders v5). CẦN KIỂM: `select status_code, content from net._http_response order by created desc limit 3` phải ra 200 `{claimed,sent}`. Admin `dlgamer6585@gmail.com` có role admin + 1 TOTP đã xác minh; TOTP đã chuyển "Verify enabled".

## Kiểm tra tiếp ngày 30/11/2026 — `main` `ff7a5ee`

- **Bản công khai.** Kiểm tra chỉ đọc lúc 02:33 ICT. Trang chủ trả HTTP 200 và tham chiếu script chép lời, luyện nói. Service worker trả HTTP 200 với `echolac-v19`. Trạng thái các migration, Edge Functions và lượt Groq HTTP 200 ở mục Claude bên dưới là ghi nhận từ bàn giao. Lượt kiểm tra này chỉ đọc tài nguyên công khai. [Trang chủ](https://echolac.netlify.app/) · [Service worker](https://echolac.netlify.app/sw.js).
- **Kiểm tra cục bộ.** `npm.cmd run check` đạt và `npm.cmd test` đạt 190/190. Playwright 360 px đạt 8 ca học viên/du khách với mạng ngoài bị chặn. Ca admin vẫn cần SDK CDN nên chưa đạt trong môi trường này. #22 bật/tắt và đồng bộ thời điểm đồng ý hoặc `null` đã đạt với hồ sơ giả lập. #27 mở từ Trang chủ và Nhập vai, #29 mở từ địa danh chọn thủ công. Cả hai hiện đúng đồng hồ 60/30 giây và ẩn gửi khi chưa đủ điều kiện. Bộ kiểm thử #12, #27, #29 dùng mẫu tổng hợp và phản hồi dịch vụ giả lập.
- **Tải khoảng 65 MB ở #9.** Lần đầu bấm micro trong Nhập vai có thể tải Whisper tiny.en q8 và runtime để chép lời trên máy. Khi tải xong, bấm micro lần nữa để mở quyền ghi âm. Yêu cầu tải có thể xuất hiện lại sau khi bộ nhớ đệm bị xóa hoặc khi dùng hồ sơ trình duyệt khác. Trong Playwright, cache còn tệp giả lập được dùng lại. Cache trống nhưng có tên `transformers-cache` bỏ qua thông báo và tải tệp giả lập còn thiếu. Chưa quan sát tải lại toàn bộ với cache đầy đủ trên máy thật. Phụ đề của bong bóng AI đang nhận nội dung vẫn cần kiểm tra trong lúc trả lời. [Luồng micro](../lib/ai-speech.js#L49) · [Kiểm tra tên cache](../lib/asr-device.js#L12) · [Cập nhật phụ đề](../lib/roleplay.js#L90).
- **Điện thoại thật.** Dùng người thử từ 18 tuổi đã được chủ dự án đồng ý cho tham gia, với câu mẫu không chứa thông tin cá nhân. #9 kiểm tra từ chối tải/quyền, tải lạnh và tải ấm, chép lời, sửa chữ trước khi gửi, lỗi AI và phụ đề đang chạy. #11 mở một lỗi đã lưu có tình huống, xem giải thích dạng chữ và mẹo khi AI lỗi. #12 kiểm tra hộp xin đồng ý lần đầu, điểm khớp từ và thử im lặng. Việc đối chiếu điểm với giáo viên còn chờ. #14 kiểm tra cho phép hoặc từ chối camera và đường chọn địa danh thủ công. #22 thu hồi đồng ý và kiểm tra bản ghi tiếp theo chỉ được gửi khi đồng ý lại. #27 và #29 kiểm tra nghe lại, đồng ý từng bản ghi, phản hồi theo lời đã nói và số từ khớp với bài hướng dẫn.
- **Việc của chủ dự án.** #19/#20 kiểm tra cấu hình Gmail SMTP theo checklist, nhận mã 8 số khi gắn email rồi kiểm tra đăng nhập trên thiết bị khác bằng tài khoản thử. Gmail là phương án hiện tại, cấu hình và giao thư còn chờ xác nhận. Xác nhận `env-check` trong Edge Functions và xóa stub theo bàn giao. #30 xác nhận `0012` và `reminders`, cấu hình VAPID, Vault và Cron theo README, rồi thử bật, đổi giờ, nhận đúng thông báo và tắt trên PWA điện thoại. Connect vẫn ở trạng thái “Chưa mở”. [Checklist](test-checklist.md) · [README](../README.md#hoạt-động-nói-và-nhắc-học).
- **Cổng tuổi và tài liệu.** `0007` tự gán `echolac_verified_adult`, nên giá trị này không xác minh tuổi thật. Giữ luồng hiện tại và giới hạn kiểm tra dịch vụ thật ở người thử trưởng thành được chủ dự án duyệt. Đề xuất `0011` ngày 29/11 đã được thay thế bằng quyết định ngày 30/11. README vẫn mô tả SMTP Resend cũ, còn PRD §8.3 ghi trạng thái production ngày 29/11 trước thông tin bàn giao v19.

## TRẠNG THÁI 30/11/2026 (Claude điều phối) — bản `echolac-v19`

- **AI hội thoại chạy thật:** Groq gỡ `llama-3.1-8b-instant` (404). `converse` dùng `openai/gpt-oss-20b` (reasoning low, 1024 token), đã deploy v5; yêu cầu thật từ trình duyệt trên echolac.netlify.app trả 200 (provider groq). Function ghi lý do bỏ provider (không ghi key/nội dung).
- **Đã đảo lại 1 thay đổi của Codex:** Codex chuyển cổng tuổi sang `echolac_adult_reviewed` (không ai có) + migration `0011` thu hồi cờ cũ → sẽ tắt AI và chấm phát âm của mọi người, trái quyết định §1. Đã trả về `echolac_verified_adult`; `0011` không áp, không commit (vẫn nằm trong working tree).
- **Production:** đã áp `0012_learning_reminders`; deploy `converse` v5, `pronounce` v3, `voice-practice` v1, `reminders` v1 (verify_jwt true, đều boot). Advisors: chỉ còn 3 ngoại lệ đã duyệt + INFO "RLS no policy" cho bảng chỉ service_role. `env-check` đã thay bằng stub 404 → **chủ dự án xoá trong dashboard**.
- **4 tính năng:** Kể chuyện (menu Nhập vai + thẻ quê hương Trang chủ), Ôn tập 5 phút (Trang chủ + chuông; chỉ lưu trên máy, **chưa đồng bộ `srs_cards`**), Hướng dẫn viên tập sự (camera/chọn thủ công; bài mẫu dựng từ thông tin của chính địa danh, `guide-scripts.json` có test khớp), Nhắc học (Hồ sơ → Cài đặt; "Chưa mở" tới khi có VAPID + Cron). Kể chuyện chưa ước lượng CEFR (chưa có rubric kiểm định).
- **Lỗi tester đã sửa:** #15 radar, #9 micro/phụ đề AI Talk, #7 bản ghi chỉ đường + chấm Groq, lấy mẫu lại âm thanh ở 16 kHz, #14 camera xin quyền trong cú chạm, #13 ô tra từ điển (Gia sư), #3 thẻ Tiếp tục lên Trang chủ, #24 chọn vai ở đăng ký, #25 nút Cài ứng dụng, #21 đăng xuất mượt, menu Nhập vai bị đóng nếu chạm ngay sau splash.
- **Việc của chủ dự án:** (1) Supabase secrets `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`; bật `pg_cron`, `pg_net`, lưu Vault `echolac_project_url` + `echolac_reminder_service_role` (phải là **legacy service_role JWT** đúng với `SUPABASE_SERVICE_ROLE_KEY`, không phải `sb_secret_`), chạy lệnh `cron.schedule` trong README. (2) Gmail SMTP cho OTP (#19). (3) Xoá function `env-check`. (4) Thử trên điện thoại thật: micro, camera, Web Push.
- Chưa kiểm chứng: thông báo đẩy thật (`npm:web-push` trên Deno chưa gửi thử), micro/camera trên máy thật, độ chính xác chấm.

## Bàn giao Codex → Claude, 29/11/2026

- **Lấy mốc từ workspace `D:\Project`.** Nhánh `main` bắt đầu lượt này ở `308c43b`. Mã bốn tính năng và các sửa lỗi đang nằm trong working tree, gồm cả tệp mới hiện Git chưa theo dõi. Dùng `git status --short` và `git diff` trước khi tiếp tục. Các tệp ngoài phạm vi có sẵn từ trước. Bản Netlify quan sát gần nhất vẫn là `echolac-v16`. Service worker của mã local là `echolac-v18`.
- **Bảy lỗi “CODEX ƯU TIÊN” bên dưới đã xử lý cục bộ.** `data/state.js`, `data/storage.js`, `lib/cloud/client.js` và `lib/tutor.js` xử lý phiên cũ, quyền sở hữu tiến độ, dữ liệu mới hơn từ tab khác và mục Gia sư cũ thiếu mảng. Xóa tiến độ camera từ tab cũ được kiểm thử. Tài khoản mới không nhận token sót lại. Browser smoke gồm hai tab cùng tài khoản và đổi sang tài khoản khác trong cùng trình duyệt.

| Tính năng | Đã có trong mã local | Việc Claude kiểm tra tiếp |
| --- | --- | --- |
| Kể chuyện quê hương 1 phút | Hai điểm vào cùng một hộp thoại từ thẻ quê hương Trang chủ và menu Nhập vai. Có đồng hồ tối đa 60 giây, ghi âm và nghe lại trong bộ nhớ, hoặc bấm giờ tự luyện. Sau khi xác minh tài khoản người lớn và kiểm tra đồng ý, `voice-practice` có thể dùng Groq Whisper và LLM. | Thử micro thật, gửi bản ghi với tài khoản người lớn thử đã duyệt, quota và fallback. Giữ trạng thái chưa đủ dữ liệu để ước lượng CEFR tới khi có rubric được kiểm định. |
| Ôn tập 5 phút mỗi ngày | `data/pron-review.js`, `components/pron-review.js`. Điểm vào ở Trang chủ cạnh lịch học và trong chuông nhiệm vụ khi có từ đến hạn. Tối đa 5 từ từ hàng đợi thật, nghe mẫu, tự đánh giá, lịch SM‑2 lưu riêng từng tài khoản trong trình duyệt. Có Web Locks. | Thử nghe mẫu trên thiết bị thật. Trình duyệt thiếu Web Locks có thể ghi đè nếu lưu đồng thời ở hai tab. Chưa dùng đồng bộ `srs_cards`. |
| Hướng dẫn viên tập sự | Hộp thoại tối đa 30 giây từ kết quả camera trực tiếp, ảnh khớp hoặc nơi do người học xác nhận. Có nút nghe lời mẫu, tự luyện và nhận góp ý khi đủ điều kiện. Đọc mẫu được trả độ khớp từ khi dịch vụ chấm hoạt động. | Thử quét và chọn nơi thủ công trên điện thoại, kiểm tra nghe mẫu và điều kiện chấm. Camera vẫn 5 lớp. Nội dung văn hóa chưa duyệt cần giữ nhãn, không đánh dấu đã xác minh. |
| Nhắc học Web Push | Hồ sơ → Cài đặt có giờ theo múi giờ thiết bị và bật/tắt. Đã thêm `reminders`, service worker và migration `0012_learning_reminders.sql`. Có kiểm tra cron hoạt động và trạng thái “Chưa mở” nếu thiếu cấu hình. | Cấu hình VAPID và Cron theo README. Thử cảnh báo đến thật trên PWA Android/desktop hoặc iPhone đã thêm vào Màn hình chính. Thử đổi giờ, tắt, đăng xuất và đăng ký hết hạn. |

**Đề xuất lịch sử ngày 29/11, đã được thay thế.** Lúc đó `0011_reviewed_adult.sql` được đề xuất để thu hồi cờ tuổi tự động của `0007` và dùng cờ do máy chủ cấp sau khi duyệt. Từ ngày 30/11, đọc mục kiểm tra mới nhất ở đầu tệp cho cổng tuổi, tình trạng production và phần việc còn lại.

**Bằng chứng cục bộ ngày 29/11.** `npm.cmd run check` sạch và `npm.cmd test` đạt 187/187. Playwright 360 px đã mở bài kể từ Trang chủ và menu Nhập vai, xác nhận không có gửi âm thanh khi chưa đủ điều kiện, mở bài hướng dẫn viên từ xác nhận địa danh thủ công và tải được audio mẫu. Hai ca tách tiến độ theo tài khoản và hai tab đã đạt. Agent SRS đã thử hai điểm vào trên Edge 390×844. Kiểm thử dùng service giả lập xác nhận cài giờ, đổi giờ, tắt và thao tác thông báo mở Trang chủ. PostgreSQL cục bộ kiểm tra quyền sở hữu và scheduler, múi giờ, nhận việc một lần, đổi giờ và giữ lượt kế tiếp khi bỏ qua lượt đã quá hạn.

**Sửa ở lượt kiểm tra cuối.** Bài kể hỗ trợ một gợi ý chính và tối đa hai câu sửa thêm có nguyên văn lấy từ bản chép; từ chối câu trích không có trong bản chép hoặc đề xuất trùng. Sửa lỗi nút kể ban đầu không mở hộp thoại; nhánh chọn địa danh thủ công giờ tới được bài hướng dẫn viên, nút nghe mẫu hiện ngay. Mục Web Push xóa trạng thái sẵn sàng cũ khi kiểm tra lại máy chủ thất bại. Chưa xác nhận thông báo đẩy thật, gửi bản ghi thật, OTP hoặc luồng đầu cuối trên production.

**Cách tiếp quản.** Đọc mục này và kiểm tra các tệp mới trong Git, chạy lại `npm.cmd run check`, `npm.cmd test` và Playwright. Tách commit theo phần để tránh cuốn theo tệp làm dở ngoài phạm vi. Chủ dự án giữ quyền duyệt và thực hiện thao tác production. Các phần ghi “chưa sửa” trong nội dung cũ bên dưới là lịch sử trước mốc bàn giao này.

Cập nhật: 27/11/2026. Nhánh làm việc: `main` (đã push tới f7b76a6, đã deploy). Người bàn giao: Claude (Opus 5.5, agent điều phối). Mục 1 là quyết định mới nhất; việc còn lại xem mục 8 "Bàn giao cho Codex 27/11/2026".

**Bản ghi gốc của Claude:** các mốc “xong”, 40/40 và thao tác trên project thật ở mục 1–6
là thông tin tại lúc bàn giao. Kết quả tiếp quản mới nhất của Codex nằm ở **mục 7**;
mục đó thay danh sách việc còn lại của Đợt 0 bên dưới.

Đọc trước: `AGENTS.md` (đặc biệt §2, §3 bảng chọn model 22/11/2026, §5–§8), `EchoLac_PRD.md` §6, §8.2 (bảng "Testing-stage build path"), §9, X-01, `docs/giao-an-phat-am.md`, `docs/handoff-p0-contract.md` (hợp đồng module Đợt 0).

Ánh xạ model cho Codex (AGENTS §3): lập kế hoạch → GPT-6.2 Astra high; xây theo kế hoạch → GPT-6.2 Sol medium; UI → GPT-6.2 Sol medium/xhigh; auth/RLS → GPT-6.2 Sol xhigh; tìm mã → GPT-6 Luna low; test → GPT-6.2 Sol low; kiểm toán bảo mật → GPT-6.2 Astra xhigh; review → GPT-6.2 Sol xhigh (khác model đã viết).

> **CODEX ƯU TIÊN — /code-review high 29/11 trên thay đổi CHƯA COMMIT của Codex (tách tiến độ theo tài khoản):**
>
> **Kiểm lại ngày 30/11:** `ff7a5ee` đã xử lý cả bảy mục. Bản sửa tiếp theo ở máy local xử lý hai trường hợp còn sót: #4 lấy lại mục Gia sư hiện tại theo ID khi nhận điểm và #7 gộp hồ sơ đã lưu với các trường mà tab đang mở thực sự sửa. Hai ca hồi quy đều tái hiện lỗi trước khi sửa và qua sau khi sửa. Cache của bản local là `echolac-v20`.
>
> 1. [Important] lib/cloud/client.js:90 — tài khoản cũ đã có learningId nhưng chưa có cloud-owner mất đồng bộ vĩnh viễn (data/state.js:39 chỉ đặt legacyCloudId khi chưa có learningId). Sửa: cũng đặt legacyCloudId khi chưa có owner và hồ sơ có terms.
> 2. [Important] data/state.js:82 — saveProgressField so với snapshot của tab, nên đặt lại về giá trị lúc tải (vd clearCam → {}) không được ghi; xoá ở tab cũ thất bại. Sửa: so với giá trị trong storage.
> 3. [Important] data/state.js:89 — sau recoverCloudSession, bindLearningOwner giữ key của owner nhưng S vẫn giữ giá trị local → màn hình sai, save() bỏ qua. Sửa: gọi rememberProgress()/nạp lại S sau khi gộp.
> 4. [Có từ trước] tab cũ ghi đè tiến độ của tab khác khi nó thay đổi một field (xp, errors). Sửa: đọc lại và gộp, hoặc nạp lại S khi có sự kiện storage.
> 5. [Có từ trước] client.js:90 — token Supabase cũ không có owner làm tài khoản mới không bao giờ dùng được cloud. Sửa: khi từ chối phiên giữ lại thì signOut local/xoá lt:sb-auth rồi signInAnonymously.
> 6. [Có từ trước] lib/tutor.js:28 — recordPronunciation giả định error.attempts/days luôn có. Sửa: `error.attempts ||= []; error.days ||= [];`.
> 7. [Nit] client.js:108 — xoá legacyCloudId ghi cả S.user của tab này, có thể đè đổi tên ở tab khác. Sửa: đọc lại user từ storage, xoá field, ghi lại.

> **Chẩn đoán 29/11 (Claude, log thật):** (1) Email OTP hỏng vì Resend sandbox từ chối người nhận khác chủ tài khoản (550) → cần nhà gửi khác hoặc tên miền. (2) `pronounce` 503 và `converse` hỏng vì secret `GROQ_API_KEY` KHÔNG có trên Supabase (đã kiểm bằng hàm tạm env-check, giờ trả 404, xoá trong dashboard). (3) Cloudflare Gemma 4 là model suy nghĩ: 180 token cho ra nội dung rỗng; đã sửa `_shared/ai.ts` (maxTokens 1024 cho Cloudflare, commit 231c1ca) nhưng CHƯA deploy lại `converse` (cần gửi đủ 6 file: converse/index.ts, _shared/converse.ts, converse-handler.ts, converse-safety.ts, ai.ts, scenarios.json).
> **Trạng thái 29/11:** main = 06bbd87, web thật echolac-v16. Production đã áp tới 0010; Edge Functions đang chạy: converse, pronounce (Groq Whisper). Chưa commit: thay đổi dở của Codex trong content/progress.js, data/state.js, data/storage.js, lib/cloud/{client,sync}.js, lib/navigation-actions.js, lib/tutor.js và 3 file test. Lưu ý: tests/pronunciation-content.test.cjs hỏng trên bản checkout sạch (content/pronunciation/index.json lưu CRLF), đạt trên thư mục làm việc; không ảnh hưởng web.

## 1. Quyết định đã chốt với chủ dự án (không bàn lại) — cập nhật 27/11/2026

Mục này thay bản 22/11. Nguồn: các phiên trò chuyện 22–27/11 và bộ nhớ của Claude.

**Sản phẩm và chi phí**
- **Sản phẩm chính thức, không demo, không giả lập, không "thử nghiệm" trong app.** Tính năng nào chưa thật thì hiện "Chưa mở" kèm lý do; không dữ liệu mẫu, không điểm bịa.
- **Chỉ dùng gói miễn phí** (Supabase Free, Netlify, Cloudflare, Groq, Resend, Hugging Face). Chạm giới hạn thì báo rõ và giảm chức năng, không sinh phí.
- Giữ **JavaScript tĩnh + PWA** (không chuyển Next.js), ưu tiên điện thoại. Mỗi lần đổi UI phải tăng `VERSION` trong `sw.js`.
- Pháp lý (G2, G3) để cuối, chỉ làm khi chủ dự án ra lệnh.

**Tài khoản và tuổi**
- Mặc định **tài khoản ẩn danh**. **Email + mã OTP qua Resend** (SMTP trong Supabase): gắn email trong Hồ sơ, đăng nhập máy khác ở #signin. OTP 8 số, hết hạn 1 giờ. Người gửi tạm `onboarding@resend.dev` (chỉ tới chủ tài khoản Resend cho tới khi xác minh tên miền).
- **Người dùng thật đều từ 18 tuổi.** Ô "phụ huynh đồng ý" vẫn giữ để chủ dự án test; **không** đánh dấu dưới 18 ở đâu để Supabase hay AI nhận ra. Mọi tài khoản được đánh dấu người lớn (`app_metadata.echolac_verified_adult`, trigger 0007).
- **Bỏ giáo viên và trường.** Thay bằng **admin toàn hệ thống**: `app_metadata.role = 'admin'` (chỉ server đặt) **và** phiên MFA TOTP (aal2); tạo tay trong Supabase dashboard; làm việc **chỉ ở trang admin chạy trên máy** (`admin/`, `npm run admin`, 127.0.0.1, publishable key, không service_role); mọi thao tác qua RPC có `is_admin()` và ghi `admin_audit_log` chỉ-ghi-thêm. supabase-js cho admin lấy từ CDN, ghim phiên bản + SRI.
- 3 ngoại lệ Advisors đã duyệt (ghi trong `docs/supabase-setup.md`): anonymous sign-ins, SECURITY DEFINER cho authenticated, leaked-password (chỉ gói Pro; bù bằng mật khẩu ≥12 ký tự đủ loại + MFA).
- Turnstile: site key đã đặt trên Netlify; **chưa bật captcha trong Supabase** (cần đổi secret; trang admin không tải Turnstile nên bật captcha sẽ khoá đăng nhập admin, phải xử lý trước).

**AI và giọng nói**
- AI hội thoại: **Groq `openai/gpt-oss-20b`** (reasoning_effort low, max_tokens 1024; `llama-3.1-8b-instant` bị Groq gỡ 30/11/2026) trước, **Cloudflare Workers AI** dự phòng, rồi về kịch bản. Không OpenRouter. 40 lượt/người/ngày, 100 lượt/dự án/ngày. Văn bản chứa liên hệ/thông tin cá nhân bị từ chối.
- Nghe: `whisper-tiny.en` trên máy. **Chấm phát âm (đổi 28/11): Groq Whisper `whisper-large-v3-turbo`** qua Edge Function `pronounce`, dùng `GROQ_API_KEY` có sẵn (chủ dự án không dùng Azure vì không có thẻ). Lý do đổi: tester báo model wav2vec2 318 MB trên máy không nhận âm thanh. Chấm ở mức từ (so bản ghi với câu mẫu: đúng, sai, thiếu, thừa), không chấm từng âm vị. Âm thanh rời máy chỉ khi người dùng đồng ý, không lưu. Quota 30 lượt/người/ngày, 150/dự án/ngày (migration 0010). Không bịa điểm. Âm mẫu: **Kokoro tạo sẵn** (giáo án + câu cố định), thiếu thì dùng giọng trình duyệt. **Không lưu audio.**

**Giao diện**
- Học viên: Học | Nhập vai | Kết nối | Hồ sơ. Nút Nhập vai mở menu trượt lên (Luyện tập, Luyện nói, Nhập vai văn hoá). Bản đồ lỗi bỏ khỏi thanh dưới, mở từ Trang chủ, có nút quay lại. Nhiệm vụ hôm nay nằm trong chuông. Ngày sinh dd/mm/yyyy. Hồ sơ: khung thống kê kiểu C, không màu/emoji kiểu AI.
- **Du khách: giao diện luôn tiếng Anh**, thanh dưới Khám phá | Kết nối | Hồ sơ.
- Kết nối: chỉ **buổi nhóm có admin giám sát** tại điểm đã duyệt; tắt gặp 1-1; công tắc `ECHOLAC_CONNECT_PILOT_OPEN` đang đóng; `connect-request`/`connect-respond` chưa deploy; du khách chưa có cách xác minh.

**Quy trình**
- **LUẬT:** không token/key nào được nằm trong file commit. Quét diff đã stage trước mọi commit (sbp_, gsk_, sk-ant-, re_, JWT, sb_secret_).
- Commit/push/deploy khi chủ dự án yêu cầu; migration production được phép theo chỉ thị "tự làm hết". Connector Supabase từ chối DROP → dùng ALTER POLICY / bản không DROP.
- Netlify **không** tự build khi push: deploy bằng `git archive main` ra thư mục tạm rồi chạy lệnh từ công cụ Netlify `deploy-site`.
- Không dùng Fable (thay bằng Opus). Tiết kiệm token. Claude chạm ~45% giới hạn tuần thì chuyển việc cho Codex qua file này.

## 2. Khoá và môi trường

- `.env.local` (git bỏ qua) đã có `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` (khoá publishable — công khai theo thiết kế) và `MAPTILER_KEY` (khoá trình duyệt, chưa dùng; chủ dự án cần giới hạn Allowed HTTP origins trên MapTiler). Không chép giá trị vào tài liệu, commit, log.
- `scripts/env.cjs` đọc env/.env.local/.env, chấp nhận tên `NEXT_PUBLIC_*`, **từ chối** khoá `sb_secret_`/`service_role`. `build-site.cjs` sinh `dist/config.js` (`window.ECHOLAC_CONFIG`); `serve.cjs` trả `/config.js` từ bộ nhớ. Netlify đã đặt (27/11) `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `TURNSTILE_SITE_KEY`.
- Trước PR: quét `sk-ant-`, `sb_secret_`, `service_role`, `Bearer `, `AZURE`.

## 3. Trạng thái Đợt 0 (hạ tầng)

| Module | Trạng thái | Tệp |
|---|---|---|
| A. Bộ sinh giáo án | **Xong** (test đạt) | `tools/pronunciation/**` (`fetch_data.py`, `build_pron.py --reviewed-by/--reviewed-at`, `AUTHORING.md`), `.gitignore`, test review-state |
| A4. Ghi nhận duyệt | **Xong** 22/11/2026 theo xác nhận của chủ dự án: 20/20 bài `verified: true`, `reviewedBy: "Giáo viên A"` | content/pronunciation, docs/giao-an-phat-am.md |
| B. Supabase schema + RLS | **Xong và đã chạy trên project thật** 22/11/2026: migration thành công; `rls_check.sql` ra `RLS check passed`; 5 bảng bật RLS, 20 policy, không còn user thử. Đã bật Anonymous Sign-ins. Thử thật từ app local: phiên ẩn danh tạo được, hồ sơ đồng bộ lên, hàng đợi rỗng, chỉ thấy 1 hàng của mình | `supabase/migrations/0001_init.sql`, `supabase/tests/rls_check.sql`, `docs/supabase-setup.md` |
| C. Client + đồng bộ | **Xong** (5 test) | `lib/cloud/{config,client,sync}.js`, `tests/cloud.test.cjs`; supabase-js 2.119.0 UMD + SRI |
| D. Giao diện đăng ký ẩn danh | **Xong** (chưa thử trên trình duyệt thật): bỏ Gmail/Google/mã lớp; `signin` = "Tiếp tục trên máy này"; thẻ Tài khoản trong Hồ sơ (trạng thái đồng bộ, cảnh báo đổi máy, công tắc `S.user.voiceConsentAt`, đăng xuất xoá dữ liệu máy); `cloudSignOut()` trong `lib/cloud/client.js`. Chưa có test riêng cho UI này | `pages/signup.js`, `signin.js`, `auth-actions.js`, `profile.js`, `components/auth.js` |
| E. PWA | **Xong** (chưa thử trên trình duyệt thật) | `manifest.webmanifest`, `sw.js`, `lib/pwa.js`, `assets/icons/pwa-*.png` |
| F. Build/config/CSP | **Xong** (3 test) | `scripts/env.cjs`, `site.cjs`, `build-site.cjs`, `serve.cjs`, `tests/build.test.cjs` |
| Tích hợp | **Xong** | `index.html` (config.js, cloud, pwa, manifest), `scripts/check.cjs` + `scripts/project.cjs` (bỏ qua config.js sinh ra), `package.json` (4 file test) |
| PRD | **Xong** | X-01 ẩn danh, X-05 Won't, §8.2 bảng build giai đoạn thử nghiệm, §9 audio/đồng ý, §6 điểm tham khảo, §12 rủi ro ZeroGPU, §14 câu 19 |

Kiểm tra cuối cùng đã chạy: `npm run check` đạt; `npm test` **40/40** (sau khi B và D xong).

### Việc còn lại để đóng Đợt 0
1. Thêm test cho luồng D (signup không email, đăng xuất xoá `lt:`, công tắc đồng ý) vào `tests/app.test.cjs`.
2. **Kiểm toán bảo mật** (Astra xhigh): RLS (2 user ẩn danh không đọc được nhau), CSP (không mở thừa), không lộ khoá, consent, giới hạn tạo tài khoản ẩn danh (khuyến nghị bật CAPTCHA/rate limit trong Supabase).
3. **Review** (Sol xhigh) bởi model khác người viết.
4. README: thêm mục chạy local với `.env.local`, Supabase setup, PWA, giới hạn.
5. Việc chủ dự án tự làm: đặt 2 env trên Netlify; bật CAPTCHA (cần tạo tài khoản hCaptcha/Turnstile) hoặc giữ rate limit mặc định; giới hạn origin cho khoá MapTiler; thử trên điện thoại. (Migration, rls_check, Anonymous Sign-ins, A4 đã xong.)
6. Tạo PR Đợt 0 (chỉ khi chủ dự án bảo).

## 4. Đợt 1 — lộ trình phát âm (chưa bắt đầu)

Phân công: mỗi module một agent nhỏ (agent lớn từng bị treo).
1. **Audio mẫu** `tools/pronunciation/render_audio`: Kokoro-82M (Python `kokoro` hoặc `kokoro-js`), ≥3 giọng en-US + ≥1 en-GB, bản 0.8× cho A1–A2, mp3/m4a phát được trên iOS + Android, `assets/audio/pron/manifest.json`, credits Kokoro, báo tổng dung lượng.
2. **Model + Space**: `tools/pronunciation/hf/` (script upload bản sao model, giữ LICENSE/NOTICE Apache-2.0, ghim revision); `tools/pronunciation/space/` (Gradio + `@spaces.GPU(duration ngắn)`, PyTorch `facebook/wav2vec2-lv-60-espeak-cv-ft`, nhận ≤6 s 16 kHz, trả token âm vị + posterior, không log audio, báo lỗi hết hạn mức). Tài khoản free ZeroGPU: ~5 phút GPU/ngày, khách 2 phút/ngày.
3. **Lõi chấm (hàm thuần + test)**: `lib/pron/content.js` (fetch JSON), `record.js` (MediaRecorder→16 kHz mono, ≤6 s, rms), `align.js` (chuẩn hoá theo `content/pronunciation/tokens.json` + Levenshtein trọng số), `classify.js` (expectedErrors trước, rồi thứ tự ưu tiên PRD §6), `score.js` (0–100, reference_score, lowConfidence→nói lại), `prosody.js` (cao độ cuối câu, trọng âm), `engines/local.js` (transformers.js ghim+SRI, kiểm khả năng máy, bắt lỗi OOM), `engines/remote.js` (`@gradio/client` ghim, chỉ khi có `voiceConsentAt`), `scoreAttempt.js`. Hằng số: PRON_THRESHOLD 60, TUTOR_WEIGHT 0.3, mastery ≥80 hai ngày (Asia/Ho_Chi_Minh).
4. **Màn hình** (UI): lộ trình 20 bài trong tab Tutor (khoá theo cấp + "Thử sức"), trang bài `#pron/Uxx` (vì sao → cách phát âm → nghe phân biệt HVPT 10 lượt ≥3 giọng → luyện từ/câu → lỗi thường gặp → chuỗi luyện → tự kiểm tra), kết quả tô âm sai (T-02), hộp xin phép gửi giọng nói, Hồ sơ (cấp, giọng, đồng ý). Đủ trạng thái; vi/en; 360 px; aria-live; token theme. Cập nhật số view trong `tests/app.test.cjs`.
5. **Tích hợp học**: mục lỗi (R-10) từ điểm <60 nhóm tin cậy cao/trung bình; radar Pronunciation từ dữ liệu thật theo 6 nhóm (E-03); ts-fsrs (T-06); đồng bộ qua `lib/cloud/sync.js` (bảng `attempts`, `unit_progress`, `error_items`, `srs_cards`).
Nghiệm thu: check/test đạt; chủ dự án thử 1 Android + 1 iPhone + 1 máy tính (ghi engine, thời gian tải/chấm); U01 và U03 đọc đúng/sai kiểu người Việt bắt đúng mã lỗi; không lưu audio.

## 5. Đợt 2 — Roleplay (chưa bắt đầu)

`lib/asr/whisper.js` (whisper-tiny.en q8, máy yếu cho gõ phím) → so câu kịch bản → chấm từng từ qua `scoreAttempt` → R-10. Quy tắc chồng lấn PRD §6 (-s/-ed: thiếu trong bản chép = ngữ pháp; có trong bản chép mà thiếu âm = `s_ed_ending`). ASR kém tin cậy → "Mình chưa nghe rõ", không chấm.

## 6. Rủi ro đã biết

- ZeroGPU free dễ hết hạn mức; endpoint công khai.
- Model chấm 197–318 MB: phần lớn điện thoại không chạy trên máy được.
- iOS có thể xoá dữ liệu web sau 7 ngày không dùng → PWA + đồng bộ Supabase.
- Supabase free tạm dừng sau ~1 tuần không dùng.
- Độ tin cậy phát hiện từng mã lỗi chưa được đo trên học sinh thật (PRD §14 Q17).

## 7. Kết quả tiếp quản Codex — 22/11/2026

**Đã hoàn tất phần mã và kiểm chứng local; Đợt 0 chưa được nghiệm thu trên dịch vụ/thiết bị thật.**

- Auth/cloud: kiểm tra tuổi theo ngày sinh, yêu cầu đồng ý người giám hộ, bảo toàn dữ liệu local
  khi offline, chỉ đồng bộ tài khoản thật đã đồng ý (không đồng bộ `?demo`). Hàng đợi gắn với
  tài khoản; gom các yêu cầu tạo phiên đồng thời; chặn thao tác sau đăng xuất và từ tab mất
  liên kết. Thu hồi đồng ý giọng nói có bản ghi riêng để tab cũ không tự cấp lại. Trạng thái
  đồng bộ cần xác nhận hồ sơ thành công. Thay đổi nơi/giọng đọc được đưa vào đồng bộ;
  cấu hình công khai được tải lại khi kết nối phục hồi sau một lượt mở offline.
- PWA: nạp sẵn HTML/script/CSS/icon/logo qua `pwa-shell.json` do build/server sinh. Không
  cache `config.js` dù có query, API, nguồn khác origin, POST, range hoặc phản hồi chuyển
  hướng. Chỉ đọc cache của EchoLạc và xoá cache cũ có tiền tố của app. Model/ảnh lớn tải
  theo nhu cầu, không bảo đảm offline nếu chưa tải.
- Build/CSP: từ chối sai loại khoá và URL chứa thông tin đăng nhập; lỗi cấu hình không
  in giá trị; thứ tự ưu tiên env vẫn đúng khi dùng alias. Chỉ dọn `dist/` đã đánh dấu sở hữu
  hoặc đầu ra ngoài dự án còn trống. CSP chặn inline script/eval, chỉ cho inline event
  attributes và đúng đường dẫn thư viện CDN. Chưa mở quyền HF/WASM của Đợt 1.
- SQL: thêm `supabase/migrations/0002_table_privileges.sql`, thu hồi quyền thừa rồi chỉ
  cấp CRUD. `rls_check.sql` mở rộng sang cả 5 bảng, kiểm tra quyền thực tế và hai danh tính.
- README, PRD §8.3/Connectivity/C.4 và hướng dẫn Supabase đã được đối chiếu; giữ mã yêu cầu
  và phân biệt dữ liệu demo, mã đã có và dịch vụ đã được kiểm chứng.

### Bằng chứng hiện tại

- `npm.cmd run check`: đạt, 76 script và 25 stylesheet.
- `npm.cmd test`: **76/76 đạt**, gồm build thật vào thư mục tạm và HTTP local; auth/cloud
  dùng Supabase giả lập; service worker dùng môi trường giả lập, không phải trình duyệt.
- Kiểm toán bảo mật độc lập: GPT-6.2 Astra xhigh; phần auth/cloud do GPT-6.2 Sol xhigh sửa.
  Review độc lập build/PWA do GPT-6.2 Sol xhigh thực hiện; các sửa cuối đã có kiểm thử hồi quy.
- PostgreSQL 17.5 nhúng qua PGlite 0.3.14 trong bộ nhớ: kiểm tra mở rộng thất bại đúng vì
  quyền TRUNCATE trong mô phỏng project cũ trước 0002; sau 0002 trả `RLS check passed`.
  Hai danh tính cách ly trên cả 5 bảng, không còn user thử sau rollback. **Đây là kết quả
  local, không phải chạy lại trên project Supabase thật.**
- Kiểm toán quét 348 tệp văn bản thuộc phạm vi source/public: không phát hiện các mẫu bí
  mật đã kiểm tra; hai thư viện CDN khớp SHA-384. Không in giá trị `.env.local`.

### Còn lại trước nghiệm thu

1. Chủ dự án áp dụng **0002** vào project đã chạy 0001 rồi chạy lại `rls_check.sql` mới.
   Không chạy lại 0001. Hướng dẫn: `docs/supabase-setup.md`.
2. Đặt hai biến công khai trên Netlify khi chuẩn bị triển khai; rà giới hạn đăng ký ẩn danh
   và origin MapTiler nếu dùng khoá đó. Frontend **chưa tích hợp CAPTCHA/token**: không
   bật bắt buộc CAPTCHA trước khi tích hợp và thử tương thích.
3. Thử đăng ký/đồng bộ/đăng xuất, consent, cài PWA và offline trên Android + iPhone + máy tính;
   vi/en và 360 px. Công cụ điều khiển trình duyệt trong lượt này đã dừng do không xác định
   được URL hiện tại đủ chắc chắn; không có kết quả kiểm tra trực quan để thay bước này.

Chưa commit, push, tạo PR, deploy hay triển khai Đợt 1/Đợt 2. Không thay đổi dịch vụ thật.

## 8. Bản thật miễn phí: trạng thái 26/11/2026

- Prompt đã duyệt: `docs/real-launch-prompt.md`. Giai đoạn 0 xong: `docs/real-launch-inventory.md` (16 dòng).
- Đã kết nối ở tài khoản Claude: Supabase, Netlify, Cloudflare (connector claude.ai), Playwright MCP. Mở phiên mới để nạp công cụ của chúng.
- Việc tiếp theo: giai đoạn 1 trên project Supabase thử nghiệm. Còn chờ chủ dự án: tài khoản Resend, chọn nhà cung cấp AI (G1), pháp lý và nhà trường (G2, G3).
- Local Guide Connect hiện là mô phỏng trên máy (docs/connect-plan.md); chưa dùng với người thật.
- Chưa commit. Thay đổi trong phiên 22–26/11 nằm ở working tree của nhánh `feat/pronunciation-app`.

### Cập nhật 26/11/2026 (chiều)
- Production Supabase "EchoLac" (mwzkkiavjqdbdfppvmaz): đã áp 0002, 0003 (bản không DROP, xem 0003_connect.sql), 0003b (revoke delete profiles), 0004. Edge Function `converse` v1 đã deploy (verify_jwt). Secret đã có: CLOUDFLARE_AI_TOKEN, CLOUDFLARE_ACCOUNT_ID. Chưa có GROQ_API_KEY.
- Connector Supabase tự từ chối migration có DROP: khi áp lên project đang chạy, bỏ DROP cho đối tượng chưa tồn tại.
- Xong trên máy (119/119 test): Turnstile (chưa đặt site key trên Netlify), AI hội thoại, nhận giọng nói whisper trên máy, Connect thật (không còn mock/?demo), trang #school, Edge Functions connect-request/connect-respond (CHƯA deploy, đang chờ review Sonnet).
- Turnstile widget "EchoLac" đã tạo (site key 0x4AAAAAAGTnWg_jl0OChOuV, công khai); secret phải rotate trước khi dán vào Supabase Auth.
- Còn lại: review + deploy connect functions; giai đoạn 5b/5c (chấm phát âm wav2vec2, âm mẫu Kokoro); giai đoạn 6 (Playwright, kiểm toán); cuối cùng: email/Resend, pháp lý, deploy thí điểm.

### Cập nhật 26/11/2026 (tối)
- Production: đã áp thêm 0005_connect_hardening. Bảng migration trên Supabase: 0002, 0003 (bản không DROP), 0003b, 0004, 0005.
- connect-request / connect-respond: viết xong, test đạt, review đã sửa; CỐ Ý CHƯA DEPLOY vì du khách chưa xác minh được (cần phần email). Deploy cùng đợt email.
- UI: Hồ sơ dùng khung thống kê kiểu C (nền navy, chữ kem); thanh dưới học sinh = Học | Nhập vai | Kết nối | Hồ sơ (Gia sư, Bản đồ lỗi mở từ Trang chủ, có nút quay lại); sw.js = echolac-v9.
- Đang chạy: giai đoạn 5b (chấm phát âm wav2vec2 trên máy). Sau đó: 5c (âm mẫu Kokoro), giai đoạn 6 (Playwright smoke + kiểm toán bảo mật Opus xhigh chỉ đọc), rồi phần email/pháp lý/deploy theo lệnh chủ dự án.

### Bàn giao cho Codex 27/11/2026 (Claude hết giới hạn 5 giờ)
Trạng thái: `npm.cmd run check` sạch, `npm.cmd test` 147/147. `main` đã deploy tới commit 7a93c04 (Netlify KHÔNG tự build từ GitHub: deploy bằng `git archive main | tar -x -C <thư mục tạm>` rồi chạy lệnh từ công cụ Netlify `deploy-site` trong thư mục đó). Netlify env đã có SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, TURNSTILE_SITE_KEY. Supabase production đã áp tới 0007.

Chưa commit (đều nằm trong working tree):
- 5c giọng Kokoro: `lib/line-audio.js`, `assets/audio/lines/` (1.200 mp3, 17 MB), `scripts/list-fixed-lines.cjs`, `scripts/render-lines.py`, `tests/line-audio.test.cjs`. Xong, test đạt.
- Admin thay giáo viên: `supabase/migrations/0008_admin.sql`, `admin/`, `scripts/admin-serve.cjs`, `tests/admin.test.cjs`, bỏ `pages/school.js`, sửa connect/router/profile. Xong, test đạt, Claude tự review, ĐÃ ÁP production 27/11 và thử thật (xem "CẬP NHẬT 27/11" bên dưới). Review độc lập Sonnet XONG 28/11: không có Critical/High. Đã sửa: 0009_admin_hardening (ĐÃ ÁP production; phiên admin tối đa 12 giờ, kiểm tra level/age_group/capacity 1–50/ngày ≤ 1 năm, lỗi 22023), rls_check + PGlite ALL GOOD, README admin bước 4–5. Còn lại (chủ dự án làm trong dashboard): sau khi đăng ký TOTP, chuyển Authentication → Multi-Factor → TOTP sang "Verify enabled" để chặn đăng ký mã thứ hai (Medium). Trang admin đã hỗ trợ Turnstile (28/11): khi có TURNSTILE_SITE_KEY, CSP mở thêm đúng challenges.cloudflare.com và đăng nhập gửi captchaToken (test trong tests/admin.test.cjs). Để BẬT captcha (chủ dự án làm): (1) Cloudflare Turnstile → widget → Rotate secret; Hostnames có echolac.netlify.app và 127.0.0.1; (2) Supabase → Authentication → Attack Protection → bật Captcha, provider Turnstile, dán secret mới; (3) thử đăng ký ẩn danh trên web và đăng nhập admin. Email OTP: chưa thử gửi thật (cần email chủ tài khoản Resend); muốn gửi cho người khác phải xác minh tên miền riêng trong Resend (tên miền tốn phí, chủ dự án quyết định). Chấp nhận: nhật ký admin chỉ-ghi-thêm ở mức trigger (owner vẫn tắt được trigger); policy admin_select trên audit_log/ai_project_usage không có grant nên vô hại.
(Ba dòng này đã được commit trong f7b76a6; không còn là "chưa commit".)
- Email OTP: XONG (27/11, Claude). `lib/cloud/email.js`, `components/email-otp.js`, nối vào Hồ sơ và #signin; `tests/email-otp.test.cjs` (5 test); README có mục "Email và mã một lần". Toàn bộ 152/152. Chưa thử gửi email thật. → Bỏ qua bước 3 bên dưới.

CẬP NHẬT 27/11 (Claude): 0008 ĐÃ ÁP lên production (connector nhận cả dòng drop not null). Đã thử thật: vai học viên và vai giả claim admin+aal2 (không có phiên MFA) đều bị từ chối ở admin_audit_log, group_sessions, admin_set_learner, admin_create_session, insert audit, tự xác minh; publishable key không đăng nhập: 401/42501 ở mọi bảng và RPC admin. Advisors chỉ còn 3 ngoại lệ đã duyệt. Review độc lập bằng model khác vẫn NÊN làm (bước 1, chỉ đọc). Lưu ý: sau 0008 người không phải admin không đọc được group_sessions; khi mở Kết nối cần thêm RPC kiểu safe_sessions cho du khách xem buổi nhóm.
→ Bước 2 và 3 bên dưới đã xong. Bước 4 cũng xong: commit f7b76a6 (5c + admin + email) đã push main và deploy; web thật echolac-v14, /admin/index.html trả 404, quét secret 0 kết quả. Còn lại: bước 1 (review độc lập), 5 (Playwright), 6 (hướng dẫn admin).
→ Bước 5 XONG (27/11): `playwright.config.js`, `e2e/smoke.spec.js`, `npm run test:e2e`, 4/4 đạt trên Chromium 360 px (đăng ký, học viên 4 tab + menu nhập vai + hồ sơ, du khách tiếng Anh 3 tab, trang admin CSP + chỉ có form đăng nhập + /admin/index.html 404 trên site). Test chạy với cloud tắt (config.js stub) nên không tạo tài khoản thật. Chưa có test luồng email OTP và AI thật trên trình duyệt.

Việc còn lại, theo thứ tự:
1. Review 0008 + admin/ (GPT-6.2 Astra xhigh, chỉ đọc; khác model đã viết). Tiêu chí: admin = app_metadata.role='admin' VÀ aal2; is_admin() SECURITY DEFINER search_path ''; mọi bảng/RPC admin từ chối anon, học viên, du khách, admin chưa aal2 kể cả gọi REST trực tiếp; admin_audit_log chỉ ghi thêm; không service_role trong trình duyệt; admin không lọt vào dist/. Sửa lỗi Critical/High.
2. Áp 0008 lên production (project mwzkkiavjqdbdfppvmaz). Connector Supabase từ chối DROP: dòng `alter column school_id drop not null` có thể phải chạy riêng trong SQL Editor. Sau đó chạy `supabase/tests/rls_check.sql`, thử bằng publishable key với tài khoản ẩn danh (phải bị từ chối), chạy Security Advisors; 3 ngoại lệ đã được chủ dự án duyệt (anonymous sign-ins, SECURITY DEFINER cho authenticated, leaked-password chỉ có ở gói Pro), các cảnh báo khác phải sửa.
3. Hoàn tất email OTP (GPT-6.2 Sol xhigh, vì là xác thực). Dashboard đã cấu hình: SMTP Resend (người gửi tạm onboarding@resend.dev, chỉ gửi tới chủ tài khoản Resend cho tới khi xác minh tên miền), mẫu Magic link / Confirm sign up / Change email address gửi `{{ .Token }}`, OTP dài 8 số, hết hạn 3600 s, mật khẩu tối thiểu 12 ký tự gồm chữ thường, hoa, số, ký hiệu. Luồng: gắn email cho tài khoản ẩn danh trong Hồ sơ (`updateUser({email})` → `verifyOtp` type `email_change`); đăng nhập máy khác (`signInWithOtp({email, options:{shouldCreateUser:false, captchaToken}})` → `verifyOtp` type `email`, rồi kéo hồ sơ). Ô mã nhận 6–10 số, gửi lại sau 60 s, báo lỗi rõ (sai/hết hạn mã, 429, mất mạng). Không log email/mã. Có test.
4. Tăng `VERSION` trong sw.js, quét secret (sbp_, gsk_, sk-ant-, JWT, sb_secret_) trên diff đã stage, commit, merge vào main, push, deploy như trên. LUẬT của chủ dự án: không token/key nào được nằm trong file commit.
5. Giai đoạn 6: Playwright smoke test ở 360 px cho học viên, du khách và trang admin (đã có skill `playwright-cli`; được phép thêm devDependency `@playwright/test`).
6. Hướng dẫn chủ dự án: tạo tài khoản admin trong Supabase (Add user, auto-confirm), nâng quyền bằng SQL trong README, chạy `npm.cmd run admin`, đăng ký TOTP.
Sau đó: bỏ `'unsafe-inline'` khỏi CSP; deploy connect-request/connect-respond và mở `ECHOLAC_CONNECT_PILOT_OPEN` khi chủ dự án đồng ý; xác minh tên miền cho Resend.

### Cập nhật 26/11/2026 (khuya)
- Xong 5b (chấm phát âm trên máy). Giao diện du khách luôn tiếng Anh (`uiLang()` trong lib/helpers.js). sw.js = echolac-v11.
- Production: đã áp 0006_ai_privacy (trần 100 lượt AI/ngày toàn dự án, `ai_project_quota_take`, hàm cũ `ai_quota_take` trả null) và 0006_audit_fixes (khoá display_name sau xác minh, CHECK chặn số điện thoại/@/link, đã VALIDATE; `own_delete` = false). converse = v2.
- converse chỉ trả lời tài khoản có `app_metadata.echolac_verified_adult = true` (do server đặt). Chủ dự án xác nhận người dùng thật đều từ 18 tuổi; ô phụ huynh đồng ý vẫn giữ để test, không có cờ dưới 18 nào trên server; migration 0007_adults_only (đã áp) có trigger trên auth.users đặt cờ cho mọi tài khoản mới và đã đánh dấu 4 tài khoản cũ. PRD §9 đã ghi.
- Netlify: đã có TURNSTILE_SITE_KEY. Chủ dự án còn phải đổi secret Turnstile rồi bật captcha trong Supabase Auth; chỉ bật sau khi bản có lib/cloud/captcha.js lên main.
- Connect: công tắc `ECHOLAC_CONNECT_PILOT_OPEN` (mặc định đóng → 403 pilot-closed; vẫn cho từ chối/huỷ). Test 140/140.

### 28/11/2026 — chấm phát âm bằng Groq Whisper
- Tester báo bộ chấm wav2vec2 trên máy không nhận âm thanh; chủ dự án chọn Groq Whisper (`whisper-large-v3-turbo`, `GROQ_API_KEY` có sẵn) qua Edge Function `pronounce`, không dùng Azure. Chấm mức từ (căn chỉnh bản chép với câu mẫu), không có điểm âm vị. Client: `lib/pron/cloud.js` (WAV 16 kHz, gọi function, đổi kết quả), `lib/pron/ui.js` (hỏi đồng ý một lần qua `setVoiceConsent`, bỏ bước tải 318 MB). Engine cũ còn file nhưng không được gọi.
- Migration `0010_pron_quota.sql` (`pron_quota_take`, 30/tài khoản, 150/dự án mỗi ngày UTC) **chưa áp**; function **chưa deploy**; chưa gọi Groq thật từ function. Test `tests/pronounce.test.cjs`; sw.js = echolac-v16.

## Lát cắt Ma Nhai — trạng thái agent (30/11)
- Backend: FIXTURE READY (tests/fixtures/landmark-learning.fixture.json, bật bằng ECHOLAC_LANDMARK_FIXTURE=1 npm.cmd start; lib/landmark-schema.js, data/landmark-catalog.js đã có).
- Backend xong: schema (`lib/landmark-schema.js`), adapter (`data/landmark-catalog.js`: loadCatalog, getLandmark, getLesson, lessonFor, publishedLevels, listLandmarks, catalogIsFixture), tiến độ (`data/landmark-progress.js` + khóa `landmark-learning` trong `data/storage.js`), catalog public rỗng `assets/data/landmark-learning.v1.json`, fixture `tests/fixtures/*`, `ECHOLAC_LANDMARK_FIXTURE=1` trong `scripts/serve.cjs`.
- Công cụ soạn bài local: `npm.cmd run authoring` (127.0.0.1:4175) = `scripts/authoring-serve.cjs` + `scripts/authoring/*.cjs`; dữ liệu ở `authoring-data/`. Giao diện `authoring/index.html|authoring.js|authoring.css` do frontend viết. Export mặc định ghi vào `assets/data/landmark-learning.v1.json` (chưa chạy; chưa có bài nào được duyệt).
- Test: `tests/landmark-data.test.cjs`, `tests/landmark-authoring.test.cjs` (npm test = 207 pass, check xanh).
- Còn lại: UI soạn bài (frontend), nối thật với revision được người duyệt xác nhận, quyết định chủ dự án về kịch bản cũ `marble` (giữ nguyên), live AI cho địa danh mới (chưa làm).
- Frontend xong: `#learn/<id>` là trang địa danh chung (thư viện #explore, thẻ "Học theo địa danh" trong thư viện tình huống, Camera qua `openLesson`, sơ đồ) — `components/landmark-page.js|landmark-read-listen.js|landmark-speak.js|landmark-quiz.js`, `pages/learn.js`, `pages/landmark-map.js`, `styles/landmark-learn.css|landmark-map.css`. Bài tại chỗ cũ giữ nguyên bên dưới; catalog public rỗng hiện "Chưa có bài", fixture hiện nhãn "Bản nháp local · chưa duyệt".
- Cấp: con trỏ địa danh → ước lượng CEFR (`avgScore`) → cấp thấp nhất; chỉ ghi khi mở bước. Nói là kịch bản, không gọi model; mic dùng SpeechRecognition của trình duyệt nếu có, từ chối/thiếu ASR → nói thành tiếng rồi bấm Xong hoặc gõ. Quiz khôi phục câu chưa trả lời đầu tiên.
- Công cụ soạn bài: `authoring/index.html|authoring.js|authoring.css` (nhập TXT/MD UTF-8 strict, đoạn + mốc dạng text, prompt + copy, nhập JSON, duyệt submit/return/approve/publish/withdraw có tên + thời điểm + xác nhận, export có xác nhận).
- Kiểm thử: `e2e/landmark-learn.spec.js` (6 test, gồm authoring với thư mục tạm); toàn bộ Playwright 15 pass, `npm test` 207 pass (sửa số view 48→50 trong `tests/app.test.cjs` do thêm `#landmark-map`), check xanh. Ảnh: `docs/screenshots/landmark-*.png`, `authoring-1440.png`.
- **Điều phối (Opus 5.5) — tích hợp 30/11:** frontend = Opus 5.5 medium, backend = Sonnet 5.5 medium (AGENTS hàng 3 và 2). Điều phối sửa `index.html` (8 script), `styles.css` (2 import), `.gitignore` (`authoring-data/`). **Đã gỡ SpeechRecognition của trình duyệt khỏi màn Nói** (Chrome gửi âm thanh lên máy chủ hãng → trái PRD §9); pha 1 không xin mic, chỉ nói thành tiếng/gõ. Nối ASR trên máy (`lib/asr-input.js`) là việc lát sau, chờ chủ dự án. Bài Ma Nhai A2/B1 **vẫn là fixture local, chưa có người duyệt**; catalog public `lessons: []`. Build `dist` không có `authoring/`, `tests/fixtures`, chữ "fixture". check xanh, 207 test, Playwright 15/15.
- **Cập nhật 30/11 (chủ dự án):** chỉ mobile (bỏ bố cục desktop ≥1024 px); **bỏ sơ đồ** — lối vào là Camera/chọn thủ công → thẻ kết quả (thông tin + nguồn → Đọc & nghe · Nói · Quiz · Hướng dẫn viên tập sự; chưa có bài → "Chưa mở"). **Model camera (model/metadata.json) không có lớp Ngũ Hành Sơn** (0 cá chép rồng, 1 Cầu Rồng, 2 Cầu sông Hàn, 3 APEC, 4 Quan Âm Linh Ứng) → Ngũ Hành Sơn chỉ vào bằng chọn thủ công; quét live chỉ mở `#scenario/<id>`. Discover: 7 ảnh Wikimedia Commons (credit trong `assets/data/locations*.js`, test `tests/discover-photos.test.cjs`); APEC còn ảnh chưa rõ nguồn. sw `echolac-v22`. 208 test, Playwright 24/24.
- Chưa làm/chưa thử: liên kết sơ đồ trong `pages/explore.js` (đã bỏ sơ đồ) (không thuộc phạm vi được sửa), adapter sang `lib/roleplay.js` (dùng player kịch bản nhỏ), máy thật (mic/ASR, TTS, 360 px thật), luồng duyệt→xuất trên giao diện chưa có e2e (chỉ có test backend).

## Nội dung miễn phí — trạng thái (01/12)

GRAMMAR DATA READY: `content/grammar/index.json` + `content/grammar/<A1|A2|B1|B2>/<id>.json` (23 chủ đề; A1 11, A2 5, B1 3, B2 4). Loader `data/learning-content.js`: `loadGrammarIndex()`, `loadGrammarTopic(id)` (UNAVAILABLE | INVALID_DATA | NOT_FOUND), `ngslLevel(word)` (sau `loadNgsl()`), `loadNgsl`, `loadWordExamples`, `loadSources`, `tatoebaUrl`. Bài tập: `gap` {prompt có "___", choices, answer} và `order` {tokens, answer}; mỗi câu có `tatoebaId` + `author`. `npm run content:build` sinh lại. `sources.json`: LanguageTool "used" kèm note phi thương mại; đã bỏ Wikipedia/Wikivoyage/Wikibooks. Đã hoàn nguyên phần nhập Wikipedia/Wikivoyage ở công cụ soạn bài. Chưa làm: UI (do agent khác).

- **01/12 (Opus điều phối) — 3 tính năng nguồn mở theo docs/feature-prompt-sources.md:** xong ở local, sw `echolac-v24`, check xanh, 228 unit, 35 e2e. Chưa deploy: migration `0014_grammar_check_quota.sql` (quota 20/200 + `srs_cards.source`), function `grammar-check`. Từ của người học đang đồng bộ `source` trong `fsrs_state`; sau khi áp 0014 thì thêm cột `source` vào danh sách cột `srs_cards` trong `lib/cloud/sync.js`. Điều khoản API công khai LanguageTool ghi chỉ dùng phi thương mại → chủ dự án cần xác nhận. NGSL xếp hạng theo `NGSL_12_stats.csv` (bản teaching xếp theo ABC). Còn: từ đã xoá có thể quay lại nếu máy khác ôn sau thời điểm xoá; giới hạn 500 từ chưa áp khi gộp từ cloud; offset LanguageTool với emoji chưa thử.
