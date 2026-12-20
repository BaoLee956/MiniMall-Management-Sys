'use client';

import { Button, Grid, theme } from 'antd';

// Lời chào + "Đổi mật khẩu" + "Đăng xuất" ở góc phải PageHeader (Admin, Kiểm kho).
// Trên mobile ẩn lời chào cho gọn.
export default function AccountActions({ greeting, username, onChangePassword, onLogout }) {
  const screens = Grid.useBreakpoint();
  const isMobile = screens.md === false;
  const { token } = theme.useToken();

  return (
    <>
      {username && !isMobile && (
        <span style={{ fontSize: 13, color: token.colorTextSecondary }}>
          {greeting} <strong>{username}</strong>
        </span>
      )}
      <Button size="small" onClick={onChangePassword}>
        Đổi mật khẩu
      </Button>
      {onLogout && (
        <Button size="small" danger type="primary" onClick={onLogout}>
          Đăng xuất
        </Button>
      )}
    </>
  );
}
