# A010-terpbook — Lỗi (bước 4–6)

> Bước 4 chỉ ghi, bước 5 sửa từ nặng tới nhẹ. Sửa xong + test hồi quy → tick `[x]` và ghi commit.
> Mức: 🔴 chặn/sai dữ liệu · 🟠 sai chức năng · 🟡 giao diện/chữ.
> Mã `B-xx` = lỗi Android (phiên Bước 4 chính) · mã `iOS-xx` = lỗi iOS (simulator CI, `qa/runs/2026-12-02-ios-r1.md`).

- [ ] **iOS-01** 🟡 Pro Max AX-XL: nút hộp thoại ConfirmDialog gãy giữa từ ("Cance|l", "Add detail|s") — case TC-194 — tái hiện: iPhone 16 Pro Max, chữ accessibility-XL, Invoice LKS-101 → Review & send khi chưa có tên/địa chỉ → hộp thoại "Add your name and address for the invoice" (dùng chung ConfirmDialog nên mọi hộp thoại 2 nút dính) — commit: —
- [ ] **iOS-02** 🟡 Pro Max AX-XL: tiêu đề NavBar "Your business" xuống 2 dòng rồi cắt "busine…" (nút Save cạnh bên chiếm chỗ) — case TC-194 — tái hiện: cùng điều kiện, bấm "Add details" → màn S-20 — commit: —
- [ ] **iOS-03** 🟡 Pro Max AX-XL: Today, thẻ Set-aside — dòng "Retirement 10% $93.75" tràn mép phải, số bị cắt "$93.7" — case TC-192/TC-194 — tái hiện: Today cuộn tới cuối (dữ liệu mẫu) — commit: —
- [ ] **iOS-04** 🟡 Pro Max AX-XL: S-13 xem hoá đơn LKS-101 — cột trái đầu hoá đơn (tên "Alex Rivera", địa chỉ) bị ép còn 1 chữ/dòng không đọc được; nút "Email to agency" gãy "agenc|y" — case TC-194 — tái hiện: Review & send → Invoice LKS-101 — commit: —

Ảnh minh hoạ: ghi chú phiên (`iosqa-shots/iOS-01…iOS-04_*.jpg`), không đưa vào repo.
