// المتجر: بحث وفلترة وترتيب
main.innerHTML = `
  <input id="q" placeholder="ابحث بالاسم">
  <select id="cat"><option value="">كل التصنيفات</option><option>ملابس</option><option>إلكترونيات</option><option>منزل</option></select>
  <select id="sort"><option value="">الترتيب</option><option value="1">الأرخص</option><option value="-1">الأغلى</option></select>
  <div class="grid" id="list"></div>`;
const q = document.getElementById('q'), cat = document.getElementById('cat'), sort = document.getElementById('sort');
function show() {
  const result = products.filter(p => p.name.includes(q.value.trim()) && (!cat.value || p.cat === cat.value));
  if (sort.value) result.sort((a, b) => (a.price - b.price) * Number(sort.value));
  document.getElementById('list').innerHTML = result.map(productCard).join('') || 'مفيش نتائج';
}
q.oninput = cat.onchange = sort.onchange = show;
show();
