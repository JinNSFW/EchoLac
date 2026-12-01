# Kết nối 1–1 · Đợt thí điểm đầu

**Trạng thái:** Có mã cục bộ. Công tắc server mặc định đóng. Áp migration, kiểm thử trên Supabase thật và triển khai cần được chủ dự án cho phép riêng.

## Luồng đã duyệt

- Học viên vào từ Hồ sơ → Kết nối. Du khách dùng Khám phá → địa danh → Find a guide hoặc tab Connections hiện có.
- Cả hai gắn email, xác nhận OTP, tự khai đủ 18 tuổi rồi chờ admin duyệt trên web quản trị cục bộ với MFA. Giao diện ghi “Admin đã duyệt khai báo 18+”. Admin xem lời tự khai. Quy trình này không kiểm giấy tờ. Admin đặt trình độ tối thiểu A2 cho học viên từ hồ sơ quản trị.
- Một cuộc hẹn kéo dài một giờ, tại địa danh công cộng đã duyệt, trong khung 07:00–19:00 giờ Việt Nam. Bắt đầu muộn nhất lúc 18:00. Server lưu timestamptz. Danh sách hiển thị tên, trình độ, sở thích học viên chọn và giờ rảnh. Nhãn khoảng cách chờ nguồn dữ liệu thô phù hợp.
- Du khách có thể đính kèm tối đa 300 ký tự tiếng Anh. Bộ lọc phía server nhận diện các mẫu liên hệ phổ biến theo khả năng tốt nhất. Người dùng báo cáo nội dung lọt bộ lọc.
- Yêu cầu đến nằm trên lịch rảnh, với vùng chạm tối thiểu 44 px. Sau chấp nhận, cả hai thấy thẻ địa danh, giờ và tên hiển thị. Zalo, WhatsApp và chat dành cho đợt sau.
- Sau giờ kết thúc, hai bên có thể đánh giá hoặc gửi báo cáo nhanh “Bên kia không đến”. Học viên có thể chọn tối đa ba câu từ nhật ký tự ghi để kiểm tra trong Gia sư. Không tự gửi nội dung buổi hẹn sang Gia sư.

## Hợp đồng server

- Migration 0015 thêm dấu duyệt riêng, lịch, thẻ hẹn, quota và cài đặt pilot. Giữ cờ echolac_verified_adult hiện dùng cho AI. Bỏ qua 0011_reviewed_adult.sql.
- Migration 0016 thêm connect_write, loại cặp bị chặn khỏi mọi đường đọc của người tham gia, và khóa đường ghi 1–1 qua Edge Function cũ. connect_read kiểm tra cả hai chiều chặn. Admin vẫn có quyền xem cần thiết để xử lý vi phạm.
- Server kiểm tra email_confirmed_at và is_anonymous = false cho cả hai vai. Khi gửi và chấp nhận, server đánh giá lại vai trò, phê duyệt, trình độ học viên, trạng thái chặn, địa danh và khung giờ.
- Giới hạn 5 yêu cầu đang chờ còn hiệu lực, 10 lần gửi thành công mỗi ngày tính từ 00:00 giờ Việt Nam và 3 cuộc hẹn đang mở cho học viên. Các loại hết lượt có thông báo riêng. Ghi quota và yêu cầu trong cùng giao dịch. Lần gửi lại cùng mã yêu cầu trả kết quả đã có nếu cặp vẫn đủ điều kiện truy cập.
- Migration 0017 dùng lại đăng ký Web Push từ Nhắc học và có công tắc “Thông báo Kết nối”. Không gọi xin quyền trình duyệt lần nữa. Hạ tầng reminders chỉ gửi câu chung “You have a new request” hoặc bản tiếng Việt. Khi tắt push, yêu cầu vẫn hiện trong Kết nối.
- Lời nhắn hết hạn sau 30 ngày kể từ giờ kết thúc hẹn. RPC đọc ẩn lời nhắn hết hạn, cron reminders xóa nội dung theo lô. Console MFA có thể đọc lời nhắn còn hạn của yêu cầu đã được báo cáo. Báo cáo và thông tin tham chiếu phục vụ xử lý vẫn được giữ sau mốc 30 ngày.
- Migration 0018 giữ chức năng báo cáo và chặn khi đóng pilot. Màn báo cáo lúc đóng chỉ hiện địa danh và giờ của tương tác thuộc người gọi còn được phép xem. Không trả tên, mã tài khoản hay lời nhắn ở màn này. Báo cáo gắn với yêu cầu phải đúng cặp tham gia.

## Xác minh

- npm run check và npm test kiểm tra prototype, CSP và các hành vi hiện có.
- npm run test:e2e -- e2e/connect-appointments.spec.js kiểm tra giao diện 360/390 px với backend giả lập.
- node tests/connect-db.cjs <đường dẫn đến pglite dist/index.cjs> chạy migration và kiểm tra các vai trên PostgreSQL cục bộ với schema Auth giả lập. Sau khi được phép, thử OTP, MFA, RLS bằng hai tài khoản thật và gửi notification trên thiết bị thật. Giữ pilot đóng cho tới khi hoàn thành xác minh.
