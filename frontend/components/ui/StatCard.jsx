import { Card, Statistic } from 'antd';
import { colors } from '@/theme/theme';
import { formatVnd } from '@/components/ui/MoneyText';

const TONE_COLORS = { success: colors.success, warning: colors.warning, error: colors.error };

// Thẻ KPI: tiêu đề + con số. money: hiển thị theo định dạng VND (1.234.567 đ).
// tone: success | warning | error tô màu con số.
export default function StatCard({ title, value, suffix, tone, money = false }) {
  const color = TONE_COLORS[tone];
  return (
    <Card size="small" style={{ height: '100%' }}>
      <Statistic
        title={title}
        value={value || 0}
        suffix={money ? undefined : suffix}
        formatter={money ? (v) => formatVnd(v) : undefined}
        styles={color ? { content: { color } } : undefined}
      />
    </Card>
  );
}
