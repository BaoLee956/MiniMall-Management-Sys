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

    let invLoginRes = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'inventory', password: '12345678' }),
    });
    if (!invLoginRes.ok) {
      await fetch(`${BASE_URL}/auth/register`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ username: 'inventory', password: '12345678', role: 'Inventory' }),
      });
      invLoginRes = await fetch(`${BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'inventory', password: '12345678' }),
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

    console.log('>>> Bước 2: Thử Admin nhập kho (kỳ vọng 403) & Kiểm kho nhập lô hết hạn (kỳ vọng 400)...');
    const adminImportForbidden = await fetch(`${BASE_URL}/inventory/import`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        productId,
        batchCode: `ADMIN_DENY_${Date.now()}`,
        quantity: 5,
        costPrice: 5000,
      }),
    });
    if (adminImportForbidden.status !== 403) {
      console.log(`Kết quả: ✖ [THẤT BẠI] Admin không bị chặn nhập kho (HTTP ${adminImportForbidden.status})`);
      process.exitCode = 1;
      return;
    }

    const expiredImportRes = await fetch(`${BASE_URL}/inventory/import`, {
      method: 'POST',
      headers: inventoryHeaders,
      body: JSON.stringify({
        productId,
        batchCode: `EXPIRED_${Date.now()}`,
        quantity: 5,
        costPrice: 5000,
        expirationDate: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
      }),
    });
    if (expiredImportRes.status === 400) {
      console.log('Kết quả: ✔ [ĐẠT] Đã chặn Admin nhập kho (403) và chặn lô hết hạn (400)');
    } else {
      console.log(`Kết quả: ✖ [THẤT BẠI] Không chặn được hàng hết hạn (HTTP ${expiredImportRes.status})`);
      process.exitCode = 1;
      return;
    }

    console.log('>>> Bước 3: Kiểm kho nhập thêm 10 sản phẩm hợp lệ vào kho...');
    const batchCode = `LOKHO_${Date.now()}`;
    const importRes = await fetch(`${BASE_URL}/inventory/import`, {
      method: 'POST',
      headers: inventoryHeaders,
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

    console.log('>>> Bước 10: Bấm đúp thanh toán - 2 yêu cầu ĐỒNG THỜI cùng idempotencyKey...');
    const stockBeforeDouble = (
      await (await fetch(`${BASE_URL}/inventory?productId=${productId}`, { headers })).json()
    ).data?.totalStock;
    const doubleKey = `double-click-${Date.now()}`;
    const doublePayload = JSON.stringify({
      paymentMethod: 'BANKING',
      paymentRef: `MINIPOS${doubleKey.slice(0, 6)}`,
      idempotencyKey: doubleKey,
      items: [{ productId, quantity: 1 }],
    });
    const [doubleA, doubleB] = await Promise.all([
      fetch(`${BASE_URL}/orders`, { method: 'POST', headers, body: doublePayload }),
      fetch(`${BASE_URL}/orders`, { method: 'POST', headers, body: doublePayload }),
    ]);
    const doubleDataA = await doubleA.json();
    const doubleDataB = await doubleB.json();
    const stockAfterDouble = (
      await (await fetch(`${BASE_URL}/inventory?productId=${productId}`, { headers })).json()
    ).data?.totalStock;
    const doubleOrderIds = new Set(
      [doubleDataA, doubleDataB].filter((d) => d.success).map((d) => d.data.order._id)
    );
    const doubleCreatedCount = [doubleDataA, doubleDataB].filter((d) => d.success).length;

    if (doubleCreatedCount >= 1 && doubleOrderIds.size === 1 && stockAfterDouble === stockBeforeDouble - 1) {
      console.log(
        `Kết quả: ✔ [ĐẠT] Chỉ 1 đơn được tạo, kho trừ đúng 1 (HTTP ${doubleA.status}/${doubleB.status})`
      );
      await fetch(`${BASE_URL}/orders/${[...doubleOrderIds][0]}/cancel`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ cancelReason: 'Hoàn tác sau kiểm thử bấm đúp' }),
      });
    } else {
      console.log('Kết quả: ✖ [THẤT BẠI] Bấm đúp tạo trùng đơn hoặc sai tồn kho', {
        statuses: [doubleA.status, doubleB.status],
        orderIds: [...doubleOrderIds],
        stockBeforeDouble,
        stockAfterDouble,
      });
      return;
    }

    console.log('>>> Bước 11: Đối soát báo cáo ngày với 2 đơn CASH + 1 đơn BANKING (so sánh chênh lệch)...');
    const dailyBefore = (await (await fetch(`${BASE_URL}/orders/daily`, { headers })).json()).data;
    const reportItems = [{ productId, quantity: 2 }];
    const created = [];
    for (const method of ['CASH', 'CASH', 'BANKING']) {
      const res = await fetch(`${BASE_URL}/orders`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          paymentMethod: method,
          ...(method === 'BANKING' ? { paymentRef: `MINIPOSREPORT` } : {}),
          idempotencyKey: `report-${method}-${Date.now()}-${created.length}`,
          items: reportItems,
        }),
      });
      const data = await res.json();
      if (res.status !== 201) {
        console.log('Kết quả: ✖ [THẤT BẠI] Không tạo được đơn đối soát', data);
        return;
      }
      created.push(data.data);
    }
    const dailyAfter = (await (await fetch(`${BASE_URL}/orders/daily`, { headers })).json()).data;
    const addedRevenue = created.reduce((sum, c) => sum + c.order.totalAmount, 0);
    const addedCost = created.reduce(
      (sum, c) =>
        sum +
        c.details.reduce(
          (s, d) => s + d.allocations.reduce((a, al) => a + al.quantity * al.costPrice, 0),
          0
        ),
      0
    );
    const methodDelta = (method) => {
      const before = dailyBefore.byPaymentMethod.find((m) => m.method === method) || { orders: 0, amount: 0 };
      const after = dailyAfter.byPaymentMethod.find((m) => m.method === method) || { orders: 0, amount: 0 };
      return { orders: after.orders - before.orders, amount: after.amount - before.amount };
    };
    const cashDelta = methodDelta('CASH');
    const bankDelta = methodDelta('BANKING');
    const unitTotal = created[0].order.totalAmount;
    const reportOk =
      dailyAfter.totalRevenue - dailyBefore.totalRevenue === addedRevenue &&
      dailyAfter.grossProfit - dailyBefore.grossProfit === addedRevenue - addedCost &&
      dailyAfter.totalOrders - dailyBefore.totalOrders === 3 &&
      cashDelta.orders === 2 &&
      cashDelta.amount === unitTotal * 2 &&
      bankDelta.orders === 1 &&
      bankDelta.amount === unitTotal;

    for (const c of created) {
      await fetch(`${BASE_URL}/orders/${c.order._id}/cancel`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ cancelReason: 'Hoàn tác sau kiểm thử đối soát báo cáo' }),
      });
    }

    if (reportOk) {
      console.log(
        `Kết quả: ✔ [ĐẠT] Báo cáo cộng dồn đúng: +${addedRevenue} doanh thu, +${addedRevenue - addedCost} lợi nhuận gộp, CASH +2 đơn, BANKING +1 đơn`
      );
    } else {
      console.log('Kết quả: ✖ [THẤT BẠI] Số liệu báo cáo lệch', {
        addedRevenue,
        addedCost,
        dailyBefore: {
          totalRevenue: dailyBefore.totalRevenue,
          grossProfit: dailyBefore.grossProfit,
          totalOrders: dailyBefore.totalOrders,
        },
        dailyAfter: {
          totalRevenue: dailyAfter.totalRevenue,
          grossProfit: dailyAfter.grossProfit,
          totalOrders: dailyAfter.totalOrders,
        },
        cashDelta,
        bankDelta,
      });
      return;
    }

    console.log('>>> Bước 12: Kiểm thử nghiệp vụ Kiểm kho (kiểm kê, xuất hủy, định mức tối thiểu, thẻ kho)...');
    const testBatchRes = await fetch(`${BASE_URL}/inventory/import`, {
      method: 'POST',
      headers: inventoryHeaders,
      body: JSON.stringify({
        productId,
        batchCode: `KIEMKE_${Date.now()}`,
        quantity: 5,
        costPrice: 4000,
        expirationDate: new Date(Date.now() + 45 * 24 * 60 * 60 * 1000).toISOString(),
      }),
    });
    const testBatchData = await testBatchRes.json();
    const testBatchId = testBatchData.data?._id;
    if (testBatchRes.status !== 201 || !testBatchId) {
      console.log('Kết quả: ✖ [THẤT BẠI] Kiểm kho nhập lô kiểm kê thất bại', testBatchData);
      process.exitCode = 1;
      return;
    }

    const adjustRes = await fetch(`${BASE_URL}/inventory/batches/${testBatchId}/adjust`, {
      method: 'POST',
      headers: inventoryHeaders,
      body: JSON.stringify({ actualQuantity: 4, reason: 'Kiểm kê phát hiện thiếu 1 đơn vị' }),
    });
    const disposeRes = await fetch(`${BASE_URL}/inventory/batches/${testBatchId}/dispose`, {
      method: 'POST',
      headers: inventoryHeaders,
      body: JSON.stringify({ disposeQuantity: 4, reason: 'Xuất hủy mẫu kiểm thử' }),
    });
    const prevMinStock = typeof targetProduct.minStock === 'number' ? targetProduct.minStock : 10;
    const minStockRes = await fetch(`${BASE_URL}/inventory/products/${productId}/min-stock`, {
      method: 'PATCH',
      headers: inventoryHeaders,
      body: JSON.stringify({ minStock: expectedStockAfterImport + 5 }),
    });
    const lowStockCheckRes = await fetch(`${BASE_URL}/inventory/low-stock`, { headers: inventoryHeaders });
    const lowStockCheckData = await lowStockCheckRes.json();
    const matchedLow = lowStockCheckData.data?.some((item) => item._id === productId);
    await fetch(`${BASE_URL}/inventory/products/${productId}/min-stock`, {
      method: 'PATCH',
      headers: inventoryHeaders,
      body: JSON.stringify({ minStock: prevMinStock }),
    });
    const logsCheckRes = await fetch(`${BASE_URL}/inventory/logs?productId=${productId}&limit=10`, {
      headers: inventoryHeaders,
    });
    const logsCheckData = await logsCheckRes.json();

    if (
      adjustRes.status === 200 &&
      disposeRes.status === 200 &&
      minStockRes.status === 200 &&
      lowStockCheckRes.status === 200 &&
      matchedLow &&
      logsCheckRes.status === 200 &&
      (logsCheckData.data?.length || 0) >= 3
    ) {
      console.log('Kết quả: ✔ [ĐẠT] Nghiệp vụ Kiểm kho (nhập, kiểm kê, xuất hủy, cảnh báo tồn thấp, thẻ kho) hoạt động đầy đủ');
    } else {
      console.log('Kết quả: ✖ [THẤT BẠI] Nghiệp vụ Kiểm kho gặp lỗi', {
        adjust: adjustRes.status,
        dispose: disposeRes.status,
        minStock: minStockRes.status,
        matchedLow,
      });
      process.exitCode = 1;
      return;
    }

    console.log('>>> Bước 13: Kiểm thử B2 - Số hóa đơn tuần tự HD-YYYYMMDD-0001 & GET /api/orders?mine=true...');
    const cashierLoginRes = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'cashier', password: '12345678' }),
    });
    const cashierLoginData = await cashierLoginRes.json();
    if (!cashierLoginRes.ok || !cashierLoginData.token) {
      console.log('Kết quả: ✖ [THẤT BẠI] Không thể đăng nhập Cashier để kiểm thử B2');
      process.exitCode = 1;
      return;
    }
    const cashierHeaders = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${cashierLoginData.token}`,
    };

    const cashierOrderRes = await fetch(`${BASE_URL}/orders`, {
      method: 'POST',
      headers: cashierHeaders,
      body: JSON.stringify({
        paymentMethod: 'CASH',
        idempotencyKey: `b2-cashier-${Date.now()}`,
        items: [{ productId, quantity: 1 }],
      }),
    });
    const cashierOrderData = await cashierOrderRes.json();
    const cashierOrder = cashierOrderData.data?.order;
    if (
      cashierOrderRes.status !== 201 ||
      typeof cashierOrder?.orderNo !== 'string' ||
      !/^HD-\d{8}-\d{4}$/.test(cashierOrder.orderNo)
    ) {
      console.log('Kết quả: ✖ [THẤT BẠI] Số hóa đơn tuần tự không đúng định dạng HD-YYYYMMDD-0001', cashierOrder);
      process.exitCode = 1;
      return;
    }

    const vnToday = new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const [cashierMineRes, adminAllRes, invDenyRes] = await Promise.all([
      fetch(`${BASE_URL}/orders?mine=true&date=${vnToday}`, { headers: cashierHeaders }),
      fetch(`${BASE_URL}/orders?date=${vnToday}`, { headers }),
      fetch(`${BASE_URL}/orders?date=${vnToday}`, { headers: inventoryHeaders }),
    ]);

    const cashierMineData = await cashierMineRes.json();
    const adminAllData = await adminAllRes.json();
    const onlyCashierOwn =
      Array.isArray(cashierMineData.data) &&
      cashierMineData.data.some((o) => o._id === cashierOrder._id) &&
      cashierMineData.data.every((o) => o.cashierId?.username === 'cashier');
    const adminSeesAll =
      Array.isArray(adminAllData.data) &&
      adminAllData.data.some((o) => o.cashierId?.username === 'admin') &&
      adminAllData.data.some((o) => o._id === cashierOrder._id);

    await fetch(`${BASE_URL}/orders/${cashierOrder._id}/cancel`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ cancelReason: 'Hoàn tác sau kiểm thử B2' }),
    });

    if (
      cashierMineRes.status === 200 &&
      onlyCashierOwn &&
      adminAllRes.status === 200 &&
      adminSeesAll &&
      invDenyRes.status === 403
    ) {
      console.log(`Kết quả: ✔ [ĐẠT] Số hóa đơn ${cashierOrder.orderNo} hợp lệ; GET /api/orders phân tách Cashier/Admin/Kiểm kho chuẩn`);
    } else {
      console.log('Kết quả: ✖ [THẤT BẠI] Lỗi kiểm thử GET /api/orders hoặc số hóa đơn B2', {
        cashierMineStatus: cashierMineRes.status,
        onlyCashierOwn,
        adminAllStatus: adminAllRes.status,
        adminSeesAll,
        invDenyStatus: invDenyRes.status,
      });
      process.exitCode = 1;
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
