const SUPABASE_URL = 'https://usghbmjlfeemvlpcznfe.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_7AjKylI8rfhJRctGVrVVCQ_11_H-5mb';

const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const authSection = document.getElementById('auth-section');
const appSection = document.getElementById('app-section');
const authMsg = document.getElementById('auth-msg');

document.getElementById('auth-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = document.getElementById('email').value;
  const password = document.getElementById('password').value;
  const { error } = await db.auth.signInWithPassword({ email, password });
  authMsg.textContent = error ? error.message : '';
});

document.getElementById('btn-signup').addEventListener('click', async () => {
  const email = document.getElementById('email').value;
  const password = document.getElementById('password').value;
  const { error } = await db.auth.signUp({ email, password });
  authMsg.textContent = error ? error.message : 'Cuenta creada. Revisa tu correo o inicia sesión.';
});

document.getElementById('btn-logout').addEventListener('click', () => db.auth.signOut());

db.auth.onAuthStateChange((_event, session) => {
  if (session?.user) {
    authSection.classList.add('hidden');
    appSection.classList.remove('hidden');
    document.getElementById('user-label').textContent = session.user.email;
    loadAll();
  } else {
    authSection.classList.remove('hidden');
    appSection.classList.add('hidden');
  }
});

async function loadAll() {
  await loadProducts();
  await loadRiskDashboard();
}

async function loadProducts() {
  const { data, error } = await db.from('products').select('id, sku, name').order('name');
  if (error) return console.error(error);

  const select = document.getElementById('b-product');
  select.innerHTML = '<option value="">Selecciona un producto...</option>';
  data.forEach(p => {
    const opt = document.createElement('option');
    opt.value = p.id;
    opt.textContent = `${p.sku} — ${p.name}`;
    select.appendChild(opt);
  });
}

function getBadgeAndAction(row) {
  switch (row.risk_level) {
    case 'EXPIRED':
      return {
        badge: '<span class="px-2.5 py-1 rounded-full bg-stocklyOrange text-white text-xs font-semibold">Vencido</span>',
        action: 'Retirar de exhibición ya'
      };
    case 'CRITICAL':
      return {
        badge: '<span class="px-2.5 py-1 rounded-full bg-stocklyOrange/20 text-stocklyOrange border border-stocklyOrange/40 text-xs font-semibold">Crítico</span>',
        action: 'Descuento urgente o combo'
      };
    case 'WARNING':
      return {
        badge: '<span class="px-2.5 py-1 rounded-full bg-stocklyCyan/20 text-stocklyNavy border border-stocklyCyan/40 text-xs font-semibold">Alerta FEFO</span>',
        action: 'Poner al frente y promover'
      };
    case 'EARLY_RISK':
      return {
        badge: '<span class="px-2.5 py-1 rounded-full bg-stocklyNavy/10 text-stocklyNavy text-xs font-semibold">Baja rotación</span>',
        action: 'Vigilar ritmo de venta'
      };
    default:
      return {
        badge: '<span class="px-2.5 py-1 rounded-full bg-stocklyGreen/15 text-stocklyGreen text-xs font-semibold">Saludable</span>',
        action: 'Operación normal'
      };
  }
}

async function loadRiskDashboard() {
  const { data, error } = await db.from('v_batch_risk').select('*');
  if (error) return console.error(error);

  let criticalCount = 0;
  let warningCount = 0;
  let totalLoss = 0;

  const tbody = document.getElementById('risk-table-body');
  tbody.innerHTML = '';

  data.forEach(row => {
    if (row.risk_level === 'EXPIRED' || row.risk_level === 'CRITICAL') criticalCount++;
    if (row.risk_level === 'WARNING' || row.risk_level === 'EARLY_RISK') warningCount++;
    totalLoss += Number(row.projected_loss_usd || 0);

    const { badge, action } = getBadgeAndAction(row);
    const tr = document.createElement('tr');
    tr.className = 'hover:bg-slate-50/80';
    tr.innerHTML = `
      <td class="py-3 pr-3">${badge}</td>
      <td class="py-3 px-3">
        <div class="font-semibold text-stocklyNavy">${row.product_name}</div>
        <div class="text-xs text-slate-500">${row.sku} · Lote ${row.batch_code}</div>
      </td>
      <td class="py-3 px-3">
        <div class="font-medium">${row.expiration_date}</div>
        <div class="text-xs text-slate-500">${row.days_remaining} días</div>
      </td>
      <td class="py-3 px-3 font-bold text-stocklyNavy">${row.quantity_available}</td>
      <td class="py-3 px-3 text-slate-600">${row.avg_daily_sales}/día</td>
      <td class="py-3 px-3 font-semibold text-stocklyOrange">${row.projected_unsold_qty} u ($${row.projected_loss_usd})</td>
      <td class="py-3 px-3 text-xs text-slate-600">${action}</td>
      <td class="py-3 pl-3 text-right">
        <button onclick="sellOne('${row.batch_id}')"
          class="px-3 py-1.5 bg-stocklyGreen hover:opacity-95 text-white rounded-lg text-xs font-semibold transition">
          -1 Venta
        </button>
      </td>
    `;
    tbody.appendChild(tr);
  });

  document.getElementById('kpi-batches').textContent = data.length;
  document.getElementById('kpi-critical').textContent = criticalCount;
  document.getElementById('kpi-warning').textContent = warningCount;
  document.getElementById('kpi-loss').textContent = `$${totalLoss.toFixed(2)}`;
}

document.getElementById('product-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const payload = {
    sku: document.getElementById('p-sku').value.trim(),
    name: document.getElementById('p-name').value.trim(),
    category: document.getElementById('p-category').value.trim() || 'General',
    default_warn_days: Number(document.getElementById('p-warn').value),
    default_crit_days: Number(document.getElementById('p-crit').value)
  };
  const { error } = await db.from('products').insert(payload);
  if (error) return alert('Error: ' + error.message);
  e.target.reset();
  loadProducts();
});

document.getElementById('batch-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const payload = {
    product_id: document.getElementById('b-product').value,
    batch_code: document.getElementById('b-code').value.trim(),
    quantity_available: Number(document.getElementById('b-qty').value),
    unit_cost: Number(document.getElementById('b-cost').value),
    expiration_date: document.getElementById('b-exp').value
  };
  const { data, error } = await db.from('batches').insert(payload).select().single();
  if (error) return alert('Error: ' + error.message);

  await db.from('stock_movements').insert({
    batch_id: data.id,
    movement_type: 'in',
    quantity: payload.quantity_available
  });

  e.target.reset();
  loadRiskDashboard();
});

window.sellOne = async (batchId) => {
  const { error } = await db.rpc('register_stock_exit', {
    p_batch_id: batchId,
    p_quantity: 1,
    p_type: 'out_sale'
  });
  if (error) return alert(error.message);
  loadRiskDashboard();
};

document.getElementById('btn-refresh').addEventListener('click', loadRiskDashboard);