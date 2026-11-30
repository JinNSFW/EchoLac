# Danh sách test chức năng EchoLạc

Cập nhật: 30/11/2026 (bản `echolac-v19`). Web: https://echolac.netlify.app (tải lại trang một lần trước khi test).

## Trước khi test

- [x] Supabase → Edge Functions → Secrets có `GROQ_API_KEY` (đã đặt 30/11; mục 9, 11, 12, 27, 29). AI hội thoại dùng `openai/gpt-oss-20b`.
- [ ] Nhắc học (mục 30) cần `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` và Cron theo README; thiếu thì hiện "Chưa mở".
- [ ] Gmail SMTP đã cài (cần cho mục 19, 20):
  1. Bật Xác minh 2 bước: https://myaccount.google.com/security
  2. Tạo mật khẩu ứng dụng `EchoLac`: https://myaccount.google.com/apppasswords
  3. Supabase → Authentication → Emails → SMTP Settings: Host `smtp.gmail.com`, Port `465`, Username = Gmail, Password = mật khẩu ứng dụng 16 ký tự, Sender email = Gmail đó, Sender name `EchoLạc`.

## Cách báo lỗi

Ghi **số mục**, mô tả ngắn, kèm ảnh chụp màn hình. Ghi thêm loại máy và trình duyệt.

## Chức năng

| # | Chức năng | Ở đâu | Mong đợi | Đạt? | Ghi chú |
|---|---|---|---|---|---|
| 1 | Đăng ký (tên, ngày sinh dd/mm/yyyy, đồng ý; dưới 18 phải tích ô phụ huynh) | Mở web lần đầu | Chạy | [ ] | |
| 2 | Chọn quê hương/điểm đến, giao diện đổi theo | Sau đăng ký, Hồ sơ → Cài đặt | Chạy | [ ] | |
| 3 | Trang chủ: thẻ "Tiếp tục · <bài>" (trên thẻ chuỗi ngày), lịch chuỗi ngày; hành trình ở Nhập vai không còn thẻ Tiếp tục | Tab Học | Chạy | [ ] | |
| 4 | Chuông: nhiệm vụ hôm nay, thông báo | Trang chủ, góc trên | Chạy | [ ] | |
| 5 | Menu trượt lên khi bấm tab Nhập vai | Tab Nhập vai | Chạy | [ ] | |
| 6 | Luyện tập: câu hỏi Đà Nẵng | Menu → Luyện tập | Chạy | [ ] | |
| 7 | Luyện nói: chỉ đường, ghi âm; chuyển tab không mất bản ghi; nút "Chấm bản ghi" (Groq, 6 giây đầu) khi đủ điều kiện, nếu không hiện "Tự kiểm tra · chưa chấm tự động" kèm lý do | Menu → Luyện tập nói | Chạy (cần micro) | [ ] | |
| 8 | Nhập vai văn hoá theo kịch bản | Menu → Nhập vai văn hoá | Chạy | [ ] | |
| 9 | Nói với AI: micro → chữ trên máy, AI trả lời; khi AI lỗi vẫn còn nút micro và chuyển sang lượt kịch bản; bật/tắt phụ đề đổi ngay mọi bong bóng | Trong một tình huống nhập vai | Chạy | [ ] | |
| 10 | Giọng đọc mẫu Kokoro (câu nhân vật, từ vựng) | Nút loa trong bài | Chạy | [ ] | |
| 11 | Gia sư: AI giải thích lỗi | Trang chủ → Gia sư | Chạy | [ ] | |
| 12 | Chấm phát âm từng từ (Groq Whisper; lần đầu hỏi đồng ý) | Gia sư / Luyện tập → ghi âm | Chạy | [ ] | |
| 13 | Từ điển: ô "Tra từ điển" (chữ cái, 1–40 ký tự; báo không tìm thấy/lỗi mạng), nghe giọng | Gia sư → thẻ Tra từ điển; hoặc bấm vào một từ | Chạy | [ ] | |
| 14 | Camera nhận diện 5 danh lam; bấm "Tiếp tục" xin quyền camera ngay; lỗi (bị chặn, đang dùng, không HTTPS) có nút "Thử lại". Ngoài Đà Nẵng không có nút camera (đúng thiết kế) — dùng "Chọn địa điểm thủ công" | Trang chủ → Camera | Chạy (cần quyền camera) | [ ] | |
| 15 | Bản đồ lỗi: biểu đồ mạng nhện hiện khi có ít nhất 1 điểm kỹ năng; chưa có điểm thì hiện "Chưa có điểm kỹ năng" | Trang chủ → Bản đồ lỗi | Chạy | [ ] | |
| 16 | Hồ sơ: thống kê, thành tích | Tab Hồ sơ | Chạy | [ ] | |
| 17 | Cài đặt: ngôn ngữ, giọng AI, tốc độ, phụ đề, đặt lại tiến độ | Hồ sơ → Cài đặt | Chạy | [ ] | |
| 18 | Đồng bộ đám mây ("Đã đồng bộ", ID) | Hồ sơ → Tài khoản | Chạy | [ ] | |
| 19 | Gắn email, nhận mã OTP 8 số | Hồ sơ → Tài khoản → Gắn email | Cần Gmail SMTP | [ ] | |
| 20 | Đăng nhập bằng email trên máy khác | Màn đăng nhập | Cần Gmail SMTP | [ ] | |
| 21 | Đăng xuất: nút đổi ngay thành "Đang đăng xuất…", không màn trắng, xoá dữ liệu trên máy | Hồ sơ → Tài khoản | Chạy | [ ] | |
| 22 | Bật/tắt đồng ý ghi âm giọng nói | Hồ sơ → Tài khoản | Chạy | [ ] | |
| 23 | Kết nối (học viên) | Hồ sơ → Kết nối (không còn ở thanh dưới) | Hiện "Chưa mở" (đúng thiết kế) | [ ] | |
| 24 | Vai du khách: chọn Học viên/Du khách ngay ở bước đăng ký; giao diện tiếng Anh, Khám phá | Đăng ký, hoặc Hồ sơ | Xem được; gửi yêu cầu "Chưa mở" | [ ] | |
| 25 | Nút "Cài ứng dụng" (Android/Chrome); iPhone hiện hướng dẫn Chia sẻ → Thêm vào MH chính; đã cài thì "Đã cài"; mở khi mất mạng | Hồ sơ → Cài đặt | Chạy | [ ] | |
| 26 | Trang admin (chỉ trên máy chủ dự án) | `npm.cmd run admin` → http://127.0.0.1:4174 | Chạy sau khi tạo tài khoản admin | [ ] | |
| 27 | Kể chuyện quê hương 1 phút: tối đa 60 giây, nghe lại; gửi (đồng ý từng lần) → 1 gợi ý chính + tối đa 2 câu sửa trích đúng lời bạn. Chưa ước lượng CEFR (chưa có rubric kiểm định) | Menu Nhập vai → Kể chuyện; hoặc thẻ quê hương ở Trang chủ | Chạy (cần micro) | [ ] | |
| 28 | Ôn tập 5 phút: tối đa 5 từ lỗi đến hạn, nghe mẫu, tự đánh giá, lịch ôn lưu trên máy theo tài khoản | Trang chủ cạnh lịch học; chuông khi có từ đến hạn | Chạy; khi có tài khoản cloud, lịch ôn đồng bộ `srs_cards` (ôn ở máy A, đăng nhập máy B thấy cùng lịch; lần ôn mới hơn thắng) | [ ] | v21 |
| 31 | Toàn app sau khi CSP bỏ `'unsafe-inline'` | Mọi màn hình | Nút, form, ô nhập, màu theme và icon hoạt động như trước; Console không có lỗi Content Security Policy | [ ] | v21 |
| 29 | Hướng dẫn viên tập sự 30 giây: bài mẫu từ thông tin của chính địa danh, nghe bằng giọng máy, đọc lại và nhận độ khớp từ | Camera → kết quả / chọn địa điểm thủ công → nút Hướng dẫn viên tập sự | Chạy (cần micro) | [ ] | |
| 30 | Nhắc học (Web Push): bật/tắt, chọn giờ | Hồ sơ → Cài đặt | "Chưa mở" tới khi chủ dự án đặt VAPID + Cron | [ ] | |
