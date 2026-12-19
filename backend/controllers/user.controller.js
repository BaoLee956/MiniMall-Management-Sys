import bcrypt from 'bcryptjs';
import User from '../models/User.js';

const ALLOWED_ROLES = ['Admin', 'Cashier', 'Inventory'];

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

    if (isActive === undefined && role === undefined) {
      return res.status(400).json({
        success: false,
        message: 'Cần cung cấp trạng thái hoạt động hoặc vai trò để cập nhật',
        data: null,
      });
    }

    if (isActive !== undefined && typeof isActive !== 'boolean') {
      return res.status(400).json({
        success: false,
        message: 'Trạng thái isActive phải là giá trị boolean',
        data: null,
      });
    }

    if (role !== undefined && (typeof role !== 'string' || !ALLOWED_ROLES.includes(role))) {
      return res.status(400).json({
        success: false,
        message: 'Vai trò không hợp lệ. Chỉ chấp nhận Admin, Cashier hoặc Inventory',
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

    if (id === req.user.id && (isActive === false || (role !== undefined && role !== 'Admin'))) {
      return res.status(400).json({
        success: false,
        message: 'Không thể tự khóa hoặc tự hạ quyền tài khoản của chính mình',
        data: null,
      });
    }

    const nextActive = isActive !== undefined ? isActive : targetUser.isActive;
    const nextRole = role !== undefined ? role : targetUser.role;

    const isDeactivatingAdmin =
      targetUser.role === 'Admin' &&
      targetUser.isActive &&
      (!nextActive || nextRole !== 'Admin');

    if (isDeactivatingAdmin) {
      const activeAdminCount = await User.countDocuments({ role: 'Admin', isActive: true });
      if (activeAdminCount <= 1) {
        return res.status(400).json({
          success: false,
          message: 'Hệ thống phải có ít nhất một Admin đang hoạt động',
          data: null,
        });
      }
    }

    targetUser.isActive = nextActive;
    targetUser.role = nextRole;
    await targetUser.save();

    return res.status(200).json({
      success: true,
      message: 'Cập nhật tài khoản nhân viên thành công',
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
