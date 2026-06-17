import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { FiHome, FiPackage, FiUsers, FiFileText, FiBarChart2, FiUser, FiSun, FiMoon, FiBell, FiLogOut, FiTruck, FiPercent, FiSettings } from 'react-icons/fi';
import api from '../api';

function Layout({ children, user, onLogout, theme, toggleTheme }) {
  const location = useLocation();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showNotifications, setShowNotifications] = useState(false);

  const links = [
    { path: '/', label: 'Tableau de bord', icon: <FiHome /> },
    { path: '/products', label: 'Produits', icon: <FiPackage /> },
    { path: '/clients', label: 'Clients', icon: <FiUsers /> },
    { path: '/invoices', label: 'Factures', icon: <FiFileText /> },
    { path: '/vehicle-search', label: 'Recherche vehicule', icon: <FiTruck /> },
  ];

  const catalogueLinks = [
    { path: '/margins', label: 'Marges', icon: <FiPercent /> },
  ];

  const adminLinks = [
    { path: '/users', label: 'Utilisateurs', icon: <FiUser /> },
    { path: '/reports', label: 'Rapports', icon: <FiBarChart2 /> },
    { path: '/settings', label: 'Parametres', icon: <FiSettings /> },
  ];

  const isAdmin = user?.role === 'admin' || user?.role === 'superadmin';
  const canManageStock = isAdmin || user?.role === 'stock_manager';

  useEffect(() => {
    const fetchNotifications = async () => {
      try {
        const res = await api.get('/notifications');
        setNotifications(res.data.data);
        setUnreadCount(res.data.unreadCount);
      } catch (err) {
        // silent
      }
    };
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 30000);
    return () => clearInterval(interval);
  }, []);

  const markAsRead = async (id) => {
    try {
      await api.put(`/notifications/${id}/read`);
      setNotifications(notifications.map((n) => n.id === id ? { ...n, is_read: true } : n));
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch (err) {
      // silent
    }
  };

  const markAllRead = async () => {
    try {
      await api.put('/notifications/read-all');
      setNotifications(notifications.map((n) => ({ ...n, is_read: true })));
      setUnreadCount(0);
    } catch (err) {
      // silent
    }
  };

  return (
    <div className="layout">
      <div className="sidebar">
        <div className="sidebar-header">
          <img src={`${process.env.PUBLIC_URL}/nj-logo.png`} alt="NJ Pieces Automobile" style={{ width: 38, height: 38, borderRadius: 9 }} />
          <h2>NJ Pieces</h2>
        </div>
        <nav className="sidebar-nav">
          <div className="nav-section">Principal</div>
          {links.map((link) => (
            <Link key={link.path} to={link.path} className={location.pathname === link.path ? 'active' : ''}>
              {link.icon} {link.label}
            </Link>
          ))}
          {canManageStock && (
            <>
              <div className="nav-section">Catalogue</div>
              {catalogueLinks.map((link) => (
                <Link key={link.path} to={link.path} className={location.pathname === link.path ? 'active' : ''}>
                  {link.icon} {link.label}
                </Link>
              ))}
            </>
          )}
          {isAdmin && (
            <>
              <div className="nav-section">Administration</div>
              {adminLinks.map((link) => (
                <Link key={link.path} to={link.path} className={location.pathname === link.path ? 'active' : ''}>
                  {link.icon} {link.label}
                </Link>
              ))}
            </>
          )}
        </nav>
        <div className="sidebar-footer">
          <div className="user-info">
            <div className="user-avatar">{user?.name?.charAt(0).toUpperCase()}</div>
            <div>
              <div className="user-name">{user?.name}</div>
              <div className="user-role">{user?.role}</div>
            </div>
          </div>
          <button className="logout-btn" onClick={onLogout}>
            <FiLogOut style={{ marginRight: 6 }} /> Deconnexion
          </button>
        </div>
      </div>

      <div className="main-content">
        <div className="topbar">
          <div />
          <div className="topbar-right">
            <button className="theme-toggle" onClick={toggleTheme}>
              {theme === 'light' ? <FiMoon /> : <FiSun />}
            </button>
            <button className="notification-bell" onClick={() => setShowNotifications(!showNotifications)}>
              <FiBell />
              {unreadCount > 0 && <span className="notification-badge">{unreadCount}</span>}
            </button>
          </div>
        </div>

        <div className="page-content">{children}</div>
      </div>

      {showNotifications && (
        <div className="notification-panel">
          <div className="notification-panel-header">
            <h3>Notifications</h3>
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn btn-sm btn-ghost" onClick={markAllRead}>Tout lire</button>
              <button className="btn btn-sm btn-ghost" onClick={() => setShowNotifications(false)}>X</button>
            </div>
          </div>
          <div className="notification-list">
            {notifications.length === 0 ? (
              <div className="empty-state" style={{ padding: 20 }}>Aucune notification</div>
            ) : (
              notifications.map((n) => (
                <div
                  key={n.id}
                  className={`notification-item ${!n.is_read ? 'unread' : ''}`}
                  onClick={() => markAsRead(n.id)}
                >
                  <div className="notification-title">{n.title}</div>
                  <div className="notification-message">{n.message}</div>
                  <div className="notification-time">{new Date(n.created_at).toLocaleString()}</div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default Layout;
