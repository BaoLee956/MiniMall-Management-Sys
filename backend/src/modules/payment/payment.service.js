import crypto from 'crypto';
import PaymentSession from './paymentSession.model.js';
import Product from '../product/product.model.js';
import { AppError } from '../../core/errors.js';
import { getLanAddresses } from './lan.js';

const SESSION_TTL_MS = 10 * 60 * 1000;
const SANDBOX_OTP = '123456';
const SANDBOX_MERCHANT = 'MINIPOS STORE';
const NOT_FOUND = 'Không tìm thấy giao dịch';
const NOT_PENDING = 'Giao dịch không còn ở trạng thái chờ thanh toán';

const generateRef = (method) =>
  `${method === 'BANKING' ? 'BANK' : 'MOMO'}${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

// Phiên PENDING quá hạn được coi là EXPIRED (không cần job dọn dẹp).
const effectiveStatus = (session) =>
  session.status === 'PENDING' && session.expiresAt.getTime() <= Date.now() ? 'EXPIRED' : session.status;

const isPaid = (status) => status === 'PAID' || status === 'CONSUMED';

const findByRef = async (ref) => {
  const session = await PaymentSession.findOne({ ref });
  if (!session) throw new AppError(404, NOT_FOUND);
  return session;
};

// Thu ngân chỉ xem/hủy phiên do mình tạo (Admin xem được tất cả).
const findOwnedByRef = async (ref, user, forbiddenMessage) => {
  const session = await findByRef(ref);
  if (user.role !== 'Admin' && session.createdBy.toString() !== user.id) {
    throw new AppError(403, forbiddenMessage);
  }
  return session;
};

const publicView = (session) => ({
  ref: session.ref,
  method: session.method,
  amount: session.amount,
  status: effectiveStatus(session),
  expiresAt: session.expiresAt,
  paidAt: session.paidAt,
  transId: session.transId,
});

// Tạo phiên chờ khách thanh toán. Số tiền tính lại từ giá trong hệ thống, không tin số tiền từ quầy.
export const createSession = async (userId, { method, items }) => {
  const products = await Product.find({ _id: { $in: [...items.keys()] }, isActive: true });
  if (products.length !== items.size) {
    throw new AppError(400, 'Có sản phẩm không tồn tại hoặc đã ngừng kinh doanh');
  }
  const amount = products.reduce((sum, p) => sum + p.retailPrice * items.get(p._id.toString()), 0);

  let session = null;
  // Mã giao dịch ngẫu nhiên 8 ký tự hex; trùng thì thử lại vài lần.
  for (let attempt = 0; attempt < 5 && !session; attempt += 1) {
    try {
      session = await PaymentSession.create({
        ref: generateRef(method),
        method,
        amount,
        expiresAt: new Date(Date.now() + SESSION_TTL_MS),
        createdBy: userId,
      });
    } catch (error) {
      if (error.code !== 11000) throw error;
    }
  }
  if (!session) throw new AppError(500, 'Không thể tạo mã giao dịch, vui lòng thử lại');

  return {
    ref: session.ref,
    method: session.method,
    amount: session.amount,
    status: effectiveStatus(session),
    expiresAt: session.expiresAt,
    sandboxPath: `/momo-sandbox?ref=${session.ref}`,
    ...getLanAddresses(),
  };
};

export const getStatus = async (ref, user) =>
  publicView(await findOwnedByRef(ref, user, 'Bạn không có quyền xem giao dịch này'));

export const cancelSession = async (ref, user) => {
  const session = await findOwnedByRef(ref, user, 'Bạn không có quyền hủy giao dịch này');
  if (isPaid(session.status)) {
    throw new AppError(400, 'Khách đã thanh toán, không thể hủy giao dịch');
  }
  session.status = 'CANCELLED';
  await session.save();
  return { ref: session.ref, status: session.status };
};

// Trang sandbox (điện thoại khách) không đăng nhập, chỉ thấy thông tin cần để xác nhận.
export const getSandboxView = async (ref) => ({ ...publicView(await findByRef(ref)), merchant: SANDBOX_MERCHANT });

export const sandboxPay = async (ref, { otp, simulate }) => {
  const session = await findByRef(ref);

  const status = effectiveStatus(session);
  if (status === 'EXPIRED') throw new AppError(400, 'Giao dịch đã hết hạn, vui lòng yêu cầu thu ngân tạo mã mới');
  if (status === 'CANCELLED') throw new AppError(400, 'Giao dịch đã bị hủy');
  if (isPaid(status)) throw new AppError(400, 'Giao dịch đã được thanh toán trước đó');

  if (simulate === 'INSUFFICIENT_BALANCE') {
    throw new AppError(
      400,
      session.method === 'BANKING'
        ? 'Số dư tài khoản ngân hàng không đủ để thực hiện giao dịch'
        : 'Số dư ví MoMo không đủ để thực hiện giao dịch'
    );
  }
  if (otp !== SANDBOX_OTP) throw new AppError(400, 'Mã OTP không chính xác');

  const transId = `${session.method === 'BANKING' ? 'BK' : 'MM'}${Date.now()}${crypto.randomInt(100, 999)}`;
  // Điều kiện PENDING + còn hạn trong cùng câu lệnh: hai lần bấm "Thanh toán" chỉ một lần thành công.
  const updated = await PaymentSession.findOneAndUpdate(
    { ref, status: 'PENDING', expiresAt: { $gt: new Date() } },
    { status: 'PAID', paidAt: new Date(), transId },
    { new: true }
  );
  if (!updated) throw new AppError(400, NOT_PENDING);

  return {
    ref: updated.ref,
    method: updated.method,
    amount: updated.amount,
    status: updated.status,
    paidAt: updated.paidAt,
    transId: updated.transId,
  };
};

export const sandboxDecline = async (ref) => {
  const updated = await PaymentSession.findOneAndUpdate({ ref, status: 'PENDING' }, { status: 'CANCELLED' }, { new: true });
  if (!updated) throw new AppError(400, NOT_PENDING);
  return { ref: updated.ref, status: updated.status };
};
