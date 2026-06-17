import React, { useState, useEffect } from 'react';
import { Bar, Doughnut } from 'react-chartjs-2';
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, ArcElement, Title, Tooltip, Legend } from 'chart.js';
import { FiPackage, FiUsers, FiFileText, FiDollarSign, FiClock, FiAlertTriangle, FiTrendingUp, FiStar } from 'react-icons/fi';
import api from '../api';
import { formatDT } from '../utils/format';

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, Title, Tooltip, Legend);

function Dashboard() {
  const [data, setData] = useState(null);

  useEffect(() => {
    const fetchDashboard = async () => {
      try {
        const res = await api.get('/dashboard');
        setData(res.data.data);
      } catch (err) {
        // silent
      }
    };
    fetchDashboard();
  }, []);

  if (!data) return <div className="empty-state">Chargement...</div>;

  const { stats, charts, recentActivity, lowStockList, topLoyalClients } = data;

  const revenueChartData = {
    labels: (charts.monthlyRevenue || []).map((r) => r.month),
    datasets: [{
      label: 'Revenu (DT)',
      data: (charts.monthlyRevenue || []).map((r) => r.revenue),
      backgroundColor: 'rgba(79, 70, 229, 0.6)',
      borderRadius: 6,
    }],
  };

  const topProductsData = {
    labels: (charts.topProducts || []).map((p) => p.name),
    datasets: [{
      data: (charts.topProducts || []).map((p) => p.total_sold),
      backgroundColor: ['#4f46e5', '#10b981', '#f59e0b', '#ef4444', '#3b82f6'],
    }],
  };

  return (
    <div>
      <div className="page-header">
        <h1>Tableau de bord</h1>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon blue"><FiPackage /></div>
          <div className="stat-info">
            <h3>Produits</h3>
            <div className="stat-number">{stats.totalProducts}</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon green"><FiUsers /></div>
          <div className="stat-info">
            <h3>Clients</h3>
            <div className="stat-number">{stats.totalClients}</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon purple"><FiFileText /></div>
          <div className="stat-info">
            <h3>Factures</h3>
            <div className="stat-number">{stats.totalInvoices}</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon green"><FiDollarSign /></div>
          <div className="stat-info">
            <h3>Revenu Total</h3>
            <div className="stat-number">{Number(stats.totalRevenue).toFixed(2)} DT</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon yellow"><FiClock /></div>
          <div className="stat-info">
            <h3>Factures en attente</h3>
            <div className="stat-number">{stats.pendingInvoices}</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon red"><FiAlertTriangle /></div>
          <div className="stat-info">
            <h3>Stock faible</h3>
            <div className="stat-number">{stats.lowStockProducts}</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon purple"><FiTrendingUp /></div>
          <div className="stat-info">
            <h3>Marge du mois</h3>
            <div className="stat-number">{formatDT(stats.monthMargin)}</div>
          </div>
        </div>
      </div>

      {/* Alerts */}
      {lowStockList && lowStockList.length > 0 && (
        <div className="card" style={{ marginBottom: 24 }}>
          <h3 style={{ marginBottom: 12 }}><FiAlertTriangle style={{ color: '#f59e0b', marginRight: 8 }} />Alertes Stock</h3>
          {lowStockList.map((p) => (
            <div key={p.id} className="alert-card alert-warning">
              <FiAlertTriangle /> <strong>{p.name}</strong> — {p.quantity} unites restantes (seuil: {p.stock_alert_threshold})
            </div>
          ))}
        </div>
      )}

      <div className="charts-grid">
        <div className="chart-card">
          <h3>Revenu Mensuel</h3>
          {charts.monthlyRevenue && charts.monthlyRevenue.length > 0 ? (
            <Bar data={revenueChartData} options={{ responsive: true, plugins: { legend: { display: false } } }} />
          ) : (
            <div className="empty-state" style={{ padding: 40 }}>Pas encore de donnees</div>
          )}
        </div>
        <div className="chart-card">
          <h3>Top Produits Vendus</h3>
          {charts.topProducts && charts.topProducts.length > 0 ? (
            <Doughnut data={topProductsData} options={{ responsive: true }} />
          ) : (
            <div className="empty-state" style={{ padding: 40 }}>Pas encore de donnees</div>
          )}
        </div>
      </div>

      {topLoyalClients && topLoyalClients.length > 0 && (
        <div className="card" style={{ marginBottom: 24 }}>
          <h3 style={{ marginBottom: 12 }}><FiStar style={{ color: '#f59e0b', marginRight: 8 }} />Top Clients Fideles</h3>
          <table className="data-table">
            <thead><tr><th>Client</th><th>Type</th><th>Chiffre d'affaires</th></tr></thead>
            <tbody>
              {topLoyalClients.map((c) => (
                <tr key={c.id}>
                  <td><strong>{c.name}</strong></td>
                  <td><span className="badge badge-admin">{c.client_type}</span></td>
                  <td>{formatDT(c.total_ca)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="card">
        <h3 style={{ marginBottom: 12 }}>Activite Recente</h3>
        <div className="activity-feed">
          {recentActivity && recentActivity.length > 0 ? (
            recentActivity.map((a) => (
              <div key={a.id} className="activity-item">
                <div className="activity-dot" />
                <div>
                  <div className="activity-text">
                    <strong>{a.user_name}</strong> — {a.action} {a.entity} {a.details && `(${a.details})`}
                  </div>
                  <div className="activity-time">{new Date(a.created_at).toLocaleString()}</div>
                </div>
              </div>
            ))
          ) : (
            <div className="empty-state" style={{ padding: 20 }}>Aucune activite</div>
          )}
        </div>
      </div>
    </div>
  );
}

export default Dashboard;
