import React, { useState, useEffect, useCallback } from 'react';
import { toast } from 'react-toastify';
import { FiPlus, FiEdit2, FiTrash2, FiSearch, FiAlertTriangle, FiPackage, FiEye } from 'react-icons/fi';
import api from '../api';
import ProductDetailModal from '../components/ProductDetailModal';
import { computeSalePrice, resolveEffectiveMargin, isPriceBelowCost } from '../utils/pricing';
import { formatDT } from '../utils/format';

const EMPTY = {
  name: '', reference: '', description: '', price: '', purchase_price: '', supplier_name: '',
  margin_specific: '', price_is_manual: false, quantity: '', category_id: '', stock_alert_threshold: '10',
};

function Products({ user }) {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [marginsCfg, setMarginsCfg] = useState({ global: 0, categories: [] });
  const [meta, setMeta] = useState({ total: 0, page: 1, pages: 1 });
  const [search, setSearch] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const [filterLowStock, setFilterLowStock] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [detail, setDetail] = useState(null);
  const [form, setForm] = useState(EMPTY);

  const role = user?.role;
  const isAdmin = role === 'admin' || role === 'superadmin';
  const canManage = isAdmin || role === 'stock_manager';

  const fetchProducts = useCallback(async (page = 1) => {
    try {
      const params = { page, limit: 20 };
      if (search) params.search = search;
      if (filterCategory) params.category_id = filterCategory;
      if (filterLowStock) params.low_stock = 'true';
      const res = await api.get('/products', { params });
      setProducts(res.data.data);
      setMeta(res.data.meta);
    } catch (err) {
      toast.error('Erreur de chargement');
    }
  }, [search, filterCategory, filterLowStock]);

  const fetchMeta = async () => {
    try {
      const [cats, margins] = await Promise.all([
        api.get('/products/meta/categories'),
        api.get('/margins'),
      ]);
      setCategories(cats.data.data);
      setMarginsCfg(margins.data.data);
    } catch (err) { /* silent */ }
  };

  useEffect(() => { fetchProducts(); fetchMeta(); }, [fetchProducts]);

  const openAdd = () => { setEditing(null); setForm(EMPTY); setShowModal(true); };

  const openEdit = (p) => {
    setEditing(p);
    setForm({
      name: p.name, reference: p.reference || '', description: p.description || '',
      price: p.price, purchase_price: p.purchase_price ?? '', supplier_name: p.supplier_name || '',
      margin_specific: p.margin_specific ?? '', price_is_manual: !!Number(p.price_is_manual),
      quantity: p.quantity, category_id: p.category_id || '', stock_alert_threshold: p.stock_alert_threshold || 10,
    });
    setShowModal(true);
  };

  // Live computed price (F5)
  const categoryMargin = () => {
    const cat = marginsCfg.categories.find((c) => String(c.category_id) === String(form.category_id));
    return cat && cat.margin_rate != null ? cat.margin_rate : null;
  };
  const effectiveMargin = resolveEffectiveMargin({
    productMargin: form.margin_specific,
    categoryMargin: categoryMargin(),
    globalMargin: marginsCfg.global,
  });
  const computedPrice = computeSalePrice(form.purchase_price || 0, effectiveMargin);
  const manualBelowCost = form.price_is_manual && isPriceBelowCost(form.price || 0, form.purchase_price || 0);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const payload = {
      ...form,
      price: form.price_is_manual ? Number(form.price) : computedPrice,
      margin_specific: form.margin_specific === '' ? null : Number(form.margin_specific),
    };
    try {
      if (editing) {
        await api.put(`/products/${editing.id}`, payload);
        toast.success('Produit modifie');
      } else {
        await api.post('/products', payload);
        toast.success('Produit ajoute');
      }
      setShowModal(false);
      fetchProducts(meta.page);
    } catch (err) {
      const msg = err.response?.data?.errors?.[0]?.msg || err.response?.data?.message || 'Erreur';
      toast.error(msg);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Supprimer ce produit ?')) return;
    try {
      await api.delete(`/products/${id}`);
      toast.success('Produit supprime');
      fetchProducts();
    } catch (err) {
      toast.error('Erreur');
    }
  };

  return (
    <div>
      <div className="page-header">
        <h1>Produits / Pieces</h1>
        {canManage && <button className="btn btn-primary" onClick={openAdd}><FiPlus /> Ajouter</button>}
      </div>

      <div className="table-container">
        <div className="table-toolbar">
          <div style={{ position: 'relative', flex: 1 }}>
            <FiSearch style={{ position: 'absolute', left: 10, top: 10, color: 'var(--text-light)' }} />
            <input placeholder="Rechercher (nom, reference)..." value={search} onChange={(e) => setSearch(e.target.value)} style={{ paddingLeft: 34, width: '100%' }} />
          </div>
          <select value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)}>
            <option value="">Toutes categories</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, cursor: 'pointer' }}>
            <input type="checkbox" checked={filterLowStock} onChange={(e) => setFilterLowStock(e.target.checked)} />
            Stock faible
          </label>
        </div>

        {products.length === 0 ? (
          <div className="empty-state"><div className="empty-icon"><FiPackage /></div>Aucun produit trouve</div>
        ) : (
          <>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Ref.</th><th>Nom</th><th>Categorie</th><th>Prix achat</th><th>Prix vente</th><th>Stock</th><th>Statut</th><th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {products.map((p) => (
                  <tr key={p.id}>
                    <td>{p.reference || '—'}</td>
                    <td><strong>{p.name}</strong></td>
                    <td>{p.category_name || '—'}</td>
                    <td>{formatDT(p.purchase_price)}</td>
                    <td>
                      {formatDT(p.price)}
                      {Number(p.price_is_manual) === 1 && <span className="badge badge-pending" style={{ marginLeft: 6 }}>Manuel</span>}
                    </td>
                    <td>{p.quantity}</td>
                    <td>
                      {p.quantity <= p.stock_alert_threshold
                        ? <span className="badge badge-low"><FiAlertTriangle /> Faible</span>
                        : <span className="badge badge-ok">OK</span>}
                    </td>
                    <td>
                      <button className="btn btn-sm btn-ghost" onClick={() => setDetail(p)} title="Details"><FiEye /></button>
                      {canManage && <button className="btn btn-sm btn-warning" onClick={() => openEdit(p)}><FiEdit2 /></button>}
                      {isAdmin && <button className="btn btn-sm btn-danger" onClick={() => handleDelete(p.id)}><FiTrash2 /></button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {meta.pages > 1 && (
              <div className="pagination">
                <button disabled={meta.page <= 1} onClick={() => fetchProducts(meta.page - 1)}>Prec</button>
                <span>Page {meta.page} / {meta.pages}</span>
                <button disabled={meta.page >= meta.pages} onClick={() => fetchProducts(meta.page + 1)}>Suiv</button>
              </div>
            )}
          </>
        )}
      </div>

      {detail && <ProductDetailModal product={detail} canEdit={canManage} onClose={() => setDetail(null)} />}

      {showModal && (
        <div className="modal-overlay">
          <div className="modal" style={{ width: 620, maxWidth: '95%' }}>
            <div className="modal-header">
              <h3>{editing ? 'Modifier Produit' : 'Nouveau Produit'}</h3>
              <button className="modal-close" onClick={() => setShowModal(false)}>X</button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="modal-body">
                <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 12 }}>
                  <div className="form-group">
                    <label>Nom *</label>
                    <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
                  </div>
                  <div className="form-group">
                    <label>Reference</label>
                    <input value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} />
                  </div>
                </div>
                <div className="form-group">
                  <label>Description</label>
                  <textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <div className="form-group">
                    <label>Prix d'achat (DT)</label>
                    <input type="number" step="0.01" min="0" value={form.purchase_price} onChange={(e) => setForm({ ...form, purchase_price: e.target.value })} />
                  </div>
                  <div className="form-group">
                    <label>Fournisseur</label>
                    <input value={form.supplier_name} onChange={(e) => setForm({ ...form, supplier_name: e.target.value })} />
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <div className="form-group">
                    <label>Marge specifique (%)</label>
                    <input type="number" step="0.1" min="0" placeholder={`Defaut: ${effectiveMargin}%`} value={form.margin_specific} onChange={(e) => setForm({ ...form, margin_specific: e.target.value })} />
                  </div>
                  <div className="form-group">
                    <label>Categorie</label>
                    <select value={form.category_id} onChange={(e) => setForm({ ...form, category_id: e.target.value })}>
                      <option value="">— Aucune —</option>
                      {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  </div>
                </div>

                <div style={{ background: 'var(--bg)', borderRadius: 'var(--radius)', padding: 12, marginBottom: 12 }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, cursor: 'pointer' }}>
                    <input type="checkbox" checked={form.price_is_manual} onChange={(e) => setForm({ ...form, price_is_manual: e.target.checked })} />
                    Forcer un prix de vente manuel (override)
                  </label>
                  {form.price_is_manual ? (
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label>Prix de vente manuel (DT)</label>
                      <input type="number" step="0.01" min="0" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} required />
                      {manualBelowCost && (
                        <div className="form-error"><FiAlertTriangle /> Prix de vente inferieur au prix d'achat !</div>
                      )}
                    </div>
                  ) : (
                    <div style={{ fontSize: 14 }}>
                      Prix de vente calcule (marge {effectiveMargin}%) : <strong style={{ color: 'var(--primary)' }}>{formatDT(computedPrice)}</strong>
                    </div>
                  )}
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <div className="form-group">
                    <label>Quantite *</label>
                    <input type="number" min="0" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} required />
                  </div>
                  <div className="form-group">
                    <label>Seuil d'alerte</label>
                    <input type="number" min="0" value={form.stock_alert_threshold} onChange={(e) => setForm({ ...form, stock_alert_threshold: e.target.value })} />
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-ghost" onClick={() => setShowModal(false)}>Annuler</button>
                <button type="submit" className="btn btn-primary">{editing ? 'Modifier' : 'Ajouter'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default Products;
