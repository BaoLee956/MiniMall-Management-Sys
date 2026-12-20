'use client';

import { Button, Modal, Table, Tag } from 'antd';

// Danh sách hóa đơn của thu ngân theo ngày, kèm nút in lại.
export default function MyOrdersModal({
  open,
  onClose,
  date: myOrdersDate,
  onDateChange,
  onRefresh,
  orders: myOrders,
  loading: loadingMyOrders,
  reprintingId,
  onReprint,
  isMobile,
}) {
  return (
    <Modal
      title="Đơn hàng của tôi (In lại hóa đơn)"
      open={open}
      onCancel={onClose}
      footer={[
        <Button key="close" type="primary" onClick={onClose}>
          Đóng
        </Button>,
      ]}
      width={isMobile ? '95%' : 820}
      style={{ maxWidth: 'calc(100vw - 24px)' }}
      destroyOnHidden
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12, flexWrap: 'wrap' }}>
        <span style={{ fontWeight: 600 }}>Ngày bán:</span>
        <input
          type="date"
          value={myOrdersDate}
          onChange={(e) => {
            if (e.target.value) {
              onDateChange(e.target.value);
            }
          }}
          style={{
            padding: '4px 10px',
            border: '1px solid #d9d9d9',
            borderRadius: 6,
            fontSize: 13,
          }}
        />
        <Button size="small" onClick={() => onRefresh()} loading={loadingMyOrders}>
          Làm mới
        </Button>
      </div>
      <Table
        rowKey="_id"
        size="small"
        loading={loadingMyOrders}
        scroll={{ x: 'max-content' }}
        pagination={{ pageSize: 6 }}
        dataSource={myOrders}
        columns={[
          {
            title: 'Số hóa đơn',
            dataIndex: 'orderNo',
            key: 'orderNo',
            render: (orderNo, record) => <code>{orderNo || record._id}</code>,
          },
          {
            title: 'Thời gian',
            dataIndex: 'createdAt',
            key: 'createdAt',
            render: (v) => (v ? new Date(v).toLocaleString('vi-VN') : '-'),
          },
          {
            title: 'Thanh toán',
            dataIndex: 'paymentMethod',
            key: 'paymentMethod',
            render: (m) => <Tag>{m}</Tag>,
          },
          {
            title: 'Tổng tiền',
            dataIndex: 'totalAmount',
            key: 'totalAmount',
            align: 'right',
            render: (v) => <strong>{Number(v || 0).toLocaleString('vi-VN')} đ</strong>,
          },
          {
            title: 'Trạng thái',
            dataIndex: 'status',
            key: 'status',
            render: (s) => (
              <Tag color={s === 'COMPLETED' ? 'green' : 'red'}>
                {s === 'COMPLETED' ? 'Hoàn thành' : 'Đã hủy'}
              </Tag>
            ),
          },
          {
            title: 'Thao tác',
            key: 'reprint',
            render: (_, record) => (
              <Button
                size="small"
                loading={reprintingId === record._id}
                onClick={() => onReprint(record._id)}
              >
                In lại
              </Button>
            ),
          },
        ]}
      />
    </Modal>
  );
}
