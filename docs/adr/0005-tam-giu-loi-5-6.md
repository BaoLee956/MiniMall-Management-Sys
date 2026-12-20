# ADR 0005: Tạm giữ lỗi 5 và 6 chờ chọn phương án

- Trạng thái: Đã chốt. Lỗi 5 sửa theo phương án (a) (#22). Lỗi 6 **không sửa** (#23). Milestone M6.
- Ngày: 20/12/2026

## Bối cảnh

Đợt rà soát (`docs/AUDIT.md`) tìm ra 7 lỗi. Năm lỗi (1, 2, 3, 4, 7) sửa được mà không đổi luồng nghiệp vụ, đã sửa ở v1.2. Hai lỗi còn lại **phải đổi luồng nghiệp vụ** mới sửa được. Nhóm có quy tắc: mọi thay đổi use case hoặc luồng nghiệp vụ phải được xác nhận trước.

**Lỗi 5 (#22).** Nhập lô thường tự đóng mọi đề xuất nhập hàng đang chờ của sản phẩm, bất kể số lượng, nên sai KPI thời gian đáp ứng. Hai phương án:
- (a) Chỉ tự đóng khi số lượng nhập ≥ số lượng đề xuất, trong transaction.
- (b) Không tự đóng; chỉ nhắc, Kiểm kho phải bấm "Nhập hàng ngay" trên đề xuất.

**Lỗi 6 (#23).** Bán hàng và hủy đơn không ghi thẻ kho; hủy đơn cộng hàng vào lô đã hết hạn hoặc đã xuất hủy. Hướng sửa chung là thẻ kho thêm dòng BÁN và HOÀN. Khi lô gốc đã hết hạn hoặc xuất hủy:
- (a) Vẫn cho hủy đơn: hoàn về lô gốc rồi tự ghi xuất hủy, tồn khả dụng không tăng.
- (b) Chặn không cho hủy đơn đó.

## Quyết định

**Cập nhật 20/12/2026:** nhóm chọn phương án **(a) cho lỗi 5**.
- Nhập lô thường chỉ tự đóng đề xuất `PENDING` khi số lượng nhập ≥ số lượng đề xuất; nhập thiếu thì đề xuất vẫn chờ.
- Tạo lô, ghi thẻ kho và đóng đề xuất chạy trong một transaction.
- Test: `backend/tests/restock-auto-close.test.js`.

**Cập nhật 20/12/2026:** nhóm quyết định **không sửa lỗi 6** trong phạm vi đồ án.
- Không thêm dòng BÁN/HOÀN vào thẻ kho, không đổi luồng hủy đơn.
- Lý do: không làm sai tiền hay tồn khả dụng khi bán; chủ yếu ảnh hưởng tính đầy đủ của thẻ kho và một tình huống hiếm (hủy đơn sau khi lô gốc đã bị xuất hủy).
- Issue #23 đóng với lý do "not planned"; có thể mở lại nếu cần.

**Quyết định ban đầu:**


- **Chưa sửa** cả hai lỗi. Code giữ nguyên hành vi hiện tại. Riêng chỗ tự đóng đề xuất trong `importBatch` có chú thích trỏ về #22.
- Phương án được đề xuất ở cả hai lỗi là (a), nhưng đang **chờ nhóm xác nhận**.
- Khi đã chọn: cập nhật ADR này (ghi phương án được chọn, trạng thái "Đã chốt"), cập nhật `USE_CASES.md`, rồi sửa theo quy trình thường, có test tái hiện.

## Hệ quả

- Lỗi 5 đã hết: KPI "thời gian đáp ứng đề xuất" phản ánh đúng lúc hàng về đủ.
- Lỗi 6 còn: thẻ kho không phản ánh các dòng bán/hoàn, nên cộng trừ trên thẻ kho không khớp tồn thực tế; hủy đơn có thể cộng hàng lại vào lô đã hết hạn hoặc xuất hủy. Cần nêu rõ khi demo.
