# Quy trình đóng góp — MiniMall

Tài liệu này mô tả cách nhóm quản lý mã nguồn, công việc và review trong dự án.

## 1. Quản lý công việc

- Mọi việc đều bắt đầu từ một **GitHub Issue**. Không có issue thì không mở branch.
- Issue được gắn:
  - **Milestone** theo bước của lộ trình: M0 Thiết lập, M1 Kiểm thử, M2 Sửa lỗi, M3 Refactor backend, M4 Refactor frontend, M5 Design system, M6 Chờ xác nhận, M8 Tài liệu.
  - **Label** loại việc: `type:test`, `type:bug`, `type:refactor`, `type:design`, `type:docs`, `type:chore`. Thêm `priority:high` nếu cần ưu tiên.
  - `needs-decision`: issue làm **thay đổi use case hoặc luồng nghiệp vụ**. Chỉ được làm khi phương án đã được xác nhận và ghi lại trong issue.
- Tiến độ theo dõi trên Project board với các cột: **Backlog → Todo → In Progress → In Review → Done**.

## 2. Mô hình branch

```text
main        bản ổn định, luôn chạy và demo được
 └─ develop     nhánh tích hợp
      ├─ test/<mô-tả>
      ├─ fix/<mô-tả>
      ├─ refactor/<mô-tả>
      ├─ design/<mô-tả>
      ├─ docs/<mô-tả>
      └─ chore/<mô-tả>
```

- Branch công việc luôn **tạo từ `develop`** và mở PR **vào `develop`**.
- Tên branch dùng chữ thường, không dấu, nối bằng gạch ngang. Ví dụ: `fix/order-role-check`, `refactor/backend-order`.
- **Không commit trực tiếp** vào `main` hoặc `develop`.
- `develop → main` chỉ merge khi **xong trọn một milestone**, toàn bộ test xanh và đã kiểm tra thủ công các luồng chính. Sau khi merge, gắn tag phiên bản (`v1.1`, `v1.2`, …).

## 3. Commit

Theo [Conventional Commits](https://www.conventionalcommits.org/):

```text
<type>(<phạm vi>): <mô tả ngắn>
```

| type | Dùng khi |
|---|---|
| `feat` | Thêm chức năng |
| `fix` | Sửa lỗi |
| `refactor` | Tái cấu trúc, không đổi hành vi |
| `test` | Thêm hoặc sửa test |
| `docs` | Tài liệu |
| `style` | Giao diện hoặc định dạng code, không đổi logic |
| `chore` | Cấu hình, công cụ, CI |

Ví dụ: `fix(order): chỉ Thu ngân được tạo đơn bán`.

## 4. Pull Request

1. Mở PR vào `develop`, điền đủ mẫu PR. Mô tả phải có `Closes #<số issue>`.
2. Mỗi PR chỉ giải quyết **một issue**.
3. Điều kiện merge:
   - Test backend chạy xanh (`cd backend && npm test`). Khi đã có CI, dấu ✅ của CI là bắt buộc.
   - Frontend `npm run lint` và `npm run build` không lỗi (nếu PR đụng tới frontend).
   - PR sửa lỗi phải có test tái hiện lỗi đó.
   - PR refactor không được thay đổi hành vi: test cũ phải giữ nguyên và vẫn xanh.
4. Thành viên còn lại review nếu có thể. Nếu không, người làm tự rà theo checklist trong mẫu PR trước khi merge.
5. Dùng **Squash and merge** để mỗi issue tương ứng một commit trên `develop`, rồi xóa branch sau khi merge.

> Branch protection (chặn merge khi CI đỏ) cần chủ repo bật cho `main` và `develop`. Khi chưa bật, các quy tắc trên được tuân thủ thủ công.

## 5. Thay đổi nghiệp vụ

Mọi thay đổi về **use case, quyền hạn hoặc luồng nghiệp vụ** (ai được làm gì, trạng thái chuyển thế nào, số liệu tồn kho và báo cáo tính ra sao) phải được xác nhận trước trong issue, và cập nhật `docs/USE_CASES.md` trong cùng PR.
