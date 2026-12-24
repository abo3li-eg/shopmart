// لوحة الأدمن: المنتجات والأوردرات — للأدمن بس
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = n => Number(n || 0).toLocaleString('en-US');
// التاريخ والوقت كل واحد في بادج لوحده عشان يقرا صح في العربي
const day = d => {
  const t = new Date(d || 0);
  return d && !isNaN(t) ? t.toLocaleDateString('ar-EG-u-nu-latn', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';
};
const time = d => {
  const t = new Date(d || 0);
  return d && !isNaN(t) ? t.toLocaleTimeString('ar-EG-u-nu-latn', { hour: '2-digit', minute: '2-digit' }) : '';
};
const itemName = id => (products.find(p => p.id === Number(id)) || {}).name || '#' + id;

if (!user()) {
  // مش مسجل: يروح يسجل ويرجع هنا
  location.href = 'login.html?back=admin.html';
} else if (!load('admin', false)) {
  main.innerHTML = `<h2>مش مسموح</h2>
    <p class="card">الصفحة دي للأدمن بس. <a href="index.html">ارجع للرئيسية</a></p>`;
} else {
  main.innerHTML = `<h2>لوحة الأدمن</h2>

    <form class="card" id="add">
      <h3>أضف منتج</h3>
      <input id="name" placeholder="اسم المنتج" required>
      <input id="cat" placeholder="التصنيف (ملابس / إلكترونيات / منزل)" required>
      <input id="price" type="number" min="1" step="1" placeholder="السعر بالجنيه" required>
      <input id="img" placeholder="مسار الصورة (مثال p1.jpg) أو سيبه فاضي">
      <input id="icon" placeholder="إيموجي (مثال 🎁)" maxlength="4">
      <p id="err" class="form-err" hidden></p>
      <button type="submit">أضف المنتج</button>
    </form>

    <h2>المنتجات (<span id="pcount"></span>)</h2>
    <div class="table-wrap card"><table id="ptable"></table></div>

    <h2>أوردرات العملاء (<span id="ocount"></span>)</h2>
    <div id="olist"><div class="card">بيتحمّل...</div></div>`;

  const err = msg => { const el = document.getElementById('err'); el.textContent = msg; el.hidden = !msg; };
  const refresh = async () => { products = await (await fetch('/api/products')).json(); renderProducts(); };

  function renderProducts() {
    document.getElementById('pcount').textContent = products.length;
    document.getElementById('ptable').innerHTML = `<thead><tr>
        <th>المنتج</th><th>التصنيف</th><th>السعر</th><th>حذف</th></tr></thead>
      <tbody>${products.map(p => `<tr>
        <td><div class="pcell"><span class="pico">${p.img
          ? `<img src="${esc(p.img)}" alt="" loading="lazy">`
          : esc(p.icon || '🛍️')}</span><span>${esc(p.name)}</span></div></td>
        <td>${esc(p.cat)}</td>
        <td>${money(p.price)} جنيه</td>
        <td><button type="button" class="del" data-id="${p.id}">حذف</button></td>
      </tr>`).join('') || '<tr><td colspan="4">مفيش منتجات</td></tr>'}</tbody>`;
  }

  function renderOrders(list) {
    document.getElementById('ocount').textContent = list.length;
    document.getElementById('olist').innerHTML = list.length ? list.map(o => `<div class="card order">
      <div class="order-top"><b>${esc(o.user)}</b><span class="ototal">${money(o.total)} جنيه</span></div>
      <p class="oitems">${(o.items || []).map(i => esc(itemName(i.id)) + ' ×' + i.qty).join('، ') || '—'}</p>
      <p class="ometa"><span>${esc(o.name || 'من غير اسم')}</span><span>${day(o.date)}</span>${o.date ? `<span>${time(o.date)}</span>` : ''}<span>${o.pay === 'card' ? 'أونلاين' : 'كاش'}</span></p>
    </div>`).join('') : '<div class="card">مفيش أوردرات</div>';
  }

  renderProducts();

  document.getElementById('add').onsubmit = async e => {
    e.preventDefault();
    err('');
    const val = id => document.getElementById(id).value.trim();
    const body = { name: val('name'), cat: val('cat'), price: Number(val('price')), img: val('img'), icon: val('icon') };
    if (!body.name || !body.cat || !(body.price > 0)) return err('اكتب الاسم والتصنيف والسعر');
    const btn = e.target.querySelector('button');
    btn.disabled = true;
    try {
      await api('/api/admin/products', body);
      e.target.reset();
      await refresh();
    } catch (e2) { err(e2.message || 'حصلت مشكلة، جرب تاني'); }
    btn.disabled = false;
  };

  document.getElementById('ptable').onclick = async e => {
    const btn = e.target.closest('button.del');
    if (!btn) return;
    const p = products.find(x => x.id === Number(btn.dataset.id));
    if (!p || !confirm('تحذف "' + p.name + '"؟')) return;
    btn.disabled = true;
    try {
      await api('/api/admin/products/' + p.id, null, 'DELETE');
      await refresh();
    } catch (e2) { btn.disabled = false; alert(e2.message || 'حصلت مشكلة'); }
  };

  api('/api/admin/orders').then(renderOrders).catch(e2 => {
    document.getElementById('olist').innerHTML = `<div class="card">${esc(e2.message || 'مش قادر أجيب الأوردرات')}</div>`;
  });
}
