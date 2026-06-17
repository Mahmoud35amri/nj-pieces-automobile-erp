// F1 — Purchase-price history: line chart + table with period filter.
import React, { useState, useEffect, useCallback } from 'react';
import { Line } from 'react-chartjs-2';
import { toast } from 'react-toastify';
import '../utils/chartSetup';
import api from '../api';
import { formatDT, formatDate } from '../utils/format';

function PriceHistoryChart({ productId }) {
  const [history, setHistory] = useState([]);
  const [range, setRange] = useState({ from: '', to: '' });

  const fetchHistory = useCallback(async () => {
    try {
      const params = {};
      if (range.from) params.from = range.from;
      if (range.to) params.to = range.to;
      const res = await api.get(`/products/${productId}/price-history`, { params });
      setHistory(res.data.data);
    } catch (err) {
      toast.error('Erreur de chargement de l\'historique');
    }
  }, [productId, range.from, range.to]);

  useEffect(() => { fetchHistory(); }, [fetchHistory]);

  const chartData = {
    labels: history.map((h) => formatDate(h.created_at)),
    datasets: [{
      label: 'Prix d\'achat (DT)',
      data: history.map((h) => Number(h.purchase_price)),
      borderColor: '#4f46e5',
      backgroundColor: 'rgba(79, 70, 229, 0.15)',
      fill: true,
      tension: 0.3,
      pointRadius: 4,
    }],
  };

  return (
    <div>
      <div style={{ display: 'flex', gap: 12, alignItems: 'flex-end', marginBottom: 16, flexWrap: 'wrap' }}>
        <div className="form-group" style={{ marginBottom: 0 }}>
          <label>Du</label>
          <input type="date" value={range.from} onChange={(e) => setRange({ ...range, from: e.target.value })} />
        </div>
        <div className="form-group" style={{ marginBottom: 0 }}>
          <label>Au</label>
          <input type="date" value={range.to} onChange={(e) => setRange({ ...range, to: e.target.value })} />
        </div>
      </div>

      {history.length === 0 ? (
        <div className="empty-state" style={{ padding: 30 }}>Aucun historique de prix</div>
      ) : (
        <>
          <div style={{ maxHeight: 240 }}>
            <Line data={chartData} options={{ responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }} height={220} />
          </div>
          <table className="data-table" style={{ marginTop: 16 }}>
            <thead>
              <tr><th>Date</th><th>Prix d'achat</th><th>Fournisseur</th><th>Modifie par</th></tr>
            </thead>
            <tbody>
              {[...history].reverse().map((h) => (
                <tr key={h.id}>
                  <td>{formatDate(h.created_at)}</td>
                  <td><strong>{formatDT(h.purchase_price)}</strong></td>
                  <td>{h.supplier_name || '—'}</td>
                  <td>{h.user_name || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </div>
  );
}

export default PriceHistoryChart;
