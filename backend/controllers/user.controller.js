import bcrypt from 'bcryptjs';
import User from '../models/User.js';

export const getAllUsers = async (req, res) => {
  try {
    const users = await User.find().select('-password').sort({ createdAt: -1 });
    return res.status(200).json({
      success: true,
      message: 'Lấy danh sách nhân viên thành công',
      data: users,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Lỗi máy chủ khi lấy danh sách nhân viên',
      data: null,
    });
  }
};

export const updateUser = async (req, res) => {
  try {
    const { id } = req.params;
    const { isActive, role } = req.body;

    if (role !== undefined) {
      return res.status(400).json({
        success: false,
        message: 'Vai trò tài khoản được cố định khi tạo, không thể chuyển sang vị trí khác',
        data: null,
      });
    }

    if (typeof isActive !== 'boolean') {
      return res.status(400).json({
        success: false,
        message: 'Vui lòng cung cấp trạng thái hoạt động (isActive) hợp lệ',
        data: null,
      });
    }

    const targetUser = await User.findById(id).select('-password');
    if (!targetUser) {
      return res.status(404).json({
        success: false,
        message: 'Không tìm thấy tài khoản nhân viên',
        data: null,
      });
    }

    if (targetUser.role === 'Admin') {
      return res.status(400).json({
        success: false,
        message: 'Tài khoản Admin duy nhất của hệ thống không thể bị khóa',
        data: null,
      });
    }

    targetUser.isActive = isActive;
    await targetUser.save();

    return res.status(200).json({
      success: true,
      message: 'Cập nhật trạng thái nhân viên thành công',
      data: targetUser,
    });
  } catch (error) {
    if (error.name === 'CastError') {
      return res.status(400).json({
        success: false,
        message: 'ID nhân viên không hợp lệ',
        data: null,
      });
    }
    return res.status(500).json({
      success: false,
      message: 'Lỗi máy chủ khi cập nhật tài khoản nhân viên',
      data: null,
    });
  }
};

export const resetUserPassword = async (req, res) => {
  try {
    const { id } = req.params;
    const { newPassword } = req.body;

    if (typeof newPassword !== 'string' || newPassword.length < 8) {
      return res.status(400).json({
        success: false,
        message: 'Mật khẩu mới phải là chuỗi có ít nhất 8 ký tự',
        data: null,
      });
    }

    const targetUser = await User.findById(id);
    if (!targetUser) {
      return res.status(404).json({
        success: false,
        message: 'Không tìm thấy tài khoản nhân viên',
        data: null,
      });
    }

    const salt = await bcrypt.genSalt(10);
    targetUser.password = await bcrypt.hash(newPassword, salt);
    await targetUser.save();

    return res.status(200).json({
      success: true,
      message: `Đã đặt lại mật khẩu cho tài khoản "${targetUser.username}"`,
      data: null,
    });
  } catch (error) {
    if (error.name === 'CastError') {
      return res.status(400).json({
        success: false,
        message: 'ID nhân viên không hợp lệ',
        data: null,
      });
    }
    return res.status(500).json({
      success: false,
      message: 'Lỗi máy chủ khi đặt lại mật khẩu',
      data: null,
    });
  }
};
