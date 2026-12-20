'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { message } from 'antd';
import LoginScreen from '@/components/LoginScreen';
import AdminScreen from '@/components/AdminScreen';
import PosScreen from '@/components/PosScreen';
import InventoryScreen from '@/components/InventoryScreen';
import { setSessionExpiredHandler } from '@/lib/api';
import { clearSession, getServerSession, getSession, subscribeSession } from '@/lib/session';

export default function Home() {
  const session = useSyncExternalStore(subscribeSession, getSession, getServerSession);
  const userRole = session?.role ?? null;
  const username = session?.username || '';
  const [messageApi, contextHolder] = message.useMessage();

  // Đăng xuất và hết phiên dọn cùng một thứ: token, thông tin người dùng, giỏ hàng đang dở.
  const handleLogout = clearSession;

  // Mọi request nhận 401 đều đi qua đây (lib/api.js). key giúp nhiều request cùng hết phiên chỉ hiện một thông báo.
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
      {userRole === null && <LoginScreen />}
      {userRole === 'Admin' && (
        <AdminScreen
          username={username}
          onLogout={handleLogout}
        />
      )}
      {userRole === 'Cashier' && (
        <PosScreen
          username={username}
          onLogout={handleLogout}
        />
      )}
      {userRole === 'Inventory' && (
        <InventoryScreen
          username={username}
          onLogout={handleLogout}
        />
      )}
    </>
  );
}
