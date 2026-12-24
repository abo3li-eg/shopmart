// السلة: تعديل الكمية والحذف والكوبون
const coupons = { SAVE10: 0.1, SHOPMART20: 0.2 };
function setQty(id, qty) {
  let cart = load('cart', []);
  cart.find(i => i.id === id).qty = qty;
  save('cart', cart.filter(i => i.qty > 0));
  header();
  render();
}
function applyCoupon() {
  const rate = coupons[document.getElementById('code').value.trim().toUpperCase()];
  if (!rate) return alert('الكوبون غلط');
  save('discount', rate);
  render();
}
function render() {
  const cart = load('cart', []);
  if (!cart.length) { main.innerHTML = '<h2>السلة فاضية</h2>'; return; }
  const t = totals();
  main.innerHTML = cart.map(i => { const p = find(i.id); return `<div class="card">
      ${p.icon} ${p.name} - ${p.price} جنيه
      <button onclick="setQty(${i.id}, ${i.qty - 1})">-</button> ${i.qty}
      <button onclick="setQty(${i.id}, ${i.qty + 1})">+</button>
      <button onclick="setQty(${i.id}, 0)">حذف</button></div>`; }).join('') +
    `<div class="card"><input id="code" placeholder="كود الخصم"> <button onclick="applyCoupon()">تطبيق</button>
      <p>المجموع: ${t.subtotal}</p><p>الخصم: ${t.discount}</p><p>الشحن: ${t.shipping}</p>
      <h3>الإجمالي: ${t.total} جنيه</h3><a href="checkout.html">إتمام الشراء</a></div>`;
}
render();
