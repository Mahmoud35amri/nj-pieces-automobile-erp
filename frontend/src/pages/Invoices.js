import React, { useState, useEffect, useCallback } from 'react';
import { toast } from 'react-toastify';
import { FiPlus, FiEye, FiTrash2, FiCheck, FiX, FiFileText, FiDownload } from 'react-icons/fi';
import api from '../api';
import { formatDT, formatDate } from '../utils/format';
import { generateInvoicePdf } from '../utils/pdf/invoicePdf';

const STATUS_FR = { pending: 'En attente', paid: 'Payee', cancelled: 'Annulee' };
const EMPTY_ITEM = { product_id: '', quantity: 1, price: 0, discount: 0 };

const computeTotals = (items, tvaRate) => {
  let subtotal = 0; let discountTotal = 0;
  items.forEach((it) => {
    const gross = Number(it.price) * Number(it.quantity);
    const d = gross * (Number(it.discount) || 0) / 100;
    subtotal += gross - d;
    discountTotal += d;
  });
  const tvaAmount = subtotal * (Number(tvaRate) || 0) / 100;
  return { subtotal, discountTotal, tvaAmount, total: subtotal + tvaAmount };
};

function Invoices({ user }) {
  const [invoices, setInvoices] = useState([]);
  const [clients, setClients] = useState([]);
  const [products, setProducts] = useState([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, pages: 1 });
  const [filterStatus, setFilterStatus] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [showDetail, setShowDetail] = useState(null);
  const [form, setForm] = useState({
    client_id: '', tva_rate: 19, payment_method: '', notes: '', conditions: '',
    items: [{ ...EMPTY_ITEM }],
  });

  const isAdmin = user?.role === 'admin' || user?.role === 'superadmin';
  const isSuperAdmin = user?.role === 'superadmin';

  const fetchData = useCallback(async (page = 1) => {
    try {
      const params = { page, limit: 20 };
      if (filterStatus) params.status = filterStatus;
      const [inv, cli, prod] = await Promise.all([
        api.get('/invoices', { params }),
        api.get('/clients', { params: { limit: 100 } }),
        api.get('/products', { params: { limit: 200 } }),
      ]);
      setInvoices(inv.data.data);
      setMeta(inv.data.meta);
      setClients(cli.data.data);
      setProducts(prod.data.data);
    } catch (err) {
      toast.error('Erreur de chargement');
    }
  }, [filterStatus]);

  useEffect(() => { fetchData(); }, [fetchData]);
  useEffect(() => {
    api.get('/company').then((r) => {
      setForm((f) => ({
        ...f,
        payment_method: r.data.data.default_payment_method || '',
        conditions: r.data.data.footer_conditions || '',
      }));
    }).catch(() => {});
  }, []);

  const addItem = () => setForm({ ...form, items: [...form.items, { ...EMPTY_ITEM }] });

  const updateItem = (index, field, value) => {
    const items = form.items.map((item, i) => {
      if (i !== index) return item;
      const updated = { ...item, [field]: value };
      if (field === 'product_id') {
        const product = products.find((p) => p.id === Number(value));
        if (product) updated.price = product.price;
      }
      return updated;
    });
    setForm({ ...form, items });
  };

  const removeItem = (index) => setForm({ ...form, items: form.items.filter((_, i) => i !== index) });

  const totals = computeTotals(form.items, form.tva_rate);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await api.post('/invoices', {
        client_id: Number(form.client_id),
        tva_rate: Number(form.tva_rate),
        notes: form.notes,
        conditions: form.conditions,
        payment_method: form.payment_method,
        items: form.items.map((item) => ({
          product_id: Number(item.product_id),
          quantity: Number(item.quantity),
          price: Number(item.price),
          discount: Number(item.discount) || 0,
        })),
      });
      toast.success('Facture creee');
      setShowModal(false);
      setForm((f) => ({ ...f, client_id: '', items: [{ ...EMPTY_ITEM }] }));
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.errors?.[0]?.msg || 'Erreur');
    }
  };

  const viewDetail = async (id) => {
    try {
      const res = await api.get(`/invoices/${id}`);
      setShowDetail(res.data.data);
    } catch (err) { toast.error('Erreur'); }
  };

  const updateStatus = async (id, status) => {
    try {
      await api.put(`/invoices/${id}/status`, { status });
      toast.success(`Statut mis a jour: ${STATUS_FR[status]}`);
      fetchData();
      if (showDetail) viewDetail(id);
    } catch (err) { toast.error('Erreur'); }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Supprimer cette facture ?')) return;
    try {
      await api.delete(`/invoices/${id}`);
      toast.success('Facture supprimee');
      fetchData();
    } catch (err) { toast.error('Erreur'); }
  };

  const exportPdf = async () => {
    if (!showDetail) return;
    try {
      await generateInvoicePdf(showDetail);
    } catch (err) {
      toast.error('Erreur PDF');
    }
  };

  return (
    <div>
      <div className="page-header">
        <h1>Factures</h1>
        <button className="btn btn-primary" onClick={() => setShowModal(true)}><FiPlus /> Nouvelle Facture</button>
      </div>

      <div className="table-container">
        <div className="table-toolbar">
          <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
            <option value="">Tous les statuts</option>
            <option value="pending">En attente</option>
            <option value="paid">Payee</option>
            <option value="cancelled">Annulee</option>
          </select>
        </div>

        {invoices.length === 0 ? (
          <div className="empty-state"><div className="empty-icon"><FiFileText /></div>Aucune facture</div>
        ) : (
          <>
            <table className="data-table">
              <thead><tr><th>N Facture</th><th>Client</th><th>Total TTC</th><th>Statut</th><th>Date</th><th>Actions</th></tr></thead>
              <tbody>
                {invoices.map((inv) => (
                  <tr key={inv.id}>
                    <td><strong>{inv.invoice_number}</strong></td>
                    <td>{inv.client_name || '—'}</td>
                    <td>{formatDT(inv.total)}</td>
                    <td><span className={`badge badge-${inv.status}`}>{STATUS_FR[inv.status]}</span></td>
                    <td>{formatDate(inv.created_at)}</td>
                    <td>
                      <button className="btn btn-sm btn-ghost" onClick={() => viewDetail(inv.id)}><FiEye /></button>
                      {isAdmin && inv.status === 'pending' && (
                        <>
                          <button className="btn btn-sm btn-success" onClick={() => updateStatus(inv.id, 'paid')} title="Marquer payee"><FiCheck /></button>
                          <button className="btn btn-sm btn-danger" onClick={() => updateStatus(inv.id, 'cancelled')} title="Annuler"><FiX /></button>
                        </>
                      )}
                      {isSuperAdmin && <button className="btn btn-sm btn-danger" onClick={() => handleDelete(inv.id)}><FiTrash2 /></button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {meta.pages > 1 && (
              <div className="pagination">
                <button disabled={meta.page <= 1} onClick={() => fetchData(meta.page - 1)}>Prec</button>
                <span>Page {meta.page} / {meta.pages}</span>
                <button disabled={meta.page >= meta.pages} onClick={() => fetchData(meta.page + 1)}>Suiv</button>
              </div>
            )}
          </>
        )}
      </div>

      {/* Create Invoice Modal */}
      {showModal && (
        <div className="modal-overlay">
          <div className="modal" style={{ width: 720, maxWidth: '95%' }}>
            <div className="modal-header">
              <h3>Nouvelle Facture</h3>
              <button className="modal-close" onClick={() => setShowModal(false)}>X</button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="modal-body">
                <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 12 }}>
                  <div className="form-group">
                    <label>Client *</label>
                    <select value={form.client_id} onChange={(e) => setForm({ ...form, client_id: e.target.value })} required>
                      <option value="">-- Choisir --</option>
                      {clients.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.client_type})</option>)}
                    </select>
                  </div>
                  <div className="form-group">
                    <label>TVA (%)</label>
                    <input type="number" step="0.1" min="0" value={form.tva_rate} onChange={(e) => setForm({ ...form, tva_rate: e.target.value })} />
                  </div>
                </div>

                <label style={{ fontWeight: 600, fontSize: 13 }}>Articles</label>
                <div className="invoice-items">
                  <div className="invoice-item-row" style={{ fontSize: 11, color: 'var(--text-light)', fontWeight: 600 }}>
                    <span style={{ flex: 2 }}>Produit</span>
                    <span style={{ flex: 1 }}>Qte</span>
                    <span style={{ flex: 1 }}>P.U.</span>
                    <span style={{ flex: 1 }}>Remise %</span>
                    <span style={{ width: 30 }} />
                  </div>
                  {form.items.map((item, index) => (
                    <div key={index} className="invoice-item-row">
                      <select value={item.product_id} onChange={(e) => updateItem(index, 'product_id', e.target.value)} required>
                        <option value="">-- Produit --</option>
                        {products.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.quantity} en stock)</option>)}
                      </select>
                      <input type="number" min="1" value={item.quantity} onChange={(e) => updateItem(index, 'quantity', e.target.value)} placeholder="Qte" />
                      <input type="number" step="0.01" value={item.price} onChange={(e) => updateItem(index, 'price', e.target.value)} placeholder="Prix" />
                      <input type="number" step="0.1" min="0" value={item.discount} onChange={(e) => updateItem(index, 'discount', e.target.value)} placeholder="%" />
                      {form.items.length > 1 && <button type="button" className="btn btn-sm btn-danger" onClick={() => removeItem(index)}>X</button>}
                    </div>
                  ))}
                  <button type="button" className="btn btn-sm btn-success" onClick={addItem} style={{ marginTop: 6 }}><FiPlus /> Article</button>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginTop: 12 }}>
                  <div className="form-group">
                    <label>Mode de paiement</label>
                    <input value={form.payment_method} onChange={(e) => setForm({ ...form, payment_method: e.target.value })} />
                  </div>
                  <div className="form-group">
                    <label>Notes</label>
                    <input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
                  </div>
                </div>

                {/* Live totals */}
                <div style={{ marginTop: 8, padding: 12, background: 'var(--bg)', borderRadius: 'var(--radius)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}><span>Sous-total HT</span><span>{formatDT(totals.subtotal)}</span></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}><span>Remise totale</span><span>{formatDT(totals.discountTotal)}</span></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}><span>TVA ({form.tva_rate}%)</span><span>{formatDT(totals.tvaAmount)}</span></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, fontSize: 16, marginTop: 6 }}><span>Total TTC</span><span>{formatDT(totals.total)}</span></div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-ghost" onClick={() => setShowModal(false)}>Annuler</button>
                <button type="submit" className="btn btn-primary">Creer la facture</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Invoice Detail Modal */}
      {showDetail && (
        <div className="modal-overlay">
          <div className="modal" style={{ width: 680, maxWidth: '95%' }}>
            <div className="modal-header">
              <h3>Facture {showDetail.invoice_number}</h3>
              <button className="modal-close" onClick={() => setShowDetail(null)}>X</button>
            </div>
            <div className="modal-body">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 16 }}>
                <div>
                  <p style={{ fontSize: 12, color: 'var(--text-light)' }}>Client</p>
                  <p><strong>{showDetail.client_name || '—'}</strong> {showDetail.client_type && <span className="badge badge-admin">{showDetail.client_type}</span>}</p>
                  <p style={{ fontSize: 13 }}>{showDetail.client_phone}</p>
                  <p style={{ fontSize: 13 }}>{showDetail.client_address}</p>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <p style={{ fontSize: 12, color: 'var(--text-light)' }}>Date</p>
                  <p>{formatDate(showDetail.created_at)}</p>
                  <p style={{ marginTop: 8 }}><span className={`badge badge-${showDetail.status}`}>{STATUS_FR[showDetail.status]}</span></p>
                </div>
              </div>

              {showDetail.items && (
                <table className="data-table">
                  <thead><tr><th>Ref.</th><th>Produit</th><th>Compatibilite</th><th>Qte</th><th>P.U.</th><th>Rem.</th><th>Total HT</th></tr></thead>
                  <tbody>
                    {showDetail.items.map((item, i) => {
                      const gross = Number(item.price) * Number(item.quantity);
                      const lineTotal = gross - gross * (Number(item.discount) || 0) / 100;
                      return (
                        <tr key={i}>
                          <td>{item.product_reference || '—'}</td>
                          <td>{item.product_name || '—'}</td>
                          <td style={{ fontSize: 11 }}>{item.compatibility || '—'}</td>
                          <td>{item.quantity}</td>
                          <td>{formatDT(item.price)}</td>
                          <td>{Number(item.discount) || 0}%</td>
                          <td><strong>{formatDT(lineTotal)}</strong></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}

              <div style={{ marginLeft: 'auto', marginTop: 16, maxWidth: 280 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}><span>Sous-total HT</span><span>{formatDT(showDetail.subtotal)}</span></div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}><span>Remise totale</span><span>{formatDT(showDetail.discount_total)}</span></div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}><span>TVA ({Number(showDetail.tva_rate || 0)}%)</span><span>{formatDT(showDetail.tva_amount)}</span></div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, fontSize: 18, marginTop: 6 }}><span>Total TTC</span><span>{formatDT(showDetail.total)}</span></div>
              </div>
            </div>
            <div className="modal-footer">
              {isAdmin && showDetail.status === 'pending' && (
                <>
                  <button className="btn btn-success" onClick={() => updateStatus(showDetail.id, 'paid')}><FiCheck /> Marquer Payee</button>
                  <button className="btn btn-danger" onClick={() => updateStatus(showDetail.id, 'cancelled')}><FiX /> Annuler</button>
                </>
              )}
              <button className="btn btn-primary" onClick={exportPdf}><FiDownload /> Exporter PDF</button>
              <button className="btn btn-ghost" onClick={() => setShowDetail(null)}>Fermer</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Invoices;
