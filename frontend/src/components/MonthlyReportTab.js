// F6 — Monthly consolidated report tab (summary, chart, breakdown, save, PDF).
import React, { useState, useEffect, useCallback } from 'react';
import { Bar } from 'react-chartjs-2';
import { toast } from 'react-toastify';
import { FiSave, FiDownload } from 'react-icons/fi';
import '../utils/chartSetup';
import api from '../api';
import { formatDT, MONTHS_FR, formatEvolution, monthLabel } from '../utils/format';
import { generateReportPdf } from '../utils/pdf/reportPdf';

const now = new Date();

function MonthlyReportTab() {
  const [period, setPeriod] = useState({ month: now.getMonth() + 1, year: now.getFullYear() });
  const [report, setReport] = useState(null);
  const [company, setCompany] = useState(null);

  const fetchReport = useCallback(async () => {
    try {
      const res = await api.get('/reports/monthly', { params: period });
      setReport(res.data.data);
    } catch (err) {
      toast.error('Erreur de chargement du rapport');
    }
  }, [period]);

  useEffect(() => { fetchReport(); }, [fetchReport]);
  useEffect(() => {
    api.get('/company').then((r) => setCompany(r.data.data)).catch(() => {});
  }, []);

  const save = async () => {
    try {
      await api.post('/reports/monthly/save', period);
      toast.success('Rapport enregistre');
    } catch (err) {
      toast.error('Erreur');
    }
  };

  const exportPdf = async () => {
    if (!report) return;
    try {
      await generateReportPdf(report, company);
    } catch (err) {
      toast.error('Erreur PDF');
    }
  };

  const s = report?.summary || {};
  const chartData = {
    labels: ['Ventes', 'Achats (COGS)', 'Marge brute'],
    datasets: [{
      label: monthLabel(period.month, period.year),
      data: [s.totalSales || 0, s.totalPurchases || 0, s.grossMargin || 0],
      backgroundColor: ['rgba(16,185,129,0.7)', 'rgba(239,68,68,0.7)', 'rgba(79,70,229,0.7)'],
      borderRadius: 6,
    }],
  };

  const years = [];
  for (let y = now.getFullYear(); y >= now.getFullYear() - 4; y -= 1) years.push(y);

  return (
    <div>
      <div className="card" style={{ marginBottom: 16, display: 'flex', gap: 12, alignItems: 'flex-end', flexWrap: 'wrap' }}>
        <div className="form-group" style={{ marginBottom: 0 }}>
          <label>Mois</label>
          <select value={period.month} onChange={(e) => setPeriod({ ...period, month: Number(e.target.value) })}>
            {MONTHS_FR.map((m, i) => <option key={i} value={i + 1}>{m}</option>)}
          </select>
        </div>
        <div className="form-group" style={{ marginBottom: 0 }}>
          <label>Annee</label>
          <select value={period.year} onChange={(e) => setPeriod({ ...period, year: Number(e.target.value) })}>
            {years.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>
        <div style={{ flex: 1 }} />
        <button className="btn btn-ghost" onClick={save}><FiSave /> Generer & enregistrer</button>
        <button className="btn btn-primary" onClick={exportPdf}><FiDownload /> Exporter PDF</button>
      </div>

      {report && (
        <>
          <div className="stats-grid" style={{ marginBottom: 16 }}>
            <div className="stat-card">
              <div className="stat-info">
                <h3>Total ventes</h3>
                <div className="stat-number">{formatDT(s.totalSales)}</div>
                <div style={{ fontSize: 12, color: 'var(--text-light)' }}>{formatEvolution(s.salesEvolution)}</div>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-info">
                <h3>Total achats (COGS)</h3>
                <div className="stat-number">{formatDT(s.totalPurchases)}</div>
                <div style={{ fontSize: 12, color: 'var(--text-light)' }}>{formatEvolution(s.purchasesEvolution)}</div>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-info">
                <h3>Marge brute ({Number(s.marginRate || 0).toFixed(1)}%)</h3>
                <div className="stat-number">{formatDT(s.grossMargin)}</div>
                <div style={{ fontSize: 12, color: 'var(--text-light)' }}>{formatEvolution(s.marginEvolution)}</div>
              </div>
            </div>
          </div>

          <div className="chart-card" style={{ marginBottom: 16 }}>
            <h3>Bilan de {monthLabel(period.month, period.year)}</h3>
            <Bar data={chartData} options={{ responsive: true, plugins: { legend: { display: false } } }} />
          </div>

          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr><th>Ref.</th><th>Designation</th><th>Fournisseur</th><th>Qte</th><th>Ventes</th><th>Cout</th><th>Marge</th></tr>
              </thead>
              <tbody>
                {(report.byProduct || []).length === 0 ? (
                  <tr><td colSpan={7} className="empty-state" style={{ padding: 20 }}>Aucune vente sur la periode</td></tr>
                ) : report.byProduct.map((p, i) => (
                  <tr key={i}>
                    <td>{p.reference || '—'}</td>
                    <td>{p.name}</td>
                    <td>{p.supplier_name || '—'}</td>
                    <td>{p.qty}</td>
                    <td>{formatDT(p.revenue)}</td>
                    <td>{formatDT(p.cost)}</td>
                    <td><strong>{formatDT(Number(p.revenue) - Number(p.cost))}</strong></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

export default MonthlyReportTab;
