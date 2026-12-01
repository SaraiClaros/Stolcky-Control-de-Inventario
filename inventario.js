const SUPABASE_URL = 'https://usghbmjlfeemvlpcznfe.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_7AjKylI8rfhJRctGVrVVCQ_11_H-5mb';

const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

let allRows = [];

db.auth.onAuthStateChange((_event, session) => {
  if (!session?.user) {
    window.location.href = 'index.html';
    return;
  }
  document.getElementById('inv-app').classList.remove('hidden');
  document.getElementById('inv-user-label').textContent = session.user.email;
  loadInventory();
});

document.getElementById('inv-logout').addEventListener('click', async () => {
  await db.auth.signOut();
  window.location.href = 'index.html';
});

async function loadInventory() {
  const { data, error } = await db
    .from('batches')
    .select(`
      id,
      batch_code,
      quantity_available,
      unit_cost,
      expiration_date,
      products (
        id,
        sku,
        name,
        category
      )
    `)
    .order('expiration_date', { ascending: true });

  if (error) {
    alert('Error cargando inventario: ' + error.message);
    return;
  }

  allRows = (data || []).map(b => ({
    batch_id: b.id,
    product_id: b.products?.id,
    category: b.products?.category || 'General',
    sku: b.products?.sku || '-',
    name: b.products?.name || 'Sin nombre',
    batch_code: b.batch_code,
    expiration_date: b.expiration_date,
    quantity: Number(b.quantity_available || 0),
    unit_cost: Number(b.unit_cost || 0)
  }));

  renderCategoryTotals(allRows);
  renderTable(filterRows(document.getElementById('search-input').value));
}

function renderCategoryTotals(rows) {
  const grid = document.getElementById('category-totals-grid');
  grid.innerHTML = '';

  const totalsByCat = {};
  let grandTotal = 0;

  rows.forEach(r => {
    grandTotal += r.quantity;
    if (!totalsByCat[r.category]) {
      totalsByCat[r.category] = { qty: 0, items: 0 };
    }
    totalsByCat[r.category].qty += r.quantity;
    totalsByCat[r.category].items += 1;
  });

  document.getElementById('grand-total-badge').textContent = `Total general: ${grandTotal}`;

  const sortedCategories = Object.keys(totalsByCat).sort((a, b) => a.localeCompare(b));
  if (sortedCategories.length === 0) {
    grid.innerHTML = '<p class="text-xs text-slate-500 col-span-full">Aún no hay lotes registrados.</p>';
    return;
  }

  sortedCategories.forEach(cat => {
    const info = totalsByCat[cat];
    const card = document.createElement('div');
    card.className = 'p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 flex justify-between items-center';
    card.innerHTML = `
      <div>
        <div class="text-xs font-bold uppercase text-stocklyNavy">${cat}</div>
        <div class="text-[11px] text-slate-500">${info.items} lote(s)</div>
      </div>
      <div class="text-xl font-bold text-stocklyGreen">${info.qty}</div>
    `;
    grid.appendChild(card);
  });
}

function filterRows(term) {
  const q = (term || '').trim().toLowerCase();
  if (!q) return allRows;
  return allRows.filter(r =>
    r.name.toLowerCase().includes(q) ||
    r.sku.toLowerCase().includes(q) ||
    r.category.toLowerCase().includes(q) ||
    r.batch_code.toLowerCase().includes(q)
  );
}

function renderTable(rows) {
  const tbody = document.getElementById('inventory-tbody');
  tbody.innerHTML = '';

  rows.forEach(r => {
    const tr = document.createElement('tr');
    tr.className = 'hover:bg-slate-50';
    tr.innerHTML = `
      <td class="py-3 px-3">
        <span class="px-2.5 py-1 rounded-full text-xs font-semibold bg-stocklyCyan/15 text-stocklyNavy">${r.category}</span>
      </td>
      <td class="py-3 px-3 font-mono text-xs">${r.sku}</td>
      <td class="py-3 px-3 font-semibold text-stocklyNavy">${r.name}</td>
      <td class="py-3 px-3 text-slate-600">${r.batch_code}</td>
      <td class="py-3 px-3">${r.expiration_date}</td>
      <td class="py-3 px-3 font-bold text-stocklyNavy">${r.quantity}</td>
      <td class="py-3 px-3 text-slate-600">$${r.unit_cost.toFixed(2)}</td>
      <td class="py-3 px-3 text-right space-x-1.5 whitespace-nowrap">
        <button onclick="openEdit('${r.batch_id}')"
          class="px-2.5 py-1 text-xs font-semibold rounded-lg border border-stocklyNavy text-stocklyNavy hover:bg-slate-100">
          Editar
        </button>
        <button onclick="deleteBatch('${r.batch_id}')"
          class="px-2.5 py-1 text-xs font-semibold rounded-lg bg-stocklyOrange text-white hover:opacity-90">
          Eliminar
        </button>
      </td>
    `;
    tbody.appendChild(tr);
  });
}

window.openEdit = (batchId) => {
  const row = allRows.find(x => x.batch_id === batchId);
  if (!row) return;
  document.getElementById('edit-batch-id').value = row.batch_id;
  document.getElementById('edit-product-id').value = row.product_id;
  document.getElementById('edit-category').value = row.category;
  document.getElementById('edit-name').value = row.name;
  document.getElementById('edit-batch-code').value = row.batch_code;
  document.getElementById('edit-qty').value = row.quantity;
  document.getElementById('edit-cost').value = row.unit_cost;
  document.getElementById('edit-exp').value = row.expiration_date;
  document.getElementById('edit-modal').classList.remove('hidden');
};

document.getElementById('btn-cancel-edit').addEventListener('click', () => {
  document.getElementById('edit-modal').classList.add('hidden');
});

document.getElementById('edit-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const batchId = document.getElementById('edit-batch-id').value;
  const productId = document.getElementById('edit-product-id').value;

  const { error: prodErr } = await db
    .from('products')
    .update({
      category: document.getElementById('edit-category').value.trim(),
      name: document.getElementById('edit-name').value.trim()
    })
    .eq('id', productId);

  if (prodErr) return alert('Error actualizando producto: ' + prodErr.message);

  const { error: batchErr } = await db
    .from('batches')
    .update({
      batch_code: document.getElementById('edit-batch-code').value.trim(),
      quantity_available: Number(document.getElementById('edit-qty').value),
      unit_cost: Number(document.getElementById('edit-cost').value),
      expiration_date: document.getElementById('edit-exp').value
    })
    .eq('id', batchId);

  if (batchErr) return alert('Error actualizando lote: ' + batchErr.message);

  document.getElementById('edit-modal').classList.add('hidden');
  loadInventory();
});

window.deleteBatch = async (batchId) => {
  if (!confirm('¿Seguro que deseas eliminar este lote?')) return;
  const { error } = await db.from('batches').delete().eq('id', batchId);
  if (error) return alert('Error al eliminar: ' + error.message);
  loadInventory();
};

document.getElementById('search-input').addEventListener('input', (e) => {
  renderTable(filterRows(e.target.value));
});

document.getElementById('btn-reload-inv').addEventListener('click', loadInventory);