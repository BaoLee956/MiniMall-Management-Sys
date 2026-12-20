'use client';

import { useEffect } from 'react';
import { ConfigProvider, message } from 'antd';
import { baseTheme } from '@/theme/theme';
import { setSessionExpiredHandler } from '@/lib/api';
import { EmptyState } from '@/components/ui';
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
    <ConfigProvider theme={baseTheme} renderEmpty={() => <EmptyState />}>
      {contextHolder}
      {children}
    </ConfigProvider>
  );
}
