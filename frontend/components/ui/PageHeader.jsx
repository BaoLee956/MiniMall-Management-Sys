'use client';

import { Button, Grid, Layout, Typography, theme } from 'antd';

const { Header } = Layout;
const { Title } = Typography;

// Thanh tiêu đề trang (Admin, Kiểm kho): tiêu đề bên trái, extra (tài khoản, nút) bên phải.
// onMenuClick: trên mobile hiện nút "Menu" để mở menu điều hướng.
export default function PageHeader({ title, onMenuClick, extra }) {
  const screens = Grid.useBreakpoint();
  const isMobile = screens.md === false;
  const { token } = theme.useToken();

  return (
    <Header
      style={{
        background: token.colorBgContainer,
        padding: isMobile ? '10px 14px' : '8px 24px',
        height: 'auto',
        minHeight: 56,
        lineHeight: 'normal',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 8,
        borderBottom: `1px solid ${token.colorBorderSecondary}`,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
        {isMobile && onMenuClick && (
          <Button size="small" onClick={onMenuClick}>
            Menu
          </Button>
        )}
        <Title level={isMobile ? 5 : 4} style={{ margin: 0 }}>
          {title}
        </Title>
      </div>
      {extra && <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>{extra}</div>}
    </Header>
  );
}
