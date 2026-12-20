'use client';

import { useState } from 'react';
import { Button, Form, Input, Modal, Table } from 'antd';
import { apiRequest, notifyApiError } from '@/lib/api';
import { MoneyText, StatusTag, formatVnd, orderStatusTone } from '@/components/ui';

const detailColumns = [
  {
    title: 'Sản phẩm',
    dataIndex: 'productId',
    key: 'productId',
    render: (p) => p?.name || 'Sản phẩm',
  },
  { title: 'SL', dataIndex: 'quantity', key: 'quantity', align: 'right' },
  { title: 'Đơn giá', dataIndex: 'unitPrice', key: 'unitPrice', align: 'right', render: formatVnd },
  { title: 'Thành tiền', dataIndex: 'subTotal', key: 'subTotal', align: 'right', render: formatVnd },
];

// Chi tiết hóa đơn (báo cáo Admin) và modal hủy hóa đơn & hoàn kho.
export default function OrderDetailModal({ detailData, loading, onClose, onCancelled, messageApi }) {
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelForm] = Form.useForm();

  const closeCancel = () => {
    setCancelOpen(false);
    cancelForm.resetFields();
  };

  const handleCancelOrder = async (values) => {
    if (!detailData?.order?._id) return;
    setCancelling(true);
    try {
      const result = await apiRequest(`/orders/${detailData.order._id}/cancel`, {
        method: 'POST',
        body: { cancelReason: values.cancelReason.trim() },
      });
      messageApi.success(result.message || 'Hủy hóa đơn thành công');
      setCancelOpen(false);
      cancelForm.resetFields();
      onCancelled();
    } catch (error) {
      notifyApiError(messageApi, error, 'Không thể hủy hóa đơn');
    } finally {
      setCancelling(false);
    }
  };

  const order = detailData?.order;
  const closeButton = (
    <Button key="close" onClick={onClose}>
      Đóng
    </Button>
  );

  return (
    <>
      <Modal
        title="Chi tiết hóa đơn"
        open={Boolean(detailData) || loading}
        onCancel={onClose}
        footer={
          order?.status === 'COMPLETED'
            ? [
                closeButton,
                <Button key="cancel" danger type="primary" onClick={() => setCancelOpen(true)}>
                  Hủy hóa đơn
                </Button>,
              ]
            : [closeButton]
        }
        width={650}
        style={{ maxWidth: 'calc(100vw - 24px)' }}
        destroyOnHidden
      >
        {detailData && (
          <div>
            <p style={{ marginBottom: 6 }}>
              <strong>Số hóa đơn:</strong> {order.orderNo || order._id}
            </p>
            <p style={{ marginBottom: 6 }}>
              <strong>Thu ngân:</strong> {order.cashierId?.username || '-'} —{' '}
              <strong>Trạng thái:</strong> <StatusTag tone={orderStatusTone(order.status)}>{order.status}</StatusTag>
            </p>
            <p style={{ marginBottom: 6 }}>
              <strong>Phương thức:</strong> {order.paymentMethod}
              {order.paymentRef ? ` (Mã tham chiếu: ${order.paymentRef})` : ''}
            </p>
            {order.amountReceived !== null && order.amountReceived !== undefined && (
              <p style={{ marginBottom: 6 }}>
                <strong>Khách đưa:</strong> <MoneyText value={order.amountReceived} /> —{' '}
                <strong>Tiền thối:</strong> <MoneyText value={order.changeAmount} />
              </p>
            )}
            <Table
              rowKey="_id"
              columns={detailColumns}
              dataSource={detailData.details || []}
              scroll={{ x: 'max-content' }}
              pagination={false}
              size="small"
              bordered
              style={{ marginTop: 12 }}
            />
            <div style={{ textAlign: 'right', marginTop: 12, fontSize: 16, fontWeight: 'bold' }}>
              Tổng tiền: {formatVnd(order.totalAmount)}
            </div>
          </div>
        )}
      </Modal>

      <Modal title="Hủy hóa đơn & Hoàn kho" open={cancelOpen} onCancel={closeCancel} footer={null} destroyOnHidden>
        <Form form={cancelForm} layout="vertical" onFinish={handleCancelOrder} style={{ marginTop: 12 }}>
          <Form.Item
            name="cancelReason"
            label="Lý do hủy hóa đơn"
            rules={[{ required: true, message: 'Vui lòng nhập lý do hủy hóa đơn!' }]}
          >
            <Input.TextArea rows={3} placeholder="Nhập lý do hủy đơn (bắt buộc)" />
          </Form.Item>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <Button onClick={closeCancel}>Đóng</Button>
            <Button type="primary" danger htmlType="submit" loading={cancelling}>
              Xác nhận hủy đơn
            </Button>
          </div>
        </Form>
      </Modal>
    </>
  );
}
