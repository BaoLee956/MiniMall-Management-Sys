import dotenv from 'dotenv';
import mongoose from 'mongoose';

dotenv.config();

// Liệt kê các mã lô bị trùng trong cùng một sản phẩm.
// Phải xử lý hết trước khi MongoDB tạo được unique index { productId, batchCode }.
const run = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    const duplicates = await mongoose.connection.db
      .collection('inventories')
      .aggregate([
        { $group: { _id: { productId: '$productId', batchCode: '$batchCode' }, ids: { $push: '$_id' }, count: { $sum: 1 } } },
        { $match: { count: { $gt: 1 } } },
      ])
      .toArray();

    if (duplicates.length === 0) {
      console.log('Không có mã lô trùng. Có thể tạo unique index.');
      return;
    }
    console.log(`Có ${duplicates.length} mã lô bị trùng:`);
    for (const d of duplicates) {
      console.log(`- Sản phẩm ${d._id.productId}, mã lô "${d._id.batchCode}": ${d.count} lô (${d.ids.join(', ')})`);
    }
    process.exitCode = 1;
  } catch (error) {
    console.error('Lỗi khi kiểm tra mã lô:', error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
};

run();
