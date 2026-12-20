'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { clearSession, useSession } from '@/features/auth/session';
import { homeFor } from '@/features/auth/roles';

/**
 * Chỉ hiển thị children khi người dùng đã đăng nhập đúng vai trò `role`.
 * Chưa đăng nhập thì chuyển về /login, sai vai trò thì chuyển về trang của vai trò đó.
 * Đây chỉ là điều hướng giao diện; quyền thật do backend kiểm tra ở từng API.
 *
 * children là hàm nhận session: {(session) => <Screen username={session.username} />}
 */
export default function RoleGuard({ role, children }) {
  const session = useSession();
  const router = useRouter();
  const allowed = session?.role === role;

  useEffect(() => {
    if (session === undefined || allowed) return;
    if (session && homeFor(session) === '/login') {
      // Vai trò lạ (dữ liệu lưu bị sửa tay): coi như chưa đăng nhập.
      clearSession();
      return;
    }
    router.replace(homeFor(session));
  }, [session, allowed, router]);

  return allowed ? children(session) : null;
}
