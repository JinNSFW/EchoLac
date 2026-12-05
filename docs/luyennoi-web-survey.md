# Khảo sát Luyennoi.com cho EchoLạc

Kiểm tra 30/11/2026 trên Chromium desktop **1440 × 900** và mobile mô phỏng **390 × 844**. Dùng phiên khách mới để kiểm tra điểm vào và phiên trình duyệt sẵn có để mở màn luyện. Tới điều khoản giọng nói thì dừng, không chấp thuận hoặc gửi bản ghi. [Luyennoi.com](https://luyennoi.com/)

## Luồng quan sát trực tiếp

| Luồng | Desktop | Mobile |
| --- | --- | --- |
| Khách mới → thi thử | Bấm nút thi thử ở màn đầu, trình duyệt đến đăng nhập Google trong phiên sạch. Một lượt điều hướng khác mở trang đăng nhập của Luyện Nói, có lựa chọn Google hoặc email/mật khẩu. | Phiên sạch cũng chuyển đến Google sau một thao tác. |
| Trang chủ trong phiên sẵn có → chọn bài | Trang chủ tách thi thử toàn bài với luyện theo Part. Chọn **Luyện Part 1** mở đề theo chủ đề, có danh sách câu riêng, nút luyện cả chủ đề và bộ lọc ẩn câu đã trả lời. Chọn câu về Tidiness mở màn luyện. | Trang chủ phiên sẵn có cũng hiện lựa chọn Full Test và từng Part. Màn câu hỏi được kiểm tra ở 390 px sau khi mở cùng URL, trang không cuộn ngang. |
| Chuẩn bị nói | Màn hai cột. Trái có vùng làm bài, nút ghi âm sát đáy và hiển thị phím Space. Phải có tab **AI hỗ trợ**, chỗ ghi chú, vùng phát âm và điều hướng câu. Đề xuất hiện trong thanh dẫn đường và vùng điều hướng bên phải. | Một cột, câu hỏi tiếng Anh ở giữa, nút nghe đề cạnh câu hỏi, ba nút chuẩn bị ngay dưới đề. Bấm **Câu mẫu** mở bảng trượt có văn bản tiếng Anh và nút nghe mẫu. |
| Bắt đầu ghi âm | Thấy nút và phím tắt hiển thị. Chưa thử phím Space. | Bấm nút mic trước khi thu. Hộp điều khoản giải thích lưu/xử lý bản ghi để chấm và có phần đề cập dùng dữ liệu cải thiện/huấn luyện AI. Dừng tại lựa chọn đồng ý. |

**Bằng chứng:** [Trang đầu desktop](../.playwright-mcp/luyennoi-guest-1440.png) · [Trang đầu mobile](../.playwright-mcp/luyennoi-guest-390.png) · [Màn câu hỏi desktop](../.playwright-mcp/luyennoi-question-desktop.png) · [Màn câu hỏi mobile](../.playwright-mcp/luyennoi-question-mobile.png) · [Bảng câu mẫu mobile](../.playwright-mcp/luyennoi-sample-mobile.png) · [Điều khoản trước ghi âm](../.playwright-mcp/luyennoi-consent-mobile.png). Ảnh lưu trong workspace hiện tại.

**Giới hạn.** Chưa quan sát đồng hồ khi đang nói, transcript sau khi thu, phản hồi chấm, số bước luyện lại sau chấm hoặc độ trễ xử lý. Trang tiếp thị giới thiệu chấm từng câu và đưa ví dụ đối chiếu điểm. Các ví dụ do website công bố, chưa phải kiểm định độ chính xác của hệ thống. Chính sách công khai mô tả tùy chọn huấn luyện, nhưng phiên khảo sát dừng trước bước tùy chỉnh hoặc kiểm tra cách hệ thống thực thi tùy chọn. [Ví dụ đối chiếu điểm](https://luyennoi.com/alphafeature/testimonials) · [Chính sách bảo mật](https://luyennoi.com/chinh-sach-bao-mat)

## Chuyển thành quyết định EchoLạc

| Quan sát | Quyết định thiết kế | Cách nghiệm thu |
| --- | --- | --- |
| Desktop có vùng làm bài và vùng hỗ trợ song song. Mobile ưu tiên đề và nút mic. | Dùng bàn học desktop ba vùng cho EchoLạc. Đề, vai khách và trạng thái mic luôn ở vùng chính. Tư liệu hoặc câu mẫu nằm cạnh bài trên desktop và mở theo yêu cầu trên mobile. | Ở 1440 px thấy đề và mic cùng lúc. Ở 360 px mở hỗ trợ rồi đóng và quay lại đúng lượt, không cuộn ngang hay che CTA. |
| Có câu mẫu ngay ở màn câu hỏi. Bảng mẫu tự mở theo yêu cầu trên mobile. | Cung cấp nghe mẫu, từ khóa, câu mở đầu từ bài đã duyệt. Nói có thể bắt đầu ngay, gợi ý luôn là tùy chọn. | Trong lượt A2, mở câu mẫu và quay về đúng câu hỏi. Người học có thể bỏ qua hỗ trợ, mở bài nói theo kịch bản. |
| Hộp giải thích dữ liệu xuất hiện tại điểm bắt đầu thu. | Giải thích micro ngay trước khi xin quyền. Khi cần gửi dữ liệu cho chấm, xin theo mục đích của EchoLạc. Giữ luồng nói theo mẫu khi thiếu quyền hoặc điều kiện live. | Từ chối mic vẫn hoàn tất kịch bản. Không gửi bản ghi. Kiểm tra riêng khi đủ điều kiện theo PRD §9. |

**Giả thuyết cần thử với người học.** Mẫu hiển thị tại chỗ có thể giảm thời gian chuẩn bị. Phản hồi một việc cần sửa có thể giúp người học nói lại dễ hơn. Chưa có quan sát sau khi chấm để quy hai hiệu ứng đó cho Luyennoi.com.

## Kịch bản khảo sát người dùng EchoLạc

Cho người tham gia mở Ngũ Hành Sơn trên desktop, tìm bài A2, nghe một gợi ý và trả lời câu hỏi của du khách bằng hai câu. Sau đó mở cùng bài trên mobile trong một lượt thử riêng. Ghi số thao tác và thời gian tới lúc họ bắt đầu nói. Có thể quan sát trực tiếp và ghi chú ẩn danh mà không thu âm. Nếu thử với học sinh, làm theo điều kiện thử nghiệm và đồng ý ở PRD §9.

1. Bạn nhìn vào đâu để biết mình phải nói gì?
2. Lúc bí từ, bạn tìm gợi ý ở đâu? Nội dung nào giúp bạn nói tiếp?
3. Có bước nào khiến bạn ngập ngừng trước khi nói hoặc quay lại lượt đang làm?
4. Nếu được thử lại ngay, bạn muốn sửa điều gì trong câu vừa nói?
