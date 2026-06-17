// F4 — Manage vehicle compatibilities of a product (list / add / delete / CSV import).
import React, { useState, useEffect, useCallback } from 'react';
import { toast } from 'react-toastify';
import { FiPlus, FiTrash2, FiUpload } from 'react-icons/fi';
import Papa from 'papaparse';
import api from '../api';

const EMPTY = { brand: '', model: '', year_start: '', year_end: '', engine: '' };

function CompatibilityManager({ productId, canEdit }) {
  const [rows, setRows] = useState([]);
  const [form, setForm] = useState(EMPTY);

  const fetchRows = useCallback(async () => {
    try {
      const res = await api.get(`/compatibility/product/${productId}`);
      setRows(res.data.data);
    } catch (err) {
      toast.error('Erreur de chargement');
    }
  }, [productId]);

  useEffect(() => { fetchRows(); }, [fetchRows]);

  const addRow = async (e) => {
    e.preventDefault();
    if (!form.brand || !form.model) { toast.error('Marque et modele requis'); return; }
    try {
      await api.post(`/compatibility/product/${productId}`, form);
      toast.success('Compatibilite ajoutee');
      setForm(EMPTY);
      fetchRows();
    } catch (err) {
      toast.error('Erreur');
    }
  };

  const deleteRow = async (id) => {
    try {
      await api.delete(`/compatibility/${id}`);
      fetchRows();
    } catch (err) {
      toast.error('Erreur');
    }
  };

  const importCsv = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: async (result) => {
        const parsed = result.data
          .map((r) => ({
            brand: r.brand || r.marque,
            model: r.model || r.modele,
            year_start: r.year_start || r.annee_debut || null,
            year_end: r.year_end || r.annee_fin || null,
            engine: r.engine || r.motorisation || null,
          }))
          .filter((r) => r.brand && r.model);
        if (parsed.length === 0) { toast.error('CSV invalide (colonnes: brand, model, year_start, year_end, engine)'); return; }
        try {
          const res = await api.post(`/compatibility/product/${productId}/import`, { rows: parsed });
          toast.success(res.data.message);
          fetchRows();
        } catch (err) {
          toast.error('Erreur d\'import');
        }
      },
    });
    e.target.value = '';
  };

  return (
    <div>
      <table className="data-table">
        <thead>
          <tr><th>Marque</th><th>Modele</th><th>Annees</th><th>Motorisation</th>{canEdit && <th></th>}</tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr><td colSpan={canEdit ? 5 : 4} style={{ color: 'var(--text-light)', fontStyle: 'italic' }}>Aucune compatibilite</td></tr>
          ) : rows.map((r) => (
            <tr key={r.id}>
              <td><strong>{r.brand}</strong></td>
              <td>{r.model}</td>
              <td>{r.year_start || '?'} - {r.year_end || '?'}</td>
              <td>{r.engine || '—'}</td>
              {canEdit && (
                <td><button className="btn btn-sm btn-danger" onClick={() => deleteRow(r.id)}><FiTrash2 /></button></td>
              )}
            </tr>
          ))}
        </tbody>
      </table>

      {canEdit && (
        <form onSubmit={addRow} style={{ marginTop: 16 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 0.7fr 0.7fr 1fr auto', gap: 8, alignItems: 'end' }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Marque</label>
              <input value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Modele</label>
              <input value={form.model} onChange={(e) => setForm({ ...form, model: e.target.value })} />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Annee debut</label>
              <input type="number" value={form.year_start} onChange={(e) => setForm({ ...form, year_start: e.target.value })} />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Annee fin</label>
              <input type="number" value={form.year_end} onChange={(e) => setForm({ ...form, year_end: e.target.value })} />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Motorisation</label>
              <input value={form.engine} onChange={(e) => setForm({ ...form, engine: e.target.value })} />
            </div>
            <button type="submit" className="btn btn-success"><FiPlus /></button>
          </div>
          <label className="btn btn-ghost btn-sm" style={{ marginTop: 10, cursor: 'pointer' }}>
            <FiUpload /> Importer CSV
            <input type="file" accept=".csv" onChange={importCsv} style={{ display: 'none' }} />
          </label>
        </form>
      )}
    </div>
  );
}

export default CompatibilityManager;
