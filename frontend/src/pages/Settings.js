// F2 (support) — Company settings page (branding for the personalized invoice).
import React, { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import { FiSave, FiUpload } from 'react-icons/fi';
import api from '../api';
import { assetUrl } from '../utils/config';

const EMPTY = {
  name: '', address: '', phone: '', email: '', tax_id: '',
  footer_conditions: '', default_payment_method: '', logo: null,
};

function Settings() {
  const [form, setForm] = useState(EMPTY);

  useEffect(() => {
    api.get('/company').then((res) => setForm({ ...EMPTY, ...res.data.data })).catch(() => {});
  }, []);

  const save = async (e) => {
    e.preventDefault();
    try {
      await api.put('/company', form);
      toast.success('Parametres enregistres');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Erreur');
    }
  };

  const uploadLogo = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('logo', file);
    try {
      const res = await api.post('/company/logo', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      setForm((f) => ({ ...f, logo: res.data.logo }));
      toast.success('Logo mis a jour');
    } catch (err) {
      toast.error('Erreur de televersement');
    }
    e.target.value = '';
  };

  return (
    <div>
      <div className="page-header">
        <h1>Parametres de la societe</h1>
      </div>

      <div className="card" style={{ maxWidth: 760 }}>
        <div style={{ display: 'flex', gap: 24, alignItems: 'center', marginBottom: 20 }}>
          <div style={{ width: 90, height: 90, borderRadius: 12, border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', background: 'var(--bg)' }}>
            {form.logo ? <img src={assetUrl(form.logo)} alt="logo" style={{ maxWidth: '100%', maxHeight: '100%' }} /> : <span style={{ color: 'var(--text-light)', fontSize: 12 }}>Logo</span>}
          </div>
          <label className="btn btn-ghost" style={{ cursor: 'pointer' }}>
            <FiUpload /> Televerser un logo
            <input type="file" accept="image/*" onChange={uploadLogo} style={{ display: 'none' }} />
          </label>
        </div>

        <form onSubmit={save}>
          <div className="form-group">
            <label>Nom de la societe *</label>
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          </div>
          <div className="form-group">
            <label>Adresse</label>
            <textarea rows={2} value={form.address || ''} onChange={(e) => setForm({ ...form, address: e.target.value })} />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="form-group">
              <label>Telephone</label>
              <input value={form.phone || ''} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
            <div className="form-group">
              <label>Email</label>
              <input value={form.email || ''} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="form-group">
              <label>Matricule fiscal (MF)</label>
              <input value={form.tax_id || ''} onChange={(e) => setForm({ ...form, tax_id: e.target.value })} />
            </div>
            <div className="form-group">
              <label>Mode de paiement par defaut</label>
              <input value={form.default_payment_method || ''} onChange={(e) => setForm({ ...form, default_payment_method: e.target.value })} />
            </div>
          </div>
          <div className="form-group">
            <label>Conditions (pied de facture)</label>
            <textarea rows={3} value={form.footer_conditions || ''} onChange={(e) => setForm({ ...form, footer_conditions: e.target.value })} />
          </div>
          <button type="submit" className="btn btn-primary"><FiSave /> Enregistrer</button>
        </form>
      </div>
    </div>
  );
}

export default Settings;
