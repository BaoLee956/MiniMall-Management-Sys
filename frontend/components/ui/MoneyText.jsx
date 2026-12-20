import { colors } from '@/theme/theme';

// Định dạng tiền VND: 1234567 -> "1.234.567 đ". Dùng cho chuỗi (cột bảng, okText, tiêu đề).
export const formatVnd = (value) => `${Number(value || 0).toLocaleString('vi-VN')} đ`;

const TONE_COLORS = {
  error: colors.error,
  success: colors.success,
  warning: colors.warning,
  muted: colors.textMuted,
};

// Số tiền VND, không xuống dòng giữa số và "đ".
// tone: error | success | warning | muted (bỏ trống = màu chữ thường).
export default function MoneyText({ value, strong = false, tone, style }) {
  const Element = strong ? 'strong' : 'span';
  return (
    <Element style={{ whiteSpace: 'nowrap', color: TONE_COLORS[tone], ...style }}>{formatVnd(value)}</Element>
  );
}
