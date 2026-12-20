'use client';

import RoleGuard from '@/features/auth/components/RoleGuard';
import { clearSession } from '@/features/auth/session';
import AreaTheme from '@/theme/AreaTheme';
import AdminScreen from '@/features/admin/components/AdminScreen';

// AdminScreen nằm ở layout nên giữ nguyên khi chuyển tab (/admin/products, /admin/reports...):
// không tải lại danh sách sản phẩm/danh mục. Các page con chỉ xác định tab đang mở.
export default function AdminLayout({ children }) {
  return (
    <RoleGuard role="Admin">
      {(session) => (
        <AreaTheme area="admin">
          <AdminScreen username={session.username} onLogout={clearSession} />
          {children}
        </AreaTheme>
      )}
    </RoleGuard>
  );
}
