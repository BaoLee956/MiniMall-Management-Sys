import { Empty } from 'antd';

// Trạng thái rỗng (bảng, danh sách, giỏ hàng). Đặt làm renderEmpty mặc định trong app/providers.js.
export default function EmptyState({ description = 'Chưa có dữ liệu', style }) {
  return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={description} style={style} />;
}
