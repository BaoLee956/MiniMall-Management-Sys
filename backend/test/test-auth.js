const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:5000/api';

const runAuthTests = async () => {
  try {
    console.log('------------------------------------------------------------');
    console.log('   BẮT ĐẦU KIỂM THỬ BẢO MẬT XÁC THỰC & PHÂN QUYỀN (JWT)');
    console.log('------------------------------------------------------------\n');

    console.log('>>> Bước 1: Kiểm tra chặn đăng ký công khai không có Token...');
    const unauthRegRes = await fetch(`${BASE_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'hacker', password: '123', role: 'Admin' }),
    });

    if (unauthRegRes.status === 401) {
      console.log('Kết quả: [ĐẠT] Đã chặn đăng ký công khai trái phép (HTTP 401)');
    } else {
      console.log(`Kết quả: [THẤT BẠI] Lỗ hổng bảo mật! HTTP ${unauthRegRes.status}`);
      return;
    }

    console.log('\n------------------------------------------------------------');
    console.log('>>> Bước 2: Đăng nhập bằng tài khoản Admin đã seed...');
    const loginRes = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: '123' }),
    });
    const loginData = await loginRes.json();

    if (loginRes.status === 200 && loginData.success && loginData.token) {
      console.log('Kết quả: [ĐẠT] Đăng nhập Admin thành công (HTTP 200)');
      console.log('Vai trò:', loginData.role);
      console.log('JWT Token:', loginData.token);
    } else {
      console.log(`Kết quả: [THẤT BẠI] Đăng nhập thất bại (HTTP ${loginRes.status}). Hãy chạy "npm run seed:admin" trước!`);
      console.log('Chi tiết:', JSON.stringify(loginData, null, 2));
      return;
    }

    const adminToken = loginData.token;

    console.log('\n------------------------------------------------------------');
    console.log('>>> Bước 3: Admin tạo tài khoản Cashier (hoặc kiểm tra đã tồn tại)...');
    const createCashierRes = await fetch(`${BASE_URL}/auth/register`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ username: 'cashier', password: '123', role: 'Cashier' }),
    });
    const cashierRegData = await createCashierRes.json();

    if (createCashierRes.status === 201) {
      console.log('Kết quả: [ĐẠT] Admin tạo tài khoản Cashier thành công (HTTP 201)');
    } else if (createCashierRes.status === 409) {
      console.log('Kết quả: [ĐẠT] Tài khoản Cashier đã tồn tại sẵn trong hệ thống');
    } else {
      console.log(`Kết quả: [THẤT BẠI] HTTP ${createCashierRes.status}`, cashierRegData);
      return;
    }

    console.log('\n------------------------------------------------------------');
    console.log('>>> Bước 4: Kiểm tra Cashier bị chặn khi truy cập API chỉ dành cho Admin...');
    const cashierLoginRes = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'cashier', password: '123' }),
    });
    const cashierLoginData = await cashierLoginRes.json();
    const cashierToken = cashierLoginData.token;

    const forbiddenRes = await fetch(`${BASE_URL}/orders/daily`, {
      headers: { Authorization: `Bearer ${cashierToken}` },
    });

    if (forbiddenRes.status === 403) {
      console.log('Kết quả: [ĐẠT] Đã chặn Cashier xem báo cáo Admin (HTTP 403)');
    } else {
      console.log(`Kết quả: [THẤT BẠI] Cashier không bị chặn! HTTP ${forbiddenRes.status}`);
      return;
    }

    console.log('\n------------------------------------------------------------');
    console.log('   TẤT CẢ CÁC BƯỚC KIỂM THỬ AUTH & PHÂN QUYỀN ĐỀU ĐẠT!');
    console.log('------------------------------------------------------------');
  } catch (error) {
    console.error('\n[LỖI HỆ THỐNG] Quá trình kiểm thử bị gián đoạn:', error.message);
  }
};

runAuthTests();
