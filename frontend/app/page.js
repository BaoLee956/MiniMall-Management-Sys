'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from '@/features/auth/session';
import { homeFor } from '@/features/auth/roles';

// Trang gốc chỉ điều hướng: đã đăng nhập thì về màn của vai trò, chưa thì về /login.
export default function Home() {
  const session = useSession();
  const router = useRouter();

  useEffect(() => {
    if (session !== undefined) router.replace(homeFor(session));
  }, [session, router]);

  return null;
}
