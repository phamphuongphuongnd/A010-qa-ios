# Ý tưởng app: Sổ ca và hoá đơn theo từng agency cho phiên dịch viên ASL tự do

*Dành cho phiên dịch viên ngôn ngữ ký hiệu Mỹ (ASL) làm tự do, nhận việc từ nhiều agency cùng lúc và tự lập hoá đơn*

- **Tên gốc (tiếng Anh):** ASL Interpreter Job Log and Per-Agency Invoicing with Each Agency's Minimums and Cancellation Rules
- **Ngày dữ liệu:** thu thập 06/11/2026 · xuất tài liệu 02/12/2026

---

## 1. Tóm tắt

Ở Mỹ, nhiều phiên dịch viên ngôn ngữ ký hiệu (ASL) làm tự do: nhận ca dịch y tế, pháp lý, trường học, cộng đồng từ 2–5 **agency** (công ty điều phối phiên dịch), nhiều người làm thêm bán thời gian cho **VRS** (dịch vụ phiên dịch qua video, thường trả lương kiểu nhân viên). Mỗi agency trả tiền theo luật riêng: tối thiểu 2 giờ (ca 1 giờ vẫn tính 2 giờ), khách huỷ trong vòng 48 giờ vẫn được trả, tiền đi lại / dặm đường, giá khi dịch theo đội 2 người, giá ngoài giờ. Cuối kỳ họ phải tự lập hoá đơn riêng cho từng agency bằng bảng tính tự làm (có người viết cả script) hoặc trả QuickBooks mỗi năm, mà vẫn không vừa.

App cho phiên dịch viên **khai mỗi agency một lần** thành "mẫu hợp đồng". Xong mỗi ca, họ chạm vài lần trên điện thoại để ghi ca; app tự áp đúng luật của agency đó và thêm dòng vào hoá đơn đang mở của agency. Tới kỳ thì xuất hoá đơn PDF, theo dõi đã trả / quá hạn. App không lưu tên người Điếc, không lưu nội dung buổi dịch, không tư vấn thuế.

## 2. Khách hàng mục tiêu

- **Ai:** phiên dịch viên ASL có chứng chỉ, làm tự do ở Mỹ, nhận việc từ 2–5 agency (thường kiêm VRS hoặc một trường học), tự lập hoá đơn và tự lo thuế.
- **Từ khoá họ dùng:** ASL interpreter, interpreters, freelance, agency / agencies, VRS, invoice, billing.
- **Việc họ cần làm (JTBD):** Khi xong việc cho nhiều agency trả tiền khác nhau, tôi muốn ghi ca ngay trên điện thoại và tự ra hoá đơn từng agency đã áp đúng giờ tối thiểu, quy tắc huỷ, dặm đường, để tính tiền đúng mà không phải giữ bảng tính hay trả phần mềm kế toán.

## 3. Vấn đề (Pain point)

Lập hoá đơn cho nhiều agency bằng bảng tính tự làm hoặc phần mềm kế toán chung. Mỗi agency một luật (giờ tối thiểu, huỷ muộn, dặm đường, giá đội, ngoài giờ), phiên dịch viên phải tự nhớ và tự tính lại mỗi lần làm hoá đơn.

### Họ đang xoay xở thế nào

- Trả QuickBooks thêm một năm nữa dù muốn thoát khỏi nó. ([nguồn](https://www.reddit.com/r/ASLinterpreters/comments/1u08oqn/looking_for_beta_testers_for_a_billingbusiness/oqh5pey/))
- Bỏ khoảng 12 giờ trong 2 tuần sửa lại bảng tính, vẫn chỉ được một nửa thứ muốn. ([nguồn](https://www.reddit.com/r/ASLinterpreters/comments/1u08oqn/looking_for_beta_testers_for_a_billingbusiness/oqk212g/))
- Duy trì nhiều năm một bảng tính có script và công thức riêng, dùng cho mình và đồng nghiệp. ([nguồn](https://www.reddit.com/r/ASLinterpreters/comments/1u08oqn/looking_for_beta_testers_for_a_billingbusiness/oqkso33/))
- Tự viết phần mềm: một người đang làm Syntax (web app tính tiền cho phiên dịch viên, đang tìm người thử 06/2026) ([nguồn](https://www.reddit.com/r/ASLinterpreters/comments/1u08oqn/looking_for_beta_testers_for_a_billingbusiness/)); một người khác tự làm OneTerp để ghi ca và gửi hoá đơn ([nguồn](https://www.reddit.com/r/ASLinterpreters/comments/1wmectl/comment/pb6ig1h/)).
- Mua mẫu trên Etsy: mẫu hoá đơn phiên dịch ASL bằng Excel ([link](https://www.etsy.com/listing/4301172180)); sổ tài chính phiên dịch ASL có trang ca, giá, giờ, agency, giờ học bồi dưỡng (CEU), chi phí — 1 đánh giá ([link](https://www.etsy.com/listing/1479784002)).
- Tự thêm phần "giải thích các khoản tính tiền" vào hoá đơn để khách khỏi thắc mắc. ([nguồn](https://www.reddit.com/r/ASLinterpreters/comments/1wmectl/comment/pb6fvyz/))
- Tự để dành 30% cho thuế và 15% cho hưu trí vì làm tự do không ai trừ hộ. ([nguồn](https://www.reddit.com/r/ASLinterpreters/comments/1skcpod/))
- Làm cùng lúc cho agency, VRS và một trường cao đẳng. ([nguồn](https://www.reddit.com/r/ASLinterpreters/comments/1tol4tf/))

**Nhận xét:** khó chịu tới mức 2 người trong nghề tự viết phần mềm riêng. Công cụ chung (QuickBooks, app hoá đơn) không biết "luật riêng của từng agency", nên phần tính nhẩm vẫn nằm trong đầu người dùng.

## 4. Bằng chứng nhu cầu

### 4.1 Lời người dùng thật (Reddit r/ASLinterpreters)

> "Just paid for another year of QB (💸😭) so am MORE than willing to do a test run of something that will possibly get me out of that ecosystem."
> — Vừa đóng tiền thêm một năm QuickBooks (💸😭) nên rất sẵn sàng dùng thử thứ gì có thể giúp mình thoát khỏi hệ sinh thái đó.
> *Reddit, 08/06/2026 · [link gốc](https://www.reddit.com/r/ASLinterpreters/comments/1u08oqn/looking_for_beta_testers_for_a_billingbusiness/oqh5pey/)*

> "Oh, man, I just spent about 12 hours over two weeks overhauling my spreadsheet and trying to make it show me such things and it only does about half of what I want it to do."
> — Trời ơi, tôi vừa mất khoảng 12 giờ trong hai tuần sửa lại bảng tính cho nó hiện được mấy thứ đó, mà nó chỉ làm được khoảng một nửa điều tôi muốn.
> *Reddit, 09/06/2026 · [link gốc](https://www.reddit.com/r/ASLinterpreters/comments/1u08oqn/looking_for_beta_testers_for_a_billingbusiness/oqk212g/)*

> "I'm a working interpreter who got tired of spreadsheets and trying to shoehorn general accounting software into our work, so I'm building Syntax — a web app designed from the ground up for interpreter billing and business management."
> — Tôi là phiên dịch viên đang đi làm, chán bảng tính và chán ép phần mềm kế toán thông dụng vào nghề mình, nên tôi đang làm Syntax — web app thiết kế từ đầu cho việc tính tiền và quản lý công việc của phiên dịch viên.
> *Reddit, 08/06/2026 · [link gốc](https://www.reddit.com/r/ASLinterpreters/comments/1u08oqn/looking_for_beta_testers_for_a_billingbusiness/)*

> "Though now I use OneTerp to log my jobs, travel and expenses and send invoices directly from there. That's actually the entire reason I made it, lol, I hate invoicing."
> — Giờ tôi dùng OneTerp để ghi ca, đi lại, chi phí và gửi hoá đơn thẳng từ đó. Thật ra tôi làm ra nó chính vì vậy, haha, tôi ghét làm hoá đơn.
> *Reddit, 21/09/2026 · [link gốc](https://www.reddit.com/r/ASLinterpreters/comments/1wmectl/comment/pb6ig1h/)*

> "They didn't honor my hours when the client didn't show up and I had to argue about a lot of things that are considered industry standard for us…"
> — Họ không trả đủ giờ cho tôi khi khách không tới, và tôi phải cãi về nhiều thứ vốn là chuẩn của nghề…
> *Reddit, 02/10/2026 · [link gốc](https://www.reddit.com/r/ASLinterpreters/comments/1wvfn0v/comment/pdbsd34/)*

> "I also include an explaination of charges because clients get annoyed and confused without that explaination. This helps me avoid the headache"
> — Tôi còn ghi kèm phần giải thích các khoản tính tiền, vì không có thì khách bực và rối. Làm vậy đỡ đau đầu.
> *Reddit, 21/09/2026 · [link gốc](https://www.reddit.com/r/ASLinterpreters/comments/1wmectl/comment/pb6fvyz/)*

Tổng cộng Hub đếm 5 phiên dịch viên (trong 3 thảo luận Reddit) nói về khó khăn lập hoá đơn cho nhiều agency; 5 lần nhắc cách tự xoay xở; 1 người kể đã trả tiền (QuickBooks hằng năm); 1 người phản chứng (xem mục 8). Trong 5 người có 2 người đang tự làm công cụ. Không có video YouTube nào về chủ đề này.

### 4.2 Review đối thủ (Google Play)

*Đây là app hoá đơn chung, không phải app cho phiên dịch viên — Hub không tìm thấy review nào do phiên dịch viên viết.*

> "it would be nice with a little customization like being able to set the hourly. Aside from that if it could stop billing a washroom fan as an 8 hour job, that would be great."
> — Giá mà tuỳ chỉnh được chút, như tự đặt giá theo giờ. Ngoài ra nếu nó thôi tính việc thay quạt nhà tắm thành 8 giờ công thì tốt.
> *Invoice Maker - Invoice Fly, 01/08/2026 · [link gốc](https://play.google.com/store/apps/details?id=io.labhouse.invoicesapp&reviewId=fd7bd67e-9ce4-4e15-92d3-54e4b134c4d1)*

> "maybe somewhere to log miles would be nice as well."
> — có chỗ ghi số dặm đi lại thì cũng hay.
> *Invoice Maker - Invoice Fly, 17/07/2026 · [link gốc](https://play.google.com/store/apps/details?id=io.labhouse.invoicesapp&reviewId=fbde36fd-b9ef-4a29-9da6-f76cb523f6f4)*

> "They need to allow sorting by date of performance."
> — Cần cho sắp xếp theo ngày thực hiện công việc.
> *Square Invoices, 20/11/2025 · [link gốc](https://play.google.com/store/apps/details?id=com.squareup.invoicesapp&reviewId=892201a8-322f-4fd5-ac9b-7400daf1de4c)*

> "everything you need to use it is paywalled"
> — mọi thứ cần để dùng đều bị khoá sau tường trả phí.
> *Invoice Maker - Invoice Fly, 19/05/2026 · [link gốc](https://play.google.com/store/apps/details?id=io.labhouse.invoicesapp&reviewId=91b06c2f-afb1-4f6e-b0dc-a0794f96acb5)*

### 4.3 Tìm kiếm Google (Mỹ, trung bình tháng trong 12 tháng gần nhất)

| Từ khoá | Lượt tìm/tháng |
|---|---|
| interpreter invoice template | 20 |
| asl interpreter invoice | 10 |
| interpreter cancellation policy | 10 |

*Nguồn: dữ liệu từ khoá Google Ads, lấy 06/11/2026. Lượt tìm rất thấp (tổng 50/tháng), nên Hub không đo được xu hướng 5 năm. Hub ghi thêm: Mỹ có khoảng 52.060 phiên dịch / biên dịch viên (gồm cả ngôn ngữ nói, nên đây là mức trần; Hub chưa ghi link nguồn của con số này).*

## 5. Đối thủ

| App | Lượt tải | Sao | Số đánh giá | Nhận xét |
|---|---|---|---|---|
| [Invoice Maker - Invoice Fly](https://play.google.com/store/apps/details?id=io.labhouse.invoicesapp&hl=en&gl=us) | 2.120.867 | 4,7 | 140.167 | Lân cận, mạnh: app hoá đơn chung, có trả phí |
| [Invoice Maker - InvoiceBase](https://play.google.com/store/apps/details?id=invoice.invoicemaker.estimatemaker.billingapp&hl=en&gl=us) | 4.896.771 | 4,9 | 65.390 | Lân cận, mạnh: tạo hoá đơn nhanh theo mẫu |
| [Everlance: Mileage Tracker](https://play.google.com/store/apps/details?id=com.everlance&hl=en&gl=us) | 2.361.519 | 4,65 | 36.151 | Lân cận, mạnh: ghi dặm đường, gắn chuyến theo việc |
| [Invoice2go](https://apps.apple.com/us/app/id540236748) | — | 4,85 | 56.062 (iOS) | Lân cận, mạnh: hoá đơn + báo giá |
| [Square Invoices](https://play.google.com/store/apps/details?id=com.squareup.invoicesapp&hl=en&gl=us) | 1.428.176 | 4,69 | 19.834 | Lân cận, mạnh: hoá đơn + nhận thanh toán, có trả phí |

*Số liệu Google Play / App Store Mỹ, lấy 06/11/2026. Không có app nào trên store làm riêng cho phiên dịch viên. Giải pháp khác người dùng nhắc tới: bảng tính tự làm, QuickBooks, mẫu bán trên Etsy, Syntax (web, đang thử nghiệm), OneTerp (do phiên dịch viên tự làm), cổng nộp hoá đơn của chính agency.*

### Người dùng đối thủ phàn nàn gì

*(Đọc 1.738 review của các app trên)*

| Phàn nàn | Số người |
|---|---|
| Tường trả phí, bị trừ tiền thuê bao hoặc phí (kể cả sau khi đã huỷ) | 10 |
| Muốn app giữ hồ sơ theo từng việc / từng hợp đồng (sắp theo ngày làm, đính kèm tài liệu) | 4 |
| Hỗ trợ khách hàng không giúp hoặc không liên lạc được | 3 |
| Chức năng chạy sai hoặc không phản hồi | 2 |
| App văng, treo hoặc không mở được | 1 |
| Đăng nhập / truy cập tài khoản lỗi | 1 |
| Khó dùng, bố cục rối | 1 |

**Khoảng trống:** app hoá đơn chung rất mạnh nhưng không có khái niệm "luật của từng agency" (giờ tối thiểu, trả khi huỷ muộn, giá đội); Invoice Fly còn bị chê tự tính sai thời lượng việc. Everlance gắn chuyến đi theo việc nhưng không có luật tính tiền. Đối thủ gần nhất là 2 công cụ do người trong nghề tự làm (Syntax – web, OneTerp) — Hub chưa có dữ liệu giá, tính năng hay số người dùng của 2 công cụ này. Bài toán này là áp luật cố định, không cần AI.

## 6. Giải pháp đề xuất

### 6.1 Luồng chính

1. Khai từng agency một lần: giá theo giờ, số giờ tối thiểu, phụ phí (ngoài giờ, cuối tuần, pháp lý, y tế), giá đội, khung huỷ và mức trả khi huỷ, tiền đi lại / dặm đường, chu kỳ hoá đơn và hạn thanh toán.
2. Xong ca: chọn agency → giờ bắt đầu / kết thúc → loại việc → đội hay một mình → số dặm. Ca bị huỷ hoặc khách không tới: đánh dấu và ghi lúc nhận báo huỷ.
3. App tự áp luật (ví dụ ca 1 giờ tính thành 2 giờ tối thiểu; huỷ trước 24 giờ thì trả theo hợp đồng) rồi thêm dòng vào hoá đơn đang mở của agency đó.
4. Tới kỳ: xem lại, thêm ghi chú giải thích cho từng dòng, xuất PDF / gửi email.
5. Theo dõi hoá đơn đã trả / quá hạn; thu nhập theo agency và theo tháng.

### 6.2 Tính năng cần có

- Mẫu hợp đồng riêng cho từng agency, tự áp vào mỗi ca đã ghi (lõi).
- Mỗi agency một hoá đơn đang mở, xuất theo chu kỳ riêng của agency.
- Ghi chú cho từng dòng hoá đơn để giải thích khoản tính (người dùng đang tự làm việc này).
- Ghi ca bị huỷ / khách không tới và tính tiền theo luật huỷ của agency.
- Dặm đường và chi phí đi lại gắn vào ca (đối thủ bị xin thêm chỗ ghi dặm).
- Tách giờ VRS (làm công ăn lương, W-2) khỏi việc tự do (1099).
- Đồng hồ để dành thuế / hưu theo % người dùng tự đặt — chỉ là phép nhân, không tư vấn thuế.
- Quyền riêng tư: chỉ lưu số job của agency + loại việc; không tên người Điếc, không nội dung buổi dịch, không chi tiết y tế.
- Ghi ca nhanh trên điện thoại, dùng offline, không cần tài khoản; có xuất / sao lưu dữ liệu (đối thủ bị chê cài lại app là mất hết danh sách khách — [nguồn](https://play.google.com/store/apps/details?id=io.labhouse.invoicesapp&reviewId=176d52d6-d2b1-4f61-ae0c-585225ff52c2)).

### 6.3 Cân nhắc thêm (không bắt buộc bản đầu)

- Nhắc khi tới kỳ gửi hoá đơn của từng agency.
- Xuất bảng thu nhập / chi phí cả năm (CSV) để làm thuế.
- Ghi giờ học bồi dưỡng (CEU) — sổ tài chính bán trên Etsy có trang này.

### 6.4 Cố ý KHÔNG làm

- Không lưu thông tin người Điếc hay nội dung buổi dịch.
- Không tư vấn thuế, không tính thuế thay người dùng.
- Không nhận hay giữ tiền thanh toán hộ; không làm sàn nhận việc.
- Không quảng cáo toàn màn hình; không khoá phần ghi ca cơ bản sau tường trả phí.

### 6.5 Định vị

Cho phiên dịch viên ASL tự do lập hoá đơn cho 2–5 agency cộng VRS hoặc trường học. Khác biệt: luật riêng của từng agency (giờ tối thiểu, trả khi huỷ muộn, dặm đường) tự áp vào từng ca · mỗi agency một hoá đơn theo chu kỳ riêng · ghi ca trên điện thoại, chạy offline · tách giờ VRS W-2 khỏi việc 1099. Đối thủ chính để so sánh: Invoice Maker - Invoice Fly; cần theo dõi Syntax và OneTerp.

## 7. Cách kiếm tiền

- Có người kể đang trả QuickBooks hằng năm và muốn đổi → phiên dịch viên đã chịu chi cho công cụ tính tiền.
- App hoá đơn chung có trả phí đang sống tốt (Invoice Fly, 140.167 đánh giá, có mua trong app).
- Có người mua mẫu hoá đơn / sổ tài chính phiên dịch trên Etsy (Hub ghi 3 mẫu, 1 đánh giá).
- Cẩn thận: phàn nàn số 1 ở đối thủ là phí (10 người: bị trừ tiền sau khi huỷ, không huỷ được trong app, bản miễn phí giới hạn 3 hoá đơn). Giá phải rõ, huỷ qua store.
- Gợi ý: miễn phí 1 agency, ghi ca không giới hạn; trả phí (thuê bao năm hoặc mua 1 lần) để mở nhiều agency, xuất PDF, báo cáo thu nhập. Giá cụ thể chốt sau khi xem giá Syntax / OneTerp (Hub chưa có dữ liệu giá).

## 8. Rủi ro và việc phải kiểm trước khi làm

- **Thị trường rất nhỏ:** chỉ 50 lượt tìm/tháng; số phiên dịch viên ASL tự do chưa rõ (52.060 là cả phiên/biên dịch mọi ngôn ngữ).
- **Bằng chứng mỏng:** 3 trong số lời trích nằm chung một thread tìm người thử Syntax (dễ thiên lệch). Hub chưa đo được tần suất (kho dữ liệu gốc dưới 20 người). Cần thêm lời của phiên dịch viên *không* tự làm công cụ.
- **Phản chứng — cổng của agency:** một người nói hầu hết agency giờ có nền tảng riêng để nộp hoá đơn:
  > "Most of the freelance agencies I work for now have a platform where invoices are submitted and jobs are closed out, so I'm finding this less and less necessary."
  > — Hầu hết agency tự do tôi làm giờ có nền tảng riêng để nộp hoá đơn và đóng job, nên tôi thấy mẫu hoá đơn ngày càng ít cần.
  > *Reddit, 21/09/2026 · [link gốc](https://www.reddit.com/r/ASLinterpreters/comments/1wmectl/comment/pb9c9xk/)*
  Cần hỏi: khi agency có cổng riêng, phiên dịch viên có còn cần sổ ca + kiểm tra agency trả đúng luật không.
- **Đối thủ do người trong nghề làm:** Syntax ([syntax.plus](https://syntax.plus/)) và OneTerp. Phải kiểm giá, tính năng, đã có app điện thoại chưa.
- **Luật agency rất đa dạng:** mẫu hợp đồng phải đủ linh hoạt; cần hỏi vài phiên dịch viên lấy danh sách luật thật trước khi làm.
- **Dữ liệu nhạy cảm:** ca y tế / pháp lý — app chỉ lưu số job và loại việc để tránh dính thông tin sức khoẻ của người được dịch. Nguồn tham khảo: [HHS – HIPAA](https://www.hhs.gov/hipaa/index.html).
- **Dữ liệu chỉ nằm trên máy:** mất máy là mất sổ → phải có xuất / sao lưu ngay bản đầu.
- **Giả thuyết cần kiểm chứng:** phiên dịch viên ASL tự do làm cho nhiều agency sẽ ghi ca trên điện thoại và để app áp luật giờ tối thiểu, huỷ muộn của từng agency. **Bỏ ý tưởng nếu:** tìm thêm được dưới 5 phiên dịch viên mới (ngoài thread 1u08oqn) kể khó khăn lập hoá đơn nhiều agency; hoặc Syntax ra app điện thoại và có người dùng trước; hoặc phiên dịch viên nói cổng của agency đã tự làm hoá đơn.

## 9. Nguồn

Mọi lời trích và số liệu đều có link gốc ở trên, lấy ngày 06/11/2026. Nguồn chính: Reddit r/ASLinterpreters, review Google Play của Invoice Maker - Invoice Fly và Square Invoices, trang store của các đối thủ, mẫu bán trên Etsy, dữ liệu từ khoá Google Ads (Mỹ).
