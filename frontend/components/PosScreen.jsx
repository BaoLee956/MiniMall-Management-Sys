'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useReactToPrint } from 'react-to-print';
import QRCode from 'qrcode';
import {
  Radio,
  Modal,
  Form,
  Badge,
  Grid,
  InputNumber,
  Button,
  Input,
  Select,
  Table,
  Tag,
  Alert,
  message,
} from 'antd';
import { getApiBase, getAuthHeaders } from '@/lib/api';
import ChangePasswordModal from '@/components/ChangePasswordModal';
import CameraScannerModal from '@/components/CameraScannerModal';

const CART_STORAGE_KEY = 'minipos_cart';
const VIETQR_STORAGE_KEY = 'minipos_vietqr_config';

const generateIdempotencyKey = () => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `order-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
};

const ReceiptTemplate = React.forwardRef(({ orderData }, ref) => {
  const items = orderData ? orderData.items : [];
  const totalAmount = orderData ? orderData.totalAmount : 0;
  const date = orderData ? orderData.date : '';
  const orderId = orderData ? orderData.orderId : '';
  const cashierName = orderData ? orderData.cashierName : '';
  const paymentRef = orderData ? orderData.paymentRef : '';
  const paymentMethod = orderData ? orderData.paymentMethod : '';
  const amountReceived = orderData ? orderData.amountReceived : null;
  const changeAmount = orderData ? orderData.changeAmount : null;

  return (
    <div
      ref={ref}
      style={{
        width: '72mm',
        padding: '12px',
        fontFamily: 'Arial, Helvetica, sans-serif',
        color: '#000',
        backgroundColor: '#fff',
        fontSize: '12px',
        lineHeight: '1.4',
        boxSizing: 'border-box',
      }}
    >
      <div style={{ textAlign: 'center', marginBottom: '10px' }}>
        <h3 style={{ margin: '0 0 4px', fontSize: '17px', fontWeight: 'bold' }}>
          MINIPOS STORE
        </h3>
        {orderId && (
          <p style={{ margin: '0 0 2px', fontSize: '11px' }}>
            Mã đơn: {orderId}
          </p>
        )}
        {cashierName && (
          <p style={{ margin: '0 0 2px', fontSize: '11px' }}>
            Thu ngân: {cashierName}
          </p>
        )}
        {paymentMethod && (
          <p style={{ margin: '0 0 2px', fontSize: '11px' }}>
            Thanh toán: {paymentMethod}
          </p>
        )}
        {paymentRef && (
          <p style={{ margin: '0 0 2px', fontSize: '11px' }}>
            Mã tham chiếu: {paymentRef}
          </p>
        )}
        <p style={{ margin: 0, fontSize: '11px' }}>
          Thời gian in: {date || new Date().toLocaleString('vi-VN')}
        </p>
      </div>

      <div style={{ borderBottom: '1px dashed #000', marginBottom: '8px' }}></div>

      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11px' }}>
        <thead>
          <tr style={{ borderBottom: '1px solid #000' }}>
            <th style={{ textAlign: 'left', paddingBottom: '4px' }}>Tên món</th>
            <th style={{ textAlign: 'center', paddingBottom: '4px' }}>SL</th>
            <th style={{ textAlign: 'right', paddingBottom: '4px' }}>Giá</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item, idx) => (
            <tr key={item.productId || idx} style={{ borderBottom: '1px dotted #ccc' }}>
              <td style={{ padding: '4px 0', maxWidth: '125px', wordBreak: 'break-word' }}>
                {item.name}
              </td>
              <td style={{ textAlign: 'center', padding: '4px 0' }}>
                {item.quantity}
              </td>
              <td style={{ textAlign: 'right', padding: '4px 0' }}>
                {Number(item.subTotal || 0).toLocaleString('vi-VN')} đ
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div style={{ borderBottom: '1px dashed #000', margin: '8px 0' }}></div>

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          fontSize: '15px',
          fontWeight: 'bold',
          margin: '10px 0 6px',
        }}
      >
        <span>Tổng tiền:</span>
        <span>{Number(totalAmount || 0).toLocaleString('vi-VN')} đ</span>
      </div>

      {amountReceived !== null && amountReceived !== undefined && (
        <>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: '12px',
              marginBottom: '4px',
            }}
          >
            <span>Khách đưa:</span>
            <span>{Number(amountReceived).toLocaleString('vi-VN')} đ</span>
          </div>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: '12px',
              fontWeight: 'bold',
              marginBottom: '6px',
            }}
          >
            <span>Tiền thối:</span>
            <span>{Number(changeAmount || 0).toLocaleString('vi-VN')} đ</span>
          </div>
        </>
      )}

      <div style={{ borderBottom: '1px dashed #000', margin: '8px 0' }}></div>

      <div style={{ textAlign: 'center', marginTop: '10px', fontSize: '12px' }}>
        <p style={{ margin: 0, fontWeight: 'bold' }}>
          Cảm ơn quý khách
        </p>
      </div>
    </div>
  );
});

ReceiptTemplate.displayName = 'ReceiptTemplate';

export default function PosScreen({ username, onLogout, onUnauthorized }) {
  const [products, setProducts] = useState([]);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [categories, setCategories] = useState([]);
  const [searchText, setSearchText] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [cart, setCart] = useState([]);
  const [cartHydrated, setCartHydrated] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [lastOrderData, setLastOrderData] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState('');
  const [confirmPaymentOpen, setConfirmPaymentOpen] = useState(false);
  const [amountReceived, setAmountReceived] = useState(null);
  const [changePasswordOpen, setChangePasswordOpen] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [restockRequests, setRestockRequests] = useState([]);
  const [restockTarget, setRestockTarget] = useState(null);
  const [restockHistoryOpen, setRestockHistoryOpen] = useState(false);
  const [restockSubmitting, setRestockSubmitting] = useState(false);
  const [restockForm] = Form.useForm();
  const [myOrdersOpen, setMyOrdersOpen] = useState(false);
  const [myOrdersDate, setMyOrdersDate] = useState(() =>
    new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10)
  );
  const [myOrders, setMyOrders] = useState([]);
  const [loadingMyOrders, setLoadingMyOrders] = useState(false);
  const [reprintingId, setReprintingId] = useState(null);
  const [pendingReprint, setPendingReprint] = useState(false);

  const [vietqrConfig, setVietqrConfig] = useState({
    bank: process.env.NEXT_PUBLIC_VIETQR_BANK || '',
    account: process.env.NEXT_PUBLIC_VIETQR_ACCOUNT || '',
    name: process.env.NEXT_PUBLIC_VIETQR_NAME || '',
  });
  const [showVietqrForm, setShowVietqrForm] = useState(false);
  const [vietqrImgError, setVietqrImgError] = useState(false);
  const [bankingMode, setBankingMode] = useState('SANDBOX');

  const [momoSession, setMomoSession] = useState(null);
  const [momoQrUrl, setMomoQrUrl] = useState('');
  const [selectedQrHost, setSelectedQrHost] = useState('');
  const [momoModalOpen, setMomoModalOpen] = useState(false);
  const [momoCreating, setMomoCreating] = useState(false);
  const momoFinalizeLockRef = useRef(false);

  const componentRef = useRef(null);
  const [messageApi, contextHolder] = message.useMessage();
  const screens = Grid.useBreakpoint();
  const isStacked = screens.lg === false;
  const isMobile = screens.md === false;

  const handlePrint = useReactToPrint({
    contentRef: componentRef,
    documentTitle: 'Hoa_Don_MINIPOS',
  });

  const handlePrintReceipt = () => {
    if (lastOrderData) {
      handlePrint();
    }
  };

  useEffect(() => {
    if (pendingReprint && lastOrderData) {
      setPendingReprint(false);
      handlePrint();
    }
  }, [pendingReprint, lastOrderData, handlePrint]);

  useEffect(() => {
    if (!vietqrConfig.bank || !vietqrConfig.account) {
      try {
        const saved = localStorage.getItem(VIETQR_STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed.bank && parsed.account) {
            setVietqrConfig(parsed);
          }
        }
      } catch {}
    }
  }, [vietqrConfig.bank, vietqrConfig.account]);

  useEffect(() => {
    try {
      const savedCart = sessionStorage.getItem(CART_STORAGE_KEY);
      if (savedCart) {
        const parsed = JSON.parse(savedCart);
        if (Array.isArray(parsed)) {
          setCart(parsed);
        }
      }
    } catch {
      sessionStorage.removeItem(CART_STORAGE_KEY);
    } finally {
      setCartHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!cartHydrated) return;
    try {
      sessionStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {}
    if (cart.length > 0 && !idempotencyKey) {
      setIdempotencyKey(generateIdempotencyKey());
    } else if (cart.length === 0 && idempotencyKey) {
      setIdempotencyKey('');
    }
  }, [cart, cartHydrated, idempotencyKey]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchText);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchText]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'F2') {
        e.preventDefault();
        setCameraOpen(true);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const fetchCategories = useCallback(async () => {
    try {
      const response = await fetch(`${getApiBase()}/categories`, {
        headers: getAuthHeaders(),
      });
      if (response.status === 401) {
        if (onUnauthorized) onUnauthorized();
        return;
      }
      const result = await response.json();
      if (result.success) {
        setCategories(result.data);
      }
    } catch {}
  }, [onUnauthorized]);

  const fetchProducts = useCallback(async () => {
    setLoadingProducts(true);
    try {
      const params = new URLSearchParams({ includeStock: 'true' });
      if (debouncedSearch.trim()) {
        params.set('search', debouncedSearch.trim());
      }
      if (selectedCategory) {
        params.set('categoryId', selectedCategory);
      }
      const response = await fetch(`${getApiBase()}/products?${params.toString()}`, {
        headers: getAuthHeaders(),
      });
      if (response.status === 401) {
        if (onUnauthorized) onUnauthorized();
        return;
      }
      const result = await response.json();
      if (result.success) {
        setProducts(result.data);
      }
    } catch (error) {
      console.error('Lỗi khi tải sản phẩm:', error);
    } finally {
      setLoadingProducts(false);
    }
  }, [debouncedSearch, selectedCategory, onUnauthorized]);

  const fetchRestockRequests = useCallback(async () => {
    try {
      const response = await fetch(`${getApiBase()}/restock-requests`, {
        headers: getAuthHeaders(),
      });
      if (response.status === 401) {
        if (onUnauthorized) onUnauthorized();
        return;
      }
      const result = await response.json();
      if (response.ok && result.success) {
        setRestockRequests(result.data || []);
      }
    } catch {}
  }, [onUnauthorized]);

  useEffect(() => {
    fetchCategories();
    fetchRestockRequests();
  }, [fetchCategories, fetchRestockRequests]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const handleAddToCart = useCallback(
    (product) => {
      const stock = Number(product.stock ?? 0);
      if (stock <= 0) {
        messageApi.warning(`Sản phẩm "${product.name}" đã hết hàng`);
        return;
      }

      setCart((prevCart) => {
        const current = prevCart.find((item) => item._id === product._id);
        if (current) {
          if (current.quantity >= stock) {
            messageApi.warning(`Chỉ còn ${stock}`);
            return prevCart;
          }
          return prevCart.map((item) =>
            item._id === product._id
              ? { ...item, quantity: item.quantity + 1, stock }
              : item
          );
        }
        return [...prevCart, { ...product, stock, quantity: 1 }];
      });
      setIdempotencyKey(generateIdempotencyKey());
    },
    [messageApi]
  );

  const lookupAndAddByBarcode = useCallback(
    async (rawCode) => {
      const code = String(rawCode || '').trim();
      if (!code) return;

      try {
        const response = await fetch(
          `${getApiBase()}/products?includeStock=true&barcode=${encodeURIComponent(code)}`,
          { headers: getAuthHeaders() }
        );
        if (response.status === 401) {
          if (onUnauthorized) onUnauthorized();
          return;
        }
        const result = await response.json();
        if (response.ok && result.success && result.data && result.data.length > 0) {
          handleAddToCart(result.data[0]);
          messageApi.success(`Đã thêm: ${result.data[0].name}`);
        } else {
          messageApi.warning(`Không tìm thấy mã ${code}`);
        }
      } catch {
        messageApi.error('Lỗi kết nối máy chủ khi tìm mã vạch!');
      }
    },
    [handleAddToCart, messageApi, onUnauthorized]
  );

  const handleUpdateQuantity = (productId, amount) => {
    if (amount > 0) {
      const cartItem = cart.find((item) => item._id === productId);
      const productInList = products.find((p) => p._id === productId);
      const availableStock = Number(productInList?.stock ?? cartItem?.stock ?? 0);
      if (cartItem && cartItem.quantity + amount > availableStock) {
        messageApi.warning(`Chỉ còn ${availableStock}`);
        return;
      }
    }

    setCart((prevCart) => {
      return prevCart
        .map((item) => {
          if (item._id === productId) {
            return { ...item, quantity: item.quantity + amount };
          }
          return item;
        })
        .filter((item) => item.quantity > 0);
    });
    setIdempotencyKey(generateIdempotencyKey());
  };

  const handleRemoveCartItem = (productId) => {
    setCart((prev) => prev.filter((item) => item._id !== productId));
    setIdempotencyKey(generateIdempotencyKey());
  };

  const totalAmount = cart.reduce((sum, item) => sum + item.retailPrice * item.quantity, 0);
  const paymentRef = idempotencyKey ? `MINIPOS${idempotencyKey.slice(0, 6)}` : '';
  const numericAmountReceived = Number(amountReceived ?? 0);
  const hasEnteredCash = amountReceived !== null && amountReceived !== '';
  const isCashInsufficient =
    paymentMethod === 'CASH' && (!hasEnteredCash || numericAmountReceived < totalAmount);
  const changeAmount =
    paymentMethod === 'CASH' && hasEnteredCash && numericAmountReceived >= totalAmount
      ? numericAmountReceived - totalAmount
      : 0;

  useEffect(() => {
    setVietqrImgError(false);
  }, [vietqrConfig.bank, vietqrConfig.account, totalAmount, paymentRef]);

  const submitOrder = useCallback(
    async (overridePaymentRef) => {
      if (submitting) return;
      if (cart.length === 0) {
        messageApi.warning('Giỏ hàng đang trống!');
        return;
      }

      const activeKey = idempotencyKey || generateIdempotencyKey();
      const activePaymentRef =
        overridePaymentRef ||
        (paymentMethod === 'BANKING' ? `MINIPOS${activeKey.slice(0, 6)}` : '');

      const orderPayload = {
        paymentMethod,
        idempotencyKey: activeKey,
        ...(activePaymentRef ? { paymentRef: activePaymentRef } : {}),
        ...(paymentMethod === 'CASH' && hasEnteredCash
          ? { amountReceived: numericAmountReceived }
          : {}),
        items: cart.map((item) => ({
          productId: item._id,
          quantity: item.quantity,
        })),
      };

      setSubmitting(true);
      try {
        const response = await fetch(`${getApiBase()}/orders`, {
          method: 'POST',
          headers: getAuthHeaders(),
          body: JSON.stringify(orderPayload),
        });

        if (response.status === 401) {
          if (onUnauthorized) onUnauthorized();
          return;
        }

        const result = await response.json();

        if ((response.status === 201 || response.ok) && result.success) {
          const serverOrder = result.data?.order;
          const serverDetails = result.data?.details || [];

          setLastOrderData({
            orderId: serverOrder?.orderNo || serverOrder?._id || '',
            cashierName: serverOrder?.cashierId?.username || '',
            totalAmount: serverOrder?.totalAmount ?? totalAmount,
            date: serverOrder?.createdAt
              ? new Date(serverOrder.createdAt).toLocaleString('vi-VN')
              : new Date().toLocaleString('vi-VN'),
            paymentMethod: serverOrder?.paymentMethod || paymentMethod,
            paymentRef: serverOrder?.paymentRef || activePaymentRef,
            amountReceived: serverOrder?.amountReceived ?? null,
            changeAmount: serverOrder?.changeAmount ?? null,
            items:
              serverDetails.length > 0
                ? serverDetails.map((d) => ({
                    productId: d.productId?._id || d.productId,
                    name: d.productId?.name || 'Sản phẩm',
                    quantity: d.quantity,
                    subTotal: d.subTotal,
                  }))
                : cart.map((c) => ({
                    productId: c._id,
                    name: c.name,
                    quantity: c.quantity,
                    subTotal: c.retailPrice * c.quantity,
                  })),
          });
          setCart([]);
          setIdempotencyKey('');
          setAmountReceived(null);
          setConfirmPaymentOpen(false);
          setMomoModalOpen(false);
          setMomoSession(null);
          setMomoQrUrl('');
          sessionStorage.removeItem(CART_STORAGE_KEY);
          fetchProducts();
          messageApi.success('Thanh toán thành công');
        } else {
          messageApi.error(`Lỗi thanh toán: ${result.message}`);
        }
      } catch (error) {
        console.error('Lỗi kết nối máy chủ:', error);
        messageApi.error('Lỗi kết nối máy chủ!');
      } finally {
        setSubmitting(false);
      }
    },
    [
      submitting,
      cart,
      idempotencyKey,
      paymentMethod,
      hasEnteredCash,
      numericAmountReceived,
      totalAmount,
      onUnauthorized,
      fetchProducts,
      messageApi,
    ]
  );

  const buildSandboxUrlForHost = (sandboxPath, host) => {
    const portPart = window.location.port ? `:${window.location.port}` : '';
    return `${window.location.protocol}//${host}${portPart}${sandboxPath}`;
  };

  const handleChangeQrHost = async (nextHost) => {
    if (!momoSession) return;
    const nextUrl = buildSandboxUrlForHost(momoSession.sandboxPath, nextHost);
    const nextQr = await QRCode.toDataURL(nextUrl, { width: 220, margin: 2 });
    setSelectedQrHost(nextHost);
    setMomoSession((prev) => (prev ? { ...prev, sandboxUrl: nextUrl } : prev));
    setMomoQrUrl(nextQr);
  };

  const startMomoSandboxSession = async (method) => {
    setMomoCreating(true);
    momoFinalizeLockRef.current = false;
    try {
      const response = await fetch(`${getApiBase()}/payments/momo-sandbox`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          method,
          items: cart.map((item) => ({
            productId: item._id,
            quantity: item.quantity,
          })),
        }),
      });
      if (response.status === 401) {
        if (onUnauthorized) onUnauthorized();
        return;
      }
      const result = await response.json();
      if (response.ok && result.success) {
        const sessionData = result.data;
        const currentHost = window.location.hostname;
        const isLoopback = currentHost === 'localhost' || currentHost === '127.0.0.1';
        const preferredHost = isLoopback && sessionData.lanIp ? sessionData.lanIp : currentHost;
        const sandboxUrl = buildSandboxUrlForHost(sessionData.sandboxPath, preferredHost);
        const qrDataUrl = await QRCode.toDataURL(sandboxUrl, { width: 220, margin: 2 });
        setSelectedQrHost(preferredHost);
        setMomoSession({ ...sessionData, sandboxUrl });
        setMomoQrUrl(qrDataUrl);
        setMomoModalOpen(true);
      } else {
        messageApi.error(result.message || 'Không tạo được phiên thanh toán QR');
      }
    } catch {
      messageApi.error('Lỗi kết nối máy chủ khi tạo mã QR thanh toán!');
    } finally {
      setMomoCreating(false);
    }
  };

  useEffect(() => {
    if (!momoModalOpen || !momoSession?.ref || momoSession.status !== 'PENDING') {
      return;
    }

    const timer = setInterval(async () => {
      try {
        const response = await fetch(
          `${getApiBase()}/payments/momo-sandbox/${momoSession.ref}`,
          { headers: getAuthHeaders() }
        );
        if (response.status === 401) {
          clearInterval(timer);
          if (onUnauthorized) onUnauthorized();
          return;
        }
        const result = await response.json();
        if (!response.ok || !result.success) return;

        const nextStatus = result.data.status;
        if (nextStatus === 'PAID' && !momoFinalizeLockRef.current) {
          momoFinalizeLockRef.current = true;
          clearInterval(timer);
          setMomoSession((prev) => (prev ? { ...prev, ...result.data } : prev));
          await submitOrder(momoSession.ref);
        } else if (nextStatus === 'CANCELLED' || nextStatus === 'EXPIRED') {
          clearInterval(timer);
          setMomoSession((prev) => (prev ? { ...prev, ...result.data } : prev));
        }
      } catch {}
    }, 2000);

    return () => clearInterval(timer);
  }, [momoModalOpen, momoSession, onUnauthorized, submitOrder]);

  const handleCancelMomoModal = async () => {
    if (momoSession?.ref && momoSession.status === 'PENDING') {
      try {
        await fetch(`${getApiBase()}/payments/momo-sandbox/${momoSession.ref}/cancel`, {
          method: 'POST',
          headers: getAuthHeaders(),
        });
      } catch {}
    }
    setMomoModalOpen(false);
    setMomoSession(null);
    setMomoQrUrl('');
  };

  const handleCheckout = () => {
    if (submitting || momoCreating) return;
    if (cart.length === 0) {
      messageApi.warning('Giỏ hàng đang trống!');
      return;
    }
    if (paymentMethod === 'CASH' && isCashInsufficient) {
      messageApi.warning('Vui lòng nhập đủ số tiền khách đưa!');
      return;
    }
    if (paymentMethod === 'BANKING') {
      if (bankingMode === 'SANDBOX') {
        startMomoSandboxSession('BANKING');
      } else {
        setConfirmPaymentOpen(true);
      }
      return;
    }
    if (paymentMethod === 'MOMO') {
      startMomoSandboxSession('MOMO');
      return;
    }
    submitOrder();
  };

  const handleSaveVietqrConfig = (e) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const nextConfig = {
      bank: String(formData.get('bank') || '').trim(),
      account: String(formData.get('account') || '').trim(),
      name: String(formData.get('name') || '').trim(),
    };
    setVietqrConfig(nextConfig);
    try {
      localStorage.setItem(VIETQR_STORAGE_KEY, JSON.stringify(nextConfig));
    } catch {}
    setShowVietqrForm(false);
    messageApi.success('Đã lưu cấu hình VietQR');
  };

  const fetchMyOrders = useCallback(
    async (targetDate = myOrdersDate) => {
      setLoadingMyOrders(true);
      try {
        const params = new URLSearchParams({ mine: 'true' });
        if (targetDate) {
          params.set('date', targetDate);
        }
        const response = await fetch(`${getApiBase()}/orders?${params.toString()}`, {
          headers: getAuthHeaders(),
        });
        if (response.status === 401) {
          if (onUnauthorized) onUnauthorized();
          return;
        }
        const result = await response.json();
        if (response.ok && result.success) {
          setMyOrders(result.data || []);
        } else {
          messageApi.error(result.message || 'Không thể tải danh sách hóa đơn');
        }
      } catch {
        messageApi.error('Lỗi kết nối máy chủ khi tải hóa đơn');
      } finally {
        setLoadingMyOrders(false);
      }
    },
    [messageApi, myOrdersDate, onUnauthorized]
  );

  const handleReprintOrder = async (orderId) => {
    setReprintingId(orderId);
    try {
      const response = await fetch(`${getApiBase()}/orders/${orderId}`, {
        headers: getAuthHeaders(),
      });
      if (response.status === 401) {
        if (onUnauthorized) onUnauthorized();
        return;
      }
      const result = await response.json();
      if (response.ok && result.success && result.data?.order) {
        const serverOrder = result.data.order;
        const serverDetails = result.data.details || [];
        setLastOrderData({
          orderId: serverOrder.orderNo || serverOrder._id || '',
          cashierName: serverOrder.cashierId?.username || '',
          totalAmount: serverOrder.totalAmount ?? 0,
          date: serverOrder.createdAt
            ? new Date(serverOrder.createdAt).toLocaleString('vi-VN')
            : new Date().toLocaleString('vi-VN'),
          paymentMethod: serverOrder.paymentMethod || '',
          paymentRef: serverOrder.paymentRef || '',
          amountReceived: serverOrder.amountReceived ?? null,
          changeAmount: serverOrder.changeAmount ?? null,
          items: serverDetails.map((d) => ({
            productId: d.productId?._id || d.productId,
            name: d.productId?.name || 'Sản phẩm',
            quantity: d.quantity,
            subTotal: d.subTotal,
          })),
        });
        setPendingReprint(true);
      } else {
        messageApi.error(result.message || 'Không thể tải chi tiết hóa đơn để in lại');
      }
    } catch {
      messageApi.error('Lỗi kết nối máy chủ khi tải hóa đơn');
    } finally {
      setReprintingId(null);
    }
  };

  const openRestockModal = (product) => {
    setRestockTarget(product);
    restockForm.setFieldsValue({
      requestedQuantity: Math.max(10, Number(product.minStock ?? 10) * 2),
      note: Number(product.stock ?? 0) === 0 ? 'Khách hỏi mua tại quầy nhưng đã hết hàng' : 'Hàng tại quầy sắp hết',
    });
  };

  const handleSubmitRestock = async (values) => {
    if (!restockTarget) return;
    setRestockSubmitting(true);
    try {
      const response = await fetch(`${getApiBase()}/restock-requests`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          productId: restockTarget._id,
          requestedQuantity: Number(values.requestedQuantity),
          note: values.note ? values.note.trim() : '',
        }),
      });
      if (response.status === 401) {
        if (onUnauthorized) onUnauthorized();
        return;
      }
      const result = await response.json();
      if (response.ok && result.success) {
        messageApi.success(result.message || 'Đã gửi đề xuất nhập hàng tới Kiểm kho!');
        setRestockTarget(null);
        restockForm.resetFields();
        fetchRestockRequests();
      } else {
        messageApi.error(result.message || 'Không thể gửi đề xuất nhập hàng');
      }
    } catch {
      messageApi.error('Lỗi kết nối máy chủ khi gửi đề xuất nhập hàng!');
    } finally {
      setRestockSubmitting(false);
    }
  };

  const pendingRestockProductIds = new Set(
    restockRequests
      .filter((r) => r.status === 'PENDING')
      .map((r) => r.productId?._id || r.productId)
  );
  const pendingRestockCount = restockRequests.filter((r) => r.status === 'PENDING').length;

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
                    openRestockModal(record);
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
                handleAddToCart(record);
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
        display: 'flex',
        flexDirection: 'column',
        minHeight: '100vh',
        height: isStacked ? 'auto' : '100vh',
        background: '#f5f5f5',
      }}
    >
      {contextHolder}

      <div
        style={{
          minHeight: 54,
          background: '#001529',
          color: '#fff',
          padding: isMobile ? '8px 12px' : '8px 20px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 8,
          flexShrink: 0,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <strong style={{ fontSize: isMobile ? 15 : 17 }}>MINIPOS THU NGÂN</strong>
          {!isMobile && <Tag color="blue">Bán hàng quầy</Tag>}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          {username && !isMobile && (
            <span style={{ fontSize: 13, color: '#d9d9d9' }}>
              Thu ngân: <strong style={{ color: '#fff' }}>{username}</strong>
            </span>
          )}
          <Button
            size="small"
            onClick={() => {
              setMyOrdersOpen(true);
              fetchMyOrders(myOrdersDate);
            }}
          >
            Đơn của tôi
          </Button>
          <Badge count={pendingRestockCount} size="small">
            <Button
              size="small"
              onClick={() => {
                fetchRestockRequests();
                setRestockHistoryOpen(true);
              }}
            >
              Đề xuất kho
            </Button>
          </Badge>
          <Button size="small" onClick={() => setChangePasswordOpen(true)}>
            Đổi mật khẩu
          </Button>
          {onLogout && (
            <Button size="small" danger type="primary" onClick={onLogout}>
              Đăng xuất
            </Button>
          )}
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          flexDirection: isStacked ? 'column' : 'row',
          flex: 1,
          overflow: isStacked ? 'visible' : 'hidden',
        }}
      >
        <div
          style={{
            flex: isStacked ? 'none' : 6,
            minWidth: 0,
            padding: isMobile ? '10px' : '16px',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
            overflow: isStacked ? 'visible' : 'hidden',
          }}
        >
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
                onChange={(e) => setSearchText(e.target.value)}
                allowClear
                style={{ flex: '2 1 190px', minWidth: 0 }}
              />
              <Select
                value={selectedCategory}
                onChange={(val) => setSelectedCategory(val)}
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
                onClick={() => setCameraOpen(true)}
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
                      if (!out) handleAddToCart(record);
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
        </div>

        <div
          style={{
            flex: isStacked ? 'none' : 4,
            minWidth: isStacked ? '100%' : 330,
            padding: isMobile ? '12px' : '16px',
            borderLeft: isStacked ? 'none' : '1px solid #e8e8e8',
            borderTop: isStacked ? '2px solid #e8e8e8' : 'none',
            backgroundColor: '#fff',
            display: 'flex',
            flexDirection: 'column',
            overflow: isStacked ? 'visible' : 'hidden',
            boxSizing: 'border-box',
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 10,
              paddingBottom: 8,
              borderBottom: '1px solid #f0f0f0',
            }}
          >
            <h3 style={{ margin: 0, fontSize: 17 }}>Giỏ hàng thanh toán ({cart.length} món)</h3>
            {cart.length > 0 && (
              <Button
                size="small"
                danger
                type="text"
                onClick={() => {
                  setCart([]);
                  setIdempotencyKey('');
                }}
              >
                Xóa hết
              </Button>
            )}
          </div>

          <div style={{ flex: isStacked ? 'none' : 1, overflowY: isStacked ? 'visible' : 'auto', paddingRight: 4, maxHeight: isStacked ? 320 : 'none' }}>
            {cart.length === 0 ? (
              <div style={{ color: '#999', textAlign: 'center', marginTop: 40 }}>
                Quét mã vạch hoặc chọn sản phẩm bên trái để thêm vào giỏ.
              </div>
            ) : (
              cart.map((item) => (
                <div
                  key={item._id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: '10px',
                    borderBottom: '1px dashed #e8e8e8',
                    paddingBottom: '8px',
                    gap: 8,
                  }}
                >
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: 14, wordBreak: 'break-word' }}>
                      {item.name}
                    </div>
                    <div style={{ fontSize: 12, color: '#888' }}>
                      {item.retailPrice.toLocaleString('vi-VN')} đ
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Button size="small" onClick={() => handleUpdateQuantity(item._id, -1)}>
                      -
                    </Button>
                    <span style={{ fontWeight: 'bold', minWidth: 22, textAlign: 'center' }}>
                      {item.quantity}
                    </span>
                    <Button size="small" onClick={() => handleUpdateQuantity(item._id, 1)}>
                      +
                    </Button>
                  </div>
                  <div style={{ fontWeight: 'bold', minWidth: 82, textAlign: 'right' }}>
                    {(item.retailPrice * item.quantity).toLocaleString('vi-VN')} đ
                  </div>
                  <Button
                    size="small"
                    type="text"
                    danger
                    onClick={() => handleRemoveCartItem(item._id)}
                  >
                    ×
                  </Button>
                </div>
              ))
            )}
          </div>

          <div
            style={{
              borderTop: '2px solid #262626',
              paddingTop: '12px',
              marginTop: '10px',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: '20px',
                fontWeight: 'bold',
                marginBottom: '10px',
              }}
            >
              <span>Tổng tiền:</span>
              <span style={{ color: '#cf1322' }}>
                {totalAmount.toLocaleString('vi-VN')} đ
              </span>
            </div>

            <div style={{ marginBottom: '10px' }}>
              <div style={{ fontWeight: 600, marginBottom: '6px', fontSize: '13px' }}>
                Phương thức thanh toán:
              </div>
              <Radio.Group
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
              >
                <Radio value="CASH">Tiền mặt</Radio>
                <Radio value="BANKING">Ngân hàng (VietQR)</Radio>
                <Radio value="MOMO">Ví MoMo (Sandbox)</Radio>
              </Radio.Group>
            </div>

            {paymentMethod === 'CASH' && (
              <div
                style={{
                  marginBottom: '10px',
                  padding: '10px',
                  backgroundColor: '#fafafa',
                  borderRadius: '8px',
                  border: '1px solid #eee',
                }}
              >
                <div style={{ fontWeight: 600, marginBottom: '6px', fontSize: '13px' }}>
                  Khách đưa:
                </div>
                <InputNumber
                  style={{ width: '100%', marginBottom: '8px' }}
                  min={0}
                  value={amountReceived}
                  onChange={(val) => setAmountReceived(val)}
                  placeholder="Nhập số tiền khách đưa (VNĐ)"
                  formatter={(value) => `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
                  parser={(value) => value.replace(/\$\s?|(,*)/g, '')}
                />
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '8px' }}>
                  <Button size="small" onClick={() => setAmountReceived(totalAmount)}>
                    Đủ tiền
                  </Button>
                  {[50000, 100000, 200000, 500000].map((val) => (
                    <Button key={val} size="small" onClick={() => setAmountReceived(val)}>
                      {val.toLocaleString('vi-VN')}
                    </Button>
                  ))}
                </div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: '14px',
                    fontWeight: 'bold',
                  }}
                >
                  <span>Tiền thối:</span>
                  <span
                    style={{
                      color:
                        hasEnteredCash && numericAmountReceived < totalAmount
                          ? '#cf1322'
                          : '#1677ff',
                    }}
                  >
                    {hasEnteredCash && numericAmountReceived < totalAmount
                      ? `Thiếu ${(totalAmount - numericAmountReceived).toLocaleString('vi-VN')} đ`
                      : `${changeAmount.toLocaleString('vi-VN')} đ`}
                  </span>
                </div>
              </div>
            )}

            {paymentMethod === 'BANKING' && (
              <div
                style={{
                  textAlign: 'center',
                  marginBottom: '10px',
                  padding: '10px',
                  backgroundColor: '#fafafa',
                  borderRadius: '8px',
                  border: '1px solid #eee',
                }}
              >
                <div style={{ marginBottom: 8 }}>
                  <Radio.Group
                    size="small"
                    value={bankingMode}
                    onChange={(e) => setBankingMode(e.target.value)}
                  >
                    <Radio.Button value="SANDBOX">QR Sandbox (Quét ĐT giả lập)</Radio.Button>
                    <Radio.Button value="VIETQR">VietQR thật (NAPAS 247)</Radio.Button>
                  </Radio.Group>
                </div>

                {bankingMode === 'SANDBOX' ? (
                  <div style={{ fontSize: 12, color: '#555', textAlign: 'left' }}>
                    Bấm <strong>Tạo QR Ngân hàng</strong> để tạo mã QR trỏ sang trang chuyển khoản
                    mô phỏng. Dùng Camera điện thoại quét QR (cùng Wi-Fi) để demo không mất tiền thật.
                  </div>
                ) : (
                  <>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: 6,
                      }}
                    >
                      <span style={{ fontSize: '13px', fontWeight: 'bold' }}>
                        Quét bằng app Ngân hàng thật:
                      </span>
                      <Button size="small" type="link" onClick={() => setShowVietqrForm((v) => !v)}>
                        {showVietqrForm ? 'Đóng cấu hình' : 'Cấu hình TK'}
                      </Button>
                    </div>

                    {showVietqrForm && (
                      <form
                        onSubmit={handleSaveVietqrConfig}
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 6,
                          marginBottom: 8,
                          textAlign: 'left',
                        }}
                      >
                        <Input
                          name="bank"
                          size="small"
                          defaultValue={vietqrConfig.bank}
                          placeholder="Mã ngân hàng (VD: 970436)"
                          required
                        />
                        <Input
                          name="account"
                          size="small"
                          defaultValue={vietqrConfig.account}
                          placeholder="Số tài khoản nhận"
                          required
                        />
                        <Input
                          name="name"
                          size="small"
                          defaultValue={vietqrConfig.name}
                          placeholder="Tên chủ tài khoản"
                        />
                        <Button size="small" type="primary" htmlType="submit">
                          Lưu cấu hình VietQR
                        </Button>
                      </form>
                    )}

                    {vietqrConfig.bank && vietqrConfig.account ? (
                      <>
                        {!vietqrImgError ? (
                          <img
                            src={`https://img.vietqr.io/image/${vietqrConfig.bank}-${vietqrConfig.account}-compact2.png?amount=${totalAmount}&addInfo=${encodeURIComponent(
                              paymentRef
                            )}&accountName=${encodeURIComponent(vietqrConfig.name || '')}`}
                            alt="VietQR"
                            onError={() => setVietqrImgError(true)}
                            style={{
                              width: '150px',
                              height: 'auto',
                              maxHeight: '150px',
                              objectFit: 'contain',
                            }}
                          />
                        ) : (
                          <Alert
                            type="warning"
                            showIcon
                            message="Không tải được ảnh QR từ img.vietqr.io (kiểm tra mạng hoặc mã ngân hàng/STK)"
                            style={{ marginBottom: 6, textAlign: 'left' }}
                          />
                        )}
                        <p style={{ margin: '4px 0 0', fontSize: '12px', fontWeight: 'bold' }}>
                          NH: {vietqrConfig.bank} — STK: {vietqrConfig.account}
                          {paymentRef ? ` — Nội dung: ${paymentRef}` : ''}
                        </p>
                      </>
                    ) : (
                      <Alert
                        type="warning"
                        showIcon
                        message="Chưa cấu hình VietQR. Bấm 'Cấu hình TK' ở trên hoặc tạo frontend/.env.local"
                        style={{ textAlign: 'left' }}
                      />
                    )}
                  </>
                )}
              </div>
            )}

            {paymentMethod === 'MOMO' && (
              <div
                style={{
                  marginBottom: '10px',
                  padding: '10px 12px',
                  backgroundColor: '#fff0f6',
                  borderRadius: '8px',
                  border: '1px dashed #eb2f96',
                  fontSize: 12,
                }}
              >
                <div style={{ fontWeight: 700, color: '#a50064', marginBottom: 4 }}>
                  Thanh toán Ví MoMo Sandbox (Tạo QR thực tế)
                </div>
                <div style={{ color: '#555' }}>
                  Bấm <strong>Thanh Toán</strong> để tạo mã QR trỏ sang trang mô phỏng ví MoMo.
                  Đơn hàng sẽ tự hoàn tất ngay khi khách xác nhận trả tiền trên trang sandbox.
                </div>
              </div>
            )}

            <div style={{ display: 'flex', gap: '10px' }}>
              <Button
                type="primary"
                size="large"
                onClick={handleCheckout}
                loading={submitting || momoCreating}
                disabled={cart.length === 0 || isCashInsufficient}
                style={{
                  flex: 1,
                  height: 46,
                  backgroundColor:
                    cart.length === 0 || isCashInsufficient ? undefined : '#52c41a',
                  borderColor:
                    cart.length === 0 || isCashInsufficient ? undefined : '#52c41a',
                  fontWeight: 'bold',
                }}
              >
                {paymentMethod === 'MOMO'
                  ? 'Tạo QR MoMo'
                  : paymentMethod === 'BANKING' && bankingMode === 'SANDBOX'
                  ? 'Tạo QR Ngân hàng'
                  : 'Thanh Toán'}
              </Button>
              <Button
                size="large"
                onClick={handlePrintReceipt}
                disabled={!lastOrderData}
                style={{ flex: 1, height: 46, fontWeight: 'bold' }}
              >
                In Hóa Đơn
              </Button>
            </div>
          </div>
        </div>
      </div>

      <Modal
        title="Xác nhận thanh toán Ngân hàng"
        open={confirmPaymentOpen}
        onOk={() => submitOrder()}
        onCancel={() => setConfirmPaymentOpen(false)}
        okText={`Đã nhận đủ ${totalAmount.toLocaleString('vi-VN')} đ`}
        cancelText="Chưa nhận / Đóng"
        confirmLoading={submitting}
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

      <Modal
        title={
          momoSession?.method === 'BANKING'
            ? 'Quét mã QR Ngân hàng (Sandbox)'
            : 'Quét mã QR để thanh toán MoMo (Sandbox)'
        }
        open={momoModalOpen}
        onCancel={handleCancelMomoModal}
        footer={[
          <Button key="cancel" danger onClick={handleCancelMomoModal}>
            Hủy giao dịch
          </Button>,
        ]}
        destroyOnHidden
        width={440}
      >
        {momoSession && (
          <div style={{ textAlign: 'center' }}>
            <p style={{ marginBottom: 8 }}>
              Số tiền:{' '}
              <strong
                style={{
                  fontSize: 18,
                  color: momoSession.method === 'BANKING' ? '#006837' : '#a50064',
                }}
              >
                {Number(momoSession.amount || 0).toLocaleString('vi-VN')} đ
              </strong>
            </p>
            {momoQrUrl && (
              <img
                src={momoQrUrl}
                alt="QR Sandbox"
                style={{
                  width: 220,
                  height: 220,
                  border: '1px solid #f0f0f0',
                  borderRadius: 8,
                  padding: 6,
                }}
              />
            )}
            <p style={{ margin: '8px 0 4px', fontSize: 13 }}>
              Mã giao dịch: <code>{momoSession.ref}</code>
            </p>
            {momoSession.sandboxUrl && (
              <p style={{ margin: '0 0 8px', fontSize: 11, color: '#666', wordBreak: 'break-all' }}>
                Link trên QR: <code>{momoSession.sandboxUrl}</code>
              </p>
            )}
            {momoSession.lanIps && momoSession.lanIps.length > 0 && momoSession.status === 'PENDING' && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                  marginBottom: 8,
                }}
              >
                <span style={{ fontSize: 12 }}>Host QR (dùng IP LAN cho ĐT):</span>
                <Select
                  size="small"
                  value={selectedQrHost}
                  onChange={handleChangeQrHost}
                  style={{ width: 155 }}
                >
                  {Array.from(new Set([...momoSession.lanIps, window.location.hostname])).map(
                    (host) => (
                      <Select.Option key={host} value={host}>
                        {host}
                      </Select.Option>
                    )
                  )}
                </Select>
              </div>
            )}
            {momoSession.status === 'PENDING' && (
              <Alert
                type="info"
                showIcon
                message="Đang chờ khách quét QR bằng điện thoại (cùng Wi-Fi) hoặc mở link xác nhận..."
                style={{ margin: '10px 0', textAlign: 'left' }}
              />
            )}
            {momoSession.status === 'CANCELLED' && (
              <Alert
                type="error"
                showIcon
                message="Khách đã từ chối giao dịch này."
                style={{ margin: '10px 0', textAlign: 'left' }}
              />
            )}
            {momoSession.status === 'EXPIRED' && (
              <Alert
                type="warning"
                showIcon
                message="Giao dịch đã hết hạn, vui lòng hủy và tạo mã mới."
                style={{ margin: '10px 0', textAlign: 'left' }}
              />
            )}
            {momoSession.sandboxUrl && momoSession.status === 'PENDING' && (
              <Button
                type="primary"
                block
                onClick={() => window.open(momoSession.sandboxUrl, '_blank', 'noopener,noreferrer')}
                style={{
                  background: momoSession.method === 'BANKING' ? '#006837' : '#a50064',
                  borderColor: momoSession.method === 'BANKING' ? '#006837' : '#a50064',
                  marginTop: 6,
                }}
              >
                Mở trang Thanh toán Sandbox trên trình duyệt này
              </Button>
            )}
          </div>
        )}
      </Modal>

      <CameraScannerModal
        open={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onDetected={lookupAndAddByBarcode}
      />

      <ChangePasswordModal
        open={changePasswordOpen}
        onClose={() => setChangePasswordOpen(false)}
        onUnauthorized={onUnauthorized}
      />

      <Modal
        title={
          restockTarget
            ? `Đề xuất nhập bổ sung: ${restockTarget.name}`
            : 'Đề xuất nhập bổ sung'
        }
        open={Boolean(restockTarget)}
        onCancel={() => {
          setRestockTarget(null);
          restockForm.resetFields();
        }}
        footer={null}
        destroyOnHidden
      >
        {restockTarget && (
          <Form
            form={restockForm}
            layout="vertical"
            onFinish={handleSubmitRestock}
            style={{ marginTop: 12 }}
          >
            <p style={{ marginBottom: 12 }}>
              Tồn hiện tại ở quầy: <strong>{restockTarget.stock ?? 0}</strong> (Định mức:{' '}
              <strong>{restockTarget.minStock ?? 10}</strong>)
            </p>
            <Form.Item
              name="requestedQuantity"
              label="Số lượng đề xuất nhập thêm"
              rules={[{ required: true, message: 'Vui lòng nhập số lượng đề xuất!' }]}
            >
              <InputNumber style={{ width: '100%' }} min={1} precision={0} />
            </Form.Item>
            <Form.Item name="note" label="Ghi chú gửi bộ phận Kiểm kho">
              <Input.TextArea rows={3} placeholder="Ví dụ: Khách hỏi mua nhiều nhưng quầy đã hết" />
            </Form.Item>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <Button
                onClick={() => {
                  setRestockTarget(null);
                  restockForm.resetFields();
                }}
              >
                Hủy
              </Button>
              <Button type="primary" htmlType="submit" loading={restockSubmitting}>
                Gửi đề xuất
              </Button>
            </div>
          </Form>
        )}
      </Modal>

      <Modal
        title="Theo dõi đề xuất nhập hàng gửi Kiểm kho"
        open={restockHistoryOpen}
        onCancel={() => setRestockHistoryOpen(false)}
        footer={[
          <Button
            key="refresh"
            onClick={() => {
              fetchRestockRequests();
              fetchProducts();
            }}
          >
            Làm mới tồn & trạng thái
          </Button>,
          <Button key="close" type="primary" onClick={() => setRestockHistoryOpen(false)}>
            Đóng
          </Button>,
        ]}
        width={isMobile ? '95%' : 780}
        style={{ maxWidth: 'calc(100vw - 24px)' }}
        destroyOnHidden
      >
        <Table
          rowKey="_id"
          size="small"
          scroll={{ x: 'max-content' }}
          pagination={{ pageSize: 6 }}
          dataSource={restockRequests}
          columns={[
            {
              title: 'Sản phẩm',
              dataIndex: 'productId',
              key: 'productId',
              render: (p) => (p ? `${p.name} (${p.barcode})` : '-'),
            },
            {
              title: 'SL đề xuất',
              dataIndex: 'requestedQuantity',
              key: 'requestedQuantity',
              align: 'right',
            },
            {
              title: 'Trạng thái',
              dataIndex: 'status',
              key: 'status',
              render: (status) => {
                if (status === 'PENDING') return <Tag color="gold">Chờ Kiểm kho</Tag>;
                if (status === 'FULFILLED') return <Tag color="green">Đã nhập bổ sung</Tag>;
                return <Tag color="red">Từ chối</Tag>;
              },
            },
            {
              title: 'Phản hồi từ Kiểm kho',
              key: 'resolution',
              render: (_, record) => (
                <div style={{ fontSize: 12 }}>
                  {record.fulfilledBy?.username && (
                    <div>
                      <strong>{record.fulfilledBy.username}</strong>
                      {record.fulfilledBatchCode && ` - Lô: ${record.fulfilledBatchCode}`}
                    </div>
                  )}
                  <div>{record.resolutionNote || record.note || '-'}</div>
                </div>
              ),
            },
            {
              title: 'Thời gian',
              dataIndex: 'createdAt',
              key: 'createdAt',
              render: (v) => (v ? new Date(v).toLocaleString('vi-VN') : '-'),
            },
          ]}
        />
      </Modal>

      <Modal
        title="Đơn hàng của tôi (In lại hóa đơn)"
        open={myOrdersOpen}
        onCancel={() => setMyOrdersOpen(false)}
        footer={[
          <Button key="close" type="primary" onClick={() => setMyOrdersOpen(false)}>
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
                setMyOrdersDate(e.target.value);
                fetchMyOrders(e.target.value);
              }
            }}
            style={{
              padding: '4px 10px',
              border: '1px solid #d9d9d9',
              borderRadius: 6,
              fontSize: 13,
            }}
          />
          <Button size="small" onClick={() => fetchMyOrders(myOrdersDate)} loading={loadingMyOrders}>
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
                  onClick={() => handleReprintOrder(record._id)}
                >
                  In lại
                </Button>
              ),
            },
          ]}
        />
      </Modal>

      <div style={{ display: 'none' }}>
        <ReceiptTemplate ref={componentRef} orderData={lastOrderData} />
      </div>
    </div>
  );
}
