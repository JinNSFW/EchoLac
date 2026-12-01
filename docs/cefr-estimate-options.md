# Đánh giá cách chấm nói và ước lượng CEFR trong EchoLạc

## Quyết định ngày 02/12/2026

Triển khai E-04 cho Kể chuyện quê hương 60 giây và Hướng dẫn viên tập sự 30 giây ở chế độ tự nói. Dùng thẻ ước lượng kèm nhãn bắt buộc, mở “Vì sao?” để xem năm tiêu chí và câu trích. Chấm đọc mẫu giữ luồng đối chiếu từ. Đối chứng giáo viên thực hiện sau.

Rubric 2026-12-02-v1 có năm tiêu chí A1–C1. Nó tham chiếu mô tả sản sinh lời nói và độc thoại, đồng thời giới hạn độ liền mạch vào tín hiệu bản chép lời. Tốc độ chỉ hiển thị nếu timestamp đủ dữ liệu. Điểm dùng để phản hồi luyện tập. [Rubric và validator](../supabase/functions/_shared/voice-cefr.ts) · [CEFR Companion Volume, tr. 62–63 và 134](https://rm.coe.int/cefr-companion-volume-with-new-descriptors-2020/16809ea0d4)

Giữ số lượt xử lý và quota của voice-practice. Đầu ra dài hơn được cấp thêm dung lượng trong cùng lượt góp ý. Hàng đợi đồng bộ hiện có lưu bản tóm tắt theo tài khoản vào srs_cards với tiền tố cefr:. Chỉ lưu cấp của từng tiêu chí, khoảng, độ chắc chắn, phiên bản và thời điểm. Hồ sơ và Radar lấy trung vị từng đầu khoảng của ba bài hợp lệ mới nhất. Bản ghi âm, bản chép và trích dẫn không đi vào lịch sử CEFR.

**Trạng thái:** đã triển khai và kiểm thử cục bộ với dữ liệu giả lập. Cập nhật Edge Function và triển khai frontend cùng Kết nối sau khi được chủ dự án cho phép. Phần khảo sát kỹ thuật bên dưới ghi lại hiện trạng trước quyết định này.


**30/11/2026 · Đề xuất kỹ thuật và sư phạm.** Xem [PRD §7](../EchoLac_PRD.md#assessment) và [giáo án mẫu A1–C1](giao-an-noi-cefr-que-huong.md).

## 0. Quyết định

Giữ bài kể 60 giây ở chế độ **phản hồi để luyện tiếp**. Thử rubric dựa trên bản chép lời ở chế độ ẩn bằng chính lượt LLM hiện có, sau đó so với phương án kết hợp trên cùng tập kiểm định. Chỉ thêm đặc trưng đã chứng minh cải thiện kết quả. Chưa hiển thị cấp CEFR. Với bản hiện tại, học viên tự chọn độ khó và app có thể gợi ý bài thử tiếp theo dựa vào mục tiêu đã hoàn thành.

| Kết quả | Ý nghĩa | Cách dùng |
| --- | --- | --- |
| Nhãn bài A1–C1 | Độ khó đề, lượng hỗ trợ và hành động giao tiếp mà bài yêu cầu | Cho phép tự chọn, đổi bài hoặc luyện tiếp theo sở thích |
| Mức hoàn thành một bài | Bằng chứng theo yêu cầu của đề này, ví dụ đưa ra lý do rõ ràng | Củng cố đúng kỹ năng còn thiếu. Sau hai đề khác nhau làm tốt ở cùng độ khó, gợi ý thử bài khó hơn và vẫn cho đổi lại |
| Ước lượng năng lực nói | Khoảng tham khảo cho các nhiệm vụ nói đã được kiểm định | Chỉ xét sau nhiều nhiệm vụ độc thoại và tương tác, có cổng chất lượng và đủ bằng chứng cho mỗi cấp |

## 1. Đường chấm trong mã hiện tại

- [Hộp bài nói](../components/voice-practice.js) kiểm tra khả dụng khi mở nếu đủ điều kiện. Sau khi đồng ý gửi riêng đoạn ghi, [client](../lib/voice-practice.js) giải mã, đổi mẫu về mono 16 kHz rồi đóng gói WAV 16-bit dưới dạng base64. Bài kể tối đa 60 giây, bài hướng dẫn tối đa 30 giây. Kiểm tra trước và gửi clip đều có kiểm tra phiên/quyền ở server. [Hàm voice-practice](../supabase/functions/_shared/voice-practice.ts)
- Hàm giữ chỗ một đơn vị quota mỗi 15 giây, tối đa bốn lượt RPC tuần tự cho một bài kể. Một lần gọi Groq Whisper `whisper-large-v3-turbo` xin `verbose_json` với mốc từ và đoạn. Bài kể hiện đọc `text`, `avg_logprob` và `no_speech_prob`, có ngưỡng ít nhất 5 từ và ít nhất một đoạn đủ tin cậy. Mã gửi yêu cầu timestamp đã được xác nhận. Chưa đo mức đầy đủ hoặc độ chính xác của timestamp trả thật. [Mã gói request](../supabase/functions/_shared/pronounce.ts) · [Groq Speech to Text](https://console.groq.com/docs/speech-to-text)
- Bài kể và hướng dẫn tự nói gửi transcript đã lọc sang một lượt phản hồi logic. Groq `openai/gpt-oss-20b` chạy trước, Cloudflare `@cf/google/gemma-4-26b-a4b-it` là dự phòng nếu có cấu hình. Một lượt logic có thể phát sinh hai request đến hai nhà cung cấp. Server kiểm tra JSON và các đoạn trích có trong transcript trước khi trả. Prompt hiện yêu cầu góp ý và cấm xếp cấp. Hướng dẫn đọc theo mẫu trả số từ khớp trên số từ mẫu, bỏ qua LLM. [Hàm phản hồi](../supabase/functions/_shared/voice-practice.ts) · [Các provider](../supabase/functions/_shared/ai.ts)
- AI Talk chép trên máy rồi người học tự gửi chữ đã xem lại qua `converse`. Lượt đó không tự ghi điểm vào Radar. Bài đọc trong Gia sư dùng `pronounce` và có thể cập nhật trục độ khớp từ. Whisper có thể tự chuẩn hóa lỗi hoặc nhận sai tên riêng. Điểm khớp từ, tốc độ và độ tin cậy ASR không cho biết âm vị, trọng âm hoặc năng lực nói tổng thể. Radar hiện chưa hiển thị CEFR. [Gia sư](../lib/tutor.js) · [Radar](../pages/radar.js) · [PRD](../EchoLac_PRD.md#assessment)

## 2. Bốn phương án

| Phương án | Đo được | Sai lệch và cách từ chối chấm | Chi phí tăng thêm so với bài kể hiện tại | Cách kiểm |
| --- | --- | --- | --- | --- |
| 1. Tra CEFR-J hoặc EVP | Mức từ được tra thấy trong bản chép | Từ đa nghĩa, tên riêng, từ gợi ý và một vài từ hiếm có thể chi phối. Loại tên riêng và từ do đề cho khỏi đặc trưng, báo tỷ lệ từ tra được. Mẫu quá ít thì bỏ chỉ số | 0 API, cần bảng phiên bản và chuẩn hóa từ loại | Đo hiệu quả theo độ dài và chủ đề. So thêm với cùng chỉ số trên transcript do người chép |
| 2. Chỉ số từ vựng, cú pháp, nhịp | Đa dạng từ và dấu hiệu nhịp ở mức thô | TTR lệ thuộc chiều dài. MATTR cần đủ từ cho cửa sổ cố định. Dấu câu ASR và ranh giới đoạn không đủ để chấm cú pháp hoặc đo các khoảng im lặng nhỏ. Bỏ tín hiệu nếu mẫu hoặc timestamp thiếu | 0 API cho đếm từ và chỉ số đơn giản. Parser riêng tăng công sức và cần chuẩn đối chứng | So theo độ dài cố định, nhiều đề cùng người. Với nhịp, kiểm tra mẫu thời gian thủ công trên dữ liệu được phép |
| 3. LLM dùng rubric từ bản chép | Hoàn thành đề, cách tổ chức ý, từ vựng và ngữ pháp thể hiện trong transcript | Học thuộc, đề quen, lời quá ngắn hoặc ASR sửa hộ làm lệch. Yêu cầu dẫn chứng, đánh dấu tiêu chí thiếu dữ liệu và từ chối khi trích dẫn sai hoặc lệch đề | 0 request thêm khi gộp vào góp ý, thêm token và kiểm tra schema. Chạy chấm riêng tốn thêm 1 LLM request cho mỗi lần chấm | Cùng rubric, cùng bài và cùng nhãn giáo viên. Chạy lặp để đo ổn định theo phiên bản model, prompt và ASR |
| 4. Kết hợp | Bằng chứng phương án 3 cộng các đặc trưng đã qua kiểm định | Dễ nâng sai khi dùng từ hiếm hoặc hạ sai người nói chậm. Mặc định tín hiệu phụ vắng mặt được ghi thiếu, không thay bằng 0. Xung đột mạnh thì yêu cầu bài mới | 0 request thêm nếu tính đặc trưng từ cùng transcript. Tốn thêm công dữ liệu, hiệu chỉnh và theo dõi | So rubric đơn giản với từng nhóm đặc trưng trên cùng mẫu. Chỉ giữ khi cải thiện trên tập giữ riêng và không làm xấu rõ rệt nhóm nào |

Dùng *Overall oral production* và *Sustained monologue: describing experience* (tr. 62), *giving information* (tr. 63), cùng Phụ lục 3 (tr. 183–185) và *Phonological control* (tr. 134) làm khung tham chiếu. Dùng tiêu chí tự viết cho nhiệm vụ EchoLạc. PDF có thông báo hạn chế sao chép, nên cần kiểm tra quyền trước khi nhúng nguyên văn các thang vào mã hoặc prompt sản phẩm. [Council of Europe, CEFR Companion Volume 2020](https://rm.coe.int/cefr-companion-volume-with-new-descriptors-2020/16809ea0d4)

Nghiên cứu của Bannò và cộng sự thử chấm từ transcript trên Speak & Improve bằng Qwen 2.5 72B. Kết quả cung cấp một hướng thử nghiệm, còn model và tập người học của EchoLạc phải kiểm định riêng. Nghiên cứu của Kyle và cộng sự cung cấp cách xét độ tin cậy và giá trị của chỉ số đa dạng từ trong lời nói L2. Dùng các chỉ số như đặc trưng thử nghiệm, tránh lấy làm ngưỡng xếp cấp trực tiếp. [Bannò và cộng sự](https://arxiv.org/abs/2507.10200) · [Kyle và cộng sự](https://www.cambridge.org/core/journals/studies-in-second-language-acquisition/article/abs/evaluating-evidence-for-the-reliability-and-validity-of-lexical-diversity-indices-in-l2-oral-task-responses/E51955F0291E21A916CD2C4787508B80)

## 3. Dữ liệu và quyền sử dụng

| Nguồn | Quyết định |
| --- | --- |
| CEFR-J Wordlist 1.6 | Trang chính thức cho phép dùng nghiên cứu và thương mại có ghi nguồn. Có thể thử làm đặc trưng từ vựng cụ thể, ghi phiên bản, điều khoản và nguồn khi đóng gói. Chưa thêm dữ liệu ở lượt này. [Điều khoản CEFR-J](https://www.cefr-j.org/download.html) |
| EVP | Quyền trích xuất và phân phối trong EchoLạc chưa được xác nhận. Tạm bỏ khỏi thử nghiệm. |
| Speak & Improve Corpus 2025 | Dữ liệu nói L2 với nhãn CEFR tham khảo. Giấy phép giới hạn mục đích nghiên cứu và giáo dục phi thương mại. Chỉ xem xét nghiên cứu offline nếu mục đích và cách sử dụng phù hợp điều khoản, chưa tải hay nhúng. [Cambridge, Licence Agreement](https://researchdatasets.cambridge.org/datasets/speak-and-improve-corpus-2025) |
| EFCamDat | Dữ liệu bài viết và có thỏa thuận cấp phép riêng. Không chọn để kiểm định nói. [EFCamDat User Agreement](https://ef-lab.mmll.cam.ac.uk/assets/pdf/EFCamDat-User-Agreement-2023.pdf) |
| Mẫu EchoLạc | Lượt này dùng fixture tổng hợp. Đợt kiểm định thực chỉ bắt đầu sau khi có phê duyệt và cơ chế đồng ý phù hợp. Ưu tiên giáo viên chấm trực tiếp và đồng bộ nhãn với bài đang đánh giá, giữ dữ liệu tối thiểu theo PRD. [Quyền riêng tư](../EchoLac_PRD.md#privacy) |

## 4. Kiểm định trước khi hiện mức

1. **Soạn nhiệm vụ.** Mỗi người làm một đề quê hương và một đề mới tương đương có câu hỏi tương tác chưa thấy trước. Ghi rõ mức hỗ trợ, thời gian chuẩn bị, đề và thiết bị. Giữ ý nghĩa tương đương giữa các biến thể. Dùng cùng bộ bài hợp lệ cho hai phương án.
2. **Tạo chuẩn giáo viên.** Hai giáo viên nghe bài và chấm độc lập, không biết kết quả máy. Dùng [rubric](giao-an-noi-cefr-que-huong.md#rubric) để ghi bằng chứng theo nhiệm vụ. Với nhãn mức nói, giáo viên đối chiếu riêng các thang CEFR phù hợp và bài neo đã thống nhất trong vòng hiệu chuẩn. Cho phép ghi “chưa đủ bằng chứng”. Chốt nhãn đồng thuận sau khi lưu nhãn độc lập. Bất đồng hơn một cấp nhờ người thứ ba phân xử. Nhãn mỗi nhiệm vụ và mức tổng hợp của nhiều nhiệm vụ được lưu riêng.
3. **Chia dữ liệu theo người học.** Dùng tập phát triển để sửa rubric và ngưỡng. Giữ tập cuối đến khi khóa prompt và quy tắc. Gộp cả lần nói lại của một người vào cùng tập. Có đề chưa thấy ở tập cuối. Mốc 30–50 bài trong PRD phù hợp khảo sát ban đầu. Mốc 100 bài trong bản đề xuất trước là giả định, không bảo đảm đủ từng cấp. Lập cỡ mẫu theo số người độc lập từng cấp và độ rộng khoảng tin cậy. Thiếu B2 hoặc C1 thì giữ cấp đó ngoài phạm vi hiển thị.
4. **Báo kết quả.** Exact agreement là tỷ lệ trùng mức, adjacent agreement là tỷ lệ lệch tối đa một mức, QWK giảm điểm mạnh hơn khi lệch xa và hiệu chỉnh theo mức đồng thuận ngẫu nhiên. Báo cả giáo viên–giáo viên và máy–nhãn chuẩn. Báo ma trận nhầm lẫn, thiên lệch lên/xuống, tỷ lệ được chấm và tỷ lệ từ chối theo cấp, đề, độ dài, thiết bị. Khoảng tin cậy bootstrap theo người. Với khoảng hai mức, báo tỷ lệ nhãn nằm trong khoảng cùng độ rộng khoảng và tỷ lệ từ chối.
5. **Chốt cổng trước khi thấy tập cuối.** Có thể dùng adjacent ≥90% làm ngưỡng thử, kết hợp với độ đồng thuận giáo viên, dung sai QWK và độ bao phủ tối thiểu đã duyệt. Báo kết quả trên toàn bộ bài và trên tập máy chịu chấm để tránh kết quả đẹp nhờ từ chối quá nhiều. Không ép đủ 40 giây hay 50 từ cho mọi cấp. Bài A1 ngắn vẫn nhận được góp ý nếu có bằng chứng. Hiệu chỉnh cổng theo yêu cầu nhiệm vụ và báo độ bao phủ ở từng cấp.
6. **Hiển thị và kiểm soát thay đổi.** Khi thiếu bằng chứng, hiển thị “Chưa đủ dữ liệu để ước lượng” hoặc chỉ hiện góp ý theo đề. Sau khi qua cổng, cân nhắc khoảng tham khảo hẹp trong phạm vi nhiệm vụ đã kiểm định và báo số nhiệm vụ dùng để ước lượng. Kiểm định riêng fallback, đổi ASR, model hoặc prompt. Trong khi chưa đạt, Cloudflare chỉ trả góp ý luyện tập.

## 5. Hiệu năng và khả năng phục vụ

```text
Dừng thu → nghe lại hoặc chọn gửi → đồng ý → giải mã và đóng gói WAV
        → upload → xác thực/quyền/quota → Whisper x1 → kiểm chất lượng
        → rubric + góp ý trong một lượt LLM → kiểm schema → hiển thị
```

Đo từ lúc bấm **Gửi** sau đồng ý đến lúc hiện góp ý. Đo riêng thời gian xử lý bản ghi, vận chuyển, kiểm quyền/quota, ASR, LLM và render theo p50/p95. Ghi thời gian nhận byte đầu, thời gian xác thực phản hồi xong và tỷ lệ lỗi theo bước. Dùng timing tổng hợp, model, thời lượng và nhóm lỗi. Không ghi clip, transcript hay thông tin nhận dạng. Bảng dưới là **ngân sách thử**, chưa có số đo thực tế.

| Bước | Mục tiêu p95 ban đầu |
| --- | ---: |
| Giải mã và đóng gói trên điện thoại | 0,8 s |
| Upload trên mạng thử 5 Mbps upstream | 5 s |
| Edge xác thực phiên, đồng ý và giữ quota | 1,2 s |
| Whisper | 4 s |
| Góp ý và xác thực JSON | 3 s |
| Render | 0,2 s |

Mục tiêu end-to-end để kiểm tra là p50 ≤8 s và p95 ≤15 s ở cấu hình mạng trên. Đo end-to-end trực tiếp vì tổng các p95 thành phần không đại diện p95 toàn luồng. WAV 60 giây dài khoảng 1,92 MB, base64 khoảng 2,56 MB trước vỏ JSON. Tách tải lần đầu của AI Talk khỏi bài kể vì model ASR cục bộ thuộc luồng khác. Đo cold/warm và dung lượng tải thật trên Android tầm trung và Safari iPhone, với đoạn 15/30/60 giây, Wi-Fi và cấu hình mạng hạn chế. Báo số lần lặp, máy, phiên bản trình duyệt và các ca timeout/429, kể cả ca dừng. Dùng clip tổng hợp hoặc mẫu được phép.

### Hạn mức và lưu lượng

| Lớp | Hạn mức và ý nghĩa |
| --- | --- |
| Ứng dụng | Pronunciation 30 đơn vị/người và 150 đơn vị/dự án mỗi ngày UTC. Một bài kể đủ 60 giây dùng 4 đơn vị, tối đa 7 bài/người và 37 bài/dự án nếu không có lượt khác. Bài kể có gửi góp ý dùng thêm quota chat 40/người và 100/dự án. Hạn mức dùng chung với các luồng khác. Giữ hạn mức không đổi trong đề xuất. [Quota nói](../supabase/migrations/0010_pron_quota.sql) · [Quota chat](../supabase/migrations/0006_ai_privacy.sql) |
| Groq Free | Bảng công khai liệt kê Whisper Turbo 20 yêu cầu/phút, 2.000/ngày, 7.200 giây audio/giờ, 28.800/ngày. GPT-OSS 20B có 30 yêu cầu/phút, 1.000/ngày, 8.000 token/phút, 200.000/ngày. Kiểm lại Limits của tổ chức trước thử tải. [Groq Free Plan Limits](https://console.groq.com/docs/rate-limits) |
| Cloudflare | Dự phòng góp ý có hạn mức tính theo Neurons, cần đo mức dùng thật và kiểm giới hạn trên tài khoản. [Workers AI Pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/) |

Ví dụ **giả định** 20 người gửi một bài 60 giây mỗi người dùng 80 đơn vị nói, tối đa 20 lượt chat logic và 1.200 giây audio. Dự trù thêm 20% cho thử lại thì thành 96 đơn vị, 24 lượt và 1.440 giây. Nếu dồn 24 lượt vào một phút thì vượt 20 RPM của Whisper. Với giả định 800 token/lượt trên Groq, 10 lượt/phút dùng hết 8.000 TPM trước khi tính hội thoại khác. Đo token thực, chừa khoảng dự phòng và hạ tốc độ nhận ở cao điểm. Lỗi 429 thì tôn trọng `Retry-After`, giữ bài tự luyện và tránh vòng lặp retry.

### Thứ tự tối ưu

1. **Đo đường hiện tại và giữ một lần ASR.** So rubric gộp với hai lượt LLM trên cùng đầu vào. Hai lượt tăng thêm một request và ngân sách token, kể cả khi chạy song song sau ASR. Chỉ giữ hai lượt nếu cải thiện đáng kể chất lượng mà vẫn đạt ngân sách. Khi server trả góp ý thiếu trường rubric, giữ góp ý dùng được và để mức đánh giá trống.
2. **Thử giữ quota theo lô nguyên tử.** Từ tối đa bốn RPC còn một RPC cho cùng số đơn vị. Kiểm tra tranh chấp đồng thời, từ chối thiếu quota mà không trừ một phần, và giữ trần cũ. Ưu tiên nếu trace cho thấy RPC ảnh hưởng p95 hoặc lượt bị trừ một phần làm mất khả năng luyện tiếp.
3. **Thử gửi WAV nhị phân.** Giảm lý thuyết khoảng 25% kích thước phần audio so với base64. Giữ nguyên kiểm quyền, cổng consent và giới hạn body. Chỉ thay đổi giao thức nếu benchmark trên mạng chậm cho thấy lợi ích và các trình duyệt mục tiêu vẫn hoạt động.
4. **Thử chỉ yêu cầu timestamp đoạn khi đủ cho mục tiêu chấm.** So transcript, cổng chất lượng và độ trễ với bản hiện tại. Đo thời gian mong đợi bằng đề mới và tiêu chí giao tiếp. Tránh cắt clip cho nhanh nếu làm mất đoạn kết.
5. **Giữ phản hồi hữu ích khi lỗi.** Cho biết đang xử lý, cho phép hủy và quay về timer/nghe lại/tự kiểm. Chỉ hiện nội dung xong bước kiểm schema. Thử fixture im lặng, clip ngắn, tên riêng, đọc thuộc, transcript sai và quota cạn trước khi mở rộng.
