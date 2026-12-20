import dotenv from 'dotenv';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import User from '../src/modules/user/user.model.js';

dotenv.config();

// Tạo tài khoản demo Thu ngân và Kiểm kho (trước đây do script test-auth.js cũ tạo).
const DEMO_STAFF = [
  { username: 'cashier', role: 'Cashier' },
  { username: 'inventory', role: 'Inventory' },
];
const DEMO_PASSWORD = process.env.DEMO_STAFF_PASSWORD || '12345678';

const seedStaff = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);

    for (const { username, role } of DEMO_STAFF) {
      const existing = await User.findOne({ username });
      if (existing) {
        console.log(`Tài khoản "${username}" đã tồn tại (vai trò ${existing.role}), bỏ qua.`);
        continue;
      }
      await User.create({
        username,
        password: await bcrypt.hash(DEMO_PASSWORD, 10),
        role,
        isActive: true,
      });
      console.log(`Đã tạo tài khoản ${role} "${username}".`);
    }
  } catch (error) {
    console.error('Lỗi khi tạo tài khoản demo:', error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
};

seedStaff();
