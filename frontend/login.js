// تسجيل حساب ودخول (تجريبي: عن طريق السيرفر)
// بعد الدخول: ارجع لنفس الصفحة (back من needLogin أو next من اللينك)
const next = new URLSearchParams(location.search).get('back') || new URLSearchParams(location.search).get('next') || '';
const pages = ['index', 'products', 'product', 'cart', 'checkout', 'payment', 'confirmation', 'orders', 'wishlist', 'admin'];
function go() {
  const m = next.match(/^\/?([a-z]+)(?:\.html)?(\?.*)?$/);
  location.href = m && pages.includes(m[1]) ? m[1] + '.html' + (m[2] || '') : 'index.html';
}
if (user()) {
  const mail = user(), wish = load('wish_' + mail, []).length, cart = load('cart', []).reduce((s, i) => s + i.qty, 0);
  main.innerHTML = `<div class="card account">
    <p class="account-hi">أهلاً بيك</p>
    <p id="who"></p>
    <p class="account-stats"><span><b>${wish}</b> في المفضلة</span><span><b>${cart}</b> في السلة</span></p>
    <div class="account-links"><a href="orders.html">أوردراتي</a><a href="wishlist.html">المفضلة</a><a href="cart.html">السلة</a></div>
    <button id="out">خروج</button></div>`;
  document.getElementById('who').textContent = mail;
  document.getElementById('out').onclick = () => { ['user', 'token', 'admin', 'cart', 'discount'].forEach(k => localStorage.removeItem(k)); location.reload(); };
} else {
  let mode = 'in'; // in = دخول، up = حساب جديد
  const err = msg => { const el = document.getElementById('err'); el.textContent = msg; el.hidden = !msg; };
  function render() {
    const mail = (document.getElementById('email')?.value || '').replace(/"/g, '&quot;');
    main.innerHTML = `<form class="card auth">
      <h2>${mode === 'up' ? 'حساب جديد' : 'تسجيل الدخول'}</h2>
      <label for="email">الإيميل</label>
      <input id="email" type="email" placeholder="name@example.com" autocomplete="email" value="${mail}">
      <label for="pass">الباسورد</label>
      <input id="pass" type="password" placeholder="6 حروف على الأقل" autocomplete="${mode === 'up' ? 'new-password' : 'current-password'}">
      ${mode === 'up' ? `<label for="pass2">تأكيد الباسورد</label>
      <input id="pass2" type="password" placeholder="اكتب الباسورد تاني" autocomplete="new-password">` : ''}
      <p id="err" class="form-err" hidden></p>
      <button type="button" id="go">${mode === 'up' ? 'إنشاء الحساب' : 'دخول'}</button>
      <button type="button" id="swap" class="ghost">${mode === 'up' ? 'عندك حساب؟ دخول' : 'حساب جديد'}</button></form>`;
    document.getElementById('go').onclick = submit;
    document.getElementById('swap').onclick = () => { mode = mode === 'up' ? 'in' : 'up'; render(); };
    main.querySelector('form').onsubmit = e => { e.preventDefault(); submit(); };
    document.getElementById('pass').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); submit(); } };
  }
  async function submit() {
    err('');
    const email = document.getElementById('email').value.trim(), password = document.getElementById('pass').value;
    if (!email || !password) return err('اكتب الإيميل والباسورد');
    if (mode === 'up') {
      if (password.length < 6) return err('الباسورد 6 حروف على الأقل');
      if (password !== document.getElementById('pass2').value) return err('الباسوردين مش زي بعض');
    }
    try {
      const data = await api(mode === 'up' ? '/api/register' : '/api/login', { email, password });
      save('user', data.email);
      save('token', data.token);
      save('admin', data.admin === true);
      go();
    } catch (e2) { err(e2.message || 'حصلت مشكلة، جرب تاني'); }
  }
  render();
}
