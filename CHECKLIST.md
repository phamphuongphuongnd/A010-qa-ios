# A010-terpbook — Checklist

> Làm từ trên xuống, xong mục nào (**code xong + đã kiểm**; màn hình = đã thử trên máy, jest thôi chưa đủ) tick `[x]` + commit rồi mới sang mục sau. Mỗi việc **1 dòng**.
> Việc mới phát sinh → thêm dòng vào đúng bước, không làm ngay. Quy trình: `playbook/PLAYBOOK.md` · phase: `PLAN.md`.

## Bước 1 — Grill & product.md
- [x] Cấp mã A010 (A009 phiên khác nhận), thư mục, APP.md, CHECKLIST.md, y-tuong.md, ghi REGISTRY (2026-12-02)
- [x] Link repo: MA-Global-VN/P_terpbook (Phương chọn 2026-12-02); git `main` + `dev` cục bộ
- [x] Tạo repo Private MA-Global-VN/P_terpbook + push `main` + `dev` (2026-12-02)
- [x] Tra trùng tên 2 store: không thấy app "Terpbook"
- [x] Grill: tính năng, kiếm tiền (miễn phí 1.0), tên, bundle ID `com.mandaglobalvn.terpbook`, luật tính tiền → APP.md
- [x] Grill công nghệ: RN + Expo, SQLite, offline, không đăng nhập → APP.md + ADR 0001
- [x] Viết product.md (luật engine + ví dụ số, 24 màn, dữ liệu mẫu §8) + CONTEXT.md
- [x] Điền danh sách bước 3 từ product.md + PLAN.md
- [x] Phương duyệt product.md + PLAN.md (2026-12-02)

## Bước 2 — Mockup Hi-Fi (Phương làm ở Claude Design)
- [x] Mockup đủ mọi màn §9 product.md + design system trong `design/` (Phương làm, 2026-12-02: `terpbook-hifi-mockup.html`, `html/` 25 trang, link design system)
- [x] Phương giao mockup (2026-12-02)

## Bước 3 — Làm app theo mockup (phiên điều phối chạy `PLAN.md`)
- [x] P1A Khung: chép khung A008, cài sẵn mọi thư viện, route S-01…S-24 (stub), i18n EN, Jest, lint, CI iOS, metro `cacheStores` riêng — 99176ea: tsc + lint + jest 24 xanh, `expo config` ok (dev client build ở 1D)
- [x] P1B Engine `src/domain/billing/` + kỳ hoá đơn + Set-aside + test §3.11 (mọi Job mẫu §8 đúng tới cent) — 03dd2a3, 131 test
- [x] P1C DB: schema Drizzle + migration, repository, `useLive`, service đóng Job → hoá đơn, nạp / xoá dữ liệu mẫu §8 — d137ed7; ghép dev: mẫu §8.3 chạy qua engine thật khớp, jest 232
- [x] P1D UI: theme sáng/tối từ token mockup, UI kit + gallery, icon / splash, thanh hệ thống theo theme (`apr=` thử ở dòng ghép cuối Bước 3) — b5e75a2 + 9790a7d: theme sáng/tối, IBM Plex Sans, UI kit + gallery, tab bar, system-bars, icon/splash; jest 350 (thử máy dời Phase 3)
- [x] F-01 Onboarding (S-01) — S1 · code xong (2/12, wt/s1 abbe435) · thử máy A13 2/12 ✅ (A3–A4, B1–B2)
- [x] F-02 Agencies + Rate profile + Rule preview (S-08, S-09, S-09a–f) — S1 · code xong (2/12, wt/s1 abbe435) · thử máy A13 2/12 ✅ (B2, B17, C13–C14) + iOS SE agency 6 trang ✅
- [x] F-03 W-2 employer (S-10) — S1 · code xong (2/12, wt/s1 abbe435) · thêm / sửa W-2 + Job W-2 không vào hoá đơn ✅ A13 (3/12 R23–R24)
- [x] F-04 Job form Upcoming / Already done (S-03) — S2 · code xong (2/12, wt/s2 b860830) · thử máy A13 ✅ (B3–B4, B18; 3/12 R15)
- [x] F-05 Đóng Job: Complete / Cancelled / No-show + Needs closing (S-04, S-05) — S2 · code xong (2/12, wt/s2 b860830) · thử máy A13 2/12 ✅ (A4, B5–B7)
- [x] F-06 Job detail + bảng giải thích (S-06) — S2 · code xong (2/12, wt/s2 b860830) · thử máy A13 2/12 ✅ (A13, C11)
- [x] F-07 Travel + Expense (S-04, S-04a) — S2 · code xong (2/12, wt/s2 b860830) · thử máy A13 2/12 ✅ (B5)
- [x] F-12 Today (S-02) — S2 · code xong (2/12, wt/s2 b860830) · thử máy A13 ✅ (A4–A5; 3/12 R3 See all); perf2 Complete → Today 0,6 s
- [x] F-13 Jobs list + lọc + tìm (S-07) — S2 · code xong (2/12, wt/s2 b860830) · segmented + chip + vuốt ✅ (A14); ô tìm kiếm + rỗng + lọc agency ✅ (3/12 R25)
- [x] F-08 Invoices list + detail, ghi chú dòng, Explanation, chốt sớm, Reopen R1 (S-11, S-12) — S3 · code xong (2/12, wt/s3 9bd5993) · list + detail + Explanation + chốt sớm ✅ (A6, A8, B10); ghi chú dòng + Reopen → -R1 + PDF ✅ (3/12 R26–R27)
- [x] F-09 PDF hoá đơn + share / email + Mark as sent (S-13) — S3 · code xong (2/12, wt/s3 9bd5993) · thử máy A13 2/12 ✅ (B11–B14); LB-01 3/12 không tái hiện
- [x] F-10 Portal agency: Reconciliation period (S-15) — S3 · code xong (2/12, wt/s3 9bd5993) · thử máy A13 2/12 ✅ (A9, B17–B20)
- [x] F-11 Payment, Overdue, Close as short-paid, Possible cuts (S-14) — S3 · code xong (2/12, wt/s3 9bd5993) · thử máy A13 2/12 ✅ (A5, A7, B15–B16)
- [x] F-14 Reports + Export CSV (S-16) — S3 · code xong (2/12, wt/s3 9bd5993) · thử máy A13 ✅ (A10, B21; 3/12 R13 biểu đồ 320 dp); mở CSV bằng app khác đang thử
- [x] F-15 Set-aside (S-17) — S3 · code xong (2/12, wt/s3 9bd5993) · thử máy A13 2/12 ✅ (A11)
- [x] F-17 Thông báo + ngày lễ (S-21) — S3 · code xong (2/12, wt/s3 9bd5993) · xin quyền + lịch nhắc + bắn đúng giờ ✅ (B22–B25; 3/12 R6–R7); chạm thông báo khi app tắt ✅ (3/12 R20), ngày lễ S-21 ✅ (R28); nhẹ: LB-07 (chạm trong nhóm thông báo bị gộp → mở Today)
- [x] F-16 CEU log (S-18, S-18a) — S1 · code xong (2/12, wt/s1 abbe435) · thử máy A13 2/12 ✅ (A12) + iOS SE thêm khoá S-18a ✅
- [x] F-18 Backup & restore (S-22) — S1 · code xong (2/12, wt/s1 abbe435) · sao lưu + khôi phục tay ✅ (B26–B27; perf2 release 2,1 s / 5,2 s; iOS flow 14 ✅); sao lưu tự động hằng tuần vào Drive ✅ (3/12 R18); nhẹ: LB-08 ("Last backup" ở tương lai khi đồng hồ lùi)
- [x] F-19 More, Business info, Appearance, sample data, Privacy, Delete all (S-19, S-20, S-23, S-24) — S1 · code xong (2/12, wt/s1 abbe435) · More, Business info, Appearance, mẫu, Delete all ✅ (A15, B9, C4, A4, B1); S-23 Privacy ✅ (3/12 R29; link chính sách / email điền ở Bước 6)
- [ ] Ghép nhánh, toàn bộ test xanh + cài chạy trên Galaxy A13 (thử 1 lần bản cuối) → gộp `dev` → `main`
  - [x] Hiệu năng + ổn định phần code (wt/perf, ghép 6b4a937): SQL thô + statement cache, transaction 11 test, error boundary, FlashList Jobs — `qa/perf/2026-12-02-jest.md`
  - [x] Đo hiệu năng bản release trên A13 với `large-dataset.terpbook` — perf2 3/12: sao lưu 24 → 2,1 s, Replace 12 → 5,2 s, tab nền hết dựng lại, Jobs Past hết khựng; chưa < 1 s: khởi động 2,8–3,1 s, Invoices mở lần đầu 1,29 s, hoá đơn 110 dòng 1,13 s (`qa/perf/2026-12-02-perf2.md`)
  - [ ] iOS QA (repo phamphuongphuongnd/A010-qa-ios): build + sao lưu native ✅ (run 47015815060); B1–B5 đã sửa, đang kiểm run 47025027841; B6/B7 sửa trên wt/iosfix chưa gộp
  - **P3 thử máy A13 (2/12): chưa tick** — dữ liệu mẫu §8.3 + luồng tạo từ đầu (→ Backup/Restore) ĐẠT; sáng/tối + `apr=` đạt; 4 lỗi không chặn LB-01…04 (PDF "2 pages", chữ 200 % gãy chữ, form Job chân to, LogBox khi đổi cấu hình) → Bước 4–5; còn chưa thử: gallery, icon launcher, thông báo đúng giờ, auto-backup Drive, chart/S-12 ở 320 dp, iOS. Chi tiết `qa/runs/2026-12-02-phase3-a13.md`
  - Thử máy dồn từ S2: Expense sheet mở từ trong Complete sheet · vuốt trái S-07 · "See all" sang tab Jobs · Discard rồi Back · Undo snackbar trên nút + Job · picker 2 cột ở chữ 200 % · Job mới hôm nay tự bật Short notice (Offered at = lúc tạo) — Phương xem có đúng ý
  - Thử máy dồn từ S3: expo-print Letter + số trang · tên file khi share · mail composer đính PDF (Android không báo đã gửi → luôn hỏi "Did you send") · DateField trong ConfirmDialog (iOS) · clipboard · CSV mở trong Sheets/Excel · quyền thông báo Android 13 (hỏi / từ chối → Open settings) · thông báo đúng giờ + chạm mở đúng màn (cả khi app tắt) · biểu đồ 320 dp + chữ 200 % · bảng dòng S-12 chữ lớn
  - Thử máy dồn từ S1: xong onboarding + Back · "Discard changes?" S-09 + 6 trang con · Save S-09 firstRun về Today · PBKDF2 native trên A13 · chọn thư mục Drive/iCloud · sao lưu tuần chạy nền + khi về tiền cảnh · khôi phục · S-24 xoá hết → S-01
  - Thử máy dồn từ 1D: gallery sáng/tối khớp mockup · `apr=` cửa sổ app + Sheet/Dialog khi đổi Appearance · icon launcher (adaptive + monochrome) + splash · font IBM Plex · SheetFrame trong formSheet thật (S-04) + bàn phím · chữ 200 % ở 320 dp · iOS (CI). APK debug armeabi-v7a cũ ở `apps/A010-wt/ui/android` (prebuild trong worktree hay treo: dùng `subst` ổ khác).

## Bước 4 — Test toàn bộ (chỉ ghi lỗi)
- [ ] Viết TESTCASES.md (150–200 case)
- [ ] Chạy hết case (test tự động + thử máy A13 + iOS CI) → BUGS.md

## Bước 5 — Sửa lỗi
- [ ] Sửa hết BUGS.md (tick trong BUGS.md)
- [ ] Chạy lại toàn bộ test + chỉ case lỗi trên máy → gộp `dev` → `main`

## Bước 6 — Kiểm cuối & lên store
- [ ] Giả lập người dùng thật trên máy, xem giao diện từng màn
- [ ] Store listing + privacy + Data safety / App Privacy + ảnh store
- [ ] **Dừng: báo Phương** — Phương tạo khoá ký, Apple Team ID → tag `1.0.0` → AAB + iOS
- [ ] checklists release-android + release-ios
- [ ] Nộp Google Play (closed test) + App Store (TestFlight)
- [ ] Retro 3 dòng APP.md + 1 dòng METRICS.md
