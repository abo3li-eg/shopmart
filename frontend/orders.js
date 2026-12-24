// أوردرات المستخدم من السيرفر
if (!needLogin()) {
  api('/api/orders').then(list => {
    main.innerHTML = '<h2>أوردراتي</h2>' + (list.map(o => `<div class="card">${o.id} - ${o.total} جنيه - ${o.pay === 'cash' ? 'كاش' : 'أونلاين'}</div>`).join('') || 'مفيش أوردرات');
  }).catch(() => { location.href = 'login.html?back=orders.html'; });
}
