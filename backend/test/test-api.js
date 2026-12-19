const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:5000/api';

const runTests = async () => {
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
      return;
    }
    const headers = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${loginData.token}`,
    };

    console.log('>>> Bước 1: Gửi yêu cầu POST tạo danh mục mới...');
    const categoryPayload = {
      name: 'Đồ uống',
      description: 'Các loại nước giải khát, nước ngọt và trà',
    };

    const createCategoryRes = await fetch(`${BASE_URL}/categories`, {
      method: 'POST',
      headers,
      body: JSON.stringify(categoryPayload),
    });

    const categoryData = await createCategoryRes.json();

    if (createCategoryRes.status === 201 && categoryData.success) {
      console.log('Kết quả: [ĐẠT] Tạo danh mục thành công (Mã phản hồi: 201)');
    } else {
      console.log(`Kết quả: [THẤT BẠI] Tạo danh mục thất bại (Mã phản hồi: ${createCategoryRes.status})`);
      console.log('Dữ liệu trả về:', JSON.stringify(categoryData, null, 2));
      return;
    }

    const createdCategoryId = categoryData.data._id;

    console.log('>>> Bước 2: Gửi yêu cầu POST tạo sản phẩm mới thuộc danh mục trên...');
    const uniqueBarcode = `SP${Date.now()}`;
    const productPayload = {
      barcode: uniqueBarcode,
      name: 'Trà Xanh Không Độ',
      retailPrice: 10000,
      categoryId: createdCategoryId,
      imageUrl: 'https://example.com/tra-xanh.jpg',
    };

    const createProductRes = await fetch(`${BASE_URL}/products`, {
      method: 'POST',
      headers,
      body: JSON.stringify(productPayload),
    });

    const productData = await createProductRes.json();

    if (createProductRes.status === 201 && productData.success) {
      console.log('Kết quả: [ĐẠT] Tạo sản phẩm thành công (Mã phản hồi: 201)');
    } else {
      console.log(`Kết quả: [THẤT BẠI] Tạo sản phẩm thất bại (Mã phản hồi: ${createProductRes.status})`);
      return;
    }

    const createdProductId = productData.data._id;

    console.log('>>> Bước 3: Gửi yêu cầu GET kiểm tra danh sách danh mục...');
    const getCategoriesRes = await fetch(`${BASE_URL}/categories`, { headers });
    const allCategoriesData = await getCategoriesRes.json();

    if (getCategoriesRes.status === 200 && allCategoriesData.data.some((c) => c._id === createdCategoryId)) {
      console.log('Kết quả: [ĐẠT] Tìm thấy danh mục vừa tạo (Mã phản hồi: 200)');
    } else {
      console.log('Kết quả: [THẤT BẠI] Không tìm thấy danh mục vừa tạo');
      return;
    }

    console.log('>>> Bước 4: Gửi yêu cầu GET kiểm tra danh sách sản phẩm...');
    const getProductsRes = await fetch(`${BASE_URL}/products`, { headers });
    const allProductsData = await getProductsRes.json();
    const createdProdWithoutStock = allProductsData.data.find((p) => p._id === createdProductId);

    if (
      getProductsRes.status === 200 &&
      createdProdWithoutStock &&
      createdProdWithoutStock.stock === undefined
    ) {
      console.log('Kết quả: [ĐẠT] Tìm thấy sản phẩm vừa tạo (không có field stock khi không truyền includeStock)');
    } else {
      console.log('Kết quả: [THẤT BẠI] Lỗi kiểm tra sản phẩm mặc định');
      return;
    }

    console.log('>>> Bước 5: Kiểm tra GET /products?includeStock=true...');
    const getStockProductsRes = await fetch(`${BASE_URL}/products?includeStock=true`, { headers });
    const stockProductsData = await getStockProductsRes.json();
    const createdProdWithStock = stockProductsData.data.find((p) => p._id === createdProductId);

    if (
      getStockProductsRes.status === 200 &&
      createdProdWithStock &&
      typeof createdProdWithStock.stock === 'number'
    ) {
      console.log(`Kết quả: [ĐẠT] Đã trả thêm trường stock=${createdProdWithStock.stock} (HTTP 200)`);
    } else {
      console.log('Kết quả: [THẤT BẠI] Không trả về trường stock hợp lệ');
      return;
    }

    console.log('>>> Bước 6: Kiểm tra GET /products?barcode=... khớp chính xác...');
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
      console.log('Kết quả: [ĐẠT] Tìm kiếm barcode khớp chính xác (HTTP 200)');
    } else {
      console.log('Kết quả: [THẤT BẠI] Tìm kiếm barcode không khớp chính xác');
      return;
    }

    console.log('>>> Bước 7: Tạo sản phẩm KHÔNG gửi barcode, kỳ vọng server tự sinh EAN-13 hợp lệ...');
    const autoCreateRes = await fetch(`${BASE_URL}/products`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        name: `Sản phẩm tự sinh mã ${Date.now()}`,
        retailPrice: 5000,
        categoryId: createdCategoryId,
      }),
    });
    const autoCreateData = await autoCreateRes.json();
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
      return;
    }

    const autoCreateRes2 = await fetch(`${BASE_URL}/products`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        name: `Sản phẩm tự sinh mã thứ hai ${Date.now()}`,
        retailPrice: 6000,
        categoryId: createdCategoryId,
      }),
    });
    const autoBarcode2 = (await autoCreateRes2.json()).data?.barcode;
    if (autoCreateRes2.status === 201 && autoBarcode2 && autoBarcode2 !== autoBarcode) {
      console.log(`Kết quả: [ĐẠT] Mã vạch tự sinh luôn khác nhau (${autoBarcode} và ${autoBarcode2})`);
    } else {
      console.log('Kết quả: [THẤT BẠI] Mã vạch tự sinh bị trùng hoặc tạo lỗi');
      return;
    }

    console.log('\n====================================================');
    console.log('   HOÀN THÀNH TẤT CẢ CÁC BƯỚC KIỂM THỬ VỚI KẾT QUẢ ĐẠT!');
    console.log('====================================================');
  } catch (error) {
    console.error('\n[LỖI HỆ THỐNG] Không thể hoàn thành quá trình kiểm thử:', error.message);
  }
};

runTests();
