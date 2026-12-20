'use client';

import { useState } from 'react';
import { useRouter, useSelectedLayoutSegment } from 'next/navigation';
import { Layout, Menu, Drawer, Grid, message, theme } from 'antd';
import { useApiData } from '@/lib/useAsync';
import { PageHeader } from '@/components/ui';
import AccountActions from '@/features/auth/components/AccountActions';
import ProductsTab from '@/features/admin/components/ProductsTab';
import UsersTab from '@/features/admin/components/UsersTab';
import ReportsTab from '@/features/admin/components/ReportsTab';
import InventoryTab from '@/features/admin/components/InventoryTab';
import CategoriesTab from '@/features/admin/components/CategoriesTab';
import ChangePasswordModal from '@/features/auth/components/ChangePasswordModal';
import { colors } from '@/theme/theme';

const { Sider, Content } = Layout;

const SECTION_TITLES = {
  products: 'Quản lý Hàng hóa',
  categories: 'Quản lý Danh mục',
  inventory: 'Quản lý Kho & Cảnh báo FEFO',
  users: 'Quản lý Nhân viên',
  reports: 'Báo cáo Doanh thu & Hóa đơn',
};

export default function AdminScreen({ username, onLogout }) {
  // Tab đang mở theo URL /admin/<tab>; đổi tab là chuyển route.
  const router = useRouter();
  const activeMenu = useSelectedLayoutSegment() || 'products';
  const setActiveMenu = (key) => router.push(`/admin/${key}`);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const screens = Grid.useBreakpoint();
  const isMobile = screens.md === false;
  const [changePasswordOpen, setChangePasswordOpen] = useState(false);
  const [messageApi, contextHolder] = message.useMessage();
  const { token } = theme.useToken();

  const { data: categories, reload: fetchCategories } = useApiData('/categories', {
    messageApi,
    errorMessage: 'Không thể lấy danh sách danh mục',
    initialData: [],
  });

  const menuItems = [
    { key: 'products', label: 'Hàng hóa' },
    { key: 'categories', label: 'Danh mục' },
    { key: 'inventory', label: 'Giám sát kho' },
    { key: 'users', label: 'Nhân viên' },
    { key: 'reports', label: 'Báo cáo' },
  ];

  const renderContent = () => {
    if (activeMenu === 'categories') {
      return (
        <CategoriesTab
          categories={categories}
          onRefresh={fetchCategories}
        />
      );
    }
    if (activeMenu === 'inventory') {
      return (
        <InventoryTab />
      );
    }
    if (activeMenu === 'users') {
      return <UsersTab />;
    }
    if (activeMenu === 'reports') {
      return <ReportsTab />;
    }
    return <ProductsTab categories={categories} />;
  };

  return (
    <Layout style={{ minHeight: '100vh' }}>
      {contextHolder}
      {!isMobile && (
        <Sider collapsible collapsed={collapsed} onCollapse={setCollapsed} width={220}>
          <div
            style={{
              height: 56,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: token.colorTextLightSolid,
              fontWeight: 700,
              fontSize: collapsed ? 14 : 17,
              borderBottom: '1px solid rgba(255,255,255,0.1)',
            }}
          >
            {collapsed ? 'MPOS' : 'MiniMall Admin'}
          </div>
          <Menu
            theme="dark"
            mode="inline"
            selectedKeys={[activeMenu]}
            onClick={(e) => setActiveMenu(e.key)}
            items={menuItems}
          />
        </Sider>
      )}

      <Drawer
        placement="left"
        open={isMobile && mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        size={230}
        closable={false}
        styles={{ body: { padding: 0, background: colors.primaryDark } }}
      >
        <div
          style={{
            height: 56,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: token.colorTextLightSolid,
            fontWeight: 700,
            fontSize: 17,
            borderBottom: '1px solid rgba(255,255,255,0.1)',
          }}
        >
          MiniMall Admin
        </div>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[activeMenu]}
          onClick={(e) => {
            setActiveMenu(e.key);
            setMobileMenuOpen(false);
          }}
          items={menuItems}
        />
      </Drawer>

      <Layout style={{ minWidth: 0 }}>
        <PageHeader
          title={SECTION_TITLES[activeMenu]}
          onMenuClick={() => setMobileMenuOpen(true)}
          extra={
            <AccountActions
              greeting="Xin chào,"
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
          {renderContent()}
        </Content>
      </Layout>

      <ChangePasswordModal
        open={changePasswordOpen}
        onClose={() => setChangePasswordOpen(false)}
      />
    </Layout>
  );
}
