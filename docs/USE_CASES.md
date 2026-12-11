# Tài liệu Đặc tả Use Case — Hệ thống Quản lý Bán hàng MiniMall POS

## 1. Tổng quan Tác nhân (Actors)

| Tác nhân | Loại | Mô tả |
| :--- | :--- | :--- |
| **Quản trị viên (Admin)** | Tác nhân chính | Quản lý nhân sự, danh mục, sản phẩm, nhập kho theo lô, xem báo cáo doanh thu và hủy hóa đơn. |
| **Thu ngân (Cashier)** | Tác nhân chính | Thực hiện nghiệp vụ bán hàng tại quầy POS: chọn sản phẩm, tính tiền, xác nhận thanh toán và in hóa đơn. |
| **Hệ thống VietQR / Ví điện tử** | Tác nhân phụ (Ngoài) | Sinh mã QR động phục vụ thanh toán chuyển khoản ngân hàng. |
| **Hệ thống (System)** | Tác nhân hệ thống | Tự động kiểm tra hạn sử dụng (FEFO), thực thi Transaction ACID, trừ/hoàn kho và kiểm tra phiên đăng nhập JWT. |

---

## 2. Biểu đồ Use Case Tổng quan (Mermaid)

```mermaid
flowchart LR
    Admin(["Quản trị viên (Admin)"])
    Cashier(["Thu ngân (Cashier)"])
    VietQR(["Hệ thống VietQR"])

    subgraph MiniMall_POS ["Hệ thống MiniMall POS"]
        UC01["UC01: Quản lý tài khoản nhân viên"]
        UC02["UC02: Đăng nhập & Đăng xuất"]
        UC03["UC03: Quản lý danh mục & sản phẩm"]
        UC04["UC04: Nhập kho theo lô & Theo dõi FEFO"]
        UC05["UC05: Bán hàng tại quầy (POS)"]
        UC05a["Chọn/Tìm sản phẩm vào giỏ"]
        UC05b["Thanh toán & Trừ kho FEFO"]
        UC05c["In hóa đơn nhiệt 80mm"]
        UC06["UC06: Xem báo cáo doanh thu ngày"]
        UC07["UC07: Hủy hóa đơn & Hoàn kho"]
    end

    Admin --> UC01
    Admin --> UC02
    Admin --> UC03
    Admin --> UC04
    Admin --> UC06
    Admin --> UC07

    Cashier --> UC02
    Cashier --> UC05

    UC05 -. "<<include>>" .-> UC05a
    UC05 -. "<<include>>" .-> UC05b
    UC05c -. "<<extend>>" .-> UC05
    UC05b --> VietQR
```

---

## 3. Danh mục Use Cases theo Giai đoạn Triển khai

| Mã UC | Tên Use Case | Tác nhân | Trạng thái |
| :--- | :--- | :--- | :--- |
| **UC01** | Quản lý tài khoản nhân viên (Tạo mới, phân quyền) | Admin | Đã có BE (Seed Admin + API Admin-only) |
| **UC02** | Đăng nhập, điều hướng vai trò & Đăng xuất | Admin, Cashier | Hoàn thiện FE + BE (JWT + check `isActive`) |
| **UC03** | Quản lý danh mục & sản phẩm | Admin | Đã có BE + FE (Xem, Thêm sản phẩm; API Sửa) |
| **UC04** | Nhập kho theo lô & Theo dõi hạn sử dụng (FEFO) | Admin | Đã có BE (Đợi UI ở P1) |
| **UC05** | Bán hàng tại quầy POS (Thanh toán & In hóa đơn) | Cashier | Hoàn thiện FE + BE (Transaction + FEFO + Print) |
| **UC06** | Xem báo cáo doanh thu ngày & Chi tiết hóa đơn | Admin, Cashier (đơn của mình) | Đã có BE (Đợi UI ở P1) |
| **UC07** | Hủy hóa đơn & Hoàn kho đúng lô | Admin | Đã có BE (Đợi UI ở P1) |

---

## 4. Đặc tả Chi tiết các Use Case Cốt lõi

### UC01: Quản lý tài khoản nhân viên
* **Tác nhân chính:** Admin.
* **Tiền điều kiện:**
  * Tài khoản Admin gốc đã được khởi tạo bằng script `seedAdmin`.
  * Admin đã đăng nhập và có JWT Token hợp lệ.
* **Hậu điều kiện:** Tài khoản mới (`Admin` hoặc `Cashier`) được lưu vào DB với mật khẩu đã mã hóa `bcryptjs` và trạng thái `isActive = true`.
* **Luồng sự kiện chính:**
  1. Admin gửi yêu cầu tạo tài khoản kèm `username`, `password`, `role` và Header `Authorization: Bearer <token>`.
  2. Hệ thống xác thực JWT (`verifyToken`), kiểm tra tài khoản Admin còn hoạt động và kiểm tra quyền `isAdmin`.
  3. Hệ thống kiểm tra tính hợp lệ dữ liệu (`username`, `password` là chuỗi hợp lệ; `role` nằm trong `['Admin', 'Cashier']`).
  4. Hệ thống băm mật khẩu và lưu tài khoản mới.
* **Luồng ngoại lệ:**
  * *E1 (Không phải Admin / Token không hợp lệ):* Trả về HTTP `401` hoặc `403`, từ chối thao tác.
  * *E2 (Trùng `username`):* Trả về HTTP `409` thông báo tên đăng nhập đã tồn tại.

---

### UC02: Đăng nhập & Điều hướng phân quyền
* **Tác nhân chính:** Admin, Cashier.
* **Tiền điều kiện:** Người dùng có tài khoản hoạt động (`isActive = true`) trong hệ thống.
* **Hậu điều kiện:** Người dùng nhận được JWT Token (hạn `1d`), được điều hướng vào đúng màn hình theo vai trò (`AdminScreen` hoặc `PosScreen`).
* **Luồng sự kiện chính:**
  1. Người dùng nhập `username`, `password` trên màn hình Đăng nhập.
  2. Hệ thống kiểm tra giới hạn tần suất (Rate Limit) tránh dò mật khẩu.
  3. Backend xác thực mật khẩu với bản hash trong MongoDB và kiểm tra trạng thái `isActive`.
  4. Backend trả về `{ token, role, data }`. Frontend lưu `token`, `role` vào `localStorage` và chuyển màn hình.
  5. Khi bấm **Đăng xuất** (hoặc gặp lỗi `401` hết phiên), Frontend xóa `localStorage` và đưa về màn hình Đăng nhập.
* **Luồng ngoại lệ:**
  * *E1 (Sai tài khoản hoặc mật khẩu):* Trả về HTTP `401`, hiển thị *"Sai tài khoản hoặc mật khẩu"*.
  * *E2 (Tài khoản bị khóa):* Trả về HTTP `403`, từ chối đăng nhập.
  * *E3 (Gửi quá nhiều yêu cầu liên tiếp):* Trả về HTTP `429`, tạm khóa đăng nhập từ IP đó.

---

### UC03: Quản lý Danh mục & Sản phẩm
* **Tác nhân chính:** Admin *(Cashier chỉ được xem danh sách để bán hàng)*.
* **Tiền điều kiện:** Đã đăng nhập với quyền `Admin` (đối với thao tác Thêm/Sửa).
* **Hậu điều kiện:** Danh mục hoặc sản phẩm được lưu/cập nhật trong MongoDB; giá bán lẻ là số không âm, mã vạch (`barcode`) là duy nhất.
* **Luồng sự kiện chính:**
  1. Admin mở màn hình **Quản lý Hàng hóa**, hệ thống tải danh sách sản phẩm và danh mục.
  2. Admin bấm **Thêm Sản phẩm**, nhập tên, mã vạch, chọn danh mục, giá bán, ảnh và xác nhận lưu.
  3. Backend kiểm tra quyền `isAdmin`, xác minh `categoryId` tồn tại, kiểm tra trùng `barcode` và lưu vào DB.
  4. Frontend đóng modal và làm mới bảng dữ liệu.
* **Luồng ngoại lệ:**
  * *E1 (Trùng mã vạch):* Trả về HTTP `409` *"Mã vạch sản phẩm đã tồn tại trong hệ thống"*.
  * *E2 (Danh mục không tồn tại / Thiếu trường bắt buộc):* Trả về HTTP `400` hoặc `404`.

---

### UC04: Nhập kho theo lô & Theo dõi hạn sử dụng (FEFO)
* **Tác nhân chính:** Admin.
* **Tiền điều kiện:** Sản phẩm đã tồn tại trong hệ thống; người dùng có quyền `Admin`.
* **Hậu điều kiện:** Lô hàng mới được tạo trong collection `Inventory` với `batchCode`, `quantity > 0` (số nguyên), `costPrice >= 0` và `expirationDate` hợp lệ.
* **Luồng sự kiện chính:**
  1. Admin gửi thông tin nhập kho (`productId`, `batchCode`, `quantity`, `costPrice`, `expirationDate`).
  2. Hệ thống xác minh sản phẩm tồn tại và kiểm tra `expirationDate` (nếu có) không được nằm trong quá khứ.
  3. Hệ thống lưu lô hàng mới vào DB.
  4. Khi Admin kiểm tra danh sách FEFO (`GET /api/inventory/fefo?days=30`), hệ thống trả về các lô còn tồn sắp hết hạn theo thứ tự hạn gần nhất trước.
* **Luồng ngoại lệ:**
  * *E1 (Số lượng không phải số nguyên dương hoặc giá vốn âm):* Trả về HTTP `400`.
  * *E2 (Hạn sử dụng đã quá hạn tại thời điểm nhập):* Trả về HTTP `400`, từ chối nhập kho hàng hết hạn.

---

### UC05: Bán hàng tại quầy POS *(Core Transaction)*
* **Tác nhân chính:** Cashier (hoặc Admin khi thao tác tại quầy).
* **Tác nhân phụ:** Hệ thống VietQR.
* **Tiền điều kiện:**
  * Thu ngân đã đăng nhập (`req.user` hợp lệ).
  * Trong kho còn đủ lô hàng **chưa hết hạn** cho các mặt hàng trong giỏ.
* **Hậu điều kiện:**
  * Một `Order` (`COMPLETED`) và các `OrderDetail` được tạo thành công trong MongoDB Transaction.
  * Tồn kho của từng lô bị trừ đúng theo quy tắc FEFO; `OrderDetail.allocations` lưu lại chính xác từng `batchId`, `quantity`, `costPrice` đã trừ.
  * `lastOrderData` lưu dữ liệu đơn từ server trả về; giỏ hàng hiện tại được làm trống; hỗ trợ in hóa đơn 80mm.
* **Luồng sự kiện chính:**
  1. Thu ngân chọn sản phẩm từ danh sách để thêm vào giỏ hàng, điều chỉnh số lượng (`<<include>>`).
  2. Thu ngân chọn phương thức thanh toán: `CASH` (Tiền mặt), `BANKING` (hiển thị VietQR động), hoặc `MOMO` (hiển thị QR tĩnh).
  3. Thu ngân bấm **Thanh Toán**; Frontend khóa nút bấm để chống gửi trùng, đính kèm `idempotencyKey` và danh sách `[{ productId, quantity }]` gửi lên `POST /api/orders` (`<<include>>`).
  4. Backend bắt đầu **MongoDB ACID Transaction**:
     * Lấy `cashierId` trực tiếp từ `req.user.id`.
     * Truy vấn giá bán lẻ chuẩn từ bảng `Product` (chỉ chấp nhận sản phẩm `isActive = true`), kiểm tra số lượng là số nguyên dương và tự tính `totalAmount`.
     * Lọc các lô tồn kho khả dụng (`quantity > 0` và chưa hết hạn: `expirationDate > now` ưu tiên xếp trước theo hạn gần nhất, sau đó đến lô không có hạn `expirationDate = null` xếp theo ngày nhập).
     * Thực hiện trừ tồn từng lô bằng lệnh cập nhật có điều kiện (`quantity >= deduct`) và ghi lại `allocations` vào `OrderDetail`.
  5. Commit Transaction, trả về HTTP `201` cùng thông tin đơn hàng chuẩn từ server.
  6. Frontend lưu dữ liệu vào `lastOrderData`, xóa giỏ hàng và bật nút **In Hóa Đơn**.
  7. *(Mở rộng `<<extend>>`)* Thu ngân bấm **In Hóa Đơn** để xuất mẫu hóa đơn nhiệt qua `react-to-print`.
* **Luồng ngoại lệ:**
  * *E1 (Giỏ hàng trống):* Cảnh báo ngay tại FE, không gửi request.
  * *E2 (Sản phẩm ngừng kinh doanh hoặc không tồn tại):* Abort transaction, trả về HTTP `400`.
  * *E3 (Hàng hết hạn hoặc tổng tồn khả dụng không đủ):* Abort transaction, rollback toàn bộ thay đổi, trả về thông báo cụ thể món thiếu và số lượng khả dụng còn lại.
  * *E4 (Thu ngân bấm đúp nút Thanh toán khi mạng chậm):* Chặn ở nút bấm FE; ở BE nếu nhận trùng `idempotencyKey` sẽ trả về đơn đã tạo thay vì tạo đơn thứ hai.
  * *E5 (Phiên đăng nhập hết hạn `401`):* Giỏ hàng được bảo lưu trong `sessionStorage`, yêu cầu đăng nhập lại.

---

### UC06: Xem báo cáo doanh thu ngày & Chi tiết hóa đơn
* **Tác nhân chính:** Admin *(Cashier chỉ xem được chi tiết hóa đơn do chính mình tạo)*.
* **Tiền điều kiện:** Đã đăng nhập với quyền phù hợp.
* **Hậu điều kiện:** Trả về tổng doanh thu, tổng số đơn `COMPLETED` trong ngày theo múi giờ Việt Nam (`Asia/Ho_Chi_Minh`) hoặc chi tiết một hóa đơn.
* **Luồng sự kiện chính:**
  1. Admin truy vấn báo cáo ngày (`GET /api/orders/daily?date=YYYY-MM-DD`).
  2. Hệ thống tính mốc `00:00:00` đến `23:59:59.999` theo múi giờ `UTC+7` (`Asia/Ho_Chi_Minh`), tổng hợp các đơn `COMPLETED` và trả về kết quả.
  3. Khi xem chi tiết 1 đơn (`GET /api/orders/:id`), hệ thống kiểm tra quyền sở hữu (Admin xem mọi đơn; Cashier chỉ xem đơn có `cashierId === req.user.id`).
* **Luồng ngoại lệ:**
  * *E1 (Định dạng ngày sai hoặc ID không hợp lệ):* Trả về HTTP `400`.
  * *E2 (Cashier xem đơn của thu ngân khác):* Trả về HTTP `403`.

---

### UC07: Hủy hóa đơn & Hoàn kho đúng lô
* **Tác nhân chính:** Admin.
* **Tiền điều kiện:** Hóa đơn tồn tại và đang ở trạng thái `COMPLETED`; người thực hiện là `Admin`.
* **Hậu điều kiện:** Hóa đơn chuyển sang `CANCELLED` (kèm `cancelReason`, `cancelledBy`, `cancelledAt`); toàn bộ số lượng đã bán được hoàn trả về **đúng từng lô (`batchId`)** đã trừ trước đó.
* **Luồng sự kiện chính:**
  1. Admin gửi yêu cầu `POST /api/orders/:id/cancel` kèm lý do hủy (`cancelReason`).
  2. Hệ thống mở MongoDB Transaction và cập nhật có điều kiện `{ _id: id, status: 'COMPLETED' }` sang `CANCELLED`.
  3. Hệ thống đọc mảng `allocations` từ từng `OrderDetail` và cộng hoàn đúng số lượng vào từng `batchId` tương ứng trong `Inventory`.
  4. Commit Transaction và trả về HTTP `200`.
* **Luồng ngoại lệ:**
  * *E1 (Thiếu lý do hủy):* Trả về HTTP `400`.
  * *E2 (Hóa đơn không tồn tại hoặc đã bị hủy trước đó):* `findOneAndUpdate` trả về `null` -> Abort transaction ngay lập tức, chặn hoàn kho 2 lần.

---

## 5. Phạm vi Ngoài & Hướng phát triển Tương lai (Out of Scope / P1–P3)

Để kiểm soát phạm vi đồ án, các nghiệp vụ sau được định nghĩa ở giai đoạn mở rộng:
1. **Giao diện quản trị mở rộng (P1):** Giao diện nhập kho/xem cảnh báo FEFO, tạo danh mục, sửa/ẩn sản phẩm, xem lịch sử & hủy đơn, tìm kiếm/quét mã vạch & tính tiền thối tại POS, bước xác nhận *"Đã nhận tiền"* cho đơn chuyển khoản.
2. **Vận hành cửa hàng (P2):** Quản lý ca làm việc (mở ca, đóng ca, đối soát tiền mặt cuối ca), kiểm kê & điều chỉnh tồn kho, xuất hủy hàng hết hạn/hư hỏng, thẻ kho truy vết lịch sử biến động tồn, trả/đổi hàng một phần.
3. **Tích hợp & Mở rộng (P3):** Tích hợp thành viên/tích điểm khách hàng (`Customer`), chương trình khuyến mãi/chiết khấu, quản lý nhà cung cấp, Webhook ngân hàng/MoMo tự động xác nhận chuyển khoản, xuất hóa đơn điện tử từ máy tính tiền.
