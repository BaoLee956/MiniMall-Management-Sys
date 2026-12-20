# ADR 0002: Test bằng Vitest + Supertest + MongoDB trong bộ nhớ

- Trạng thái: Đã chốt (issue #2–#5, #30). Ban đầu chọn Jest, sau đó đổi sang Vitest (#30).
- Ngày: 20/12/2026

## Bối cảnh

Trước đây dự án chỉ có vài script kiểm tra thủ công, chạy trên database thật. Cần một bộ test tự động:

- chạy được trên máy bất kỳ và trên CI, không cần MongoDB cài sẵn và không đụng dữ liệu thật;
- kiểm tra được transaction (tạo đơn, xử lý đề xuất, kiểm kê). Transaction của MongoDB bắt buộc phải có **replica set**;
- tái hiện được lỗi tranh chấp, ví dụ hai request xử lý cùng một đề xuất.

Lúc đầu nhóm chọn Jest (#2). Backend viết bằng ESM (`"type": "module"`), nên Jest phải chạy với `--experimental-vm-modules`, và `jest.mock` không dùng tự nhiên với ESM được. Vì vậy chuyển sang Vitest (#30).

## Quyết định

- **Vitest** là test runner. Hỗ trợ ESM sẵn, API gần giống Jest (`describe`, `it`, `expect`, `vi.spyOn`).
- **Supertest** gọi thẳng vào `app` (tách khỏi `server.js`) để test qua API, đúng như client gọi.
- **mongodb-memory-server** dựng `MongoMemoryReplSet` một lần cho toàn bộ test (globalSetup), mỗi file test dùng database riêng.
  - Các file chạy tuần tự (`fileParallelism: false`) cho ổn định.
- Test đặt trong `backend/tests/`, đặt tên theo khu vực: `order.test.js`, `restock-concurrency.test.js`…
- Mỗi lỗi sửa đều có test tái hiện, chạy đỏ trước khi sửa và xanh sau khi sửa.
- **Frontend** cũng dùng Vitest (`frontend/tests/`) cho logic không phụ thuộc giao diện, ví dụ `apiRequest()`.
- **CI** (GitHub Actions) chạy hai job cho mỗi PR:
  - test backend;
  - lint + test + build frontend.

  PR chỉ được merge khi cả hai xanh.

## Hệ quả

- `npm test` chạy được ngay sau `npm ci`; lần đầu tự tải binary MongoDB.
- Kiểm thử giao diện đầu–cuối hiện làm ngoài bộ test, bằng trình duyệt headless qua DevTools Protocol, ghi kết quả vào từng PR. Xem `docs/TEST_PLAN.md`.
