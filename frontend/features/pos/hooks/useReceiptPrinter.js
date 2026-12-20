'use client';

import { useEffect, useRef, useState } from 'react';
import { useReactToPrint } from 'react-to-print';

// Hóa đơn gần nhất + in qua react-to-print (ref gắn vào ReceiptTemplate).
export function useReceiptPrinter() {
  const [lastOrderData, setLastOrderData] = useState(null);
  // In lại: đặt cờ rồi in sau khi hóa đơn mới đã render vào mẫu in.
  const pendingReprintRef = useRef(false);
  const componentRef = useRef(null);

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
    if (pendingReprintRef.current && lastOrderData) {
      pendingReprintRef.current = false;
      handlePrint();
    }
  }, [lastOrderData, handlePrint]);

  const reprintOrder = (orderData) => {
    pendingReprintRef.current = true;
    setLastOrderData(orderData);
  };

  return { lastOrderData, setLastOrderData, componentRef, handlePrintReceipt, reprintOrder };
}
