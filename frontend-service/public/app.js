const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = n => Number(n || 0).toLocaleString('fr-FR') + ' DA';
const dt = d => new Date(d).toLocaleString('fr-FR');
const badge = s => `<span class="st ${s}">${s.replace('_', ' ')}</span>`;
const S = { token: localStorage.getItem('token'), user: JSON.parse(localStorage.getItem('user') || 'null'), cart: 0, search: '', cat: '', tab: 'products', last: null };
const app = () => $('#app');

async function req(path, method = 'GET', body) {
  const h = { 'Content-Type': 'application/json' };
  if (S.token) h.Authorization = 'Bearer ' + S.token;
  let r;
  try { r = await fetch(path, { method, headers: h, body: body ? JSON.stringify(body) : undefined }); }
  catch { return { ok: false, status: 0, data: { error: 'Serveur injoignable' } }; }
  let data = null;
  try { data = await r.json(); } catch {}
  if (r.status === 401 && S.token && !path.includes('/auth/')) logout(true);
  return { ok: r.ok, status: r.status, data };
}
function toast(msg, type = 'ok') {
  const t = document.createElement('div');
  t.className = 'toast ' + type; t.textContent = msg;
  $('#toast').appendChild(t); setTimeout(() => t.remove(), 3500);
}
const go = h => { location.hash = h; };
function logout(expired) {
  localStorage.removeItem('token'); localStorage.removeItem('user');
  S.token = null; S.user = null; S.cart = 0;
  if (expired === true) toast('Session expirée, reconnectez-vous', 'err');
  go('#/login'); renderNav();
}
const EMO = [['lait', '🥛'], ['pain', '🍞'], ['fromage', '🧀'], ['pomme', '🍎'], ['banane', '🍌'], ['tomate', '🍅'], ['viande', '🥩'], ['poulet', '🍗'], ['eau', '💧'], ['jus', '🧃'], ['oeuf', '🥚'], ['riz', '🍚'], ['huile', '🫒'], ['sucre', '🍬'], ['cafe', '☕'], ['pate', '🍝'], ['poisson', '🐟'], ['yaourt', '🍦']];
const emoji = n => { n = String(n).toLowerCase(); const m = EMO.find(e => n.includes(e[0])); return m ? m[1] : '🛍️'; };

function renderNav() {
  let h = '<a href="#/">Catalogue</a>';
  if (S.user) {
    h += '<a href="#/orders">Mes commandes</a>';
    if (S.user.role === 'ADMIN') h += '<a href="#/admin">Administration</a>';
    h += `<a href="#/cart">🛒 Panier <span class="badge">${S.cart}</span></a><span class="who">${esc(S.user.full_name)}</span><button class="btn ghost sm" onclick="logout()">Déconnexion</button>`;
  } else h += '<a class="btn sm" href="#/login">Connexion</a>';
  $('#nav').innerHTML = h;
}
async function refreshCart() {
  if (!S.token) return;
  const r = await req('/api/cart');
  if (r.ok) S.cart = r.data.items.reduce((s, i) => s + i.quantity, 0);
  renderNav();
}

async function catalog() {
  app().innerHTML = `<section class="hero"><div><h1>Vos courses, livrées frais 🥬</h1><p>Un large choix de produits, un paiement électronique sécurisé et une livraison rapide.</p></div><div class="hero-emoji">🛒</div></section><div id="chips" class="chips"></div><div id="grid" class="grid"><p class="muted">Chargement…</p></div>`;
  const qs = new URLSearchParams();
  if (S.search) qs.set('search', S.search);
  if (S.cat) qs.set('category', S.cat);
  const [c, p] = await Promise.all([req('/api/categories'), req('/api/products?' + qs)]);
  const cats = c.ok ? c.data : [];
  $('#chips').innerHTML = `<button class="chip ${!S.cat ? 'on' : ''}" onclick="setCat('')">Tous</button>` +
    cats.map(x => `<button class="chip ${String(S.cat) === String(x.id) ? 'on' : ''}" onclick="setCat(${x.id})">${esc(x.name)}</button>`).join('');
  const list = p.ok ? p.data : [];
  $('#grid').innerHTML = list.length ? list.map(x => {
    const st = x.stock <= 0 ? '<div class="stock out">Rupture de stock</div>' : x.stock <= 5 ? `<div class="stock low">Plus que ${x.stock} en stock</div>` : '<div class="stock okk">En stock</div>';
    return `<div class="pcard"><div class="pimg">${emoji(x.name)}</div><span class="tag">${esc(x.category || 'Divers')}</span><h3>${esc(x.name)}</h3><p>${esc(x.description || '')}</p>${st}<div class="pfoot"><span class="price">${money(x.price)}</span><button class="btn sm" ${x.stock <= 0 ? 'disabled' : ''} onclick="addToCart(${x.id})">Ajouter</button></div></div>`;
  }).join('') : '<p class="muted">Aucun produit trouvé.</p>';
}
function setCat(id) { S.cat = id; catalog(); }
async function addToCart(id) {
  if (!S.token) { toast('Connectez-vous pour ajouter au panier', 'err'); return go('#/login'); }
  const r = await req('/api/cart/items', 'POST', { product_id: id, quantity: 1 });
  if (r.ok) { toast('Produit ajouté au panier'); refreshCart(); } else toast(r.data?.error || 'Erreur', 'err');
}

function loginPage(mode) {
  mode = mode === 'register' ? 'register' : 'login';
  app().innerHTML = `<div class="auth card"><div class="tabs"><button class="${mode === 'login' ? 'on' : ''}" onclick="loginPage('login')">Connexion</button><button class="${mode === 'register' ? 'on' : ''}" onclick="loginPage('register')">Créer un compte</button></div><form id="f">${mode === 'register' ? '<label>Nom complet<input name="full_name" required></label>' : ''}<label>Email<input name="email" type="email" required></label><label>Mot de passe<input name="password" type="password" minlength="6" required></label><button class="btn block">${mode === 'login' ? 'Se connecter' : 'Créer mon compte'}</button></form></div>`;
  $('#f').onsubmit = async e => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target));
    if (mode === 'register') {
      const r0 = await req('/api/auth/register', 'POST', d);
      if (!r0.ok) return toast(r0.data?.error || 'Erreur', 'err');
      toast('Compte créé');
    }
    const r = await req('/api/auth/login', 'POST', { email: d.email, password: d.password });
    if (!r.ok) return toast(r.data?.error || 'Erreur', 'err');
    S.token = r.data.token; S.user = r.data.user;
    localStorage.setItem('token', S.token); localStorage.setItem('user', JSON.stringify(S.user));
    await refreshCart(); go('#/'); renderNav();
  };
}

async function cartPage() {
  if (!S.token) return go('#/login');
  const r = await req('/api/cart');
  if (!r.ok) return;
  const items = r.data.items;
  if (!items.length) { app().innerHTML = '<div class="card empty"><div class="big">🛒</div><h2>Votre panier est vide</h2><a class="btn" href="#/">Voir le catalogue</a></div>'; return; }
  app().innerHTML = `<h2 class="title">Mon panier</h2><div class="cols"><div class="card">${items.map(i => `<div class="line"><div class="em">${emoji(i.name)}</div><div class="grow"><b>${esc(i.name)}</b><div class="muted">${money(i.price)} / unité</div></div><div class="qty"><button onclick="setQty(${i.product_id},${i.quantity - 1})">−</button><span>${i.quantity}</span><button onclick="setQty(${i.product_id},${i.quantity + 1})">+</button></div><b class="sub">${money(i.subtotal)}</b><button class="x" onclick="delItem(${i.product_id})">✕</button></div>`).join('')}</div><aside class="card"><h3>Livraison et paiement</h3><form id="co"><label>Adresse de livraison<input name="delivery_address" required placeholder="Rue, ville"></label><label>Téléphone<input name="phone" required placeholder="0555 12 34 56"></label><label>N° de compte bancaire<input name="account_id" type="number" required value="2"></label><div class="total"><span>Total</span><b>${money(r.data.total)}</b></div><button class="btn block">Payer ${money(r.data.total)}</button></form><p class="muted small">Paiement simulé via le microservice Banque.</p></aside></div>`;
  $('#co').onsubmit = async e => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target));
    const btn = e.target.querySelector('button'); btn.disabled = true;
    const o = await req('/api/orders', 'POST', { delivery_address: d.delivery_address, phone: d.phone });
    if (!o.ok) { btn.disabled = false; return toast(o.data?.error || 'Erreur', 'err'); }
    const p = await req(`/api/orders/${o.data.id}/pay`, 'POST', { account_id: Number(d.account_id) });
    S.last = { order: o.data, pay: p };
    await refreshCart(); go('#/done');
  };
}
async function setQty(id, q) {
  if (q < 1) return delItem(id);
  const r = await req('/api/cart/items/' + id, 'PUT', { quantity: q });
  if (!r.ok) toast(r.data?.error || 'Erreur', 'err');
  cartPage(); refreshCart();
}
async function delItem(id) { await req('/api/cart/items/' + id, 'DELETE'); cartPage(); refreshCart(); }

function donePage() {
  const L = S.last; if (!L) return go('#/');
  const { order, pay } = L; let h;
  if (pay.ok) h = `<div class="big">✅</div><h2>Commande #${order.id} confirmée</h2><p>Paiement accepté (transaction n° ${pay.data.payment.transaction_id}).<br>Montant débité : <b>${money(order.total)}</b></p><p class="muted">Une notification a été publiée via RabbitMQ.</p><a class="btn" href="#/orders">Suivre mes commandes</a>`;
  else if (pay.status === 402) h = `<div class="big">❌</div><h2>Paiement refusé</h2><p>${esc(pay.data?.payment?.reason || 'Solde insuffisant')}.<br>La commande #${order.id} reste <b>EN ATTENTE</b>, le stock n'a pas changé.</p><a class="btn" href="#/orders">Réessayer depuis mes commandes</a>`;
  else h = `<div class="big">⚠️</div><h2>Paiement impossible</h2><p>${esc(pay.data?.error || 'Erreur')}</p><a class="btn" href="#/orders">Mes commandes</a>`;
  app().innerHTML = `<div class="card result">${h}</div>`;
}

async function ordersPage() {
  if (!S.token) return go('#/login');
  const r = await req('/api/orders'); const list = r.ok ? r.data : [];
  app().innerHTML = '<h2 class="title">Mes commandes</h2>' + (list.length ? `<div class="card table-wrap"><table><thead><tr><th>N°</th><th>Date</th><th>Total</th><th>Statut</th><th></th></tr></thead><tbody>${list.map(o => `<tr><td>#${o.id}</td><td>${dt(o.created_at)}</td><td>${money(o.total)}</td><td>${badge(o.status)}</td><td class="act">${o.status === 'EN_ATTENTE' ? `<input class="mini" id="acc${o.id}" type="number" value="2" title="N° de compte"><button class="btn sm" onclick="payOrder(${o.id})">Payer</button>` : ''}<button class="btn ghost sm" onclick="detail(${o.id})">Détails</button></td></tr><tr id="d${o.id}" class="hide"><td colspan="5"></td></tr>`).join('')}</tbody></table></div>` : '<div class="card empty">Aucune commande pour le moment.</div>');
}
async function detail(id) {
  const row = $('#d' + id);
  if (!row.classList.contains('hide')) return row.classList.add('hide');
  const r = await req('/api/orders/' + id);
  if (!r.ok) return toast(r.data?.error || 'Erreur', 'err');
  const o = r.data;
  row.firstElementChild.innerHTML = `<b>Livraison :</b> ${esc(o.delivery_address)} · ${esc(o.phone)}<br>` + o.items.map(i => `${emoji(i.name)} ${esc(i.name)} × ${i.quantity} = ${money(i.subtotal)}`).join('<br>');
  row.classList.remove('hide');
}
async function payOrder(id) {
  const acc = Number($('#acc' + id).value);
  const p = await req(`/api/orders/${id}/pay`, 'POST', { account_id: acc });
  if (p.ok) toast('Paiement accepté, commande confirmée');
  else toast(p.status === 402 ? 'Paiement refusé : solde insuffisant' : (p.data?.error || 'Erreur'), 'err');
  ordersPage();
}

async function adminPage() {
  if (!S.user || S.user.role !== 'ADMIN') { toast('Accès réservé aux administrateurs', 'err'); return go('#/'); }
  const tabs = [['products', 'Produits'], ['cats', 'Catégories'], ['orders', 'Commandes']];
  app().innerHTML = `<h2 class="title">Administration</h2><div class="tabs">${tabs.map(([k, l]) => `<button class="${S.tab === k ? 'on' : ''}" onclick="S.tab='${k}';adminPage()">${l}</button>`).join('')}</div><div id="adm"></div>`;
  if (S.tab === 'products') await admProducts(); else if (S.tab === 'cats') await admCats(); else await admOrders();
}
async function admProducts() {
  const [c, p] = await Promise.all([req('/api/categories'), req('/api/products')]);
  const cats = c.ok ? c.data : [], list = p.ok ? p.data : [];
  $('#adm').innerHTML = `<div class="card"><h3>Ajouter un produit</h3><form id="pf" class="row"><input name="name" placeholder="Nom" required><input name="price" type="number" step="0.01" placeholder="Prix (DA)" required><input name="stock" type="number" placeholder="Stock" required><select name="category_id"><option value="">Catégorie</option>${cats.map(x => `<option value="${x.id}">${esc(x.name)}</option>`).join('')}</select><input name="description" placeholder="Description"><button class="btn">Ajouter</button></form></div><div class="card table-wrap"><table><thead><tr><th>ID</th><th>Produit</th><th>Catégorie</th><th>Prix</th><th>Stock</th><th></th></tr></thead><tbody>${list.map(x => `<tr><td>${x.id}</td><td>${emoji(x.name)} ${esc(x.name)}</td><td>${esc(x.category || '-')}</td><td>${money(x.price)}</td><td><input class="mini" id="st${x.id}" type="number" value="${x.stock}"></td><td class="act"><button class="btn sm" onclick="saveStock(${x.id})">Enregistrer</button><button class="btn ghost sm" onclick="delProduct(${x.id})">Supprimer</button></td></tr>`).join('')}</tbody></table></div>`;
  $('#pf').onsubmit = async e => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target));
    const r = await req('/api/products', 'POST', { name: d.name, price: Number(d.price), stock: Number(d.stock), description: d.description || null, category_id: d.category_id ? Number(d.category_id) : null });
    if (r.ok) { toast('Produit ajouté'); adminPage(); } else toast(r.data?.error || 'Erreur', 'err');
  };
}
async function saveStock(id) {
  const r = await req('/api/products/' + id, 'PUT', { stock: Number($('#st' + id).value) });
  toast(r.ok ? 'Stock mis à jour' : (r.data?.error || 'Erreur'), r.ok ? 'ok' : 'err');
}
async function delProduct(id) {
  if (!confirm('Supprimer ce produit ?')) return;
  const r = await req('/api/products/' + id, 'DELETE');
  if (r.ok) { toast('Produit supprimé'); adminPage(); } else toast('Suppression impossible (produit déjà utilisé dans des commandes ?)', 'err');
}
async function admCats() {
  const c = await req('/api/categories'); const cats = c.ok ? c.data : [];
  $('#adm').innerHTML = `<div class="card"><h3>Ajouter une catégorie</h3><form id="cf" class="row"><input name="name" placeholder="Nom de la catégorie" required><button class="btn">Ajouter</button></form></div><div class="card"><h3>Catégories existantes</h3><div class="chips">${cats.map(x => `<span class="chip">${esc(x.name)}</span>`).join('') || '<span class="muted">Aucune</span>'}</div></div>`;
  $('#cf').onsubmit = async e => {
    e.preventDefault();
    const r = await req('/api/categories', 'POST', { name: new FormData(e.target).get('name') });
    if (r.ok) { toast('Catégorie ajoutée'); adminPage(); } else toast(r.data?.error?.includes('duplicate') ? 'Cette catégorie existe déjà' : (r.data?.error || 'Erreur'), 'err');
  };
}
async function admOrders() {
  const r = await req('/api/orders/admin/all'); const list = r.ok ? r.data : [];
  $('#adm').innerHTML = `<div class="card table-wrap"><table><thead><tr><th>N°</th><th>Client</th><th>Date</th><th>Total</th><th>Statut</th><th>Livraison</th></tr></thead><tbody>${list.map(o => `<tr><td>#${o.id}</td><td>${o.user_id}</td><td>${dt(o.created_at)}</td><td>${money(o.total)}</td><td>${badge(o.status)}</td><td>${esc(o.delivery_address)} · ${esc(o.phone)}</td></tr>`).join('')}</tbody></table></div>`;
}

const routes = { '/': catalog, '/login': loginPage, '/cart': cartPage, '/orders': ordersPage, '/admin': adminPage, '/done': donePage };
function route() {
  const h = location.hash.replace(/^#/, '') || '/';
  (routes[h] || catalog)(); renderNav(); window.scrollTo(0, 0);
}
window.addEventListener('hashchange', route);
$('#q').addEventListener('keydown', e => {
  if (e.key !== 'Enter') return;
  S.search = e.target.value.trim();
  if (location.hash && location.hash !== '#/') go('#/'); else catalog();
});
renderNav(); refreshCart(); route();
