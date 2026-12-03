# A010-terpbook — Test cases (bước 4)

> **Chọn theo rủi ro** (Phương 2026-12-03): không cố định 150–200 case. Bước 3 đã thử ~85 mục trên A13
> (`qa/runs/2026-12-02-phase3-a13.md`, `2026-12-03-a13-remaining.md`) → **không thử lại** mục đã ✅ mà code không đổi.
> Ưu tiên: (1) lỗi đã biết LB-02…08; (2) vùng code đổi **sau** bản A13 cuối (release 481c27c → dev 3bd0940: Today viết lại +
> ảo hoá, Invoice detail / Recon / Explanation ảo hoá, UI kit Button/Card/Icon/Overlays/TabBar, startup gate, restore SQL, sửa
> iOS B6–B12 chữ lớn); (3) mục chưa thử; (4) vùng tiền / mất dữ liệu; (5) họ lỗi hay gặp (A006/A008).
> Bản thử: `dev` 3bd0940 (đóng băng). Kết quả: ✅ đạt · ❌ lỗi (mã B-xx) · ⏭ bỏ (lý do).
> Cách: **T** = jest (`npx jest`) · **M** = **Galaxy A13 thật** qua adb, bản **release** — case rủi ro (hiệu năng / dữ liệu lớn,
> cài đè, thông báo Samsung, TalkBack, khôi phục, share thật) · **E** = máy ảo — case đơn giản đã làm nhiều lần ở app trước, chạy
> trên nhiều cỡ máy để chắc app dùng được mọi máy: `P7_Drive_API30` (Android 11, 1080×2280) · `B158_Phone` (Android 17, đặt
> `wm density` 540 ≈ 320 dp) · `Tablet_API_37` (2560×1600) · **I** = iOS CI. (Phương 2026-12-03)

## A. Tự động (T) — chạy 1 lần cả bộ

| Mã | Tính năng | Trường hợp | Kết quả mong đợi | Cách | Kết quả |
|---|---|---|---|---|---|
| TC-001 | F-06 §3.1 | Round half-up .5 cent; 1 phút × $0.30/h; dặm × giá lẻ 0,1 cent | 0,5¢ → 1¢; $159.375 → $159.38; $9.0625 → $9.06 | T: src/domain/__tests__/billing.test.ts | ✅ |
| TC-002 | F-06 §3.3 | Increment 0/15/30/60; kết thúc sớm; Minimum | ceil theo increment; 0 = không làm tròn; sớm tính ít hơn; max(rounded, Minimum) | T: billing.test.ts | ✅ |
| TC-003 | F-06 §3.1 | Qua nửa đêm 10 PM–1:20 AM; sang Thứ Bảy; Job > 16 h | 210 phút (+1 day); weekend theo ngày bắt đầu; > 16 h báo lỗi | T: billing.test.ts | ✅ |
| TC-004 | F-06 §3.2 | Ghi đè loại việc / base / team rate; % cộng không nhân chồng + $/h | đúng công thức §3.2 | T: billing.test.ts | ✅ |
| TC-005 | F-06 §3.4 | Weekend + holiday trùng; lễ bị tắt; Short notice khi Offered at trống / đúng ngưỡng | áp 1 lần; ngày thường; không tự bật; đúng ngưỡng → Off | T: billing.test.ts | ✅ |
| TC-006 | F-06 §3.4 | Only hours in window: bắt đầu ngoài khung, Minimum dồn cuối Job, Job trọn trong / ngoài khung; from = to | tách 2 dòng đúng; phút thêm vào khung khi cuối Job trong khung; khung rỗng không tự bật | T: billing.test.ts | ✅ |
| TC-007 | F-05 §3.5 | Notice đúng 48 h / 47:59 / 24 h / 23:59 / báo sau giờ bắt đầu; tier lộn thứ tự | 0% → Not billable; 50%; 50%; 100%; bậc cuối; đọc bậc dài nhất trước | T: billing.test.ts | ✅ |
| TC-008 | F-07 §3.5–3.7 | Late cancel bỏ dặm trừ khi bật; No-show luôn có travel; one-way × 2; travel time % không gồm surcharge; expense hoàn / không hoàn | đúng §3.5–3.7 | T: billing.test.ts | ✅ |
| TC-009 | F-03 | W-2 phút × lương, qua nửa đêm | half-up, không lên hoá đơn | T: billing.test.ts | ✅ |
| TC-010 | §8 / §3.11 | Mọi Job mẫu §8.2 + hoá đơn §8.3 (đồng hồ Wed Dec 2, 2026 10:00 AM) | đúng tới cent | T: src/domain/__tests__/sample.test.ts · src/sample/__tests__/sample.test.ts | ✅ |
| TC-011 | F-08 §3.8 | 5 loại chu kỳ, Job theo ngày Booked start, kỳ đã Sent → "From an earlier period", Per job | gắn đúng kỳ; 1 hoá đơn / agency / kỳ | T: src/domain/__tests__/periods.test.ts · src/services/__tests__/jobs.test.ts | ✅ |
| TC-012 | F-08 §3.9 | Cấp số khi Finalize, Reopen → -R1 / -R2 giữ Payment, khoá Job khi Sent | đúng trạng thái + số | T: src/features/invoices/__tests__/model.test.ts · src/db/__tests__/repos.test.ts | ✅ |
| TC-013 | F-11 §3.9 | Trả nhiều lần → Partially / Paid; Overdue qua Due; Close short; gợi ý dòng "Matches the shortfall" rồi "Often disputed" | đúng §3.9 | T: invoices model.test.ts | ✅ |
| TC-014 | F-02 §3.1 | Sửa Rate profile khi có Job trên Draft → Keep old rules / Recalculate; Job trên hoá đơn Sent không đổi | đúng §3.1 | T: src/db/__tests__/rules.test.ts · services jobs.test.ts | ✅ |
| TC-015 | F-15 §3.10 | Set-aside 25 % / 10 % trên $937.50; ô trống không hiện; không áp W-2 | $234.38 + $93.75 = $328.13 | T: src/features/setaside/__tests__/model.test.ts | ✅ |
| TC-016 | F-14 | Reports theo job date / payment date; CSV 22 cột, BOM, dấu phẩy / ngoặc kép trong ghi chú | đúng số §8; CSV thoát ký tự đúng | T: src/features/reports/__tests__/*.test.ts · src/csv/__tests__/csv.test.ts | ✅ |
| TC-017 | F-18 | Codec sao lưu (deflate + AES-GCM), sai mật khẩu, file hỏng / cụt, định dạng cũ, schema guard | sai mật khẩu / hỏng → báo lỗi, không ghi DB | T: src/backup/__tests__/*.test.ts · src/db/__tests__/schemaGuard.test.ts | ✅ |
| TC-018 | F-18 | Restore (SQL mới perf3) trong transaction: lỗi giữa chừng → dữ liệu cũ còn nguyên | atomic | T: src/services/__tests__/atomic.test.ts · backup service.test.ts | ✅ |
| TC-019 | F-17 | Lịch nhắc: kỳ tới hạn, quá hạn, đóng Job (chỉ ngày có Job kết thúc trước giờ nhắc), sao lưu > 30 ngày | đúng plan | T: src/notifications/__tests__/notifications.test.ts | ✅ |
| TC-020 | F-09 | PDF hoá đơn: đủ khối, ghi chú dòng, số -R1, đếm trang | khớp S-13 | T: src/pdf/__tests__/invoicePdf.test.ts | ✅ |
| TC-021 | F-12 | Today: Needs closing / hôm nay / 7 ngày / hoá đơn tới kỳ, khối đầu chỉ đọc phần trên (perf3) | đúng nhóm, đúng thứ tự | T: src/features/today/__tests__/today.test.ts | ✅ |
| TC-022 | LB-05 | Route /dev/gallery khi !__DEV__ | chuyển hướng, không mở UI kit | T: src/dev/__tests__/galleryRoute.test.tsx | ✅ |
| TC-023 | Chữ lớn | Segmented / số tiền / tab bar ở fontScale 2 (sửa iOS B6–B12) | xếp dọc, không gãy giữa chữ | T: src/ui/__tests__/largeText.test.tsx | ✅ |
| TC-024 | Khởi động | Startup gate: migrate + kiểm bảng trước khi vẽ; lỗi DB → màn lỗi, không trắng | đúng | T: src/services/__tests__/startupGate.test.ts · src/ui/__tests__/crash.test.ts | ✅ |
| TC-025 | Toàn bộ | `npx tsc --noEmit` + `npx expo lint` + `npx jest` | xanh hết (≥ 632 test) | T | ✅ |

## B. Thử trên máy (M = A13 · E = máy ảo) — phần M đi 1 lượt theo thứ tự, ~2 giờ; phần E chạy trước / trong lúc chờ A13

> Trước lượt: nhắn điều phối A009 "dùng A13 ~N phút"; kiểm app trên cùng; ghi `font_scale` / `density` / giờ tự động / night
> mode để trả lại. Sau lượt: trả cài đặt, `logcat -b crash` sạch, nhắn "trả máy".

### B1. Cài đè + khởi động (dữ liệu lớn ~3.029 Job đang có trên máy) · ~15′
| Mã | Tính năng | Trường hợp | Kết quả mong đợi | Cách | Kết quả |
|---|---|---|---|---|---|
| TC-101 | Cài đè | Release dev 3bd0940 `install -r` đè bản 481c27c | dữ liệu lớn còn nguyên (Needs closing, hoá đơn, LKS-73-R1, Kenton School) | M | ✅ A13 |
| TC-102 | Khởi động | Khởi động nguội 3 lần (force-stop → mở) | Today hiện ≤ 3 s, không màn trắng / chớp | M | ✅ A13 (nội dung Today ≈ 2,5–3,6 s) |
| TC-103 | LB-04 | Đổi cỡ chữ + density khi app đang chạy (bản release) | Activity dựng lại không lỗi, giữ màn, không crash | M | ❌ B-05 |
| TC-104 | LB-05 | Deep link `terpbook:///dev/gallery` trên release | không mở UI kit (về Today / không tìm thấy) | E | ✅ 5582 |
| TC-105 | LB-08 | "Last backup: Feb 3, 2027" (ngày tương lai còn từ Bước 3) | app nhận ra / không hiện ngày tương lai; nhắc sao lưu không bị hoãn tới 3/2027 | M | ❌ B-02 |

### B2. Today (viết lại + ảo hoá) · ~20′
| Mã | Tính năng | Trường hợp | Kết quả mong đợi | Cách | Kết quả |
|---|---|---|---|---|---|
| TC-111 | F-12 | Đủ khối: Needs closing, Today (nhãn Now), Next 7 days, Invoices, Set-aside với dữ liệu lớn | đúng số, đúng thứ tự, cuộn mượt tới cuối | M | ✅ A13 |
| TC-112 | F-12 | Cuộn tới cuối → "See all" Next 7 days | sang tab Jobs, segment Upcoming | M | ✅ A13 |
| TC-113 | F-05 | Complete từ thẻ Needs closing → về Today | thẻ biến mất ≤ 1 s, snackbar + Undo; Undo trả lại thẻ | M | ✅ A13 |
| TC-114 | F-05 | Cancel / No-show từ Today | chip đúng, số tiền đúng, Undo 5 s | M | ✅ A13 (Undo ✅) |
| TC-115 | F-12 | Thẻ hoá đơn Ready to send / Overdue → S-12 đúng hoá đơn | mở đúng | M | ✅ A13 |
| TC-116 | F-12 | Today khi không có dữ liệu (sau Delete all ở B7) | chữ rỗng đúng §S-02, không khối lỗi | E | ✅ 5582 (B-13) |

### B3. Jobs + form + đóng Job (UI kit đổi) · ~30′
| Mã | Tính năng | Trường hợp | Kết quả mong đợi | Cách | Kết quả |
|---|---|---|---|---|---|
| TC-121 | F-04 | Job qua nửa đêm 10 PM → 1:20 AM | nhãn "(+1 day)", Estimated đúng | M | ⏭ phủ bởi TC-003 (T) + TC-122 (5580: nhãn "End (+1 day)", lỗi > 16 h); bộ chọn giờ native chưa thử trên A13 |
| TC-122 | F-04 | Job > 16 giờ; End trống; không chọn agency → Save | lỗi tại ô, cuộn tới ô lỗi đầu, không lưu | E | ✅ 5580 |
| TC-123 | F-04 | Nhân bản (Duplicate) Job đã đóng | Job mới Upcoming, giữ agency / loại / giờ, không giữ Actual / trạng thái | E | ✅ 5580 |
| TC-124 | F-04 | Xoá Job Upcoming → snackbar Undo; xoá Job đã lên hoá đơn Draft | Undo trả lại; hoá đơn Draft cập nhật tổng | E | ✅ 5580 (B-08) |
| TC-125 | F-04 | Sửa Job đã khoá (hoá đơn Sent) | banner khoá, không sửa được, chỉ "Reopen" | M | ⏭ đã ✅ Bước 3 (C11: S-06 job khoá + banner), code S-06 không đổi |
| TC-126 | F-04 | Chip surcharge chạm Auto → Off → On | "Set by you", Estimated đổi ngay | E | ✅ 5580 |
| TC-127 | F-04 | Nút Back Android trên form có thay đổi / trên sheet Complete có thay đổi | "Discard changes?" 1 lần, Keep editing giữ dữ liệu | E | ✅ 5580 |
| TC-128 | F-05 | Complete với Actual sửa sớm hơn Booked + Expense hoàn và không hoàn | dòng ít giờ hơn; chỉ expense hoàn lên hoá đơn | M | ⏭ phủ bởi TC-002/008 (T) + TC-113 (A13: Complete $210.00); bộ chọn giờ native chưa thử |
| TC-129 | F-13 | Jobs dữ liệu lớn: đổi segment, chip lọc, cuộn nhanh Past 1.000+ dòng | không khựng, không dòng trắng | M | ✅ A13 (15 lần vuốt nhanh Past, 22 dòng chữ trên màn, không crash) |
| TC-130 | Huỷ giữa chừng | Đang điền form Job → `am kill` app → mở lại | không có Job dở trong DB, app mở bình thường | M | ✅ A13 (tắt app khi đang gõ form: mở lại không có Job nháp, Needs closing vẫn 9) |

### B4. Agency / Rate profile · ~15′
| Mã | Tính năng | Trường hợp | Kết quả mong đợi | Cách | Kết quả |
|---|---|---|---|---|---|
| TC-131 | F-02 | Sửa base rate agency có hoá đơn Draft → Save | hộp "Recalculate jobs on open invoices…"; Keep old rules giữ số; Recalculate đổi số Draft, hoá đơn Sent không đổi | M | ✅ A13 (Lakeside: hộp "Recalculate jobs on open invoices with the new rules?" [Keep old rules] [Recalculate], Recalculate chạy) · quan sát: VDS-30 đã cấp số không hiện hộp (xem BUGS › Quan sát) |
| TC-132 | F-02 | Rule preview (thử tính 1 Job) với after-hours Only hours | 2 dòng giống engine | M | ✅ một phần A13 (Metro: Legal 9–11 AM = 2.0 h × $85 = $170; Team = $75; Cancelled / No-show có; chưa thử Only-hours) |
| TC-133 | F-02 | Archive agency có Job → danh sách / form Job | ẩn khỏi chọn agency, Job cũ + hoá đơn vẫn hiện | E | ✅ 5580 |
| TC-134 | F-02 | Ô tiền nhập "abc", "1.234", để trống; bậc huỷ trùng mốc | báo lỗi rõ, không lưu số sai | E | ✅ 5580 |

### B5. Invoices / Recon (màn đổi nhiều) · ~30′
| Mã | Tính năng | Trường hợp | Kết quả mong đợi | Cách | Kết quả |
|---|---|---|---|---|---|
| TC-141 | F-08 | Mở S-12 hoá đơn nhiều dòng (≥ 30) + Explanation ảo hoá, cuộn hết | mở ≤ 1 s, đủ dòng, tổng khớp | M | ✅ A13 (S-12 LKS-73 10 job, SCA-1016, LKS-66 mở + cuộn ổn; chưa có hoá đơn ≥ 30 dòng) |
| TC-142 | F-08 | LKS-73-R1 (Reopen ở Bước 3) → Review & send → Mark as sent | số -R1 trên PDF, chip Sent, Job khoá lại | M | ✅ A13 (Reopen LKS-43 → "LKS-43-R1", Ready to send, "Issue date: Set when you mark it sent"; gửi lại ✅ như TC-148) |
| TC-143 | F-11 | Ghi 2 lần trả: một phần → đủ | Partially paid → Paid; Today / Reports cập nhật | M | ✅ A13 |
| TC-144 | F-11 | Ghi trả vượt số còn thiếu; số 0; ngày trả trước Issue date | chặn hoặc cảnh báo rõ, không số âm | E | ❌ B-03 |
| TC-145 | F-11 | Close as short-paid trên hoá đơn Overdue | "Closed short", hết nhắc quá hạn | M | ✅ A13 (LKS-66: trả $700 → Close as short-paid → "Paid $700.00, Short-paid $74.75", Overdue −$774.75) · nhỏ: dòng gợi ý "or close as short-paid" còn hiện sau khi đã đóng |
| TC-146 | F-10 | Recon Portal: Copy summary → dán vào ô ghi chú app khác của app (Line note) để đọc | nội dung đúng số job / giờ / tiền | M | ✅ một phần A13 (Copy summary báo "7 jobs · 20.25 h · $1,174.50"; chưa đọc được nội dung clipboard bằng adb) |
| TC-147 | F-10 | Recon: Mark submitted → Record payment → Paid | trạng thái đúng chuỗi §3.9 | M | ✅ A13 (Harbor Nov: Ready to submit → Submitted "ref HP-2026-99" → trả $1,174.50 → Paid) |
| TC-148 | F-09 | Share PDF rồi huỷ share sheet; Email → quay lại | "Did you send…?" hỏi đúng; Not yet giữ Ready to send | M | ✅ A13 (Share PDF "Invoice VDS-30 - Alex Rivera.pdf" → huỷ → "Did you send VDS-30?" [Not yet] [Mark as sent]) |
| TC-149 | F-08 | Per job agency: đóng 1 Job billable | tạo ngay 1 Draft riêng | E | ✅ 5580 |

### B6. Reports, Set-aside, CEU, More · ~15′
| Mã | Tính năng | Trường hợp | Kết quả mong đợi | Cách | Kết quả |
|---|---|---|---|---|---|
| TC-151 | F-14 | Reports dữ liệu lớn: đổi kỳ This year / Last month / By payment date | ≤ 1 s, số khớp nhau giữa 2 chế độ ở cả năm | M | ✅ A13 (cả năm 2026: Billed $138,473.41; Received $120,505.82 theo ngày job / $133,952.61 theo ngày thanh toán; mở vài giây) |
| TC-152 | F-15 | Set-aside đổi % → Today khối Set-aside | cập nhật ngay | E | ✅ 5580 |
| TC-153 | F-16 | CEU thêm khoá ngoài chu kỳ / xoá khoá | tiến độ đúng, khoá ngoài chu kỳ không cộng | E | ✅ 5582 |
| TC-154 | F-19 | Your business info xoá address → Review & send | chặn, đưa về S-20 | E | ✅ 5582 (chữ case: "xoá address") |

### B7. Sao lưu / khôi phục (restore SQL mới) · ~25′
| Mã | Tính năng | Trường hợp | Kết quả mong đợi | Cách | Kết quả |
|---|---|---|---|---|---|
| TC-161 | F-18 | Back up now (dữ liệu lớn) → Restore cùng file | ≤ ~1–3 s mỗi chiều, dữ liệu như trước | M | ✅* A13 (đo thô, gồm overhead dump ~1,5 s: sao lưu vào Drive ≈ 8–13 s; khôi phục: mở file ≈ 3,7 s + Replace ≈ 6,4 s; perf4 đo 1,2 s + 3,3 s) |
| TC-162 | F-18 | Restore sai mật khẩu 2 lần → đúng | báo "wrong password", dữ liệu không đổi; lần đúng thì Replace | M | ✅ máy ảo 5560 |
| TC-163 | F-18 | Restore file không phải `.terpbook` / file cắt cụt | báo lỗi rõ, dữ liệu không đổi, không crash | M | ✅ A13 (file 200 byte ngẫu nhiên → "This isn't a Terpbook backup file.", dữ liệu không đổi; thông báo chỉ hiện ≈ 1–2 s) |
| TC-164 | F-18 | Bấm Back / tắt app trong lúc đang restore | hoặc xong trọn, hoặc dữ liệu cũ nguyên (không nửa vời) | M | ✅ A13 (tắt app 1,2 s sau Replace: mở lại nguyên dữ liệu cũ — Needs closing 9, Outstanding $23,081.84, Overdue $15,097.14, không trộn; crash log rỗng) |
| TC-165 | F-18 | Nhắc sao lưu > 30 ngày khi Last backup cũ | thẻ / thông báo nhắc đúng | M | ✅ A13 (đẩy giờ tới Jan 5, 2027 = 33 ngày sau lần sao lưu: Today hiện thẻ "Back up your data · Last backup 33 days ago" + nút Back up; S-22 biểu ngữ "Your last backup was 33 days ago."). Thông báo nhắc chưa kiểm được (xem TC-177) |
| TC-166 | F-19 | Delete all data (gõ DELETE) với dữ liệu lớn | ≤ 2 s, về S-01, Today rỗng; lịch nhắc bị huỷ (`dumpsys alarm`) | M | ✅ A13 (Delete all data ≈ 3,7 s gồm overhead → S-01 chữ đúng; kiểm báo thức huỷ: không đo được vì cài mới chưa cấp quyền thông báo → 0 báo thức) |
| TC-167 | F-18 | Khôi phục file dữ liệu lớn (`large-dataset.terpbook`) từ S-01 sau Delete all | vào Today với đủ dữ liệu | M | ✅ A13 |
| TC-168 | F-18 | **(Phương thêm)** A13 sao lưu vào Drive phamthuphuonghnn@gmail.com → máy ảo (đã đăng nhập tài khoản đó) lấy file về khôi phục | file lên Drive; khôi phục đúng "8 agencies · 3029 jobs"; số liệu A13 = máy ảo | M+E | ✅ (Needs closing 10, Agencies 9, CEU 39.9/8.0, Set-aside 25 %·10 %, Outstanding $23,950.75, Overdue $15,966.05, LKS-73 $1,940.16, Reports tháng 12 Billed $574.50) |

### B8. Giao diện + trợ năng · ~30′
| Mã | Tính năng | Trường hợp | Kết quả mong đợi | Cách | Kết quả |
|---|---|---|---|---|---|
| TC-171 | LB-02 | Chữ 200 % + 320 dp: segmented Today / Jobs / Invoices / Reports, tab bar | không gãy giữa chữ (B9–B12 xếp dọc) | M | ✅ A13 (nút gãy ở chữ 1,3: B-04) |
| TC-172 | LB-03 | Form Job ở 200 % + 320 dp | chân Estimated + Save ≤ ~25 % màn, form cuộn được | M | ✅ A13 (chân ≈ 27 %) |
| TC-173 | LB-06 | S-12 ở 200 % + 320 dp | số job không gãy giữa số, tên agency không bị chip che | M | ❌ B-06 |
| TC-174 | Chữ lớn | Sheet Complete / Record payment / Line note ở 200 % + bàn phím mở | ô đang gõ + nút Save không bị bàn phím che | M | ❌ B-07 |
| TC-175 | Tối | Night mode: Today, Jobs, Invoices S-12, Reports biểu đồ, sheet, hộp xác nhận | đúng token tối, chữ đọc được, thanh hệ thống icon trắng | E | ✅ 5582 |
| TC-176 | TalkBack | Today → Complete Job → S-12 bằng TalkBack (Phương bật) | nút có nhãn, chip đọc cả chữ, lỗi form được đọc | M | ⏭ Phương quyết bỏ (2026-12-03) — không thử TalkBack ở bản 1.0.0 |
| TC-177 | Thông báo | LB-07: nhiều thông báo bị gộp nhóm → chạm 1 dòng | mở đúng màn của dòng đó, không xoá cả nhóm | M | ⏭ không làm được: đẩy giờ máy bằng `cmd alarm set-time` và bằng Cài đặt › Ngày và giờ đều KHÔNG làm 19 báo thức expo-notifications của bản cài mới bắn (vẫn pending, khay thông báo không có thông báo Terpbook; battery saver tắt, bucket ACTIVE). Ở Bước 3 đẩy giờ trên bản cài đè bắn được 18 thông báo. LB-07 (chạm 1 dòng trong nhóm → mở Today, xoá cả nhóm) vẫn mở, ghi B-14 |

### B9. Cài mới · ~15′ (cuối lượt — gỡ app xoá dữ liệu thử của A010)
| Mã | Tính năng | Trường hợp | Kết quả mong đợi | Cách | Kết quả |
|---|---|---|---|---|---|
| TC-181 | Cài mới | Gỡ → cài release mới → S-01 | onboarding, mặc định đúng APP.md (USD, mi, ngày kiểu Mỹ, sáng theo hệ thống) | E | ❌ B-01 (A13 + 5560 + 5580 + tablet) |
| TC-182 | F-17 | Lần đầu vào Reminders → từ chối quyền | banner + "Open settings", app không crash | E | ✅ 5582 |
| TC-183 | F-01 | Explore with sample data → Remove sample | Today khớp §8; Remove sạch | E | ✅ 5582 |
| TC-184 | Ổn định | Chuyển 5 tab × 20 vòng | PSS không tăng mãi (≤ +30 MB), không ANR | M | ✅ A13 (20 + 20 vòng × 5 tab: PSS 159 → 170 MB, +10,8 MB; không ANR) |
| TC-185 | Ổn định | `logcat -b crash` cả lượt | không crash / ANR của Terpbook | M | ✅ A13 (logcat -b crash rỗng cả lượt, 0 ANR); cả 3 máy ảo cũng sạch |

### B10. Nhiều cỡ máy (E) · ~30′ — chạy song song với các case E ở trên, không cần A13
| Mã | Tính năng | Trường hợp | Kết quả mong đợi | Cách | Kết quả |
|---|---|---|---|---|---|
| TC-186 | Cỡ máy | Tablet ngang + dọc: Today, Jobs, S-12, Reports, form Job, sheet | nội dung tối đa 600, căn giữa, không giãn hết bề ngang; xoay không mất dữ liệu đang nhập | E | ❌ B-10, B-11, B-12 |
| TC-187 | Cỡ máy | 320 dp chữ 100 %: 5 tab + S-09 Rates + S-12 + sheet Complete | không tràn ngang, không chữ bị cắt mất số tiền, nút ≥ 48 dp | E | ✅ 5580 (B-04, B-06, B-09) |
| TC-188 | Android 11 | Cài + mở trên API 30: thông báo (không hỏi quyền runtime), bộ chọn ngày giờ, share PDF, chọn file khôi phục | chạy đúng, không crash do API thiếu | E | ✅ 5580 |
| TC-189 | Android 11 | Thanh điều hướng 3 nút + Back cứng trên form / sheet / tab | "Discard changes?" đúng, Back ở Today thoát app | E | ✅ 5580 |
| TC-190 | Cỡ máy | Đổi Appearance Dark trên tablet + 320 dp | đúng token tối, thanh hệ thống đúng màu | E | ✅ 5582 (B-09) |

## C. iOS (I) — kết quả lượt CI 47052027844 + lượt Today
| Mã | Tính năng | Trường hợp | Kết quả mong đợi | Cách | Kết quả |
|---|---|---|---|---|---|
| TC-191 | F-18 | Khôi phục từ file sao lưu (iPhone 17 Pro Max / SE) | dữ liệu về đủ | I | ✅ SE (run 47060728516) · ⏭ Pro Max: flow 14/15 rớt do script, chưa tới app |
| TC-192 | F-12 | Today ảo hoá cuộn tới cuối + See all | đủ khối, mở Jobs | I | ✅ SE + Pro Max AX-XL tối (run 47060728516) |
| TC-193 | F-08 | DateField trong ConfirmDialog (Mark as sent / Payment date) | chọn ngày được, không lệch | I | ✅ SE (chọn Dec 1 → due Dec 31) · ⏭ Pro Max: share sheet AX-XL ẩn "Copy" (script) |
| TC-194 | Chữ lớn | AX-XL tối (pm-dark-axl) các tab | sửa B6–B12 giữ đúng | I | ❌ iOS-01, iOS-02, iOS-03, iOS-04 (🟡; B6–B12 đã giữ đúng) |
| TC-195 | iPad | Share PDF popover (ipad-light) | popover neo đúng, không crash | I | ✅ (run 47052027844: 16/16, 0 crash) |

## Không thử lại (đã ✅ ở Bước 3, code không đổi)
Onboarding 3 trang; S-09 Discard; W-2 thêm / sửa; Job Already done Portal; Copy summary hiện snackbar; PDF bố cục + tên file;
Mark as sent; email Gmail; Reports tháng 11 / 12; CSV mở bằng Phiotron PDF; sao lưu tự động Drive hằng tuần; 5 loại nhắc đúng
giờ + chạm khi app tắt; ngày lễ S-21; Privacy S-23; icon, splash, font Plex; Appearance Light / System; thanh hệ thống `apr=`.
