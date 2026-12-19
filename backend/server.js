import dotenv from 'dotenv';

dotenv.config();

const { default: connectDB } = await import('./config/db.js');
const { default: app } = await import('./app.js');

await connectDB();

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Máy chủ đang lắng nghe tại cổng ${PORT}`);
});
