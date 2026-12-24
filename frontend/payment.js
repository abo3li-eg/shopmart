// دفع تجريبي: مفيش بيانات كارت بتتخزن
if (!load('pending', null)) location.href = 'cart.html';
else {
  main.innerHTML = `<form class="card"><p>صفحة تجريبية - ${load('pending').total} جنيه</p>
    <input placeholder="رقم الكارت (16 رقم)" pattern="[0-9]{16}" required>
    <button>ادفع</button></form>`;
  main.querySelector('form').onsubmit = e => { e.preventDefault(); location.href = 'confirmation.html'; };
}
