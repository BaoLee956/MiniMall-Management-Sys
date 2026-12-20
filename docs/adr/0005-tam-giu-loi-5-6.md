# ADR 0005: Tạm giữ lỗi 5 và 6 chờ chọn phương án

- Trạng thái: Lỗi 5 **đã chốt phương án (a)**, đã sửa (#22). Lỗi 6 **đang chờ** (#23). Milestone M6.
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

Lỗi 6 vẫn giữ nguyên như dưới đây.

**Quyết định ban đầu:**


- **Chưa sửa** cả hai lỗi. Code giữ nguyên hành vi hiện tại. Riêng chỗ tự đóng đề xuất trong `importBatch` có chú thích trỏ về #22.
- Phương án được đề xuất ở cả hai lỗi là (a), nhưng đang **chờ nhóm xác nhận**.
- Khi đã chọn: cập nhật ADR này (ghi phương án được chọn, trạng thái "Đã chốt"), cập nhật `USE_CASES.md`, rồi sửa theo quy trình thường, có test tái hiện.

## Hệ quả

- Trong lúc chờ, KPI "thời gian đáp ứng đề xuất" có thể thấp hơn thực tế, và thẻ kho không phản ánh các dòng bán/hoàn. Hai điểm này cần nêu rõ khi demo.
