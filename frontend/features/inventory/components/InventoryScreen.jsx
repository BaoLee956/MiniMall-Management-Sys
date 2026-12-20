'use client';

import { useState } from 'react';
import { Grid, Layout, message, theme } from 'antd';
import ChangePasswordModal from '@/features/auth/components/ChangePasswordModal';
import InventoryNav from '@/features/inventory/components/InventoryNav';
import AccountActions from '@/features/auth/components/AccountActions';
import { PageHeader } from '@/components/ui';
import InventoryOverview from '@/features/inventory/components/InventoryOverview';
import InventorySection from '@/features/inventory/components/InventorySection';
import InventoryActionModals from '@/features/inventory/components/InventoryActionModals';
import { useInventoryData } from '@/features/inventory/hooks/useInventoryData';
import { useInventoryActions } from '@/features/inventory/hooks/useInventoryActions';
import { useDebouncedValue } from '@/features/inventory/hooks/useDebouncedValue';

const { Content } = Layout;

const SECTION_TITLES = {
  requests: 'Đề xuất nhập hàng từ Quầy',
  alerts: 'Cảnh báo thiếu hàng & Nhập kho',
  batches: 'Quản lý Lô hàng & Kiểm kê',
  fefo: 'Cảnh báo Hạn sử dụng (FEFO)',
  thresholds: 'Thiết lập Định mức tồn tối thiểu',
  logs: 'Thẻ kho (Lịch sử biến động)',
};

export default function InventoryScreen({ username, onLogout }) {
  const [activeMenu, setActiveMenu] = useState('alerts');
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [changePasswordOpen, setChangePasswordOpen] = useState(false);
  const screens = Grid.useBreakpoint();
  const isMobile = screens.md === false;
  const { token } = theme.useToken();

  const [fefoDays, setFefoDays] = useState(30);
  const [includeExpired, setIncludeExpired] = useState(true);
  const [logAction, setLogAction] = useState('');
  const [restockStatus, setRestockStatus] = useState('');
  const [productSearch, setProductSearch] = useState('');
  const debouncedSearch = useDebouncedValue(productSearch, 300);

  const [messageApi, contextHolder] = message.useMessage();
  const data = useInventoryData({
    messageApi,
    productSearch: debouncedSearch,
    fefoDays,
    includeExpired,
    logAction,
  });
  const actions = useInventoryActions();

  const pendingRestockCount = data.restockRequests.filter((r) => r.status === 'PENDING').length;
  const filters = {
    fefoDays,
    setFefoDays,
    includeExpired,
    setIncludeExpired,
    logAction,
    setLogAction,
    restockStatus,
    setRestockStatus,
    productSearch,
    setProductSearch,
  };

  return (
    <Layout style={{ minHeight: '100vh' }}>
      {contextHolder}
      <InventoryNav
        activeMenu={activeMenu}
        onSelect={setActiveMenu}
        isMobile={isMobile}
        collapsed={collapsed}
        onCollapse={setCollapsed}
        mobileMenuOpen={mobileMenuOpen}
        onMobileMenuClose={() => setMobileMenuOpen(false)}
        pendingRestockCount={pendingRestockCount}
        lowStockCount={data.lowStockItems.length}
        fefoCount={data.fefoBatches.length}
      />

      <Layout style={{ minWidth: 0 }}>
        <PageHeader
          title={SECTION_TITLES[activeMenu]}
          onMenuClick={() => setMobileMenuOpen(true)}
          extra={
            <AccountActions
              greeting="Kiểm kho:"
              username={username}
              onChangePassword={() => setChangePasswordOpen(true)}
              onLogout={onLogout}
            />
          }
        />

        <Content
          style={{
            margin: isMobile ? 8 : 16,
            padding: isMobile ? 12 : 20,
            background: token.colorBgContainer,
            borderRadius: 8,
            minWidth: 0,
          }}
        >
          <InventoryOverview
            pendingRestockCount={pendingRestockCount}
            lowStockItems={data.lowStockItems}
            fefoBatches={data.fefoBatches}
            totalStock={data.batchesData.totalStock}
            onNavigate={setActiveMenu}
          />
          <InventorySection activeMenu={activeMenu} data={data} filters={filters} actions={actions} />
        </Content>
      </Layout>

      <ChangePasswordModal open={changePasswordOpen} onClose={() => setChangePasswordOpen(false)} />

      <InventoryActionModals
        action={actions.action}
        products={data.products}
        messageApi={messageApi}
        onClose={actions.close}
        onDone={data.reload}
      />
    </Layout>
  );
}
