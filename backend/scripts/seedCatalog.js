import dotenv from 'dotenv';
import mongoose from 'mongoose';
import Category from '../src/modules/category/category.model.js';
import Product from '../src/modules/product/product.model.js';
import Inventory from '../src/modules/inventory/inventory.model.js';
import Order from '../src/modules/order/order.model.js';
import OrderDetail from '../src/modules/order/orderDetail.model.js';
import { calcEan13CheckDigit } from '../src/modules/product/barcode.js';

dotenv.config();

const makeEan13 = (base12) => `${base12}${calcEan13CheckDigit(base12)}`;

const CATEGORIES = [
  { name: 'Đồ uống', description: 'Các loại nước giải khát, trà, cà phê, nước suối' },
  { name: 'Bánh kẹo & Snack', description: 'Bánh quy, snack khoai tây, kẹo, socola' },
  { name: 'Mì & Thực phẩm ăn liền', description: 'Mì gói, mì ly, cháo ăn liền, xúc xích' },
  { name: 'Sữa & Chế phẩm sữa', description: 'Sữa tươi, sữa chua, sữa hạt, sữa đặc' },
  { name: 'Gia vị & Nhu yếu phẩm', description: 'Dầu ăn, nước mắm, đường, gạo' },
  { name: 'Hóa mỹ phẩm & Gia dụng', description: 'Kem đánh răng, dầu gội, nước rửa chén, khăn giấy' },
];

const PRODUCTS = [
  { name: 'Trà Xanh Không Độ 455ml', category: 'Đồ uống', barcode: makeEan13('893458801101'), retailPrice: 10000, costPrice: 7000, stock: 60, expDays: 180 },
  { name: 'Coca Cola 320ml', category: 'Đồ uống', barcode: '123456', retailPrice: 10000, costPrice: 7500, stock: 0, expDays: 180 },
  { name: 'Pepsi Lon 320ml', category: 'Đồ uống', barcode: makeEan13('893458801102'), retailPrice: 10000, costPrice: 7200, stock: 48, expDays: 180 },
  { name: 'Nước Suối Aquafina 500ml', category: 'Đồ uống', barcode: makeEan13('893458801103'), retailPrice: 6000, costPrice: 3500, stock: 120, expDays: 365 },
  { name: 'Trà Ô Long TEA+ Plus 455ml', category: 'Đồ uống', barcode: makeEan13('893458801104'), retailPrice: 12000, costPrice: 8500, stock: 40, expDays: 150 },
  { name: 'Cà Phê Sữa Highlands 235ml', category: 'Đồ uống', barcode: makeEan13('893458801105'), retailPrice: 15000, costPrice: 11000, stock: 36, expDays: 200 },
  { name: 'Bia Tiger Lon 330ml', category: 'Đồ uống', barcode: makeEan13('893458801106'), retailPrice: 19000, costPrice: 14500, stock: 72, expDays: 240 },

  { name: "Snack Khoai Tây Lay's Stax 110g", category: 'Bánh kẹo & Snack', barcode: makeEan13('893458802101'), retailPrice: 35000, costPrice: 25000, stock: 30, expDays: 120 },
  { name: 'Bánh Quy Oreo Vani 133g', category: 'Bánh kẹo & Snack', barcode: makeEan13('893458802102'), retailPrice: 22000, costPrice: 15500, stock: 45, expDays: 180 },
  { name: 'Bánh ChocoPie Orion Hộp 6 Cái', category: 'Bánh kẹo & Snack', barcode: makeEan13('893458802103'), retailPrice: 32000, costPrice: 24000, stock: 28, expDays: 90 },
  { name: 'Kẹo Cao Su Doublemint', category: 'Bánh kẹo & Snack', barcode: makeEan13('893458802104'), retailPrice: 12000, costPrice: 8000, stock: 60, expDays: 300 },
  { name: 'Socola KitKat 4 Thanh', category: 'Bánh kẹo & Snack', barcode: makeEan13('893458802105'), retailPrice: 18000, costPrice: 13000, stock: 40, expDays: 6 },

  { name: 'Mì Hảo Hảo Tôm Chua Cay', category: 'Mì & Thực phẩm ăn liền', barcode: makeEan13('893458803101'), retailPrice: 4500, costPrice: 3200, stock: 200, expDays: 180 },
  { name: 'Mì Ly Modern Lẩu Thái', category: 'Mì & Thực phẩm ăn liền', barcode: makeEan13('893458803102'), retailPrice: 10000, costPrice: 7000, stock: 65, expDays: 150 },
  { name: 'Mì Omachi Xốt Bò Hầm', category: 'Mì & Thực phẩm ăn liền', barcode: makeEan13('893458803103'), retailPrice: 9000, costPrice: 6500, stock: 90, expDays: 180 },
  { name: 'Xúc Xích Vissan Tiệt Trùng 5 Cây', category: 'Mì & Thực phẩm ăn liền', barcode: makeEan13('893458803104'), retailPrice: 24000, costPrice: 17500, stock: 35, expDays: 18 },
  { name: 'Cháo Tươi Cây Thị Gà Ác', category: 'Mì & Thực phẩm ăn liền', barcode: makeEan13('893458803105'), retailPrice: 21000, costPrice: 15000, stock: 24, expDays: 120 },

  { name: 'Sữa Tươi Vinamilk 100% 180ml (Lốc 4)', category: 'Sữa & Chế phẩm sữa', barcode: makeEan13('893458804101'), retailPrice: 32000, costPrice: 24500, stock: 40, expDays: 90 },
  { name: 'Sữa Chua Ăn Vinamilk Có Đường (Lốc 4)', category: 'Sữa & Chế phẩm sữa', barcode: makeEan13('893458804102'), retailPrice: 26000, costPrice: 19500, stock: 30, expDays: 5 },
  { name: 'Sữa Đậu Nành Fami Nguyên Chất (Lốc 6)', category: 'Sữa & Chế phẩm sữa', barcode: makeEan13('893458804103'), retailPrice: 28000, costPrice: 21000, stock: 45, expDays: 120 },
  { name: 'Sữa Đặc Ông Thọ Trắng 380g', category: 'Sữa & Chế phẩm sữa', barcode: makeEan13('893458804104'), retailPrice: 27000, costPrice: 21000, stock: 36, expDays: 240 },

  { name: 'Dầu Ăn Tường An 1 Lít', category: 'Gia vị & Nhu yếu phẩm', barcode: makeEan13('893458805101'), retailPrice: 52000, costPrice: 41000, stock: 25, expDays: 365 },
  { name: 'Nước Mắm Nam Ngư 750ml', category: 'Gia vị & Nhu yếu phẩm', barcode: makeEan13('893458805102'), retailPrice: 48000, costPrice: 37000, stock: 32, expDays: 365 },
  { name: 'Đường Tinh Luyện Biên Hòa 1kg', category: 'Gia vị & Nhu yếu phẩm', barcode: makeEan13('893458805103'), retailPrice: 30000, costPrice: 23000, stock: 50, expDays: null },
  { name: 'Gạo ST25 Túi 5kg', category: 'Gia vị & Nhu yếu phẩm', barcode: makeEan13('893458805104'), retailPrice: 165000, costPrice: 135000, stock: 18, expDays: 180 },

  { name: 'Kem Đánh Răng Colgate 180g', category: 'Hóa mỹ phẩm & Gia dụng', barcode: makeEan13('893458806101'), retailPrice: 38000, costPrice: 28000, stock: 40, expDays: 720 },
  { name: 'Nước Rửa Chén Sunlight Chanh 750g', category: 'Hóa mỹ phẩm & Gia dụng', barcode: makeEan13('893458806102'), retailPrice: 34000, costPrice: 25500, stock: 35, expDays: 720 },
  { name: 'Khăn Giấy Rút Pulppy 100 Tờ', category: 'Hóa mỹ phẩm & Gia dụng', barcode: makeEan13('893458806103'), retailPrice: 22000, costPrice: 15000, stock: 60, expDays: null },
  { name: 'Dầu Gội Clear Bạc Hà 630g', category: 'Hóa mỹ phẩm & Gia dụng', barcode: makeEan13('893458806104'), retailPrice: 168000, costPrice: 130000, stock: 20, expDays: 720 },
];

const cleanupAndSeed = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);

    const allCats = await Category.find().sort({ createdAt: 1 });
    const catByKey = new Map();
    const duplicateCatIds = [];

    for (const cat of allCats) {
      const cleanName = (cat.name || '').trim();
      if (cleanName.length < 2 || /^\[TEST\]/i.test(cleanName)) {
        duplicateCatIds.push(cat._id);
        continue;
      }
      const key = cleanName.toLowerCase();
      if (!catByKey.has(key)) {
        if (cat.name !== cleanName) {
          cat.name = cleanName;
          await cat.save();
        }
        catByKey.set(key, cat);
      } else {
        const canonical = catByKey.get(key);
        await Product.updateMany({ categoryId: cat._id }, { $set: { categoryId: canonical._id } });
        duplicateCatIds.push(cat._id);
      }
    }

    if (duplicateCatIds.length > 0) {
      await Category.deleteMany({ _id: { $in: duplicateCatIds } });
    }

    const allProducts = await Product.find().sort({ createdAt: 1 });
    const testJunkProducts = allProducts.filter((p) => {
      const n = (p.name || '').trim();
      return (
        n.length < 2 ||
        /^\[TEST\]/i.test(n) ||
        /^Sản phẩm (test|tự sinh)/i.test(n)
      );
    });

    if (testJunkProducts.length > 0) {
      const junkIds = testJunkProducts.map((p) => p._id);
      const junkDetails = await OrderDetail.find({ productId: { $in: junkIds } });
      const junkOrderIds = Array.from(new Set(junkDetails.map((d) => d.orderId)));
      await Inventory.deleteMany({ productId: { $in: junkIds } });
      await OrderDetail.deleteMany({ productId: { $in: junkIds } });
      for (const orderId of junkOrderIds) {
        const remaining = await OrderDetail.countDocuments({ orderId });
        if (remaining === 0) {
          await Order.deleteOne({ _id: orderId });
        }
      }
      await Product.deleteMany({ _id: { $in: junkIds } });
    }

    const remainingProducts = await Product.find().sort({ createdAt: 1 });
    const prodByKey = new Map();
    const duplicateProdIds = [];

    for (const prod of remainingProducts) {
      const cleanName = (prod.name || '').trim();
      if (cleanName === 'Trà Xanh Không Độ') {
        prod.name = 'Trà Xanh Không Độ 455ml';
        if (prod.imageUrl === 'https://example.com/tra-xanh.jpg') {
          prod.imageUrl = '';
        }
        await prod.save();
      } else if (cleanName === 'Coca Cola') {
        prod.name = 'Coca Cola 320ml';
        await prod.save();
      }

      const key = prod.name.trim().toLowerCase();
      if (!prodByKey.has(key)) {
        if (!prod.nameNormalized || prod.imageUrl === 'https://example.com/tra-xanh.jpg') {
          if (prod.imageUrl === 'https://example.com/tra-xanh.jpg') {
            prod.imageUrl = '';
          }
          await prod.save();
        }
        prodByKey.set(key, prod);
      } else {
        const canonical = prodByKey.get(key);
        await Inventory.updateMany({ productId: prod._id }, { $set: { productId: canonical._id } });
        await OrderDetail.updateMany({ productId: prod._id }, { $set: { productId: canonical._id } });
        duplicateProdIds.push(prod._id);
      }
    }

    if (duplicateProdIds.length > 0) {
      await Product.deleteMany({ _id: { $in: duplicateProdIds } });
    }

    await Inventory.deleteMany({
      expirationDate: { $ne: null, $lte: new Date() },
      batchCode: /^LOKHO_/i,
    });

    await Category.syncIndexes();
    await Product.syncIndexes();

    const categoryMap = new Map();
    for (const catSpec of CATEGORIES) {
      let cat = await Category.findOne({
        name: { $regex: `^${catSpec.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' },
      });
      if (!cat) {
        cat = await Category.create(catSpec);
      }
      categoryMap.set(catSpec.name, cat);
    }

    let createdCount = 0;
    let stockedCount = 0;

    for (const spec of PRODUCTS) {
      const cat = categoryMap.get(spec.category);
      let prod = await Product.findOne({
        $or: [
          { name: { $regex: `^${spec.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' } },
          { barcode: spec.barcode },
        ],
      });

      if (!prod) {
        prod = await Product.create({
          name: spec.name,
          barcode: spec.barcode,
          retailPrice: spec.retailPrice,
          categoryId: cat._id,
          isActive: true,
        });
        createdCount += 1;
      }

      if (spec.stock > 0) {
        const existingValidStock = await Inventory.aggregate([
          {
            $match: {
              productId: prod._id,
              quantity: { $gt: 0 },
              $or: [{ expirationDate: null }, { expirationDate: { $gt: new Date() } }],
            },
          },
          { $group: { _id: null, total: { $sum: '$quantity' } } },
        ]);

        const currentStock = existingValidStock[0]?.total || 0;
        if (currentStock === 0) {
          const expDate =
            spec.expDays !== null
              ? new Date(Date.now() + spec.expDays * 24 * 60 * 60 * 1000)
              : null;
          await Inventory.create({
            productId: prod._id,
            batchCode: `SEED-${prod.barcode.slice(-6)}`,
            quantity: spec.stock,
            costPrice: spec.costPrice,
            expirationDate: expDate,
          });
          stockedCount += 1;
        }
      }
    }

    const finalCatCount = await Category.countDocuments();
    const finalProdCount = await Product.countDocuments();
    console.log(
      `Dọn dẹp & khởi tạo hoàn tất: ${finalCatCount} danh mục, ${finalProdCount} sản phẩm (mới thêm: ${createdCount}, nhập kho mới: ${stockedCount}).`
    );
  } catch (error) {
    console.error('Lỗi khi dọn dẹp và seed danh mục/sản phẩm:', error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
};

cleanupAndSeed();
