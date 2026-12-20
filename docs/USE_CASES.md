# Tài liệu Đặc tả Use Case — Hệ thống Quản lý Bán hàng MiniMall POS

## 1. Tổng quan Tác nhân (Actors)

| Tác nhân | Loại | Mô tả |
| :--- | :--- | :--- |
| **Quản trị viên (Admin)** | Tác nhân chính | Tài khoản quản trị duy nhất (không thể khóa). Quản lý nhân sự (`Cashier`, `Inventory`), danh mục, sản phẩm (mã vạch EAN-13, định mức `minStock`), giám sát tồn kho/cảnh báo, xem báo cáo doanh thu – lãi gộp và hủy hóa đơn. |
| **Thu ngân (Cashier)** | Tác nhân chính | Bán hàng tại quầy POS: tìm sản phẩm không dấu / quét camera mã vạch, thu tiền (tiền mặt có tiền thối, VietQR / MoMo & Banking Sandbox), in/in lại hóa đơn `HD-YYYYMMDD-0001`, xem đơn của mình và gửi đề xuất nhập hàng khi thiếu. |
| **Kiểm kho (Inventory)** | Tác nhân chính | Chịu trách nhiệm toàn bộ nghiệp vụ kho: xử lý đề xuất nhập hàng từ quầy, theo dõi cảnh báo tồn thấp (`<= minStock`) và FEFO, nhập kho theo lô, kiểm kê điều chỉnh tồn, xuất hủy hàng hết hạn/hư hỏng và thiết lập định mức tồn tối thiểu. |
| **Hệ thống VietQR / Sandbox QR** | Tác nhân phụ (Ngoài) | Sinh mã QR VietQR (NAPAS 247) và trang web mô phỏng thanh toán MoMo/Banking Sandbox để khách quét xác nhận từ điện thoại. |
| **Hệ thống (System)** | Tác nhân hệ thống | Kiểm tra JWT + `isActive`, giới hạn tốc độ đăng nhập, tự sinh số hóa đơn `HD-YYYYMMDD-0001`, thực thi Transaction ACID, trừ/hoàn kho FEFO và phát cảnh báo tồn thấp. |

---

## 2. Biểu đồ Use Case Tổng quan (Mermaid)

```mermaid
flowchart LR
    Admin(["Quản trị viên (Admin)"])
    Cashier(["Thu ngân (Cashier)"])
    Inventory(["Kiểm kho (Inventory)"])
    PayGW(["VietQR / Sandbox QR"])
    Sys(["Hệ thống (System)"])

    subgraph MiniMall_POS ["Hệ thống MiniMall POS"]
        UC01["UC01: Quản lý tài khoản nhân viên"]
        UC02["UC02: Đăng nhập, Đổi mật khẩu & Đăng xuất"]
        UC03["UC03: Quản lý danh mục, sản phẩm & Tem mã vạch"]
        UC04["UC04: Nhập kho theo lô & Cảnh báo FEFO"]
        UC05["UC05: Bán hàng tại quầy (POS)"]
        UC05a["UC05a: Tìm không dấu / Quét camera mã vạch"]
        UC05b["UC05b: Thanh toán, Tiền thối & Trừ kho FEFO"]
        UC05c["UC05c: In & In lại hóa đơn 80mm"]
        UC05d["UC05d: Xem đơn của tôi theo ngày"]
        UC06["UC06: Xem báo cáo doanh thu, lãi gộp & Chi tiết đơn"]
        UC07["UC07: Hủy hóa đơn & Hoàn kho đúng lô"]
        UC08["UC08: Kiểm kê tồn, Xuất hủy & Thẻ kho"]
        UC09["UC09: Cảnh báo tồn thấp & Đặt định mức minStock"]
        UC10["UC10: Đề xuất nhập hàng Quầy - Kiểm kho"]
    end

    Admin --> UC01
    Admin --> UC02
    Admin --> UC03
    Admin --> UC06
    Admin --> UC07
    Admin -. "Giám sát chỉ xem" .-> UC04
    Admin -. "Giám sát chỉ xem" .-> UC08
    Admin -. "Giám sát chỉ xem" .-> UC09
    Admin -. "Xem KPI phối hợp" .-> UC10

    Cashier --> UC02
    Cashier --> UC05
    Cashier --> UC05d
    Cashier --> UC10

    Inventory --> UC02
    Inventory --> UC04
    Inventory --> UC08
    Inventory --> UC09
    Inventory --> UC10

    UC05 -. "<<include>>" .-> UC05a
    UC05 -. "<<include>>" .-> UC05b
    UC05c -. "<<extend>>" .-> UC05
    UC05c -. "<<extend>>" .-> UC05d
    UC05b --> PayGW
    UC05b --> Sys
    UC04 --> Sys
    UC09 --> Sys
```

---

## 3. Danh mục Use Cases & Trạng thái Triển khai

| Mã UC | Tên Use Case | Tác nhân | Trạng thái |
| :--- | :--- | :--- | :--- |
| **UC01** | Quản lý tài khoản nhân viên (tạo cố định vị trí, khóa/mở khóa, reset mật khẩu) | Admin | Hoàn thiện BE + FE + Test |
| **UC02** | Đăng nhập, Điều hướng 3 vai trò, Đổi mật khẩu & Đăng xuất | Admin, Cashier, Inventory | Hoàn thiện BE + FE + Test |
| **UC03** | Quản lý danh mục & sản phẩm (tìm không dấu, tự sinh EAN-13, sửa/ẩn, in tem) | Admin | Hoàn thiện BE + FE + Test |
| **UC04** | Nhập kho theo lô & Theo dõi hạn sử dụng (FEFO) | Inventory *(thao tác)*, Admin *(chỉ xem)* | Hoàn thiện BE + FE + Test |
| **UC05** | Bán hàng tại quầy POS (Quét camera F2, Tiền thối, QR Sandbox, `HD-YYYYMMDD-0001`, In/In lại) | Cashier | Hoàn thiện BE + FE + Test |
| **UC06** | Xem báo cáo doanh thu ngày, Lợi nhuận gộp & Chi tiết hóa đơn | Admin *(toàn bộ)*, Cashier *(đơn của mình)* | Hoàn thiện BE + FE + Test |
| **UC07** | Hủy hóa đơn có lý do & Hoàn kho đúng lô | Admin | Hoàn thiện BE + FE + Test |
| **UC08** | Kiểm kê điều chỉnh tồn, Xuất hủy hàng hết hạn/hỏng & Thẻ kho | Inventory *(thao tác)*, Admin *(chỉ xem)* | Hoàn thiện BE + FE + Test |
| **UC09** | Cảnh báo tồn kho thấp & Thiết lập định mức `minStock` | Inventory *(thao tác)*, Admin *(chỉ xem)* | Hoàn thiện BE + FE + Test |
| **UC10** | Đề xuất nhập hàng từ Quầy đến Kiểm kho & Theo dõi phối hợp | Cashier *(gửi)*, Inventory *(xử lý)*, Admin *(KPI)* | Hoàn thiện BE + FE + Test |

---

## 4. Đặc tả Chi tiết các Use Case

### UC01: Quản lý tài khoản nhân viên
* **Tác nhân chính:** Admin (tài khoản gốc duy nhất).
* **Tiền điều kiện:** Admin gốc đã được khởi tạo qua `npm run seed:admin` và đang đăng nhập.
* **Hậu điều kiện:** Tài khoản mới (`Cashier` hoặc `Inventory`) được tạo với vai trò **cố định** và mật khẩu hash bằng `bcryptjs`; trạng thái khóa/mở khóa hoặc mật khẩu mới được cập nhật cho nhân viên.
* **Luồng sự kiện chính:**
  1. Admin mở tab **Nhân viên**, bấm **Tạo nhân viên mới**, nhập `username`, `password`, chọn `Cashier` hoặc `Inventory` (`POST /api/auth/register`).
  2. Admin có thể bấm **Khóa / Mở khóa** (`PATCH /api/users/:id`) hoặc **Đặt lại mật khẩu** (`POST /api/users/:id/reset-password`) đối với các tài khoản nhân viên.
* **Luồng ngoại lệ:**
  * *E1 (Tạo thêm Admin hoặc chuyển vai trò tài khoản):* Hệ thống từ chối HTTP `400` vì chỉ có duy nhất 1 Admin và vai trò được cố định khi tạo.
  * *E2 (Khóa tài khoản Admin):* Hệ thống từ chối HTTP `400`.
  * *E3 (Trùng `username`):* Trả về HTTP `409`.

---

### UC02: Đăng nhập, Điều hướng & Đổi mật khẩu
* **Tác nhân chính:** Admin, Cashier, Inventory.
* **Tiền điều kiện:** Tài khoản tồn tại và `isActive = true`.
* **Hậu điều kiện:** Nhận JWT Token (`1d`), điều hướng đúng vào trang của vai trò: Admin → `/admin/products` (các tab `/admin/{products,categories,inventory,users,reports}`), Cashier → `/pos`, Inventory → `/inventory`.
* **Luồng sự kiện chính:**
  1. Người dùng nhập tài khoản và mật khẩu (`POST /api/auth/login`).
  2. Hệ thống kiểm tra rate limit (`loginRateLimiter`), đối chiếu mật khẩu `bcryptjs` và `isActive`.
  3. Frontend lưu `token`, `role`, `username` vào `localStorage` và mở trang tương ứng. Chưa đăng nhập mà mở trang có quyền thì chuyển về `/login`; mở trang của vai trò khác thì chuyển về trang của mình. Đây chỉ là điều hướng giao diện, quyền thật do backend kiểm tra ở từng API.
  4. Mọi người dùng có thể tự đổi mật khẩu (`POST /api/auth/change-password`, tối thiểu 8 ký tự).
  5. Mọi API đều qua `verifyToken` kiểm tra lại `isActive` trong DB; nếu bị khóa hoặc hết hạn (`401`), Frontend tự đăng xuất về màn hình Đăng nhập.
* **Luồng ngoại lệ:**
  * *E1 (Sai thông tin):* HTTP `401`.
  * *E2 (Tài khoản đang bị khóa):* HTTP `403`.
  * *E3 (Thử sai liên tiếp vượt ngưỡng):* HTTP `429`.
  * *E4 (Máy chủ thiếu `JWT_SECRET`/`MONGODB_URI`, hoặc `JWT_SECRET` để giá trị mẫu):* Server không khởi động. Đã sửa ở lỗi 7, #10.

---

### UC03: Quản lý Danh mục, Sản phẩm & Tem mã vạch
* **Tác nhân chính:** Admin *(Cashier và Inventory được xem danh sách sản phẩm)*.
* **Tiền điều kiện:** Đã đăng nhập quyền `Admin` khi tạo/sửa danh mục hoặc sản phẩm.
* **Hậu điều kiện:** Danh mục/sản phẩm lưu hợp lệ với `name` không trùng (không phân biệt hoa/thường), `nameNormalized` không dấu, `barcode` duy nhất (tự sinh EAN-13 hợp lệ nếu bỏ trống) và `minStock` (mặc định `10`).
* **Luồng sự kiện chính:**
  1. Admin tạo danh mục mới (`POST /api/categories`), thêm/sửa/ẩn-hiện sản phẩm (`POST /api/products`, `PUT /api/products/:id`).
  2. Admin có thể tìm sản phẩm theo tên tiếng Việt không dấu và lọc theo danh mục.
  3. Admin bấm **Tem mã vạch** trên từng sản phẩm để hiển thị và in tem EAN-13 qua `jsbarcode` + `react-to-print`.
* **Luồng ngoại lệ:**
  * *E1 (Trùng tên danh mục, tên sản phẩm hoặc mã vạch):* Trả về HTTP `409`.
  * *E2 (Tên < 2 ký tự hoặc giá bán âm):* Trả về HTTP `400`.

---

### UC04: Nhập kho theo lô & Cảnh báo FEFO
* **Tác nhân chính:** Inventory *(thao tác nhập kho)*; Admin *(chỉ xem giám sát)*.
* **Tiền điều kiện:** Sản phẩm đã tồn tại; người thực hiện nhập là `Inventory`.
* **Hậu điều kiện:** Lô hàng mới lưu vào `Inventory`, ghi 1 dòng `IMPORT` vào `InventoryLog`. Nếu sản phẩm đang có `RestockRequest` `PENDING` và **số lượng nhập ≥ số lượng đề xuất** thì đề xuất tự chuyển sang `FULFILLED` (gắn lô vừa nhập); nhập thiếu thì đề xuất vẫn `PENDING`. Cả ba bước chạy trong một transaction. *(Lỗi 5, #22, đã sửa theo phương án (a).)*
* **Luồng sự kiện chính:**
  1. Kiểm kho bấm **Nhập kho theo lô** (`POST /api/inventory/import`), nhập sản phẩm, mã lô, số lượng (`> 0`), giá vốn (`>= 0`), hạn sử dụng (tùy chọn).
  2. Hệ thống kiểm tra hạn sử dụng không nằm trong quá khứ, lưu lô hàng và ghi thẻ kho.
  3. Kiểm kho và Admin xem danh sách lô sắp/đã hết hạn (`GET /api/inventory/fefo?days=7|30|90`) tô màu phân biệt lô đã hết hạn (đỏ) và sắp hết hạn `<= 7` ngày (vàng).
* **Luồng ngoại lệ:**
  * *E1 (Admin hoặc Cashier gọi API nhập kho):* Trả về HTTP `403`.
  * *E2 (Hạn sử dụng trong quá khứ):* Trả về HTTP `400`.
  * *E3 (Mã lô đã tồn tại trong cùng sản phẩm, kể cả khác khoảng trắng):* Trả về HTTP `409`. Mã lô trùng ở sản phẩm khác vẫn được phép. Đã sửa ở lỗi 3, #8.

---

### UC05: Bán hàng tại quầy POS *(Core Transaction)*
* **Tác nhân chính:** Cashier.
* **Tác nhân phụ:** VietQR / Hệ thống Sandbox QR, System.
* **Tiền điều kiện:** Thu ngân đã đăng nhập; các sản phẩm trong giỏ còn đủ tồn khả dụng (chưa hết hạn).
* **Hậu điều kiện:**
  * Sinh số hóa đơn tuần tự `HD-YYYYMMDD-0001` (theo `UTC+7`) qua collection `counters` ngay trong Transaction.
  * Tạo `Order` (`COMPLETED`) và `OrderDetail` kèm `allocations` từng lô đã trừ FEFO.
  * Với `BANKING`/`MOMO` Sandbox: phiên `PaymentSession` chuyển `PAID` → `CONSUMED`.
* **Luồng sự kiện chính:**
  1. *(`UC05a`)* Thu ngân tìm sản phẩm theo tên không dấu, lọc danh mục hoặc bấm **Quét mã** (`F2`) quét barcode bằng camera.
  2. Thu ngân thêm món vào giỏ (chặn vượt tồn khả dụng; thẻ hết hàng bị khóa), điều chỉnh số lượng.
  3. *(`UC05b`)* Chọn phương thức thanh toán:
     * **Tiền mặt (`CASH`):** Nhập hoặc chọn nhanh mệnh giá khách đưa, tính tiền thối (`changeAmount`); khóa nút Thanh toán nếu chưa đủ tiền.
     * **Ngân hàng (`BANKING`):** Chọn **QR Sandbox** (tạo phiên + quét ĐT mô phỏng xác nhận OTP) hoặc **VietQR thật** (xác nhận đã nhận tiền kèm `paymentRef`).
     * **Ví MoMo (`MOMO`):** Tạo phiên `PaymentSession` + QR Sandbox qua IP LAN để khách quét xác nhận trên `/momo-sandbox`; POS tự nhận trạng thái `PAID` và hoàn tất đơn.
  4. Backend chạy Transaction ACID: xác minh giá bán từ DB, trừ lô theo FEFO (lô có HSD gần nhất trước, bỏ qua lô đã hết hạn), tạo số `HD-YYYYMMDD-0001`, lưu `Order` & `OrderDetail`.
  5. *(`UC05c`)* Thu ngân bấm **In Hóa Đơn** (hoặc vào **Đơn của tôi** `UC05d` chọn ngày `GET /api/orders?mine=true&date=...` và bấm **In lại**) để in hóa đơn nhiệt 80mm.
* **Luồng ngoại lệ:**
  * *E1 (Tồn khả dụng không đủ hoặc sản phẩm hết hạn):* Rollback toàn bộ Transaction, báo rõ món thiếu và số tồn khả dụng.
  * *E2 (Bấm đúp Thanh toán):* Frontend khóa nút gửi; Backend dùng `idempotencyKey` trả về đúng đơn đã tạo (`200`).
  * *E3 (Giao dịch Sandbox chưa trả tiền hoặc đã `CONSUMED`):* Chặn tạo đơn (`400`).
  * *E4 (Vai trò khác `Cashier` tạo đơn hoặc phiên thanh toán):* HTTP `403`. Đã sửa ở lỗi 1, #6.
  * *E5 (Lỗi máy chủ/DB giữa chừng):* HTTP `500`, rollback toàn bộ, không trừ kho.

---

### UC06: Báo cáo doanh thu ngày, Lãi gộp & Chi tiết hóa đơn
* **Tác nhân chính:** Admin *(xem toàn bộ báo cáo)*; Cashier *(chỉ xem đơn của chính mình)*.
* **Luồng sự kiện chính:**
  1. Admin mở tab **Báo cáo**, chọn ngày (`GET /api/orders/daily?date=YYYY-MM-DD`).
  2. Hệ thống tính theo múi giờ `UTC+7`: tổng doanh thu (`COMPLETED`), lợi nhuận gộp (`doanh thu - Σ(allocations.quantity * allocations.costPrice)`), thống kê theo phương thức thanh toán, top 5 sản phẩm bán chạy và thống kê đơn hủy.
  3. Khi xem chi tiết 1 đơn (`GET /api/orders/:id`), Admin xem mọi đơn; Cashier chỉ xem đơn của mình.
* **Luồng ngoại lệ:** Cashier/Inventory truy cập `/api/orders/daily` hoặc Cashier xem đơn của thu ngân khác → HTTP `403`.

---

### UC07: Hủy hóa đơn & Hoàn kho đúng lô
* **Tác nhân chính:** Admin.
* **Tiền điều kiện:** Đơn đang ở trạng thái `COMPLETED`.
* **Hậu điều kiện:** Đơn chuyển `CANCELLED`, ghi nhận `cancelReason`, `cancelledBy`, `cancelledAt`, hoàn đúng số lượng về từng `batchId` trong `allocations`.
* **Luồng sự kiện chính:**
  1. Admin mở chi tiết hóa đơn, bấm **Hủy hóa đơn** và nhập lý do (`POST /api/orders/:id/cancel`).
  2. Hệ thống chạy Transaction cập nhật có điều kiện `{ _id: id, status: 'COMPLETED' }` và hoàn tồn đúng lô.
* **Luồng ngoại lệ:**
  * *E1 (Thiếu lý do hủy):* HTTP `400`.
  * *E2 (Đơn đã hủy trước đó):* Abort transaction (`400`), chặn hoàn kho 2 lần.

---

### UC08: Kiểm kê tồn, Xuất hủy & Thẻ kho
* **Tác nhân chính:** Inventory *(thực hiện)*; Admin *(chỉ xem nhật ký)*.
* **Luồng sự kiện chính:**
  1. **Kiểm kê điều chỉnh tồn (`POST /api/inventory/batches/:id/adjust`):** Kiểm kho nhập số lượng thực tế (`>= 0`) và lý do chênh lệch (`>= 3` ký tự); hệ thống cập nhật lô và ghi log `ADJUST`.
  2. **Xuất hủy lô hàng (`POST /api/inventory/batches/:id/dispose`):** Kiểm kho chọn lô hết hạn hoặc hư hỏng, nhập số lượng xuất hủy và lý do (`>= 3` ký tự); hệ thống giảm tồn và ghi log `DISPOSE`.
  3. **Thẻ kho (`GET /api/inventory/logs`):** Tra cứu toàn bộ lịch sử biến động (`IMPORT`, `ADJUST`, `DISPOSE`), số lượng trước/sau và nhân viên thực hiện.
* **Ràng buộc:** Kiểm kê và xuất hủy cập nhật theo chênh lệch trong cùng transaction với thẻ kho, nên không ghi đè phần đã bán nếu có đơn bán xen giữa (đã sửa ở lỗi 4, #9). Xuất hủy quá số còn lại trả `400`.
  > **Lỗi đã biết (lỗi 6, #23):** bán hàng và hủy đơn chưa ghi dòng thẻ kho, nên thẻ kho chưa phản ánh đủ biến động. Hủy đơn hiện cộng lại vào lô gốc kể cả lô đã hết hạn/xuất hủy. Nhóm quyết định **không sửa** trong phạm vi đồ án, xem mục 5.

---

### UC09: Cảnh báo tồn thấp & Định mức `minStock`
* **Tác nhân chính:** Inventory *(đặt định mức & xử lý)*; Admin *(giám sát)*.
* **Luồng sự kiện chính:**
  1. Hệ thống tổng hợp tồn khả dụng chưa hết hạn của từng sản phẩm đang bán và lọc các sản phẩm có `stock <= minStock` (`GET /api/inventory/low-stock`).
  2. Màn hình Kiểm kho hiển thị banner cảnh báo đỏ/vàng nổi bật ở đầu trang, phân mức `Hết hàng` (`stock = 0`) hoặc `Chạm ngưỡng`, kèm nút **Nhập thêm**.
  3. Kiểm kho có thể cập nhật `minStock` cho từng sản phẩm (`PATCH /api/inventory/products/:productId/min-stock`).

---

### UC10: Đề xuất nhập hàng từ Quầy đến Kiểm kho
* **Tác nhân chính:** Cashier *(gửi đề xuất)*, Inventory *(xử lý)*, Admin *(theo dõi KPI)*.
* **Hậu điều kiện:** Tạo cầu nối khép kín từ thiếu hàng tại quầy → nhập kho → cập nhật sẵn sàng bán lại và đo thời gian đáp ứng trung bình.
* **Luồng sự kiện chính:**
  1. Tại màn hình POS, với sản phẩm có `stock <= minStock`, Thu ngân bấm **Báo nhập** (`POST /api/restock-requests`), nhập số lượng đề xuất và ghi chú.
  2. Màn hình Kiểm kho hiển thị thông báo ở tab **Đề xuất từ Quầy** kèm badge đếm yêu cầu `PENDING`.
  3. Kiểm kho chọn **Nhập hàng ngay** (`POST /api/restock-requests/:id/fulfill` tạo lô + log `IMPORT`, chuyển trạng thái `FULFILLED` kèm mã lô) hoặc **Từ chối** kèm lý do (`POST /api/restock-requests/:id/reject`).
  4. Thu ngân xem phản hồi trong **Đề xuất kho** và làm mới tồn để bán tiếp; Admin theo dõi số lượng `Chờ xử lý / Đã đáp ứng / Từ chối` và thời gian xử lý trung bình (`GET /api/restock-requests/summary`).
* **Luồng ngoại lệ:**
  * *E1 (Sản phẩm đang có đề xuất `PENDING`):* Chặn gửi trùng (`409`), trên POS hiển thị nhãn `Đã báo kho`.
  * *E2 (Sai vai trò):* Chỉ `Cashier` được tạo đề xuất (`403` với vai trò khác); chỉ `Inventory` được xử lý/từ chối (`403` với vai trò khác).
  * *E3 (Xử lý/từ chối cùng một đề xuất hai lần hoặc đồng thời):* Chỉ một thao tác thành công; chỉ tạo một lô và một dòng thẻ kho. Thao tác sau nhận `400`. Đã sửa ở lỗi 2, #7.
  * *E4 (Mã lô khi "Nhập hàng ngay" đã tồn tại):* HTTP `409`, đề xuất vẫn `PENDING`.

---

## 5. Lỗi đã biết và quyết định

Hai lỗi dưới đây phải đổi luồng nghiệp vụ mới sửa được, nên chỉ xử lý sau khi nhóm quyết định. Chi tiết: [ADR 0005](adr/0005-tam-giu-loi-5-6.md); kết quả rà soát đầy đủ: [AUDIT.md](AUDIT.md).

| Lỗi | Ảnh hưởng UC | Phương án (a) | Phương án (b) | Trạng thái |
|---|---|---|---|---|
| Lỗi 5 (#22): nhập lô tự đóng mọi đề xuất `PENDING` của sản phẩm, bất kể số lượng | UC04, UC10 (KPI thời gian đáp ứng) | Chỉ tự đóng khi số lượng nhập ≥ số lượng đề xuất | Không tự đóng; chỉ nhắc, phải bấm "Nhập hàng ngay" | **Đã chọn (a), đã sửa** |
| Lỗi 6 (#23): thẻ kho thiếu dòng BÁN / HOÀN; hủy đơn cộng vào lô đã hết hạn/xuất hủy | UC07, UC08 | Vẫn cho hủy: hoàn về lô gốc rồi tự ghi xuất hủy, tồn khả dụng không tăng | Chặn hủy đơn đó | **Không sửa**: chấp nhận là giới hạn đã biết |

## 6. Phạm vi Ngoài & Hướng phát triển Tương lai (Out of Scope)

1. Quản lý ca làm việc (mở ca, chốt két tiền mặt cuối ca, bàn giao ca).
2. Quản lý nhà cung cấp (`Supplier`) và phiếu nhập kho nhiều dòng sản phẩm.
3. Khách hàng thành viên, tích điểm và chương trình khuyến mãi / chiết khấu theo hóa đơn.
4. Trả / đổi hàng một phần sau bán hàng.
5. Webhook ngân hàng / ví điện tử thật tự động đối soát giao dịch và xuất hóa đơn điện tử theo quy định thuế.
