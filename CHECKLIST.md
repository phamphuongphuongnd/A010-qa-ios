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
- [x] Ghép nhánh, toàn bộ test xanh + cài chạy trên Galaxy A13 → gộp `dev` → `main` — **đóng Bước 3 3/12** (Phương duyệt): dev 205c8ac, tsc + eslint + jest 632 xanh
  - [x] Hiệu năng + ổn định: SQL thô + statement cache, transaction, error boundary, FlashList Jobs / Invoices / Today (`qa/perf/2026-12-02-jest.md`)
  - [x] Đo release A13 (bộ lớn 3.029 Job) qua 4 vòng: sao lưu 24 → ~1,2 s · Replace 12 → 3,3 s · Invoices mở lần đầu 1,29 → 0,7 s · Jobs Past hết khựng · khởi động nguội 4,0 → 2,4–2,75 s (sàn RN ~1,3 s) — `qa/perf/2026-12-02-perf2.md`, `2026-12-03-perf3.md`, `2026-12-03-perf4.md`
  - [x] Thử máy A13: 2/12 ~55 mục đạt, 3/12 nốt 9 mục + 6 dòng F (`qa/runs/2026-12-02-phase3-a13.md`, `2026-12-03-a13-remaining.md`); lỗi chuyển sang Bước 4–5: LB-02, LB-03 (một phần), LB-06, LB-07, LB-08 (LB-01 không tái hiện, LB-04 chỉ dev, LB-05 đã sửa ở perf4)
  - [x] iOS QA (repo phamphuongphuongnd/A010-qa-ios): build + native crypto + share iPad OK; đã sửa B1–B12 trên dev; lượt 47052027844 (B9–B11, khôi phục) + lượt Today (dev 205c8ac) còn chạy → ghi `qa/runs/2026-12-02-ios-r1.md`, kết quả vào BUGS.md ở Bước 4 (chưa kiểm trên iOS: khôi phục từ file sao lưu, Today ảo hoá, DateField trong ConfirmDialog)
- [ ] **Sát thực tế A–H — tính năng / luật mới (Phương duyệt 4/12, chuyển từ Bước 5 sang Bước 3; nguồn `docs/khao-sat-thuc-te-2026-12-04.md`)** — mỗi dòng: spec `product.md` + engine/DB + UI + test; thử máy làm ở Bước 4 ngay dưới
  - [ ] A. Mỗi agency chọn ca kết thúc sớm: trả giờ đặt / giờ thực (đổi ADR 0001; mặc định agency mới = giờ thực, giữ hành vi cũ) — 4/12 code + jest xong, chờ thử máy (S-09b)
  - [ ] B. Huỷ theo giờ / ngày làm việc (bỏ cuối tuần), tuỳ chọn thêm — 4/12 code + jest xong, chờ thử máy (S-09d)
  - [ ] C. Tối thiểu riêng tại chỗ / VRI · giờ đi lại tính vào tối thiểu · làm tròn đi lại ¼ giờ (tuỳ chọn) — 4/12 code + jest xong, chờ thử máy (S-09b, S-09e)
  - [ ] D. Job: ghi đè giá / giá trọn gói · giờ nghỉ không lương — 4/12 engine + cột DB (migration 0001) xong; giao diện: phiên a010-realism-d (wt/realism-d)
  - [ ] E. Hạn nộp theo agency + nhắc · cờ "đã báo agency ca kéo dài" — trường profile xong; hạn nộp: a010-realism-ef (wt/realism-ef), cờ ca kéo dài: a010-realism-g (wt/realism-g)
  - [ ] F. Lịch trả theo agency (ngày 15 / cuối tháng, hàng tuần) thay Net X · đổi chip "Portal" → "Agency portal" — a010-realism-ef (wt/realism-ef)
  - [ ] G. Portal ngang hàng hoá đơn: trạng thái từng ca "đã đóng / đã nộp trong cổng" — a010-realism-g (wt/realism-g)
  - [ ] H. Ca lặp theo học kỳ (Phương chọn dù khảo sát khuyên chờ lời kể thật về luồng ghi ca) — a010-realism-h (wt/realism-h)
  - [ ] Ghép các nhánh wt/realism-* vào `dev` (tsc + lint + jest xanh), cập nhật dữ liệu mẫu §8 + test §3.11 và báo cáo A010

## Bước 4 — Test toàn bộ (chỉ ghi lỗi)
- [x] Viết TESTCASES.md — chọn theo rủi ro (Phương 3/12): 92 case, T 25 ✅ (jest 632, tsc, lint) · E 23 máy ảo 3 cỡ · M 39 A13 · I 5 — 801b088
- [x] Chạy hết case (test tự động + thử máy A13 + máy ảo + iOS CI) → BUGS.md: 92 case, 13 lỗi Android B-01…B-14 + iOS-01…05; ⏭ có lý do: TC-121/125/128 (phủ chỗ khác), TC-176 (Phương bỏ), TC-177 (đẩy giờ không bắn báo thức), iOS Pro Max khôi phục / DateField (script rớt)
- [ ] Thử lại A–H (sau khi ghép vào `dev`): chỉ vùng đổi + luồng tiền — S-09b/d/e/f, S-03 / S-04 (Special terms, nghỉ không lương, ca lặp), S-06 (cờ ca kéo dài, cổng agency), S-12 / S-15 (hạn nộp, lịch trả, đủ / thiếu), PDF; Android A13 + máy ảo, iOS CI chạy lại; lỗi → BUGS.md

## Bước 5 — Sửa lỗi
- [x] Sửa hết BUGS.md (tick trong BUGS.md) — 4/12: B-01…B-14 + iOS-01…06 đã code + jest; B-09 Phương đổi ý → đã sửa; thêm perf5 (nạp sẵn tab, bỏ reanimated)
- [x] Chỉ thử lại lỗi đã sửa + vùng bị ảnh hưởng (không chạy toàn bộ) → gộp `dev` → `main` — 4/12: jest 663 + tsc xanh; B-01…B-14 đã thử A13/emulator (B-02 bằng lùi giờ máy); iOS-06 gộp main trước khi iOS dựng lại xong (run 47261074743 đang chạy)
- [ ] Sửa lỗi A–H tìm thấy ở Bước 4 (tick trong BUGS.md) + thử lại đúng lỗi đã sửa → gộp `dev` → `main`

## iOS — theo dõi riêng (Phương 4/12: chưa có máy thật; Bước 1–6 theo Android, iOS vẫn thử CI và ghi tiến độ)
- [x] iOS CI (A010-qa-ios): build + native crypto + share iPad OK; iPad 16/16 ✅, Pro Max nhóm A 9/9 ✅, nhóm B qua 10/11/14/16; iOS-01…05 sửa
- [x] iOS-06 (pod RNWorklets, sửa 5242266) + iOS-07 (thanh Done cho bàn phím số) — 4/12: build iOS ✅; Pro Max AX-XL nhóm A 9/9 + nhóm B 8/8 (08/09/15/16 đã qua), SE A 9/9 + B 8/8 (run 47290480520), iPad 16/16 (run 47296799872), 0 crash; code = ca061c9, không khác main 2df8829 ở src
- [ ] Thử máy iOS thật (khi Phương có máy) · TestFlight · Apple Team ID (Bước 6)

## Bước 6 — Kiểm cuối & lên store
- [ ] Giả lập người dùng thật trên máy, xem giao diện từng màn — **Phương 4/12: chờ iOS xong → ghép lại (gộp hết vào `main`) → dựng bản cuối → test các luồng xử lý chính trên cả Android (A13) và iOS (CI)** (không làm trước)
- [ ] ⚠ 4/12: 6.1 (dựng + thử luồng chính) đang chạy trên `2df8829`, không có A–H → sau khi A–H ghép xong và qua Bước 4–5 phải dựng lại bản cuối và thử lại luồng chính
- [ ] Store listing + privacy + Data safety / App Privacy + ảnh store
- [ ] **Dừng: báo Phương** — Phương tạo khoá ký, Apple Team ID → tag `1.0.0` → AAB + iOS
- [ ] checklists release-android + release-ios
- [ ] Nộp Google Play (closed test) + App Store (TestFlight)
- [ ] Retro 3 dòng APP.md + 1 dòng METRICS.md
