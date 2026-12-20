# ADR 0004: Frontend dùng route theo vai trò, `apiRequest()` dùng chung, thư mục `features/`

- Trạng thái: Đã chốt (v1.4, issue #16–#19)
- Ngày: 20/12/2026

## Bối cảnh

Trước đây frontend chỉ có một trang `/` hiển thị màn hình theo `role` trong localStorage. Cách làm này gây các vấn đề:

- **URL không đổi.** Không mở thẳng được một tab Admin, nút Back không hoạt động.
- **Gọi API rải rác.** Có 47 chỗ tự viết `fetch` kèm header token. Hết phiên (401) được xử lý mỗi chỗ một kiểu.
- **File quá lớn.** `PosScreen.jsx` dài 1.848 dòng; `InventoryScreen.jsx` dài 1.621 dòng và trùng bảng với `InventoryTab.jsx`.

## Quyết định

- **Route theo vai trò (Next.js App Router):**
  - `/login`
  - `/pos` (Thu ngân)
  - `/inventory` (Kiểm kho)
  - `/admin/{products,categories,inventory,users,reports}` (Admin)
  - `/momo-sandbox` (công khai)
- **`RoleGuard`** ở phía client: chưa đăng nhập thì chuyển về `/login`, sai vai trò thì chuyển về trang của vai trò đó.
  - Guard **chỉ là điều hướng giao diện**. Quyền thật luôn do backend kiểm tra ở từng API (`requireRoles(...)` trong `src/core/middlewares/auth.js`), như ADR 0001.
  - Phiên đăng nhập có ba trạng thái: *chưa biết* (khi render ở server hoặc đang hydrate), *chưa đăng nhập*, *đã đăng nhập*. Nhờ vậy guard không chuyển hướng nhầm trước khi đọc được localStorage.
  - Token vẫn lưu ở localStorage như trước, nên không dùng Proxy/Middleware phía server.
- **Admin:** `AdminScreen` đặt ở `app/admin/layout.js`, tab lấy từ URL. Đổi tab không tải lại dữ liệu, nút Back hoạt động.
- **Gọi API:**
  - Mọi lời gọi đi qua `lib/api.js` → `apiRequest()`: tự gắn token, lỗi thống nhất (`ApiError`).
  - 401 gọi handler hết phiên duy nhất (`app/providers.js`): xóa phiên, hiện một thông báo, guard tự đưa về `/login`.
  - Tải dữ liệu bằng `useAsync` / `useApiData` (`lib/useAsync.js`): request cũ tự hủy khi tham số đổi, và không gọi setState trong effect, đúng quy tắc `react-hooks` mà CI kiểm tra.
- **Thư mục:** `features/<auth|admin|pos|inventory>/components|hooks`. Màn lớn tách thành panel, modal và hook; không file nào quá khoảng 300 dòng. Bảng kho dùng chung có prop `readOnly`.

## Hệ quả

- URL phản ánh màn hình đang xem; mở thẳng hoặc chia sẻ link một tab Admin được.
- Chức năng và quyền không đổi. Mỗi PR có kiểm thử đầu–cuối trên trình duyệt để chứng minh: đổi URL thủ công sang vai trò khác đều bị đưa về đúng trang.
- Code mới phải gọi API qua `apiRequest()`; ESLint chặn các lỗi hook phổ biến.
