'use client';

import { useState, useEffect, useCallback } from 'react';
import { message } from 'antd';
import LoginScreen from '@/components/LoginScreen';
import AdminScreen from '@/components/AdminScreen';
import PosScreen from '@/components/PosScreen';
import InventoryScreen from '@/components/InventoryScreen';
import { setSessionExpiredHandler } from '@/lib/api';

export default function Home() {
  const [userRole, setUserRole] = useState(null);
  const [username, setUsername] = useState('');
  const [messageApi, contextHolder] = message.useMessage();

  useEffect(() => {
    const token = localStorage.getItem('token');
    const role = localStorage.getItem('role');
    const savedUsername = localStorage.getItem('username') || '';
    if (token && role) {
      setUserRole(role);
      setUsername(savedUsername);
    }
  }, []);

  const handleLoginSuccess = (role, name) => {
    setUserRole(role);
    setUsername(name || '');
  };

  // Đăng xuất và hết phiên dọn cùng một thứ: token, thông tin người dùng, giỏ hàng đang dở.
  const handleLogout = useCallback(() => {
    localStorage.removeItem('token');
    localStorage.removeItem('role');
    localStorage.removeItem('username');
    sessionStorage.removeItem('minipos_cart');
    setUserRole(null);
    setUsername('');
  }, []);

  // Mọi request nhận 401 đều đi qua đây (lib/api.js). key giúp nhiều request cùng hết phiên chỉ hiện một thông báo.
  useEffect(
    () =>
      setSessionExpiredHandler(() => {
        handleLogout();
        messageApi.warning({
          key: 'session-expired',
          content: 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại!',
        });
      }),
    [handleLogout, messageApi]
  );

  return (
    <>
      {contextHolder}
      {userRole === null && <LoginScreen onLoginSuccess={handleLoginSuccess} />}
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
