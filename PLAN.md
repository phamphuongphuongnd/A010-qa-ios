# A010-terpbook — Kế hoạch phase (phiên điều phối + phiên con song song)

> Phiên điều phối do Claude mở sau khi **mockup được duyệt**; **không tự code** — giao hết cho phiên con. Mỗi phiên con:
> 1 worktree `apps/A010-wt/<việc>` (nhánh `wt/<việc>` từ `dev`) + junction node_modules (fact `app-repo-worktree-sessions`),
> 1 vùng file không chồng lấn, brief theo `playbook/templates/BRIEF-phien-con.md`, **không npm install** (P1A cài sẵn hết),
> báo về điều phối bằng SendMessage. Tối đa 1 phiên dùng A13 / Gradle cùng lúc (fact `no-parallel-gradle-when-phuong-builds`).
> Số phiên do Claude sắp (Phương 2026-12-02: "tuỳ Claude"): tối đa 3 phiên chạy cùng lúc.

## Phase 0 — Chuẩn bị (phiên grill)
- [x] Grill + product.md + CONTEXT.md + ADR 0001 + PLAN.md (2026-12-02).
- [x] Phương duyệt product.md + PLAN.md (2026-12-02).
- [x] Phương tự làm mockup ở Claude Design → `design/` (2026-12-02).
- [x] Repo Private MA-Global-VN/P_terpbook tạo + push `main` + `dev` (2026-12-02).

## Phase 1 — Nền móng
| Phiên | Việc | Sửa được | Xong khi |
|---|---|---|---|
| **1A Khung** (chạy một mình, trước) | chép khung A008 (Expo SDK, expo-router, i18n EN, Jest, ESLint, CI lint+test+iOS, eas.json, metro `cacheStores` riêng), app.json bundle `com.mandaglobalvn.terpbook`; **cài sẵn mọi thư viện cả app** (expo-sqlite, drizzle, zod, expo-print, expo-sharing, expo-mail-composer, expo-notifications, expo-file-system, expo-document-picker, mã hoá sao lưu như A008, thư viện biểu đồ); route S-01…S-24 (màn trống) + tab 5 · bảng `src/navigation/screens.ts` (màn → phiên giữ → route) | toàn repo | lint + tsc + jest xanh (làm trong lúc chờ mockup, Phương đồng ý 2/12). Dev client build lần đầu ở 1D (khi có icon / theme thật) |
| **1B Engine** (sau 1A, song song 1C/1D) | `src/domain/billing/` TS thuần theo product.md §3: hourly, làm tròn, minimum, surcharge (whole / only-hours, gán phút thêm cuối Job), huỷ theo bậc, no-show, travel, expense, dòng + giải thích bằng lời; `src/domain/periods/` (5 chu kỳ, gắn Job → kỳ, số hoá đơn, due, trạng thái, Short-pay gợi ý dòng); `src/domain/setaside/`; tóm tắt Rate profile bằng lời | `src/domain/**` | mọi Job mẫu §8.2 + hoá đơn §8.3 đúng tới cent; biên §3.11 có test |
| **1C DB** (sau 1A) | schema Drizzle §7 + migration, zod cho `rules` JSON, repository, `useLive`, service "đóng Job → snapshot → lines → hoá đơn đang mở" (gọi engine qua interface, mock trong test tới khi 1B ghép), nạp / xoá dữ liệu mẫu §8, `src/files` (PDF) | `src/db/**`, `drizzle/**`, `src/services/**`, `src/files/**`, `src/sample/**` | test repository + nạp mẫu → đọc lại đúng số §8.3 (sau khi ghép 1B) |
| **1D UI** (sau 1A) | theme sáng/tối từ token mockup, UI kit theo trang Components (nút, chip trạng thái, chấm agency, thẻ Job, hàng hoá đơn, sheet, ô tiền / giờ / dặm), gallery `/dev/gallery`, icon / splash từ logo, module `system-bars` của A006 + kiểm `apr=` | `src/ui/**`, `src/theme/**`, `app/dev/**`, `assets/**`, `modules/system-bars/**`, phần theme của `app/_layout.tsx` | tsc + lint + jest xanh; gallery + `apr=` thử ở Phase 3 (Phương 2/12: code hết rồi mới thử máy) |
- Điều phối ghép 1B → 1C → 1D vào `dev`, kiểm lint / tsc / jest.

## Phase 2 — Màn hình (3 phiên song song, sau khi Phase 1 ghép)
| Phiên | Tính năng | Vùng file |
|---|---|---|
| **S1 Agency & hệ thống** | F-01, F-02 (+ Rule preview), F-03, F-16, F-18, F-19 — S-01, S-08 – S-10, S-18 – S-20, S-22 – S-24 | `app/onboarding/**`, `app/agencies/**`, `app/w2/**`, `app/ceu/**`, `app/settings/**`, `app/(tabs)/more*`, `src/features/{agencies,onboarding,ceu,settings}/**`, `src/backup/**`, `src/i18n/en/{agencies,system}.json` |
| **S2 Job** | F-04 – F-07, F-12, F-13 — S-02 – S-07, S-04a | `app/jobs/**`, `app/(tabs)/today*`, `app/(tabs)/jobs*`, `src/features/jobs/**`, `src/features/today/**`, `src/i18n/en/jobs.json` |
| **S3 Hoá đơn & báo cáo** | F-08 – F-11, F-14, F-15, F-17 — S-11 – S-17, S-21 | `app/invoices/**`, `app/recon/**`, `app/reports/**`, `app/setaside/**`, `app/reminders/**`, `app/(tabs)/invoices*`, `app/(tabs)/reports*`, `src/features/{invoices,reports,setaside}/**`, `src/pdf/**`, `src/csv/**`, `src/notifications/**`, `src/i18n/en/invoices.json` |
- Điều phối giữ: `app/_layout.tsx`, `app/(tabs)/_layout.tsx`, `src/routes.ts`, `src/navigation/**`, `common.json`, `index.ts`.
  Phase 1 giữ `src/domain/**`, `src/db/**`, `src/services/**`, `src/ui/**`, `src/theme/**`. Cần đổi file chung (cột DB, hàm engine,
  component chung) → báo điều phối, để điểm nối `TODO(merge P2)`; component chỉ một nhóm dùng → `src/features/<nhóm>/components`.
- Mỗi phiên: logic + hook có jest trước, rồi màn đúng mockup. **Không thử máy, không Gradle / Metro / adb** (Phương 2/12: code hết toàn bộ rồi mới thử 1 lần ở Phase 3); kiểm bằng tsc + lint + jest (render test).
- Mỗi màn trước khi báo xong: rà `memory/facts/mobile-bug-patterns-a008.md` + `expo-device-bugs-checklist.md`.

## Phase 3 — Ghép + thử máy (1 phiên)
- Ghép S1 – S3 vào `dev` → lint / tsc / jest → đóng băng → cài A13 → **thử 1 lần bản cuối** luồng mẫu: khai agency → Job Upcoming →
  Complete / Cancelled / No-show → hoá đơn đúng §8.3 → PDF + email → Mark as sent → Payment thiếu → Possible cuts → Portal
  Copy summary → Reports + CSV → Set-aside → CEU → sao lưu / khôi phục → sáng / tối (`apr=`) → iOS CI → gộp `dev` → `main`.

## Phase 4 — Test toàn bộ (1 phiên viết + chạy; 1 máy A13)
- `TESTCASES.md` 150–200 case: engine (mọi luật × biên), chu kỳ hoá đơn × 5, khoá / Reopen, Portal, Payment / Short-pay, thông báo,
  quyền thông báo bị từ chối, dữ liệu rỗng / lớn (500 Job), sao lưu / khôi phục, 320dp, chữ 200%, TalkBack, sáng / tối, cài mới vs cài đè.
- Phần tự động viết thành jest; phần máy chạy trên A13 → `BUGS.md`.

## Phase 5 — Sửa lỗi (1 phiên; tách 2 phiên chỉ khi lỗi nằm ở 2 vùng file tách biệt)
- Nặng → nhẹ; tick khi sửa xong; cuối phase thử lại **chỉ case lỗi** trên máy → gộp `dev` → `main`.

## Phase 6 — Kiểm cuối & store (1 phiên)
- Giả lập người dùng thật trên A13 (cài mới), store listing, privacy, Data safety, ảnh store. **Dừng trước khoá ký** — báo Phương.
