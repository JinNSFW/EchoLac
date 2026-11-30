# Phương án ước lượng CEFR cho "Kể chuyện quê hương 1 phút"

Trạng thái: **đề xuất, chưa triển khai**. Tài liệu này không đổi phạm vi sản phẩm. Nguồn chuẩn vẫn là [PRD §7](../EchoLac_PRD.md#assessment) (E-04, §7.3–7.4).
Ngày lập: 30/11/2026. Mọi khẳng định bên ngoài đều có URL. Chỗ nào chưa kiểm được bằng nguồn gốc thì ghi "chưa xác minh".

## 0. Bối cảnh và ràng buộc

- Luồng hiện tại: ghi âm tối đa 60 giây, rồi `voice-practice` gửi lên Groq Whisper (`whisper-large-v3-turbo`, xem `supabase/functions/_shared/pronounce.ts`). Bản chép lời sau đó được LLM góp ý (Groq `openai/gpt-oss-20b`, dự phòng bằng Cloudflare, xem `_shared/ai.ts`). Hiện chưa hiện cấp CEFR (`docs/handoff-codex.md`).
- Ràng buộc: chỉ dùng free tier; đây là sản phẩm thật nên không có điểm giả; **không lưu âm thanh**. Hệ quả: tín hiệu nào cần âm thanh thì phải tính ngay trong request, sau đó chỉ giữ số liệu tổng hợp.
- Whisper trả về `segments` có `avg_logprob`, mã đã đọc trường này. Khoảng thời gian của từng đoạn cho phép suy ra tốc độ nói và các quãng ngừng ở mức thô. Tôi chưa xác minh trong phiên này xem request hiện có bật timestamp cấp từ hay không.
- PRD §7.3 đã yêu cầu ghi rõ đây là ước lượng, không phải chứng chỉ. B2–C1 là vùng ít bằng chứng nhất.

### Rủi ro chung cho mọi phương án

1. **Lỗi ASR:** Whisper có thể "sửa" giúp lỗi phát âm hoặc ngữ pháp, khiến bản chép lời trông giỏi hơn thực tế. Nó cũng có thể chép sai từ hiếm như tên địa danh hay món ăn. PRD §7.2 đã ghi rủi ro "recognition may normalise a mispronunciation".
2. **Mẫu 1 phút quá ngắn:** khoảng 60–150 từ (ước tính của tài liệu này, chưa đo trên dữ liệu thật). Các chỉ số đa dạng từ vựng kém ổn định khi văn bản ngắn. Một nghiên cứu (luận án) ghi nhận rằng với lời nói, các chỉ số này cần độ dài cố định lớn hơn so với bài viết ([MSU ETD 4540](https://d.lib.msu.edu/etd/4540/FULL_TEXT/view)).
3. **Chủ đề quen thuộc:** "quê hương" là chủ đề đã tập trước. Người học có thể học thuộc một đoạn văn mẫu, làm điểm cao giả.
4. **Bản chép lời khác lời nói thật:** văn bản làm mất ngữ điệu, trọng âm, quãng ngừng và cách tự sửa. Độ trôi chảy và phát âm, hai trong bốn tiêu chí ở PRD §7.1, gần như không đo được từ văn bản.
5. **Lệch phạm vi CEFR:** CEFR mô tả năng lực qua nhiều nhiệm vụ. Một bài độc thoại chỉ ứng với một vài thang mô tả, nên tối đa chỉ cho được một "dấu hiệu" về cấp độ.

## 1. Phương án 1: Tra cứu cấp độ từ vựng (CEFR-J / EVP)

**Cách hoạt động.** Tách từ và lemmatize bản chép lời, gán mỗi lemma một cấp A1–C2 theo danh sách từ, rồi tính phân bố: tỷ lệ từ ở mỗi cấp và cấp cao nhất xuất hiện ổn định (ví dụ cấp mà ≥ N từ khác nhau đạt tới). Loại khỏi phép tính các danh từ riêng và từ mục tiêu của bài (cao lầu, Hội An…) để chúng không đẩy cấp lên.

**Dữ liệu và giấy phép.**
- **CEFR-J Wordlist v1.6** (cập nhật 24/3/2020). Bản quyền thuộc Tono Laboratory, TUFS. Danh sách "can be used for both research and commercial purposes" với điều kiện ghi nguồn đúng: "The CEFR-J Wordlist Version 1.6. Compiled by Yukio Tono, Tokyo University of Foreign Studies." Được phép tạo danh sách phái sinh nếu trích dẫn bản gốc. Nếu dự án thương mại cần nhóm CEFR-J giám sát thì phải liên hệ trước ([cefr-j.org/download](https://www.cefr-j.org/download.html)). Có thể lưu offline trong `content/`.
- **English Vocabulary Profile (EVP, Cambridge):** **chưa xác minh** được điều khoản hiện hành. Trang terms cũ `englishprofile.org/wordlists/terms-of-use` trả về 404 khi kiểm tra ngày 30/11/2026. Các nguồn thứ cấp cho biết EVP cần đăng ký và có lúc chỉ "free for a limited time" ([Merlot](https://www.merlot.org/merlot/viewMaterial.htm?id=1070739)). Thông tin của English Profile miễn phí cho mục đích phi thương mại ([Wikipedia](https://en.wikipedia.org/wiki/English_Profile)). Ngoài ra không được quảng bá sản phẩm thương mại là "English Profile informed" khi chưa có văn bản cho phép ([xeniglossa.gr](https://xeniglossa.gr/paidagogika-themata/1834/a1-c2-english-vocabulary-profile)). Nội dung của Cambridge nói chung cấm trích xuất hay phân phối khi chưa xin phép ([Cambridge terms](https://www.cambridge.org/ereviews/terms-use)). **Kết luận: không tải, không scrape, không nhúng EVP vào ứng dụng** cho tới khi có văn bản cho phép từ Cambridge (liên hệ englishprofile@cambridge.org; địa chỉ này lấy từ nguồn thứ cấp, chưa xác minh).

**Rủi ro độ chính xác.** Danh sách từ đo **từ vựng mà người học dùng**, không đo năng lực nói. Mẫu ngắn khiến chỉ một hai từ hiếm cũng làm lệch kết quả. Một từ đa nghĩa sẽ bị gán cấp theo nghĩa dễ nhất. Lỗi ASR có thể tạo ra từ người học không hề nói. Phương án không cho thông tin về ngữ pháp, độ trôi chảy hay phát âm.

**Chi phí free tier.** Bằng 0. Chạy thuần JS trên máy hoặc trong Edge Function, không gọi API.
**Công sức.** Thấp đến trung bình: chuyển đổi CSV, viết lemmatizer đơn giản (bảng biến thể của chính CEFR-J), viết hàm thuần và test.
**Kiểm định.** So phân bố cấp từ vựng với nhãn giáo viên (§6). Dự kiến dùng làm **đặc trưng** cho phương án 4, không đứng riêng.
**UI được phép nói.** Không hiện cấp. Chỉ được mô tả, ví dụ:
- vi: "Bài nói dùng 6 từ ở mức B1 trở lên (theo CEFR-J Wordlist)."
- en: "You used 6 words at B1 level or above (CEFR-J Wordlist)."

## 2. Phương án 2: Chỉ số độ phức tạp từ vựng và cú pháp

**Cách hoạt động.** Tính trên bản chép lời:
- Từ vựng: TTR (rất nhạy với độ dài, không nên dùng), MATTR, MTLD, HD-D.
- Cú pháp: độ dài trung bình của T-unit hoặc AS-unit, số mệnh đề trên mỗi T-unit, độ dài mệnh đề, tỷ lệ mệnh đề phụ.
- Độ trôi chảy thô lấy từ timestamp của segment Whisper (tính tại chỗ, không lưu âm thanh): số từ/phút và số quãng ngừng dài giữa các segment.

**Bằng chứng về quan hệ với năng lực.**
- Với lời nói L2, Kyle và cộng sự đã kiểm tra độ tin cậy (độc lập độ dài, ổn định giữa các task) và độ giá trị (tương quan với điểm năng lực) của các chỉ số đa dạng từ vựng ([SSLA](https://www.cambridge.org/core/journals/studies-in-second-language-acquisition/article/abs/evaluating-evidence-for-the-reliability-and-validity-of-lexical-diversity-indices-in-l2-oral-task-responses/E51955F0291E21A916CD2C4787508B80)). Tôi chưa đọc được bảng số liệu nên không trích con số nào.
- Trên Trinity Lancaster Corpus (lời nói), MTLD ổn định nhất khi độ dài thay đổi, còn MATTR liên hệ mạnh nhất với năng lực ([CORE 74069122](https://core.ac.uk/works/74069122)).
- Cú pháp: tổng hợp của Ortega (2003) về **bài viết** L2 cho thấy MLS, MLTU, MLC và C/TU tăng tuyến tính theo năng lực. Tuy vậy phải có khoảng một năm học trở lên thì khác biệt mới có ý nghĩa ([Ortega 2003](https://www.scribd.com/document/495828145/ortega2003)). Tôi chưa tìm được meta-analysis riêng cho **lời nói**, nên chưa xác minh được quan hệ tương ứng ở lời nói.

**Rủi ro.** Lời nói không có dấu câu. Cách Whisper tự chấm câu sẽ quyết định ranh giới câu và T-unit, nên các chỉ số cú pháp phụ thuộc mạnh vào ASR. Cần quy tắc tách AS-unit riêng. 60–150 từ là dưới ngưỡng ổn định của nhiều chỉ số (rủi ro chung #2). Bài học thuộc có thể có độ phức tạp cao. Các chỉ số chỉ phân biệt được các khoảng năng lực xa nhau; không có tài liệu nào xác nhận chúng tách nổi các cấp CEFR liền kề trên một mẫu 1 phút (chưa xác minh).

**Chi phí.** Bằng 0 nếu tự viết bằng JS. Công cụ chuẩn như L2SCA ([Wikipedia](https://en.wikipedia.org/wiki/L2_Syntactic_Complexity_Analyzer)) cần parser Java hoặc Python, không chạy được trong Edge Function (Deno).
**Công sức.** Trung bình: các chỉ số từ vựng đơn giản. Chỉ số cú pháp cần parser hoặc LLM gán nhãn mệnh đề, và cách nào cũng phải tự kiểm định.
**Kiểm định.** Như §6. Tính thêm tương quan của từng chỉ số với điểm giáo viên để chọn đặc trưng.
**UI.** Chỉ dùng làm phản hồi tiến bộ cho chính người học, không quy ra cấp CEFR:
- vi: "Bạn nói khoảng 95 từ/phút, dùng 4 câu ghép, nhiều hơn lần trước."
- en: "About 95 words per minute and 4 complex sentences, more than last time."

## 3. Phương án 3: LLM chấm theo rubric CEFR Companion Volume (2020)

**Cách hoạt động.** Đưa cho LLM bản chép lời cùng thời lượng, tốc độ nói và các quãng ngừng (lấy từ segment). Kèm theo là các descriptor của **Spoken production → Sustained monologue: Describing experience**, thang chất lượng (range, accuracy, fluency, coherence) và tuyên bố ASR không đáng tin ở đoạn nào. Model trả JSON qua tool use: cấp cho từng tiêu chí, bằng chứng trích từ bản chép lời, mức tin cậy, và giá trị `insufficient` nếu mẫu quá ngắn. Validate bằng `zod` trước khi dùng.

**Nguồn descriptor.** CEFR Companion Volume (Council of Europe, 2020), bản PDF chính thức: [rm.coe.int/16809ea0d4](https://rm.coe.int/16809ea0d4). Bản này cập nhật CEFR 2001. Văn bản descriptor phải chép từ PDF chính thức. Các ví dụ thứ cấp tôi thấy (A1 "Can describe him/herself…", B1 "Can give detailed accounts of experiences, describing feelings and reactions") **chưa đối chiếu** với bản 2020. Về giấy phép: trích descriptor trong prompt để sử dụng giáo dục nhiều khả năng được chấp nhận, nhưng điều khoản tái sử dụng của CoE **chưa xác minh**. Cần kiểm tra trang bản quyền trong PDF.

**Bằng chứng.** Bannò và cộng sự (Cambridge) chạy Qwen 2.5 72B zero-shot với can-do descriptors trên bản chép lời của S&I Corpus. Kết quả được mô tả là "competitive", vượt mô hình BERT huấn luyện riêng, nhưng thua speech LLM fine-tune ([arXiv 2507.10200](https://arxiv.org/abs/2507.10200)). Trang abstract không cho số liệu nên không trích. Lưu ý: nghiên cứu này dùng model 72B và dữ liệu khác với EchoLạc. Kết quả **không chuyển sang được** `gpt-oss-20b` cho người học Việt Nam nếu chưa tự kiểm định.

**Rủi ro.** LLM có thể bám theo độ dài văn bản hoặc độ "trơn" của bản chép lời. Kết quả biến động giữa các lần chạy (cần temperature 0 và chấm lặp). Provider đổi hoặc ngừng model mà không báo trước: dự án đã gặp chuyện này với `llama-3.1-8b-instant` (`_shared/ai.ts`). Mỗi lần đổi model phải kiểm định lại. Fallback Cloudflare là model khác nên điểm không cùng thang. Rủi ro ASR, mẫu ngắn và chủ đề quen vẫn còn nguyên. Phát âm không đo được.

**Chi phí.** Khoảng 1 lời gọi LLM mỗi bài, gộp vào lời gọi góp ý đã có. Nằm trong quota free tier của Groq hiện dùng; giới hạn cụ thể theo trang Groq, chưa xác minh trong phiên này. Không tốn thêm phí Whisper.
**Công sức.** Trung bình: viết prompt, schema `zod`, chọn cách xử lý khi fallback (khuyến nghị: không hiện cấp khi chạy fallback chưa kiểm định), và bộ test hồi quy trên mẫu đã gán nhãn.
**Kiểm định.** Bắt buộc theo §6, riêng cho từng cặp (provider, model, phiên bản prompt).
**UI.** Chỉ hiện sau khi qua cổng §6, và luôn ở dạng khoảng:
- vi: "Ước lượng tham khảo: A2–B1 (từ một bài nói 1 phút, không phải chứng nhận)."
- en: "Rough estimate: A2–B1 (from one 1‑minute talk, not a certificate)."

## 4. Phương án 4: Kết hợp

**Cách hoạt động.** LLM rubric (PA3) làm tín hiệu chính, thêm các đặc trưng định lượng (PA1 phân bố cấp từ CEFR-J, PA2 MTLD/MATTR, từ/phút, quãng ngừng) để:
1. **Kiểm tra chéo:** nếu LLM nói B2 mà gần như không có từ trên A2 và tốc độ nói rất chậm, đánh dấu "không chắc" và mở rộng khoảng hoặc không hiện cấp.
2. **Hiệu chỉnh:** trên tập có nhãn giáo viên, fit một mô hình thứ tự đơn giản (ordinal logistic hoặc thậm chí bảng ngưỡng) từ điểm LLM và các đặc trưng ra cấp. Chọn ngưỡng sao cho đạt mục tiêu agreement ở §6. Đặt hằng số trong một module chung, có dẫn mã PRD.
3. **Cổng chất lượng mẫu**, không ước lượng khi: dưới khoảng 40 giây hoặc dưới khoảng 50 từ (ngưỡng ban đầu, cần hiệu chỉnh), Whisper `avg_logprob` thấp (ngưỡng đã có trong `pronounce.ts`), hoặc bài có dấu hiệu đọc hay học thuộc (độ trùng cao với bài trước của chính người học).

**Dữ liệu và giấy phép.** CEFR-J (thương mại được, ghi nguồn), CoE descriptors (giấy phép chưa xác minh như PA3), tập nhãn giáo viên do dự án tự thu (cần consent theo PRD §9; chỉ lưu bản chép lời và nhãn, không lưu âm thanh, hoặc lưu âm thanh pilot riêng với consent riêng nếu chủ dự án quyết định).
**Rủi ro.** Mô hình hiệu chỉnh trên tập nhỏ dễ overfit; cần tách tập dev/test. Càng nhiều thành phần thì càng nhiều thứ phải kiểm định lại khi đổi model.
**Chi phí.** Như PA3, thêm phần tính toán cục bộ bằng 0.
**Công sức.** Cao nhất trong bốn phương án, nhưng phần lớn là thu nhãn chứ không phải viết mã.
**UI.** Như PA3. Ngoài ra có thể hiện "Chưa đủ dữ liệu để ước lượng" khi cổng chất lượng mẫu từ chối.

## 5. Bộ dữ liệu có nhãn sẵn (tham khảo)

| Bộ dữ liệu | Nội dung | Giấy phép | Dùng cho EchoLạc |
| --- | --- | --- | --- |
| Speak & Improve Corpus 2025 (Cambridge) | Khoảng 340 giờ lời nói L2 tiếng Anh, có nhãn CEFR holistic A2–C1 ([arXiv 2412.11986](https://arxiv.org/abs/2412.11986), [arXiv 2412.11985](https://arxiv.org/html/2412.11985v2)) | Chỉ "non-commercial research and educational purposes"; cấm dùng trong sản phẩm hay dịch vụ bán hoặc cấp phép ([CUP&A](https://researchdatasets.cambridge.org/datasets/speak-and-improve-corpus-2025)) | Chỉ dùng cho thử nghiệm offline của nhóm nếu EchoLạc được xếp là phi thương mại; **cần đọc toàn văn licence trước khi tải**. Không đưa dữ liệu hay mô hình huấn luyện từ nó vào sản phẩm. |
| EFCamDat (bài viết) | Bài viết của người học EF | Licence riêng, "non‑transferable, revocable" ([User Agreement](https://ef-lab.mmll.cam.ac.uk/assets/pdf/EFCamDat-User-Agreement-2023.pdf)) | Là bài viết, không phải lời nói; ít giá trị. Phạm vi thương mại chưa xác minh. |

Kết luận: **không có bộ dữ liệu miễn phí đã xác minh nào** cho phép kiểm định trong sản phẩm thay cho dữ liệu giáo viên tự gán nhãn trên người học Việt Nam.

## 6. Cách kiểm định (cổng trước khi hiện bất kỳ cấp nào)

Đây là đề xuất của tài liệu này, mở rộng PRD §7.4. Các con số là **mục tiêu dự án**, không lấy từ nguồn ngoài, và chủ dự án cần duyệt.

1. **Mẫu:** thu ít nhất 100 bài "Kể chuyện" 1 phút từ người học pilot (có consent), cố gắng mỗi cấp A1–B2 có ≥ 15 bài, kèm một số bài C1. Không đủ bài C1 thì không hiện C1. PRD §7.4 ghi 30–50 bài cho cả bốn tiêu chí; con số này quá ít để ước lượng agreement theo từng cấp.
2. **Nhãn:** hai giáo viên chấm độc lập, mù với kết quả máy, dùng cùng descriptor CoE (§3). Nghe được âm thanh gốc trong phiên chấm thì tốt nhất; nếu không lưu âm thanh, giáo viên chấm trực tiếp lúc ghi. Bất đồng lớn hơn một cấp thì có người thứ ba phân xử.
3. **Thống kê:**
   - Giữa hai người chấm: exact agreement, adjacent agreement (lệch ≤ 1 cấp) và quadratic weighted kappa (QWK). Nếu giữa hai giáo viên mà agreement còn thấp thì máy không có chuẩn để so; phải sửa rubric trước.
   - Giữa máy và trung bình giáo viên: cùng các chỉ số trên, có khoảng tin cậy (bootstrap), báo riêng từng cấp và ma trận nhầm lẫn.
4. **Cổng đề xuất:** QWK máy–giáo viên không thấp hơn QWK giữa hai giáo viên quá một mức nhỏ do chủ dự án chọn trước khi xem dữ liệu. Adjacent agreement ≥ 90% trên tập test giữ riêng. Không có cấp nào bị máy nâng có hệ thống quá một cấp. Chưa đạt thì **không hiện cấp**.
5. **Kiểm định lại** mỗi khi đổi model, prompt, provider hoặc cấu hình ASR, và ghi kết quả vào tài liệu (không đánh dấu đạt khi chưa chạy).

## 7. Khuyến nghị

- **Làm trước:** Phương án 4 ở dạng tối thiểu. Ghép rubric LLM (PA3) vào lời gọi góp ý sẵn có, thêm hai đặc trưng rẻ là phân bố cấp từ **CEFR-J** và từ/phút lấy từ segment Whisper, cộng cổng chất lượng mẫu. **Không dùng EVP** cho tới khi Cambridge cho phép bằng văn bản.
- **Cổng tối thiểu:** đạt §6, tức ≥ 100 bài có nhãn của hai giáo viên, QWK và adjacent agreement trên tập test giữ riêng, báo từng cấp. Chỉ hiện **khoảng hai cấp liền kề** (ví dụ A2–B1), và chỉ cho các cấp đã có đủ mẫu.
- **Cho tới lúc đó:** giữ trạng thái hiện tại, tức không hiện cấp. Có thể hiện các chỉ số mô tả không quy ra CEFR (số từ, từ/phút, từ CEFR-J ≥ B1), với ghi chú:
  - vi: "Chưa đủ dữ liệu kiểm định để ước lượng cấp CEFR. Các con số dưới đây chỉ để bạn tự so sánh với lần trước."
  - en: "Not enough validated data to estimate a CEFR level yet. These numbers are only for comparing with your earlier attempts."
- Không bao giờ dùng các từ "chứng nhận", "certificate", "official level" hay "trình độ chính thức".

## 8. Việc tiếp theo

1. Chủ dự án duyệt mục tiêu ở §6 (số mẫu, ngưỡng QWK/adjacent) và cập nhật PRD §7.3–7.4 nếu đồng ý. Tài liệu này không sửa PRD.
2. Gửi email xin phép Cambridge về EVP, hoặc chính thức bỏ EVP và chỉ dùng CEFR-J.
3. Chép đúng các descriptor "Describing experience" và các thang chất lượng nói từ PDF chính thức CoE 2020, ghi số trang, và kiểm tra điều khoản tái sử dụng.
4. Kiểm tra request Whisper trong `voice-practice` có trả timestamp segment hoặc từ hay không (chưa xác minh).
5. Lập quy trình thu mẫu pilot có consent cùng biểu mẫu chấm cho giáo viên; chạy chấm máy ở chế độ ẩn (không hiện cho người học) để thu số liệu.
6. Sau khi có số liệu: báo cáo trung thực theo PRD §7.4, kể cả cấp nào chưa đạt.
