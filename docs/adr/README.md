# Architecture Decision Records

Mỗi file ghi một quyết định kiến trúc: bối cảnh, quyết định, hệ quả. Quyết định đã chốt thì không sửa nội dung; nếu đổi thì viết ADR mới và đánh dấu ADR cũ là "Thay thế bởi …".

| ADR | Quyết định | Trạng thái |
|---|---|---|
| [0001](0001-cau-truc-module-backend.md) | Backend chia theo module + `src/core`, Zod | Đã chốt |
| [0002](0002-bo-test-vitest-mongodb-memory.md) | Test bằng Vitest + Supertest + MongoDB trong bộ nhớ | Đã chốt |
| [0003](0003-mo-hinh-branch.md) | Branch `main` / `develop` / branch theo issue | Đã chốt |
| [0004](0004-route-theo-vai-tro.md) | Frontend: route theo vai trò, `apiRequest()`, `features/` | Đã chốt |
| [0005](0005-tam-giu-loi-5-6.md) | Tạm giữ lỗi 5 và 6 chờ chọn phương án | Đang chờ |
| [0006](0006-design-system.md) | Design token qua `ConfigProvider` của Ant Design | Đã chốt |
