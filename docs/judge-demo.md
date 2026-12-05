# EchoLạc trên máy giám khảo

## Mở bản chấm thử

1. Giải nén ZIP ra một thư mục có quyền ghi. Máy Windows cần Node.js 20 trở lên. Giám khảo không cần file `.env.local`, API key, tài khoản Supabase hay mã xác thực TOTP.
2. Mở **BAT-DAU.cmd** và giữ cửa sổ đó. Khi thấy dòng **Mật khẩu demo**, cả ba web đã chạy. Nếu trình duyệt chưa mở, vào [trang chấm thử](http://127.0.0.1:4173/judge) trên chính máy đang chạy gói.
3. Chọn **Vào bằng hồ sơ giám khảo** để vào Trang chủ. Mở **Admin** ở cổng 4174 bằng email **admin@echolac.test** và mật khẩu trong cửa sổ đang chạy. Mở **Biên soạn** ở cổng 4175 để nhập bài mẫu.

Dừng bằng **Ctrl+C**. Khi mở lại, Admin tạo mật khẩu mới và giữ dữ liệu đã lưu. Để làm lại từ dữ liệu mẫu ban đầu, dừng bản chấm thử rồi mở **DAT-LAI.cmd**. File này chuyển dữ liệu Admin và biên soạn cũ vào thư mục sao lưu. Đặt lại tiến độ học viên trong Hồ sơ hoặc mở cửa sổ ẩn danh. Nếu báo cổng đang bận, đóng bản local cũ đang dùng các cổng 4173–4175.

## Hai bài mẫu A1 và A2

1. Từ trang chấm thử, tải **Nguồn mẫu**, **Bài A1** và **Bài A2**. Mở Biên soạn trong một tab và giữ tab học viên bên cạnh.
2. Chọn **Ngũ Hành Sơn**, nhập chủ đề **demo-ma-nhai**, giữ mạch **culture-heritage** và chọn **A1**. Tải lên nguồn **nguon-ma-nhai.txt**, để các đoạn nguồn được chọn, rồi bấm **Chuẩn bị prompt**.
3. Mở **bai-a1.json** bằng Notepad, chép toàn bộ nội dung vào ô JSON và bấm **Kiểm tra và lưu nháp**. Bấm hàng bài để đọc lại nội dung và nguồn. Có thể sửa tiêu đề trong ô JSON rồi lưu lại trước khi gửi duyệt.
4. Bấm **Gửi duyệt**. Có thể bấm **Trả về nháp** để thử nhánh cần sửa, rồi gửi lại. Điền tên người duyệt và thời điểm hiện tại theo **dd/mm/yyyy hh:mm** (giờ Việt Nam), xác nhận đã đọc và kiểm tra bản mẫu, rồi bấm **Duyệt → Phát hành**.
5. Chọn **A2**, bấm **Chuẩn bị prompt**, dùng **bai-a2.json** và lặp lại các bước. Sau khi cả hai bài đã phát hành, đánh dấu xác nhận trong mục xuất rồi bấm **Xuất**.
6. Mở liên kết **Xem bài tại Ngũ Hành Sơn** từ trang chấm thử, hoặc tải lại tab đang mở bài. Kiểm tra các nút **A1** và **A2**, tiêu đề tương ứng và các phần đọc, nghe, nói, trắc nghiệm. Bài xuất được lưu trên máy chạy bản chấm thử.

## Thử quản trị

1. Đăng nhập Admin bằng tài khoản trong cửa sổ chạy. Vào **Học viên**, tìm **Học viên mẫu An**. Chọn trạng thái đã duyệt và trình độ A2, bấm **Lưu**, rồi bấm **Duyệt khai báo 18+**. Có thể đổi trạng thái để xem hồ sơ chuyển giữa hai nhóm.
2. Vào **Buổi nhóm**, tạo một buổi tại địa điểm mẫu với giờ bắt đầu trong tương lai. Kiểm tra buổi xuất hiện, rồi thử **Đóng buổi**.
3. Trong **Yêu cầu & báo cáo**, mở lời nhắn mẫu, đánh dấu **Đã xem** rồi thử **Đóng**. Vào **Nhật ký** để thấy các thao tác vừa lưu. Tải lại trang để kiểm tra dữ liệu vẫn còn.

## Thử đặt hẹn và xử lý báo cáo

1. Về trang chấm thử, chọn **Du khách mẫu**. Mở **Marble Mountains → Find a guide → Request this time**. Gửi một câu tiếng Anh ngắn. Ô nhắn sẽ từ chối email hoặc số điện thoại.
2. Từ trang chấm thử, chọn **Học viên · Kết nối**. Tìm lời nhắn vừa gửi và bấm **Chấp nhận**. Dùng **Báo cáo hoặc chặn** để gửi một báo cáo mẫu.
3. Mở Admin → **Yêu cầu & báo cáo** và tải lại nếu tab đã mở sẵn. Kiểm tra lịch hẹn, báo cáo và lời nhắn vừa gửi. Có thể đóng thí điểm từ tab **Học viên**, rồi tải lại màn hình Kết nối để xem trạng thái. Mở lại thí điểm để tiếp tục thử.

## Thử web học viên

| Mục | Cách kiểm tra |
| --- | --- |
| Nhập vai, văn hóa, chỉ đường | Mở tab Nhập vai. Mở cả chặng cuối rồi thử hội thoại theo kịch bản, từ vựng và gợi ý. Chọn Luyện nói chỉ đường để thử bản đồ và tự ghi âm. |
| Luyện tập, ngữ pháp | Từ Nhập vai mở Luyện tập. Làm một câu Đà Nẵng, mở Ngữ pháp theo chủ đề và làm thử ở hai cấp. |
| Camera, GPS | Từ Trang chủ bấm Camera. Cấp quyền, thử GPS ngoài vùng hỗ trợ, mở viewfinder hoặc chọn địa danh thủ công. Mô hình hình ảnh tải TensorFlow.js qua CDN. |
| Gia sư, Radar, ôn tập | Mở Gia sư và Bản đồ lỗi. Nghe phát âm, kiểm tra trạng thái chưa có điểm ở hồ sơ mới. Thử tạo tiến độ rồi tải lại trang. |
| Cài đặt và trải nghiệm đầu | Đổi giao diện, ngôn ngữ, giọng và phụ đề trong Hồ sơ. Dùng cửa sổ ẩn danh để thử đăng ký hoặc chọn vai trò Du khách trên màn hình đầu. |
| Dịch vụ trực tuyến | Hội thoại AI live, gửi bản ghi để chấm, phản hồi CEFR qua AI, đồng bộ OTP, nhắc học và đặt hẹn ngoài bản chấm thử cần môi trường cloud được cấu hình. ZIP có hội thoại theo kịch bản, Connect trên dữ liệu mẫu và nhật ký quản trị local. MFA và quyền Supabase/RLS cần kiểm tra ở môi trường cloud riêng. |

**USER-GUIDE.md** có bảng địa chỉ, đăng nhập và nơi kiểm tra kết quả. Bài xuất từ gói demo hiện ở web học viên local. Gói vận hành **EchoLac-GiamKhao-Online.zip** dùng Supabase và có hướng dẫn riêng.

## Phần còn thiếu để nghiệm thu toàn bộ

| Ưu tiên | Mục còn thiếu | Cần kiểm tra gì |
| --- | --- | --- |
| 1 | Môi trường web online riêng cho giám khảo | Cấu hình dịch vụ và tài khoản học viên đủ điều kiện, tách khỏi dữ liệu thật. Thử AI hội thoại, chấm phát âm và trả phản hồi CEFR bằng tài khoản đó. |
| 1 | Admin dùng Supabase và MFA | Kiểm tra đăng nhập từ máy khác, TOTP, quyền quản trị và luồng duyệt bằng dữ liệu thử trên môi trường cloud riêng. ZIP kiểm tra các thao tác tương đương trên kho mẫu local. |
| 2 | Các tính năng cần mạng hoặc thiết bị | Thử camera và nhận diện bằng ảnh thật, micro, tải Whisper, OTP email, nhắc học/Web Push và kiểm tra câu qua LanguageTool trên máy chấm. |
| 3 | Nội dung học theo cấp ngoài bài mẫu | Biên soạn cho phép A1–C1. Danh mục gốc dùng để đóng ZIP chưa có bài đã phát hành. Hai mẫu được chuẩn bị để thực hành biên soạn ở A1/A2. |
