const express = require('express');
const { createClient } = require('redis');
const cors = require('cors');

const app = express();
const PORT = 8084;

app.use(cors());
app.use(express.json());

// ============ KẾT NỐI REDIS ============
const redisClient = createClient({
  url: 'redis://localhost:6379'
});

redisClient.on('error', (err) => console.error('Redis Client Error:', err));

async function startServer() {
  await redisClient.connect();
  console.log('Đã kết nối Redis thành công!');

  // ============ API: POST /stock/reduce ============
  // Trừ tồn kho - Dùng Redis Atomic để chống Over-selling
  app.post('/stock/reduce', async (req, res) => {
    try {
      const { productId } = req.body;
      const qty = parseInt(req.body.qty); // Ép kiểu sang số nguyên

      // Dùng decrBy (Atomic) - Redis đảm bảo chỉ 1 thread xử lý tại 1 thời điểm
      const remain = await redisClient.decrBy('stock:' + productId, qty);

      // Kiểm tra: nếu remain < 0 => BÁN LỐ => Hoàn lại kho ngay lập tức
      if (remain < 0) {
        await redisClient.incrBy('stock:' + productId, qty);
        return res.status(400).json({ error: 'Out of stock' });
      }

      // remain >= 0: Trừ kho thành công
      res.json({ message: 'Success', remain });
    } catch (error) {
      console.error('Lỗi khi trừ kho:', error);
      res.status(500).json({ error: 'Lỗi server' });
    }
  });

  // ============ START SERVER ============
  app.listen(PORT, () => {
    console.log(`Inventory Service đang chạy tại http://localhost:${PORT}`);
  });
}

startServer().catch(console.error);
