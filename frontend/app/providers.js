'use client';

import { useEffect } from 'react';
import { message } from 'antd';
import { setSessionExpiredHandler } from '@/lib/api';
import { clearSession } from '@/features/auth/session';

// Bọc toàn bộ ứng dụng: xử lý hết phiên ở một chỗ. Xóa phiên thì RoleGuard tự chuyển về /login.
export default function Providers({ children }) {
  const [messageApi, contextHolder] = message.useMessage();

  // key giúp nhiều request cùng hết phiên chỉ hiện một thông báo.
  useEffect(
    () =>
      setSessionExpiredHandler(() => {
        clearSession();
        messageApi.warning({
          key: 'session-expired',
          content: 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại!',
        });
      }),
    [messageApi]
  );

  return (
    <>
      {contextHolder}
      {children}
    </>
  );
}
