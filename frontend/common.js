// البيانات والدوال المشتركة بين كل الصفحات
let products = []; // بتيجي من السيرفر
const load = (key, def) => JSON.parse(localStorage.getItem(key)) ?? def;
const save = (key, value) => localStorage.setItem(key, JSON.stringify(value));
const main = document.getElementById('main');
const find = id => products.find(p => p.id === Number(id));
const user = () => load('user', null);

function needLogin() {
  if (user()) return false;
  location.href = 'login.html?back=' + encodeURIComponent(location.pathname.split('/').pop() + location.search);
  return true;
}
function addToCart(id, qty = 1) {
  if (needLogin()) return;
  const cart = load('cart', []);
  const item = cart.find(i => i.id === id);
  if (item) item.qty += qty; else cart.push({ id, qty });
  save('cart', cart);
  header();
  alert('اتضاف للسلة');
}
function totals() {
  const subtotal = load('cart', []).reduce((s, i) => s + find(i.id).price * i.qty, 0);
  const discount = subtotal * load('discount', 0);
  const after = subtotal - discount;
  const shipping = after >= 500 || after === 0 ? 0 : 50;
  return { subtotal, discount, shipping, total: after + shipping };
}
// صورة المنتج، ولو مفيش صورة بنعرض الإيموجي (المنتجات اللي بتتضاف من صفحة الأدمن)
function thumb(p) {
  return p.img
    ? `<img src="${p.img}" alt="${p.name}" loading="lazy" decoding="async">`
    : `<span class="thumb-emoji">${p.icon || '🛍️'}</span>`;
}
function productCard(p) {
  return `<div class="card">
    <a class="thumb" href="product.html?id=${p.id}">${thumb(p)}</a>
    <div class="card-body">
      <a class="title" href="product.html?id=${p.id}">${p.name}</a>
      <span class="cat">${p.cat}</span>
      <p class="price">${p.price} <span>جنيه</span></p>
      <button onclick="addToCart(${p.id})">أضف للسلة</button>
    </div>
  </div>`;
}
function header() {
  const count = load('cart', []).reduce((s, i) => s + i.qty, 0);
  document.querySelector('header').innerHTML = `
    <a href="index.html"><b>ShopMart</b></a>
    <a href="products.html">المتجر</a>
    <a href="cart.html">السلة (${count})</a>
    <a href="wishlist.html">المفضلة</a>
    <a href="orders.html">أوردراتي</a>
    ${load('admin', false) ? '<a href="admin.html">الأدمن</a>' : ''}
    <a href="login.html">${user() ? 'الحساب' : 'دخول'}</a>`;
}
header();
// هات المنتجات من السيرفر وبعدين شغل كود الصفحة
fetch('/api/products').then(r => r.json()).then(data => {
  products = data;
  const script = document.createElement('script');
  script.src = document.body.dataset.page;
  document.body.appendChild(script);
}).catch(() => { main.textContent = 'السيرفر مش شغال'; });

// دالة واحدة لكل طلبات الـ API
async function api(url, body, method) {
  const res = await fetch(url, {
    method: method || (body ? 'POST' : 'GET'),
    headers: { 'Content-Type': 'application/json', Authorization: load('token', '') },
    body: body && JSON.stringify(body)
  });
  const data = await res.json();
  if (res.status === 401) {
    localStorage.removeItem('user');
    localStorage.removeItem('token');
  }
  if (!res.ok) throw new Error(data.message);
  return data;
}
