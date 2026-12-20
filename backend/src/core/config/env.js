// Biến môi trường bắt buộc. Thiếu biến nào thì server dừng ngay khi khởi động,
// thay vì chạy với giá trị mặc định ai cũng biết (ví dụ JWT secret).
const REQUIRED_VARS = ['MONGODB_URI', 'JWT_SECRET'];
const PLACEHOLDER_SECRETS = new Set(['your_jwt_secret_key_here', 'secret_key']);

export const validateEnv = (env = process.env) => {
  const errors = [];
  for (const name of REQUIRED_VARS) {
    if (typeof env[name] !== 'string' || !env[name].trim()) {
      errors.push(`Thiếu biến môi trường ${name}`);
    }
  }
  if (env.JWT_SECRET && PLACEHOLDER_SECRETS.has(env.JWT_SECRET.trim())) {
    errors.push('JWT_SECRET đang là giá trị mẫu, hãy đặt một chuỗi ngẫu nhiên');
  }
  return errors;
};

export const getJwtSecret = () => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET chưa được cấu hình');
  }
  return secret;
};
