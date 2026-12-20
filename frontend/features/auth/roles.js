// Trang chính của từng vai trò. Vào route của vai trò khác thì bị chuyển về đây.
export const ROLE_HOME = {
  Admin: '/admin/products',
  Cashier: '/pos',
  Inventory: '/inventory',
};

export const homeFor = (session) => (session ? ROLE_HOME[session.role] || '/login' : '/login');
