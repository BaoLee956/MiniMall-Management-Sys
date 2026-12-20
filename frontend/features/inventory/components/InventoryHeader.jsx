'use client';

import { Button, Layout, Typography } from 'antd';

const { Header } = Layout;
const { Title } = Typography;

export default function InventoryHeader({ title, isMobile, username, onOpenMenu, onChangePassword, onLogout }) {
  return (
    <Header
      style={{
        background: '#fff',
        padding: isMobile ? '10px 14px' : '8px 24px',
        height: 'auto',
        minHeight: 56,
        lineHeight: 'normal',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 8,
        borderBottom: '1px solid #f0f0f0',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        {isMobile && (
          <Button size="small" onClick={onOpenMenu}>
            Menu
          </Button>
        )}
        <Title level={isMobile ? 5 : 4} style={{ margin: 0 }}>
          {title}
        </Title>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        {username && !isMobile && (
          <span style={{ fontSize: 13, color: '#595959' }}>
            Kiểm kho: <strong>{username}</strong>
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
      </div>
    </Header>
  );
}
