// F5 — Margin configuration page (global + per-category) + price recalculation.
import React, { useState, useEffect, useCallback } from 'react';
import { toast } from 'react-toastify';
import { FiSave, FiRefreshCw, FiPercent } from 'react-icons/fi';
import api from '../api';
import { formatDateTime } from '../utils/format';

function Margins() {
  const [config, setConfig] = useState({ global: 0, categories: [] });
  const [globalRate, setGlobalRate] = useState('');
  const [catRates, setCatRates] = useState({});
  const [history, setHistory] = useState([]);

  const fetchConfig = useCallback(async () => {
    try {
      const res = await api.get('/margins');
      setConfig(res.data.data);
      setGlobalRate(String(res.data.data.global));
      const rates = {};
      res.data.data.categories.forEach((c) => { rates[c.category_id] = c.margin_rate != null ? String(c.margin_rate) : ''; });
      setCatRates(rates);
    } catch (err) {
      toast.error('Erreur de chargement');
    }
  }, []);

  const fetchHistory = useCallback(async () => {
    try {
      const res = await api.get('/margins/history');
      setHistory(res.data.data);
    } catch (err) { /* silent */ }
  }, []);

  useEffect(() => { fetchConfig(); fetchHistory(); }, [fetchConfig, fetchHistory]);

  const saveGlobal = async () => {
    try {
      await api.put('/margins/global', { margin_rate: Number(globalRate) });
      toast.success('Marge globale enregistree');
      fetchConfig(); fetchHistory();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Erreur');
    }
  };

  const saveCategory = async (categoryId) => {
    const rate = catRates[categoryId];
    if (rate === '' || rate === undefined) {
      try {
        await api.delete(`/margins/category/${categoryId}`);
        toast.success('Marge categorie supprimee (defaut global)');
        fetchConfig(); fetchHistory();
      } catch (err) { toast.error('Erreur'); }
      return;
    }
    try {
      await api.post('/margins/category', { category_id: categoryId, margin_rate: Number(rate) });
      toast.success('Marge categorie enregistree');
      fetchConfig(); fetchHistory();
    } catch (err) {
      toast.error('Erreur');
    }
  };

  const recalculate = async () => {
    if (!window.confirm('Recalculer tous les prix de vente (hors prix manuels) ?')) return;
    try {
      const res = await api.post('/margins/recalculate');
      toast.success(res.data.message);
    } catch (err) {
      toast.error('Erreur');
    }
  };

  return (
    <div>
      <div className="page-header">
        <h1>Configuration des marges</h1>
        <button className="btn btn-warning" onClick={recalculate}><FiRefreshCw /> Recalculer les prix</button>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <h3 style={{ marginBottom: 12 }}><FiPercent style={{ marginRight: 6 }} />Marge globale par defaut</h3>
        <div style={{ display: 'flex', gap: 12, alignItems: 'flex-end' }}>
          <div className="form-group" style={{ marginBottom: 0, maxWidth: 200 }}>
            <label>Taux (%)</label>
            <input type="number" step="0.1" min="0" value={globalRate} onChange={(e) => setGlobalRate(e.target.value)} />
          </div>
          <button className="btn btn-primary" onClick={saveGlobal}><FiSave /> Enregistrer</button>
          <span style={{ color: 'var(--text-light)', fontSize: 13 }}>
            Prix de vente = Prix d'achat x (1 + marge / 100)
          </span>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <h3 style={{ marginBottom: 12 }}>Marges par categorie</h3>
        <p style={{ color: 'var(--text-light)', fontSize: 13, marginBottom: 12 }}>
          Laisser vide pour utiliser la marge globale.
        </p>
        <table className="data-table">
          <thead><tr><th>Categorie</th><th>Marge specifique (%)</th><th></th></tr></thead>
          <tbody>
            {config.categories.map((c) => (
              <tr key={c.category_id}>
                <td><strong>{c.category_name}</strong></td>
                <td>
                  <input
                    type="number" step="0.1" min="0" style={{ maxWidth: 140 }}
                    placeholder={`Global (${config.global}%)`}
                    value={catRates[c.category_id] ?? ''}
                    onChange={(e) => setCatRates({ ...catRates, [c.category_id]: e.target.value })}
                  />
                </td>
                <td><button className="btn btn-sm btn-primary" onClick={() => saveCategory(c.category_id)}><FiSave /></button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="table-container">
        <div className="table-toolbar"><strong>Historique des modifications de marge</strong></div>
        <table className="data-table">
          <thead><tr><th>Date</th><th>Type</th><th>Categorie</th><th>Taux</th><th>Par</th></tr></thead>
          <tbody>
            {history.length === 0 ? (
              <tr><td colSpan={5} className="empty-state" style={{ padding: 20 }}>Aucun historique</td></tr>
            ) : history.map((h) => (
              <tr key={h.id}>
                <td>{formatDateTime(h.applied_at)}</td>
                <td>{h.scope === 'global' ? 'Globale' : 'Categorie'}</td>
                <td>{h.category_name || '—'}</td>
                <td><strong>{Number(h.margin_rate)}%</strong></td>
                <td>{h.user_name || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default Margins;
