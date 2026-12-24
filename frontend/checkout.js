// العنوان وطريقة الدفع
if (!needLogin()) {
  if (!load('cart', []).length) location.href = 'cart.html';
  main.innerHTML = `<form class="card">
    <input id="name" placeholder="الاسم" required>
    <input id="address" placeholder="العنوان" required>
    <input id="phone" placeholder="الموبايل" pattern="01[0-9]{9}" required>
    <select id="pay"><option value="cash">كاش عند الاستلام</option><option value="card">دفع أونلاين</option></select>
    <p>الإجمالي: ${totals().total} جنيه</p><button>تأكيد الأوردر</button></form>`;
  main.querySelector('form').onsubmit = e => {
    e.preventDefault();
    const val = id => document.getElementById(id).value;
    save('pending', { user: user(), name: val('name'), address: val('address'), phone: val('phone'), pay: val('pay'), total: totals().total });
    location.href = val('pay') === 'cash' ? 'confirmation.html' : 'payment.html';
  };
}
