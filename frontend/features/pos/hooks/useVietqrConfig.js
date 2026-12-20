'use client';

import { useState } from 'react';
import { VIETQR_STORAGE_KEY, readVietqrConfig } from '@/features/pos/utils';

// Cấu hình tài khoản nhận VietQR (lưu localStorage) và trạng thái ảnh QR lỗi.
export function useVietqrConfig({ messageApi }) {
  const [vietqrConfig, setVietqrConfig] = useState(readVietqrConfig);
  const [showVietqrForm, setShowVietqrForm] = useState(false);
  const [failedVietqrUrl, setFailedVietqrUrl] = useState('');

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

  return {
    vietqrConfig,
    showVietqrForm,
    toggleVietqrForm: () => setShowVietqrForm((v) => !v),
    failedVietqrUrl,
    setFailedVietqrUrl,
    handleSaveVietqrConfig,
  };
}
