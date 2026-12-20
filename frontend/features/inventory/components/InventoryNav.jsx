'use client';

import { Badge, Drawer, Layout, Menu, theme } from 'antd';
import { colors } from '@/theme/theme';

const { Sider } = Layout;

const brandStyle = {
  height: 56,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  fontWeight: 700,
  borderBottom: '1px solid rgba(255,255,255,0.1)',
};

const labelWithBadge = (text, badge) => (
  <span style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
    <span>{text}</span>
    {badge}
  </span>
);

// Menu các mục của màn Kiểm kho: Sider trên desktop, Drawer trên mobile.
export default function InventoryNav({
  activeMenu,
  onSelect,
  isMobile,
  collapsed,
  onCollapse,
  mobileMenuOpen,
  onMobileMenuClose,
  pendingRestockCount,
  lowStockCount,
  fefoCount,
}) {
  const { token } = theme.useToken();
  const brand = { ...brandStyle, color: token.colorTextLightSolid };
  const menuItems = [
    {
      key: 'requests',
      label: labelWithBadge(
        'Đề xuất từ Quầy',
        pendingRestockCount > 0 && <Badge count={pendingRestockCount} size="small" color="blue" />
      ),
    },
    {
      key: 'alerts',
      label: labelWithBadge('Cảnh báo thiếu hàng', lowStockCount > 0 && <Badge count={lowStockCount} size="small" />),
    },
    { key: 'batches', label: 'Nhập kho & Kiểm kê' },
    {
      key: 'fefo',
      label: labelWithBadge(
        'Cảnh báo FEFO',
        fefoCount > 0 && <Badge count={fefoCount} size="small" color={colors.warning} />
      ),
    },
    { key: 'thresholds', label: 'Định mức tồn kho' },
    { key: 'logs', label: 'Thẻ kho (Lịch sử)' },
  ];

  return (
    <>
      {!isMobile && (
        <Sider collapsible collapsed={collapsed} onCollapse={onCollapse} width={235}>
          <div style={{ ...brand, fontSize: collapsed ? 14 : 16 }}>
            {collapsed ? 'KHO' : 'MiniMall Kiểm Kho'}
          </div>
          <Menu
            theme="dark"
            mode="inline"
            selectedKeys={[activeMenu]}
            onClick={(e) => onSelect(e.key)}
            items={menuItems}
          />
        </Sider>
      )}

      <Drawer
        placement="left"
        open={isMobile && mobileMenuOpen}
        onClose={onMobileMenuClose}
        size={245}
        closable={false}
        styles={{ body: { padding: 0, background: colors.primaryDark } }}
      >
        <div style={{ ...brand, fontSize: 16 }}>MiniMall Kiểm Kho</div>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[activeMenu]}
          onClick={(e) => {
            onSelect(e.key);
            onMobileMenuClose();
          }}
          items={menuItems}
        />
      </Drawer>
    </>
  );
}
