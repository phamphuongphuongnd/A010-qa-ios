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
- [ ] F-01 Onboarding (S-01) — S1 · code xong + jest (2/12, wt/s1 abbe435), chờ thử máy Phase 3
- [ ] F-02 Agencies + Rate profile + Rule preview (S-08, S-09, S-09a–f) — S1 · code xong + jest (2/12, wt/s1 abbe435), chờ thử máy Phase 3
- [ ] F-03 W-2 employer (S-10) — S1 · code xong + jest (2/12, wt/s1 abbe435), chờ thử máy Phase 3
- [ ] F-04 Job form Upcoming / Already done (S-03) — S2
- [ ] F-05 Đóng Job: Complete / Cancelled / No-show + Needs closing (S-04, S-05) — S2
- [ ] F-06 Job detail + bảng giải thích (S-06) — S2
- [ ] F-07 Travel + Expense (S-04, S-04a) — S2
- [ ] F-12 Today (S-02) — S2
- [ ] F-13 Jobs list + lọc + tìm (S-07) — S2
- [ ] F-08 Invoices list + detail, ghi chú dòng, Explanation, chốt sớm, Reopen R1 (S-11, S-12) — S3
- [ ] F-09 PDF hoá đơn + share / email + Mark as sent (S-13) — S3
- [ ] F-10 Portal agency: Reconciliation period (S-15) — S3
- [ ] F-11 Payment, Overdue, Close as short-paid, Possible cuts (S-14) — S3
- [ ] F-14 Reports + Export CSV (S-16) — S3
- [ ] F-15 Set-aside (S-17) — S3
- [ ] F-17 Thông báo + ngày lễ (S-21) — S3
- [ ] F-16 CEU log (S-18, S-18a) — S1 · code xong + jest (2/12, wt/s1 abbe435), chờ thử máy Phase 3
- [ ] F-18 Backup & restore (S-22) — S1 · code xong + jest (2/12, wt/s1 abbe435), chờ thử máy Phase 3
- [ ] F-19 More, Business info, Appearance, sample data, Privacy, Delete all (S-19, S-20, S-23, S-24) — S1 · code xong + jest (2/12, wt/s1 abbe435), chờ thử máy Phase 3
- [ ] Ghép nhánh, toàn bộ test xanh + cài chạy trên Galaxy A13 (thử 1 lần bản cuối) → gộp `dev` → `main`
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
