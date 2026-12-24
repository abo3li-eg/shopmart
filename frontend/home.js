// الصفحة الرئيسية: slider ومنتجات مميزة
const slides = ['خصم 10% بكود SAVE10', 'شحن مجاني من 500 جنيه', 'وصل حديثاً'];
let n = 0;
main.innerHTML = `<div class="card icon" id="slide" style="font-size:28px">${slides[0]}</div>
  <h2>منتجات مميزة</h2>
  <div class="grid">${products.slice(0, 8).map(productCard).join('')}</div>`;
setInterval(() => {
  n = (n + 1) % slides.length;
  document.getElementById('slide').textContent = slides[n];
}, 3000);
