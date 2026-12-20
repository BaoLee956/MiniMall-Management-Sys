import dotenv from 'dotenv';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import User from '../src/modules/user/user.model.js';

dotenv.config();

const seedAdmin = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);

    const username = process.env.ADMIN_USERNAME || 'admin';
    const password = process.env.ADMIN_PASSWORD || '123';

    const existingAdmin = await User.findOne({ username });
    if (existingAdmin) {
      if (!existingAdmin.isActive || existingAdmin.role !== 'Admin') {
        existingAdmin.isActive = true;
        existingAdmin.role = 'Admin';
        await existingAdmin.save();
        console.log(`Đã kích hoạt lại tài khoản Admin "${username}".`);
      } else {
        console.log(`Tài khoản Admin "${username}" đã tồn tại và đang hoạt động.`);
      }
      return;
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    await User.create({
      username,
      password: hashedPassword,
      role: 'Admin',
      isActive: true,
    });

    console.log(`Khởi tạo tài khoản Admin "${username}" thành công.`);
  } catch (error) {
    console.error('Lỗi khi khởi tạo tài khoản Admin:', error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
};

seedAdmin();
