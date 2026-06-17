import React, { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import { Bar } from 'react-chartjs-2';
import { FiTrendingUp, FiPackage, FiUsers, FiCalendar } from 'react-icons/fi';
import '../utils/chartSetup';
import api from '../api';
import MonthlyReportTab from '../components/MonthlyReportTab';

function Reports({ user }) {
  const [activeTab, setActiveTab] = useState('revenue');
  const [revenueData, setRevenueData] = useState(null);
  const [topProducts, setTopProducts] = useState([]);
  const [topClients, setTopClients] = useState([]);
  const [stockReport, setStockReport] = useState(null);
  const [dateRange, setDateRange] = useState({ start_date: '', end_date: '' });

  const fetchRevenue = async () => {
    try {
      const params = {};
      if (dateRange.start_date) params.start_date = dateRange.start_date;
      if (dateRange.end_date) params.end_date = dateRange.end_date;
      const res = await api.get('/reports/revenue', { params });
      setRevenueData(res.data);
    } catch (err) { toast.error('Erreur'); }
  };

  const fetchTopProducts = async () => {
    try {
      const res = await api.get('/reports/top-products');
      setTopProducts(res.data.data);
    } catch (err) { toast.error('Erreur'); }
  };

  const fetchTopClients = async () => {
    try {
      const res = await api.get('/reports/top-clients');
      setTopClients(res.data.data);
    } catch (err) { toast.error('Erreur'); }
  };

  const fetchStock = async () => {
    try {
      const res = await api.get('/reports/stock');
      setStockReport(res.data);
    } catch (err) { toast.error('Erreur'); }
  };

  useEffect(() => {
    fetchRevenue();
    fetchTopProducts();
    fetchTopClients();
    fetchStock();
  }, []);

  const tabs = [
    { key: 'monthly', label: 'Rapport mensuel', icon: <FiCalendar /> },
    { key: 'revenue', label: 'Revenu', icon: <FiTrendingUp /> },
    { key: 'products', label: 'Top Produits', icon: <FiPackage /> },
    { key: 'clients', label: 'Top Clients', icon: <FiUsers /> },
    { key: 'stock', label: 'Stock', icon: <FiPackage /> },
  ];

  const revenueChartData = revenueData ? {
    labels: revenueData.data.map((r) => r.date),
    datasets: [
      { label: 'Paye', data: revenueData.data.map((r) => r.paid_revenue), backgroundColor: 'rgba(16, 185, 129, 0.7)', borderRadius: 4 },
      { label: 'En attente', data: revenueData.data.map((r) => r.pending_revenue), backgroundColor: 'rgba(245, 158, 11, 0.7)', borderRadius: 4 },
    ],
  } : null;

  return (
    <div>
      <div className="page-header">
        <h1>Rapports</h1>
      </div>

      <div style={{ display: 'flex', gap: 8, marginBottom: 24 }}>
        {tabs.map((tab) => (
          <button
            key={tab.key}
            className={`btn ${activeTab === tab.key ? 'btn-primary' : 'btn-ghost'}`}
            onClick={() => setActiveTab(tab.key)}
          >
            {tab.icon} {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'monthly' && <MonthlyReportTab />}

      {activeTab === 'revenue' && (
        <div>
          <div className="card" style={{ marginBottom: 16 }}>
            <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label>Date debut</label>
                <input type="date" value={dateRange.start_date} onChange={(e) => setDateRange({ ...dateRange, start_date: e.target.value })} />
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label>Date fin</label>
                <input type="date" value={dateRange.end_date} onChange={(e) => setDateRange({ ...dateRange, end_date: e.target.value })} />
              </div>
              <button className="btn btn-primary" onClick={fetchRevenue} style={{ marginTop: 20 }}>Filtrer</button>
            </div>
          </div>

          {revenueData && (
            <>
              <div className="stats-grid" style={{ marginBottom: 16 }}>
                <div className="stat-card">
                  <div className="stat-icon green"><FiTrendingUp /></div>
                  <div className="stat-info">
                    <h3>Revenu total</h3>
                    <div className="stat-number">{revenueData.totals.totalRevenue.toFixed(2)} DT</div>
                  </div>
                </div>
                <div className="stat-card">
                  <div className="stat-icon green"><FiTrendingUp /></div>
                  <div className="stat-info">
                    <h3>Paye</h3>
                    <div className="stat-number">{revenueData.totals.totalPaid.toFixed(2)} DT</div>
                  </div>
                </div>
                <div className="stat-card">
                  <div className="stat-icon yellow"><FiTrendingUp /></div>
                  <div className="stat-info">
                    <h3>En attente</h3>
                    <div className="stat-number">{revenueData.totals.totalPending.toFixed(2)} DT</div>
                  </div>
                </div>
              </div>

              {revenueChartData && revenueData.data.length > 0 && (
                <div className="chart-card">
                  <h3>Revenu par jour</h3>
                  <Bar data={revenueChartData} options={{ responsive: true, scales: { x: { stacked: true }, y: { stacked: true } } }} />
                </div>
              )}
            </>
          )}
        </div>
      )}

      {activeTab === 'products' && (
        <div className="table-container">
          <table className="data-table">
            <thead><tr><th>Rang</th><th>Produit</th><th>Prix unitaire</th><th>Total vendu</th><th>Revenu genere</th><th>Stock actuel</th></tr></thead>
            <tbody>
              {topProducts.map((p, i) => (
                <tr key={p.id}>
                  <td><strong>#{i + 1}</strong></td>
                  <td>{p.name}</td>
                  <td>{Number(p.price).toFixed(2)} DT</td>
                  <td>{p.total_sold}</td>
                  <td><strong>{Number(p.total_revenue).toFixed(2)} DT</strong></td>
                  <td>{p.current_stock}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'clients' && (
        <div className="table-container">
          <table className="data-table">
            <thead><tr><th>Rang</th><th>Client</th><th>Email</th><th>Nb Factures</th><th>Total depense</th></tr></thead>
            <tbody>
              {topClients.map((c, i) => (
                <tr key={c.id}>
                  <td><strong>#{i + 1}</strong></td>
                  <td>{c.name}</td>
                  <td>{c.email || '—'}</td>
                  <td>{c.invoice_count}</td>
                  <td><strong>{Number(c.total_spent).toFixed(2)} DT</strong></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'stock' && stockReport && (
        <div>
          <div className="stats-grid" style={{ marginBottom: 16 }}>
            <div className="stat-card">
              <div className="stat-icon blue"><FiPackage /></div>
              <div className="stat-info">
                <h3>Total produits</h3>
                <div className="stat-number">{stockReport.summary.totalProducts}</div>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-icon red"><FiPackage /></div>
              <div className="stat-info">
                <h3>Stock faible</h3>
                <div className="stat-number">{stockReport.summary.lowStockCount}</div>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-icon green"><FiTrendingUp /></div>
              <div className="stat-info">
                <h3>Valeur du stock</h3>
                <div className="stat-number">{stockReport.summary.totalValue.toFixed(2)} DT</div>
              </div>
            </div>
          </div>
          <div className="table-container">
            <table className="data-table">
              <thead><tr><th>Produit</th><th>Categorie</th><th>Quantite</th><th>Seuil</th><th>Prix</th><th>Valeur</th><th>Statut</th></tr></thead>
              <tbody>
                {stockReport.data.map((p) => (
                  <tr key={p.id}>
                    <td>{p.name}</td>
                    <td>{p.category || '—'}</td>
                    <td>{p.quantity}</td>
                    <td>{p.stock_alert_threshold}</td>
                    <td>{Number(p.price).toFixed(2)} DT</td>
                    <td>{Number(p.stock_value).toFixed(2)} DT</td>
                    <td><span className={`badge badge-${p.status}`}>{p.status === 'low' ? 'Faible' : 'OK'}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export default Reports;
