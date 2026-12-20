import express from 'express';
import cors from 'cors';
import authRoutes from './modules/auth/auth.routes.js';
import userRoutes from './modules/user/user.routes.js';
import categoryRoutes from './modules/category/category.routes.js';
import productRoutes from './modules/product/product.routes.js';
import inventoryRoutes from './modules/inventory/inventory.routes.js';
import orderRoutes from './modules/order/order.routes.js';
import paymentRoutes from './modules/payment/payment.routes.js';
import restockRoutes from './modules/restock/restock.routes.js';
import { errorHandler, notFoundHandler } from './core/errors.js';

// Express app không kết nối DB và không listen, để test có thể import trực tiếp.
const app = express();

app.use(cors());
app.use(express.json());

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/products', productRoutes);
app.use('/api/inventory', inventoryRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/restock-requests', restockRoutes);

app.get('/', (req, res) => {
  res.send('Máy chủ MiniPOS đang hoạt động bình thường.');
});

app.use('/api', notFoundHandler);
app.use(errorHandler);

export default app;
