import dotenv from 'dotenv';
import { validateEnv } from './core/config/env.js';

dotenv.config();

const envErrors = validateEnv();
if (envErrors.length > 0) {
  console.error('Không thể khởi động máy chủ:');
  for (const message of envErrors) console.error(`- ${message}`);
  console.error('Xem hướng dẫn cấu hình trong backend/.env.example');
  process.exit(1);
}

const { default: connectDB } = await import('./core/db.js');
const { default: app } = await import('./app.js');

await connectDB();

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Máy chủ đang lắng nghe tại cổng ${PORT}`);
});
