import React, { useState, useEffect, useCallback } from 'react';
import { toast } from 'react-toastify';
import { FiPlus, FiEdit2, FiTrash2, FiSearch, FiEye, FiUsers, FiDownload } from 'react-icons/fi';
import api from '../api';
import { formatDT, formatDate } from '../utils/format';
import { generateClientPdf } from '../utils/pdf/clientPdf';

const EMPTY = {
  name: '', email: '', phone: '', address: '', notes: '',
  client_type: 'Standard', discount_rate: '0', cin_mf: '', join_date: '', birthday: '',
};

const TYPE_BADGE = { Standard: 'badge-user', Fidele: 'badge-admin', VIP: 'badge-superadmin' };

function Clients({ user }) {
  const [clients, setClients] = useState([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, pages: 1 });
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [showDetail, setShowDetail] = useState(null);
  const [company, setCompany] = useState(null);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);

  const isAdmin = user?.role === 'admin' || user?.role === 'superadmin';

  const fetchClients = useCallback(async (page = 1) => {
    try {
      const params = { page, limit: 20 };
      if (search) params.search = search;
      if (filterType) params.type = filterType;
      const res = await api.get('/clients', { params });
      setClients(res.data.data);
      setMeta(res.data.meta);
    } catch (err) {
      toast.error('Erreur de chargement');
    }
  }, [search, filterType]);

  useEffect(() => { fetchClients(); }, [fetchClients]);
  useEffect(() => { api.get('/company').then((r) => setCompany(r.data.data)).catch(() => {}); }, []);

  const openAdd = () => { setEditing(null); setForm(EMPTY); setShowModal(true); };

  const openEdit = (c) => {
    setEditing(c);
    setForm({
      name: c.name, email: c.email || '', phone: c.phone || '', address: c.address || '', notes: c.notes || '',
      client_type: c.client_type || 'Standard', discount_rate: String(c.discount_rate ?? 0),
      cin_mf: c.cin_mf || '', join_date: c.join_date ? c.join_date.slice(0, 10) : '', birthday: c.birthday ? c.birthday.slice(0, 10) : '',
    });
    setShowModal(true);
  };

  const viewDetail = async (id) => {
    try {
      const res = await api.get(`/clients/${id}`);
      setShowDetail(res.data.data);
    } catch (err) {
      toast.error('Erreur');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editing) {
        await api.put(`/clients/${editing.id}`, form);
        toast.success('Client modifie');
      } else {
        await api.post('/clients', form);
        toast.success('Client ajoute');
      }
      setShowModal(false);
      fetchClients(meta.page);
    } catch (err) {
      toast.error(err.response?.data?.errors?.[0]?.msg || 'Erreur');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Supprimer ce client ?')) return;
    try {
      await api.delete(`/clients/${id}`);
      toast.success('Client supprime');
      fetchClients();
    } catch (err) {
      toast.error('Erreur');
    }
  };

  const exportPdf = async () => {
    if (!showDetail) return;
    try {
      await generateClientPdf(showDetail, company);
    } catch (err) {
      toast.error('Erreur PDF');
    }
  };

  return (
    <div>
      <div className="page-header">
        <h1>Clients</h1>
        <button className="btn btn-primary" onClick={openAdd}><FiPlus /> Ajouter</button>
      </div>

      <div className="table-container">
        <div className="table-toolbar">
          <div style={{ position: 'relative', flex: 1 }}>
            <FiSearch style={{ position: 'absolute', left: 10, top: 10, color: 'var(--text-light)' }} />
            <input placeholder="Rechercher par nom, email ou telephone..." value={search} onChange={(e) => setSearch(e.target.value)} style={{ paddingLeft: 34, width: '100%' }} />
          </div>
          <select value={filterType} onChange={(e) => setFilterType(e.target.value)}>
            <option value="">Tous les types</option>
            <option value="Standard">Standard</option>
            <option value="Fidele">Fidele</option>
            <option value="VIP">VIP</option>
          </select>
        </div>

        {clients.length === 0 ? (
          <div className="empty-state"><div className="empty-icon"><FiUsers /></div>Aucun client trouve</div>
        ) : (
          <>
            <table className="data-table">
              <thead><tr><th>Nom</th><th>Type</th><th>Remise</th><th>Telephone</th><th>Email</th><th>Actions</th></tr></thead>
              <tbody>
                {clients.map((c) => (
                  <tr key={c.id}>
                    <td><strong>{c.name}</strong></td>
                    <td><span className={`badge ${TYPE_BADGE[c.client_type] || 'badge-user'}`}>{c.client_type || 'Standard'}</span></td>
                    <td>{Number(c.discount_rate || 0)}%</td>
                    <td>{c.phone || '—'}</td>
                    <td>{c.email || '—'}</td>
                    <td>
                      <button className="btn btn-sm btn-ghost" onClick={() => viewDetail(c.id)}><FiEye /></button>
                      {isAdmin && <button className="btn btn-sm btn-warning" onClick={() => openEdit(c)}><FiEdit2 /></button>}
                      {isAdmin && <button className="btn btn-sm btn-danger" onClick={() => handleDelete(c.id)}><FiTrash2 /></button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {meta.pages > 1 && (
              <div className="pagination">
                <button disabled={meta.page <= 1} onClick={() => fetchClients(meta.page - 1)}>Prec</button>
                <span>Page {meta.page} / {meta.pages}</span>
                <button disabled={meta.page >= meta.pages} onClick={() => fetchClients(meta.page + 1)}>Suiv</button>
              </div>
            )}
          </>
        )}
      </div>

      {/* Detail modal: loyalty stats + purchase history + PDF */}
      {showDetail && (
        <div className="modal-overlay">
          <div className="modal" style={{ width: 680, maxWidth: '95%' }}>
            <div className="modal-header">
              <h3>{showDetail.name} <span className={`badge ${TYPE_BADGE[showDetail.client_type] || 'badge-user'}`}>{showDetail.client_type}</span></h3>
              <button className="modal-close" onClick={() => setShowDetail(null)}>X</button>
            </div>
            <div className="modal-body">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 12 }}>
                <p><strong>Telephone:</strong> {showDetail.phone || '—'}</p>
                <p><strong>Email:</strong> {showDetail.email || '—'}</p>
                <p><strong>Remise:</strong> {Number(showDetail.discount_rate || 0)}%</p>
                <p><strong>CIN/MF:</strong> {showDetail.cin_mf || '—'}</p>
                <p><strong>Adresse:</strong> {showDetail.address || '—'}</p>
                <p><strong>Adhesion:</strong> {formatDate(showDetail.join_date)}</p>
              </div>

              <div className="stats-grid" style={{ marginBottom: 16 }}>
                <div className="stat-card"><div className="stat-info"><h3>Chiffre d'affaires</h3><div className="stat-number">{formatDT(showDetail.stats?.totalCA)}</div></div></div>
                <div className="stat-card"><div className="stat-info"><h3>Factures</h3><div className="stat-number">{showDetail.stats?.invoiceCount || 0}</div></div></div>
                <div className="stat-card"><div className="stat-info"><h3>Panier moyen</h3><div className="stat-number">{formatDT(showDetail.stats?.avgBasket)}</div></div></div>
              </div>

              <h4 style={{ marginBottom: 10 }}>Historique d'achats</h4>
              {showDetail.invoices && showDetail.invoices.length > 0 ? (
                <table className="data-table">
                  <thead><tr><th>N Facture</th><th>Total</th><th>Statut</th><th>Date</th></tr></thead>
                  <tbody>
                    {showDetail.invoices.map((inv) => (
                      <tr key={inv.id}>
                        <td>{inv.invoice_number}</td>
                        <td>{formatDT(inv.total)}</td>
                        <td><span className={`badge badge-${inv.status}`}>{inv.status}</span></td>
                        <td>{formatDate(inv.created_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <p style={{ color: 'var(--text-light)', fontStyle: 'italic' }}>Aucun achat</p>
              )}
            </div>
            <div className="modal-footer">
              <button className="btn btn-primary" onClick={exportPdf}><FiDownload /> Exporter fiche PDF</button>
              <button className="btn btn-ghost" onClick={() => setShowDetail(null)}>Fermer</button>
            </div>
          </div>
        </div>
      )}

      {/* Add/Edit modal */}
      {showModal && (
        <div className="modal-overlay">
          <div className="modal" style={{ width: 560, maxWidth: '95%' }}>
            <div className="modal-header">
              <h3>{editing ? 'Modifier Client' : 'Nouveau Client'}</h3>
              <button className="modal-close" onClick={() => setShowModal(false)}>X</button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="modal-body">
                <div className="form-group">
                  <label>Nom *</label>
                  <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <div className="form-group">
                    <label>Type de client</label>
                    <select value={form.client_type} onChange={(e) => setForm({ ...form, client_type: e.target.value })}>
                      <option value="Standard">Standard</option>
                      <option value="Fidele">Fidele</option>
                      <option value="VIP">VIP</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label>Remise accordee (%)</label>
                    <input type="number" step="0.1" min="0" value={form.discount_rate} onChange={(e) => setForm({ ...form, discount_rate: e.target.value })} />
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <div className="form-group">
                    <label>Email</label>
                    <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
                  </div>
                  <div className="form-group">
                    <label>Telephone</label>
                    <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
                  <div className="form-group">
                    <label>CIN / MF</label>
                    <input value={form.cin_mf} onChange={(e) => setForm({ ...form, cin_mf: e.target.value })} />
                  </div>
                  <div className="form-group">
                    <label>Date adhesion</label>
                    <input type="date" value={form.join_date} onChange={(e) => setForm({ ...form, join_date: e.target.value })} />
                  </div>
                  <div className="form-group">
                    <label>Anniversaire</label>
                    <input type="date" value={form.birthday} onChange={(e) => setForm({ ...form, birthday: e.target.value })} />
                  </div>
                </div>
                <div className="form-group">
                  <label>Adresse</label>
                  <textarea rows={2} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
                </div>
                <div className="form-group">
                  <label>Notes</label>
                  <textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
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

export default Clients;
