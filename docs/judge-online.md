# EchoLạc với Supabase

Tài liệu này hướng dẫn tài khoản học viên giám khảo trên web chính và hai công cụ dùng Supabase dành cho người vận hành.

## Tài khoản học viên dành cho giám khảo

Mở liên kết riêng được cấp và bấm **Vào bằng liên kết giám khảo**. Liên kết dùng một lần. Để đăng nhập lại, vào [EchoLạc online](https://echolac.dlgamer6585.workers.dev/#signin), chọn **Tài khoản giám khảo** và nhập thông tin đăng nhập được cấp. Tài khoản này có quyền học viên. Cờ `echolac_judge` do chủ dự án cấp ở Supabase mở các chặng học đã triển khai. Chấm bằng AI, gửi bản ghi và Connect vẫn theo điều kiện về tuổi, đồng ý sử dụng, tình trạng thí điểm và giới hạn dịch vụ.

Một địa chỉ kiểu `giamkhao@echolac.test` dùng được làm định danh nếu Supabase chấp nhận và chủ dự án tạo, xác nhận trước. Địa chỉ này dùng mật khẩu được cấp. Nếu muốn đăng nhập bằng mã dùng một lần, dùng địa chỉ email có hộp thư nhận mã và chọn đăng nhập bằng email trên web chính. Gửi thông tin đăng nhập qua kênh bàn giao tài khoản.

## Hai công cụ vận hành

1. Giải nén gói trên Windows có Node.js 20 trở lên. Đặt file `.env.local` cạnh **BAT-DAU.cmd**.
2. Chạy **BAT-DAU.cmd**. Mở [Admin](http://127.0.0.1:4174/) và [Biên soạn](http://127.0.0.1:4175/). Hai công cụ dùng tài khoản vận hành Admin riêng và xác thực TOTP.
3. Admin lưu thao tác qua các RPC của EchoLạc. Biên soạn lưu nguồn, bản nháp và phiên bản duyệt trong workspace riêng của Supabase. Nút **Phát hành** cập nhật danh mục bài công khai trong cùng giao dịch. Web học viên đang mở theo dõi thay đổi danh mục.

## File gửi đi

| Biến | Khi nào cần |
| --- | --- |
| `SUPABASE_URL` | Luôn cần. Dùng cùng dự án với web chính. |
| `SUPABASE_PUBLISHABLE_KEY` | Luôn cần. Dùng khóa publishable hoặc anon công khai tương thích. |
| `TURNSTILE_SITE_KEY` | Chỉ khi dự án bật CAPTCHA cho đăng nhập. Widget cần chấp nhận hostname localhost hoặc 127.0.0.1 tương ứng với công cụ. |

Khóa Groq, Cloudflare, Supabase secret và service role thuộc cấu hình phía máy chủ. Email, mật khẩu và TOTP là thông tin đăng nhập riêng của mỗi người.

## Kiểm tra trước buổi chấm

Tài khoản học viên giám khảo chỉ cần thông tin đăng nhập học viên. Nếu hai công cụ vận hành cũng được dùng trong buổi chấm, người vận hành đăng nhập bằng tài khoản Admin riêng có TOTP. Thử phát hành một bài đã duyệt và kiểm tra bài hiện ở tab học viên đang mở. Chỉ dùng bài đã được duyệt cho web công khai.
