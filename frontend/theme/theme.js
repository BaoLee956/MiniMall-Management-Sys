// Design token của MiniMall. Mọi màn hình lấy màu/cỡ chữ/kích thước từ đây
// (qua ConfigProvider của Ant Design) thay vì tự viết mã màu.
// Mô tả từng token: docs/DESIGN_TOKENS.md.

export const colors = {
  primary: '#15803d', // xanh lá đậm: nút chính, link, mục đang chọn
  primaryDark: '#0f3d24', // nền thanh điều hướng / header
  primaryDarker: '#0a2b19', // nền khối logo trên thanh điều hướng
  pageBg: '#f4f6f5', // nền trang
  // Cảnh báo, lỗi, thành công: giữ chuẩn Ant Design.
  success: '#389e0d',
  warning: '#d46b08',
  error: '#cf1322',
  textMuted: '#8c8c8c',
};

export const fontFamily =
  "var(--font-be-vietnam-pro), 'Be Vietnam Pro', -apple-system, 'Segoe UI', Roboto, Arial, sans-serif";

// Token dùng chung cho mọi khu vực.
export const baseTheme = {
  token: {
    colorPrimary: colors.primary,
    colorLink: colors.primary,
    colorSuccess: colors.success,
    colorBgLayout: colors.pageBg,
    fontFamily,
    borderRadius: 8,
  },
  components: {
    Layout: {
      headerBg: colors.primaryDark,
      siderBg: colors.primaryDark,
      triggerBg: colors.primaryDarker,
    },
    Menu: {
      darkItemBg: colors.primaryDark,
      darkSubMenuItemBg: colors.primaryDarker,
      darkItemSelectedBg: colors.primary,
    },
  },
};

// POS và Kiểm kho: nút/ô nhập cỡ lớn để thao tác trên tablet, màn cảm ứng.
export const operatorTheme = {
  token: {
    fontSize: 15,
    controlHeight: 40,
    controlHeightLG: 48,
    controlHeightSM: 32,
  },
  components: {
    Table: { cellPaddingBlock: 12 },
  },
};

// Admin: cỡ gọn để xem được nhiều dữ liệu trên một màn hình.
export const adminTheme = {
  token: {
    fontSize: 14,
    controlHeight: 32,
    controlHeightLG: 40,
    controlHeightSM: 24,
  },
  components: {
    Table: { cellPaddingBlock: 8 },
  },
};
