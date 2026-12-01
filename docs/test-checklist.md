# Danh sách test chức năng EchoLạc

Điểm kiểm tra hiện tại là bản `echolac-v26` ngày 01/12/2026. Tải lại trang trước khi thử. [EchoLạc trên Cloudflare](https://echolac.dlgamer6585.workers.dev/)

## Trước khi test

- Các ô trong bảng dùng để ghi kết quả của lần thử này. Bàn giao ghi đã có Groq, Gmail SMTP và cấu hình Web Push. Bằng chứng đã có là một lượt hội thoại thật, còn OTP và giao thông báo đẩy vẫn cần thử. [Bàn giao](handoff-codex.md)
- Dùng môi trường thử cho dữ liệu giả và người thử từ 18 tuổi được duyệt cho luồng gửi nội dung lên AI thật. Cổng kỹ thuật hiện đọc cờ tự gán, nên không dùng luồng đăng ký dưới 18 để thử gửi clip. [PRD §9](../EchoLac_PRD.md#privacy)
- Chuẩn bị hai hồ sơ trình duyệt hoặc hai thiết bị cho #19–22. Dùng Android/Chrome hoặc iPhone đã thêm EchoLạc vào Màn hình chính cho #25 và #30. Xem [cấu hình email và Web Push](../README.md).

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
| 21 | Đăng xuất rồi đổi tài khoản trên cùng trình duyệt | Hồ sơ → Tài khoản | Hiện “Đang đăng xuất…”, về màn đăng nhập. Tài khoản ẩn danh mất liên kết sau khi xác nhận. Tiến độ của tài khoản đã gắn email chỉ xuất hiện lại khi xác thực đúng email | [ ] | |
| 22 | Bật/tắt đồng ý ghi âm giọng nói | Hồ sơ → Tài khoản | Chạy | [ ] | |
| 23 | Kết nối (học viên) | Hồ sơ → Kết nối (không còn ở thanh dưới) | Hiện "Chưa mở" (đúng thiết kế) | [ ] | |
| 24 | Vai du khách: chọn Học viên/Du khách ngay ở bước đăng ký; giao diện tiếng Anh, Khám phá | Đăng ký, hoặc Hồ sơ | Xem được; gửi yêu cầu "Chưa mở" | [ ] | |
| 25 | Nút "Cài ứng dụng" (Android/Chrome); iPhone hiện hướng dẫn Chia sẻ → Thêm vào MH chính; đã cài thì "Đã cài"; mở khi mất mạng | Hồ sơ → Cài đặt | Chạy | [ ] | |
| 26 | Trang admin (chỉ trên máy chủ dự án) | `npm.cmd run admin` → http://127.0.0.1:4174 | Chạy sau khi tạo tài khoản admin | [ ] | |
| 27 | Kể chuyện quê hương 1 phút: tối đa 60 giây, nghe lại; gửi (đồng ý từng lần) → 1 gợi ý chính + tối đa 2 câu sửa trích đúng lời bạn. Chưa ước lượng CEFR (chưa có rubric kiểm định) | Menu Nhập vai → Kể chuyện; hoặc thẻ quê hương ở Trang chủ | Chạy (cần micro) | [ ] | |
| 28 | Ôn tập 5 phút: tối đa 5 từ lỗi đến hạn, nghe mẫu, tự đánh giá, lịch ôn lưu trên máy theo tài khoản | Trang chủ cạnh lịch học; chuông khi có từ đến hạn | Chạy; khi có tài khoản cloud, lịch ôn đồng bộ `srs_cards` (ôn ở máy A, đăng nhập máy B thấy cùng lịch; lần ôn mới hơn thắng) | [ ] | v21 |
| 31 | Toàn app sau khi CSP bỏ `'unsafe-inline'` | Mọi màn hình | Nút, form, ô nhập, màu theme và icon hoạt động như trước; Console không có lỗi Content Security Policy | [ ] | v21 |
| 29 | Hướng dẫn viên tập sự 30 giây: bài mẫu từ thông tin của chính địa danh, nghe bằng giọng máy, đọc lại và nhận độ khớp từ | Camera → kết quả / chọn địa điểm thủ công → nút Hướng dẫn viên tập sự | Chạy (cần micro) | [ ] | |
| 30 | Nhắc học (Web Push): bật, chọn giờ, đổi giờ rồi tắt | Hồ sơ → Cài đặt | Có lý do khi “Chưa mở”. Khi server sẵn sàng, trình duyệt chỉ hỏi quyền sau khi bấm bật. Nhận ở giờ đã lưu trong một chu kỳ kiểm tra của cron, bấm mở Trang chủ, rồi không nhận tiếp sau khi tắt | [ ] | |

## Ca kiểm tra bổ sung

| Ca | Thao tác | Kết quả mong đợi |
|---|---|---|
| 9a · Tải nhận dạng giọng nói | Dùng hồ sơ trình duyệt mới, bấm micro, từ chối tải rồi thử lại. Sau khi tải xong, bấm micro lần nữa; đóng và mở lại app để thử với cache còn đủ tệp | Có thông báo khoảng 65 MB ở lần đầu. Có thể gõ khi từ chối. Sau khi thu, kiểm tra chữ trong ô nhập trước khi bấm Gửi. Không lặp tải toàn bộ nếu tệp vẫn còn |
| 12a · Chấm đọc | Đọc đúng câu mẫu, bỏ một từ, rồi thử im lặng hoặc nói quá nhỏ | Xem độ khớp từ và chỉ báo thiếu/thừa. Khi hệ thống không nghe rõ thì yêu cầu thử lại. Ghi nhận điểm khớp từ riêng với nhận xét của giáo viên |
| 15a · Luồng ôn lỗi | Làm sai câu `have`/`has` trong Directions Roleplay, mở Radar rồi Gia sư và sửa lại. Tạo một lỗi từ ở bài đọc và mở ôn tập | Có câu cần ôn rồi trạng thái đã sửa; ngữ pháp vẫn không có phần trăm. Từ đến hạn xuất hiện ở ôn tập. Radar chỉ hiện điểm khớp từ khi có kết quả và không hiện CEFR |
| 20a · Khôi phục tiến độ | Gắn email ở máy A, xác nhận mã, đăng nhập ở máy B. Quay lại máy A và chuyển tài khoản | Máy B nhận hồ sơ và lỗi đã đồng bộ. XP, chuỗi ngày, tiến độ bài và lịch ôn không chuyển máy. Tài khoản khác không thấy tiến độ của A |
| 22a · Quyền gửi bản ghi | Tắt quyền ở Hồ sơ rồi mở bài đọc. Với #27 và #29, thử nghe lại và đóng hộp xin phép gửi | Chưa có yêu cầu tải clip trước khi đồng ý. Nghe lại vẫn hoạt động trong hai bài nói. Mỗi bản ghi gửi từ hai bài này cần đồng ý riêng |
| 30a · Cron và thiết bị | Chủ dự án xem lần dispatch theo lịch sau bản sửa. Trên PWA đặt giờ gần, đóng app và thử nhận. Đổi giờ rồi tắt. Thử thêm trạng thái từ chối quyền | Dispatch trả HTTP 200 với `claimed` và `sent`. Phải quan sát thông báo đến máy trước khi đánh dấu đạt. Khi từ chối quyền, trạng thái giải thích cách bật lại |
