import { AppError } from '../../core/errors.js';

// Cửa hàng hoạt động theo giờ Việt Nam (UTC+7), không phụ thuộc múi giờ của máy chủ.
const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

const vietnamToday = () => new Date(Date.now() + VN_OFFSET_MS).toISOString().slice(0, 10);

// YYYYMMDD theo giờ Việt Nam, dùng cho số hóa đơn HD-YYYYMMDD-NNNN.
export const vietnamDateStamp = () => vietnamToday().replace(/-/g, '');

// Khoảng thời gian trọn một ngày theo giờ Việt Nam. Không truyền ngày thì lấy hôm nay.
export const vietnamDayRange = (dateQuery) => {
  let dateStr = vietnamToday();
  if (dateQuery !== undefined && dateQuery !== '') {
    if (typeof dateQuery !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateQuery)) {
      throw new AppError(400, 'Định dạng ngày không hợp lệ. Vui lòng dùng định dạng YYYY-MM-DD');
    }
    dateStr = dateQuery;
  }

  const startOfDay = new Date(`${dateStr}T00:00:00.000+07:00`);
  const endOfDay = new Date(`${dateStr}T23:59:59.999+07:00`);
  if (Number.isNaN(startOfDay.getTime()) || Number.isNaN(endOfDay.getTime())) {
    throw new AppError(400, 'Ngày không hợp lệ');
  }
  return { dateStr, startOfDay, endOfDay };
};
