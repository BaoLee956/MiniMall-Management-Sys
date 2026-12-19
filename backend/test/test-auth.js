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
      body: JSON.stringify({ username: 'cashier', password: '12345678', role: 'Cashier' }),
    });
    const cashierRegData = await createCashierRes.json();

    if (createCashierRes.status === 201) {
      console.log('Kết quả: [ĐẠT] Admin tạo tài khoản Cashier thành công (HTTP 201)');
    } else if (createCashierRes.status === 409) {
      console.log('Kết quả: [ĐẠT] Tài khoản Cashier đã tồn tại sẵn trong hệ thống');
    } else {
      console.log(`Kết quả: [THẤT BẠI] HTTP ${createCashierRes.status}`, cashierRegData);
      process.exitCode = 1;
      return;
    }

    const usersListRes = await fetch(`${BASE_URL}/users`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const usersListData = await usersListRes.json();
    const cashierSeedUser = usersListData.data?.find((u) => u.username === 'cashier');
    const createSecondAdminRes = await fetch(`${BASE_URL}/auth/register`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ username: 'admin2', password: '12345678', role: 'Admin' }),
    });
    if (createSecondAdminRes.status !== 400) {
      console.log(`Kết quả: [THẤT BẠI] Cho phép tạo thêm Admin thứ 2 (HTTP ${createSecondAdminRes.status})`);
      process.exitCode = 1;
      return;
    }
    console.log('Kết quả: [ĐẠT] Đã chặn tạo thêm Admin thứ 2 (HTTP 400)');

    if (cashierSeedUser) {
      await fetch(`${BASE_URL}/users/${cashierSeedUser._id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ isActive: true }),
      });
      await fetch(`${BASE_URL}/users/${cashierSeedUser._id}/reset-password`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ newPassword: '12345678' }),
      });
    }

    console.log('\n------------------------------------------------------------');
    console.log('>>> Bước 4: Kiểm tra Cashier bị chặn khi truy cập API chỉ dành cho Admin...');
    const cashierLoginRes = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'cashier', password: '12345678' }),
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
      process.exitCode = 1;
      return;
    }

    console.log('\n------------------------------------------------------------');
    console.log('>>> Bước 5: Kiểm tra quản lý nhân viên (/api/users) & khóa tài khoản...');
    const usersRes = await fetch(`${BASE_URL}/users`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const usersData = await usersRes.json();
    const cashierUser = usersData.data?.find((u) => u.username === 'cashier');
    const adminUser = usersData.data?.find((u) => u.username === 'admin');

    if (
      usersRes.status !== 200 ||
      !cashierUser ||
      !adminUser ||
      usersData.data.some((u) => u.password !== undefined)
    ) {
      console.log('Kết quả: [THẤT BẠI] Danh sách /api/users không hợp lệ hoặc bị lộ password');
      return;
    }
    console.log('Kết quả: [ĐẠT] GET /api/users trả về danh sách sạch (không lộ password)');

    const selfLockRes = await fetch(`${BASE_URL}/users/${adminUser._id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ isActive: false }),
    });
    if (selfLockRes.status !== 400) {
      console.log(`Kết quả: [THẤT BẠI] Không chặn tự khóa Admin (HTTP ${selfLockRes.status})`);
      return;
    }
    const changeRoleRes = await fetch(`${BASE_URL}/users/${cashierUser._id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ role: 'Inventory' }),
    });
    if (changeRoleRes.status !== 400) {
      console.log(`Kết quả: [THẤT BẠI] Không chặn đổi vai trò nhân viên (HTTP ${changeRoleRes.status})`);
      return;
    }
    console.log('Kết quả: [ĐẠT] Đã chặn đổi vai trò tài khoản & chặn khóa Admin (HTTP 400)');

    const lockCashierRes = await fetch(`${BASE_URL}/users/${cashierUser._id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ isActive: false }),
    });
    if (lockCashierRes.status !== 200) {
      console.log('Kết quả: [THẤT BẠI] Không khóa được tài khoản Cashier');
      return;
    }

    const blockedCallRes = await fetch(`${BASE_URL}/products`, {
      headers: { Authorization: `Bearer ${cashierToken}` },
    });
    const blockedCallData = await blockedCallRes.json();
    if (blockedCallRes.status !== 401) {
      console.log(`Kết quả: [THẤT BẠI] Token của user bị khóa vẫn truy cập được! HTTP ${blockedCallRes.status}`);
      return;
    }
    console.log(`Kết quả: [ĐẠT] Cashier bị khóa gọi API bằng token cũ bị chặn ngay 401 ("${blockedCallData.message}")`);

    await fetch(`${BASE_URL}/users/${cashierUser._id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ isActive: true }),
    });

    const resetRes = await fetch(`${BASE_URL}/users/${cashierUser._id}/reset-password`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ newPassword: 'newpassword123' }),
    });
    if (resetRes.status !== 200) {
      console.log('Kết quả: [THẤT BẠI] Reset password thất bại');
      return;
    }

    const cashierNewLoginRes = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'cashier', password: 'newpassword123' }),
    });
    const cashierNewLoginData = await cashierNewLoginRes.json();
    if (cashierNewLoginRes.status !== 200) {
      console.log('Kết quả: [THẤT BẠI] Đăng nhập lại sau reset password thất bại');
      return;
    }

    const changePwRes = await fetch(`${BASE_URL}/auth/change-password`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cashierNewLoginData.token}`,
      },
      body: JSON.stringify({ oldPassword: 'newpassword123', newPassword: 'cashierpass99' }),
    });
    if (changePwRes.status !== 200) {
      console.log('Kết quả: [THẤT BẠI] Đổi mật khẩu thất bại');
      return;
    }

    await fetch(`${BASE_URL}/users/${cashierUser._id}/reset-password`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ newPassword: '12345678' }),
    });
    console.log('Kết quả: [ĐẠT] Reset password & change-password hoạt động chính xác');

    console.log('\n------------------------------------------------------------');
    console.log('>>> Bước 6: Kiểm tra phân quyền nhân viên Kiểm kho (Inventory) & Admin chỉ xem kho...');
    const createInvRes = await fetch(`${BASE_URL}/auth/register`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ username: 'inventory', password: '12345678', role: 'Inventory' }),
    });
    if (createInvRes.status !== 201 && createInvRes.status !== 409) {
      console.log(`Kết quả: [THẤT BẠI] Không thể tạo tài khoản Kiểm kho (HTTP ${createInvRes.status})`);
      process.exitCode = 1;
      return;
    }

    const usersRefreshRes = await fetch(`${BASE_URL}/users`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const invSeedUser = (await usersRefreshRes.json()).data?.find((u) => u.username === 'inventory');
    if (invSeedUser) {
      await fetch(`${BASE_URL}/users/${invSeedUser._id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ isActive: true }),
      });
      await fetch(`${BASE_URL}/users/${invSeedUser._id}/reset-password`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ newPassword: '12345678' }),
      });
    }

    const invLoginRes = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'inventory', password: '12345678' }),
    });
    const invLoginData = await invLoginRes.json();
    if (invLoginRes.status !== 200 || invLoginData.role !== 'Inventory') {
      console.log('Kết quả: [THẤT BẠI] Đăng nhập tài khoản Kiểm kho thất bại');
      process.exitCode = 1;
      return;
    }
    const invToken = invLoginData.token;

    const invBlockedReport = await fetch(`${BASE_URL}/orders/daily`, {
      headers: { Authorization: `Bearer ${invToken}` },
    });
    const invAllowedLowStock = await fetch(`${BASE_URL}/inventory/low-stock`, {
      headers: { Authorization: `Bearer ${invToken}` },
    });
    const adminBlockedImport = await fetch(`${BASE_URL}/inventory/import`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({}),
    });
    const adminAllowedLowStock = await fetch(`${BASE_URL}/inventory/low-stock`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const adminAllowedLogs = await fetch(`${BASE_URL}/inventory/logs`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });

    if (
      invBlockedReport.status === 403 &&
      invAllowedLowStock.status === 200 &&
      adminBlockedImport.status === 403 &&
      adminAllowedLowStock.status === 200 &&
      adminAllowedLogs.status === 200
    ) {
      console.log('Kết quả: [ĐẠT] Tách quyền chuẩn: Admin chỉ xem kho (chặn nhập 403), Kiểm kho thao tác kho & bị chặn báo cáo (403)');
    } else {
      console.log('Kết quả: [THẤT BẠI] Phân quyền Admin/Kiểm kho không khớp', {
        invBlockedReport: invBlockedReport.status,
        invAllowedLowStock: invAllowedLowStock.status,
        adminBlockedImport: adminBlockedImport.status,
        adminAllowedLowStock: adminAllowedLowStock.status,
        adminAllowedLogs: adminAllowedLogs.status,
      });
      process.exitCode = 1;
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
