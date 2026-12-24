// سيرفر ShopMart: بيعرض الموقع وبيقدم الـ API
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const SEED = require('./products.json'); // المنتجات الأولية
const DB = path.join(__dirname, 'db.json'); // قاعدة البيانات (ملف)
const PUBLIC = path.join(__dirname, '..', 'frontend');

// حساب الأدمن (بيتعمل مرة واحدة أول ما السيرفر يقوم)
const ADMIN = { email: 'admin@shopmart.com', password: 'admin2026' };

// تشفير الباسورد
const hash = (password, salt) => crypto.scryptSync(password, salt, 32).toString('hex');
function newUser(password) {
  const salt = crypto.randomBytes(8).toString('hex');
  return { salt, password: hash(password, salt) };
}

const db = fs.existsSync(DB)
  ? JSON.parse(fs.readFileSync(DB, 'utf8'))
  : { users: { 'demo@shopmart.com': newUser('123456') }, tokens: {}, orders: [] };
const saveDB = () => fs.writeFileSync(DB, JSON.stringify(db, null, 2));

// المنتجات بقت في الداتا بيز عشان الأدمن يضيف ويمسح
let seeded = false;
if (!Array.isArray(db.products)) { db.products = SEED.map(p => ({ ...p })); seeded = true; }
if (!Object.hasOwn(db.users, ADMIN.email)) { db.users[ADMIN.email] = { ...newUser(ADMIN.password), admin: true }; seeded = true; }
if (seeded) saveDB();
const products = db.products;

function send(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

// التوكن بتاع الأدمن بس
function adminOf(req) {
  const token = req.headers.authorization || '';
  if (!Object.hasOwn(db.tokens, token)) return { status: 401 };
  const user = db.users[db.tokens[token]];
  return user && user.admin ? { email: db.tokens[token] } : { status: 403 };
}

// التحقق من بيانات المنتج الجديد
function cleanProduct(body) {
  const name = String(body.name || '').trim();
  const cat = String(body.cat || '').trim();
  const price = Number(body.price);
  if (!name || !cat || !Number.isFinite(price) || price <= 0) return null;
  return {
    name, cat, price: Math.round(price),
    img: String(body.img || '').trim(),
    icon: String(body.icon || '').trim()
  };
}

function api(req, res, url, body) {
  if (url === '/api/products') return send(res, 200, products);

  if (url === '/api/register' || url === '/api/login') {
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    if (!/^[^\s@<>]+@[^\s@<>]+$/.test(email) || password.length < 6)
      return send(res, 400, { message: 'البيانات ناقصة' });
    let user = Object.hasOwn(db.users, email) ? db.users[email] : null;
    if (url === '/api/register') {
      if (user) return send(res, 400, { message: 'الإيميل متسجل قبل كده' });
      db.users[email] = newUser(password);
    } else if (!user || user.password !== hash(password, user.salt)) {
      return send(res, 400, { message: 'البيانات غلط' });
    }
    const token = crypto.randomBytes(24).toString('hex');
    db.tokens[token] = email;
    saveDB();
    return send(res, 200, { email, token, admin: !!db.users[email].admin });
  }

  if (url === '/api/orders') {
    const token = req.headers.authorization || '';
    if (!Object.hasOwn(db.tokens, token)) return send(res, 401, { message: 'سجل دخول الأول' });
    const email = db.tokens[token];
    if (req.method === 'GET') return send(res, 200, db.orders.filter(o => o.user === email));

    // السعر بيتحسب في السيرفر، مش من المتصفح
    const items = Array.isArray(body.items) ? body.items : [];
    const valid = items.length && items.every(i =>
      products.some(p => p.id === i.id) && Number.isInteger(i.qty) && i.qty > 0);
    if (!valid || !body.name || !body.address || !body.phone)
      return send(res, 400, { message: 'بيانات الأوردر غلط' });
    const subtotal = items.reduce((s, i) => s + products.find(p => p.id === i.id).price * i.qty, 0);
    const after = subtotal * (1 - ([0.1, 0.2].includes(body.discount) ? body.discount : 0));
    const order = {
      id: 'SM-' + crypto.randomBytes(3).toString('hex').toUpperCase(),
      user: email, items,
      name: body.name, address: body.address, phone: body.phone,
      pay: body.pay === 'card' ? 'card' : 'cash',
      total: after + (after >= 500 ? 0 : 50),
      date: new Date().toISOString()
    };
    db.orders.push(order);
    saveDB();
    return send(res, 201, order);
  }

  // ------------------------- routes الأدمن -------------------------
  if (url.startsWith('/api/admin/')) {
    const who = adminOf(req);
    if (who.status) return send(res, who.status, { message: who.status === 401 ? 'سجل دخول الأول' : 'مش مسموح' });

    // كل الأوردرات من كل المستخدمين
    if (url === '/api/admin/orders' && req.method === 'GET') {
      const all = db.orders.slice().sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
      return send(res, 200, all);
    }

    // إضافة منتج
    if (url === '/api/admin/products' && req.method === 'POST') {
      const data = cleanProduct(body);
      if (!data) return send(res, 400, { message: 'بيانات المنتج ناقصة' });
      const id = products.reduce((max, p) => Math.max(max, Number(p.id) || 0), 0) + 1;
      const product = { id, ...data };
      products.push(product);
      saveDB();
      return send(res, 201, product);
    }

    // حذف منتج
    if (url.startsWith('/api/admin/products/') && req.method === 'DELETE') {
      const id = Number(url.split('/').pop());
      const i = products.findIndex(p => Number(p.id) === id);
      if (!Number.isInteger(id) || i < 0) return send(res, 404, { message: 'المنتج مش موجود' });
      products.splice(i, 1);
      saveDB();
      return send(res, 200, { ok: true, id });
    }

    return send(res, 404, { message: 'مش موجود' });
  }

  send(res, 404, { message: 'مش موجود' });
}

const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };

http.createServer((req, res) => {
  const url = req.url.split('?')[0];
  if (url.startsWith('/api/')) {
    let text = '';
    req.on('data', chunk => { text += chunk; if (text.length > 1e5) req.destroy(); });
    req.on('end', () => {
      try { api(req, res, url, text ? JSON.parse(text) || {} : {}); }
      catch { send(res, 400, { message: 'طلب غلط' }); }
    });
    return;
  }
  // ملفات الموقع من فولدر frontend
  const name = path.basename(url === '/' ? 'index.html' : url);
  fs.readFile(path.join(PUBLIC, name), (err, data) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': (types[path.extname(name)] || 'text/plain') + '; charset=utf-8' });
    res.end(data);
  });
}).listen(3000, '127.0.0.1', () => console.log('افتح http://localhost:3000'));
