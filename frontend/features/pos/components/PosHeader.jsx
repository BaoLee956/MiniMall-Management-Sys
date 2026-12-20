'use client';

import { Badge, Button, Tag, theme } from 'antd';
import { colors } from '@/theme/theme';

// Thanh tiêu đề: tên quầy, thu ngân và các nút chức năng.
export default function PosHeader({
  username,
  onLogout,
  isMobile,
  pendingRestockCount,
  onOpenMyOrders,
  onOpenRestockHistory,
  onOpenChangePassword,
}) {
  const { token } = theme.useToken();
  return (
    <div
      style={{
        minHeight: 54,
        background: colors.primaryDark,
        color: token.colorTextLightSolid,
        padding: isMobile ? '8px 12px' : '8px 20px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: 8,
        flexShrink: 0,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <strong style={{ fontSize: isMobile ? 15 : 17 }}>MINIPOS THU NGÂN</strong>
        {!isMobile && <Tag color="blue">Bán hàng quầy</Tag>}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        {username && !isMobile && (
          <span style={{ fontSize: 13 }}>
            Thu ngân: <strong>{username}</strong>
          </span>
        )}
        <Button
          size="small"
          onClick={() => onOpenMyOrders()}
        >
          Đơn của tôi
        </Button>
        <Badge count={pendingRestockCount} size="small">
          <Button
            size="small"
            onClick={() => onOpenRestockHistory()}
          >
            Đề xuất kho
          </Button>
        </Badge>
        <Button size="small" onClick={() => onOpenChangePassword()}>
          Đổi mật khẩu
        </Button>
        {onLogout && (
          <Button size="small" danger type="primary" onClick={onLogout}>
            Đăng xuất
          </Button>
        )}
      </div>
    </div>
  );
}
