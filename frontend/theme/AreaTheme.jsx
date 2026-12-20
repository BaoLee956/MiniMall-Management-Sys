'use client';

import { ConfigProvider } from 'antd';
import { adminTheme, operatorTheme } from '@/theme/theme';

const AREA_THEMES = { admin: adminTheme, operator: operatorTheme };

// Bọc một khu vực để áp cỡ riêng: area="operator" (POS, Kiểm kho) hoặc "admin".
// Token khu vực được trộn lên baseTheme của ConfigProvider gốc.
export default function AreaTheme({ area, children }) {
  return <ConfigProvider theme={AREA_THEMES[area]}>{children}</ConfigProvider>;
}
