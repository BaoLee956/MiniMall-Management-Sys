'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import LoginScreen from '@/features/auth/components/LoginScreen';
import { useSession } from '@/features/auth/session';
import { homeFor } from '@/features/auth/roles';

export default function LoginPage() {
  const session = useSession();
  const router = useRouter();

  // Đăng nhập xong (hoặc đã đăng nhập sẵn) thì chuyển sang màn của vai trò.
  useEffect(() => {
    if (session) router.replace(homeFor(session));
  }, [session, router]);

  return session === null ? <LoginScreen /> : null;
}
