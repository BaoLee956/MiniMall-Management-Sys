'use client';

import RoleGuard from '@/features/auth/components/RoleGuard';
import { clearSession } from '@/features/auth/session';
import AreaTheme from '@/theme/AreaTheme';
import PosScreen from '@/features/pos/components/PosScreen';

export default function PosPage() {
  return (
    <RoleGuard role="Cashier">
      {(session) => (
        <AreaTheme area="operator">
          <PosScreen username={session.username} onLogout={clearSession} />
        </AreaTheme>
      )}
    </RoleGuard>
  );
}
