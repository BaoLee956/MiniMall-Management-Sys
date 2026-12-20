'use client';

import RoleGuard from '@/features/auth/components/RoleGuard';
import { clearSession } from '@/features/auth/session';
import AreaTheme from '@/theme/AreaTheme';
import InventoryScreen from '@/features/inventory/components/InventoryScreen';

export default function InventoryPage() {
  return (
    <RoleGuard role="Inventory">
      {(session) => (
        <AreaTheme area="operator">
          <InventoryScreen username={session.username} onLogout={clearSession} />
        </AreaTheme>
      )}
    </RoleGuard>
  );
}
