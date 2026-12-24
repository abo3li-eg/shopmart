// إرسال الأوردر للسيرفر
const pending = load('pending', null);
if (!pending) location.href = 'orders.html';
else {
  api('/api/orders', { ...pending, items: load('cart', []), discount: load('discount', 0) })
    .then(order => {
      ['pending', 'cart', 'discount'].forEach(k => localStorage.removeItem(k));
      header();
      main.innerHTML = `<div class="card"><h2>تم تأكيد الأوردر ✅</h2><p>رقم الأوردر: ${order.id}</p></div>`;
    })
    .catch(err => { main.textContent = err.message; });
}
