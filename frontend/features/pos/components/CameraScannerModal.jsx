'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Modal, Select, Switch, Alert, Button, theme } from 'antd';
import { colors } from '@/theme/theme';
import { BrowserMultiFormatReader } from '@zxing/browser';
import { BarcodeFormat, DecodeHintType } from '@zxing/library';

const playBeep = () => {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 1100;
    gain.gain.value = 0.08;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.09);
  } catch {}
};

export default function CameraScannerModal({ open, onClose, onDetected }) {
  const { token } = theme.useToken();
  const videoRef = useRef(null);
  const controlsRef = useRef(null);
  const lastScanRef = useRef({ code: '', time: 0 });
  const [devices, setDevices] = useState([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState('');
  const [autoClose, setAutoClose] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [lastScanned, setLastScanned] = useState('');
  const [wasOpen, setWasOpen] = useState(open);

  // Đóng modal thì xóa thông báo cũ, lần mở sau bắt đầu sạch.
  if (wasOpen !== open) {
    setWasOpen(open);
    if (!open) {
      setErrorMsg('');
      setLastScanned('');
    }
  }

  useEffect(() => {
    if (!open) return undefined;

    let cancelled = false;
    const loadDevices = async () => {
      try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          setErrorMsg('Trình duyệt không hỗ trợ truy cập Camera hoặc kết nối không an toàn (cần localhost hoặc HTTPS).');
          return;
        }
        const list = await BrowserMultiFormatReader.listVideoInputDevices();
        if (cancelled) return;
        setDevices(list);
        if (list.length > 0 && !selectedDeviceId) {
          const backCam = list.find((d) => /back|rear|environment/i.test(d.label));
          setSelectedDeviceId(backCam ? backCam.deviceId : list[0].deviceId);
        }
      } catch {
        if (!cancelled) {
          setErrorMsg('Không thể khởi tạo Camera. Vui lòng kiểm tra quyền truy cập Camera của trình duyệt.');
        }
      }
    };

    loadDevices();
    return () => {
      cancelled = true;
    };
  }, [open, selectedDeviceId]);

  useEffect(() => {
    if (!open || !videoRef.current) return;

    let stopped = false;
    const hints = new Map();
    hints.set(DecodeHintType.POSSIBLE_FORMATS, [
      BarcodeFormat.EAN_13,
      BarcodeFormat.EAN_8,
      BarcodeFormat.CODE_128,
      BarcodeFormat.CODE_39,
      BarcodeFormat.UPC_A,
      BarcodeFormat.UPC_E,
      BarcodeFormat.QR_CODE,
    ]);
    hints.set(DecodeHintType.TRY_HARDER, true);

    const reader = new BrowserMultiFormatReader(hints);

    const startScanner = async () => {
      setErrorMsg('');
      try {
        const controls = await reader.decodeFromVideoDevice(
          selectedDeviceId || undefined,
          videoRef.current,
          (result) => {
            if (stopped || !result) return;
            const code = String(result.getText() || '').trim();
            if (!code) return;

            const now = Date.now();
            if (
              lastScanRef.current.code === code &&
              now - lastScanRef.current.time < 1500
            ) {
              return;
            }
            lastScanRef.current = { code, time: now };
            setLastScanned(code);
            playBeep();
            onDetected(code);
            if (autoClose) {
              onClose();
            }
          }
        );
        if (stopped) {
          controls.stop();
        } else {
          controlsRef.current = controls;
        }
      } catch {
        if (!stopped) {
          setErrorMsg('Không mở được Camera. Hãy cấp quyền Camera cho trình duyệt và thử lại.');
        }
      }
    };

    startScanner();

    return () => {
      stopped = true;
      if (controlsRef.current) {
        controlsRef.current.stop();
        controlsRef.current = null;
      }
    };
  }, [open, selectedDeviceId, autoClose, onDetected, onClose]);

  return (
    <Modal
      title="Quét mã vạch bằng Camera"
      open={open}
      onCancel={onClose}
      footer={[
        <Button key="close" onClick={onClose}>
          Đóng Camera
        </Button>,
      ]}
      destroyOnHidden
      width={480}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {errorMsg && <Alert type="error" showIcon title={errorMsg} />}

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 10,
            flexWrap: 'wrap',
          }}
        >
          {devices.length > 1 && (
            <Select
              size="small"
              value={selectedDeviceId}
              onChange={(val) => setSelectedDeviceId(val)}
              style={{ minWidth: 220 }}
            >
              {devices.map((d, idx) => (
                <Select.Option key={d.deviceId} value={d.deviceId}>
                  {d.label || `Camera ${idx + 1}`}
                </Select.Option>
              ))}
            </Select>
          )}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Switch size="small" checked={autoClose} onChange={setAutoClose} />
            <span style={{ fontSize: 12 }}>Tự đóng sau khi quét 1 mã</span>
          </div>
        </div>

        <div
          style={{
            position: 'relative',
            width: '100%',
            aspectRatio: '4 / 3',
            background: '#111',
            borderRadius: 8,
            overflow: 'hidden',
          }}
        >
          <video
            ref={videoRef}
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            muted
            playsInline
          />
          <div
            style={{
              position: 'absolute',
              inset: '20% 12%',
              border: `2px solid ${colors.success}`,
              borderRadius: 8,
              pointerEvents: 'none',
              boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.28)',
            }}
          />
        </div>

        <div style={{ fontSize: 12, color: token.colorTextSecondary, textAlign: 'center' }}>
          Đưa mã vạch EAN-13 / Code128 vào khung xanh.
          {lastScanned ? ` Mã vừa quét: ${lastScanned}` : ''}
        </div>
      </div>
    </Modal>
  );
}
