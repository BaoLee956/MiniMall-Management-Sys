import 'dotenv/config';
import mongoose from 'mongoose';

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:5000/api';

const post = (path, headers, body) =>
  fetch(`${BASE_URL}${path}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });

const runRestockTests = async () => {
  let createdProductId = null;

  try {
    console.log('======================================================================');
    console.log('   KIỂM THỬ LUỒNG ÁNH XẠ 3 ACTOR: THU NGÂN -> KIỂM KHO -> ADMIN');
    console.log('======================================================================\n');

    const jsonHeaders = { 'Content-Type': 'application/json' };
    const [adminLoginRes, cashierLoginRes, invLoginRes] = await Promise.all([
      post('/auth/login', jsonHeaders, { username: 'admin', password: '123' }),
      post('/auth/login', jsonHeaders, { username: 'cashier', password: '12345678' }),
      post('/auth/login', jsonHeaders, { username: 'inventory', password: '12345678' }),
    ]);

    const [adminLogin, cashierLogin, invLogin] = await Promise.all([
      adminLoginRes.json(),
      cashierLoginRes.json(),
      invLoginRes.json(),
    ]);

    if (!adminLogin.token || !cashierLogin.token || !invLogin.token) {
      console.log('Kết quả: ✖ [THẤT BẠI] Không thể đăng nhập đủ 3 tài khoản (admin/cashier/inventory)');
      process.exitCode = 1;
      return;
    }

    const adminHeaders = { 'Content-Type': 'application/json', Authorization: `Bearer ${adminLogin.token}` };
    const cashierHeaders = { 'Content-Type': 'application/json', Authorization: `Bearer ${cashierLogin.token}` };
    const invHeaders = { 'Content-Type': 'application/json', Authorization: `Bearer ${invLogin.token}` };

    const catRes = await fetch(`${BASE_URL}/categories`, { headers: adminHeaders });
    const categoryId = (await catRes.json()).data?.[0]?._id;
    const prodRes = await post('/products', adminHeaders, {
      name: `[TEST] SP De Xuat ${Date.now()}`,
      retailPrice: 15000,
      minStock: 10,
      categoryId,
    });
    const prodData = await prodRes.json();
    if (prodRes.status !== 201) {
      console.log('Kết quả: ✖ [THẤT BẠI] Không tạo được sản phẩm kiểm thử', prodData);
      process.exitCode = 1;
      return;
    }
    createdProductId = prodData.data._id;

    console.log('>>> Bước 1: Kiểm tra chỉ Cashier được gửi đề xuất nhập hàng...');
    const adminCreateTry = await post('/restock-requests', adminHeaders, { productId: createdProductId });
    const invCreateTry = await post('/restock-requests', invHeaders, { productId: createdProductId });
    if (adminCreateTry.status !== 403 || invCreateTry.status !== 403) {
      console.log('Kết quả: ✖ [THẤT BẠI] Không chặn đúng quyền tạo đề xuất', {
        adminStatus: adminCreateTry.status,
        invStatus: invCreateTry.status,
      });
      process.exitCode = 1;
      return;
    }

    const createReqRes = await post('/restock-requests', cashierHeaders, {
      productId: createdProductId,
      requestedQuantity: 25,
      note: 'Khách hỏi tại quầy nhưng hết hàng',
    });
    const createReqData = await createReqRes.json();
    if (createReqRes.status !== 201 || createReqData.data?.status !== 'PENDING') {
      console.log('Kết quả: ✖ [THẤT BẠI] Cashier gửi đề xuất thất bại', createReqData);
      process.exitCode = 1;
      return;
    }
    const reqId1 = createReqData.data._id;
    console.log(`Kết quả: ✔ [ĐẠT] Cashier tạo đề xuất thành công (${reqId1}), trạng thái PENDING`);

    console.log('>>> Bước 2: Kiểm tra chống gửi trùng đề xuất khi đang PENDING...');
    const dupReqRes = await post('/restock-requests', cashierHeaders, { productId: createdProductId });
    if (dupReqRes.status !== 409) {
      console.log(`Kết quả: ✖ [THẤT BẠI] Không chặn đề xuất trùng (HTTP ${dupReqRes.status})`);
      process.exitCode = 1;
      return;
    }
    console.log('Kết quả: ✔ [ĐẠT] Đã chặn gửi trùng đề xuất đang chờ xử lý (HTTP 409)');

    console.log('>>> Bước 3: Kiểm tra Admin & Cashier bị chặn khi cố xử lý nhập đề xuất (403)...');
    const fulfillPayload = {
      batchCode: `DX_${Date.now()}`,
      quantity: 25,
      costPrice: 9000,
      expirationDate: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000).toISOString(),
    };
    const adminFulfillTry = await post(`/restock-requests/${reqId1}/fulfill`, adminHeaders, fulfillPayload);
    const cashierFulfillTry = await post(`/restock-requests/${reqId1}/fulfill`, cashierHeaders, fulfillPayload);
    if (adminFulfillTry.status !== 403 || cashierFulfillTry.status !== 403) {
      console.log('Kết quả: ✖ [THẤT BẠI] Phân quyền xử lý đề xuất bị hở', {
        adminStatus: adminFulfillTry.status,
        cashierStatus: cashierFulfillTry.status,
      });
      process.exitCode = 1;
      return;
    }
    console.log('Kết quả: ✔ [ĐẠT] Chỉ Kiểm kho mới được xử lý nhập đề xuất (Admin/Cashier -> 403)');

    console.log('>>> Bước 4: Kiểm kho xác nhận nhập hàng cho đề xuất & cập nhật tồn POS...');
    const fulfillRes = await post(`/restock-requests/${reqId1}/fulfill`, invHeaders, fulfillPayload);
    const fulfillData = await fulfillRes.json();
    if (
      fulfillRes.status !== 200 ||
      fulfillData.data?.request?.status !== 'FULFILLED' ||
      fulfillData.data?.request?.fulfilledBatchCode !== fulfillPayload.batchCode
    ) {
      console.log('Kết quả: ✖ [THẤT BẠI] Kiểm kho xử lý đề xuất thất bại', fulfillData);
      process.exitCode = 1;
      return;
    }

    const posProdRes = await fetch(
      `${BASE_URL}/products?includeStock=true&barcode=${encodeURIComponent(prodData.data.barcode)}`,
      { headers: cashierHeaders }
    );
    const posStock = (await posProdRes.json()).data?.[0]?.stock;
    if (posStock !== 25) {
      console.log(`Kết quả: ✖ [THẤT BẠI] Tồn kho POS sau nhập đề xuất không khớp: ${posStock}`);
      process.exitCode = 1;
      return;
    }
    console.log('Kết quả: ✔ [ĐẠT] Kiểm kho nhập lô thành công, đề xuất chuyển FULFILLED và POS có sẵn 25 SP');

    console.log('>>> Bước 5: Cashier gửi tiếp đề xuất mới -> Kiểm kho từ chối & Admin xem KPI...');
    const createReq2Res = await post('/restock-requests', cashierHeaders, {
      productId: createdProductId,
      requestedQuantity: 10,
      note: 'Đề xuất kiểm thử từ chối',
    });
    const reqId2 = (await createReq2Res.json()).data?._id;
    const rejectRes = await post(`/restock-requests/${reqId2}/reject`, invHeaders, {
      resolutionNote: 'Nhà cung cấp tạm hết hàng',
    });
    const rejectData = await rejectRes.json();
    if (rejectRes.status !== 200 || rejectData.data?.status !== 'REJECTED') {
      console.log('Kết quả: ✖ [THẤT BẠI] Kiểm kho từ chối đề xuất thất bại', rejectData);
      process.exitCode = 1;
      return;
    }

    const summaryRes = await fetch(`${BASE_URL}/restock-requests/summary`, { headers: adminHeaders });
    const summaryData = await summaryRes.json();
    const cashierSummaryTry = await fetch(`${BASE_URL}/restock-requests/summary`, { headers: cashierHeaders });
    if (
      summaryRes.status !== 200 ||
      cashierSummaryTry.status !== 403 ||
      summaryData.data?.fulfilledCount < 1 ||
      summaryData.data?.rejectedCount < 1
    ) {
      console.log('Kết quả: ✖ [THẤT BẠI] Admin xem thống kê phối hợp lỗi', summaryData);
      process.exitCode = 1;
      return;
    }
    console.log('Kết quả: ✔ [ĐẠT] Kiểm kho từ chối thành công & Admin xem KPI phối hợp chính xác');

    console.log('\n======================================================================');
    console.log('   TẤT CẢ CÁC BƯỚC KIỂM THỬ ÁNH XẠ 3 ACTOR ĐỀU THÀNH CÔNG!');
    console.log('======================================================================');
  } catch (error) {
    console.error('\n[LỖI HỆ THỐNG] Quá trình kiểm thử bị gián đoạn:', error.message);
    process.exitCode = 1;
  } finally {
    try {
      await mongoose.connect(process.env.MONGODB_URI);
      const db = mongoose.connection.db;
      if (createdProductId) {
        const pId = new mongoose.Types.ObjectId(createdProductId);
        await db.collection('restockrequests').deleteMany({ productId: pId });
        await db.collection('inventorylogs').deleteMany({ productId: pId });
        await db.collection('inventories').deleteMany({ productId: pId });
        await db.collection('products').deleteOne({ _id: pId });
      }
      await mongoose.disconnect();
    } catch {}
  }
};

runRestockTests();
