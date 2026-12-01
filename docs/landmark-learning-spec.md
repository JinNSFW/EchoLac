# EchoLạc · Một địa danh, nhiều cách học

**Bản đề xuất v0.1 · 30/11/2026.** Dành cho hai agent triển khai. Sau khi chủ dự án duyệt, đưa hành vi sản phẩm và tiêu chí đã duyệt vào PRD §5.7. Hợp đồng kỹ thuật ở §5 của tài liệu này. [Prompt soạn bài](lesson-authoring-prompt.md) là tài liệu vận hành riêng.

## 1. Lát cắt đầu tiên

Cho người học mở cùng một địa danh từ thư viện hoặc Camera (bản đồ đã bỏ ngày 01/12/2026; luồng chính là chụp ảnh → thông tin địa danh → cách học, xem PRD §5.7), đọc tư liệu, nghe một mẫu tiếng Anh, tập trả lời du khách và làm quiz củng cố. Người học có thể vào từng phần trực tiếp. Tình huống nói tạo giá trị chính: dùng dữ kiện địa phương để trả lời một câu hỏi thực tế và sửa câu trả lời sau phản hồi.

Chọn **Ngũ Hành Sơn · văn khắc Ma Nhai**. Kho có địa danh `marble-mountains` và tình huống A2 thử nghiệm `marble`. Ma Nhai có nguồn chính thức đủ cụ thể để viết hai bài từ một bộ dữ kiện. Hai nội dung hiện có cần được rà soát trước khi tái sử dụng cho bản phát hành. Tên địa danh giữ nguyên cho cả hai cấp. [Danh mục địa danh](../assets/data/locations.js#L116) · [Tình huống A2 hiện có](../content/scenarios.js#L41) · [Cục Di sản văn hóa](https://dsvh.gov.vn/le-don-nhan-bang-ghi-danh-ma-nhai-tai-danh-thang-ngu-hanh-son-la-di-san-tu-lieu-thuoc-chuong-trinh-ky-uc-the-gioi-khu-vuc-chau-a-thai-binh-duong-22096)

| Cấp | Mục tiêu nói | Mẫu nhiệm vụ |
| --- | --- | --- |
| A2 | Chỉ cho du khách biết Ma Nhai là gì và có thể thấy ở đâu bằng 2–3 câu ngắn. | Du khách hỏi “What is Ma Nhai? Where can I see it?” Có gợi ý hai từ khóa và câu mở đầu tùy chọn. |
| B1 | Giải thích các văn khắc ghi lại điều gì và nêu một lý do nên quan sát chúng. | Du khách hỏi “What can these inscriptions tell us?” Người học nối hai ý với một dẫn giải, rồi trả lời câu hỏi tiếp nối. |

Áp dụng R-01–R-04, R-13 và X-03. CEFR ở đây là độ khó bài, không tự thay đổi CEFR hồ sơ. Nội dung prompt và phản hồi tiếng Anh phục vụ bài nói giữ tiếng Anh. Điều hướng, chỉ dẫn, giải thích và lỗi theo VN/EN. Nghĩa từ tiếng Việt là dữ liệu học bắt buộc theo R-02.

**Căn cứ khảo sát.** Luyennoi.com cho vào một câu từ danh sách chủ đề. Màn desktop đặt nhiệm vụ và hỗ trợ song song. Mobile ưu tiên đề, mic và mở câu mẫu theo yêu cầu. EchoLạc áp dụng cách đặt hỗ trợ cạnh nhiệm vụ, giữ đề tiếng Anh dễ nhìn cả khi có tư liệu, và kiểm tra đóng gợi ý không làm mất lượt. Phần chấm và luyện lại sau chấm chưa được kiểm tra. Quy tắc phản hồi của đặc tả lấy từ PRD và cần thử với người học EchoLạc. [Báo cáo khảo sát Luyennoi.com](luyennoi-web-survey.md)

## 2. Mã hiện tại và điểm tích hợp

| Phần | Hiện có | Việc triển khai |
| --- | --- | --- |
| Điểm vào | Camera chuyển đến `#learn/<id>`. Màn học có Khám phá, Học tiếng Anh, Luyện nói. Router dọn phiên mic, camera và âm thanh khi đổi màn. | Nâng màn `learn` thành trang địa danh theo cấp. Thêm liên kết từ thẻ thư viện và `#landmark-map` tới cùng URL. Giữ đường liên kết cũ. Tách lựa chọn cấp khỏi trạng thái camera. |
| Roleplay | `pages/scenario.js` và `lib/roleplay.js` có chuẩn bị từ, kịch bản, giọng đọc và chế độ live nếu đủ điều kiện. | Adapter bài đã duyệt sang engine cũ bằng bảng ánh xạ ID rõ ràng. Trả lại địa danh và đúng cấp khi kết thúc. Tránh sửa dữ liệu quiz hoặc điểm của các bài khác. |
| Nghe và quiz | `lib/speech.js` có TTS. Quiz Đà Nẵng tải ngân hàng và khôi phục theo phiên bản. | Tái sử dụng TTS và logic chấm/phản hồi thích hợp. Quiz địa danh lấy ID câu từ bài đó. Giữ tiến độ ngân hàng Đà Nẵng riêng. |
| Lưu và build | HTML/CSS/JS tĩnh, Netlify với allowlist, lưu tiến độ theo tài khoản trong trình duyệt. Supabase xử lý các luồng cloud đang có. `admin/` chỉ chạy local và thuộc Kết nối. | Giữ stack và auth. Bài đã duyệt là gói tĩnh phiên bản hóa. Bản nháp và tệp nguồn ở công cụ local riêng, không mở rộng phạm vi trang quản trị Kết nối. |

Nguồn mã để bàn giao: [router](../lib/router.js) · [màn bài tại chỗ](../pages/learn.js) · [Camera](../components/camera-results.js) · [Roleplay](../lib/roleplay.js) · [quiz](../lib/danang-quiz.js) · [lưu](../data/storage.js) · [build và CSP](../scripts/site.cjs) · [README](../README.md).

## 3. Frontend người học

| Màn | Nội dung và hành động |
| --- | --- |
| Thư viện địa danh | Thẻ có tên Việt/Anh, ảnh có quyền dùng, cấp đã mở và một hành động vào bài. Thẻ địa danh và thẻ tình huống hiện có cùng tồn tại. Từ bản đồ, chọn điểm rồi mở cùng trang địa danh. Camera khớp hoặc tự chọn vẫn mở đúng địa danh. Camera không chắc hiển thị chọn thủ công. |
| Trang địa danh | Tên, mục tiêu, các cấp đã phát hành, nút **Bắt đầu** hoặc **Học tiếp**, và bốn phần **Đọc · Nghe · Luyện nói · Quiz**. Thứ tự đề xuất là Đọc → Nghe → Nói → Quiz. Mỗi phần đã có nội dung đều mở độc lập. Ảnh Camera chỉ hiển thị từ bộ nhớ phiên tương ứng. |
| Đọc và nghe | Tóm tắt hai ngôn ngữ có danh sách nguồn theo dữ kiện. Nghe mẫu tiếng Anh với phát/dừng, tốc độ hiện có và transcript. Không tự phát. Nếu thiết bị không phát được, vẫn đọc transcript và đi tiếp. |
| Nói | Hiện vai, mục tiêu, từ khóa và quyền bỏ qua bước ôn từ. Giải thích quyền mic trước khi hỏi. Cho xem/sửa bản chép lời trước khi gửi trong luồng live. Khi thiếu quyền hoặc ASR, có nói thành tiếng rồi bấm xong và xem mẫu, hoặc nhập tay khi luồng hỗ trợ. AI lỗi, hết hạn mức hoặc tài khoản chưa đủ điều kiện thì mở kịch bản và giữ phần đã hoàn tất. Chế độ luyện theo mẫu nêu rõ cách phản hồi đang dùng. |
| Quiz | Câu hỏi đúng bài và đúng phiên bản, chọn đáp án rồi phản hồi từng câu kèm giải thích. Tách tiến độ quiz khỏi dữ liệu ngân hàng Đà Nẵng. Luyện lại không xóa kết quả hoàn thành trước đó. |

**Cấp và hành vi quay lại.** Khi bấm vào địa danh, ưu tiên cấp của lượt đang học trên địa danh đó nếu còn phát hành. Sau đó dùng ước lượng E-04 hoặc kết quả X-02 đã được luồng hiện tại chọn. Khi chưa có ước lượng, gợi ý cấp thấp nhất đang mở. Nếu cấp dự kiến không có bài, nêu rõ và đưa các cấp có sẵn để người học tự chọn. Chỉ ghi cấp học khi mở một bước. Các điểm vào cùng gọi một bộ phân giải địa danh. Bước quay lại dùng nguồn điều hướng nội bộ nếu còn hợp lệ. Khi truy cập bằng liên kết trực tiếp thì về thư viện. Một lượt nói chưa chốt chỉ khôi phục tới phần **Luyện nói**, để người học bắt đầu lại phiên. Quiz khôi phục ở câu chưa trả lời đầu tiên hoặc trang kết quả nếu đã xong. Nếu bản bài đổi, giữ kết quả lịch sử và yêu cầu bắt đầu lượt ở bản mới.

**Bố cục.** Desktop từ 1024 CSS px dùng bàn học ba vùng: điều hướng và danh sách địa danh bên trái, nhiệm vụ đang làm ở giữa, tư liệu/từ vựng/phản hồi bên phải. Trong màn nói, đề và điều khiển mic ở giữa; bên phải chuyển từ gợi ý sang phản hồi khi kết thúc. Mobile dùng một cột: tiêu đề ngắn, bộ chọn cấp, hành động chính và tư liệu chi tiết mở theo phần; ở 360 px vẫn thấy thao tác chính và đọc được thông báo. Hai bố cục chia sẻ route, tiến độ, phím tắt và luồng quyền. Khi đổi bước, đưa focus về tiêu đề bước; tab có trạng thái chọn, phản hồi lỗi hiện gần thao tác và có thông báo cho trình đọc màn hình.

**Trạng thái còn lại.** Gói đang tải giữ khung màn và hiển thị trạng thái. Lỗi tải có nút thử lại và về thư viện. ID không hợp lệ/địa danh bị gỡ hiển thị màn không tìm thấy. Địa danh có trong danh mục nhưng chưa có bài phát hành hiện **Chưa có bài** khi nằm trong danh sách điểm giới thiệu; nút học và nội dung nháp không xuất hiện. Địa danh camera thử nghiệm chỉ giữ hành vi thử nghiệm trong bản local được chỉ định. Khi mở nhầm bài bị rút, điều hướng về trang địa danh và giải thích.

## 4. Desktop soạn bài và luồng duyệt

Đề xuất công cụ web riêng nghe trên **127.0.0.1**, dùng bởi người soạn và chủ dự án. Bên trái là Địa danh / Chủ đề / Cấp / Tệp, ở giữa là nội dung trích có mốc, bên phải là cấu hình tạo bản nháp, lỗi kiểm tra và tiến độ duyệt.

1. Chọn địa danh, chủ đề, CEFR và nhóm người học. Bấm **Chọn tài liệu từ máy**, nhận TXT/MD UTF-8 tối đa 2 MiB mỗi tệp, tối đa 5 tệp và 120.000 ký tự cho một lượt. Giới hạn là đề xuất MVP, công bố cùng hợp đồng. PDF có lớp chữ: nhập trực tiếp khi có bộ trích trang đã kiểm thử, nếu chưa có thì nhận bản văn bản đã trích kèm mốc trang. PDF scan hiện thông báo cần trích/OCR ngoài công cụ. Tệp lỗi không thay thế bản nguồn trước.
2. Xem đoạn trích và mốc dòng/trang. Gỡ hoặc chỉnh phạm vi trích. Chuẩn bị prompt đã điền. Có nút copy prompt và nhập lại JSON nháp trong MVP. Nếu bật gọi model trực tiếp sau đó, hiện nhà cung cấp và phần văn bản sẽ gửi, xin xác nhận mỗi lượt, dùng khóa phía tiến trình local và không gửi cả tệp. Khi lỗi, giữ nguồn và bản nháp trước.
3. Kiểm tra JSON theo hợp đồng; xem dữ kiện liên kết đoạn nguồn, đánh dấu chỗ thiếu/mâu thuẫn. Nhập lại cùng kết quả không nhân bản. Tiến trình duyệt tách khỏi tạo bài: `draft → in_review → approved → published`; `in_review → draft` khi trả về, `published → withdrawn` khi rút. Người có quyền phát hành phải ghi tên/mã người duyệt nội dung, thời điểm, phiên bản nguồn và xác nhận đã có duyệt thật. Bài đã phát hành không sửa tại chỗ; tạo bản nháp revision kế tiếp. Không dùng chữ ký AI hoặc cờ nhập từ JSON làm bằng chứng duyệt.

Quyền MVP dựa vào quyền sử dụng máy và thư mục workspace riêng của chủ dự án, không tạo tài khoản giáo viên hoặc dùng vai trò admin của Kết nối. Chỉ tiến trình local xử lý nhập/duyệt, khóa theo origin local và yêu cầu thao tác xác nhận khi duyệt/xuất. Bản nguồn, đường dẫn tệp, log trích và bản nháp nằm trong thư mục riêng ngoài danh sách build/đồng bộ. Có nút xóa nguồn và bản nháp; gỡ file gốc thì giữ tối thiểu trích đoạn đã duyệt hoặc tham chiếu cần thiết theo quyền sử dụng. Không lưu bản ghi, transcript của học sinh hoặc thông tin cá nhân vào công cụ. Tệp nhập là dữ liệu chưa tin cậy; hiển thị dưới dạng text và xác thực JSON trước khi lưu.

## 5. Hợp đồng frontend–backend v1

**Quy ước.** ID gốc ASCII lowercase kebab-case, so sánh phân biệt hoa thường; CEFR thuộc `A1|A2|B1|B2|C1`. ID bài ổn định, ví dụ `marble-mountains-ma-nhai-a2`. Bản bài dùng số nguyên dương, tăng khi thay đổi nội dung học; gói có `schemaVersion: 1` và `catalogVersion` số nguyên. Mốc thời gian là ISO 8601 UTC, ngày `asOf` là `YYYY-MM-DD`. Chuỗi bản địa hóa là `{vi,en}` trừ trường ghi ngôn ngữ rõ. Public projection JSON chỉ gồm trường người học cần.

| Kiểu | Trường tối thiểu và ràng buộc |
| --- | --- |
| Landmark | `id, name, cityId, summary?, image?, pin?, lessonIds[]`. `pin={lat,lng,sourceRef,checkedOn}` tùy chọn; lat/lng hữu hạn, đúng miền. Có thể hiển thị điểm demo trong gói local gắn nhãn. `image={src,alt,credit,license}`; đường dẫn ảnh hợp lệ, quyền dùng có hồ sơ. |
| Lesson | `id, landmarkId, level, strand, revision, title, canDo, reading, sample, vocabulary[], roleplay, pronunciation, quiz[], facts[]`. `reading={vi,en,factIds[]}`, `sample={textEn,factIds[],audioSrc?}`. `strand` thuộc `landmarks,food,weather-climate,culture-heritage,history-place-names,location-people-life`. |
| Source / Fact | Nội bộ `Source={id,title,kind,locator,rightsNote,checkedOn?,excerpt}`, `kind=public_url|local_text|local_pdf`; locator chứa URL HTTPS và mục hoặc tên nguồn nội bộ với trang/dòng. `Fact={id,text,kind,evidence[],asOf?,status}`; kind `stable|time_sensitive|contested`, mỗi evidence có `sourceId,location,excerpt`; status `supported|missing|conflict`. Chỉ xuất dữ kiện được duyệt và metadata nguồn đã cho phép công khai, gồm tên, URL HTTPS nếu có, mốc và `asOf` khi cần. |
| Vocabulary / Pronunciation | 8–12 mục duy nhất `{id,termEn,ipa,meaningVi,exampleEn,audio}`. Audio là `{kind:"tts",textEn}` hoặc tài nguyên đã cấp phép `{kind:"asset",src}`. `pronunciation={categoryId,targetTextEn,tip,unitId?}` dùng ID §6, unit có thật hoặc bỏ trống. |
| Roleplay | `{id,persona,openingEn,turns[],factIds[],scenarioId?}`; mỗi cặp có `promptEn, learnerGoalEn, modelAnswerEn, hintEn?, factIds[]`. MVP mẫu dùng 3 lượt khách + 3 lượt người học, tức 6 lượt nói. Live đọc đúng phiên bản bài từ danh mục server đã duyệt nếu tích hợp. |
| Quiz | `[{id,promptEn,choices:[{id,textEn}],correctChoiceId,explanation,factIds[]}]`; một đáp án, ID lựa chọn duy nhất, lời giải VI/EN. Không suy luận bằng chỉ số lựa chọn. |
| Progress | Theo chủ tài khoản hiện hành và `lessonId + revision`: `lastStep,completedSteps[],quizAnswers,updatedAt`. `step=read|listen|speak|quiz`, `quizAnswers` ánh xạ ID câu sang ID lựa chọn. Lưu thêm `lastLessonId` theo địa danh nếu cần cho nút Học tiếp. Không nhận owner từ payload, không lưu ảnh/vị trí/audio/transcript. |
| Review | Riêng tư `{lessonId,revision,sourceRevisions[],status,reviewedBy?,reviewedAt?,notes?}`. `approved` do người có quyền xác nhận, `published` do bước xuất có kiểm tra toàn bộ quan hệ. |

### Điểm đọc và ghi để hai agent làm song song

| Khả năng | Đầu vào → đầu ra / lỗi |
| --- | --- |
| Public `GET /assets/data/landmark-learning.v1.json` | `{schemaVersion,catalogVersion,landmarks[],lessons[]}`. Chỉ những bài đã duyệt ở trạng thái published. Danh sách map được suy từ cùng danh mục. Frontend dùng file fixture cùng schema ở môi trường test; không đưa fixture nháp vào bản build public. |
| Adapter phía app | `loadCatalog() → Result<Catalog>`; `getLandmark(id), getLesson(id) → Result<Record>`; `readProgress(lessonId,revision)` và `saveLessonProgress(lessonId,revision,event)`. Kết quả theo dạng `{ok:true,data}` hoặc `{ok:false,code,retryable}`. Mã lỗi `NOT_FOUND,UNAVAILABLE,INVALID_DATA,OWNER_CHANGED,STORAGE_ERROR`. Liên kết `#learn/<id>` không dựa vào ID bài; adapter chọn bản published theo địa danh và cấp. |
| Ghi tiến độ | Event `{type:"openStep",step}`, `{type:"completeStep",step}`, `{type:"answer",questionId,choiceId}` hoặc `{type:"retryQuiz"}`. Đăng ký khóa mới vào cơ chế `learningKeys` hiện có để giữ hành vi chuyển chủ tài khoản và xóa dữ liệu. Xác thực chủ tài khoản ngay trước khi ghi. Tuần tự hóa đọc–hợp nhất–ghi cho cùng chủ và bài khi có nhiều tab, dùng Web Locks hoặc giao dịch lưu trữ tương đương. Lưu hoàn thành bằng tập hợp ID. Bấm lại cùng kết quả không cộng XP hoặc thêm mục lỗi. Lượt quiz hoàn thành khi đã chọn đáp án của mọi câu. `retryQuiz` xóa lựa chọn lượt hiện tại, giữ dấu hoàn thành. |
| Công cụ tác giả chạy local | Các thao tác logic `importSource(file) → {sourceId,sourceRevision,segments[]}`, `preparePrompt(input) → {jobId,text}`, `importDraft(jobId,json) → {draftId,revision,issues[]}`, `setReviewState(id,expectedRevision,transition,reviewEvidence?)`, `exportPublished() → Catalog`. Có thể hiện thực bằng giao diện + tiến trình local; các chữ ký này là hợp đồng, không phải yêu cầu tạo API công khai. Lỗi `UNSUPPORTED_FORMAT,TOO_LARGE,EXTRACT_FAILED,INVALID_DRAFT,REVIEW_REQUIRED,REVISION_CONFLICT`. Job ràng buộc snapshot nguồn và tham số; nhập lại cùng JSON hợp lệ trả về cùng draft. File export ghi tạm rồi thay nguyên tử sau kiểm tra. |

**Phát hành và quyền.** Từ chối xuất nếu tham chiếu đứt, có dữ kiện chưa giải quyết, dữ kiện theo thời điểm thiếu ngày, quyền tài nguyên chưa rõ hoặc thiếu xác nhận review của đúng revision. Giữ catalog trước đó nếu xuất lỗi. Kiểm tra riêng các đường vào cũ của Ngũ Hành Sơn, gồm tình huống `marble` và Camera. Bản public của lát cắt phải mở bài đã duyệt hoặc hiện chưa có bài, kể cả khi đi qua route cũ. Giữ demo cũ trong chế độ thử nội bộ. Quiz tự học chấm bằng dữ liệu công khai ở client. Dùng cache theo bản phát hành và kiểm tra service worker không ghim bài bị rút. Phase 1 dùng kịch bản cho địa danh mới. Để bật live ở phase sau, cập nhật `scripts/ai-scenarios.cjs` để chỉ đưa fact đã duyệt vào danh mục server cho lát cắt, kiểm tra ID + revision đúng, và giữ điều kiện §9. Tài khoản dưới 18 hoặc chưa rõ tuổi dùng kịch bản. Cờ hiện tại của migration 0007 chưa đủ để chứng minh điều kiện tuổi của live. MVP giữ tiến độ trên thiết bị và ngoài phạm vi thu âm nghiên cứu.

## 6. Bản đồ trong một ngày

**Khả thi trong 8 giờ** nếu giới hạn ở sơ đồ nội bộ và danh sách, không tích hợp bản đồ nền. `assets/data/locations.js` có Cầu Rồng, Chợ Hàn và Ngũ Hành Sơn với tọa độ mẫu. Cả ba bản ghi mẫu chưa xác minh; Ngũ Hành Sơn dùng minh họa nội bộ có tệp license, ảnh tham chiếu Cầu Rồng chưa rõ quyền. Dùng điểm từ danh mục và marker dựng bằng HTML/CSS; không dùng ảnh/tiles bên ngoài. Tọa độ là dữ liệu định vị minh họa, không hiển thị chỉ đường hoặc độ chính xác thực địa. Nếu xuất public, kiểm tra nguồn tọa độ và credit trước, đồng thời chỉ bật nút học với bài đã phát hành. Cầu Rồng và Chợ Hàn có thể là điểm giới thiệu hoặc fixture local. Đây là lát cắt ba điểm, với một bài chạy trọn luồng khi được duyệt. Handoff cũ nhắc MapTiler chưa dùng; mã CSP hiện không cấp host MapTiler trong `connect-src`, và chưa có bằng chứng quyền sử dụng tiles, origin/key hoặc hành vi khi mất mạng được kiểm tra. [Danh mục điểm](../assets/data/locations.js) · [CSP](../scripts/site.cjs) · [Handoff](handoff-codex.md#L107)

| Giờ | Công việc | Kết quả |
| --- | --- | --- |
| 0–1 | Kiểm kê 3 tọa độ, ID, bài, quyền tài nguyên, route | Quyết định điểm thật/điểm demo; nếu thiếu căn cứ dùng danh sách |
| 1–2,5 | Dựng viewport sơ đồ HTML/CSS có nhãn và nút theo danh mục | Chọn điểm, hiện tên và cấp |
| 2,5–4 | Nối danh sách tương đương, trạng thái chưa có bài, route địa danh | Cùng ID ở cả hai cách vào |
| 4–5,5 | Responsive, keyboard/focus, zoom trình duyệt, nhãn “Sơ đồ minh họa” | Dùng được ở 360 px và desktop |
| 5,5–8 | Thử reload, missing pin, missing lesson, CSP và build | Nếu sơ đồ chưa ổn, giữ danh sách đầy đủ, kiểm tra mở bài từ mốc địa danh |

Ước lượng bắt đầu khi bộ phân giải địa danh và fixture v1 đã có. Với bản đồ nền có pan/zoom hoặc chỉ đường, lập việc riêng sau khi xác minh điều khoản và cấu hình.

## 7. Nghiệm thu và giao việc

| Mã | Thử và kết quả kỳ vọng |
| --- | --- |
| AC-01 · Điểm vào | Mở Ngũ Hành Sơn từ thư viện, Camera tự chọn và điểm bản đồ. Cả ba vào cùng địa danh. Browser Back về đúng nguồn khi có lịch sử. `#learn/marble-mountains` tải trực tiếp vẫn mở được. |
| AC-02 · CEFR và tiến độ | Chọn B1, làm dở một câu, mở lại và trở về B1/câu đó. Chuyển A2, kiểm tra bản ghi riêng. Khi B1 không phát hành thì nêu cấp có sẵn và cho chọn. Đổi tài khoản không thấy tiến độ của tài khoản trước. |
| AC-03 · TTS và nói | Đọc bản transcript khi TTS lỗi. Mở rồi đóng câu mẫu và trở về đúng lượt, focus về nút đã mở gợi ý. Từ chối mic hoặc bật kịch bản khi đủ điều kiện live chưa có. Thử đổi ngôn ngữ UI giữa bài; đề tiếng Anh giữ nguyên và tiến độ còn đủ. Không có request model từ luồng kịch bản. |
| AC-04 · Cổng xuất bản | Đưa JSON tự khai published, dữ kiện không có nguồn, hoặc sửa bài sau duyệt. Cả ba không xuất được bản mới. Tệp build public không chứa bản nháp, tài liệu tải lên hoặc công cụ soạn bài. |
| AC-05 · Công cụ desktop | Chọn TXT từ máy, xác nhận đoạn và mốc dòng, tạo prompt, nhập JSON, xem lỗi/trạng thái. Thử sai định dạng và thao tác lại; nguồn trước còn nguyên. Bản đúng vẫn là nháp đến khi có xác nhận người duyệt. |
| AC-06 · Sơ đồ | Ba điểm mẫu dùng cùng danh mục. Bàn phím mở được bài đã phát hành và thoát bằng Back. Mất tọa độ hoặc lỗi render vẫn có danh sách. Dùng được tại 1440 và 360 px. |
| AC-07 · Tái kiểm tra | Chạy `npm.cmd run check`, `npm.cmd test` và smoke Chromium cho các flow mới. Kiểm tra build allowlist và hành vi trên thiết bị thật nếu có. Ghi bằng chứng mock, local và máy thật tương ứng. |

**Thứ tự.** (1) Product Lead đưa phần hành vi đã được chủ dự án duyệt vào PRD. (2) Backend giao catalog fixture, adapter và schema lỗi. Front end làm màn học desktop/mobile và điều hướng với fixture. (3) Backend hoàn tất công cụ soạn, validate và export. Front end hoàn tất bản đồ trong khung một ngày sau khi có fixture. (4) Tích hợp với một revision được duyệt thật, chạy AC-01–07. Backend sở hữu dữ liệu, lưu và export. Front end sở hữu trang, component, CSS. Thỏa thuận một người sửa router, thứ tự script và allowlist trong nhánh tích hợp để tránh xung đột.
