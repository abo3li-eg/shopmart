// صفحة المنتج
const p = find(new URLSearchParams(location.search).get('id')) || products[0];
main.innerHTML = `<div class="card product">
  <div class="hero-img">${thumb(p)}</div>
  <span class="cat">${p.cat}</span><h2>${p.name}</h2><p class="price">${p.price} <span>جنيه</span></p>
  <input id="qty" type="number" min="1" value="1">
  <button id="add">أضف للسلة</button>
  <button id="fav">♥ المفضلة</button></div>`;
document.getElementById('add').onclick = () => addToCart(p.id, Math.max(1, parseInt(document.getElementById('qty').value) || 1));
document.getElementById('fav').onclick = () => {
  if (needLogin()) return;
  const key = 'wish_' + user();
  save(key, [...new Set([...load(key, []), p.id])]);
  alert('اتضاف للمفضلة');
};
