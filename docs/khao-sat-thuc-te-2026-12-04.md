# [A010-terpbook] Khảo sát "sát thực tế" — 4/12/2026

> Phương hỏi "app đã sát thực tế chưa" → khảo sát 3 mảng. **Chưa sửa code / spec**; từng việc đề xuất chờ Phương chốt.
> **Mức tin cậy:** đọc trực tiếp ~8 trang chính sách / hướng dẫn (6 agency tư + bảng giá công) và trang Syntax, cộng tóm tắt tìm kiếm.
> Phần lớn là chính sách **phía khách hàng** hoặc hướng dẫn nhà thầu công khai; bảng trả tiền thật cho phiên dịch viên thường không công khai.
> Reddit chặn trình duyệt → mảng 3 thiếu lời kể trực tiếp. Không phải khảo sát cỡ 1.000 đánh giá.

## 1. Luật agency thật vs app

**Khớp:** tối thiểu 2 giờ rồi bước 15 phút (SLNKY, ASLMO, ASLIS, Idaho) · huỷ dưới 24 h vẫn trả, tính "lớn hơn của giờ đặt và tối thiểu"
· no-show ≥ tối thiểu, chờ 30 phút (ASLMO) · phụ phí ngoài giờ / cuối tuần / lễ / báo gấp dạng +$/h, +% hoặc 1.5×–2× (Texas HHS, Sorenson, SF,
Maryland, Maine) · giá đội · mặc định không trả dặm (SLNKY, Northeastern, WA L&I) · IRS $0,70/mi (ASLIS ghi) · ghi giờ đặt + giờ thực.

**Lệch hoặc thiếu (xếp theo nguy cơ sai tiền):**

| # | Thực tế (nguồn) | App hiện tại | Hậu quả |
|---|---|---|---|
| 1 | Ca kết thúc sớm vẫn trả giờ đặt: "flat rate for the minimum or scheduled time, 15-min thereafter" (Vital Signs); đặt 2–8 giờ → tính cả giờ đã đặt (ASLMO) | Luôn tính giờ thực làm tròn, max với tối thiểu (ADR 0001, product.md §3.3) | Đặt 3 h, dịch 2 h: agency trả 3 h, app ra 2 h |
| 2 | Huỷ tính theo ngày / giờ làm việc: "< 1 business day (and 24 h)", cuối tuần không tính (ASLMO); 2–3 business days (Vital Signs); "24 business hours" (Dynamic Language) | Chỉ giờ lịch (≥ N h) | Ca thứ Hai 9:00, báo huỷ chiều thứ Sáu = 66 h → app 0%, agency tính đủ |
| 3 | Tối thiểu khác theo hình thức: tại chỗ 3 h / từ xa 2 h (Vital Signs); VRI 1 h (vài agency) | 1 Tối thiểu / agency | Ca VRI sai nếu đặt theo tại chỗ |
| 4 | Giờ đi lại tính vào tối thiểu (ASLMO); làm tròn ¼ giờ sau 30 phút đầu (SLNKY); ngưỡng theo phút Google Maps (SLNKY) hoặc 30–40 mi (Idaho) | Đi lại cộng ngoài, không làm tròn, "free minutes" | Tổng cao hơn agency hiểu → bị chỉnh xuống |
| 5 | Giá thương lượng từng job: Flat Rate, Override, CAP; travel thoả thuận trước khi nhận (ASLIS) | Không ghi đè giá / giá trọn gói trên Job | Ca ngoại lệ phải ghi ngoài app |
| 6 | Hạn nộp mất quyền: 10 ngày (Idaho), 30 ngày (SLNKY), 72 giờ (một agency từ chối vì nộp trễ 3 tuần), "không báo cùng ngày thì không tính" (Clark) | Chỉ nhắc khi hết kỳ | Quên nộp → mất tiền |
| 7 | Báo agency khi ca kéo dài: SLNKY quá 2 h phải báo trong ngày; ASLIS trong 24 h | Không có | Phần dôi bị từ chối |
| 8 | Lịch trả của agency: ASLIS ngày 15 và cuối tháng theo ngày nhận; SLNKY hàng tuần; WA 2 tuần/lần | Net X = ngày xuất + X | "Overdue" sai ngày |
| 9 | Giờ nghỉ không lương (form Maravilla) | Không có | Ca dài / lớp học không trừ được |
| 10 | Bước làm tròn riêng theo loại việc ("Doctor Rounds" 1 giờ, SLNKY); khung giờ nhiều mốc, hồ sơ phụ cho 1 khách (Syntax) | 1 bước / agency; 1 khung ngoài giờ | Ca hiếm; chấp nhận được ở 1.0 |
| 11 | Lớp học theo học kỳ, rút → tính tới hết tuần (ASLMO); Syntax có "Recurrence Engine" | Chỉ nhân bản 1 ca | Nhập từng ca |
| 12 | Direct pay: người cần dịch trả thẳng tại chỗ, agency không lập hoá đơn (ASLIS) | Mọi nguồn việc = agency | Dùng "Per job" được, chưa nêu rõ |

Bậc huỷ 50% (24–48 h) trong dữ liệu mẫu: các nguồn đã đọc không thấy agency nào dùng; đều là "trả đủ trong cửa sổ".

## 2. Agency có cổng riêng thì làm gì với hoá đơn
- **Cổng / hệ thống đóng job là đường chính của agency lớn.** ASLIS: Portal → Job History → Invoice Calculator, gõ giờ + giá, **tự gõ tổng tiền**, Submit (chỉ sau giờ
  bắt đầu; số job của agency = số hoá đơn mặc định; đổi giờ báo trong 24 h). Dynamic Language / Interpreter Intelligence: Past Jobs → Close → nhập giờ thực (phải khớp voucher).
  interpretingWorks (WA L&I): phiên dịch + cơ sở y tế xác nhận, nộp encounter. Maravilla: form web (số hoá đơn, số job, giờ đặt + giờ thực, nghỉ không lương, tổng giờ).
- Phiên dịch viên **không lập hoá đơn PDF** trong mô hình này: nhập lại giờ vào cổng, chờ lịch trả, tự đối chiếu. Thread r/ASLinterpreters (y-tuong.md §8): agency giờ có nền tảng nộp và đóng job.
- **Syntax (do phiên dịch viên làm) định vị đúng điểm này:** "Audit & Reconcile" — soi lại phép tính của cổng agency; PDF chỉ khi cần giấy tờ.
- PDF + email vẫn dùng ở: agency nhỏ (SLNKY email hoá đơn hàng tuần), khách trực tiếp, thanh toán tư.
- **Terpbook:** có chế độ Portal (kỳ đối chiếu, Copy summary, Mark submitted, trả thiếu). Nhưng (a) Portal là công tắc phụ, luồng chính là PDF — thực tế có thể ngược lại;
  (b) cổng nhận từng job, app gom theo kỳ; (c) thiếu "đã đóng / nộp trong cổng" theo ca và hạn đóng; (d) **trùng từ:** trong nghề "portal" = portal-to-portal
  (tiền đi lại từ cửa nhà tới cửa nhà — SLNKY, ASLMO); chip "Portal" dễ bị đọc là tiền đi lại.

## 3. Luồng ghi ca ngay sau buổi dịch (bằng chứng mỏng)
- **Có bằng chứng:** hệ thống agency bắt đóng job bằng giờ thực khớp voucher, có danh sách "To Be Closed" (Dynamic Language) — app có "Needs closing" tương tự. Có nơi không báo cùng ngày
  thì không tính (Clark); hạn 72 giờ / 10 ngày / 30 ngày. Một người dùng Google Sheet mỗi năm một tab (ngày, agency, số job, tiền, dặm có được trả không, đỗ xe, ngày được trả); người khác chê
  bảng tính phải nhập giờ lần hai. Syntax: chỉ cần giờ bắt đầu / kết thúc, đồng bộ Google Calendar, ca lặp, ước tính dặm tự động.
- **Suy ra (chưa kiểm):** có thể việc tốn công nhất là nhập ca hai lần (ở hệ thống agency và ở app). Terpbook bắt tạo "Upcoming" bằng tay, không nhập lịch; ca "Already done" cần
  agency + loại việc + ngày + 2 giờ + dặm — nhiều hơn "3 chạm".
- **Chưa trả lời được:** phiên dịch viên ghi ở đâu / lúc nào (trong xe, hành lang, cuối ngày, cuối tuần), một ngày mấy ca. Cần lời kể thật (thread Reddit hoặc hỏi 3–5 người) trước khi sửa luồng ghi ca.

## Đề xuất (chờ Phương chốt từng mục)
- A. Mỗi agency chọn "ca kết thúc sớm: trả theo giờ đặt / giờ thực" (#1; đổi ADR 0001)
- B. Huỷ tính theo giờ / ngày làm việc (#2)
- C. Tối thiểu riêng tại chỗ / VRI (#3); giờ đi lại tính vào tối thiểu + làm tròn ¼ giờ (#4)
- D. Ghi đè giá / giá trọn gói trên Job (#5); giờ nghỉ không lương (#9)
- E. Hạn nộp theo agency + nhắc; cờ "đã báo agency ca kéo dài" (#6, #7)
- F. Lịch trả của agency thay Net X (#8); đổi tên "Portal" → "Agency portal"
- G. Portal ngang hàng hoá đơn: trạng thái "đã đóng / nộp trong cổng" theo từng ca (mảng 2)
- H. Ca lặp theo học kỳ (#11); nhập lịch — chỉ sau khi có lời kể thật về luồng ghi ca
- Không làm ở 1.0: #10, #12.

## Nguồn
- ASLIS (MN): https://www.aslis.com/tutorial-invoice/
- SLNKY (KY): https://slnofky.com/freelancing/
- Associates in Sign Language (MO): https://aslmo.com/policies/
- Vital Signs: https://www.vitalsignsinterpreting.com/pricing
- Syntax: https://syntax.plus/
- Dynamic Language: https://support.dynamiclanguage.com/portal/en/kb/articles/interpreter-faq
- Idaho courts: https://isc.idaho.gov/interpreters/Interpreter_Invoice-Instructions.pdf
- Texas HHS: https://hhs.texas.gov/doing-business-hhs/vendor-contractor-information/cssa-maximum-rates
- Clark College: https://clark.edu/dac/documents/independent-contract-interpreters-faq.pdf
- Maravilla (chỉ qua tóm tắt tìm kiếm, trang chặn bot): https://maravillaaslservices.com/submit-invoice/
- Chưa kiểm: mức IRS 2026 (ASLIS ghi $0,70).
