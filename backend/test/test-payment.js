import 'dotenv/config';
import mongoose from 'mongoose';

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:5000/api';

const post = (path, headers, body) =>
  fetch(`${BASE_URL}${path}`, { method: 'POST', headers, body: JSON.stringify(body) });

const runPaymentTests = async () => {
  let createdProductId = null;
  const createdSessionRefs = [];
  const createdOrderIds = [];

  try {
    console.log('======================================================================');
    console.log('   KIỂM THỬ: THANH TOÁN MOMO & BANKING SANDBOX');
    console.log('======================================================================\n');

    const loginRes = await post('/auth/login', { 'Content-Type': 'application/json' }, {
      username: 'admin',
      password: '123',
    });
    const loginData = await loginRes.json();
    if (!loginRes.ok || !loginData.token) {
      console.log('Kết quả: ✖ [THẤT BẠI] Không thể đăng nhập Admin');
      process.exitCode = 1;
      return;
    }
    const headers = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${loginData.token}`,
    };
    const publicHeaders = { 'Content-Type': 'application/json' };

    let invLoginRes = await post('/auth/login', publicHeaders, {
      username: 'inventory',
      password: '12345678',
    });
    if (!invLoginRes.ok) {
      await post('/auth/register', headers, {
        username: 'inventory',
        password: '12345678',
        role: 'Inventory',
      });
      invLoginRes = await post('/auth/login', publicHeaders, {
        username: 'inventory',
        password: '12345678',
      });
    }
    const invLoginData = await invLoginRes.json();
    if (!invLoginRes.ok || !invLoginData.token) {
      console.log('Kết quả: ✖ [THẤT BẠI] Không thể đăng nhập tài khoản Kiểm kho');
      process.exitCode = 1;
      return;
    }
    const inventoryHeaders = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${invLoginData.token}`,
    };

    const categoriesRes = await fetch(`${BASE_URL}/categories`, { headers });
    const categoryId = (await categoriesRes.json()).data?.[0]?._id;
    const productRes = await post('/products', headers, {
      name: `[TEST] Sản phẩm Sandbox ${Date.now()}`,
      retailPrice: 20000,
      categoryId,
    });
    const productData = await productRes.json();
    if (productRes.status !== 201) {
      console.log('Kết quả: ✖ [THẤT BẠI] Không tạo được sản phẩm thử', productData);
      process.exitCode = 1;
      return;
    }
    const productId = productData.data._id;
    createdProductId = productId;

    const importRes = await post('/inventory/import', inventoryHeaders, {
      productId,
      batchCode: `TESTSB_${Date.now()}`,
      quantity: 20,
      costPrice: 8000,
      expirationDate: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000).toISOString(),
    });
    if (importRes.status !== 201) {
      console.log('Kết quả: ✖ [THẤT BẠI] Không nhập được kho thử');
      process.exitCode = 1;
      return;
    }

    console.log('>>> Bước 1: Tạo phiên MoMo cho đơn 2 sản phẩm (40.000đ)...');
    const items = [{ productId, quantity: 2 }];
    const sessionRes = await post('/payments/momo-sandbox', headers, { items });
    const sessionData = await sessionRes.json();
    if (sessionRes.status !== 201 || sessionData.data.amount !== 40000 || sessionData.data.status !== 'PENDING') {
      console.log('Kết quả: ✖ [THẤT BẠI] Tạo phiên MoMo lỗi', sessionData);
      process.exitCode = 1;
      return;
    }
    const ref = sessionData.data.ref;
    createdSessionRefs.push(ref);
    console.log(`Kết quả: ✔ [ĐẠT] Server tự tính số tiền 40.000đ, mã giao dịch ${ref}, trạng thái PENDING`);

    console.log('>>> Bước 2: Tạo đơn MOMO khi khách CHƯA thanh toán (kỳ vọng bị chặn)...');
    const earlyOrderRes = await post('/orders', headers, {
      paymentMethod: 'MOMO',
      paymentRef: ref,
      idempotencyKey: `momo-early-${Date.now()}`,
      items,
    });
    if (earlyOrderRes.status !== 400) {
      console.log(`Kết quả: ✖ [THẤT BẠI] Server cho tạo đơn khi chưa thanh toán (HTTP ${earlyOrderRes.status})`);
      process.exitCode = 1;
      return;
    }
    console.log('Kết quả: ✔ [ĐẠT] Server chặn đơn MoMo khi khách chưa xác nhận (HTTP 400)');

    console.log('>>> Bước 3: Trang sandbox (công khai) đọc thông tin giao dịch...');
    const sandboxInfoRes = await fetch(`${BASE_URL}/payments/sandbox/${ref}`);
    const sandboxInfo = await sandboxInfoRes.json();
    if (sandboxInfoRes.status !== 200 || sandboxInfo.data.amount !== 40000) {
      console.log('Kết quả: ✖ [THẤT BẠI] Sandbox không đọc được giao dịch', sandboxInfo);
      process.exitCode = 1;
      return;
    }
    console.log('Kết quả: ✔ [ĐẠT] Sandbox đọc được số tiền và người nhận');

    console.log('>>> Bước 4: Khách nhập sai OTP và mô phỏng số dư không đủ...');
    const wrongOtpRes = await post(`/payments/sandbox/${ref}/pay`, publicHeaders, { otp: '000000' });
    const lowBalanceRes = await post(`/payments/sandbox/${ref}/pay`, publicHeaders, {
      otp: '123456',
      simulate: 'INSUFFICIENT_BALANCE',
    });
    const stillPending = await (await fetch(`${BASE_URL}/payments/momo-sandbox/${ref}`, { headers })).json();
    if (wrongOtpRes.status !== 400 || lowBalanceRes.status !== 400 || stillPending.data.status !== 'PENDING') {
      console.log('Kết quả: ✖ [THẤT BẠI] Xử lý lỗi OTP/số dư chưa đúng');
      process.exitCode = 1;
      return;
    }
    console.log('Kết quả: ✔ [ĐẠT] Sai OTP và số dư không đủ đều bị từ chối, giao dịch vẫn PENDING');

    console.log('>>> Bước 5: Khách nhập đúng OTP và thanh toán...');
    const payRes = await post(`/payments/sandbox/${ref}/pay`, publicHeaders, { otp: '123456' });
    const payData = await payRes.json();
    if (payRes.status !== 200 || payData.data.status !== 'PAID') {
      console.log('Kết quả: ✖ [THẤT BẠI] Thanh toán sandbox lỗi', payData);
      process.exitCode = 1;
      return;
    }
    const paidStatus = await (await fetch(`${BASE_URL}/payments/momo-sandbox/${ref}`, { headers })).json();
    if (paidStatus.data.status !== 'PAID') {
      console.log('Kết quả: ✖ [THẤT BẠI] POS không thấy trạng thái PAID');
      process.exitCode = 1;
      return;
    }
    console.log(`Kết quả: ✔ [ĐẠT] Thanh toán thành công (mã GD ${payData.data.transId}), POS thấy trạng thái PAID`);

    console.log('>>> Bước 6: Tạo đơn với số tiền không khớp phiên (thêm 1 sản phẩm)...');
    const mismatchRes = await post('/orders', headers, {
      paymentMethod: 'MOMO',
      paymentRef: ref,
      idempotencyKey: `momo-mismatch-${Date.now()}`,
      items: [{ productId, quantity: 3 }],
    });
    if (mismatchRes.status !== 400) {
      console.log(`Kết quả: ✖ [THẤT BẠI] Không chặn số tiền lệch (HTTP ${mismatchRes.status})`);
      process.exitCode = 1;
      return;
    }
    console.log('Kết quả: ✔ [ĐẠT] Đơn có số tiền lệch phiên bị chặn (HTTP 400)');

    console.log('>>> Bước 7: Tạo đơn đúng phiên đã thanh toán...');
    const orderRes = await post('/orders', headers, {
      paymentMethod: 'MOMO',
      paymentRef: ref,
      idempotencyKey: `momo-ok-${Date.now()}`,
      items,
    });
    const orderData = await orderRes.json();
    if (orderRes.status !== 201 || orderData.data.order.paymentRef !== ref) {
      console.log('Kết quả: ✖ [THẤT BẠI] Không tạo được đơn MOMO', orderData);
      process.exitCode = 1;
      return;
    }
    createdOrderIds.push(orderData.data.order._id);
    console.log(`Kết quả: ✔ [ĐẠT] Tạo đơn MOMO thành công, paymentRef=${orderData.data.order.paymentRef}`);

    console.log('>>> Bước 8: Dùng lại cùng giao dịch cho một đơn khác (kỳ vọng bị chặn)...');
    const reuseRes = await post('/orders', headers, {
      paymentMethod: 'MOMO',
      paymentRef: ref,
      idempotencyKey: `momo-reuse-${Date.now()}`,
      items,
    });
    if (reuseRes.status !== 400) {
      console.log(`Kết quả: ✖ [THẤT BẠI] Giao dịch bị dùng lại (HTTP ${reuseRes.status})`);
      process.exitCode = 1;
      return;
    }
    const consumed = await (await fetch(`${BASE_URL}/payments/momo-sandbox/${ref}`, { headers })).json();
    console.log(`Kết quả: ✔ [ĐẠT] Giao dịch đã dùng không thể tái sử dụng (trạng thái: ${consumed.data.status})`);

    console.log('>>> Bước 9: Khách từ chối giao dịch khác...');
    const declineSessionRes = await post('/payments/momo-sandbox', headers, { items });
    const declineRef = (await declineSessionRes.json()).data.ref;
    createdSessionRefs.push(declineRef);
    const declineRes = await post(`/payments/sandbox/${declineRef}/decline`, publicHeaders, {});
    const afterDecline = await (await fetch(`${BASE_URL}/payments/momo-sandbox/${declineRef}`, { headers })).json();
    if (declineRes.status !== 200 || afterDecline.data.status !== 'CANCELLED') {
      console.log('Kết quả: ✖ [THẤT BẠI] Từ chối giao dịch lỗi');
      process.exitCode = 1;
      return;
    }
    const payAfterDecline = await post(`/payments/sandbox/${declineRef}/pay`, publicHeaders, { otp: '123456' });
    if (payAfterDecline.status !== 400) {
      console.log('Kết quả: ✖ [THẤT BẠI] Vẫn thanh toán được giao dịch đã từ chối');
      process.exitCode = 1;
      return;
    }
    console.log('Kết quả: ✔ [ĐẠT] Giao dịch bị từ chối không thể thanh toán lại');

    console.log('>>> Bước 10: Tạo phiên BANKING Sandbox, thanh toán và hoàn tất đơn...');
    const bankSessionRes = await post('/payments/momo-sandbox', headers, { method: 'BANKING', items });
    const bankSessionData = await bankSessionRes.json();
    const bankRef = bankSessionData.data?.ref;
    if (bankSessionRes.status !== 201 || !bankRef?.startsWith('BANK') || !bankSessionData.data?.lanIp) {
      console.log('Kết quả: ✖ [THẤT BẠI] Không tạo được phiên BANKING Sandbox hoặc thiếu lanIp', bankSessionData);
      process.exitCode = 1;
      return;
    }
    createdSessionRefs.push(bankRef);
    const bankPayRes = await post(`/payments/sandbox/${bankRef}/pay`, publicHeaders, { otp: '123456' });
    if (bankPayRes.status !== 200) {
      console.log('Kết quả: ✖ [THẤT BẠI] Thanh toán BANKING Sandbox lỗi');
      process.exitCode = 1;
      return;
    }
    const bankOrderRes = await post('/orders', headers, {
      paymentMethod: 'BANKING',
      paymentRef: bankRef,
      idempotencyKey: `bank-ok-${Date.now()}`,
      items,
    });
    const bankOrderData = await bankOrderRes.json();
    if (bankOrderRes.status !== 201 || bankOrderData.data.order.paymentRef !== bankRef) {
      console.log('Kết quả: ✖ [THẤT BẠI] Tạo đơn BANKING Sandbox lỗi', bankOrderData);
      process.exitCode = 1;
      return;
    }
    createdOrderIds.push(bankOrderData.data.order._id);
    console.log(`Kết quả: ✔ [ĐẠT] BANKING Sandbox thành công (ref=${bankRef}, lanIp=${bankSessionData.data.lanIp})`);

    console.log('\n======================================================================');
    console.log('   TẤT CẢ CÁC BƯỚC KIỂM THỬ MOMO & BANKING SANDBOX ĐỀU THÀNH CÔNG!');
    console.log('======================================================================');
  } catch (error) {
    console.error('\n[LỖI HỆ THỐNG] Quá trình kiểm thử bị gián đoạn:', error.message);
    process.exitCode = 1;
  } finally {
    try {
      await mongoose.connect(process.env.MONGODB_URI);
      const db = mongoose.connection.db;
      if (createdOrderIds.length > 0) {
        const oIds = createdOrderIds.map((id) => new mongoose.Types.ObjectId(id));
        await db.collection('orderdetails').deleteMany({ orderId: { $in: oIds } });
        await db.collection('orders').deleteMany({ _id: { $in: oIds } });
      }
      if (createdSessionRefs.length > 0) {
        await db.collection('paymentsessions').deleteMany({ ref: { $in: createdSessionRefs } });
      }
      if (createdProductId) {
        const pId = new mongoose.Types.ObjectId(createdProductId);
        await db.collection('inventorylogs').deleteMany({ productId: pId });
        await db.collection('inventories').deleteMany({ productId: pId });
        await db.collection('products').deleteOne({ _id: pId });
      }
      await mongoose.disconnect();
    } catch {}
  }
};

runPaymentTests();
