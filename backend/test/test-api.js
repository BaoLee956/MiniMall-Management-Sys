import 'dotenv/config';
import mongoose from 'mongoose';

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:5000/api';

const runTests = async () => {
  const createdCategoryIds = [];
  const createdProductIds = [];

  try {
    console.log('====================================================');
    console.log('   BẮT ĐẦU KỊCH BẢN KIỂM THỬ PHÂN HỆ HÀNG HÓA & DANH MỤC');
    console.log('====================================================\n');

    const loginRes = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: '123' }),
    });
    const loginData = await loginRes.json();
    if (!loginRes.ok || !loginData.token) {
      console.log('Kết quả: [THẤT BẠI] Không thể đăng nhập Admin để kiểm thử');
      process.exitCode = 1;
      return;
    }
    const headers = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${loginData.token}`,
    };

    const stamp = Date.now();
    const testCatName = `[TEST] Danh mục ${stamp}`;

    console.log('>>> Bước 1: Gửi yêu cầu POST tạo danh mục mới...');
    const createCategoryRes = await fetch(`${BASE_URL}/categories`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        name: testCatName,
        description: 'Danh mục kiểm thử tự động',
      }),
    });

    const categoryData = await createCategoryRes.json();
    if (createCategoryRes.status === 201 && categoryData.success) {
      console.log('Kết quả: [ĐẠT] Tạo danh mục thành công (Mã phản hồi: 201)');
    } else {
      console.log(`Kết quả: [THẤT BẠI] Tạo danh mục thất bại (Mã phản hồi: ${createCategoryRes.status})`, categoryData);
      process.exitCode = 1;
      return;
    }

    const createdCategoryId = categoryData.data._id;
    createdCategoryIds.push(createdCategoryId);

    const dupCatRes = await fetch(`${BASE_URL}/categories`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ name: testCatName.toLowerCase() }),
    });
    if (dupCatRes.status === 409) {
      console.log('Kết quả: [ĐẠT] Đã chặn tạo danh mục trùng tên (HTTP 409)');
    } else {
      console.log(`Kết quả: [THẤT BẠI] Không chặn danh mục trùng tên (HTTP ${dupCatRes.status})`);
      process.exitCode = 1;
      return;
    }

    console.log('>>> Bước 2: Tạo sản phẩm mới và kiểm tra chống trùng tên/barcode...');
    const uniqueBarcode = `SP${stamp}`;
    const testProdName = `[TEST] Sản phẩm ${stamp}`;
    const createProductRes = await fetch(`${BASE_URL}/products`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        barcode: uniqueBarcode,
        name: testProdName,
        retailPrice: 10000,
        categoryId: createdCategoryId,
      }),
    });

    const productData = await createProductRes.json();
    if (createProductRes.status === 201 && productData.success) {
      console.log('Kết quả: [ĐẠT] Tạo sản phẩm thành công (Mã phản hồi: 201)');
    } else {
      console.log(`Kết quả: [THẤT BẠI] Tạo sản phẩm thất bại (HTTP ${createProductRes.status})`, productData);
      process.exitCode = 1;
      return;
    }

    const createdProductId = productData.data._id;
    createdProductIds.push(createdProductId);

    const dupProdNameRes = await fetch(`${BASE_URL}/products`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        barcode: `SP${stamp}DUP`,
        name: testProdName.toUpperCase(),
        retailPrice: 12000,
        categoryId: createdCategoryId,
      }),
    });
    if (dupProdNameRes.status === 409) {
      console.log('Kết quả: [ĐẠT] Đã chặn tạo sản phẩm trùng tên (HTTP 409)');
    } else {
      console.log(`Kết quả: [THẤT BẠI] Không chặn sản phẩm trùng tên (HTTP ${dupProdNameRes.status})`);
      process.exitCode = 1;
      return;
    }

    const shortProdNameRes = await fetch(`${BASE_URL}/products`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        name: 'A',
        retailPrice: 5000,
        categoryId: createdCategoryId,
      }),
    });
    if (shortProdNameRes.status === 400) {
      console.log('Kết quả: [ĐẠT] Đã chặn tên sản phẩm không hợp lệ (< 2 ký tự, HTTP 400)');
    } else {
      console.log(`Kết quả: [THẤT BẠI] Không chặn tên ngắn (HTTP ${shortProdNameRes.status})`);
      process.exitCode = 1;
      return;
    }

    console.log('>>> Bước 3: Kiểm tra GET danh mục & sản phẩm (kèm includeStock & barcode)...');
    const getCategoriesRes = await fetch(`${BASE_URL}/categories`, { headers });
    const allCategoriesData = await getCategoriesRes.json();
    if (getCategoriesRes.status !== 200 || !allCategoriesData.data.some((c) => c._id === createdCategoryId)) {
      console.log('Kết quả: [THẤT BẠI] Không tìm thấy danh mục vừa tạo');
      process.exitCode = 1;
      return;
    }

    const getProductsRes = await fetch(`${BASE_URL}/products`, { headers });
    const allProductsData = await getProductsRes.json();
    const createdProdWithoutStock = allProductsData.data.find((p) => p._id === createdProductId);
    if (getProductsRes.status !== 200 || !createdProdWithoutStock || createdProdWithoutStock.stock !== undefined) {
      console.log('Kết quả: [THẤT BẠI] Lỗi kiểm tra sản phẩm mặc định');
      process.exitCode = 1;
      return;
    }

    const getStockProductsRes = await fetch(`${BASE_URL}/products?includeStock=true`, { headers });
    const stockProductsData = await getStockProductsRes.json();
    const createdProdWithStock = stockProductsData.data.find((p) => p._id === createdProductId);
    if (getStockProductsRes.status !== 200 || !createdProdWithStock || typeof createdProdWithStock.stock !== 'number') {
      console.log('Kết quả: [THẤT BẠI] Không trả về trường stock hợp lệ');
      process.exitCode = 1;
      return;
    }

    const exactBarcodeRes = await fetch(
      `${BASE_URL}/products?barcode=${encodeURIComponent(uniqueBarcode)}`,
      { headers }
    );
    const exactBarcodeData = await exactBarcodeRes.json();
    const partialBarcodeRes = await fetch(
      `${BASE_URL}/products?barcode=${encodeURIComponent(uniqueBarcode.slice(0, 4))}`,
      { headers }
    );
    const partialBarcodeData = await partialBarcodeRes.json();

    if (
      exactBarcodeRes.status === 200 &&
      exactBarcodeData.data?.length === 1 &&
      exactBarcodeData.data[0].barcode === uniqueBarcode &&
      partialBarcodeData.data?.every((p) => p.barcode !== uniqueBarcode)
    ) {
      console.log('Kết quả: [ĐẠT] Danh mục, sản phẩm, includeStock và barcode khớp chính xác');
    } else {
      console.log('Kết quả: [THẤT BẠI] Tìm kiếm barcode không khớp chính xác');
      process.exitCode = 1;
      return;
    }

    const accentFreeRes = await fetch(
      `${BASE_URL}/products?search=${encodeURIComponent(`san pham ${stamp}`)}`,
      { headers }
    );
    const accentFreeData = await accentFreeRes.json();
    const barcodeInSearchRes = await fetch(
      `${BASE_URL}/products?search=${encodeURIComponent(uniqueBarcode)}`,
      { headers }
    );
    const barcodeInSearchData = await barcodeInSearchRes.json();
    if (
      accentFreeRes.status === 200 &&
      accentFreeData.data?.some((p) => p._id === createdProductId) &&
      barcodeInSearchData.data?.every((p) => p._id !== createdProductId)
    ) {
      console.log('Kết quả: [ĐẠT] Tìm kiếm tiếng Việt không dấu theo tên hoạt động (không tìm theo mã)');
    } else {
      console.log('Kết quả: [THẤT BẠI] Tìm kiếm không dấu hoặc tách tìm kiếm mã chưa đúng');
      process.exitCode = 1;
      return;
    }

    console.log('>>> Bước 4: Tạo sản phẩm KHÔNG gửi barcode, kỳ vọng server tự sinh EAN-13 hợp lệ...');
    const autoCreateRes = await fetch(`${BASE_URL}/products`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        name: `[TEST] Tự sinh mã ${stamp}`,
        retailPrice: 5000,
        categoryId: createdCategoryId,
      }),
    });
    const autoCreateData = await autoCreateRes.json();
    if (autoCreateData.data?._id) createdProductIds.push(autoCreateData.data._id);
    const autoBarcode = autoCreateData.data?.barcode;
    const calcCheck = (base12) => {
      let sum = 0;
      for (let i = 0; i < 12; i += 1) sum += Number(base12[i]) * (i % 2 === 0 ? 1 : 3);
      return (10 - (sum % 10)) % 10;
    };

    if (
      autoCreateRes.status === 201 &&
      /^\d{13}$/.test(autoBarcode || '') &&
      calcCheck(autoBarcode.slice(0, 12)) === Number(autoBarcode[12])
    ) {
      console.log(`Kết quả: [ĐẠT] Server tự sinh mã vạch EAN-13 hợp lệ: ${autoBarcode}`);
    } else {
      console.log('Kết quả: [THẤT BẠI] Không sinh được mã vạch EAN-13 hợp lệ', autoCreateData);
      process.exitCode = 1;
      return;
    }

    console.log('\n====================================================');
    console.log('   HOÀN THÀNH TẤT CẢ CÁC BƯỚC KIỂM THỬ VỚI KẾT QUẢ ĐẠT!');
    console.log('====================================================');
  } catch (error) {
    console.error('\n[LỖI HỆ THỐNG] Không thể hoàn thành quá trình kiểm thử:', error.message);
    process.exitCode = 1;
  } finally {
    if (createdProductIds.length > 0 || createdCategoryIds.length > 0) {
      try {
        await mongoose.connect(process.env.MONGODB_URI);
        const db = mongoose.connection.db;
        const pIds = createdProductIds.map((id) => new mongoose.Types.ObjectId(id));
        const cIds = createdCategoryIds.map((id) => new mongoose.Types.ObjectId(id));
        if (pIds.length > 0) {
          await db.collection('products').deleteMany({ _id: { $in: pIds } });
        }
        if (cIds.length > 0) {
          await db.collection('categories').deleteMany({ _id: { $in: cIds } });
        }
        await mongoose.disconnect();
      } catch {}
    }
  }
};

runTests();
