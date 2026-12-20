'use client';

import RoleGuard from '@/features/auth/components/RoleGuard';
import { clearSession } from '@/features/auth/session';
import InventoryScreen from '@/features/inventory/components/InventoryScreen';

export default function InventoryPage() {
  return (
    <RoleGuard role="Inventory">
      {(session) => <InventoryScreen username={session.username} onLogout={clearSession} />}
    </RoleGuard>
  );
}
