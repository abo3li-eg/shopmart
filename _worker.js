/**
 * _worker.js — the API of the team's ShopMart project, running on Cloudflare Pages.
 *
 * The project's backend/server.js cannot run on Pages (it needs a Node process and
 * writes db.json on disk). This worker answers exactly the same routes, with the
 * same payloads, status codes and server-side price calculation:
 *
 *   GET  /api/products
 *   POST /api/login      POST /api/register
 *   GET  /api/orders     POST /api/orders
 *
 *   POST   /api/admin/products        (admin only)
 *   DELETE /api/admin/products/:id    (admin only)
 *   GET    /api/admin/orders          (admin only)
 *
 * Users and orders are kept in the KV namespace bound as SHOPMART_KV, so they
 * survive between requests the way db.json does locally. The catalogue is kept in
 * KV too (key "products"), seeded from /products.json the first time it is read, so
 * a product added or deleted from the admin page stays changed after a redeploy.
 * Everything else is served from the static files by env.ASSETS.
 */
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) {
      try {
        return await api(request, env, url);
      } catch (err) {
        return json(500, { message: 'حصل خطأ في السيرفر' });
      }
    }
    return env.ASSETS.fetch(request);
  }
};

/* ---------------------------------- helpers --------------------------------- */
const json = (status, data) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8' } });

async function readBody(request) {
  try {
    return (await request.json()) || {};
  } catch {
    return {};
  }
}

const enc = new TextEncoder();
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');

async function hash(password, salt) {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: enc.encode(salt), iterations: 100000, hash: 'SHA-256' }, key, 256);
  return hex(bits);
}

function newSalt() {
  return hex(crypto.getRandomValues(new Uint8Array(8)));
}

const store = (env) => env.SHOPMART_KV;

// the one seeded admin account
const ADMIN = { email: 'admin@shopmart.com', password: 'admin2026' };

/* -------------------------------- catalogue -------------------------------- */
// the catalogue lives in KV; the first read seeds it from the deployed products.json
async function catalogue(env, url) {
  const kv = store(env);
  const saved = await kv.get('products', 'json');
  if (Array.isArray(saved)) return saved;
  const res = await env.ASSETS.fetch(new URL('/products.json', url));
  const list = await res.json();
  await kv.put('products', JSON.stringify(list));
  return list;
}

// the token has to belong to an admin
async function adminOf(request, env) {
  const token = request.headers.get('Authorization') || '';
  const email = token ? await store(env).get(`token:${token}`) : null;
  if (!email) return { status: 401 };
  const user = await store(env).get(`user:${email}`, 'json');
  return user && user.admin ? { email } : { status: 403 };
}

// the same validation as cleanProduct in backend/server.js
function cleanProduct(body) {
  const name = String(body.name || '').trim();
  const cat = String(body.cat || '').trim();
  const price = Number(body.price);
  if (!name || !cat || !Number.isFinite(price) || price <= 0) return null;
  return {
    name,
    cat,
    price: Math.round(price),
    img: String(body.img || '').trim(),
    icon: String(body.icon || '').trim()
  };
}

/* ----------------------------------- API ------------------------------------ */
async function api(request, env, url) {
  const route = url.pathname;
  const method = request.method.toUpperCase();
  const kv = store(env);

  // GET /api/products — the catalogue
  if (method === 'GET' && route === '/api/products') {
    return json(200, await catalogue(env, url));
  }

  // POST /api/register | /api/login
  if (method === 'POST' && (route === '/api/register' || route === '/api/login')) {
    const body = await readBody(request);
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    if (!/^[^\s@<>]+@[^\s@<>]+$/.test(email) || password.length < 6) return json(400, { message: 'البيانات ناقصة' });

    // the demo account and the admin account exist from the start
    const seed = async () => {
      if (email === ADMIN.email) {
        const salt = newSalt();
        const admin = { salt, password: await hash(ADMIN.password, salt), admin: true };
        await kv.put(`user:${email}`, JSON.stringify(admin));
        return admin;
      }
      if (email !== 'demo@shopmart.com') return null;
      const salt = newSalt();
      const demo = { salt, password: await hash('123456', salt) };
      await kv.put(`user:${email}`, JSON.stringify(demo));
      return demo;
    };

    let user = await kv.get(`user:${email}`, 'json');
    if (route === '/api/register') {
      if (user || email === ADMIN.email) return json(400, { message: 'الإيميل متسجل قبل كده' });
      const salt = newSalt();
      user = { salt, password: await hash(password, salt) };
      await kv.put(`user:${email}`, JSON.stringify(user));
    } else {
      if (!user) user = await seed();
      if (!user || user.password !== (await hash(password, user.salt))) return json(400, { message: 'البيانات غلط' });
    }

    const token = hex(crypto.getRandomValues(new Uint8Array(24)));
    await kv.put(`token:${token}`, email);
    return json(200, { email, token, admin: !!user.admin });
  }

  // /api/orders
  if (route === '/api/orders') {
    const token = request.headers.get('Authorization') || '';
    const email = token ? await kv.get(`token:${token}`) : null;
    if (!email) return json(401, { message: 'سجل دخول الأول' });

    if (method === 'GET') {
      const orders = (await kv.get(`orders:${email}`, 'json')) || [];
      return json(200, orders);
    }

    const body = await readBody(request);
    const products = await catalogue(env, url);
    const items = Array.isArray(body.items) ? body.items : [];
    const valid = items.length && items.every((i) => products.some((p) => p.id === i.id) && Number.isInteger(i.qty) && i.qty > 0);
    if (!valid || !body.name || !body.address || !body.phone) return json(400, { message: 'بيانات الأوردر غلط' });

    // the price is calculated here, not taken from the browser
    const subtotal = items.reduce((s, i) => s + products.find((p) => p.id === i.id).price * i.qty, 0);
    const after = subtotal * (1 - ([0.1, 0.2].includes(body.discount) ? body.discount : 0));
    const order = {
      id: 'SM-' + hex(crypto.getRandomValues(new Uint8Array(3))).toUpperCase(),
      user: email,
      items,
      name: body.name,
      address: body.address,
      phone: body.phone,
      pay: body.pay === 'card' ? 'card' : 'cash',
      total: after + (after >= 500 ? 0 : 50),
      date: new Date().toISOString()
    };
    const orders = (await kv.get(`orders:${email}`, 'json')) || [];
    orders.push(order);
    await kv.put(`orders:${email}`, JSON.stringify(orders));
    return json(201, order);
  }

  // ---------------------------- admin routes ----------------------------
  if (route.startsWith('/api/admin/')) {
    const who = await adminOf(request, env);
    if (who.status) return json(who.status, { message: who.status === 401 ? 'سجل دخول الأول' : 'مش مسموح' });

    // every order from every user
    if (method === 'GET' && route === '/api/admin/orders') {
      const names = [];
      let cursor;
      do {
        const page = await kv.list({ prefix: 'orders:', cursor });
        names.push(...page.keys.map((k) => k.name));
        cursor = page.list_complete ? null : page.cursor;
      } while (cursor);

      const orders = [];
      for (const name of names) orders.push(...((await kv.get(name, 'json')) || []));
      orders.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
      return json(200, orders);
    }

    // add a product
    if (method === 'POST' && route === '/api/admin/products') {
      const data = cleanProduct(await readBody(request));
      if (!data) return json(400, { message: 'بيانات المنتج ناقصة' });
      const list = await catalogue(env, url);
      const id = list.reduce((max, p) => Math.max(max, Number(p.id) || 0), 0) + 1;
      const product = { id, ...data };
      list.push(product);
      await kv.put('products', JSON.stringify(list));
      return json(201, product);
    }

    // delete a product
    if (method === 'DELETE' && route.startsWith('/api/admin/products/')) {
      const id = Number(route.split('/').pop());
      const list = await catalogue(env, url);
      const i = Number.isInteger(id) ? list.findIndex((p) => Number(p.id) === id) : -1;
      if (i < 0) return json(404, { message: 'المنتج مش موجود' });
      list.splice(i, 1);
      await kv.put('products', JSON.stringify(list));
      return json(200, { ok: true, id });
    }

    return json(404, { message: 'مش موجود' });
  }

  return json(404, { message: 'مش موجود' });
}
