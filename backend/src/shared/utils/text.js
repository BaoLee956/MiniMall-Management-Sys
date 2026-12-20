export const normalizeVietnamese = (text) => {
  if (typeof text !== 'string') return '';
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
};

// Thoát ký tự đặc biệt để dùng chuỗi người dùng nhập trong RegExp an toàn.
export const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Điều kiện tìm theo tên, không phân biệt hoa thường và khớp toàn bộ chuỗi.
export const exactNameRegex = (name) => ({ $regex: `^${escapeRegex(name)}$`, $options: 'i' });
