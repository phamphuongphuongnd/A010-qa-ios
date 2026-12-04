# A010-terpbook — Terpbook: Interpreter Invoices · product.md

> Nguồn sự thật về tính năng + màn hình. Đủ chi tiết để Claude Design vẽ mockup Hi-Fi tới từng nút và để code không phải đoán.
> Chữ trên giao diện viết **tiếng Anh** (trong ngoặc kép). Thuật ngữ theo `CONTEXT.md`. Ý tưởng gốc: `y-tuong.md`.
> Phiên bản 1 — 2026-12-02 (grill với Phương 2/12).

## 1. Tóm tắt sản phẩm
- **Cho ai:** phiên dịch viên ASL có chứng chỉ, làm tự do ở Mỹ, nhận **Job** từ 2–5 **Agency** (y tế, pháp lý, trường học,
  cộng đồng), nhiều người làm thêm **VRS** / trường học trả lương W-2. Tự lập hoá đơn, tự lo thuế.
- **Giải quyết gì:** mỗi agency một luật trả tiền; hiện họ tự nhớ, tự tính lại trong bảng tính / QuickBooks mỗi kỳ.
  1. Khai **Rate profile** của mỗi agency **một lần**: giá theo loại việc, giá đội, **Minimum**, **Rounding increment**,
     **Surcharge**, **Cancellation tier**, no-show, **Travel**, chu kỳ hoá đơn, Net X, cổng riêng hay không.
  2. Nhận việc → tạo Job **Upcoming**; xong việc → chạm **Complete** / **Cancelled** / **No-show** (hoặc ghi thẳng Job đã xong).
  3. App áp luật → Job có bảng tính giải thích → tự thêm vào **Invoice** đang mở của agency (hoặc **Reconciliation period**
     nếu agency dùng cổng riêng).
  4. Hết kỳ → xem lại, ghi chú từng dòng, phần **Explanation of charges** tự sinh → PDF → share / email → Mark as sent.
  5. Ghi **Payment** → biết Paid / Partially paid / Overdue / **Short-pay** và dòng nào có thể bị cắt.
  6. Báo cáo thu nhập theo agency / tháng, tách 1099 / W-2, **Set-aside** theo % tự đặt, CSV cả năm, sổ **CEU**.
- **Nguyên tắc:**
  1. **Không lưu tên người Điếc, nội dung buổi dịch, chi tiết y tế.** Job chỉ có số job của agency, loại việc, nơi (ngắn, tuỳ chọn).
  2. **Không tư vấn thuế:** Set-aside chỉ là % người dùng tự đặt × tiền đã nhận. Ghi "Not tax advice".
  3. Offline, không tài khoản, không server, không quảng cáo, không theo dõi. Dữ liệu chỉ trên máy + file sao lưu của người dùng.
  4. Tính đúng tới cent, giải thích được từng con số (người dùng phải cãi được với agency bằng chính hoá đơn).
  5. Ghi Job sau buổi dịch phải nhanh: ≤ 3 chạm cho ca bình thường, dùng được một tay.
- **Bản đầu miễn phí toàn bộ.** Không có màn Pro, không mua trong app.

## 2. Danh sách tính năng
| Mã | Tính năng | Màn |
|---|---|---|
| F-01 | Onboarding 3 trang → khai agency đầu tiên hoặc dữ liệu mẫu | S-01 |
| F-02 | Agency + Rate profile: tạo / sửa / lưu trữ; tóm tắt luật bằng lời; **Rule preview** (thử tính một Job) | S-08, S-09, S-09a–S-09f |
| F-03 | W-2 source (VRS / trường): lương $/h, ghi ca, thu nhập ước tính | S-10 |
| F-04 | Job: tạo Upcoming hoặc Already done, sửa, nhân bản, xoá | S-03 |
| F-05 | Đóng Job: Complete / Cancelled / No-show; "Needs closing" cho Job quá giờ | S-04, S-05, S-02 |
| F-06 | Engine tính tiền + bảng giải thích trên Job | S-06 |
| F-07 | Travel (dặm, giờ đi lại) + Expense gắn Job (hoàn / không hoàn) | S-04, S-04a |
| F-08 | Invoice theo chu kỳ agency: tự gom, ghi chú dòng, Explanation of charges, chốt sớm, khoá khi gửi, Reopen → `-R1` | S-11, S-12 |
| F-09 | PDF hoá đơn + share sheet / email kèm file + Mark as sent | S-12, S-13 |
| F-10 | **Portal agency**: Reconciliation period, Copy summary, Mark submitted | S-15 |
| F-11 | Payment nhiều lần, Overdue, Close as short-paid, gợi ý dòng bị cắt | S-14, S-12, S-15 |
| F-12 | Today: Needs closing, hôm nay, sắp tới, hoá đơn tới kỳ / quá hạn, Set-aside | S-02 |
| F-13 | Jobs: danh sách, lọc, tìm số job | S-07 |
| F-14 | Reports theo kỳ: 1099 / W-2, agency, tháng, dặm, chi phí, huỷ; **Export CSV** cả năm | S-16 |
| F-15 | Set-aside: % thuế / hưu tự đặt × tiền 1099 đã nhận | S-17 |
| F-16 | CEU log + tiến độ chu kỳ chứng chỉ | S-18, S-18a |
| F-17 | Thông báo: tới kỳ gửi hoá đơn, quá hạn, nhắc đóng Job, sao lưu; danh sách ngày lễ | S-21 |
| F-18 | Backup & restore mã hoá, tự động ra thư mục Drive / iCloud, nhắc 30 ngày | S-22 |
| F-19 | More, Your business info, giao diện, dữ liệu mẫu, Privacy & about, Delete all data | S-19, S-20, S-23, S-24 |

## 3. Engine tính tiền — bắt buộc đúng
### 3.1 Chung
- Thời gian lưu theo **phút nguyên**, tiền theo **cent nguyên**, dặm theo **phần mười dặm** nguyên. Múi giờ = giờ máy.
- Một Job có: Booked start/end, (khi Complete) Actual start/end, **Offered at** (lúc agency giao việc, tuỳ chọn), Assignment type,
  Team (có/không), miles (round trip), travel minutes (round trip), Expense, công tắc ghi đè từng Surcharge (Auto / On / Off).
- End < Start → hiểu là **qua nửa đêm** (+1 ngày), hiện nhãn "(+1 day)". Job dài > 16 giờ → lỗi.
- Khi Job được đóng (Complete / Cancelled / No-show) → lưu **Rule snapshot** + kết quả tính (các dòng) vào Job. Sửa Rate profile sau
  đó **không** đổi Job cũ; khi Save profile, nếu agency có Job trên hoá đơn đang mở (Draft) → hỏi "Recalculate jobs on open
  invoices with the new rules?" [Keep old rules] [Recalculate]. Job trên hoá đơn đã gửi không bao giờ tự tính lại.
- **Điều khoản riêng của một Job (Agency Job, khảo sát 4/12 #5, #9):** `rateOverrideCents` ("Hourly rate for this job" — thay Base /
  Type / Team rate của agency; Surcharge vẫn cộng), `flatFeeCents` ("Flat fee for the service" — thay giờ × giá **và** Surcharge,
  một dòng dịch vụ = phí trọn gói; × % huỷ / no-show; đi lại + expense hoàn lại vẫn tính; **có cả hai thì flat fee thắng**) và
  `unpaidBreakMin` ("Unpaid break" — phút nghỉ không lương trừ khỏi Actual trước khi làm tròn / Minimum; chỉ Job Completed; phải
  nhỏ hơn thời gian Actual). W-2 không có các trường này.
- **Làm tròn tiền:** mỗi dòng = round half-up(phút × cent/giờ ÷ 60) hoặc (phần mười dặm × cent/dặm ÷ 10). Tổng = cộng các dòng.

### 3.2 Giá giờ (hourly) của Job
1. `rate` = giá theo Assignment type nếu agency có ghi đè, không thì **Base rate**.
2. Team job và agency có **Team rate** → `rate` = Team rate (thay cho bước 1).
3. Surcharge đang áp: `hourly = rate × (1 + Σ%) + Σ$/h` (các % cộng với nhau, không nhân chồng).
- Assignment type cố định: "Medical", "Legal", "Educational", "Community", "VRI", "Other".

### 3.3 Giờ tính của Job Completed (ADR 0001)
- `actual = Actual end − Actual start` (phút).
- `rounded = ceil(actual / increment) × increment` (increment 0 = không làm tròn; 15 / 30 / 60).
- `billable = max(rounded, Minimum)`. Dòng dịch vụ = billable × hourly.
- Kết thúc sớm hơn Booked → mặc định tính ít hơn (theo giờ thực). Actual mặc định = Booked khi bấm Complete.
- **"When a job ends early" (mỗi agency, S-09b, khảo sát 4/12):** "Pay time worked" (mặc định, như trên) hoặc "Pay booked time":
  `billable = max(rounded actual, Minimum, Booked)`; Job chạy lâu hơn Booked vẫn tính giờ thực làm tròn. Dòng gắn nhãn "Booked time".
- **Minimum cho VRI (S-09b):** `vriMinimumMinutes` (trống = như Minimum chung) áp cho Job loại "VRI".
- **Giờ đi lại tính vào Minimum (S-09e, mặc định tắt):** Minimum của dòng dịch vụ = Minimum − phút đi lại được trả (không dưới 0);
  tổng dịch vụ + đi lại vẫn ≥ Minimum. Chỉ khi "Pays travel time" bật.

### 3.4 Surcharge
| Loại | Khai trong profile | Tự bật khi | Áp lên |
|---|---|---|---|
| "After-hours" | khung giờ (VD 6:00 PM–7:00 AM), +$/h hoặc +%, chế độ **Whole job** / **Only hours in window** | Whole job: **giờ bắt đầu** nằm trong khung · Only hours: Job có phút nằm trong khung | Whole: mọi giờ tính · Only: phần giờ trong khung |
| "Weekend / holiday" | +$/h hoặc +%; ngày lễ lấy từ danh sách S-21 | Ngày bắt đầu là Thứ Bảy / Chủ Nhật / ngày lễ | cả Job |
| "Short notice" | ngưỡng giờ (VD < 24 h), +$/h hoặc +% | `Booked start − Offered at` < ngưỡng (Offered at trống → không tự bật) | cả Job |
- Mỗi Job hiện từng Surcharge dạng chip "Auto · On" / "Auto · Off"; chạm đổi On / Off tay (ghi "Set by you").
- **Only hours in window:** phút trong khung tính trên Actual time; phần phút thêm do làm tròn và do Minimum được gán vào **cuối Job**
  (nếu cuối Job nằm trong khung thì phần thêm thuộc khung). Hoá đơn ra 2 dòng: giờ thường + giờ trong khung.
- Weekend và holiday trùng nhau → áp một lần.

### 3.5 Huỷ và No-show
- **Notice** = Booked start − lúc nhận báo huỷ (giờ). Profile có danh sách **Cancellation tier**, VD: "48 h or more → 0%",
  "24–48 h → 50%", "under 24 h → 100%". Mốc là **≥ cận dưới** (đúng 48 h → bậc "48 h or more").
- Giờ tính = `max(Booked duration, Minimum) × tier %` (không làm tròn thêm). Hourly theo §3.2, Surcharge tự bật tính trên Booked time.
- **Cách đếm báo trước (S-09d, `cancellationClock`):** "All hours" (mặc định, mọi giờ lịch) hoặc "Weekday hours" (chỉ giờ Thứ Hai–Thứ Sáu,
  bỏ cả Thứ Bảy / Chủ Nhật; không bỏ ngày lễ). Báo Thứ Sáu 9:00 cho Job Thứ Hai 9:00 = đúng 24 giờ.
- Tier 0% → Job "Not billable", **không** lên hoá đơn (vẫn hiện trong Jobs + báo cáo số Job bị huỷ).
- **No-show:** % riêng (mặc định 100%) × max(Booked, Minimum); **có** tính Travel (người dịch đã tới).
- Late cancellation: Travel chỉ tính khi profile bật "Pay travel on late cancellations" (mặc định tắt).

### 3.6 Travel
- **Mileage:** $/mi; "Free miles" N; cách nhập "Round trip" (mặc định) hoặc "One way" (app nhân 2 khi tính). Tiền = max(0, miles − N) × $/mi.
- **Travel time** (tuỳ chọn): trả sau "Free minutes" N (round trip), theo "% of job rate" (hourly của Job không gồm Surcharge) hoặc
  "$/h flat". Tiền = max(0, minutes − N, làm tròn lên theo "Round paid travel time up to": không / 15 / 30 / 60) × giá/60 (mặc định không làm tròn).
- Job huỷ 0% / late cancel không bật travel → bỏ qua miles đã nhập (vẫn lưu cho báo cáo dặm).

### 3.7 Expense
- Loại: "Parking", "Tolls", "Meals", "Transit / rideshare", "Other" + số tiền + ghi chú ngắn.
- Cờ "Agency reimburses" (mặc định theo profile: "Reimburses parking & tolls" bật/tắt) → lên hoá đơn thành dòng riêng.
  Không hoàn → chỉ vào báo cáo / CSV.

### 3.8 Billing period & gắn Job vào hoá đơn
- Chu kỳ: "Per job" · "Weekly" (ngày bắt đầu tuần, mặc định Monday) · "Every 2 weeks" (ngày neo) · "Twice a month" (1–15, 16–cuối) · "Monthly".
- Job thuộc kỳ theo **ngày Booked start**. Mỗi agency mỗi kỳ tối đa 1 Invoice (hoặc 1 Reconciliation period nếu agency dùng cổng riêng — "Agency portal").
- Job đóng mà kỳ của nó đã Sent → vào hoá đơn đang mở của agency, dòng gắn nhãn "From an earlier period".
- "Per job": mỗi Job billable đóng xong tạo ngay 1 Invoice Draft riêng.
- **Số hoá đơn** cấp khi **Finalize** (không cấp cho Draft): tiền tố + số tăng dần theo agency (khai số bắt đầu), VD "LKS-101".
  Revision: "LKS-101-R1", "-R2".
- Issue date = ngày Mark as sent (sửa được). **Due date theo "lịch trả" của agency** (S-09f "How does this agency pay?", từ 2026-12-04):
  - **"Net days"** (mặc định): Due date = Issue date + Net X ngày.
  - **"Twice a month (15th and last day)"** (ASLIS): hoá đơn agency nhận ngày 1–15 → trả **ngày cuối cùng của tháng đó**; nhận ngày 16–cuối
    → trả **ngày 15 tháng sau** (qua Dec 31 → Jan 15; tháng 2 lấy 28/29).
  - **"Weekly on [weekday]"** (SLNKY): Due date = thứ đã chọn của **tuần sau** tuần chứa Issue date (tuần Thứ Hai–Chủ Nhật); Issue đúng
    ngày thứ đó → tuần sau (+7). VD Issue Wed Dec 2, trả Friday → Fri Dec 11.
  - Áp cho mọi nơi tính Due date: "Mark as sent" (S-13 hỏi "Did you send…?" nêu đúng ngày), "Mark as submitted" (S-15), sửa ngày Issue, quá hạn
    (Overdue = hôm nay > Due date đã lưu). Đổi lịch trả không sửa Due date của hoá đơn đã Sent; Reopen rồi Mark as sent lại thì tính lại.
- **Hạn nộp của agency (E1):** S-09f "Agency has a deadline to submit jobs" + "Agency's deadline to submit (days after the job)" (1–365,
  `billing.submitWithinDays`; tắt = không có hạn). Hạn của mỗi Job = **ngày của Booked end + N ngày**. Hoá đơn / kỳ chưa gửi lấy hạn **sớm
  nhất** trong các Job của nó. Hiển thị: S-12 (Draft / Ready to send) có dòng "Send by Thu, Dec 17" (neutral); còn ≤ 2 ngày → kiểu cảnh báo
  "Send by Fri, Dec 4 · 2 days left" / "Send by today"; quá hạn → "Past the agency's 10-day window — ask the agency before sending". Today
  → "Invoices" (hàng Ready to send / Ready to submit) có cùng dòng ngắn ("Send by Dec 17", "Past the agency's 10-day window"). Thông báo: xem §6.

### 3.9 Trạng thái Invoice / Reconciliation period
- Invoice: **Draft** (đang gom) → **Ready to send** (kỳ đã hết, Draft) → **Sent** → **Partially paid** → **Paid**; **Overdue** = Sent hoặc
  Partially paid và hôm nay > Due date; **Closed short** = người dùng chốt "Close as short-paid".
- Reconciliation: **Open** → **Ready to submit** → **Submitted** → Partially paid / Paid / Overdue / Closed short.
- Đã Sent / Submitted → mọi Job trong đó khoá sửa. "Reopen" (S-12) → trở về Draft, cùng số + Revision kế, giữ Payment.
- **Short-pay gợi ý dòng:** khi còn thiếu > 0, liệt kê dòng có số tiền **bằng đúng** phần thiếu (nhãn "Matches the shortfall"), sau đó
  các dòng Late cancellation / No-show / Minimum (nhãn "Often disputed").
- **Agency portal: trạng thái theo từng Job.** Agency có cổng riêng nhận từng Job, còn app gom theo kỳ, nên mỗi Job đã đóng có thêm
  hai dấu sổ sách (không phải trạng thái hoá đơn, không đổi tiền, không bị khoá khi kỳ đã Submitted): `portalEnteredOn` — ngày người dùng
  đã nhập Job đó vào cổng (S-06 công tắc, S-15 "Mark all as entered"), và `overrunToldAt` — lúc đã báo agency Job kéo dài hơn giờ đặt
  (S-06 "Mark as told"). Kỳ vẫn Submitted theo ngày người dùng bấm "Mark as submitted"; số "N of M jobs entered in the portal" chỉ để đối chiếu.

### 3.10 Set-aside
- Hai % người dùng tự đặt: "Taxes" và "Retirement" (để trống = không hiện). Áp lên **Payment** từ Agency (1099) trong kỳ chọn.
  Không áp lên W-2. Hiện "Set aside $328.13 of $937.50 received (Taxes 25% · Retirement 10%)". Mỗi mục làm tròn cent half-up.

### 3.11 Kiểm số (unit test bắt buộc, dùng dữ liệu mẫu §8 — đồng hồ cố định Wed Dec 2, 2026 10:00 AM)
- Mỗi Job mẫu §8 có tổng mong đợi; test tính lại đúng tới cent. Thêm biên: qua nửa đêm, Notice đúng 24 h / 48 h, increment 0,
  Only-hours khi Job bắt đầu ngoài khung, weekend + holiday trùng, Short notice khi Offered at trống, tier 0%, round half-up .5.

- **Luật bổ sung sau khảo sát 4/12 (số kiểm nằm trong `src/domain/__tests__/realworld.test.ts`, dùng profile Lakeside §8.1):** đặt 3 h / dịch 2 h → "Pay time worked" $120.00,
  "Pay booked time" $180.00 · Job Thứ Hai 9:00 báo huỷ Thứ Sáu 15:00 = 66 h lịch (bậc 48 h → không tính tiền) nhưng 18 h theo giờ ngày thường (bậc dưới 24 h → 100% = $120.00) ·
  VRI 30 phút: tối thiểu 2 h $110.00, tối thiểu VRI 1 h $55.00 · 1 h + 30 phút đi lại ($30/h): tối thiểu 2 h → $135.00; tính đi lại vào tối thiểu → $105.00 · đi lại 40 phút làm tròn ¼ giờ = 45 phút ·
  giá riêng $80/h × 3 h = $240.00 · giá trọn gói $250.00 (+ dặm + chi phí hoàn) · nghỉ không lương 30 phút trên ca 3 h = 2.5 h = $150.00 · lịch trả 15 / cuối tháng theo ngày nhận (test `dueDate`) · ca lặp (test `series`).

## 4. Điều hướng
- **5 tab dưới:** "Today" (S-02) · "Jobs" (S-07) · "Invoices" (S-11) · "Reports" (S-16) · "More" (S-19).
- Nút nổi "+ Job" ở Today và Jobs → S-03. Today → thẻ Job → S-04 / S-05 / S-06. Invoices → S-12 / S-15. More → S-08, S-10, S-17,
  S-18, S-20 – S-24.
- Sheet (kéo lên từ dưới): S-04, S-04a, S-05, S-14, ghi chú dòng, chọn agency.

## 5. Màn hình (từng nút, trạng thái)
### 5.0 Quy ước chung
- Một giao diện cho Android + iOS; khác nhau chỉ ở hành vi hệ thống (back, sheet, bộ chọn ngày giờ, share sheet).
- Nút: Primary 52 cao, Secondary 48, vùng chạm ≥ 48×48; 5 trạng thái Default / Pressed / Focused / Disabled / Loading.
- Ô tiền: bàn phím số, 2 số lẻ, "$" cố định trái. Ô giờ: bộ chọn giờ hệ thống, bước 5 phút. Ô dặm: 1 số lẻ.
- Kiểm lỗi khi rời ô và khi Save; Save lỗi → cuộn tới ô lỗi đầu + rung + đọc lỗi cho trình đọc màn hình.
- Hộp xác nhận: nút an toàn trái, nút phá huỷ đỏ phải. Sheet có thay đổi mà đóng → "Discard changes?" [Keep editing] [Discard].
- Snackbar Undo 5 giây cho xoá / đóng Job. Rung nhẹ khi Complete / Mark as sent / ghi Payment.
- **Chấm màu agency** (8 màu chọn sẵn) đứng trước tên agency ở mọi nơi; W-2 source có chip "W-2".
- **Chip trạng thái** (luôn icon + chữ): Upcoming ◷ · Needs closing ! · Completed ✓ · Cancelled — billable ✕$ · Cancelled — not billable ✕ ·
  No-show ⌀ · Draft ✎ · Ready to send ➜ · Sent ✉ · Partially paid ◐ · Paid ✓ · Overdue ! · Closed short ≠ · Agency portal ⧉.
- Số tiền: chữ số tabular; âm không có. Giờ hiện "2.0 h" và "1 h 10 min" (thực tế). Ngày kiểu Mỹ "Tue, Nov 17".
- Cỡ máy 320–430, tablet nội dung tối đa 600; chữ tới 200% (bảng tính trên S-06 / S-12 chuyển thành thẻ dọc từ 130%).
- Chân màn Set-aside / Reports / CSV: "Terpbook does math, not tax advice."

### S-01 Onboarding (3 trang)
- Trang 1: "Every agency's rules, applied for you." — "Minimums, late cancellations, mileage, team rates. Set them once per agency."
- Trang 2: "Log a job in three taps." — "Terpbook builds each agency's invoice on its own schedule and flags short payments."
- Trang 3: "Private by design." — "No account, no ads. Your data stays on this phone. Never enter consumer names or health details —
  Terpbook only needs the agency's job number." + "Not tax advice."
- Nút trang 3: "Set up my first agency" (→ S-09 tạo mới, sau Save → S-02) · phụ "Explore with sample data" (nạp §8 → S-02).
- "Skip" ở trang 1–2 → trang 3.

### S-02 Today (tab 1)
- Header: "Today" + ngày "Wednesday, Dec 2". Nút "+ Job" nổi góc dưới phải.
- **Thẻ nhắc** (khi cần, trên cùng): "Back up your data — last backup 34 days ago" [Back up] · "Sample data is loaded" [Remove].
- **"Needs closing (2)"**: thẻ mỗi Job quá Booked end chưa đóng: chấm agency + tên, "Tue, Dec 1 · 10:00 AM – 12:00 PM · Community",
  số job, 3 nút nhỏ "Complete" (→ S-04) · "Cancelled" · "No-show" (→ S-05).
- **"Today"**: Job hôm nay theo giờ; Job đang diễn ra có nhãn "Now". Chạm → S-06.
- **"Next 7 days"**: tối đa 5 Job + "See all" (→ S-07 Upcoming).
- **"Invoices"**: hàng "Ready to send" (VD "Lakeside Interpreting · LKS draft · Nov 16–29 · $978.00" [Review]) · hàng "Overdue"
  (đỏ, "MLLS-6 · $637.50 · 16 days overdue") · "Ready to submit" cho agency dùng cổng riêng. Hàng Ready to send / Ready to submit của agency có hạn nộp thêm 1 dòng "Send by Dec 17" (cảnh báo khi ≤ 2 ngày / quá hạn; xem §3.9).
- **"Set-aside · last 30 days"**: "$328.13 of $937.50 received" + thanh nhỏ; chưa đặt % → "Set your set-aside %" (→ S-17).
- **Rỗng (chưa có agency):** minh hoạ cặp tay ký + "Add your first agency" + "Terpbook needs each agency's pay rules before it can
  bill a job." [Add agency] · liên kết "Explore with sample data".
- **Rỗng (có agency, không Job):** "No jobs yet. Tap + Job after you accept an assignment."

### S-03 Job form (tạo / sửa)
- Trên cùng segmented: "Upcoming" · "Already done" (tạo mới; sửa thì ẩn).
- Trường: "Agency or employer" (chọn, bắt buộc; mặc định agency dùng gần nhất) · "Agency job #" (tuỳ chọn) · "Assignment type"
  (chip 6 loại) · "Date" · "Start" · "End" (bắt buộc; nhãn "(+1 day)" khi qua đêm) · "Team job" (công tắc, ẩn với W-2) ·
  "Offered at" (mặc định = lúc tạo khi Upcoming; trống khi Already done; giải thích "Used for short-notice surcharges") ·
  "Location" (tuỳ chọn, ≤ 40 ký tự, placeholder "e.g. Downtown clinic") · "Note" (tuỳ chọn, ≤ 200 ký tự).
- **Thẻ "Special terms"** (chỉ Agency Job, ẩn với W-2; thu gọn mặc định, tự mở khi Job đã có điều khoản; khi thu gọn dòng phụ ghi
  "Flat fee $300.00" / "$90.00/h for this job"): "Hourly rate for this job" (tiền, tuỳ chọn; giải thích "Replaces {agency}’s rate.
  Surcharges still add.") · "Flat fee for the service" (tiền, tuỳ chọn; giải thích "Replaces hours × rate and Surcharges. Mileage, travel
  time and reimbursed expenses are still added."; điền cả hai → "Both are filled — the flat fee wins and the hourly rate is not used.") ·
  chú thích "Only for jobs where you agreed different terms with the agency." Duplicate giữ điều khoản.
- Dưới ô Location / Note luôn có dòng nhỏ: "Keep it general — no consumer names or health details."
- Chế độ "Already done": thêm "Actual start" / "Actual end" (mặc định = Booked), "Miles (round trip)", "Travel minutes" (chỉ khi
  agency trả), **"Unpaid break"** (phút, 0 / trống = không nghỉ; chỉ Agency Job, nằm ngay dưới Actual start / end),
  "+ Add expense" → Save = Complete luôn.
- Xem trước dưới cùng (sống): "Estimated: 2.0 h × $60.00 = $120.00" (Upcoming) hoặc tổng thật (Already done).
- Nút "Save" · khi sửa thêm "Duplicate" và "Delete job" (đỏ; Job trên hoá đơn đã gửi → ẩn, thay bằng dòng khoá S-06).
- Lỗi: "Choose an agency or employer" · "End must be after start" (khi bằng nhau) · "A job can't be longer than 16 hours" ·
  "Date is more than a year away" · "The break can’t be as long as the job" (Unpaid break ≥ thời gian Actual; Save cuộn tới ô này).
- Xem trước với điều khoản riêng: flat fee → "Estimated · Flat fee · $300.00" (không có "0.0 h"), Already done → "2 h worked → flat fee";
  có giá riêng → "2.0 h × $90.00" + dòng phụ "rate agreed for this job"; có nghỉ → "1 h 30 min worked → … " + "− 30 min unpaid break".
- Trùng: cùng agency + Job # đã có → cảnh báo vàng "Job #LKS-55821 already exists on Dec 2" [Save anyway].
- **Repeat (Upcoming job mới của agency):** khối "Repeat" nằm dưới Note, chỉ hiện khi **tạo mới + Upcoming + payer là agency** (ẩn
  khi sửa, "Already done", W-2). Mặc định "Does not repeat". Bật lên: chip thứ "Mon…Sun" (mặc định = thứ của ô Date), "Every week" /
  "Every 2 weeks", "Ends: On a date / After N jobs" (mặc định ngày cuối = Date + 12 tuần, hoặc 10 job), công tắc "Skip holidays"
  (mặc định bật; bỏ các ngày trong bảng holidays đang bật), dòng tóm tắt sống "12 jobs from Dec 7 to Mar 15" + "First Mon, Dec 7 ·
  last Mon, Mar 15" (+ "2 holidays skipped"). Tối đa **60 job** một lần; vượt thì cắt và hiện cảnh báo. Lỗi: "Choose at least one
  weekday" · "The last day is before the first day" · "Choose at least 1 job" · "No dates match…". Ngày đầu của chuỗi là ngày
  đầu tiên **từ Date trở đi** rơi vào thứ đã chọn (Date không cần trùng thứ). Save = tạo từng job **độc lập** trong một transaction
  (không cột mới, không mã chuỗi; sửa/xoá một job không đụng job khác): cùng payer, type, giờ, Team, Location, Note, Offered at =
  lúc mở form, **không Job #**. Snackbar "12 jobs added".

### S-04 Complete job (sheet)
- Tiêu đề "Complete job" + tóm tắt "Lakeside · Tue, Nov 17 · Booked 9:00–10:00 AM".
- "Actual start" / "Actual end" (mặc định Booked; nút nhanh "+15 min", "+30 min" cho End) · "Unpaid break" (phút, Agency Job; lỗi
  "The break can’t be as long as the job" khoá nút Complete) · "Team job" · "Miles (round trip)"
  (gợi ý số dặm lần trước cùng Location) · "Travel minutes" (nếu agency trả) · chip Surcharge (Auto / On / Off) · "+ Add expense" (S-04a).
- Khung kết quả sống: "1 h 10 min worked → 2.0 h billed (2-hour minimum)" + "Total $120.00".
- Nút "Complete" (Primary). Sau Save: snackbar "Added to Lakeside invoice (Nov 16–29)" [Undo] [View].

### S-04a Expense (sheet)
- "Type" (5 chip) · "Amount" · "Agency reimburses" (công tắc, mặc định theo profile) · "Note". Nút "Add" / "Save" / "Remove".

### S-05 Cancelled / No-show (sheet)
- Segmented "Cancelled" · "No-show".
- Cancelled: "When were you told?" (ngày + giờ, mặc định bây giờ) → hiện sống "Notice: 18 h · under 24 h → 100% of booked hours"
  + "Billable: 2.0 h × $60.00 = $120.00" hoặc "Not billable (48 h or more notice)".
- No-show: "Miles (round trip)" · "Travel minutes" · "Note" → "No-show: 100% of 2.0 h = $120.00 + mileage $7.00".
- Nút "Save". Tier 0% → snackbar "Saved — not billable".

### S-06 Job detail
- Header: chấm agency + tên, chip trạng thái, ngày giờ Booked (+ Actual nếu khác), loại việc, Team, Job #, Location.
- **"How this was billed"** (bảng giải thích, mỗi dòng 1 câu + số):
  - "Worked 1 h 10 min (9:00–10:10 AM)" → "Rounded up to 1 h 15 min (15-min increment)" → "Raised to 2.0 h (2-hour minimum)"
  - "Medical rate $60.00/h" (+ "After-hours +$10.00/h" nếu có) → "2.0 h × $60.00 = $120.00"
  - "Mileage: 12 mi round trip, first 20 mi unpaid → $0.00"
  - "Parking (reimbursed) $12.00"
  - **Total**.
  - Kèm "Rules as of Nov 17, 2026" (Rule snapshot) + liên kết "View rules".
- Hàng "On invoice": "LKS-101 · Sent Nov 30" → S-12 (hoặc "Lakeside draft · Nov 16–29").
- **Portal agency — "Entered in the agency portal"** (Job đã đóng, tính tiền được, của agency có cổng riêng): hàng công tắc, phụ đề
  "Entered on Dec 2" / "Not entered yet". Bật = lưu ngày hôm nay (`jobs.portalEnteredOn`), tắt = xoá. Chỉ là sổ sách: **không bị khoá**
  (dùng được cả khi Job nằm trong kỳ đã Submitted), không đổi tiền / dòng hoá đơn.
- **Thẻ "ran long"** (Job agency, không phải W-2, đã Completed, Actual dài hơn Booked, chưa báo): "This job ran 35 min over the booked
  time. Some agencies only pay the extra time if you tell them the same day." + nút "Mark as told" (lưu `jobs.overrunToldAt` = giờ hiện tại).
  Sau khi bấm: "Told the agency on Dec 2 · 3:40 PM" + "Undo". Cũng dùng được trên Job của hoá đơn đã gửi; không có thông báo đẩy.
- Nút: "Edit" · "Complete" / "Cancelled" / "No-show" (khi Upcoming) · "Change outcome" (khi đã đóng, chưa gửi).
- Khoá: "On sent invoice LKS-101. Reopen the invoice to edit this job." [Open invoice].
- W-2 Job: chỉ "Worked 4 h × $32.00 = $128.00 (estimated, before taxes)".

### S-07 Jobs (tab 2)
- Header "Jobs" + ô tìm "Search job #". Segmented "Upcoming" · "Past" · "All".
- Hàng chip lọc: agency (nhiều chọn) · trạng thái (Needs closing, Completed, Cancelled, No-show).
- Danh sách nhóm theo ngày ("Tue, Nov 17"): chấm agency, giờ, loại việc, Job #, chip trạng thái, số tiền bên phải (Upcoming: "est.").
- Vuốt trái: "Complete" (Upcoming) / "Delete" (khi được). Chạm → S-06.
- **Rỗng:** "No jobs match these filters." [Clear filters].

### S-08 Agencies (từ More)
- Danh sách: chấm màu + tên, dòng tóm tắt "$55/h · 2 h min · Biweekly, Net 30" (agency trả theo lịch thì thay "Net 30" bằng "15th & last day" / "Weekly, Fri"), chip "Agency portal" nếu có; nhóm "W-2 employers" bên dưới.
- Nút "+ Agency" · "+ W-2 employer". Mục lưu trữ: "Archived (1)" thu gọn.
- **Rỗng:** "No agencies yet" + [Add agency].

### S-09 Agency (tổng quan + sửa)
- Phần trên: "Name" (bắt buộc) · "Color" (8 chấm) · "Billing email" · "Billing address" · "Contact name / phone" (tuỳ chọn).
- **"Rules in plain English"** (tự sinh): "$55/h · Medical $60 · Legal $70 · Team $50/h · 2-hour minimum, rounded up to 15 min ·
  After-hours 6 PM–7 AM +$10/h · Weekend/holiday +$10/h · Short notice (under 24 h) +$15/h · Cancel: 48 h+ free, 24–48 h 50%,
  under 24 h 100% · No-show 100% · Mileage $0.70/mi over 20 mi round trip · Invoice every 2 weeks, Net 30".
- 6 hàng mở trang con: "Rates" (S-09a) · "Hours" (S-09b) · "Surcharges" (S-09c) · "Cancellations" (S-09d) · "Travel & expenses"
  (S-09e) · "Invoicing" (S-09f), mỗi hàng có 1 dòng tóm tắt.
- **"Try a job"** (Rule preview): chọn loại việc, start, end, Team, miles, outcome (Completed / Cancelled + notice / No-show) →
  ra bảng giải thích như S-06. Không lưu.
- Nút "Save" · "Archive agency" (ẩn khỏi bộ chọn, giữ lịch sử) · "Delete agency" (chỉ khi chưa có Job).
- Tạo mới: điền sẵn mặc định §5.1, tóm tắt cập nhật sống.

#### §5.1 Mặc định khi tạo agency
Base $50.00/h · không ghi đè loại việc · Team rate trống (= base) · Minimum 2 h · Increment 15 min · không Surcharge ·
Cancellation: "48 h or more → 0%", "under 48 h → 100%" · No-show 100% · Mileage tắt · Travel time tắt · Reimburses parking & tolls tắt ·
Every 2 weeks (neo Monday tuần này) · Net 30 · tiền tố = 3 chữ đầu tên in hoa + "-" · số bắt đầu 1 · Portal tắt.

#### S-09a Rates
- "Base rate" ($/h, bắt buộc, > 0) · "Rates by assignment type" (6 hàng, mỗi hàng công tắc "Same as base" hoặc ô $/h) · "Team rate"
  (trống = như giá thường). Lỗi: "Enter a rate above $0".

#### S-09b Hours
- "Minimum billed" (0, 0.5, 1, 1.5, 2, 2.5, 3, 4 h) · "Round actual time up to" (No rounding / 15 / 30 / 60 min) · ví dụ sống
  "A 1 h 10 min job bills 2.0 h".
- "When a job ends early" (Pay time worked / Pay booked time) · "Minimum for VRI (remote) jobs" (Same as above / 0…4 h).

#### S-09c Surcharges
- 3 thẻ (After-hours / Weekend & holiday / Short notice), mỗi thẻ công tắc bật; khi bật: "Amount" + chọn "$/h" / "%";
  After-hours thêm "From" / "To" + "Applies to" (Whole job if it starts in window / Only hours in window); Short notice thêm
  "Offered less than … hours before start". Liên kết "Edit holidays" → S-21.

#### S-09d Cancellations
- Danh sách bậc (tối đa 4): "Notice of at least [48] h → pays [0]%"…, bậc cuối luôn "Less than … h → [100]%". Nút "+ Add tier".
- "Count notice in" (All hours / Weekday hours) + dòng giải thích.
- "No-show pays [100]% of booked hours" · công tắc "Pay travel on late cancellations".
- Lỗi: "Tiers must go from longest to shortest notice" · "Percent must be 0–100".

#### S-09e Travel & expenses
- Công tắc "Pays mileage" → "$ per mile" (mặc định $0.70) · "Free miles" · "Enter miles as" (Round trip / One way).
- Công tắc "Pays travel time" → "Free minutes (round trip)" · "Round paid travel time up to" (No rounding / 15 / 30 / 60 min) ·
  công tắc "Travel time counts toward the minimum" · "Pay as" (% of job rate / $ per hour) + ô số.
- Công tắc "Reimburses parking & tolls by default".

#### S-09f Invoicing
- Công tắc **"This agency uses its own portal"** (giải thích "Terpbook won't make a PDF. It tracks what you submit and what you're paid.").
- "Billing cycle" (Per job / Weekly + ngày bắt đầu / Every 2 weeks + ngày neo / Twice a month / Monthly) · **"How does this agency pay?"** (3 lựa chọn:
  "Net days" → hiện "Payment terms" Net 7 / 15 / 30 / 45 / 60 / tuỳ · "Twice a month (15th and last day)" · "Weekly" + chọn thứ "Pays on"; xem §3.8) ·
  **"Agency has a deadline to submit jobs"** (công tắc) → "Agency's deadline to submit (days after the job)" 1–365 (xem §3.8) · "Invoice number prefix" + "Next number" (ẩn khi Agency portal) · "Default invoice note" (VD "Please reference
  job numbers when paying.") · "Remind me when a period ends" (công tắc).

### S-10 W-2 employer (VRS / trường)
- "Name" · "Color" · "Hourly wage" · "Note". Giải thích: "Hours and estimated pay only. No invoices, not counted in set-aside."
- Nút "Save" · "Archive".

### S-11 Invoices (tab 3)
- Header "Invoices". Segmented "Open" · "Sent" · "Paid" · "All".
- Nhóm theo agency: tiêu đề chấm + tên (+ chip Agency portal), rồi các hàng: "LKS-101 · Nov 16–29" (Draft: "Draft · Nov 30–Dec 13"),
  tổng, chip trạng thái, dòng phụ ("Due Dec 16" / "16 days overdue" / "$120.00 outstanding").
- Trên cùng khi có: dải tóm tắt "Outstanding $1,056.00 · Overdue $637.50" (chỉ tính hoá đơn đã Sent / Submitted).
- **Rỗng:** "No invoices yet. Complete a job and Terpbook starts the agency's invoice for you."

### S-12 Invoice detail
- Header: agency, số ("Draft" khi chưa chốt), kỳ "Nov 16–29, 2026", chip trạng thái, Issue / Due date, tổng lớn. Draft: dòng "Terms" ghi "Net 30" /
  "15th & last day" / "Weekly, Fri" theo lịch trả; đã Sent: "Due Wed, Dec 16 · Net 30" (hoặc theo lịch). Agency có hạn nộp: ngay trên header 1 dải
  "Send by …" (§3.8), cảnh báo khi ≤ 2 ngày / quá hạn.
- **Lines** (nhóm "Services" · "Travel" · "Expenses"): mỗi dòng ngày, Job #, loại việc, "2.0 h × $60.00", số tiền, nhãn phụ
  ("Minimum applied", "Late cancel 100%", "No-show", "After-hours", "From an earlier period"), biểu tượng ghi chú.
  Chạm dòng → sheet "Line note" (≤ 200 ký tự, in dưới dòng trên PDF) + "Open job".
- **"Explanation of charges"** (tự sinh, công tắc "Include on PDF" mặc định bật), VD:
  "Nov 17 — worked 1 h 10 min; Lakeside bills a 2-hour minimum." · "Nov 25 — cancelled with 18 h notice; under 24 h is billed at
  100% of booked hours." · "Nov 23 — no-show; billed 100% of booked hours plus mileage over 20 mi." Sửa tay được.
- **Payments**: danh sách ngày, số tiền, cách trả; "Paid $727.50 · Outstanding $120.00"; khi thiếu: khung vàng "Possible cuts" theo §3.9.
- Nút theo trạng thái:
  - Draft / Ready to send: "Review & send" (Primary → S-13) · "Add a job" (→ S-03 điền sẵn agency) · "Invoice note".
    Chốt trước khi hết kỳ → "This period isn't over. Jobs after today will go on a new invoice." [Cancel] [Finalize now].
  - Sent / Partially paid / Overdue: "Record payment" (Primary → S-14) · "Share PDF again" · "Reopen to edit" → hộp "You already sent
    LKS-101. After editing, send LKS-101-R1 and tell the agency it replaces the original." [Cancel] [Reopen].
  - Partially paid: thêm "Close as short-paid" → "Close LKS-100 with $120.00 unpaid? It stays in reports as short-paid." [Cancel] [Close].
- Thiếu thông tin người dùng khi Review & send → "Add your name and address for the invoice" → S-20.
- Agency chưa có billing email → nút email vẫn mở trình gửi, ô người nhận trống.

### S-13 Invoice PDF (xem trước + gửi)
- Bố cục PDF (Letter, dọc):
  - Trên trái: tên người dùng / business, credentials ("NIC, RID #12345"), địa chỉ, email, phone, EIN (nếu có). Trên phải: "INVOICE",
    số, Issue date, Due date, "Period Nov 16–29, 2026".
  - "Bill to": agency, địa chỉ, email.
  - Bảng: Date · Job # · Type · Time (booked / actual) · Hours · Rate · Amount; dòng ghi chú in nghiêng dưới dòng.
  - Mục con Travel, Expenses; Subtotal từng mục; **Total**; "Payments received"; **"Balance due"**.
  - "Explanation of charges" · "Payment instructions" (S-20) · "Invoice note".
  - Chân: "Generated with Terpbook" nhỏ. **Không** có tên consumer / nội dung.
- Nút: "Share PDF" (share sheet; tên file "Invoice LKS-101 - Alex Rivera.pdf") · "Email to agency" (trình gửi thư, đính PDF, tiêu đề
  "Invoice LKS-101 — Alex Rivera — Nov 16–29, 2026") · sau khi quay lại hỏi "Did you send LKS-101?" [Not yet] [Mark as sent].
- "Mark as sent" → Issue date hôm nay (sửa được) → Due date tính lại → trạng thái Sent.

### S-14 Record payment (sheet)
- "Amount" (mặc định = Outstanding) · "Date received" (mặc định hôm nay) · "Method" (Direct deposit / Check / Zelle / PayPal / Other) ·
  "Reference" (tuỳ chọn). Nút "Save".
- Sau Save: đủ → "Paid in full" + rung; thiếu → "Partially paid — $120.00 outstanding"; thừa → cảnh báo "This is $15.00 more than the
  balance" [Edit] [Save anyway].

### S-15 Reconciliation period (Agency portal)
- Header: agency + chip "Agency portal", tiêu đề "Agency portal period", kỳ, chip trạng thái, "Expected $298.50".
- Lines như S-12 (không PDF). Nút: "Copy summary" (chép văn bản các dòng: ngày, Job #, giờ, số tiền — để dán vào cổng) · "Mark as
  submitted" (ngày + "Agency portal reference" tuỳ chọn) · "Record payment" · "Reopen" · "Close as short-paid".
- Giải thích trên cùng: "Bridge Access Network uses its own portal. Submit these jobs there, then compare what they pay."
- **Trạng thái từng Job trong cổng:** dưới thẻ header là thẻ "2 of 4 jobs entered in the portal" (icon check khi đủ, đồng hồ khi chưa) + nút
  "Mark all as entered" (không hỏi lại; snackbar "Marked 2 jobs as entered." có [Undo] chỉ gỡ đúng các Job vừa đánh dấu). Mỗi dòng dịch vụ của
  một Job hiện "Entered in portal · Dec 2" (icon check) hoặc "Not entered yet" (icon đồng hồ) — không chỉ dựa vào màu. "Mark as submitted"
  khi còn Job chưa đánh dấu: cảnh báo nhẹ "2 jobs are not marked as entered yet." trong sheet, **không chặn**. Hàng "Ready to submit"
  của Today thêm "· 2 not entered".

### S-16 Reports (tab 4)
- Bộ chọn kỳ: "This month" · "Last month" · "This year" · "Custom". Công tắc "By job date" / "By payment date" (mặc định job date).
- Thẻ số: "Billed (1099)" · "Received" · "Outstanding" · "Short-paid" · "W-2 (est.)".
- Biểu đồ cột 12 tháng: cột chồng 1099 / W-2.
- Bảng theo agency: Jobs · Hours · Billed · Received · Short-paid; chạm → S-07 lọc agency.
- "Miles": tổng dặm, dặm được trả, tiền dặm. "Expenses": hoàn / không hoàn theo loại. "Cancellations": số Job huỷ có tiền / không tiền, no-show.
- Nút "Export CSV" → sheet chọn năm + loại file: "Jobs" · "Payments" · "Expenses & miles" · "CEUs" → share sheet.
  Cột Jobs CSV: date, agency_or_employer, income_type (1099/W-2), job_number, assignment_type, outcome, booked_start, booked_end,
  actual_start, actual_end, billable_hours, hourly_rate, services, surcharges, miles, mileage_amount, travel_time_amount,
  reimbursed_expenses, unreimbursed_expenses, total, invoice_number, invoice_status.
- **Rỗng:** "Reports appear after your first completed job."

### S-17 Set-aside
- 2 ô "% for taxes" · "% for retirement" (0–100, để trống = tắt). Kết quả theo kỳ (Last 30 days / This month / This year): "Received from agencies
  $937.50 → Taxes 25% $234.38 · Retirement 10% $93.75 · Total $328.13". Dòng "W-2 pay isn't included — your employer withholds."
- Chân "Terpbook does math, not tax advice. Ask a tax professional what to set aside."

### S-18 CEU log · S-18a CEU entry
- Thẻ tiến độ: "Cycle Jan 1, 2024 – Dec 31, 2027 · 5.6 of 8.0 CEUs · PS 4.0 of 6.0". Sửa chu kỳ: ngày bắt đầu / kết thúc,
  "Required total" (mặc định 8.0), "Required PS" (mặc định 6.0) — ghi chú "Check your certifying body's current rules."
- Danh sách khoá: ngày, tên, nhà cung cấp, CEU, chip PS / GS. "+ CEU".
- S-18a: "Title" (bắt buộc) · "Provider" · "Date" · "CEUs" (0.1–10, 1 số lẻ) · "Category" (PS / GS) · "Note". Save / Delete.

### S-19 More (tab 5)
- Nhóm "Work": "Agencies & employers" (S-08) · "CEU log" (S-18).
- Nhóm "Money": "Your business info" (S-20) · "Set-aside" (S-17).
- Nhóm "App": "Reminders & holidays" (S-21) · "Backup & restore" (S-22) · "Appearance" (System / Light / Dark) · "Load sample data" /
  "Remove sample data" · "Privacy & about" (S-23) · "Delete all data" (S-24).

### S-20 Your business info
- "Your name" (in trên hoá đơn) · "Business name" · "Credentials" (VD "NIC, RID #12345") · "Address" · "Email" · "Phone" ·
  "Tax ID (EIN)" (tuỳ chọn; dưới ô: "Use an EIN — don't put your Social Security number on invoices.") · "Payment instructions"
  (nhiều dòng) · "Invoice footer". Nút "Save". Xem trước nhỏ phần đầu PDF.

### S-21 Reminders & holidays
- Công tắc: "Invoice period ended" (9:00 AM ngày sau khi kỳ hết) · "Invoice overdue" (ngày sau Due date) · "Close today's jobs"
  (giờ chọn, mặc định 7:00 PM, chỉ khi có Job chưa đóng) · "Backup reminder" (> 30 ngày).
- "Holidays": danh sách ngày lễ liên bang Mỹ năm nay (11 ngày, mỗi ngày công tắc) + "+ Add date". Dùng cho Weekend / holiday.
- Hỏi quyền thông báo khi bật công tắc đầu tiên; từ chối → dòng "Notifications are off in system settings" [Open settings].

### S-22 Backup & restore
- "Back up now" → file mã hoá (mật khẩu đặt lần đầu, nhập 2 lần, "If you forget it, the backup can't be opened") → share sheet
  hoặc thư mục tự động.
- "Automatic backup": Off / Weekly vào thư mục đã chọn (Android SAF — Google Drive; iOS Files → iCloud Drive).
- "Last backup: Dec 1, 2026 · 0.4 MB". "Restore from backup" → chọn file → mật khẩu → "This replaces all data on this phone." [Cancel] [Replace].

### S-23 Privacy & about
- "Your data stays on this phone and in backups you create. Terpbook has no servers, no account, no analytics."
- "Don't store consumer names, health details or session content. Terpbook only needs the agency's job number."
- "Not tax or legal advice." · phiên bản · liên kết chính sách riêng tư · liên hệ.

### S-24 Delete all data
- Gõ "DELETE" để xác nhận → xoá DB + PDF đã tạo → về S-01.

## 6. Thông báo (local, không mạng)
- "Lakeside's period ended — invoice Nov 16–29 is ready ($978.00)." → S-12.
- "Bridge Access: Nov 16–30 is ready to submit in their portal ($298.50)." → S-15.
- "2 jobs for Lakeside must be sent by Dec 7." → S-12 (S-15 với kỳ cổng riêng): 9:00 AM **ngày trước hạn nộp sớm nhất** của hoá đơn / kỳ chưa gửi,
  chỉ khi agency có "deadline to submit" và công tắc "Invoice period ended" bật; hạn là hôm nay / ngày mai thì không còn slot "ngày trước" nên không báo.
- "MLLS-6 is overdue — $637.50 was due Nov 16." → S-12.
- "2 jobs from today still need closing." → S-02.
- "Time to back up — last backup 31 days ago." → S-22.
- Không thông báo quảng cáo. Đổi lịch khi đổi cài đặt / dữ liệu.

## 7. Dữ liệu (SQLite) — khung
- `agencies` (name, color, billing_email, billing_address, contact, is_portal, archived_at, is_sample)
- `rate_profiles` (agency_id, rules JSON có version + zod: rates, minimum_min, increment_min, surcharges, cancel_tiers, no_show_pct,
  travel, reimburse_default, cycle, anchor_date, net_days, prefix, next_number, default_note, remind)
- `w2_sources` (name, color, wage_cents, note, archived_at, is_sample)
- `jobs` (agency_id | w2_id, job_no, type, booked_start, booked_end, offered_at, location, note, team, status, actual_start, actual_end,
  cancel_notice_at, miles_tenths, travel_min, surcharge_overrides JSON, rule_snapshot JSON, lines JSON, total_cents, invoice_id,
  closed_at, is_sample)
- `expenses` (job_id, kind, amount_cents, reimbursable, note)
- `invoices` (agency_id, kind: invoice|reconciliation, period_start, period_end, number, revision, status, issued_on, due_on,
  submitted_on, portal_ref, total_cents, note, explanation, include_explanation, closed_short_cents, pdf_path)
- `invoice_lines` (invoice_id, job_id, group: service|travel|expense, description, minutes, rate_cents, amount_cents, tags JSON,
  note, sort) — Draft: sinh lại từ `jobs.lines`; Sent: đóng băng.
- `payments` (invoice_id, received_on, amount_cents, method, reference)
- `ceu_entries` (title, provider, date, ceus_tenths, category, note) · `holidays` (date, name, enabled) · `settings`
- PDF: `documentDirectory/invoices/{number}.pdf`. Không log dữ liệu Job.

## 8. Dữ liệu mẫu ("Explore with sample data") — cũng là kết quả mong đợi của test
> Đồng hồ test: **Wed Dec 2, 2026 10:00 AM**. Người dùng: "Alex Rivera", "Rivera Interpreting LLC", "NIC, RID #00000",
> Set-aside Taxes 25% · Retirement 10%. Mọi mục gắn `is_sample`, "Remove sample data" xoá một chạm.

### 8.1 Agency
- **Lakeside Interpreting** (xanh dương) — Base $55 · Medical $60 · Legal $70 · Team $50 · Min 2 h · Increment 15 · After-hours
  6 PM–7 AM +$10/h Whole job · Weekend/holiday +$10/h · Short notice < 24 h +$15/h · Cancel ≥ 48 h 0%, 24–48 h 50%, < 24 h 100% ·
  No-show 100% · Mileage $0.70/mi, 20 free mi round trip · không travel time · Reimburses parking & tolls · Every 2 weeks neo Mon
  Nov 2, 2026 · Net 30 · prefix "LKS-", next 101.
- **Metro Legal Language Services** (tím) — Base $75 · Legal $85 · Team $75 · Min 2 h · Increment 30 · After-hours 6 PM–8 AM +25%
  Only hours in window · Weekend +25% · Cancel ≥ 72 h 0%, < 72 h 100% · No-show 100% · Mileage $0.70/mi, 0 free · Travel time 50%
  of job rate after 60 free min · không hoàn chi phí · Monthly · Net 15 · prefix "MLLS-", next 7.
- **Bridge Access Network** (cam) — **Agency portal** · Base $48 · Educational $45 · Min 1 h · Increment 15 · Cancel ≥ 24 h 0%, < 24 h 100% ·
  No-show 100% · không travel · Twice a month · Net 30.
- **SignLink VRS** (W-2, xám) — $32.00/h.

### 8.2 Job + tổng mong đợi
| # | Agency | Ngày | Booked | Kết quả | Tính | Tổng |
|---|---|---|---|---|---|---|
| L1 | Lakeside | Tue Nov 17 | 9:00–10:00 Medical | Completed 9:00–10:10, 12 mi | 70→75 min→min 2.0 h × $60 | **$120.00** |
| L2 | Lakeside | Wed Nov 18 | 1:00–4:00 PM Legal, Team | Completed 1:00–4:20, 34 mi, parking $12 (hoàn) | 200→210 min = 3.5 h × $50 = $175.00 + 14 mi × $0.70 = $9.80 + $12.00 | **$196.80** |
| L3 | Lakeside | Sat Nov 21 | 10:00–12:00 Community | Completed đúng giờ, 18 mi | 2.0 h × ($55 + $10 weekend) | **$130.00** |
| L4 | Lakeside | Tue Nov 24 | 6:30–8:00 PM Medical | Completed 6:30–8:05, 26 mi | 95→105→2.0 h × ($60 + $10 after-hours) = $140.00 + 6 mi = $4.20 | **$144.20** |
| L5 | Lakeside | Wed Nov 25 | 9:00–11:00 Medical | Cancelled, báo Tue Nov 24 3:00 PM (18 h) | < 24 h → 100% × 2.0 h × $60 | **$120.00** |
| L6 | Lakeside | Fri Nov 27 | 10:00–12:00 Community | Cancelled, báo Wed Nov 25 10:00 AM (đúng 48 h) | ≥ 48 h → 0% | **Not billable** |
| L7 | Lakeside | Mon Nov 23 | 2:00–3:00 PM Medical | No-show, 30 mi | 100% × max(1 h, 2 h) × $60 = $120.00 + 10 mi = $7.00 | **$127.00** |
| L8 | Lakeside | Thu Nov 26 (Thanksgiving) | 8:00–10:00 Medical | Completed 8:00–9:45, 20 mi | 105→2.0 h × ($60 + $10 holiday) | **$140.00** |
| M1 | Metro | Wed Nov 4 | 9:00–11:00 Legal | Completed 9:00–11:40, 22 mi, 80 travel min, parking $18 (không hoàn) | 160→180 = 3.0 h × $85 = $255.00 + $15.40 + 20 min × $42.50/h = $14.17 | **$284.57** |
| M2 | Metro | Thu Nov 12 | 1:00–3:00 PM Legal, Team | Completed 1:00–2:10, 22 mi, 80 min | 70→90→2.0 h × $75 = $150.00 + $15.40 + 20 min × $37.50/h = $12.50 | **$177.90** |
| M3 | Metro | Thu Nov 19 | 4:00–7:00 PM Legal | Completed 4:00–7:15, 22 mi, 80 min | 195→210 min: 2.0 h × $85 = $170.00 + 1.5 h trong khung × $106.25 = $159.38 + $15.40 + $14.17 | **$358.95** |
| M4 | Metro | Tue Nov 24 | 9:00–12:00 Legal | Cancelled, báo Sun Nov 22 10:00 AM (47 h) | < 72 h → 100% × 3.0 h × $85 | **$255.00** |
| M5 | Metro | Tue Dec 1 | 9:00–11:00 Legal | Completed đúng giờ, 22 mi, 80 min | 2.0 h × $85 + $15.40 + $14.17 | **$199.57** |
| B1 | Bridge | Mon Nov 16 | 8:00–9:00 Educational | Completed 8:00–9:20 | 80→90 = 1.5 h × $45 | **$67.50** |
| B2 | Bridge | Wed Nov 18 | 8:00–9:00 Educational | Completed 8:00–8:50 | 50→60 = 1.0 h × $45 | **$45.00** |
| B3 | Bridge | Fri Nov 20 | 3:00–5:00 PM Community | Completed đúng giờ | 2.0 h × $48 | **$96.00** |
| B4 | Bridge | Mon Nov 30 | 8:00–10:00 Educational | Cancelled, báo Sun Nov 29 8:00 PM (12 h) | 100% × 2.0 h × $45 | **$90.00** |
| W1–W3 | SignLink | Sun Nov 22 6–10 PM · Sat Nov 28 8–12 · Sun Nov 29 8–12 | W-2 | Completed | 4 h × $32 mỗi ca | **$128.00** mỗi ca |

- Job lịch sử (chỉ để có hoá đơn cũ, không cần chi tiết bảng tính, 0 dặm):
  - Lakeside Nov 2–15 (LKS-100): Tue Nov 3 Medical 2 h $120.00 · Thu Nov 5 Legal 3 h $210.00 · Mon Nov 9 Medical **No-show** 2 h $120.00 ·
    Tue Nov 10 Community 2.5 h $137.50 · Thu Nov 12 Medical Team 3 h $150.00 · Fri Nov 13 Educational 2 h $110.00 → **$847.50**.
  - Metro October (MLLS-6): Oct 7 Legal 3 h $255.00 · Oct 15 Legal 2 h $170.00 · Oct 22 Legal 2.5 h $212.50 → **$637.50**.
  - Bridge Nov 1–15: Wed Nov 4 Educational 2 h $90.00 · Mon Nov 9 Community 2.5 h $120.00 → **$210.00**.
- Job chưa đóng / sắp tới: **Lakeside Tue Dec 1 10:00–12:00 Community #LKS-55790 → Needs closing** · **Bridge Wed Dec 2 8:00–9:00
  Educational → Needs closing** · Lakeside Wed Dec 2 1:00–3:00 PM Medical #LKS-55821 (Today) · Metro Thu Dec 3 9:00–12:00 Legal
  (Upcoming) · SignLink Sat Dec 5 8:00–12:00 (Upcoming).

### 8.3 Hoá đơn mong đợi
| Hoá đơn | Kỳ | Dòng | Trạng thái (Dec 2) | Tổng | Payment |
|---|---|---|---|---|---|
| LKS-100 | Nov 2–15 | 6 | Sent Nov 16, due Dec 16 → **Partially paid** | $847.50 | Nov 28 $727.50 Direct deposit → thiếu **$120.00**, "Matches the shortfall: Nov 9 No-show $120.00" |
| Lakeside draft | Nov 16–29 | L1–L5, L7, L8 (L6 không lên) | **Ready to send** | **$978.00** | — |
| MLLS-6 | Oct 2026 | 3 | Sent Nov 1, due Nov 16 → **Overdue 16 days** | $637.50 | — |
| Metro draft | Nov 2026 | M1–M4 | **Ready to send** | **$1,076.42** | — |
| Metro draft | Dec 2026 | M5 | Draft | $199.57 | — |
| Bridge recon | Nov 1–15 | 2 | **Paid** | $210.00 | Nov 30 $210.00 |
| Bridge recon | Nov 16–30 | B1–B4 | **Submitted** Dec 1 | $298.50 | — |
- Today mong đợi: Needs closing 2 · Today 1 · Ready to send 2 (Lakeside, Metro Nov) · Overdue 1 · Outstanding **$1,056.00** ·
  Set-aside last 30 days (= tháng 11): received **$937.50** → Taxes **$234.38** · Retirement **$93.75** · Total **$328.13**.
- Reports November (by job date, 1099): Lakeside $1,825.50 · Metro $1,076.42 · Bridge $508.50 → **$3,410.42**; W-2 **$384.00**;
  Miles 206 (Lakeside 140, Metro 66); Cancellations: 4 (3 billable, 1 not billable), No-show 2.
- CEU mẫu: "Ethics in Medical Settings" · RID-approved sponsor · Oct 14, 2026 · 0.6 · PS; "Legal Interpreting Foundations" · Sep 9,
  2025 · 1.0 · PS; "Vicarious Trauma Workshop" · Mar 3, 2025 · 0.4 · GS. Chu kỳ Jan 1, 2024 – Dec 31, 2027 → 2.0 of 8.0 · PS 1.6 of 6.0.

## 9. Định hướng thiết kế (cho Claude Design)
- **Cảm giác:** công cụ nghề nghiệp, gọn, đáng tin như sổ sách — không màu mè tài chính. Người dùng thường mở app **ngay sau buổi
  dịch, đứng ngoài hành lang bệnh viện / toà án**: chữ đủ lớn, nút to, một tay, ít bước.
- **Design system mới** cho Terpbook (không dùng lại Indigo của A008): đề xuất màu nhấn **xanh rêu đậm / teal-green** (gợi sổ sách,
  bình tĩnh), trung tính ấm; trạng thái: Draft xám · Sent xanh dương · Partially paid hổ phách · Paid xanh lá · Overdue / Closed short
  đỏ son · Needs closing hổ phách. Có bản sáng + tối. Phương chốt màu ở Bước 2.
- **Chấm màu agency** là thứ nhận diện chính trong mọi danh sách (8 màu dễ phân biệt cả khi mù màu đỏ-lục, luôn kèm tên).
- Chữ: sans hiện đại (Inter hoặc tương đương), **số tabular** cho mọi số tiền / giờ. Bảng tính S-06 / S-12 dễ đọc như hoá đơn giấy.
- Biểu tượng app: cuốn sổ + bàn tay ký / dấu tick hoá đơn; wordmark "Terpbook".
- Cần mockup: S-01 (3 trang), S-02 (đủ thẻ + 2 trạng thái rỗng), S-03 (Upcoming + Already done), S-04, S-04a, S-05 (2 chế độ), S-06,
  S-07, S-08, S-09 + S-09a–S-09f, S-10, S-11, S-12 (Draft / Sent / Partially paid), S-13 (PDF + nút), S-14, S-15, S-16, S-17, S-18,
  S-18a, S-19 – S-24; bản tối cho S-02, S-06, S-12; trang Components (nút, chip trạng thái, chấm agency, thẻ Job, hàng hoá đơn, sheet).
- Nội dung trong mockup dùng đúng dữ liệu mẫu §8.

## 10. Store (ghi sẵn)
- **Tên Play (≤ 30):** "Terpbook: Interpreter Invoices" · App Store subtitle: "Agency rules, jobs & billing".
- **Mô tả ngắn:** "Set each agency's pay rules once, log jobs in seconds, and send the right invoice every time."
- Không hứa "tax-ready" / "IRS compliant"; ghi "Not tax advice". Không hứa "free forever". Không nhắc tên Syntax / OneTerp / QuickBooks.
- **Quyền:** thông báo. Không camera, không vị trí, không danh bạ. File qua bộ chọn hệ thống.
- **Data safety:** không thu thập, không chia sẻ (không server). Android Auto Backup tắt cho DB (sao lưu qua file mã hoá của app).
