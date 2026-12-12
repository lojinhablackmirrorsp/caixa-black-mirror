// Caixa da loja · Black Mirror
// Dados no Supabase (config.js). Sem configuração, abre em modo demonstração.
{
const CFG = window.CONFIG || {};
const SIZES = ['P', 'M', 'G', 'GG'];
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const brl = v => (+v || 0).toLocaleString('pt-BR', {style:'currency', currency:'BRL'});
const pad = n => String(n).padStart(2, '0');
const dayOf = d => d.getFullYear() + '-' + pad(d.getMonth()+1) + '-' + pad(d.getDate());
const today = () => dayOf(new Date());
const fmtDay = s => { const [y,m,d] = s.split('-').map(Number); return new Date(y,m-1,d).toLocaleDateString('pt-BR', {weekday:'long', day:'numeric', month:'long'}); };
const hhmm = t => { const d = new Date(t); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
const parsePrice = s => { s = String(s).replace(/[^\d,.]/g, ''); if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.'); const v = Math.round(parseFloat(s)*100)/100; return isFinite(v) && v >= 0 ? v : null; };
const priceTxt = v => (+v || 0).toFixed(2).replace('.', ',');
const imgOk = u => typeof u === 'string' && (/^https:\/\//.test(u) || /^img\/[\w.-]+$/.test(u) || /^data:image\//.test(u));
const sizeLabel = s => s && s !== 'U' ? s : '';
const sizeSort = (a, b) => (SIZES.indexOf(a) + 1 || 99) - (SIZES.indexOf(b) + 1 || 99) || String(a).localeCompare(b);

/* =================== dados =================== */
// Modo demonstração: mesmos produtos da planilha, guardados neste aparelho.
const SEED = {
  products: [
    ['camiseta-psych','Camiseta Psych','Camiseta',109.90,'img/camiseta-psych.jpg',true],
    ['camiseta-smile','Camiseta Smile','Camiseta',109.90,'img/camiseta-smile.jpg',true],
    ['camiseta-digital','Camiseta Digital','Camiseta',109.90,'img/camiseta-digital.jpg',true],
    ['bone-branco','Boné branco BM','Boné',94.90,'img/bone-branco.jpg',false],
    ['bone-preto','Boné preto BM','Boné',94.90,'img/bone-preto.jpg',false],
    ['power-bank','Power bank BM','Powerbank',109.90,'img/power-bank.jpg',false],
    ['ecobag','Ecobag BM','Ecobag',74.90,'img/ecobag.jpg',false],
    ['caneca-metal','Caneca metal BM','Caneca',89.90,'',false]
  ].map(([id,name,category,price,image_url,has_sizes],position) => ({id,name,category,price,image_url,has_sizes,position,active:true})),
  stock: {'camiseta-psych':{P:6,M:0,G:5,GG:1},'camiseta-smile':{P:1,M:2,G:5,GG:0},'camiseta-digital':{P:5,M:2,G:1,GG:0},
    'bone-branco':{U:12},'bone-preto':{U:2},'power-bank':{U:4},'ecobag':{U:7},'caneca-metal':{U:0}}
};

function demoApi() {
  let mem = null;
  const load = () => { if (mem) return mem; try { mem = JSON.parse(localStorage.getItem('bm-demo')); } catch (e) {}
    if (!mem) mem = {products: SEED.products, stock: SEED.stock, sales: [], closings: {}}; return mem; };
  const save = () => { try { localStorage.setItem('bm-demo', JSON.stringify(mem)); } catch (e) {} };
  const S = () => load();
  const clone = o => JSON.parse(JSON.stringify(o));
  return {
    demo: true,
    async session() { return {email: 'demonstração'}; },
    async staff() { return []; },
    async isAdmin() { return true; },
    async history(day) { return []; },
    async mustChange() { return false; },
    async catalog() { const s = S(); return {products: clone(s.products.filter(p => p.active).sort((a,b) => a.position - b.position)), stock: clone(s.stock)}; },
    async sell(payment, items, received) {
      const s = S(), prods = Object.fromEntries(s.products.map(p => [p.id, p]));
      for (const it of items) { const q = (s.stock[it.product_id] || {})[it.size || 'U'] || 0; if (q < it.qty) throw new Error('Sem estoque: ' + prods[it.product_id].name + ' ' + sizeLabel(it.size)); }
      const sale = {id: 'd' + Date.now() + Math.random().toString(36).slice(2,6), created_at: new Date().toISOString(), day: today(), payment, canceled: false, seller: 'demonstração', sale_items: []};
      let total = 0;
      for (const it of items) { const p = prods[it.product_id], sz = it.size || 'U'; s.stock[p.id][sz] -= it.qty; sale.sale_items.push({product_id:p.id, name:p.name, size:sz, qty:it.qty, unit_price:p.price}); total += p.price * it.qty; }
      sale.total = Math.round(total*100)/100; if (received != null) { if (received < sale.total) throw new Error('Valor recebido menor que o total'); sale.cash_received = received; sale.change_given = Math.round((received - sale.total)*100)/100; } s.sales.push(sale); save(); return sale.id;
    },
    async cancel(id) { const s = S(), sale = s.sales.find(x => x.id === id); if (!sale || sale.canceled) return; sale.canceled = true;
      for (const it of sale.sale_items) { s.stock[it.product_id] = s.stock[it.product_id] || {}; s.stock[it.product_id][it.size] = (s.stock[it.product_id][it.size] || 0) + it.qty; } save(); },
    async rangeSales(from, to) { return clone(S().sales.filter(x => x.day >= from && x.day <= to)); },
    async daySales(day) { return clone(S().sales.filter(x => x.day === day).sort((a,b) => b.created_at.localeCompare(a.created_at))); },
    async closing(day) { return clone(S().closings[day] || null); },
    async closings() { return clone(Object.values(S().closings).sort((a,b) => b.day.localeCompare(a.day)).slice(0, 14)); },
    async closeDay(day, summary) { const s = S(); s.closings[day] = {day, closed_at: new Date().toISOString(), ...summary}; save(); },
    async saveProduct(id, fields) { const p = S().products.find(x => x.id === id); Object.assign(p, fields); save(); },
    async setStock(id, size, qty) { const s = S(); s.stock[id] = s.stock[id] || {}; s.stock[id][size] = qty; save(); },
    async addProduct(p, sizes) { const s = S(); s.products.push({...p, active: true}); s.stock[p.id] = Object.fromEntries(sizes.map(z => [z, 0])); save(); },
    async upload(id, blob, dataUrl) { return dataUrl; },
    async logout() {}
  };
}

function supaApi(sb) {
  const chk = ({data, error}) => { if (error) throw error; return data; };
  return {
    demo: false,
    async session() { const {data} = await sb.auth.getSession(); return data.session ? {email: data.session.user.email} : null; },
    async staff() { const {data, error} = await sb.from('vendedores').select('email,nome'); return error ? [] : data; },
    async isAdmin() { const {data, error} = await sb.rpc('is_admin'); return error ? true : !!data; },
    async mustChange() { const {data, error} = await sb.rpc('precisa_trocar_senha'); return error ? false : !!data; },
    async changePassword(pw) { chk(await sb.auth.updateUser({password: pw})); const {error} = await sb.rpc('marcar_senha_trocada'); if (error) throw error; },
    async history(day) { const {data, error} = await sb.from('historico').select('at,quem,acao,detalhe').eq('dia', day).order('at', {ascending: false}).limit(300); return error ? [] : data; },
    async login(email, password) { chk(await sb.auth.signInWithPassword({email, password})); },
    async logout() { await sb.auth.signOut(); },
    async catalog() {
      const [p, s] = await Promise.all([sb.from('products').select('*').eq('active', true).order('position'), sb.from('stock').select('*')]);
      const stock = {}; for (const r of chk(s)) (stock[r.product_id] = stock[r.product_id] || {})[r.size] = r.qty;
      return {products: chk(p).map(x => ({...x, price: +x.price})), stock};
    },
    async sell(payment, items, received) { return chk(await sb.rpc('register_sale', {p_payment: payment, p_items: items, p_received: received ?? null})); },
    async cancel(id) { chk(await sb.rpc('cancel_sale', {p_sale: id})); },
    async rangeSales(from, to) { const out = []; for (let i = 0; ; i += 1000) { const r = chk(await sb.from('sales').select('*, sale_items(*)').gte('day', from).lte('day', to).order('created_at').range(i, i + 999)); out.push(...r); if (r.length < 1000) return out; } },
    async daySales(day) { return chk(await sb.from('sales').select('*, sale_items(*)').eq('day', day).order('created_at', {ascending: false})); },
    async closing(day) { return chk(await sb.from('closings').select('*').eq('day', day).maybeSingle()); },
    async closings() { return chk(await sb.from('closings').select('day,closed_at,total,n_sales').order('day', {ascending: false}).limit(14)); },
    async closeDay(day) { chk(await sb.rpc('close_day', {p_day: day})); },
    async saveProduct(id, fields) { chk(await sb.from('products').update(fields).eq('id', id)); },
    async setStock(id, size, qty) { chk(await sb.from('stock').upsert({product_id: id, size, qty})); },
    async addProduct(p, sizes) { chk(await sb.from('products').insert(p)); chk(await sb.from('stock').insert(sizes.map(z => ({product_id: p.id, size: z, qty: 0})))); },
    async upload(id, blob) {
      const path = id + '-' + Date.now() + '.jpg';
      chk(await sb.storage.from('produtos').upload(path, blob, {contentType: 'image/jpeg', upsert: true}));
      return sb.storage.from('produtos').getPublicUrl(path).data.publicUrl;
    }
  };
}

/* =================== estado =================== */
let me = '', staffMap = new Map(), admin = false;
const sellerName = e => { e = String(e || '').toLowerCase(); return staffMap.get(e) || (e ? (e.includes('@') ? e.split('@')[0] : e) : 'Sem registro'); };
let hist = [];
let api = null, products = [], stock = {}, cart = {}, pay = '', sales = [], closing = null, busy = false, toastT = 0;
try { cart = JSON.parse(localStorage.getItem('bm-cart') || '{}') || {}; pay = localStorage.getItem('bm-pay') || ''; } catch (e) {}
const saveCart = () => { try { localStorage.setItem('bm-cart', JSON.stringify(cart)); localStorage.setItem('bm-pay', pay); } catch (e) {} };
const key = (pid, size) => pid + '|' + (size || 'U');
const avail = (pid, size) => ((stock[pid] || {})[size || 'U'] || 0);
const totalStock = pid => Object.values(stock[pid] || {}).reduce((a, b) => a + b, 0);
const inCart = pid => Object.entries(cart).filter(([k]) => k.split('|')[0] === pid).reduce((a, [, q]) => a + q, 0);
const sizesOf = p => Object.keys(stock[p.id] || {}).sort(sizeSort);

const status = t => { $('status').textContent = t || ''; };
function toast(msg, undo) { $('toastmsg').textContent = msg; $('undo').hidden = !undo; $('undo').onclick = () => { $('toast').hidden = true; undo && undo(); }; $('toast').hidden = false; clearTimeout(toastT); toastT = setTimeout(() => $('toast').hidden = true, undo ? 8000 : 4000); }
function dialog(msg, ok) { $('dlgmsg').textContent = msg; $('dlg').hidden = false; $('dlgok').onclick = () => { $('dlg').hidden = true; ok(); }; $('dlgno').focus(); }
$('dlgno').onclick = () => $('dlg').hidden = true;
const errMsg = e => { const m = (e && (e.message || e.error_description)) || ''; if (/Valor recebido/.test(m)) return 'O valor recebido é menor que o total.'; if (/Sem estoque/.test(m)) return m.replace(/^.*?(Sem estoque.*)$/, '$1') + '. O estoque foi atualizado.';
  if (/JWT|auth|401/i.test(m)) return 'Sua sessão expirou. Entre de novo.'; if (/fetch|network/i.test(m)) return 'Sem internet. Tente de novo.'; return 'Não deu certo: ' + m; };

/* =================== rotas =================== */
const views = ['vender', 'fechamento', 'produtos'];
let ready = false;
function route() {
  let v = views.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'vender';
  if (!admin && v === 'fechamento') v = 'vender';
  for (const n of views) { $('v-' + n).hidden = !ready || n !== v; const t = $('t-' + n); n === v ? t.setAttribute('aria-current', 'page') : t.removeAttribute('aria-current'); }
  if (ready && v === 'fechamento') loadDay();
}
addEventListener('hashchange', route);

/* =================== vender =================== */
function renderTiles() {
  $('tiles').innerHTML = products.map(p => {
    const left = totalStock(p.id) - inCart(p.id), q = inCart(p.id), out = totalStock(p.id) <= 0;
    return `<button class="tile${q ? ' on' : ''}${out ? ' out' : ''}" data-id="${esc(p.id)}" ${out ? 'disabled' : ''} aria-label="${esc(p.name)}, ${esc(brl(p.price))}${out ? ', esgotado' : ''}">
      <div class="ph">${imgOk(p.image_url) ? `<img src="${esc(p.image_url)}" alt="" loading="lazy">` : esc((p.name || '?').slice(0, 2).toUpperCase())}</div>
      <div class="nm">${esc(p.name)}</div>
      <div class="st">${out ? 'Esgotado' : left + (left === 1 ? ' disponível' : ' disponíveis')}</div>
      <div class="ft"><span class="pr">${esc(brl(p.price))}</span><span class="plus"><svg><use href="#i-plus"/></svg></span></div>
      ${q ? `<span class="qty">${q}</span>` : ''}</button>`;
  }).join('');
  $('tilehint').textContent = products.length ? '' : 'Nenhum produto ainda. Cadastre na aba Produtos.';
  renderCart();
}
function cartLines() {
  const m = new Map(products.map(p => [p.id, p]));
  return Object.entries(cart).map(([k, qty]) => { const [pid, size] = k.split('|'), p = m.get(pid); return p && qty > 0 ? {k, pid, size, name: p.name, price: p.price, qty} : null; })
    .filter(Boolean).sort((a, b) => products.indexOf(m.get(a.pid)) - products.indexOf(m.get(b.pid)) || sizeSort(a.size, b.size));
}
function renderCart() {
  const ls = cartLines(), tot = ls.reduce((s, l) => s + l.price * l.qty, 0), n = ls.reduce((s, l) => s + l.qty, 0);
  $('lines').innerHTML = ls.length ? ls.map(l => `<li data-k="${esc(l.k)}"><div class="n">${esc(l.name)}${sizeLabel(l.size) ? `<small>Tamanho ${esc(l.size)}</small>` : ''}</div>
    <div class="c"><button data-a="-" aria-label="Tirar um"><svg><use href="#i-minus"/></svg></button><span>${l.qty}</span><button data-a="+" aria-label="Pôr mais um" ${avail(l.pid, l.size) <= l.qty ? 'disabled' : ''}><svg><use href="#i-plus"/></svg></button></div>
    <div class="v">${esc(brl(l.price * l.qty))}</div></li>`).join('') : '<li class="empty">Nenhum item ainda. Toque nos produtos acima.</li>';
  $('total').textContent = brl(tot); $('cnt').textContent = n + (n === 1 ? ' item' : ' itens'); $('bagn').textContent = n || '';
  for (const b of $('pay').children) b.setAttribute('aria-pressed', b.dataset.p === pay);
  renderCash(tot);
  $('finish').disabled = !ls.length || busy || cashShort(tot); $('clear').disabled = !ls.length;
}
/* dinheiro: valor recebido e troco */
const received = () => { const v = $('recv').value.trim(); return pay === 'Dinheiro' && v ? parsePrice(v) : null; };
const cashShort = tot => { const r = received(); return r !== null && r < tot - 0.001; };
function renderCash(tot) {
  $('cash').hidden = pay !== 'Dinheiro' || !tot;
  if ($('cash').hidden) return;
  const opts = [...new Set([tot, Math.ceil(tot / 10) * 10, Math.ceil(tot / 50) * 50, Math.ceil(tot / 100) * 100, 200].filter(v => v >= tot))].slice(0, 4);
  const html = opts.map((v, i) => `<button type="button" data-v="${v}">${i === 0 && v === tot ? 'Exato' : esc(brl(v))}</button>`).join('');
  if ($('quick').dataset.h !== html) { $('quick').innerHTML = html; $('quick').dataset.h = html; }
  const r = received(), t = $('troco');
  if (r === null) { t.className = 'troco'; t.textContent = ''; return; }
  if (r < tot - 0.001) { t.className = 'troco short'; t.innerHTML = '<span>Faltam</span><b></b>'; t.lastChild.textContent = brl(tot - r); return; }
  t.className = 'troco'; t.innerHTML = '<span>Troco</span><b></b>'; t.lastChild.textContent = brl(r - tot);
}
$('recv').addEventListener('input', () => renderCart());
$('quick').onclick = e => { const b = e.target.closest('button'); if (!b) return; $('recv').value = priceTxt(+b.dataset.v); renderCart(); };
function add(pid, size) {
  const k = key(pid, size);
  if ((cart[k] || 0) >= avail(pid, size)) return toast('Não tem mais em estoque.');
  cart[k] = (cart[k] || 0) + 1; saveCart(); renderTiles();
}
function openSizes(p) {
  $('sh-t').textContent = p.name;
  $('sizes').innerHTML = sizesOf(p).map(z => { const left = avail(p.id, z) - (cart[key(p.id, z)] || 0);
    return `<button data-z="${esc(z)}" ${left <= 0 ? 'disabled' : ''}>${esc(z)}<span>${left <= 0 ? 'esgotado' : left + ' disp.'}</span></button>`; }).join('');
  $('sizes').dataset.pid = p.id; $('sheet').hidden = false;
  const first = $('sizes').querySelector('button:not(:disabled)'); (first || $('shno')).focus();
}
$('sizes').onclick = e => { const b = e.target.closest('button'); if (!b) return; $('sheet').hidden = true; add($('sizes').dataset.pid, b.dataset.z); };
$('shno').onclick = () => $('sheet').hidden = true;
$('sheet').onclick = e => { if (e.target === $('sheet')) $('sheet').hidden = true; };
$('tiles').onclick = e => { const t = e.target.closest('.tile'); if (!t || t.disabled) return; const p = products.find(x => x.id === t.dataset.id); if (!p) return;
  p.has_sizes ? openSizes(p) : add(p.id, 'U'); };
$('lines').onclick = e => { const b = e.target.closest('button'); if (!b) return; const k = b.closest('li').dataset.k, [pid, size] = k.split('|');
  if (b.dataset.a === '+') return add(pid, size); cart[k]--; if (cart[k] <= 0) delete cart[k]; saveCart(); renderTiles(); };
$('clear').onclick = () => { const prev = {...cart}; if (!Object.keys(prev).length) return; cart = {}; saveCart(); renderTiles(); toast('Pedido limpo', () => { cart = prev; saveCart(); renderTiles(); }); };
$('pay').onclick = e => { const b = e.target.closest('button'); if (!b) return; pay = pay === b.dataset.p ? '' : b.dataset.p; saveCart(); renderCart(); if (pay === 'Dinheiro' && !$('cash').hidden) $('recv').focus(); };
$('finish').onclick = async () => {
  const ls = cartLines(); if (!ls.length || busy) return;
  busy = true; renderCart(); const total = ls.reduce((s, l) => s + l.price * l.qty, 0);
  try {
    const rec = received(), id = await api.sell(pay, ls.map(l => ({product_id: l.pid, size: l.size, qty: l.qty})), rec);
    const prev = {cart: {...cart}, pay}; cart = {}; pay = ''; $('recv').value = ''; saveCart();
    toast('Venda de ' + brl(total) + ' registrada' + (rec !== null ? '. Troco: ' + brl(rec - total) : ''), async () => { try { await api.cancel(id); cart = prev.cart; pay = prev.pay; saveCart(); await refresh(); toast('Venda desfeita'); } catch (e) { toast(errMsg(e)); } });
  } catch (e) { toast(errMsg(e)); }
  busy = false; await refresh();
};

/* =================== fechamento =================== */
$('day').value = today();
$('day').onchange = () => { if ($('day').value) loadDay(); };
async function loadDay() {
  const d = $('day').value; $('dayname').textContent = fmtDay(d);
  try { const [s, c, h, hi] = await Promise.all([api.daySales(d), api.closing(d), api.closings(), api.history(d)]); if ($('day').value !== d) return; sales = s; closing = c; hist = hi; renderClose(h); }
  catch (e) { $('sales').innerHTML = '<li class="empty"></li>'; $('sales').firstChild.textContent = errMsg(e); }
}
function summary() { return summarize(sales); }
function summarize(list) {
  const ok = list.filter(s => !s.canceled), bp = new Map(), bpay = new Map(), bsel = new Map(); let tot = 0, items = 0;
  for (const s of ok) { tot += +s.total; const sn = sellerName(s.seller), z = bsel.get(sn) || {seller: sn, n: 0, items: 0, value: 0}; z.n++; z.value += +s.total; z.items += (s.sale_items || []).reduce((a, i) => a + i.qty, 0); bsel.set(sn, z); const k = s.payment || 'Não informado', y = bpay.get(k) || {payment: k, n: 0, value: 0}; y.n++; y.value += +s.total; bpay.set(k, y);
    for (const i of s.sale_items || []) { items += i.qty; const kk = i.product_id + '|' + i.size, r = bp.get(kk) || {product_id: i.product_id, name: i.name, size: i.size, qty: 0, value: 0}; r.qty += i.qty; r.value += i.qty * i.unit_price; bp.set(kk, r); } }
  const stockNow = products.flatMap(p => sizesOf(p).map(z => ({product_id: p.id, name: p.name, size: z, qty: avail(p.id, z)})));
  return {total: Math.round(tot*100)/100, n_sales: ok.length, n_items: items, sold: [...bp.values()].sort((a, b) => b.value - a.value), payments: [...bpay.values()].sort((a, b) => b.value - a.value), sellers: [...bsel.values()].sort((a, b) => b.value - a.value), stock: stockNow};
}
function bars(rows, label) { const max = Math.max(1, ...rows.map(r => r.value));
  return rows.map(r => `<div class="row"><div class="t"><span>${label(r)}</span><b>${esc(brl(r.value))}</b></div><div class="tr"><i style="width:${(r.value / max * 100).toFixed(1)}%"></i></div></div>`).join(''); }
function stockRows(list) { const by = new Map(); for (const r of list) { (by.get(r.name) || by.set(r.name, []).get(r.name)).push(r); }
  return [...by].map(([name, rs]) => { const t = rs.reduce((a, r) => a + r.qty, 0); const det = rs.length > 1 || sizeLabel(rs[0].size) ? rs.sort((a, b) => sizeSort(a.size, b.size)).map(r => esc(r.size) + ' ' + r.qty).join(' · ') : '';
    return `<div class="r${t ? '' : ' z'}"><span>${esc(name)}${det ? `<br><small style="color:var(--mute)">${det}</small>` : ''}</span><b>${t ? t : 'Esgotado'}</b></div>`; }).join(''); }
function renderClose(hist) {
  const S = summary(), d = $('day').value, isToday = d === today();
  $('k-tot').textContent = brl(S.total); $('k-n').textContent = S.n_sales; $('k-i').textContent = S.n_items; $('k-m').textContent = brl(S.n_sales ? S.total / S.n_sales : 0);
  $('byprod').innerHTML = S.sold.length ? bars(S.sold, r => `<b>${r.qty}×</b> ${esc(r.name)}${sizeLabel(r.size) ? ' ' + esc(r.size) : ''}`) : '<div class="empty">Nada vendido neste dia.</div>';
  $('bysel').innerHTML = S.sellers.length ? bars(S.sellers, r => `${esc(r.seller)} <span style="color:var(--mute)">(${r.n} ${r.n === 1 ? 'venda' : 'vendas'})</span>`) : '<div class="empty">Sem vendas.</div>';
  $('bypay').innerHTML = S.payments.length ? bars(S.payments, r => `${esc(r.payment)} <span style="color:var(--mute)">(${r.n} ${r.n === 1 ? 'venda' : 'vendas'})</span>`) : '<div class="empty">Sem vendas.</div>';
  const snap = !isToday && closing && Array.isArray(closing.stock) ? closing.stock : null;
  $('stkh').textContent = snap ? 'Estoque no fechamento' : 'Estoque agora';
  $('stk').innerHTML = stockRows(snap || S.stock) || '<div class="empty">Sem produtos.</div>';
  $('sales').innerHTML = sales.length ? sales.map(s => `<li data-id="${esc(s.id)}" class="${s.canceled ? 'cx' : ''}"><span class="h">${hhmm(s.created_at)}</span>
    <div><div class="it">${(s.sale_items || []).map(i => esc(i.qty + '× ' + i.name + (sizeLabel(i.size) ? ' ' + i.size : ''))).join(', ')}</div><div class="pm">${esc((s.canceled ? 'Cancelada' : (s.payment || '') + (s.cash_received != null ? ' · recebido ' + brl(s.cash_received) + ' · troco ' + brl(s.change_given) : '')) + ' · ' + sellerName(s.seller) + (s.canceled && s.canceled_by ? ' · cancelada por ' + sellerName(s.canceled_by) : ''))}</div></div>
    <span class="v">${esc(brl(s.total))}</span>${s.canceled ? '' : '<button class="del">Cancelar venda</button>'}</li>`).join('') : '<li class="empty">Nenhuma venda registrada.</li>';
  const c = $('closed');
  if (closing) { c.hidden = false; const diff = Math.abs(+closing.total - S.total) > 0.001 || closing.n_sales !== S.n_sales;
    c.textContent = 'Dia fechado às ' + hhmm(closing.closed_at) + ' com ' + brl(closing.total) + ' em ' + closing.n_sales + ' vendas.' + (diff ? ' Houve mudanças depois; feche de novo para atualizar.' : '');
    $('close').textContent = 'Fechar de novo'; } else { c.hidden = true; $('close').textContent = 'Fechar o dia'; }
  $('log').innerHTML = hist.length ? hist.map(h => `<li><span class="h">${hhmm(h.at)}</span><div><div class="it">${esc(h.acao)}</div><div class="pm">${esc(h.detalhe)}</div></div><span class="v" style="font-weight:600">${esc(sellerName(h.quem) || 'Sistema')}</span></li>`).join('') : '<li class="empty">Nenhuma alteração neste dia.</li>';
  if (hist) $('hist').innerHTML = hist.length ? hist.map(h => `<li><button data-d="${esc(h.day)}">${esc(fmtDay(h.day))}</button><b>${esc(brl(h.total))}</b></li>`).join('') : '<li class="empty">Nenhum fechamento ainda.</li>';
}
$('hist').onclick = e => { const b = e.target.closest('button'); if (!b) return; $('day').value = b.dataset.d; loadDay(); scrollTo({top: 0, behavior: 'smooth'}); };
$('sales').onclick = e => { const b = e.target.closest('.del'); if (!b) return; const id = b.closest('li').dataset.id;
  dialog('Cancelar esta venda? Os itens voltam para o estoque.', async () => { try { await api.cancel(id); toast('Venda cancelada'); await refresh(); } catch (e) { toast(errMsg(e)); } }); };
function summaryText() {
  const S = summary(), d = $('day').value, snap = d !== today() && closing ? closing.stock : S.stock;
  const st = new Map(); for (const r of snap) st.set(r.name, (st.get(r.name) || []).concat(r));
  return [(CFG.STORE_NAME || 'Loja') + ' · Fechamento ' + fmtDay(d), '', 'VENDIDO', ...(S.sold.length ? S.sold.map(r => r.qty + 'x ' + r.name + (sizeLabel(r.size) ? ' ' + r.size : '') + ': ' + brl(r.value)) : ['Nada vendido']), '',
    'Total: ' + brl(S.total) + ' (' + S.n_sales + ' vendas, ' + S.n_items + ' itens)', ...S.payments.map(p => p.payment + ': ' + brl(p.value)), '', 'POR VENDEDOR', ...S.sellers.map(v => v.seller + ': ' + brl(v.value) + ' (' + v.n + (v.n === 1 ? ' venda)' : ' vendas)')), '', 'ESTOQUE',
    ...[...st].map(([n, rs]) => { const t = rs.reduce((a, r) => a + r.qty, 0); return n + ': ' + (t ? (rs.length > 1 ? rs.sort((a, b) => sizeSort(a.size, b.size)).map(r => r.size + ' ' + r.qty).join(', ') : t) : 'esgotado'); })].join('\n');
}
$('copy').onclick = async () => { try { await navigator.clipboard.writeText(summaryText()); toast('Resumo copiado. Cole no WhatsApp.'); } catch (e) { toast('Não deu para copiar neste aparelho.'); } };
$('close').onclick = () => { const S = summary(), d = $('day').value;
  dialog('Fechar ' + fmtDay(d) + ' com ' + brl(S.total) + ' em ' + S.n_sales + ' vendas? O estoque atual fica guardado junto.', async () => {
    try { await api.closeDay(d, S); toast('Dia fechado e guardado'); await loadDay(); } catch (e) { toast(errMsg(e)); } }); };

/* =================== relatórios em PDF =================== */
let pdfLibs = null;
const loadPdfLibs = () => pdfLibs || (pdfLibs = loadScript('https://cdn.jsdelivr.net/npm/jspdf@4.2.1/dist/jspdf.umd.min.js')
  .then(() => loadScript('https://cdn.jsdelivr.net/npm/jspdf-autotable@5.0.9/dist/jspdf.plugin.autotable.min.js'))
  .catch(e => { pdfLibs = null; throw e; }));
const brDate = d => d.split('-').reverse().join('/');
const cap = t => t.charAt(0).toUpperCase() + t.slice(1);
// R: {kind:'dia'|'periodo', from, to, list, stock, stockTitle, closing}
function buildPdf(R) {
  const {jsPDF} = window.jspdf, doc = new jsPDF({unit: 'mm', format: 'a4'});
  const table = o => window.autoTable ? window.autoTable(doc, o) : doc.autoTable(o);
  const S = summarize(R.list), W = 210, M = 14, store = (CFG.STORE_NAME || 'Loja').toUpperCase(), period = R.kind === 'periodo';
  const days = period ? Math.round((new Date(R.to) - new Date(R.from)) / 864e5) + 1 : 1;
  const head = {fillColor: [17, 17, 17], textColor: 255, fontStyle: 'bold', fontSize: 8.5, cellPadding: {top: 2.6, bottom: 2.6, left: 3, right: 3}};
  const base = {theme: 'plain', margin: {left: M, right: M, top: 18, bottom: 16}, styles: {font: 'helvetica', fontSize: 9, textColor: [17, 17, 17], cellPadding: {top: 2.2, bottom: 2.2, left: 3, right: 3}, lineColor: [225, 225, 225], lineWidth: {bottom: 0.2}}, headStyles: head, footStyles: {fontStyle: 'bold', fontSize: 9.5, fillColor: [242, 242, 242]}};
  const empty = (t, n) => [[{content: t, colSpan: n, styles: {textColor: [120, 120, 120]}}]];
  const align = map => c => { const h = map[c.column.index]; if (h) c.cell.styles.halign = h; };
  // cabeçalho
  doc.setFillColor(17, 17, 17); doc.rect(0, 0, W, 44, 'F');
  doc.setTextColor(255); doc.setFont('helvetica', 'normal'); doc.setFontSize(11); doc.setCharSpace(2.2); doc.text(store, M, 15); doc.setCharSpace(0);
  doc.setFont('helvetica', 'bold'); doc.setFontSize(22); doc.text(period ? 'RELATÓRIO DO PERÍODO' : 'FECHAMENTO DO DIA', M, 29);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(10);
  doc.text(period ? brDate(R.from) + ' a ' + brDate(R.to) + ' (' + days + (days === 1 ? ' dia)' : ' dias)') : cap(fmtDay(R.from)), M, 37);
  doc.setFontSize(8); doc.setTextColor(190);
  if (!period) doc.text(R.closing ? 'Fechado às ' + hhmm(R.closing.closed_at) : 'Ainda não fechado', W - M, 29, {align: 'right'});
  doc.text('Gerado em ' + new Date().toLocaleString('pt-BR', {dateStyle: 'short', timeStyle: 'short'}), W - M, 37, {align: 'right'});
  // números principais
  const k = [['TOTAL VENDIDO', brl(S.total)], ['VENDAS', String(S.n_sales)], ['ITENS', String(S.n_items)], ['TICKET MÉDIO', brl(S.n_sales ? S.total / S.n_sales : 0)]];
  const gap = 4, bw = (W - 2 * M - gap * 3) / 4, by = 52;
  k.forEach(([l, v], i) => { const x = M + i * (bw + gap), dark = i === 0;
    doc.setFillColor(...(dark ? [17, 17, 17] : [242, 242, 242])); doc.roundedRect(x, by, bw, 22, 2.5, 2.5, 'F');
    doc.setTextColor(...(dark ? [200, 200, 200] : [110, 110, 110])); doc.setFont('helvetica', 'bold'); doc.setFontSize(7); doc.text(l, x + 4, by + 7);
    doc.setTextColor(dark ? 255 : 17); doc.setFontSize(v.length > 11 ? 12 : 14); doc.text(v, x + 4, by + 16.5); });
  let y = by + 32;
  const title = t => { if (y > 262) { doc.addPage(); y = 20; } doc.setTextColor(17); doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.setCharSpace(0.4); doc.text(t, M, y); doc.setCharSpace(0); y += 3; };
  const after = () => { y = doc.lastAutoTable.finalY + 10; };
  // resumo por dia (período)
  if (period) {
    const per = new Map();
    for (const s of R.list) { if (s.canceled) continue; const r = per.get(s.day) || {n: 0, items: 0, v: 0}; r.n++; r.v += +s.total; r.items += (s.sale_items || []).reduce((a, i) => a + i.qty, 0); per.set(s.day, r); }
    title('RESUMO POR DIA');
    const rows = [...per].sort((a, b) => a[0].localeCompare(b[0]));
    table({...base, startY: y, head: [['Dia', 'Vendas', 'Itens', 'Total']],
      body: rows.length ? rows.map(([d, r]) => [cap(new Date(d + 'T12:00').toLocaleDateString('pt-BR', {weekday: 'short', day: '2-digit', month: '2-digit'})), r.n, r.items, brl(r.v)]) : empty('Nenhuma venda no período.', 4),
      foot: rows.length ? [['Total', S.n_sales, S.n_items, brl(S.total)]] : undefined,
      columnStyles: {1: {cellWidth: 24}, 2: {cellWidth: 24}, 3: {cellWidth: 36}}, didParseCell: align({1: 'right', 2: 'right', 3: 'right'})});
    after();
  }
  // vendido por produto
  title('VENDIDO POR PRODUTO');
  table({...base, startY: y, head: [['Produto', 'Tam.', 'Qtd', 'Preço unit.', 'Subtotal']],
    body: S.sold.length ? S.sold.map(r => [r.name, sizeLabel(r.size) || '-', r.qty, brl(r.value / r.qty), brl(r.value)]) : empty('Nada vendido.', 5),
    foot: S.sold.length ? [['Total', '', S.n_items, '', brl(S.total)]] : undefined,
    columnStyles: {1: {cellWidth: 16}, 2: {cellWidth: 16}, 3: {cellWidth: 30}, 4: {cellWidth: 30}}, didParseCell: align({1: 'center', 2: 'right', 3: 'right', 4: 'right'})});
  after();
  // pagamentos
  const cash = R.list.filter(s => !s.canceled && s.cash_received != null), rec = cash.reduce((a, s) => a + +s.cash_received, 0), chg = cash.reduce((a, s) => a + +s.change_given, 0);
  title('POR FORMA DE PAGAMENTO');
  table({...base, startY: y, head: [['Forma de pagamento', 'Vendas', 'Valor']],
    body: S.payments.length ? S.payments.map(p => [p.payment, p.n, brl(p.value)]) : empty('Sem vendas.', 3),
    foot: S.payments.length ? [['Total', S.n_sales, brl(S.total)]] : undefined,
    columnStyles: {1: {cellWidth: 24}, 2: {cellWidth: 36}}, didParseCell: align({1: 'right', 2: 'right'})});
  after();
  if (cash.length) { doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(90);
    doc.text('Dinheiro: recebido ' + brl(rec) + ', troco dado ' + brl(chg) + ', ficou no caixa ' + brl(rec - chg) + ' (vendas com valor recebido informado).', M, y - 4); y += 4; }
  // vendedores
  title('POR VENDEDOR');
  table({...base, startY: y, head: [['Vendedor', 'Vendas', 'Itens', 'Valor']],
    body: S.sellers.length ? S.sellers.map(v => [v.seller, v.n, v.items, brl(v.value)]) : empty('Sem vendas.', 4),
    foot: S.sellers.length ? [['Total', S.n_sales, S.n_items, brl(S.total)]] : undefined,
    columnStyles: {1: {cellWidth: 24}, 2: {cellWidth: 24}, 3: {cellWidth: 36}}, didParseCell: align({1: 'right', 2: 'right', 3: 'right'})});
  after();
  // vendas
  title(period ? 'VENDAS DO PERÍODO' : 'VENDAS DO DIA');
  const list = R.list.slice().sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
  const when = s => period ? brDate(s.day).slice(0, 5) + ' ' + hhmm(s.created_at) : hhmm(s.created_at);
  table({...base, startY: y, styles: {...base.styles, fontSize: 8.5}, head: [[period ? 'Data' : 'Hora', 'Itens', 'Vendedor', 'Pagamento', 'Recebido', 'Troco', 'Total']],
    body: list.length ? list.map(s => [when(s), (s.sale_items || []).map(i => i.qty + 'x ' + i.name + (sizeLabel(i.size) ? ' ' + i.size : '')).join('\n'),
      sellerName(s.seller), s.canceled ? 'Cancelada' : (s.payment || '-'), s.cash_received != null ? brl(s.cash_received) : '-', s.change_given != null ? brl(s.change_given) : '-', brl(s.total)]) : empty('Nenhuma venda registrada.', 6),
    columnStyles: {0: {cellWidth: period ? 22 : 14}, 2: {cellWidth: 24}, 3: {cellWidth: 22}, 4: {cellWidth: 22}, 5: {cellWidth: 20}, 6: {cellWidth: 23}},
    didParseCell: c => { if (c.column.index >= 4) c.cell.styles.halign = 'right';
      if (c.section === 'body' && list[c.row.index] && list[c.row.index].canceled) { c.cell.styles.textColor = [160, 160, 160]; c.cell.styles.fontStyle = 'italic'; } }});
  after();
  // alterações do dia
  if (!period && R.hist && R.hist.length) {
    title('ALTERAÇÕES DO DIA');
    const hl = R.hist.slice().sort((a, b) => String(a.at).localeCompare(String(b.at)));
    table({...base, startY: y, styles: {...base.styles, fontSize: 8.5}, head: [['Hora', 'Quem', 'O que', 'Detalhe']],
      body: hl.map(h => [hhmm(h.at), sellerName(h.quem) || 'Sistema', h.acao, String(h.detalhe).replace(/→/g, '->')]),
      columnStyles: {0: {cellWidth: 14}, 1: {cellWidth: 26}, 2: {cellWidth: 34}}});
    after();
  }
  // estoque
  title(R.stockTitle);
  const g = new Map(); for (const r of R.stock) g.set(r.name, (g.get(r.name) || []).concat(r));
  const cols = ['P', 'M', 'G', 'GG'];
  table({...base, startY: y, head: [['Produto', ...cols, 'Total']],
    body: [...g].map(([n, rs]) => { const t = rs.reduce((a, r) => a + r.qty, 0), sized = rs.some(r => sizeLabel(r.size));
      return [n, ...cols.map(z => { const r = rs.find(x => x.size === z); return sized ? (r ? r.qty : '-') : ''; }), t ? t : 'Esgotado']; }),
    columnStyles: {1: {cellWidth: 16}, 2: {cellWidth: 16}, 3: {cellWidth: 16}, 4: {cellWidth: 16}, 5: {cellWidth: 26, fontStyle: 'bold'}},
    didParseCell: c => { align({1: 'center', 2: 'center', 3: 'center', 4: 'center', 5: 'right'})(c); if (c.section === 'body' && c.cell.raw === 0) c.cell.styles.textColor = [170, 170, 170]; }});
  // rodapé
  const n = doc.getNumberOfPages(), foot = store + (period ? ' · Relatório ' + brDate(R.from) + ' a ' + brDate(R.to) : ' · Fechamento ' + brDate(R.from));
  for (let i = 1; i <= n; i++) { doc.setPage(i); doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(140); doc.text(foot, M, 290); doc.text(i + ' / ' + n, W - M, 290, {align: 'right'}); }
  doc.save(period ? 'relatorio-' + R.from + '-a-' + R.to + '.pdf' : 'fechamento-' + R.from + '.pdf');
}
const stockNow = () => products.flatMap(p => sizesOf(p).map(z => ({product_id: p.id, name: p.name, size: z, qty: avail(p.id, z)})));
async function runReport(btn, make) {
  const label = btn.innerHTML; btn.disabled = true; btn.textContent = 'Gerando…';
  try { await loadPdfLibs(); buildPdf(await make()); toast('PDF gerado.'); }
  catch (e) { console.error(e); toast(!window.jspdf || e instanceof Event ? 'Não deu para gerar o PDF: verifique a internet.' : (e && e.code ? errMsg(e) : 'Não deu para gerar o PDF neste aparelho.')); }
  btn.disabled = false; btn.innerHTML = label;
}
$('pdf').onclick = () => runReport($('pdf'), async () => { const d = $('day').value, snap = d !== today() && closing && Array.isArray(closing.stock);
  return {kind: 'dia', from: d, to: d, list: sales, closing, hist, stock: snap ? closing.stock : stockNow(), stockTitle: snap ? 'ESTOQUE NO FECHAMENTO' : 'ESTOQUE'}; });
{ const t = new Date(); $('rfrom').value = dayOf(new Date(t.getFullYear(), t.getMonth(), 1)); $('rto').value = today(); }
$('rpdf').onclick = () => { const from = $('rfrom').value, to = $('rto').value;
  if (!from || !to) return toast('Escolha as duas datas.'); if (from > to) return toast('A data inicial precisa ser antes da final.');
  runReport($('rpdf'), async () => ({kind: 'periodo', from, to, list: await api.rangeSales(from, to), stock: stockNow(), stockTitle: 'ESTOQUE ATUAL'})); };

/* =================== produtos =================== */
function renderProducts() {
  if (document.activeElement && document.activeElement.closest && document.activeElement.closest('#plist')) return;
  if (!admin) { $('plist').innerHTML = products.map(p => `<div class="pc" data-id="${esc(p.id)}">
    <div class="ph">${imgOk(p.image_url) ? `<img src="${esc(p.image_url)}" alt="Foto de ${esc(p.name)}" style="width:100%;height:100%;object-fit:contain">` : ''}</div>
    <div class="f"><b style="text-transform:uppercase;font-size:14px">${esc(p.name)}</b><span style="color:var(--mute)">${esc(brl(p.price))}</span></div>
    <div class="stin">${sizesOf(p).map(z => `<label>${sizeLabel(z) ? 'Estoque ' + esc(z) : 'Estoque'}<input name="st" data-z="${esc(z)}" inputmode="numeric" value="${avail(p.id, z)}"></label>`).join('')}</div>
    <div class="acts"><button data-a="save" class="sv">Salvar estoque</button></div>
    <div class="msg"></div></div>`).join('') || '<p class="empty">Nenhum produto.</p>'; return; }
  $('plist').innerHTML = products.map((p, i) => `<div class="pc" data-id="${esc(p.id)}">
    <div class="ph"><label class="file" title="Trocar foto">${imgOk(p.image_url) ? `<img src="${esc(p.image_url)}" alt="Foto de ${esc(p.name)}">` : 'Pôr foto'}<input type="file" accept="image/*"></label></div>
    <div class="f"><label>Nome<input name="name" value="${esc(p.name)}" maxlength="40"></label>
      <label>Preço (R$)<input name="price" inputmode="decimal" value="${esc(priceTxt(p.price))}"></label></div>
    <div class="stin">${sizesOf(p).map(z => `<label>${sizeLabel(z) ? 'Estoque ' + esc(z) : 'Estoque'}<input name="st" data-z="${esc(z)}" inputmode="numeric" value="${avail(p.id, z)}"></label>`).join('')}</div>
    <div class="acts"><button data-a="up" aria-label="Mover para antes" ${i ? '' : 'disabled'}>↑</button><button data-a="down" aria-label="Mover para depois" ${i < products.length - 1 ? '' : 'disabled'}>↓</button><button data-a="del" class="ghost">Excluir</button><button data-a="save" class="sv">Salvar</button></div>
    <div class="msg"></div></div>`).join('') || '<p class="empty">Nenhum produto.</p>';
}
const pmsg = (card, t) => { card.querySelector('.msg').textContent = t || ''; };
$('plist').addEventListener('focusout', () => setTimeout(() => { if (!document.activeElement || !document.activeElement.closest || !document.activeElement.closest('#plist')) renderProducts(); }, 400));
$('plist').onclick = async e => {
  const b = e.target.closest('button'); if (!b) return; const card = b.closest('.pc'), id = card.dataset.id, p = products.find(x => x.id === id); if (!p) return;
  if (b.dataset.a === 'save') {
    const nameEl = card.querySelector('[name=name]'), priceEl = card.querySelector('[name=price]');
    const name = nameEl ? nameEl.value.trim() : p.name, price = priceEl ? parsePrice(priceEl.value) : p.price;
    if (!name) return pmsg(card, 'Dê um nome ao produto.'); if (price === null) return pmsg(card, 'Preço inválido. Use por exemplo 109,90.');
    const sts = [...card.querySelectorAll('[name=st]')].map(i => ({z: i.dataset.z, q: parseInt(i.value, 10)}));
    if (sts.some(s => !(s.q >= 0))) return pmsg(card, 'Estoque precisa ser um número, 0 ou mais.');
    pmsg(card, 'Salvando…');
    try { if (name !== p.name || price !== p.price) await api.saveProduct(id, {name, price});
      for (const s of sts) if (s.q !== avail(id, s.z)) await api.setStock(id, s.z, s.q);
      pmsg(card, 'Salvo.'); b.blur(); await refresh(); } catch (err) { pmsg(card, errMsg(err)); }
  } else if (b.dataset.a === 'del') {
    dialog('Excluir "' + p.name + '"? Ele some do caixa; as vendas já feitas continuam nos fechamentos.', async () => { try { await api.saveProduct(id, {active: false}); await refresh(); } catch (err) { toast(errMsg(err)); } });
  } else {
    const i = products.indexOf(p), j = b.dataset.a === 'up' ? i - 1 : i + 1, o = products[j]; if (!o) return; b.blur();
    try { await api.saveProduct(id, {position: j}); await api.saveProduct(o.id, {position: i});
      for (const [k, q] of products.entries()) if (q.position !== k && q !== p && q !== o) await api.saveProduct(q.id, {position: k}); await refresh(); } catch (err) { toast(errMsg(err)); }
  }
};
async function shrink(file, max, q) {
  const url = URL.createObjectURL(file);
  try { const img = await new Promise((r, j) => { const i = new Image(); i.onload = () => r(i); i.onerror = j; i.src = url; });
    const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight)), w = Math.round(img.naturalWidth * s), h = Math.round(img.naturalHeight * s);
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.drawImage(img, 0, 0, w, h);
    return {blob: await new Promise(r => c.toBlob(r, 'image/jpeg', q)), data: c.toDataURL('image/jpeg', q)};
  } finally { URL.revokeObjectURL(url); }
}
$('plist').addEventListener('change', async e => {
  if (e.target.type !== 'file' || !e.target.files[0]) return; const card = e.target.closest('.pc'), id = card.dataset.id, f = e.target.files[0]; e.target.value = '';
  pmsg(card, 'Enviando foto…');
  try { const r = await shrink(f, api.demo ? 480 : 900, .82); const url = await api.upload(id, r.blob, r.data); await api.saveProduct(id, {image_url: url}); pmsg(card, 'Foto trocada.'); document.activeElement.blur(); await refresh(); }
  catch (err) { pmsg(card, err && err.message ? errMsg(err) : 'Não deu para usar essa imagem.'); }
});
$('addp').onclick = () => { $('newp').hidden = !$('newp').hidden; if (!$('newp').hidden) $('np-name').focus(); };
$('newp').onsubmit = async e => { e.preventDefault();
  const name = $('np-name').value.trim(), price = parsePrice($('np-price').value); if (!name || price === null) return toast('Preencha nome e preço.');
  const id = name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-' + Date.now().toString(36);
  try { await api.addProduct({id, name, category: '', price, image_url: '', has_sizes: $('np-sizes').checked, position: products.length}, $('np-sizes').checked ? SIZES : ['U']);
    $('newp').reset(); $('newp').hidden = true; await refresh(); toast('Produto criado. Agora ponha o estoque e a foto.'); } catch (err) { toast(errMsg(err)); } };
$('logout').onclick = async () => { await api.logout(); location.reload(); };

/* =================== início =================== */
async function refresh() {
  try { const c = await api.catalog(); products = c.products; stock = c.stock; status('');
    for (const k of Object.keys(cart)) { const [pid, z] = k.split('|'); if (!products.some(p => p.id === pid)) delete cart[k]; else if (cart[k] > avail(pid, z)) cart[k] = avail(pid, z); if (!cart[k]) delete cart[k]; }
    renderTiles(); renderProducts(); if (location.hash === '#fechamento') loadDay(); }
  catch (e) { status(errMsg(e)); }
}
// Login por nome de usuário: "maria" vira "maria@bm.example.com" (e-mail fictício, ninguém recebe nada).
const LOGIN_DOMAIN = CFG.LOGIN_DOMAIN || 'bm.example.com';
const loginEmail = v => { v = String(v || '').trim().toLowerCase(); return v.includes('@') ? v : v + '@' + LOGIN_DOMAIN; };
async function loadMe() { try { const [ss, st, ad] = await Promise.all([api.session(), api.staff(), api.isAdmin()]); staffMap = new Map(st.map(r => [String(r.email).toLowerCase(), r.nome])); me = ss ? ss.email : ''; admin = ad; } catch (e) {}
  $('who').textContent = me ? 'Vendendo como ' + sellerName(me) + (api.demo ? '' : ' ·') : '';
  $('chpw').hidden = $('chpw2').hidden = api.demo || !me;
  $('t-fechamento').hidden = !admin; $('t-produtos').textContent = admin ? 'Produtos' : 'Estoque';
  for (const id of ['addp', 'newp', 'phint']) if ($(id)) $(id).hidden = !admin || id === 'newp';
  renderProducts(); route();
  try { if (await api.mustChange()) askNewPassword(); } catch (e) {} }
let pwVoluntary = false;
function askNewPassword(voluntary) {
  pwVoluntary = !!voluntary;
  $('pwt').textContent = voluntary ? 'Mudar senha' : 'Crie sua senha';
  $('pwtxt').textContent = voluntary ? 'Escolha uma senha nova, com pelo menos 6 caracteres. Ela vale a partir do próximo login.' : 'É o seu primeiro acesso. Troque a senha inicial por uma só sua, com pelo menos 6 caracteres. Ela vale nos próximos logins.';
  $('pwout').textContent = voluntary ? 'Cancelar' : 'Sair';
  $('pwdwrap').hidden = false; $('pw1').value = ''; $('pw2').value = ''; $('pwerr').textContent = ''; $('pw1').focus();
}
$('pwd').onsubmit = async e => { e.preventDefault();
  const a = $('pw1').value, b = $('pw2').value, err = t => { $('pwerr').textContent = t; };
  if (a.length < 6) return err('A senha precisa ter pelo menos 6 caracteres.');
  if (/\s/.test(a)) return err('A senha não pode ter espaços.');
  if (a !== b) return err('As duas senhas não são iguais.');
  const btn = $('pwok'); btn.disabled = true; err('');
  try { await api.changePassword(a); $('pwdwrap').hidden = true; toast('Senha trocada. Use a nova senha nos próximos acessos.'); }
  catch (x) { const m = String(x && x.message || ''); err(/same|different/i.test(m) ? 'Escolha uma senha diferente da inicial.' : /weak|short|length/i.test(m) ? 'Senha fraca demais. Tente outra.' : errMsg(x)); }
  btn.disabled = false; };
$('pwout').onclick = async () => { if (pwVoluntary) { $('pwdwrap').hidden = true; return; } await api.logout(); location.reload(); };
$('chpw').onclick = () => askNewPassword(true); $('chpw2').onclick = () => askNewPassword(true);
function start() { ready = true; $('login').hidden = true; loadMe(); status('Carregando produtos…'); route(); refresh();
  setInterval(() => { if (!document.hidden && !busy && !(document.activeElement && document.activeElement.closest && document.activeElement.closest('#plist,#newp'))) refresh(); }, 20000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); }); }
function loadScript(src) { return new Promise((r, j) => { const s = document.createElement('script'); s.src = src; s.onload = r; s.onerror = j; document.head.appendChild(s); }); }

(async () => {
  $('store').textContent = CFG.STORE_NAME || 'Loja';
  route();
  if (!CFG.SUPABASE_URL || !CFG.SUPABASE_ANON_KEY) { api = demoApi(); $('demo').hidden = false; start(); return; }
  try { await loadScript('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.2/dist/umd/supabase.js'); }
  catch (e) { status('Não deu para carregar. Verifique a internet e recarregue a página.'); return; }
  api = supaApi(window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY));
  $('logout').hidden = false;
  if (await api.session()) return start();
  status(''); $('login').hidden = false; $('lemail').focus();
  $('login').onsubmit = async e => { e.preventDefault(); $('lerr').textContent = '';
    try { await api.login(loginEmail($('lemail').value), $('lpass').value); start(); }
    catch (err) { $('lerr').textContent = /invalid/i.test(err.message || '') ? 'E-mail ou senha errados.' : errMsg(err); } };
})();
}
