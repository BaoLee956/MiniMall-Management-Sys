'use client';

import { Button, Input, Select, Table, Tag } from 'antd';

// Cột trái: tìm kiếm, lọc danh mục, quét mã và bảng sản phẩm.
export default function ProductPanel({
  searchText,
  onSearchTextChange,
  selectedCategory,
  onCategoryChange,
  categories,
  products,
  loadingProducts,
  pendingRestockProductIds,
  onAddToCart,
  onOpenRestock,
  onOpenCamera,
  isStacked,
  isMobile,
}) {
  const productColumns = [
    {
      title: 'Mã vạch',
      dataIndex: 'barcode',
      key: 'barcode',
      width: 145,
      responsive: ['sm'],
      render: (code) => <code style={{ fontSize: 12 }}>{code}</code>,
    },
    {
      title: 'Tên sản phẩm',
      dataIndex: 'name',
      key: 'name',
      render: (name, record) => (
        <div>
          <span style={{ fontWeight: 600 }}>{name}</span>
          {record.categoryId?.name && (
            <Tag style={{ marginLeft: 8, fontSize: 11 }}>{record.categoryId.name}</Tag>
          )}
        </div>
      ),
    },
    {
      title: 'Giá bán',
      dataIndex: 'retailPrice',
      key: 'retailPrice',
      width: 115,
      align: 'right',
      render: (price) => (
        <strong style={{ color: '#cf1322' }}>
          {Number(price || 0).toLocaleString('vi-VN')} đ
        </strong>
      ),
    },
    {
      title: 'Tồn kho',
      dataIndex: 'stock',
      key: 'stock',
      width: 100,
      align: 'center',
      render: (stockVal) => {
        const stock = Number(stockVal ?? 0);
        return stock <= 0 ? (
          <Tag color="red">Hết hàng</Tag>
        ) : (
          <Tag color="green">Tồn: {stock}</Tag>
        );
      },
    },
    {
      title: 'Thao tác',
      key: 'add',
      width: 175,
      align: 'right',
      render: (_, record) => {
        const stock = Number(record.stock ?? 0);
        const minStock = Number(record.minStock ?? 10);
        const isLowOrOut = stock <= minStock;
        const alreadyPending = pendingRestockProductIds.has(record._id);

        return (
          <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 6 }}>
            {isLowOrOut &&
              (alreadyPending ? (
                <Tag color="gold" style={{ margin: 0 }}>
                  Đã báo kho
                </Tag>
              ) : (
                <Button
                  size="small"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenRestock(record);
                  }}
                >
                  Báo nhập
                </Button>
              ))}
            <Button
              type="primary"
              size="small"
              disabled={stock <= 0}
              onClick={(e) => {
                e.stopPropagation();
                onAddToCart(record);
              }}
            >
              + Thêm
            </Button>
          </div>
        );
      },
    },
  ];

  return (
    <div
      style={{
        background: '#fff',
        padding: isMobile ? '10px' : '12px 14px',
        borderRadius: 8,
        border: '1px solid #f0f0f0',
        display: 'flex',
        flexDirection: 'column',
        flex: isStacked ? 'none' : 1,
        overflow: isStacked ? 'visible' : 'hidden',
        gap: 12,
      }}
    >
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <Input
          placeholder="Tìm tên sản phẩm (không cần gõ dấu, VD: dau, sua tuoi)..."
          value={searchText}
          onChange={(e) => onSearchTextChange(e.target.value)}
          allowClear
          style={{ flex: '2 1 190px', minWidth: 0 }}
        />
        <Select
          value={selectedCategory}
          onChange={(val) => onCategoryChange(val)}
          style={{ flex: '1 1 150px', minWidth: 140 }}
        >
          <Select.Option value="">Tất cả danh mục</Select.Option>
          {categories.map((cat) => (
            <Select.Option key={cat._id} value={cat._id}>
              {cat.name}
            </Select.Option>
          ))}
        </Select>
        <Button
          onClick={onOpenCamera}
          title="Mở camera quét mã vạch (F2)"
          style={{
            background: '#13c2c2',
            color: '#fff',
            borderColor: '#13c2c2',
            fontWeight: 600,
            paddingInline: 18,
            flexShrink: 0,
          }}
        >
          Quét mã
        </Button>
      </div>

      <div style={{ flex: isStacked ? 'none' : 1, overflowY: isStacked ? 'visible' : 'auto' }}>
        <Table
          rowKey="_id"
          columns={productColumns}
          dataSource={products}
          loading={loadingProducts}
          size="small"
          scroll={{ x: 520 }}
          pagination={{ pageSize: isStacked ? 6 : 10, size: 'small' }}
          onRow={(record) => {
            const out = Number(record.stock ?? 0) <= 0;
            return {
              onClick: () => {
                if (!out) onAddToCart(record);
              },
              style: {
                cursor: out ? 'not-allowed' : 'pointer',
                opacity: out ? 0.55 : 1,
              },
            };
          }}
        />
      </div>
    </div>
  );
}
