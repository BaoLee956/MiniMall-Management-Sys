const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:5000/api';

const runOrderTests = async () => {
  try {
    console.log('======================================================================');
    console.log('   BẮT ĐẦU KIỂM THỬ: BÁN HÀNG, FEFO, TRANSACTION, IDEMPOTENCY & HỦY ĐƠN');
    console.log('======================================================================\n');

    const loginRes = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: '123' }),
    });
    const loginData = await loginRes.json();
    if (!loginRes.ok || !loginData.token) {
      console.log('Kết quả: ✖ [THẤT BẠI] Không thể đăng nhập Admin');
      return;
    }
    const headers = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${loginData.token}`,
    };

    console.log('>>> Bước 1: Lấy danh sách sản phẩm...');
    const getProductRes = await fetch(`${BASE_URL}/products`, { headers });
    const productData = await getProductRes.json();

    if (!getProductRes.ok || !productData.success || !productData.data || productData.data.length === 0) {
      console.log('Kết quả: ✖ [THẤT BẠI] Không tìm thấy sản phẩm nào trong hệ thống');
      return;
    }

    const targetProduct = productData.data[0];
    const productId = targetProduct._id;
    console.log(`Kết quả: ✔ [ĐẠT] Đã chọn sản phẩm: "${targetProduct.name}"`);

    const checkStockBeforeRes = await fetch(`${BASE_URL}/inventory?productId=${productId}`, { headers });
    const checkStockBeforeData = await checkStockBeforeRes.json();
    const initialStock = checkStockBeforeData.data?.totalStock || 0;

    console.log('>>> Bước 2: Thử nhập lô đã hết hạn (Kỳ vọng bị chặn HTTP 400)...');
    const expiredImportRes = await fetch(`${BASE_URL}/inventory/import`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        productId,
        batchCode: `EXPIRED_${Date.now()}`,
        quantity: 5,
        costPrice: 5000,
        expirationDate: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
      }),
    });
    if (expiredImportRes.status === 400) {
      console.log('Kết quả: ✔ [ĐẠT] Đã chặn nhập kho hàng hết hạn (HTTP 400)');
    } else {
      console.log(`Kết quả: ✖ [THẤT BẠI] Không chặn được hàng hết hạn (HTTP ${expiredImportRes.status})`);
      return;
    }

    console.log('>>> Bước 3: Nhập thêm 10 sản phẩm hợp lệ vào kho...');
    const batchCode = `LOKHO_${Date.now()}`;
    const importRes = await fetch(`${BASE_URL}/inventory/import`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        productId,
        batchCode,
        quantity: 10,
        costPrice: 5000,
        expirationDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      }),
    });
    const importData = await importRes.json();
    if (importRes.status !== 201) {
      console.log('Kết quả: ✖ [THẤT BẠI] Nhập kho thất bại', importData);
      return;
    }
    console.log(`Kết quả: ✔ [ĐẠT] Nhập kho thành công 10 sản phẩm (Lô: ${batchCode})`);

    const expectedStockAfterImport = initialStock + 10;

    console.log('>>> Bước 4: Tạo hóa đơn mua 3 sản phẩm kèm idempotencyKey và paymentRef...');
    const idempotencyKey = `test-idem-${Date.now()}`;
    const paymentRef = `MINIPOS${idempotencyKey.slice(0, 6)}`;
    const orderPayload = {
      paymentMethod: 'BANKING',
      idempotencyKey,
      paymentRef,
      items: [{ productId, quantity: 3 }],
    };

    const orderRes = await fetch(`${BASE_URL}/orders`, {
      method: 'POST',
      headers,
      body: JSON.stringify(orderPayload),
    });
    const orderData = await orderRes.json();
    if (orderRes.status !== 201 || !orderData.success || orderData.data.order.paymentRef !== paymentRef) {
      console.log('Kết quả: ✖ [THẤT BẠI] Tạo đơn thất bại hoặc thiếu paymentRef', orderData);
      return;
    }
    const createdOrderId = orderData.data.order._id;
    console.log(`Kết quả: ✔ [ĐẠT] Tạo đơn thành công (${createdOrderId}), paymentRef=${orderData.data.order.paymentRef}`);

    const legacyMethodRes = await fetch(`${BASE_URL}/orders`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ paymentMethod: 'CARD', items: [{ productId, quantity: 1 }] }),
    });
    if (legacyMethodRes.status !== 400) {
      console.log(`Kết quả: ✖ [THẤT BẠI] Không chặn phương thức CARD (HTTP ${legacyMethodRes.status})`);
      return;
    }
    console.log('Kết quả: ✔ [ĐẠT] Đã chặn phương thức CARD/TRANSFER không còn hỗ trợ (HTTP 400)');

    const cashLowRes = await fetch(`${BASE_URL}/orders`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        paymentMethod: 'CASH',
        amountReceived: 1,
        items: [{ productId, quantity: 1 }],
      }),
    });
    if (cashLowRes.status !== 400 && targetProduct.retailPrice > 1) {
      console.log(`Kết quả: ✖ [THẤT BẠI] Không chặn khách đưa thiếu tiền (HTTP ${cashLowRes.status})`);
      return;
    }

    const paidAmount = Math.max(targetProduct.retailPrice + 15000, 100000);
    const cashOrderRes = await fetch(`${BASE_URL}/orders`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        paymentMethod: 'CASH',
        amountReceived: paidAmount,
        items: [{ productId, quantity: 1 }],
      }),
    });
    const cashOrderData = await cashOrderRes.json();
    const expectedChange = paidAmount - targetProduct.retailPrice;
    if (
      cashOrderRes.status === 201 &&
      cashOrderData.data.order.amountReceived === paidAmount &&
      cashOrderData.data.order.changeAmount === expectedChange
    ) {
      console.log(`Kết quả: ✔ [ĐẠT] Tính tiền thối chính xác (${expectedChange} VNĐ)`);
      await fetch(`${BASE_URL}/orders/${cashOrderData.data.order._id}/cancel`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ cancelReason: 'Hoàn tác sau kiểm thử tiền mặt' }),
      });
    } else {
      console.log('Kết quả: ✖ [THẤT BẠI] Lỗi lưu amountReceived/changeAmount', cashOrderData);
      return;
    }

    console.log('>>> Bước 5: Gửi lại cùng idempotencyKey để kiểm tra chống bấm đúp...');
    const duplicateRes = await fetch(`${BASE_URL}/orders`, {
      method: 'POST',
      headers,
      body: JSON.stringify(orderPayload),
    });
    const duplicateData = await duplicateRes.json();
    if (duplicateRes.status === 200 && duplicateData.data.order._id === createdOrderId) {
      console.log('Kết quả: ✔ [ĐẠT] Không tạo đơn trùng khi gửi cùng idempotencyKey (HTTP 200)');
    } else {
      console.log('Kết quả: ✖ [THẤT BẠI] Chống bấm đúp thất bại');
      return;
    }

    console.log('>>> Bước 6: Kiểm tra tồn kho sau mua...');
    const stockAfterBuyRes = await fetch(`${BASE_URL}/inventory?productId=${productId}`, { headers });
    const stockAfterBuy = (await stockAfterBuyRes.json()).data?.totalStock;
    if (stockAfterBuy !== expectedStockAfterImport - 3) {
      console.log(`Kết quả: ✖ [THẤT BẠI] Sai tồn kho: ${stockAfterBuy} vs ${expectedStockAfterImport - 3}`);
      return;
    }
    console.log(`Kết quả: ✔ [ĐẠT] Tồn kho trừ chính xác còn ${stockAfterBuy}`);

    console.log('>>> Bước 7: Kiểm tra hủy đơn & hoàn kho đúng lô + chặn hủy 2 lần...');
    const cancelRes = await fetch(`${BASE_URL}/orders/${createdOrderId}/cancel`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ cancelReason: 'Khách đổi ý khi kiểm thử' }),
    });
    if (cancelRes.status !== 200) {
      console.log('Kết quả: ✖ [THẤT BẠI] Hủy đơn thất bại', await cancelRes.json());
      return;
    }
    const secondCancelRes = await fetch(`${BASE_URL}/orders/${createdOrderId}/cancel`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ cancelReason: 'Hủy lần 2' }),
    });
    if (secondCancelRes.status !== 400) {
      console.log('Kết quả: ✖ [THẤT BẠI] Không chặn được hủy đơn lần 2');
      return;
    }
    const stockAfterCancelRes = await fetch(`${BASE_URL}/inventory?productId=${productId}`, { headers });
    const stockAfterCancel = (await stockAfterCancelRes.json()).data?.totalStock;
    if (stockAfterCancel === expectedStockAfterImport) {
      console.log(`Kết quả: ✔ [ĐẠT] Hủy đơn hoàn kho chính xác về ${stockAfterCancel} và đã chặn hủy lần 2`);
    } else {
      console.log(`Kết quả: ✖ [THẤT BẠI] Tồn kho sau hủy không khớp: ${stockAfterCancel}`);
      return;
    }

    console.log('>>> Bước 8: Kiểm tra Rollback khi đặt vượt tồn kho...');
    const overflowRes = await fetch(`${BASE_URL}/orders`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        paymentMethod: 'CASH',
        items: [{ productId, quantity: expectedStockAfterImport + 100 }],
      }),
    });
    if (overflowRes.status === 400) {
      console.log('Kết quả: ✔ [ĐẠT] Rollback giao dịch vượt tồn kho thành công (HTTP 400)');
    } else {
      console.log(`Kết quả: ✖ [THẤT BẠI] HTTP ${overflowRes.status}`);
      return;
    }

    console.log('>>> Bước 9: Kiểm tra báo cáo ngày mở rộng (GET /orders/daily)...');
    const dailyRes = await fetch(`${BASE_URL}/orders/daily`, { headers });
    const dailyData = await dailyRes.json();
    if (
      dailyRes.status === 200 &&
      typeof dailyData.data?.grossProfit === 'number' &&
      Array.isArray(dailyData.data?.byPaymentMethod) &&
      Array.isArray(dailyData.data?.topProducts) &&
      typeof dailyData.data?.cancelled?.count === 'number'
    ) {
      console.log(
        `Kết quả: ✔ [ĐẠT] Báo cáo ngày hợp lệ (Doanh thu=${dailyData.data.totalRevenue}, Lãi gộp=${dailyData.data.grossProfit}, Đã hủy=${dailyData.data.cancelled.count})`
      );
    } else {
      console.log('Kết quả: ✖ [THẤT BẠI] Báo cáo ngày thiếu trường mở rộng', dailyData);
      return;
    }

    console.log('\n======================================================================');
    console.log('   TẤT CẢ CÁC BƯỚC KIỂM THỬ BACKEND P0 ĐỀU THÀNH CÔNG!');
    console.log('======================================================================');
  } catch (error) {
    console.error('\n[LỖI HỆ THỐNG] Quá trình kiểm thử bị gián đoạn:', error.message);
  }
};

runOrderTests();
