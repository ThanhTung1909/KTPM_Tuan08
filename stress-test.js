// Script bắn 1000 request checkout cùng lúc để test chống Over-selling
// Chạy: node stress-test.js

const axios = require('axios');

const TOTAL_REQUESTS = 1000;
const CHECKOUT_URL = 'http://localhost:8083/checkout';
const CART_URL = 'http://localhost:8082/cart/add';

async function prepareCart(userId) {
  // Thêm 1 iPhone vào giỏ hàng cho mỗi user
  await axios.post(CART_URL, { userId, productId: '1', qty: 1 });
}

async function checkout(userId) {
  try {
    const res = await axios.post(CHECKOUT_URL, { userId });
    return { userId, status: 'success', data: res.data };
  } catch (error) {
    return { userId, status: 'fail', error: error.response?.data?.error || error.message };
  }
}

async function run() {
  console.log(`\n========== STRESS TEST: ${TOTAL_REQUESTS} REQUEST ĐỒNG THỜI ==========\n`);

  // Bước 1: Tạo giỏ hàng cho 1000 user
  console.log('Đang tạo giỏ hàng cho 1000 user...');
  const preparePromises = [];
  for (let i = 1; i <= TOTAL_REQUESTS; i++) {
    preparePromises.push(prepareCart('stress-user-' + i));
  }
  await Promise.all(preparePromises);
  console.log('Đã tạo xong giỏ hàng!\n');

  // Bước 2: Bắn 1000 checkout cùng lúc
  console.log('Bắn 1000 checkout cùng lúc...');
  const start = Date.now();

  const checkoutPromises = [];
  for (let i = 1; i <= TOTAL_REQUESTS; i++) {
    checkoutPromises.push(checkout('stress-user-' + i));
  }
  const results = await Promise.all(checkoutPromises);

  const elapsed = Date.now() - start;

  // Bước 3: Thống kê kết quả
  const success = results.filter(r => r.status === 'success').length;
  const fail = results.filter(r => r.status === 'fail').length;

  console.log(`\n========== KẾT QUẢ ==========`);
  console.log(`Tổng request:    ${TOTAL_REQUESTS}`);
  console.log(`Thành công:      ${success}`);
  console.log(`Hết hàng (fail): ${fail}`);
  console.log(`Thời gian:       ${elapsed}ms`);
  console.log(`\nstock:1 ban đầu = 10 => Chỉ có tối đa 10 đơn thành công!`);
  console.log(`Nếu thành công = 10 và fail = 990 => CHỐNG OVER-SELLING THÀNH CÔNG!\n`);

  // Bước 4: Kiểm tra stock còn lại trên Redis
  try {
    const { createClient } = require('redis');
    const client = createClient({ url: 'redis://localhost:6379' });
    await client.connect();
    const stock1 = await client.get('stock:1');
    console.log(`stock:1 trên Redis = ${stock1} (phải = 0, TUYỆT ĐỐI KHÔNG ÂM!)`);
    await client.quit();
  } catch (e) {
    console.log('Không thể check Redis trực tiếp:', e.message);
  }
}

run().catch(console.error);
