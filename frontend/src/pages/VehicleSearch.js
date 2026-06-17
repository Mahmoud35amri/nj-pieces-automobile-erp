// F4 — Search parts by vehicle (marque / modele / annee).
import React, { useState } from 'react';
import { toast } from 'react-toastify';
import { FiSearch, FiTruck } from 'react-icons/fi';
import api from '../api';
import { formatDT } from '../utils/format';

function VehicleSearch() {
  const [query, setQuery] = useState({ brand: '', model: '', year: '' });
  const [results, setResults] = useState([]);
  const [searched, setSearched] = useState(false);

  const search = async (e) => {
    e.preventDefault();
    try {
      const params = {};
      if (query.brand) params.brand = query.brand;
      if (query.model) params.model = query.model;
      if (query.year) params.year = query.year;
      const res = await api.get('/compatibility/search', { params });
      setResults(res.data.data);
      setSearched(true);
    } catch (err) {
      toast.error('Erreur de recherche');
    }
  };

  return (
    <div>
      <div className="page-header">
        <h1>Recherche par vehicule</h1>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <form onSubmit={search} style={{ display: 'flex', gap: 12, alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>Marque</label>
            <input placeholder="ex: Renault" value={query.brand} onChange={(e) => setQuery({ ...query, brand: e.target.value })} />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>Modele</label>
            <input placeholder="ex: Clio" value={query.model} onChange={(e) => setQuery({ ...query, model: e.target.value })} />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>Annee</label>
            <input type="number" placeholder="ex: 2015" value={query.year} onChange={(e) => setQuery({ ...query, year: e.target.value })} />
          </div>
          <button type="submit" className="btn btn-primary"><FiSearch /> Rechercher</button>
        </form>
      </div>

      <div className="table-container">
        {searched && results.length === 0 ? (
          <div className="empty-state"><div className="empty-icon"><FiTruck /></div>Aucune piece compatible trouvee</div>
        ) : (
          <table className="data-table">
            <thead>
              <tr><th>Reference</th><th>Piece</th><th>Categorie</th><th>Vehicule</th><th>Annees</th><th>Motorisation</th><th>Prix</th><th>Stock</th></tr>
            </thead>
            <tbody>
              {results.map((r) => (
                <tr key={r.compat_id}>
                  <td>{r.reference || '—'}</td>
                  <td><strong>{r.name}</strong></td>
                  <td>{r.category_name || '—'}</td>
                  <td>{r.brand} {r.model}</td>
                  <td>{r.year_start || '?'} - {r.year_end || '?'}</td>
                  <td>{r.engine || '—'}</td>
                  <td>{formatDT(r.price)}</td>
                  <td>{r.quantity}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

export default VehicleSearch;
