# Prompt đã duyệt · 3 tính năng dùng nguồn mở (01/12/2026)

Chủ dự án duyệt ngày 01/12/2026. Câu trả lời của chủ dự án: (1) dùng LanguageTool public API; (2) quota 20 lượt/người/ngày; (3) làm cả 3 tính năng trong một lượt. Ngày 01/12/2026, chủ dự án biết điều khoản API công khai của LanguageTool chỉ cho dùng phi thương mại nhưng vẫn chọn dùng API công khai và chấp nhận rủi ro (phương án 3).

## Vai trò

Bạn là agent điều phối (Opus 5.5 high) của EchoLạc, PWA học tiếng Anh qua văn hoá Đà Nẵng cho người lớn. Bạn cần có chuyên môn thiết kế học tập ngôn ngữ theo CEFR, UX mobile và backend Supabase.

Đọc trước: AGENTS.md, README, EchoLac_PRD.md (§5, taxonomy lỗi §6, chấm điểm §7, chi phí §8.4, quyền riêng tư §9) và docs/handoff-codex.md.

## Mục tiêu

Thêm 3 tính năng dùng nguồn mở, miễn phí và có giấy phép thương mại rõ ràng.

- Không có dữ liệu demo. Phần chưa chạy được hiện "Chưa mở" kèm lý do.
- Không tạo tab hay trang mới. Gắn tính năng vào các màn đã có.

## Tính năng 1 · Chỉ lỗi ở đâu (câu viết)

Người học gõ một câu tiếng Anh. App gạch chân đúng chỗ sai và giải thích ngắn bằng tiếng Việt.

Tính năng có ở ô nhập trong Gia sư và ở các ô trả lời tự do: Nhập vai chỉ đường và câu trả lời bước Nói của bài địa danh.

Cách hoạt động:

1. Người học bấm "Kiểm tra câu".
2. Edge function `grammar-check` gọi LanguageTool public API (en-US) và nhận vị trí lỗi, loại lỗi và gợi ý sửa.
3. Ánh xạ loại lỗi sang taxonomy PRD §6 bằng enum đóng. Lỗi không khớp loại nào thì xếp vào "khác".
4. Groq viết lời giải thích, dùng đường `converse` hiện có: một câu nêu lý do và một câu sửa đúng.
5. Lỗi đi vào luồng lỗi hiện có, nên xuất hiện ở Gia sư, Bản đồ lỗi và Ôn tập.

Giới hạn:

- Mỗi người 20 lượt/ngày, cả dự án 200 lượt/ngày.
- Mỗi câu tối đa 300 ký tự.
- Hết lượt thì hiện "Chưa mở · Hết lượt hôm nay".

Quyền riêng tư:

- Chỉ gửi chữ, không gửi giọng nói.
- Lần đầu dùng, người học phải bấm đồng ý sau khi đọc dòng: "Câu bạn gõ được gửi tới LanguageTool (Đức) để kiểm tra, không lưu tên bạn."

## Tính năng 2 · Ngữ pháp theo chủ đề và trình độ

Tính năng nằm ở Luyện tập, thẻ "Ngữ pháp theo chủ đề".

1. Người học chọn trình độ A1–B2, rồi chọn một chủ đề trong CEFR-J Grammar Profile.
2. Mỗi chủ đề có ba phần:
   - Quy tắc dài 2–3 dòng, tự viết, không chép văn bản có bản quyền.
   - 5 câu ví dụ Anh–Việt lấy từ Tatoeba, có nút nghe (Kokoro, hoặc giọng của trình duyệt).
   - 5 bài tập sinh từ câu Tatoeba: điền chỗ trống và sắp xếp câu.
3. Câu làm sai đi vào luồng lỗi chung.
4. Chủ đề làm đúng từ 80% trở lên được đánh dấu là đã nắm.

Dữ liệu:

- Lọc trước bằng script trong `scripts/`, xuất ra `content/grammar/<level>/<topic>.json`.
- Mỗi chủ đề không quá 30 KB.
- Mỗi câu giữ `tatoebaId` và tác giả.

## Tính năng 3 · Tự thêm từ để luyện

Tính năng có ở hai chỗ: nút "+ Thêm vào ôn tập" trên kết quả tra từ điển, và ô "Thêm từ của bạn" trong Gia sư.

1. Người học tra từ bằng từ điển hiện có. Thẻ từ lưu nghĩa, phiên âm và một câu ví dụ Tatoeba nếu có.
2. Thẻ đi vào Ôn tập 5 phút và đồng bộ qua `srs_cards` với `source='user'`.
3. Thẻ hiện nhãn trình độ theo NGSL hoặc CEFR-J Wordlist. Không có dữ liệu thì không hiện nhãn.
4. Mỗi người tối đa 500 từ. Người học sửa hoặc xoá từ ngay trong Ôn tập.

## Nguồn và giấy phép

Phải mở trang giấy phép chính thức của từng nguồn trước khi dùng. Nguồn không cho dùng thương mại hoặc không rõ giấy phép thì bỏ, và ghi lại trong báo cáo.

Các nguồn cần kiểm tra:

- LanguageTool: LGPL, cộng thêm điều khoản của API công khai.
- CEFR-J Grammar Profile và CEFR-J Wordlist.
- Tatoeba: CC BY 2.0 FR.
- NGSL: CC BY-SA.
- Dữ liệu của từ điển đang dùng.

Trang "Nguồn & giấy phép" đặt trong Hồ sơ → Cài đặt. Mỗi nguồn ghi tên, tác giả, giấy phép và link.

Không dùng: Oxford 3000, English Grammar Profile của Cambridge, British Council, Lang-8, JFLEG.

## Phong cách UI/UX

Chỉ làm cho mobile, khổ 360–430 px.

- Dùng skill frontend-design và impeccable: phê bình bản hiện tại trước, sau đó mới làm.
- Bám design system hiện có: token theme `--navy`, `--primary`, `--accent`, `.card`, `icon()`, font và khoảng cách đang dùng. Không tạo bảng màu mới.
- Lỗi gạch chân bằng màu semantic. Bấm vào lỗi thì mở bottom sheet.
- Mỗi màn chỉ có một nút chính. Vùng chạm tối thiểu 44 px.
- Có đủ các trạng thái: đang tải, trống, lỗi, "Chưa mở".
- Song ngữ bằng `V(vi, en)`. Vai du khách luôn hiện tiếng Anh.
- Tôn trọng reduced motion. Hiệu ứng chỉ dùng transform và opacity.
- CSP không có `'unsafe-inline'`: dùng `data-click`/`data-style`, không viết `on*=` hay `style=`.

## Backend

Edge function `grammar-check` (verify_jwt true) làm theo thứ tự:

1. Validate đầu vào.
2. Kiểm tra cổng người lớn `app_metadata.echolac_verified_adult`.
3. Kiểm tra người học đã đồng ý gửi câu.
4. Kiểm tra quota.
5. Gọi LanguageTool với timeout 8 giây. Gọi lỗi thì trả "Chưa mở" kèm lý do.

Function không ghi nội dung câu vào log.

Migration mới phải chạy lại được và không có lệnh DROP. Migration làm hai việc:

- Tạo bảng quota cho `grammar-check`, theo mẫu quota của `converse`.
- Thêm cột `source ('lesson'|'user')` vào `srs_cards`, kèm RLS theo `user_id`.

Không áp `0011_reviewed_adult.sql`. Không thêm secret.

## Tiêu chí nghiệm thu

- **AC-1:** Câu "She go to school yesterday." bị gạch chân chữ "go", có gợi ý "went" và lời giải thích tiếng Việt. Lỗi xuất hiện ở Bản đồ lỗi.
- **AC-2:** Chưa đồng ý thì không có request mạng nào. Hết quota thì hiện "Chưa mở" kèm lý do.
- **AC-3:** Chọn A2 → so sánh hơn thì thấy quy tắc, 5 câu Tatoeba có tác giả và 5 bài tập. Làm sai thì lỗi đi vào Gia sư.
- **AC-4:** Thêm từ ở máy A, đăng nhập ở máy B thì thấy thẻ đó trong Ôn tập.
- **AC-5:** Trang "Nguồn & giấy phép" liệt kê đủ mọi nguồn đã dùng.
- **AC-6:** Check, unit test và Playwright ở khổ 360 và 390 đều đạt, kèm ảnh chụp trước và sau.

## Quy trình

- Phân model theo AGENTS §3:
  - lập kế hoạch: Opus high
  - xây dựng: Sonnet medium
  - UI: Opus medium
  - edge function và quyền: Opus high
  - test: Sonnet low
  - review: dùng model khác với model đã viết
- Agent nào vượt khoảng 100k token thì ghi bàn giao vào docs/handoff-codex.md, rồi tạo agent mới làm tiếp.
- Mỗi file không quá 300 dòng. Tăng VERSION của sw.js.
- Không commit, push, deploy edge function hay áp migration. Chuẩn bị sẵn, rồi liệt kê những việc cần chủ dự án cho phép.

## Đầu ra (tiếng Việt, ngắn)

1. Bảng gồm các cột: nguồn → giấy phép → dùng ở đâu → chạy được trên máy hay chưa.
2. Danh sách file đã đổi.
3. Kết quả AC-1 đến AC-6.
4. Danh sách việc cần chủ dự án cho phép deploy.
