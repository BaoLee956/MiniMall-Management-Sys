'use client';

import { useState, useEffect, useCallback } from 'react';
import { message } from 'antd';
import LoginScreen from '@/components/LoginScreen';
import AdminScreen from '@/components/AdminScreen';
import PosScreen from '@/components/PosScreen';
import InventoryScreen from '@/components/InventoryScreen';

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

  const handleLogout = useCallback(() => {
    localStorage.removeItem('token');
    localStorage.removeItem('role');
    localStorage.removeItem('username');
    sessionStorage.removeItem('minipos_cart');
    setUserRole(null);
    setUsername('');
  }, []);

  const handleUnauthorized = useCallback(() => {
    localStorage.removeItem('token');
    localStorage.removeItem('role');
    localStorage.removeItem('username');
    setUserRole(null);
    setUsername('');
    messageApi.warning('Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại!');
  }, [messageApi]);

  return (
    <>
      {contextHolder}
      {userRole === null && <LoginScreen onLoginSuccess={handleLoginSuccess} />}
      {userRole === 'Admin' && (
        <AdminScreen
          username={username}
          onLogout={handleLogout}
          onUnauthorized={handleUnauthorized}
        />
      )}
      {userRole === 'Cashier' && (
        <PosScreen
          username={username}
          onLogout={handleLogout}
          onUnauthorized={handleUnauthorized}
        />
      )}
      {userRole === 'Inventory' && (
        <InventoryScreen
          username={username}
          onLogout={handleLogout}
          onUnauthorized={handleUnauthorized}
        />
      )}
    </>
  );
}
