# A010-terpbook — Lỗi (bước 4–6)

> Bước 4 chỉ ghi, bước 5 sửa từ nặng tới nhẹ. Sửa xong + test hồi quy → tick `[x]` và ghi commit.
> Mức: 🔴 chặn/sai dữ liệu · 🟠 sai chức năng · 🟡 giao diện/chữ.
> Gộp 2026-12-03 từ 3 file kết quả; lỗi trùng giữa các máy đã gộp thành 1 dòng. **Lỗi iOS** (mã `iOS-xx`, simulator CI) do phiên iOS QA thêm ở mục dưới.
> Đối chiếu mã cũ trong file kết quả: A13 `qa/runs/2026-12-03-step4-a13.md` (B-01…B-06) · máy ảo điện thoại `…step4-emu-phone.md` (B-40…B-45) · tablet `…step4-emu-tablet.md` (B-60…B-65).

> **Thử lại sau sửa (4/12):** B-01 ✅ emulator (cài mới → Onboarding đủ chữ Anh) · B-04 ✅ A13 (chữ 1,3: 3 nút xếp dọc, không gãy) · B-05 ✅ A13 (đổi cỡ chữ 0,8↔1,3 ở tab Invoices: ở lại Invoices) · mở Complete + vuốt đóng sheet ✅ A13 (sau khi bỏ reanimated). Còn chờ thử máy: B-02/03/06/07/08/10–14 (jest xanh; B-14 cần 1 thông báo thật).

## 🔴 Chặn phát hành
- [x] **B-01** 🔴 **Cài mới: 2 trang đầu Onboarding (S-01) hiện khoá dịch thô** ("s01.skip", "s01.next", "s01.art.lakeside", "s01.pages.p1.title"…); từ trang 3 chữ đúng. Người dùng mới nào cũng thấy. — case TC-181 — tái hiện: gỡ app → cài release → mở (cả A13 thật vi-VN / Android 14, emulator Android 11 và Android 17, tablet; 4/4 lần; `force-stop` rồi mở lại khi chưa xong onboarding vẫn lỗi; Delete all data → S-01 lại hiện **đúng** nên chỉ lần khởi động nguội đầu). Log: `ReactNativeJS: react-i18next:: useTranslation: You will need to pass in an i18next instance by using initReactI18next…` → i18next chưa khởi tạo lúc màn đầu vẽ. Giả thuyết (chưa kiểm): `import { t } from '@/i18n'` ở dòng đầu `app/_layout.tsx` có thể bị Metro nội tuyến nên `src/i18n/index.ts` chỉ chạy khi có ai gọi `t()`; perf4 đổi thứ tự khởi động (`startupGate`, re-export có tên) sau bản A13 481c27c — so với 481c27c khi sửa. Cài đè (đi thẳng Today) không lộ. — commit: ff1728d (sửa 3/12, chờ thử lại ở Bước 5)
  (file cũ: A13 B-06 · phone B-40 · tablet B-60)

## 🟠 Sai chức năng
- [x] **B-02** 🟠 **Sao lưu tự động bị hoãn im lặng khi "Last backup" ở tương lai** (LB-08). `src/backup/auto.ts:35` `now − lastBackupAt ≥ 7 ngày`: ngày tương lai → hiệu âm → không bao giờ đến hạn tới khi đồng hồ đuổi kịp; nhắc sao lưu `backupReminder` cùng gốc. Không có chặn. — case TC-105 — tái hiện (Bước 3): đẩy giờ máy tới 2/2027, để sao lưu tự động chạy, trả giờ thật → "Last backup: Feb 3, 2027". Sửa: coi `lastBackupAt > now` là không hợp lệ (kẹp về `now` hoặc coi như chưa sao lưu). — commit: 22431fe (sửa 3/12, chờ thử lại ở Bước 5)
  (file cũ: A13 B-04)
- [x] **B-03** 🟠 **Ghi thanh toán (S-14) có "Date received" trước ngày xuất hoá đơn vẫn lưu, không cảnh báo.** — case TC-144 — tái hiện: Invoices → LKS-100 (Issued Mon Nov 16, Partially paid, còn $120.00) → Record payment → Amount 120 → Date received Tue Nov 10 → Save → "Paid in full", Payments hiện "Tue, Nov 10 · $120.00". Mong đợi chặn hoặc cảnh báo ("before the invoice was issued"). Các nhánh còn lại đạt: số 0 chặn, vượt số còn thiếu hỏi "$15.00 more than the balance" [Edit] [Save anyway]. — commit: 4f66d04 (sửa 3/12, chờ thử lại ở Bước 5)
  (file cũ: phone B-41)
- [x] **B-04** 🟠 **Today › Needs closing: nút "Complete" (và Cancelled / No-show) gãy giữa chữ** — "Complet|e" ở 393 dp chữ 100 % (Android 11, density 440); "Comple|te", "Cancell|ed", "No-sho|w" ở 411 dp chữ 1,3 (A13). Ba nút cùng 1 hàng, nút có icon ✓ hẹp hơn chữ. Ở 320 dp và chữ 2,0 nút xếp dọc đúng. Là nút chính của màn chính, kích cỡ máy / chữ phổ biến. Màn Today viết lại ở perf4 (sau bản A13 481c27c). — case TC-171, TC-187 — tái hiện: Explore with sample data → Today, thẻ Needs closing (phone) hoặc `font_scale 1.3` (A13). — commit: abad666 (sửa 3/12, chờ thử lại ở Bước 5)
  (file cũ: A13 B-01 · phone B-42)

## 🟡 Giao diện / chữ
- [x] **B-05** 🟡 **Đổi cỡ chữ / density hệ thống khi app đang mở → app quay về Today, mất màn hiện tại** (và dữ liệu đang nhập dở). Bản release không crash, `logcat -b crash` rỗng, nhưng root dựng lại (`Running "main"`). — case TC-103 (LB-04 trên release) — tái hiện: A13 vào More › Backup & restore hoặc Jobs › Past; `settings put system font_scale 1.3` (hoặc `wm density`) → app hiện Today (2/2 lần). — commit: abad666 (sửa 3/12, chờ thử lại ở Bước 5)
  (file cũ: A13 B-02)
- [x] **B-06** 🟡 **S-12 ở chữ lớn / 320 dp (LB-06):** tên agency đầu thẻ bị cắt "Lakes.." / "Lakeside Int…" vì chip trạng thái (Overdue / Ready to send) chiếm chỗ; số job gãy giữa số ("#LKS-136 / 85" cho #LKS-13685); nhãn nhóm "SERVICES" gãy thành "SERVICE / S". Số tiền không gãy. — case TC-173, TC-187 — tái hiện: A13 `font_scale 2.0` + `wm density 540` → Invoices → LKS-73; hoặc emulator `wm density 540` → S-12 Lakeside draft. — commit: abad666 (sửa 3/12, chờ thử lại ở Bước 5)
  (file cũ: A13 B-03 · phone B-45)
- [x] **B-07** 🟡 **Sheet / form có bàn phím ở chữ 200 % + 320 dp: ô đang gõ bị header sheet che** (họ iOS B11). — case TC-174 — tái hiện: A13 chữ 2,0 + density 540 → Today › Complete → cuộn sheet → chạm ô Miles: header sheet ≈ 27 %, bàn phím ≈ 42 %, ô Miles nằm sát mép dưới header (y≈659 / header kết thúc ≈660), chỉ thấy thẻ tổng tiền + nút Complete. — commit: ade3f7a (giới hạn chữ tiêu đề sheet 130 %, vốn làm cho iOS-05; áp dụng cả Android → chờ thử lại A13 chữ 2,0 + 320 dp)
  (file cũ: A13 B-05)
- [x] **B-08** 🟡 **Snackbar ("Job deleted" [Undo], "Paid in full") ở tab Invoices nằm đè thanh 5 tab** (≈ 5 s): che nhãn tab và nuốt chạm vào tab. Ở Today / Jobs snackbar nằm trên thanh tab, đúng. — case TC-124 — tái hiện: Invoices → hoá đơn Draft → dòng → Open job → Edit → Delete job → quay về Invoices (Android 11, 1080×2280). — commit: abad666 (sửa 3/12, chờ thử lại ở Bước 5)
  (file cũ: phone B-43)
- [x] **B-09** 🟡 **Ở 320 dp, segmented 4 mục (Invoices: Open / Sent / Paid / All; Reports: This month / Last month / This year / Custom) tự xếp DỌC**, chiếm ≈ 26–33 % chiều cao màn trước khi tới nội dung; Jobs (3 mục) vẫn ngang → không đồng nhất. Không cắt chữ; có thể là chế độ dự phòng cố ý (sửa iOS B12) — Phương quyết giữ hay gọn lại (VD cuộn ngang). — case TC-187, TC-190 — tái hiện: `wm density 540` (phone) hoặc `wm size 640x1280` (tablet) → Invoices / Reports. — Phương đổi ý 4/12: sửa. Từ 320 dp chữ <200 % ô chọn nằm 1 hàng vuốt ngang (tự cuộn tới mục đang chọn); chữ ≥200 % vẫn xếp dọc. commit: (xem git log, chờ thử máy)
  (file cũ: phone B-44 · tablet B-65)
- [x] **B-10** 🟡 **Tablet: tab Jobs — ô tìm "Search job #", segmented Upcoming/Past/All và hàng chip lọc trải hết bề ngang** (≈ 1280 dp, ngang lẫn dọc) trong khi danh sách job đúng cột ≤ 600 dp. — case TC-186 — tái hiện: tablet → tab Jobs. — commit: abad666 (sửa 3/12, chờ thử lại ở Bước 5)
  (file cũ: tablet B-61)
- [x] **B-11** 🟡 **Tablet: sheet "Complete job" — tiêu đề, nút ✕, thanh "2 h worked → 2.0 h billed $110.00" và nút Complete giãn hết bề ngang** (nội dung giữa đúng 600 dp). — case TC-186 — tái hiện: tablet → Today → Needs closing → Complete. — commit: abad666 (sửa 3/12, chờ thử lại ở Bước 5)
  (file cũ: tablet B-62)
- [x] **B-12** 🟡 **Tablet: tiêu đề lớn của 5 tab (Today + ngày, Jobs, Invoices, Reports, More) nằm sát mép trái** màn hình, lệch khỏi cột nội dung căn giữa; tiêu đề màn con ("Invoice", "New job") căn giữa đúng. — case TC-186 — commit: abad666 (sửa 3/12, chờ thử lại ở Bước 5)
  (file cũ: tablet B-63)
- [x] **B-13** 🟡 **Tablet: Today rỗng chưa có agency — nút "Add agency" lệch trái** (x ≈ 935–1174 trong khi hình, tiêu đề, "Explore with sample data" ở tâm 1210) và sát dưới đoạn chữ; hình minh hoạ là một bàn tay, spec ghi "cặp tay ký". — case TC-116 — tái hiện: tablet → Remove sample data → tab Today. — commit: abad666 (sửa 3/12, chờ thử lại ở Bước 5)
  (file cũ: tablet B-64)

- [x] **B-14** 🟡 **Chạm 1 dòng trong nhóm thông báo Samsung (nhiều thông báo bị gộp) → mở Today thay vì đúng màn và xoá cả nhóm khỏi khay** (LB-07, Bước 3 R21 trên Samsung A13; **tái hiện lại ở Bước 4 trên emulator Android 17 gốc** → không riêng Samsung: đẩy giờ tới 5/1/2027, 19 thông báo gộp "Terpbook · 19", chạm dòng "Bridge Nov 16–30 is overdue" → mở Today, cả nhóm biến mất khỏi khay, mất 18 nhắc còn lại). Thông báo lẻ mở đúng màn (R6, R20). Gợi ý: group + summary riêng từng loại, hoặc chấp nhận. — case TC-177 — commit: 59ac72f (sửa 3/12, chờ thử lại ở Bước 5)
  (file cũ: Bước 3 LB-07)

## Lỗi iOS (phiên iOS QA thêm)
- [x] **iOS-01** 🟡 Pro Max AX-XL: nút hộp thoại ConfirmDialog gãy giữa từ ("Cance|l", "Add detail|s") — case TC-194 — tái hiện: iPhone 16 Pro Max, chữ accessibility-XL, Invoice LKS-101 → Review & send khi chưa có tên/địa chỉ → hộp thoại "Add your name and address for the invoice" (dùng chung ConfirmDialog nên mọi hộp thoại 2 nút dính) — commit: 2e7d1a8 (sửa 3/12, chờ thử lại ở Bước 5)
- [x] **iOS-02** 🟡 Pro Max AX-XL: tiêu đề NavBar "Your business" xuống 2 dòng rồi cắt "busine…" (nút Save cạnh bên chiếm chỗ) — case TC-194 — tái hiện: cùng điều kiện, bấm "Add details" → màn S-20 — commit: 2e7d1a8 (sửa 3/12, chờ thử lại ở Bước 5)
- [x] **iOS-03** 🟡 Pro Max AX-XL: Today, thẻ Set-aside — dòng "Retirement 10% $93.75" tràn mép phải, số bị cắt "$93.7" — case TC-192/TC-194 — tái hiện: Today cuộn tới cuối (dữ liệu mẫu) — commit: 2e7d1a8 (sửa 3/12, chờ thử lại ở Bước 5)
- [x] **iOS-04** 🟡 Pro Max AX-XL: S-13 xem hoá đơn LKS-101 — cột trái đầu hoá đơn (tên "Alex Rivera", địa chỉ) bị ép còn 1 chữ/dòng không đọc được; nút "Email to agency" gãy "agenc|y" — case TC-194 — tái hiện: Review & send → Invoice LKS-101 — commit: 2e7d1a8 (sửa 3/12, chờ thử lại ở Bước 5)
- [x] **iOS-05** 🟡 Pro Max AX-XL: sheet có bàn phím — tiêu đề + phụ đề sheet chiếm 240 dp, vùng cuộn còn 124 dp, ô mật khẩu thứ hai nằm dưới nút chân sheet — case TC-194 — commit: ade3f7a (tiêu đề sheet tối đa 130 %)

Ảnh minh hoạ: ghi chú phiên iOS (`iosqa-shots/iOS-01…iOS-04_*.jpg`), không đưa vào repo. Chi tiết: `qa/runs/2026-12-02-ios-r1.md`.

## Quan sát (chưa phải lỗi — Phương / Bước 5 xem)
- **Nút trên thẻ Today đôi lúc không phản hồi (A13, 1 lần):** sau Complete đầu tiên từ Today (ngay sau 4 lần vuốt lên đầu), 4 lần chạm liên tiếp nút trên thẻ kế (Cancelled ×2, No-show, Complete) không mở sheet ~1 phút; đổi tab đi rồi về thì hoạt động lại; app không treo. Thử lại 2 chuỗi tương tự đều bình thường. Cũng thấy 1 lần "chạm đầu tiên sau khi cuộn bị bỏ" ở nút Record payment (S-12). Có thể do chạm ngay sau khi cuộn; nếu lặp lại → lên B-xx.
- **Đổi giá agency: hộp "Recalculate jobs on open invoices…" không hiện với VDS (A13):** Valley Deaf Services có hoá đơn VDS-30 "Ready to send" đã được cấp số (do mở S-13) → đổi base $62 → $64 rồi Save không hỏi, VDS-30 giữ $1,168.92. Lakeside (nháp chưa cấp số) thì hỏi đúng. Spec §3.1 chỉ nói hoá đơn Draft / "đang mở" — cần Phương xác nhận: hoá đơn đã cấp số nhưng chưa gửi có tính là "đang mở" không (nếu có thì lỗi 🟠). **Chốt 3/12 (Claude khuyến nghị, Phương hỏi cách app khác làm): không phải lỗi.** Hoá đơn đã cấp số (Review & send đã Finalize) bị khoá như hoá đơn đã gửi — sửa Job trên đó phải Reopen; app kế toán (QuickBooks, FreshBooks, Wave) cũng không tự đổi hoá đơn đã phát hành khi đổi giá, chỉ nháp mới nhận giá mới.
- Sau "Close as short-paid", dòng gợi ý "Ask Lakeside which line they didn't pay, or close as short-paid." vẫn còn hiện (A13, LKS-66; 🟡 nếu coi là lỗi).
- Thông báo lỗi "This isn't a Terpbook backup file." (file sao lưu sai) chỉ hiện ≈ 1–2 s — ngắn hơn snackbar Undo 5 s; người đọc chậm / TalkBack dễ bỏ lỡ.
- **Đẩy giờ máy không làm báo thức bắn (A13, bản cài mới 3/12):** sau khi đẩy tới 5/1/2027 (cả `cmd alarm set-time` lẫn Cài đặt › Ngày và giờ, chờ tới 3 phút), 19 báo thức `expo.modules.notifications.NOTIFICATION_EVENT` vẫn pending, không có thông báo Terpbook nào; battery saver tắt, bucket ACTIVE, `policyWhenElapsed` đều đã tới hạn. Ở Bước 3 trên bản cài đè cùng thao tác bắn được 18 thông báo. Trên emulator Android 17 gốc cùng thao tác bắn bình thường (19 báo thức → 19 thông báo) nên nhiều khả năng do Samsung / bản cài mới trên A13, không phải app. Nên kiểm 1 thông báo thật "Close today's jobs" (đặt Remind me at vài phút nữa, như R6) khi có lượt A13 kế tiếp để chắc thông báo vẫn bắn trên bản này.
- LB-03 (chân form Job chiếm ~40 % màn ở chữ 200 %) **đã cải thiện còn ≈ 27 %** (A13, TC-172) — chấp nhận. LB-02 (segmented / nhãn tab gãy ở 200 %) **đã hết** ở Today / Jobs / Invoices / Reports (A13, TC-171). LB-05 đã chặn (tablet TC-104 → "Page not found").
- S-13 trên AVD tablet (Android 17, GPU máy chủ) làm treo cả máy ảo 2 lần; `-gpu swiftshader_indirect` thì chạy → nghi lỗi emulator (WebView/GPU), không tính lỗi app; xem lại trên máy thật nếu muốn chắc (A13 mở S-13 bình thường ở Bước 3).
- S-12 / Review & send gán số hoá đơn ngay khi mở S-13 (LKS-101 hiện trong Invoices dù chưa "Mark as sent") — kiểm có đúng thiết kế (spec §3.8: số cấp khi Finalize).
- "Already done" cho phép giờ ở tương lai (Job 4–6 PM lưu lúc 3:07 PM vẫn Completed, không cảnh báo) — spec không nêu.
- Chữ TC-154 "xoá email" nên là "xoá address" (S-12 chỉ yêu cầu tên + địa chỉ, email trống không chặn) — sửa TESTCASES.
- S-22 trên Android vẫn hiện "iPhone: Files → iCloud Drive. Android: any folder, including Google Drive." (nêu cả hai nền tảng).
- "Rules as of Dec 3, 2026" trên Job mẫu tháng 11 — snapshot lấy ngày nạp dữ liệu; chưa rõ theo thiết kế.
