import Counter from '../../shared/models/counter.model.js';

export const calcEan13CheckDigit = (base12) => {
  let sum = 0;
  for (let i = 0; i < 12; i += 1) {
    sum += Number(base12[i]) * (i % 2 === 0 ? 1 : 3);
  }
  return (10 - (sum % 10)) % 10;
};

export const isValidEan13 = (code) =>
  typeof code === 'string' &&
  /^\d{13}$/.test(code) &&
  calcEan13CheckDigit(code.slice(0, 12)) === Number(code[12]);

export const generateUniqueEan13 = async (ProductModel) => {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const counter = await Counter.findOneAndUpdate(
      { _id: 'productBarcode' },
      { $inc: { seq: 1 } },
      { upsert: true, new: true }
    );
    const base = `200${String(counter.seq).padStart(9, '0')}`;
    const code = `${base}${calcEan13CheckDigit(base)}`;
    const exists = await ProductModel.exists({ barcode: code });
    if (!exists) {
      return code;
    }
  }
  throw new Error('Không thể sinh mã vạch duy nhất, vui lòng thử lại');
};
