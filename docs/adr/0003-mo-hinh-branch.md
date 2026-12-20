# ADR 0003: Mô hình branch `main` / `develop` / branch theo issue

- Trạng thái: Đã chốt (issue #1)
- Ngày: 20/12/2026

## Bối cảnh

Trước đây mọi commit đẩy thẳng lên `main`, không có review hay CI, nên khó biết `main` có chạy được không. Môn học chấm cả quy trình: kế hoạch, theo dõi tiến độ, kiểm soát thay đổi.

## Quyết định

```
main        bản ổn định, luôn demo được; chỉ nhận merge từ develop khi xong milestone
 └─ develop     nhánh tích hợp
     └─ <loại>/<mô-tả>   một branch cho một issue (fix/…, refactor/…, feat/…, docs/…, test/…)
```

- **Quản lý công việc:**
  - Mỗi việc là một GitHub Issue, gắn milestone (M0–M8), theo dõi trên GitHub Project (Todo → In Progress → In Review → Done).
- **Branch theo issue:**
  - Tạo từ `develop`, mở PR vào `develop`, nội dung PR có "Closes #N".
  - CI phải xanh mới được merge.
  - Merge kiểu **squash**: mỗi issue thành một commit trên `develop`.
- **Phát hành:**
  - Xong trọn một milestone thì mở PR `develop → main`, merge kiểu **merge commit** để giữ lịch sử.
  - Gắn tag có chú thích (`v1.1`, `v1.2`, …) và đóng milestone.
- **Commit message:** theo Conventional Commits (`fix(order): …`, `refactor(frontend): …`).

## Hệ quả

- `main` chỉ thay đổi ở các mốc phát hành:
  - v1.1: hạ tầng + test
  - v1.2: sửa lỗi
  - v1.3: refactor backend
  - v1.4: refactor frontend
  - v1.5: design system
- Lịch sử `develop` đọc được theo issue; mỗi PR là một đơn vị review.
- Hướng dẫn chi tiết cho người đóng góp: `CONTRIBUTING.md`.
