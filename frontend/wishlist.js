if (!needLogin()) {
  const list = load('wish_' + user(), []).map(find);
  main.innerHTML = `<h2>المفضلة</h2><div class="grid">${list.map(productCard).join('') || 'فاضية'}</div>`;
}
