'use client';

import ImportBatchModal from '@/features/inventory/components/ImportBatchModal';
import FulfillRequestModal from '@/features/inventory/components/FulfillRequestModal';
import RejectRequestModal from '@/features/inventory/components/RejectRequestModal';
import StocktakeModal from '@/features/inventory/components/StocktakeModal';
import WriteOffModal from '@/features/inventory/components/WriteOffModal';
import MinStockModal from '@/features/inventory/components/MinStockModal';

// Các modal nghiệp vụ của Kiểm kho; `action` từ useInventoryActions quyết định modal nào mở.
export default function InventoryActionModals({ action, products, messageApi, onClose, onDone }) {
  const targetOf = (kind) => (action?.kind === kind ? action.target : null);
  const valuesOf = (kind) => (action?.kind === kind ? action.initialValues : null);
  const common = { messageApi, onClose, onDone };

  return (
    <>
      <ImportBatchModal initialValues={valuesOf('import')} products={products} {...common} />
      <StocktakeModal batch={targetOf('stocktake')} initialValues={valuesOf('stocktake')} {...common} />
      <WriteOffModal batch={targetOf('writeOff')} initialValues={valuesOf('writeOff')} {...common} />
      <MinStockModal product={targetOf('minStock')} initialValues={valuesOf('minStock')} {...common} />
      <FulfillRequestModal request={targetOf('fulfill')} initialValues={valuesOf('fulfill')} {...common} />
      <RejectRequestModal request={targetOf('reject')} initialValues={valuesOf('reject')} {...common} />
    </>
  );
}
