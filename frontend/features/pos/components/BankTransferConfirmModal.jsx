'use client';

import { Modal } from 'antd';

// Xác nhận đã nhận chuyển khoản VietQR thật trước khi tạo đơn.
export default function BankTransferConfirmModal({
  open,
  onConfirm,
  onCancel,
  totalAmount,
  paymentRef,
  confirmLoading,
}) {
  return (
    <Modal
      title="Xác nhận thanh toán Ngân hàng"
      open={open}
      onOk={() => onConfirm()}
      onCancel={onCancel}
      okText={`Đã nhận đủ ${totalAmount.toLocaleString('vi-VN')} đ`}
      cancelText="Chưa nhận / Đóng"
      confirmLoading={confirmLoading}
      destroyOnHidden
    >
      <p style={{ fontSize: '15px', marginBottom: '8px' }}>
        Xác nhận bạn đã kiểm tra tài khoản và nhận đủ{' '}
        <strong>{totalAmount.toLocaleString('vi-VN')} đ</strong> qua{' '}
        <strong>Ngân hàng (VietQR)</strong>?
      </p>
      {paymentRef && (
        <p style={{ color: '#555', margin: 0 }}>
          Mã tham chiếu giao dịch: <strong>{paymentRef}</strong>
        </p>
      )}
    </Modal>
  );
}
