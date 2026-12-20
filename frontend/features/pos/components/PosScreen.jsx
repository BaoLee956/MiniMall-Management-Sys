'use client';

import { useEffect, useState } from 'react';
import { Grid, message, theme } from 'antd';
import { colors } from '@/theme/theme';
import ChangePasswordModal from '@/features/auth/components/ChangePasswordModal';
import CameraScannerModal from '@/features/pos/components/CameraScannerModal';
import ReceiptTemplate from '@/features/pos/components/ReceiptTemplate';
import PosHeader from '@/features/pos/components/PosHeader';
import ProductPanel from '@/features/pos/components/ProductPanel';
import CartPanel from '@/features/pos/components/CartPanel';
import PaymentPanel from '@/features/pos/components/PaymentPanel';
import BankTransferConfirmModal from '@/features/pos/components/BankTransferConfirmModal';
import SandboxPaymentModal from '@/features/pos/components/SandboxPaymentModal';
import RestockRequestModal from '@/features/pos/components/RestockRequestModal';
import RestockHistoryModal from '@/features/pos/components/RestockHistoryModal';
import MyOrdersModal from '@/features/pos/components/MyOrdersModal';
import { useProducts } from '@/features/pos/hooks/useProducts';
import { useCart } from '@/features/pos/hooks/useCart';
import { usePaymentPolling, usePaymentSession } from '@/features/pos/hooks/usePaymentSession';
import { useReceiptPrinter } from '@/features/pos/hooks/useReceiptPrinter';
import { useCheckout } from '@/features/pos/hooks/useCheckout';
import { useMyOrders } from '@/features/pos/hooks/useMyOrders';
import { useRestock } from '@/features/pos/hooks/useRestock';
import { useVietqrConfig } from '@/features/pos/hooks/useVietqrConfig';

export default function PosScreen({ username, onLogout }) {
  const [changePasswordOpen, setChangePasswordOpen] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [messageApi, contextHolder] = message.useMessage();
  const screens = Grid.useBreakpoint();
  const isStacked = screens.lg === false;
  const isMobile = screens.md === false;
  const { token } = theme.useToken();

  const productList = useProducts();
  const { products, fetchProducts } = productList;
  const cartState = useCart({ products, messageApi });
  const { cart, totalAmount } = cartState;
  const paymentSession = usePaymentSession({ cart, messageApi });
  const { lastOrderData, setLastOrderData, componentRef, handlePrintReceipt, reprintOrder } =
    useReceiptPrinter();
  const checkout = useCheckout({
    cart,
    idempotencyKey: cartState.idempotencyKey,
    totalAmount,
    clearCart: cartState.clearCart,
    fetchProducts,
    setLastOrderData,
    paymentSession,
    messageApi,
  });
  usePaymentPolling({
    momoModalOpen: paymentSession.momoModalOpen,
    momoSession: paymentSession.momoSession,
    setMomoSession: paymentSession.setMomoSession,
    momoFinalizeLockRef: paymentSession.momoFinalizeLockRef,
    submitOrder: checkout.submitOrder,
  });
  const vietqr = useVietqrConfig({ messageApi });
  const myOrders = useMyOrders({ messageApi, reprintOrder });
  const restock = useRestock({ messageApi });

  // F2: mở camera quét mã vạch.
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

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        minHeight: '100vh',
        height: isStacked ? 'auto' : '100vh',
        background: colors.pageBg,
      }}
    >
      {contextHolder}

      <PosHeader
        username={username}
        onLogout={onLogout}
        isMobile={isMobile}
        pendingRestockCount={restock.pendingRestockCount}
        onOpenMyOrders={myOrders.openMyOrders}
        onOpenRestockHistory={restock.openRestockHistory}
        onOpenChangePassword={() => setChangePasswordOpen(true)}
      />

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
          <ProductPanel
            searchText={productList.searchText}
            onSearchTextChange={productList.setSearchText}
            selectedCategory={productList.selectedCategory}
            onCategoryChange={productList.setSelectedCategory}
            categories={productList.categories}
            products={products}
            loadingProducts={productList.loadingProducts}
            pendingRestockProductIds={restock.pendingRestockProductIds}
            onAddToCart={cartState.handleAddToCart}
            onOpenRestock={restock.openRestockModal}
            onOpenCamera={() => setCameraOpen(true)}
            isStacked={isStacked}
            isMobile={isMobile}
          />
        </div>

        <div
          style={{
            flex: isStacked ? 'none' : 4,
            minWidth: isStacked ? '100%' : 330,
            padding: isMobile ? '12px' : '16px',
            borderLeft: isStacked ? 'none' : `1px solid ${token.colorBorderSecondary}`,
            borderTop: isStacked ? `2px solid ${token.colorBorderSecondary}` : 'none',
            backgroundColor: token.colorBgContainer,
            display: 'flex',
            flexDirection: 'column',
            overflow: isStacked ? 'visible' : 'hidden',
            boxSizing: 'border-box',
          }}
        >
          <CartPanel
            cart={cart}
            onUpdateQuantity={cartState.handleUpdateQuantity}
            onRemoveItem={cartState.handleRemoveCartItem}
            onClear={cartState.clearCart}
            isStacked={isStacked}
          />
          <PaymentPanel
            cartCount={cart.length}
            totalAmount={totalAmount}
            checkout={checkout}
            vietqr={vietqr}
            checkoutLoading={checkout.submitting || paymentSession.momoCreating}
            onPrintReceipt={handlePrintReceipt}
            canPrint={Boolean(lastOrderData)}
          />
        </div>
      </div>

      <BankTransferConfirmModal
        open={checkout.confirmPaymentOpen}
        onConfirm={() => checkout.submitOrder()}
        onCancel={() => checkout.setConfirmPaymentOpen(false)}
        totalAmount={totalAmount}
        paymentRef={checkout.paymentRef}
        confirmLoading={checkout.submitting}
      />

      <SandboxPaymentModal
        open={paymentSession.momoModalOpen}
        session={paymentSession.momoSession}
        qrUrl={paymentSession.momoQrUrl}
        selectedHost={paymentSession.selectedQrHost}
        onChangeHost={paymentSession.handleChangeQrHost}
        onCancel={paymentSession.handleCancelMomoModal}
      />

      <CameraScannerModal
        open={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onDetected={cartState.lookupAndAddByBarcode}
      />

      <ChangePasswordModal
        open={changePasswordOpen}
        onClose={() => setChangePasswordOpen(false)}
      />

      <RestockRequestModal
        target={restock.restockTarget}
        form={restock.restockForm}
        submitting={restock.restockSubmitting}
        onSubmit={restock.handleSubmitRestock}
        onClose={restock.closeRestockModal}
      />

      <RestockHistoryModal
        open={restock.restockHistoryOpen}
        onClose={restock.closeRestockHistory}
        onRefresh={() => {
          restock.fetchRestockRequests();
          fetchProducts();
        }}
        restockRequests={restock.restockRequests}
        isMobile={isMobile}
      />

      <MyOrdersModal
        open={myOrders.myOrdersOpen}
        onClose={myOrders.closeMyOrders}
        date={myOrders.myOrdersDate}
        onDateChange={myOrders.changeMyOrdersDate}
        onRefresh={() => myOrders.fetchMyOrders(myOrders.myOrdersDate)}
        orders={myOrders.myOrders}
        loading={myOrders.loadingMyOrders}
        reprintingId={myOrders.reprintingId}
        onReprint={myOrders.handleReprintOrder}
        isMobile={isMobile}
      />

      <div style={{ display: 'none' }}>
        <ReceiptTemplate ref={componentRef} orderData={lastOrderData} />
      </div>
    </div>
  );
}
