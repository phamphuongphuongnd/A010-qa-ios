# A010-terpbook · Terpbook: Interpreter Invoices

> Brief tĩnh của app. **≤ 60 dòng, không ghi lịch sử** (lịch sử ở git + `memory/sessions/`).
> Tiến độ: `CHECKLIST.md` · Tính năng: `product.md` · Kế hoạch phase: `PLAN.md` · Thuật ngữ: `CONTEXT.md` · Ý tưởng gốc: `y-tuong.md`.

**Đang ở:** Bước 5 **xong phần Android (4/12)** — dev = main 7d9f114, B-01…B-14 đã thử A13; Bước 6 chờ Phương. **iOS (tách riêng, chưa có máy thật):** thử qua CI GitHub Actions; iOS-01…05 ✅, iOS-06 (pod RNWorklets) đã sửa, chờ run 47261074743 dựng lại; thử máy iOS thật + TestFlight làm sau.

## Brief
- **Mã app / thư mục:** `A010-terpbook` → `apps/A010-terpbook/`
- **Repo:** https://github.com/MA-Global-VN/P_terpbook · **Bundle ID** (không đổi sau phát hành): `com.mandaglobalvn.terpbook`
- **Một câu mô tả:** phiên dịch viên ASL tự do khai luật trả tiền của từng agency một lần, ghi ca trên điện thoại, app tự áp luật
  (tối thiểu, làm tròn, huỷ muộn, phụ phí, đội, đi lại) và gom thành hoá đơn riêng từng agency, theo dõi trả đủ / thiếu.
- **Người dùng mục tiêu:** phiên dịch viên ASL có chứng chỉ ở Mỹ, nhận việc từ 2–5 agency, thường kiêm VRS / trường học (W-2).
- **Kiếm tiền:** 1.0.0 **miễn phí toàn bộ**, không quảng cáo, không mua trong app, **không dựng code Pro**; thu phí chốt sau
  (xem giá Syntax / OneTerp). Không hứa "free forever".
- **Nền tảng:** Android + iOS, điện thoại trước, máy tính bảng dùng được.
- **Ngôn ngữ / tiền tệ / vùng:** chỉ tiếng Anh (i18n dựng sẵn), USD, Mỹ. Dặm (mi), ngày kiểu Mỹ.
- **Khác đối thủ ở đâu:** app hoá đơn chung (Invoice Fly, Square, Invoice2go) không biết "luật từng agency"; Everlance có dặm
  nhưng không luật tính tiền. Terpbook: luật agency tự áp vào từng ca · mỗi agency một hoá đơn theo chu kỳ riêng · đối chiếu
  cổng agency · phát hiện trả thiếu · tách W-2 · offline, không tài khoản. Theo dõi: Syntax (web), OneTerp.
- **Cố ý không làm:** không lưu tên người Điếc / nội dung buổi dịch / chi tiết y tế; không tư vấn / tính thuế; không giữ tiền hộ,
  không làm sàn nhận việc; không quảng cáo; không GPS tự đo dặm.

## Luật nghiệp vụ đã chốt (grill 2026-12-02, chi tiết product.md §3)
- Giờ tính = giờ **thực** → làm tròn lên (0/15/30/60') → max(…, tối thiểu). Kết thúc sớm tính ít hơn (ADR 0001).
- Huỷ: nhiều bậc theo số giờ báo trước × max(giờ đặt, tối thiểu); no-show % riêng (mặc định 100%).
- Giá nền + ghi đè theo loại việc; giá đội riêng; phụ phí +$/h hoặc +% cộng dồn, ngoài giờ / cuối tuần tự bật theo giờ bắt đầu.
- Đi lại: $/dặm sau N dặm miễn trả + giờ đi lại tuỳ chọn sau N phút. Chi phí khác gắn ca, cờ "agency hoàn".
- Ca: tạo trước (Upcoming) rồi Complete / Cancel / No-show, hoặc ghi thẳng ca đã xong. Luật được chụp vào ca khi chốt.
- Hoá đơn: chu kỳ + Net X, số tăng theo agency, đã gửi = khoá, mở lại → `-R1`; chế độ **Portal** (không PDF, chỉ đối chiếu).
- Thanh toán nhiều lần, báo trả thiếu. W-2: ghi giờ × lương, không hoá đơn. Để dành % × tiền 1099 đã nhận (không tư vấn thuế).
- 1.0 có thêm: nhắc kỳ hoá đơn / quá hạn, CSV cả năm, sổ CEU, chi phí khác gắn ca.

## Công nghệ (chốt 2026-12-02)
- **FE:** React Native + Expo (TypeScript), expo-router — chép khung A008 (metro `cacheStores` riêng).
- **BE:** không có (không server, không mạng, không tài khoản).
- **DB:** SQLite trên máy (expo-sqlite + Drizzle); tiền lưu cent (số nguyên), giờ lưu phút.
- **Sao lưu:** 1 file mã hoá, tự ghi thư mục Drive / iCloud người dùng chọn (như A006/A008), nút tay, nhắc > 30 ngày, khôi phục.
- **Native:** expo-print + expo-sharing (PDF hoá đơn) · expo-notifications (local) · expo-file-system · expo-document-picker.
- **Build:** EAS / Gradle cục bộ như A008. Thử Android trên Galaxy A13 qua adb; iOS qua GitHub Actions macOS.

## Lệnh hay dùng
- Test: `npx jest` · Kiểm: `npx expo lint` + `npx tsc --noEmit` · Cài máy: `npx expo run:android --device`

## Lưu ý dễ vấp của app (mỗi ý 1 dòng)
- Ô ghi chú ca không được khuyến khích ghi tên người Điếc / chi tiết y tế; không log dữ liệu ca ra console.
- Chữ trên store / app không hứa "tax-ready", "IRS compliant"; để dành thuế chỉ là "set-aside estimate, not tax advice".
- Mọi phép tính tiền bằng cent + phút nguyên; làm tròn cent half-up ở mức dòng hoá đơn (product.md §3.9).

## Retro (điền khi nộp store, 3 dòng)
- Chậm nhất ở đâu, vì sao:
- Thứ tái dùng được cho app sau:
- Cải tiến đề xuất cho Playbook:
