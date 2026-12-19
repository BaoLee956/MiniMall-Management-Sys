import { inject } from 'vitest';

// Biến môi trường cố định cho test, không phụ thuộc file .env.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-jwt-secret-not-for-production';
process.env.MONGO_TEST_URI = inject('mongoUri');
