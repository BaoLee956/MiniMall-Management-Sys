'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Layout,
  Menu,
  Drawer,
  Grid,
  Table,
  Button,
  Modal,
  Form,
  Input,
  InputNumber,
  Select,
  Tag,
  Card,
  Statistic,
  Alert,
  Space,
  Switch,
  Badge,
  Row,
  Col,
  Typography,
  message,
} from 'antd';
import { getApiBase, getAuthHeaders } from '@/lib/api';
import ChangePasswordModal from '@/components/ChangePasswordModal';

const { Sider, Header, Content } = Layout;
const { Title } = Typography;

const SECTION_TITLES = {
  requests: 'Đề xuất nhập hàng từ Quầy',
  alerts: 'Cảnh báo thiếu hàng & Nhập kho',
  batches: 'Quản lý Lô hàng & Kiểm kê',
  fefo: 'Cảnh báo Hạn sử dụng (FEFO)',
  thresholds: 'Thiết lập Định mức tồn tối thiểu',
  logs: 'Thẻ kho (Lịch sử biến động)',
};

const ACTION_LABELS = {
  IMPORT: { label: 'Nhập kho', color: 'green' },
  ADJUST: { label: 'Kiểm kê', color: 'blue' },
  DISPOSE: { label: 'Xuất hủy', color: 'red' },
};

const buildSuggestedBatchCode = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const suffix = Math.floor(100 + Math.random() * 900);
  return `LO-${y}${m}${d}-${suffix}`;
};

export default function InventoryScreen({ username, onLogout, onUnauthorized }) {
  const [activeMenu, setActiveMenu] = useState('alerts');
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const screens = Grid.useBreakpoint();
  const isMobile = screens.md === false;
  const [loading, setLoading] = useState(false);
  const [products, setProducts] = useState([]);
  const [lowStockItems, setLowStockItems] = useState([]);
  const [fefoBatches, setFefoBatches] = useState([]);
  const [batchesData, setBatchesData] = useState({ totalStock: 0, batches: [] });
  const [logs, setLogs] = useState([]);
  const [restockRequests, setRestockRequests] = useState([]);

  const [fefoDays, setFefoDays] = useState(30);
  const [includeExpired, setIncludeExpired] = useState(true);
  const [logActionFilter, setLogActionFilter] = useState('');
  const [restockStatusFilter, setRestockStatusFilter] = useState('');
  const [productSearch, setProductSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  const [importOpen, setImportOpen] = useState(false);
  const [adjustBatchTarget, setAdjustBatchTarget] = useState(null);
  const [disposeBatchTarget, setDisposeBatchTarget] = useState(null);
  const [minStockTarget, setMinStockTarget] = useState(null);
  const [fulfillTarget, setFulfillTarget] = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [changePasswordOpen, setChangePasswordOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [importForm] = Form.useForm();
  const [adjustForm] = Form.useForm();
  const [disposeForm] = Form.useForm();
  const [minStockForm] = Form.useForm();
  const [fulfillForm] = Form.useForm();
  const [rejectForm] = Form.useForm();
  const [messageApi, contextHolder] = message.useMessage();

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(productSearch);
    }, 300);
    return () => clearTimeout(timer);
  }, [productSearch]);

  const fetchAllData = useCallback(async () => {
    setLoading(true);
    try {
      const apiBase = getApiBase();
      const productParams = new URLSearchParams({ includeStock: 'true' });
      if (debouncedSearch.trim()) {
        productParams.set('search', debouncedSearch.trim());
      }

      const logParams = new URLSearchParams({ limit: '100' });
      if (logActionFilter) {
        logParams.set('action', logActionFilter);
      }

      const [productsRes, lowRes, fefoRes, batchesRes, logsRes, restockRes] = await Promise.all([
        fetch(`${apiBase}/products?${productParams.toString()}`, { headers: getAuthHeaders() }),
        fetch(`${apiBase}/inventory/low-stock`, { headers: getAuthHeaders() }),
        fetch(`${apiBase}/inventory/fefo?days=${fefoDays}`, { headers: getAuthHeaders() }),
        fetch(`${apiBase}/inventory?includeExpired=${includeExpired ? 'true' : 'false'}`, {
          headers: getAuthHeaders(),
        }),
        fetch(`${apiBase}/inventory/logs?${logParams.toString()}`, { headers: getAuthHeaders() }),
        fetch(`${apiBase}/restock-requests?limit=100`, { headers: getAuthHeaders() }),
      ]);

      if (
        productsRes.status === 401 ||
        lowRes.status === 401 ||
        fefoRes.status === 401 ||
        batchesRes.status === 401 ||
        logsRes.status === 401 ||
        restockRes.status === 401
      ) {
        if (onUnauthorized) onUnauthorized();
        return;
      }

      const [productsJson, lowJson, fefoJson, batchesJson, logsJson, restockJson] = await Promise.all([
        productsRes.json(),
        lowRes.json(),
        fefoRes.json(),
        batchesRes.json(),
        logsRes.json(),
        restockRes.json(),
      ]);

      if (productsRes.ok && productsJson.success) {
        setProducts(productsJson.data || []);
      }
      if (lowRes.ok && lowJson.success) {
        setLowStockItems(lowJson.data || []);
      }
      if (fefoRes.ok && fefoJson.success) {
        setFefoBatches(fefoJson.data || []);
      }
      if (batchesRes.ok && batchesJson.success) {
        setBatchesData(batchesJson.data || { totalStock: 0, batches: [] });
      }
      if (logsRes.ok && logsJson.success) {
        setLogs(logsJson.data || []);
      }
      if (restockRes.ok && restockJson.success) {
        setRestockRequests(restockJson.data || []);
      }
    } catch {
      messageApi.error('Lỗi kết nối máy chủ khi tải dữ liệu kho');
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, fefoDays, includeExpired, logActionFilter, messageApi, onUnauthorized]);

  useEffect(() => {
    fetchAllData();
  }, [fetchAllData]);

  const openImportModal = (presetProductId = undefined) => {
    importForm.resetFields();
    importForm.setFieldsValue({
      productId: presetProductId,
      batchCode: buildSuggestedBatchCode(),
      quantity: 20,
    });
    setImportOpen(true);
  };

  const openFulfillModal = (requestDoc) => {
    setFulfillTarget(requestDoc);
    fulfillForm.setFieldsValue({
      batchCode: buildSuggestedBatchCode(),
      quantity: requestDoc.requestedQuantity || 20,
      resolutionNote: `Đã nhập đáp ứng đề xuất của ${requestDoc.requestedBy?.username || 'thu ngân'}`,
    });
  };

  const handleFulfillSubmit = async (values) => {
    if (!fulfillTarget) return;
    setSubmitting(true);
    try {
      const response = await fetch(`${getApiBase()}/restock-requests/${fulfillTarget._id}/fulfill`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          batchCode: values.batchCode.trim(),
          quantity: Number(values.quantity),
          costPrice: Number(values.costPrice),
          expirationDate: values.expirationDate ? values.expirationDate : null,
          resolutionNote: values.resolutionNote ? values.resolutionNote.trim() : '',
        }),
      });
      if (response.status === 401) {
        if (onUnauthorized) onUnauthorized();
        return;
      }
      const result = await response.json();
      if (response.ok && result.success) {
        messageApi.success(result.message || 'Đã nhập hàng và hoàn tất đề xuất!');
        setFulfillTarget(null);
        fulfillForm.resetFields();
        fetchAllData();
      } else {
        messageApi.error(result.message || 'Không thể xử lý đề xuất nhập hàng!');
      }
    } catch {
      messageApi.error('Lỗi kết nối máy chủ khi xử lý đề xuất!');
    } finally {
      setSubmitting(false);
    }
  };

  const openRejectModal = (requestDoc) => {
    setRejectTarget(requestDoc);
    rejectForm.setFieldsValue({ resolutionNote: '' });
  };

  const handleRejectSubmit = async (values) => {
    if (!rejectTarget) return;
    setSubmitting(true);
    try {
      const response = await fetch(`${getApiBase()}/restock-requests/${rejectTarget._id}/reject`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ resolutionNote: values.resolutionNote.trim() }),
      });
      if (response.status === 401) {
        if (onUnauthorized) onUnauthorized();
        return;
      }
      const result = await response.json();
      if (response.ok && result.success) {
        messageApi.success(result.message || 'Đã từ chối đề xuất nhập hàng');
        setRejectTarget(null);
        rejectForm.resetFields();
        fetchAllData();
      } else {
        messageApi.error(result.message || 'Không thể từ chối đề xuất!');
      }
    } catch {
      messageApi.error('Lỗi kết nối máy chủ khi từ chối đề xuất!');
    } finally {
      setSubmitting(false);
    }
  };

  const handleImportSubmit = async (values) => {
    setSubmitting(true);
    try {
      const response = await fetch(`${getApiBase()}/inventory/import`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          productId: values.productId,
          batchCode: values.batchCode.trim(),
          quantity: Number(values.quantity),
          costPrice: Number(values.costPrice),
          expirationDate: values.expirationDate ? values.expirationDate : null,
          reason: values.reason ? values.reason.trim() : 'Nhập kho lô mới',
        }),
      });
      if (response.status === 401) {
        if (onUnauthorized) onUnauthorized();
        return;
      }
      const result = await response.json();
      if (response.ok && result.success) {
        messageApi.success(result.message || 'Nhập kho thành công!');
        setImportOpen(false);
        importForm.resetFields();
        fetchAllData();
      } else {
        messageApi.error(result.message || 'Nhập kho thất bại!');
      }
    } catch {
      messageApi.error('Lỗi kết nối máy chủ khi nhập kho!');
    } finally {
      setSubmitting(false);
    }
  };

  const openAdjustModal = (batch) => {
    setAdjustBatchTarget(batch);
    adjustForm.setFieldsValue({
      actualQuantity: batch.quantity,
      reason: '',
    });
  };

  const handleAdjustSubmit = async (values) => {
    if (!adjustBatchTarget) return;
    setSubmitting(true);
    try {
      const response = await fetch(`${getApiBase()}/inventory/batches/${adjustBatchTarget._id}/adjust`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          actualQuantity: Number(values.actualQuantity),
          reason: values.reason.trim(),
        }),
      });
      if (response.status === 401) {
        if (onUnauthorized) onUnauthorized();
        return;
      }
      const result = await response.json();
      if (response.ok && result.success) {
        messageApi.success(result.message || 'Điều chỉnh kiểm kê thành công!');
        setAdjustBatchTarget(null);
        adjustForm.resetFields();
        fetchAllData();
      } else {
        messageApi.error(result.message || 'Điều chỉnh kiểm kê thất bại!');
      }
    } catch {
      messageApi.error('Lỗi kết nối máy chủ khi kiểm kê!');
    } finally {
      setSubmitting(false);
    }
  };

  const openDisposeModal = (batch) => {
    setDisposeBatchTarget(batch);
    const isExpired = batch.expirationDate && new Date(batch.expirationDate) <= new Date();
    disposeForm.setFieldsValue({
      disposeQuantity: batch.quantity,
      reason: isExpired ? 'Xuất hủy hàng hết hạn sử dụng' : '',
    });
  };

  const handleDisposeSubmit = async (values) => {
    if (!disposeBatchTarget) return;
    setSubmitting(true);
    try {
      const response = await fetch(`${getApiBase()}/inventory/batches/${disposeBatchTarget._id}/dispose`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          disposeQuantity: Number(values.disposeQuantity),
          reason: values.reason.trim(),
        }),
      });
      if (response.status === 401) {
        if (onUnauthorized) onUnauthorized();
        return;
      }
      const result = await response.json();
      if (response.ok && result.success) {
        messageApi.success(result.message || 'Xuất hủy lô hàng thành công!');
        setDisposeBatchTarget(null);
        disposeForm.resetFields();
        fetchAllData();
      } else {
        messageApi.error(result.message || 'Xuất hủy lô hàng thất bại!');
      }
    } catch {
      messageApi.error('Lỗi kết nối máy chủ khi xuất hủy!');
    } finally {
      setSubmitting(false);
    }
  };

  const openMinStockModal = (product) => {
    setMinStockTarget(product);
    minStockForm.setFieldsValue({
      minStock: typeof product.minStock === 'number' ? product.minStock : 10,
    });
  };

  const handleMinStockSubmit = async (values) => {
    if (!minStockTarget) return;
    setSubmitting(true);
    try {
      const response = await fetch(
        `${getApiBase()}/inventory/products/${minStockTarget._id}/min-stock`,
        {
          method: 'PATCH',
          headers: getAuthHeaders(),
          body: JSON.stringify({ minStock: Number(values.minStock) }),
        }
      );
      if (response.status === 401) {
        if (onUnauthorized) onUnauthorized();
        return;
      }
      const result = await response.json();
      if (response.ok && result.success) {
        messageApi.success(result.message || 'Cập nhật định mức tồn tối thiểu thành công!');
        setMinStockTarget(null);
        minStockForm.resetFields();
        fetchAllData();
      } else {
        messageApi.error(result.message || 'Cập nhật định mức thất bại!');
      }
    } catch {
      messageApi.error('Lỗi kết nối máy chủ khi cập nhật định mức!');
    } finally {
      setSubmitting(false);
    }
  };

  const getExpiryStatus = (expDate) => {
    if (!expDate) {
      return { label: 'Không có HSD', color: 'default', bg: '' };
    }
    const now = Date.now();
    const expTime = new Date(expDate).getTime();
    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
    if (expTime <= now) {
      return { label: 'Đã hết hạn', color: 'red', bg: '#fff1f0' };
    }
    if (expTime <= now + sevenDaysMs) {
      return { label: 'Sắp hết hạn (<= 7 ngày)', color: 'orange', bg: '#fffbe6' };
    }
    return { label: 'Còn hạn sử dụng', color: 'green', bg: '' };
  };

  const outOfStockCount = lowStockItems.filter((item) => item.severity === 'OUT').length;
  const expiredBatchCount = fefoBatches.filter(
    (b) => b.expirationDate && new Date(b.expirationDate) <= new Date()
  ).length;

  const lowStockColumns = [
    {
      title: 'Sản phẩm',
      key: 'name',
      render: (_, record) => (
        <div>
          <strong>{record.name}</strong>
          <div style={{ fontSize: 12, color: '#8c8c8c' }}>{record.barcode}</div>
        </div>
      ),
    },
    { title: 'Danh mục', dataIndex: 'categoryName', key: 'categoryName' },
    {
      title: 'Tồn hiện tại',
      dataIndex: 'stock',
      key: 'stock',
      align: 'right',
      render: (val) => (
        <strong style={{ color: val === 0 ? '#cf1322' : '#d46b08', fontSize: 15 }}>{val}</strong>
      ),
    },
    { title: 'Định mức tối thiểu', dataIndex: 'minStock', key: 'minStock', align: 'right' },
    {
      title: 'Cần nhập tối thiểu',
      dataIndex: 'shortage',
      key: 'shortage',
      align: 'right',
      render: (val) => <strong>{val}</strong>,
    },
    {
      title: 'Mức độ',
      dataIndex: 'severity',
      key: 'severity',
      render: (severity) =>
        severity === 'OUT' ? (
          <Tag color="red">Hết hàng</Tag>
        ) : (
          <Tag color="orange">Chạm ngưỡng</Tag>
        ),
    },
    {
      title: 'Hành động',
      key: 'action',
      render: (_, record) => (
        <Button type="primary" size="small" onClick={() => openImportModal(record._id)}>
          Nhập thêm
        </Button>
      ),
    },
  ];

  const batchColumns = [
    {
      title: 'Sản phẩm',
      dataIndex: 'productId',
      key: 'productId',
      render: (p) => (p ? `${p.name} (${p.barcode})` : '-'),
    },
    { title: 'Mã lô', dataIndex: 'batchCode', key: 'batchCode', render: (v) => <code>{v}</code> },
    { title: 'SL tồn', dataIndex: 'quantity', key: 'quantity', align: 'right' },
    {
      title: 'Giá vốn',
      dataIndex: 'costPrice',
      key: 'costPrice',
      align: 'right',
      render: (v) => `${Number(v || 0).toLocaleString('vi-VN')} đ`,
    },
    {
      title: 'Hạn sử dụng',
      dataIndex: 'expirationDate',
      key: 'expirationDate',
      render: (v) => (v ? new Date(v).toLocaleDateString('vi-VN') : 'Không có HSD'),
    },
    {
      title: 'Trạng thái HSD',
      key: 'status',
      render: (_, record) => {
        const status = getExpiryStatus(record.expirationDate);
        return <Tag color={status.color}>{status.label}</Tag>;
      },
    },
    {
      title: 'Nghiệp vụ kho',
      key: 'actions',
      render: (_, record) => (
        <Space size="small" wrap>
          <Button size="small" onClick={() => openAdjustModal(record)}>
            Kiểm kê
          </Button>
          <Button size="small" danger onClick={() => openDisposeModal(record)}>
            Xuất hủy
          </Button>
        </Space>
      ),
    },
  ];

  const fefoColumns = [
    {
      title: 'Sản phẩm',
      dataIndex: 'productId',
      key: 'productId',
      render: (p) => (p ? `${p.name} (${p.barcode})` : '-'),
    },
    { title: 'Mã lô', dataIndex: 'batchCode', key: 'batchCode', render: (v) => <code>{v}</code> },
    { title: 'SL còn', dataIndex: 'quantity', key: 'quantity', align: 'right' },
    {
      title: 'Hạn sử dụng',
      dataIndex: 'expirationDate',
      key: 'expirationDate',
      render: (v) => (v ? new Date(v).toLocaleDateString('vi-VN') : '-'),
    },
    {
      title: 'Cảnh báo',
      key: 'warning',
      render: (_, record) => {
        const status = getExpiryStatus(record.expirationDate);
        return <Tag color={status.color}>{status.label}</Tag>;
      },
    },
    {
      title: 'Xử lý',
      key: 'action',
      render: (_, record) => (
        <Button size="small" danger onClick={() => openDisposeModal(record)}>
          Xuất hủy lô
        </Button>
      ),
    },
  ];

  const thresholdColumns = [
    {
      title: 'Sản phẩm',
      key: 'name',
      render: (_, record) => (
        <div>
          <strong>{record.name}</strong>
          <div style={{ fontSize: 12, color: '#8c8c8c' }}>{record.barcode}</div>
        </div>
      ),
    },
    {
      title: 'Danh mục',
      dataIndex: 'categoryId',
      key: 'categoryId',
      render: (c) => (c?.name ? c.name : '-'),
    },
    {
      title: 'Tồn khả dụng',
      dataIndex: 'stock',
      key: 'stock',
      align: 'right',
      render: (val) => <strong>{val ?? 0}</strong>,
    },
    {
      title: 'Định mức tối thiểu',
      dataIndex: 'minStock',
      key: 'minStock',
      align: 'right',
      render: (val) => val ?? 10,
    },
    {
      title: 'Tình trạng',
      key: 'state',
      render: (_, record) => {
        const stock = Number(record.stock ?? 0);
        const minStock = Number(record.minStock ?? 10);
        if (stock === 0) return <Tag color="red">Hết hàng</Tag>;
        if (stock <= minStock) return <Tag color="orange">Dưới định mức</Tag>;
        return <Tag color="green">Đủ hàng</Tag>;
      },
    },
    {
      title: 'Thao tác',
      key: 'action',
      render: (_, record) => (
        <Space size="small">
          <Button size="small" onClick={() => openMinStockModal(record)}>
            Đặt định mức
          </Button>
          <Button size="small" type="primary" onClick={() => openImportModal(record._id)}>
            Nhập kho
          </Button>
        </Space>
      ),
    },
  ];

  const logColumns = [
    {
      title: 'Thời gian',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (v) => (v ? new Date(v).toLocaleString('vi-VN') : '-'),
    },
    {
      title: 'Sản phẩm',
      dataIndex: 'productId',
      key: 'productId',
      render: (p) => (p ? `${p.name} (${p.barcode})` : '-'),
    },
    { title: 'Mã lô', dataIndex: 'batchCode', key: 'batchCode', render: (v) => <code>{v}</code> },
    {
      title: 'Nghiệp vụ',
      dataIndex: 'action',
      key: 'action',
      render: (action) => {
        const cfg = ACTION_LABELS[action] || { label: action, color: 'default' };
        return <Tag color={cfg.color}>{cfg.label}</Tag>;
      },
    },
    { title: 'Trước', dataIndex: 'previousQty', key: 'previousQty', align: 'right' },
    {
      title: 'Thay đổi',
      dataIndex: 'quantityChange',
      key: 'quantityChange',
      align: 'right',
      render: (v) => (
        <strong style={{ color: v > 0 ? '#389e0d' : '#cf1322' }}>
          {v > 0 ? `+${v}` : v}
        </strong>
      ),
    },
    { title: 'Sau', dataIndex: 'newQty', key: 'newQty', align: 'right' },
    { title: 'Lý do / Ghi chú', dataIndex: 'reason', key: 'reason' },
    {
      title: 'Nhân viên',
      dataIndex: 'performedBy',
      key: 'performedBy',
      render: (u) => (u ? u.username : '-'),
    },
  ];

  const pendingRestockCount = restockRequests.filter((r) => r.status === 'PENDING').length;

  const restockColumns = [
    {
      title: 'Sản phẩm',
      dataIndex: 'productId',
      key: 'productId',
      render: (p) => (
        <div>
          <strong>{p?.name || '-'}</strong>
          {p?.barcode && <div style={{ fontSize: 12, color: '#8c8c8c' }}>{p.barcode}</div>}
        </div>
      ),
    },
    {
      title: 'Thu ngân báo',
      dataIndex: 'requestedBy',
      key: 'requestedBy',
      render: (u) => (u ? <Tag color="cyan">{u.username}</Tag> : '-'),
    },
    { title: 'Tồn lúc báo', dataIndex: 'stockAtRequest', key: 'stockAtRequest', align: 'right' },
    {
      title: 'SL đề xuất',
      dataIndex: 'requestedQuantity',
      key: 'requestedQuantity',
      align: 'right',
      render: (v) => <strong>{v}</strong>,
    },
    { title: 'Ghi chú từ quầy', dataIndex: 'note', key: 'note' },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      render: (status) => {
        if (status === 'PENDING') return <Tag color="gold">Chờ nhập</Tag>;
        if (status === 'FULFILLED') return <Tag color="green">Đã nhập bổ sung</Tag>;
        return <Tag color="red">Từ chối</Tag>;
      },
    },
    {
      title: 'Xử lý / Phản hồi',
      key: 'resolution',
      render: (_, record) => {
        if (record.status === 'PENDING') {
          return (
            <Space size="small">
              <Button type="primary" size="small" onClick={() => openFulfillModal(record)}>
                Nhập hàng ngay
              </Button>
              <Button size="small" danger onClick={() => openRejectModal(record)}>
                Từ chối
              </Button>
            </Space>
          );
        }
        return (
          <div style={{ fontSize: 12 }}>
            {record.fulfilledBatchCode && <code>{record.fulfilledBatchCode}</code>}
            <div>{record.resolutionNote || '-'}</div>
          </div>
        );
      },
    },
  ];

  const menuItems = [
    {
      key: 'requests',
      label: (
        <span style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>Đề xuất từ Quầy</span>
          {pendingRestockCount > 0 && <Badge count={pendingRestockCount} size="small" color="#1677ff" />}
        </span>
      ),
    },
    {
      key: 'alerts',
      label: (
        <span style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>Cảnh báo thiếu hàng</span>
          {lowStockItems.length > 0 && <Badge count={lowStockItems.length} size="small" />}
        </span>
      ),
    },
    { key: 'batches', label: 'Nhập kho & Kiểm kê' },
    {
      key: 'fefo',
      label: (
        <span style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>Cảnh báo FEFO</span>
          {fefoBatches.length > 0 && (
            <Badge count={fefoBatches.length} size="small" color="#fa8c16" />
          )}
        </span>
      ),
    },
    { key: 'thresholds', label: 'Định mức tồn kho' },
    { key: 'logs', label: 'Thẻ kho (Lịch sử)' },
  ];

  const renderContent = () => {
    if (activeMenu === 'requests') {
      const filteredRequests = restockStatusFilter
        ? restockRequests.filter((r) => r.status === restockStatusFilter)
        : restockRequests;

      return (
        <Card
          title="Danh sách đề xuất nhập bổ sung từ Thu ngân"
          size="small"
          extra={
            <Space wrap>
              <Select
                value={restockStatusFilter}
                onChange={setRestockStatusFilter}
                style={{ width: 165 }}
              >
                <Select.Option value="">Tất cả trạng thái</Select.Option>
                <Select.Option value="PENDING">Đang chờ xử lý</Select.Option>
                <Select.Option value="FULFILLED">Đã nhập bổ sung</Select.Option>
                <Select.Option value="REJECTED">Đã từ chối</Select.Option>
              </Select>
              <Button onClick={fetchAllData} loading={loading}>
                Làm mới
              </Button>
            </Space>
          }
        >
          <Table
            rowKey="_id"
            columns={restockColumns}
            dataSource={filteredRequests}
            loading={loading}
            scroll={{ x: 'max-content' }}
            pagination={{ pageSize: 10 }}
            bordered
          />
        </Card>
      );
    }

    if (activeMenu === 'batches') {
      return (
        <Card
          title="Danh sách Lô hàng trong kho"
          size="small"
          extra={
            <Space wrap>
              <span>Hiện cả lô đã hết hạn:</span>
              <Switch checked={includeExpired} onChange={setIncludeExpired} />
              <Button onClick={fetchAllData} loading={loading}>
                Làm mới
              </Button>
              <Button type="primary" onClick={() => openImportModal()}>
                Nhập kho theo lô
              </Button>
            </Space>
          }
        >
          <Table
            rowKey="_id"
            columns={batchColumns}
            dataSource={batchesData.batches || []}
            loading={loading}
            scroll={{ x: 'max-content' }}
            pagination={{ pageSize: 10 }}
            bordered
            onRow={(record) => {
              const status = getExpiryStatus(record.expirationDate);
              return status.bg ? { style: { backgroundColor: status.bg } } : {};
            }}
          />
        </Card>
      );
    }

    if (activeMenu === 'fefo') {
      return (
        <Card
          title={`Cảnh báo lô hàng sắp hết hạn / đã hết hạn (${fefoDays} ngày)`}
          size="small"
          extra={
            <Space wrap>
              <Select value={fefoDays} onChange={setFefoDays} style={{ width: 140 }}>
                <Select.Option value={7}>7 ngày tới</Select.Option>
                <Select.Option value={30}>30 ngày tới</Select.Option>
                <Select.Option value={90}>90 ngày tới</Select.Option>
              </Select>
              <Button onClick={fetchAllData} loading={loading}>
                Làm mới
              </Button>
            </Space>
          }
        >
          <Table
            rowKey="_id"
            columns={fefoColumns}
            dataSource={fefoBatches}
            loading={loading}
            scroll={{ x: 'max-content' }}
            pagination={{ pageSize: 10 }}
            bordered
            onRow={(record) => {
              const status = getExpiryStatus(record.expirationDate);
              return status.bg ? { style: { backgroundColor: status.bg } } : {};
            }}
          />
        </Card>
      );
    }

    if (activeMenu === 'thresholds') {
      return (
        <Card
          title="Định mức tồn kho tối thiểu theo sản phẩm"
          size="small"
          extra={
            <Space wrap>
              <Input
                placeholder="Tìm tên sản phẩm (không cần gõ dấu)..."
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
                allowClear
                style={{ width: 260 }}
              />
              <Button onClick={fetchAllData} loading={loading}>
                Làm mới
              </Button>
            </Space>
          }
        >
          <Table
            rowKey="_id"
            columns={thresholdColumns}
            dataSource={products}
            loading={loading}
            scroll={{ x: 'max-content' }}
            pagination={{ pageSize: 10 }}
            bordered
          />
        </Card>
      );
    }

    if (activeMenu === 'logs') {
      return (
        <Card
          title="Thẻ kho - Lịch sử biến động"
          size="small"
          extra={
            <Space wrap>
              <Select
                value={logActionFilter}
                onChange={setLogActionFilter}
                style={{ width: 160 }}
              >
                <Select.Option value="">Tất cả nghiệp vụ</Select.Option>
                <Select.Option value="IMPORT">Nhập kho</Select.Option>
                <Select.Option value="ADJUST">Kiểm kê</Select.Option>
                <Select.Option value="DISPOSE">Xuất hủy</Select.Option>
              </Select>
              <Button onClick={fetchAllData} loading={loading}>
                Làm mới
              </Button>
            </Space>
          }
        >
          <Table
            rowKey="_id"
            columns={logColumns}
            dataSource={logs}
            loading={loading}
            scroll={{ x: 'max-content' }}
            pagination={{ pageSize: 12 }}
            bordered
          />
        </Card>
      );
    }

    return (
      <Card
        title="Danh sách sản phẩm chạm ngưỡng hoặc hết hàng"
        size="small"
        extra={
          <Space>
            <Button onClick={fetchAllData} loading={loading}>
              Làm mới
            </Button>
            <Button type="primary" onClick={() => openImportModal()}>
              Nhập kho theo lô
            </Button>
          </Space>
        }
      >
        <Table
          rowKey="_id"
          columns={lowStockColumns}
          dataSource={lowStockItems}
          loading={loading}
          scroll={{ x: 'max-content' }}
          pagination={{ pageSize: 10 }}
          bordered
        />
      </Card>
    );
  };

  return (
    <Layout style={{ minHeight: '100vh' }}>
      {contextHolder}
      {!isMobile && (
        <Sider collapsible collapsed={collapsed} onCollapse={setCollapsed} width={235}>
          <div
            style={{
              height: 56,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#fff',
              fontWeight: 700,
              fontSize: collapsed ? 14 : 16,
              borderBottom: '1px solid rgba(255,255,255,0.1)',
            }}
          >
            {collapsed ? 'KHO' : 'MiniMall Kiểm Kho'}
          </div>
          <Menu
            theme="dark"
            mode="inline"
            selectedKeys={[activeMenu]}
            onClick={(e) => setActiveMenu(e.key)}
            items={menuItems}
          />
        </Sider>
      )}

      <Drawer
        placement="left"
        open={isMobile && mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        width={245}
        closable={false}
        styles={{ body: { padding: 0, background: '#001529' } }}
      >
        <div
          style={{
            height: 56,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#fff',
            fontWeight: 700,
            fontSize: 16,
            borderBottom: '1px solid rgba(255,255,255,0.1)',
          }}
        >
          MiniMall Kiểm Kho
        </div>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[activeMenu]}
          onClick={(e) => {
            setActiveMenu(e.key);
            setMobileMenuOpen(false);
          }}
          items={menuItems}
        />
      </Drawer>

      <Layout style={{ minWidth: 0 }}>
        <Header
          style={{
            background: '#fff',
            padding: isMobile ? '10px 14px' : '8px 24px',
            height: 'auto',
            minHeight: 56,
            lineHeight: 'normal',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 8,
            borderBottom: '1px solid #f0f0f0',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {isMobile && (
              <Button size="small" onClick={() => setMobileMenuOpen(true)}>
                Menu
              </Button>
            )}
            <Title level={isMobile ? 5 : 4} style={{ margin: 0 }}>
              {SECTION_TITLES[activeMenu]}
            </Title>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            {username && !isMobile && (
              <span style={{ fontSize: 13, color: '#595959' }}>
                Kiểm kho: <strong>{username}</strong>
              </span>
            )}
            <Button size="small" onClick={() => setChangePasswordOpen(true)}>
              Đổi mật khẩu
            </Button>
            {onLogout && (
              <Button size="small" danger type="primary" onClick={onLogout}>
                Đăng xuất
              </Button>
            )}
          </div>
        </Header>

        <Content
          style={{
            margin: isMobile ? 8 : 16,
            padding: isMobile ? 12 : 20,
            background: '#fff',
            borderRadius: 8,
            minWidth: 0,
          }}
        >
          {pendingRestockCount > 0 && (
            <Alert
              type="info"
              showIcon
              style={{ marginBottom: 12 }}
              title={`Yêu cầu từ Quầy: Có ${pendingRestockCount} đề xuất bổ sung hàng do Thu ngân gửi đang chờ Kiểm kho xử lý!`}
              action={
                <Button size="small" type="primary" onClick={() => setActiveMenu('requests')}>
                  Xử lý ngay
                </Button>
              }
            />
          )}
          {lowStockItems.length > 0 && (
            <Alert
              type={outOfStockCount > 0 ? 'error' : 'warning'}
              showIcon
              style={{ marginBottom: 16 }}
              title={`Cảnh báo tồn kho: Có ${lowStockItems.length} sản phẩm chạm hoặc dưới ngưỡng tối thiểu (${outOfStockCount} sản phẩm đã hết hàng)!`}
              action={
                <Button size="small" type="primary" onClick={() => setActiveMenu('alerts')}>
                  Xem hàng cần nhập
                </Button>
              }
            />
          )}

          <Row gutter={[12, 12]} style={{ marginBottom: 16 }}>
            <Col xs={24} sm={8}>
              <Card size="small">
                <Statistic
                  title="Cảnh báo thiếu hàng"
                  value={lowStockItems.length}
                  suffix="SP"
                  styles={{ content: { color: lowStockItems.length > 0 ? '#cf1322' : '#389e0d' } }}
                />
              </Card>
            </Col>
            <Col xs={24} sm={8}>
              <Card size="small">
                <Statistic
                  title="Lô cảnh báo FEFO / Hết hạn"
                  value={fefoBatches.length}
                  suffix={expiredBatchCount > 0 ? `(${expiredBatchCount} hết hạn)` : 'lô'}
                  styles={{ content: { color: fefoBatches.length > 0 ? '#d46b08' : '#389e0d' } }}
                />
              </Card>
            </Col>
            <Col xs={24} sm={8}>
              <Card size="small">
                <Statistic title="Tổng số lượng tồn kho" value={batchesData.totalStock || 0} />
              </Card>
            </Col>
          </Row>

          {renderContent()}
        </Content>
        <Modal
        title={
          fulfillTarget
            ? `Nhập hàng theo đề xuất: ${fulfillTarget.productId?.name || ''}`
            : 'Nhập hàng theo đề xuất'
        }
        open={Boolean(fulfillTarget)}
        onCancel={() => {
          setFulfillTarget(null);
          fulfillForm.resetFields();
        }}
        footer={null}
        destroyOnHidden
      >
        {fulfillTarget && (
          <Form form={fulfillForm} layout="vertical" onFinish={handleFulfillSubmit} style={{ marginTop: 12 }}>
            <p style={{ marginBottom: 12 }}>
              Thu ngân đề xuất: <strong>{fulfillTarget.requestedBy?.username}</strong> - SL đề xuất:{' '}
              <strong>{fulfillTarget.requestedQuantity}</strong>
            </p>
            <Form.Item
              name="batchCode"
              label="Mã lô hàng"
              rules={[{ required: true, message: 'Vui lòng nhập mã lô hàng!' }]}
            >
              <Input placeholder="Ví dụ: LO-20261219-101" />
            </Form.Item>
            <Form.Item
              name="quantity"
              label="Số lượng thực nhập"
              rules={[{ required: true, message: 'Vui lòng nhập số lượng!' }]}
            >
              <InputNumber style={{ width: '100%' }} min={1} precision={0} />
            </Form.Item>
            <Form.Item
              name="costPrice"
              label="Giá vốn đơn vị (VNĐ)"
              rules={[{ required: true, message: 'Vui lòng nhập giá vốn!' }]}
            >
              <InputNumber
                style={{ width: '100%' }}
                min={0}
                placeholder="Nhập giá vốn"
                formatter={(value) => `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
                parser={(value) => value.replace(/\$\s?|(,*)/g, '')}
              />
            </Form.Item>
            <Form.Item name="expirationDate" label="Hạn sử dụng (để trống nếu không có)">
              <Input type="date" />
            </Form.Item>
            <Form.Item name="resolutionNote" label="Phản hồi gửi quầy">
              <Input placeholder="Ví dụ: Đã nhập hàng và đưa lên kệ" />
            </Form.Item>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <Button
                onClick={() => {
                  setFulfillTarget(null);
                  fulfillForm.resetFields();
                }}
              >
                Hủy
              </Button>
              <Button type="primary" htmlType="submit" loading={submitting}>
                Nhập kho & Hoàn tất đề xuất
              </Button>
            </div>
          </Form>
        )}
      </Modal>

      <Modal
        title={
          rejectTarget
            ? `Từ chối đề xuất: ${rejectTarget.productId?.name || ''}`
            : 'Từ chối đề xuất nhập hàng'
        }
        open={Boolean(rejectTarget)}
        onCancel={() => {
          setRejectTarget(null);
          rejectForm.resetFields();
        }}
        footer={null}
        destroyOnHidden
      >
        {rejectTarget && (
          <Form form={rejectForm} layout="vertical" onFinish={handleRejectSubmit} style={{ marginTop: 12 }}>
            <Form.Item
              name="resolutionNote"
              label="Lý do từ chối"
              rules={[
                { required: true, message: 'Vui lòng nhập lý do từ chối!' },
                { min: 3, message: 'Lý do phải có ít nhất 3 ký tự!' },
              ]}
            >
              <Input.TextArea rows={3} placeholder="Ví dụ: Nhà cung cấp tạm hết hàng, ngưng nhập tuần này" />
            </Form.Item>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <Button
                onClick={() => {
                  setRejectTarget(null);
                  rejectForm.resetFields();
                }}
              >
                Hủy
              </Button>
              <Button type="primary" danger htmlType="submit" loading={submitting}>
                Xác nhận từ chối
              </Button>
            </div>
          </Form>
        )}
      </Modal>
    </Layout>

      <ChangePasswordModal
        open={changePasswordOpen}
        onClose={() => setChangePasswordOpen(false)}
        onUnauthorized={onUnauthorized}
      />

      <Modal
        title="Nhập kho theo lô"
        open={importOpen}
        onCancel={() => {
          setImportOpen(false);
          importForm.resetFields();
        }}
        footer={null}
        destroyOnHidden
      >
        <Form form={importForm} layout="vertical" onFinish={handleImportSubmit} style={{ marginTop: 12 }}>
          <Form.Item
            name="productId"
            label="Sản phẩm"
            rules={[{ required: true, message: 'Vui lòng chọn sản phẩm!' }]}
          >
            <Select showSearch optionFilterProp="children" placeholder="Chọn sản phẩm">
              {products.map((p) => (
                <Select.Option key={p._id} value={p._id}>
                  {p.name} ({p.barcode}) - Tồn: {p.stock ?? 0}
                </Select.Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item
            name="batchCode"
            label="Mã lô hàng"
            rules={[{ required: true, message: 'Vui lòng nhập mã lô hàng!' }]}
          >
            <Input placeholder="Ví dụ: LO-20261219-101" />
          </Form.Item>

          <Form.Item
            name="quantity"
            label="Số lượng nhập"
            rules={[{ required: true, message: 'Vui lòng nhập số lượng!' }]}
          >
            <InputNumber style={{ width: '100%' }} min={1} precision={0} placeholder="Nhập số lượng" />
          </Form.Item>

          <Form.Item
            name="costPrice"
            label="Giá vốn đơn vị (VNĐ)"
            rules={[{ required: true, message: 'Vui lòng nhập giá vốn!' }]}
          >
            <InputNumber
              style={{ width: '100%' }}
              min={0}
              placeholder="Nhập giá vốn"
              formatter={(value) => `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
              parser={(value) => value.replace(/\$\s?|(,*)/g, '')}
            />
          </Form.Item>

          <Form.Item name="expirationDate" label="Hạn sử dụng (để trống nếu không có)">
            <Input type="date" />
          </Form.Item>

          <Form.Item name="reason" label="Ghi chú phiếu nhập">
            <Input placeholder="Ví dụ: Nhập bổ sung hàng tuần" />
          </Form.Item>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <Button
              onClick={() => {
                setImportOpen(false);
                importForm.resetFields();
              }}
            >
              Hủy
            </Button>
            <Button type="primary" htmlType="submit" loading={submitting}>
              Lưu phiếu nhập
            </Button>
          </div>
        </Form>
      </Modal>

      <Modal
        title={
          adjustBatchTarget
            ? `Kiểm kê lô: ${adjustBatchTarget.batchCode}`
            : 'Kiểm kê điều chỉnh tồn'
        }
        open={Boolean(adjustBatchTarget)}
        onCancel={() => {
          setAdjustBatchTarget(null);
          adjustForm.resetFields();
        }}
        footer={null}
        destroyOnHidden
      >
        {adjustBatchTarget && (
          <Form form={adjustForm} layout="vertical" onFinish={handleAdjustSubmit} style={{ marginTop: 12 }}>
            <p style={{ marginBottom: 12 }}>
              Sản phẩm: <strong>{adjustBatchTarget.productId?.name}</strong> (Tồn hệ thống:{' '}
              <strong>{adjustBatchTarget.quantity}</strong>)
            </p>
            <Form.Item
              name="actualQuantity"
              label="Số lượng thực tế kiểm đếm"
              rules={[{ required: true, message: 'Vui lòng nhập số lượng thực tế!' }]}
            >
              <InputNumber style={{ width: '100%' }} min={0} precision={0} />
            </Form.Item>
            <Form.Item
              name="reason"
              label="Lý do chênh lệch / kiểm kê"
              rules={[
                { required: true, message: 'Vui lòng nhập lý do kiểm kê!' },
                { min: 3, message: 'Lý do phải có ít nhất 3 ký tự!' },
              ]}
            >
              <Input.TextArea rows={3} placeholder="Ví dụ: Kiểm kê cuối ngày lệch 2 lon do rách vỏ" />
            </Form.Item>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <Button
                onClick={() => {
                  setAdjustBatchTarget(null);
                  adjustForm.resetFields();
                }}
              >
                Hủy
              </Button>
              <Button type="primary" htmlType="submit" loading={submitting}>
                Xác nhận kiểm kê
              </Button>
            </div>
          </Form>
        )}
      </Modal>

      <Modal
        title={
          disposeBatchTarget
            ? `Xuất hủy lô: ${disposeBatchTarget.batchCode}`
            : 'Xuất hủy lô hàng'
        }
        open={Boolean(disposeBatchTarget)}
        onCancel={() => {
          setDisposeBatchTarget(null);
          disposeForm.resetFields();
        }}
        footer={null}
        destroyOnHidden
      >
        {disposeBatchTarget && (
          <Form form={disposeForm} layout="vertical" onFinish={handleDisposeSubmit} style={{ marginTop: 12 }}>
            <p style={{ marginBottom: 12 }}>
              Sản phẩm: <strong>{disposeBatchTarget.productId?.name}</strong> (Tồn hiện tại:{' '}
              <strong>{disposeBatchTarget.quantity}</strong>)
            </p>
            <Form.Item
              name="disposeQuantity"
              label="Số lượng xuất hủy"
              rules={[{ required: true, message: 'Vui lòng nhập số lượng xuất hủy!' }]}
            >
              <InputNumber
                style={{ width: '100%' }}
                min={1}
                max={disposeBatchTarget.quantity}
                precision={0}
              />
            </Form.Item>
            <Form.Item
              name="reason"
              label="Lý do xuất hủy"
              rules={[
                { required: true, message: 'Vui lòng nhập lý do xuất hủy!' },
                { min: 3, message: 'Lý do phải có ít nhất 3 ký tự!' },
              ]}
            >
              <Input.TextArea rows={3} placeholder="Ví dụ: Hết hạn sử dụng / bao bì hư hỏng" />
            </Form.Item>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <Button
                onClick={() => {
                  setDisposeBatchTarget(null);
                  disposeForm.resetFields();
                }}
              >
                Hủy
              </Button>
              <Button type="primary" danger htmlType="submit" loading={submitting}>
                Xác nhận xuất hủy
              </Button>
            </div>
          </Form>
        )}
      </Modal>

      <Modal
        title={
          minStockTarget
            ? `Đặt định mức tối thiểu: ${minStockTarget.name}`
            : 'Đặt định mức tối thiểu'
        }
        open={Boolean(minStockTarget)}
        onCancel={() => {
          setMinStockTarget(null);
          minStockForm.resetFields();
        }}
        footer={null}
        destroyOnHidden
      >
        {minStockTarget && (
          <Form form={minStockForm} layout="vertical" onFinish={handleMinStockSubmit} style={{ marginTop: 12 }}>
            <Form.Item
              name="minStock"
              label="Ngưỡng cảnh báo tồn tối thiểu"
              rules={[{ required: true, message: 'Vui lòng nhập định mức!' }]}
            >
              <InputNumber style={{ width: '100%' }} min={0} precision={0} />
            </Form.Item>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <Button
                onClick={() => {
                  setMinStockTarget(null);
                  minStockForm.resetFields();
                }}
              >
                Hủy
              </Button>
              <Button type="primary" htmlType="submit" loading={submitting}>
                Lưu định mức
              </Button>
            </div>
          </Form>
        )}
      </Modal>
      <Modal
        title={
          fulfillTarget
            ? `Nhập hàng theo đề xuất: ${fulfillTarget.productId?.name || ''}`
            : 'Nhập hàng theo đề xuất'
        }
        open={Boolean(fulfillTarget)}
        onCancel={() => {
          setFulfillTarget(null);
          fulfillForm.resetFields();
        }}
        footer={null}
        destroyOnHidden
      >
        {fulfillTarget && (
          <Form form={fulfillForm} layout="vertical" onFinish={handleFulfillSubmit} style={{ marginTop: 12 }}>
            <p style={{ marginBottom: 12 }}>
              Thu ngân đề xuất: <strong>{fulfillTarget.requestedBy?.username}</strong> - SL đề xuất:{' '}
              <strong>{fulfillTarget.requestedQuantity}</strong>
            </p>
            <Form.Item
              name="batchCode"
              label="Mã lô hàng"
              rules={[{ required: true, message: 'Vui lòng nhập mã lô hàng!' }]}
            >
              <Input placeholder="Ví dụ: LO-20261219-101" />
            </Form.Item>
            <Form.Item
              name="quantity"
              label="Số lượng thực nhập"
              rules={[{ required: true, message: 'Vui lòng nhập số lượng!' }]}
            >
              <InputNumber style={{ width: '100%' }} min={1} precision={0} />
            </Form.Item>
            <Form.Item
              name="costPrice"
              label="Giá vốn đơn vị (VNĐ)"
              rules={[{ required: true, message: 'Vui lòng nhập giá vốn!' }]}
            >
              <InputNumber
                style={{ width: '100%' }}
                min={0}
                placeholder="Nhập giá vốn"
                formatter={(value) => `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
                parser={(value) => value.replace(/\$\s?|(,*)/g, '')}
              />
            </Form.Item>
            <Form.Item name="expirationDate" label="Hạn sử dụng (để trống nếu không có)">
              <Input type="date" />
            </Form.Item>
            <Form.Item name="resolutionNote" label="Phản hồi gửi quầy">
              <Input placeholder="Ví dụ: Đã nhập hàng và đưa lên kệ" />
            </Form.Item>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <Button
                onClick={() => {
                  setFulfillTarget(null);
                  fulfillForm.resetFields();
                }}
              >
                Hủy
              </Button>
              <Button type="primary" htmlType="submit" loading={submitting}>
                Nhập kho & Hoàn tất đề xuất
              </Button>
            </div>
          </Form>
        )}
      </Modal>

      <Modal
        title={
          rejectTarget
            ? `Từ chối đề xuất: ${rejectTarget.productId?.name || ''}`
            : 'Từ chối đề xuất nhập hàng'
        }
        open={Boolean(rejectTarget)}
        onCancel={() => {
          setRejectTarget(null);
          rejectForm.resetFields();
        }}
        footer={null}
        destroyOnHidden
      >
        {rejectTarget && (
          <Form form={rejectForm} layout="vertical" onFinish={handleRejectSubmit} style={{ marginTop: 12 }}>
            <Form.Item
              name="resolutionNote"
              label="Lý do từ chối"
              rules={[
                { required: true, message: 'Vui lòng nhập lý do từ chối!' },
                { min: 3, message: 'Lý do phải có ít nhất 3 ký tự!' },
              ]}
            >
              <Input.TextArea rows={3} placeholder="Ví dụ: Nhà cung cấp tạm hết hàng, ngưng nhập tuần này" />
            </Form.Item>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <Button
                onClick={() => {
                  setRejectTarget(null);
                  rejectForm.resetFields();
                }}
              >
                Hủy
              </Button>
              <Button type="primary" danger htmlType="submit" loading={submitting}>
                Xác nhận từ chối
              </Button>
            </div>
          </Form>
        )}
      </Modal>
    </Layout>
  );
}
