'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiRequest, notifyApiError } from '@/lib/api';
import { CART_STORAGE_KEY, generateIdempotencyKey, readSavedCart } from '@/features/pos/utils';

// Giỏ hàng + khóa chống trùng hóa đơn. `products` dùng để kiểm tra tồn khi tăng số lượng.
export function useCart({ products, messageApi }) {
  const [cart, setCart] = useState(readSavedCart);
  // Khóa chống tạo trùng hóa đơn; các thao tác sửa giỏ tạo khóa mới.
  const [cartKey, setIdempotencyKey] = useState(() =>
    readSavedCart().length > 0 ? generateIdempotencyKey() : ''
  );
  const idempotencyKey = cart.length > 0 ? cartKey : '';

  useEffect(() => {
    try {
      sessionStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {}
  }, [cart]);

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
        const result = await apiRequest('/products', {
          query: { includeStock: 'true', barcode: code },
        });
        if (result.data && result.data.length > 0) {
          handleAddToCart(result.data[0]);
          messageApi.success(`Đã thêm: ${result.data[0].name}`);
        } else {
          messageApi.warning(`Không tìm thấy mã ${code}`);
        }
      } catch (error) {
        if (error?.sessionExpired) return;
        if (error?.status) {
          // Lỗi HTTP từ backend: giữ hành vi cũ là báo không tìm thấy mã.
          messageApi.warning(`Không tìm thấy mã ${code}`);
        } else {
          notifyApiError(messageApi, error, 'Lỗi kết nối máy chủ khi tìm mã vạch!');
        }
      }
    },
    [handleAddToCart, messageApi]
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

  // "Xóa hết" và sau khi thanh toán thành công: giỏ rỗng, bỏ khóa.
  const clearCart = useCallback(() => {
    setCart([]);
    setIdempotencyKey('');
  }, []);

  const totalAmount = cart.reduce((sum, item) => sum + item.retailPrice * item.quantity, 0);

  return {
    cart,
    idempotencyKey,
    totalAmount,
    handleAddToCart,
    lookupAndAddByBarcode,
    handleUpdateQuantity,
    handleRemoveCartItem,
    clearCart,
  };
}
