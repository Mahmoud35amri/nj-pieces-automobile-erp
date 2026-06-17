// Product detail modal with tabs: infos, price history (F1), compatibility (F4).
import React, { useState } from 'react';
import { FiInfo, FiTrendingUp, FiTruck } from 'react-icons/fi';
import PriceHistoryChart from './PriceHistoryChart';
import CompatibilityManager from './CompatibilityManager';
import { formatDT } from '../utils/format';

function ProductDetailModal({ product, canEdit, onClose }) {
  const [tab, setTab] = useState('infos');

  const tabs = [
    { key: 'infos', label: 'Infos', icon: <FiInfo /> },
    { key: 'history', label: 'Historique prix', icon: <FiTrendingUp /> },
    { key: 'compat', label: 'Compatibilite', icon: <FiTruck /> },
  ];

  return (
    <div className="modal-overlay">
      <div className="modal" style={{ width: 760, maxWidth: '95%' }}>
        <div className="modal-header">
          <h3>{product.name} {product.reference && <span style={{ color: 'var(--text-light)', fontSize: 13 }}>({product.reference})</span>}</h3>
          <button className="modal-close" onClick={onClose}>X</button>
        </div>
        <div style={{ display: 'flex', gap: 8, padding: '12px 24px 0' }}>
          {tabs.map((t) => (
            <button key={t.key} className={`btn btn-sm ${tab === t.key ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setTab(t.key)}>
              {t.icon} {t.label}
            </button>
          ))}
        </div>
        <div className="modal-body">
          {tab === 'infos' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <p><strong>Reference:</strong> {product.reference || '—'}</p>
              <p><strong>Categorie:</strong> {product.category_name || '—'}</p>
              <p><strong>Prix d'achat:</strong> {formatDT(product.purchase_price)}</p>
              <p><strong>Prix de vente:</strong> {formatDT(product.price)}</p>
              <p><strong>Fournisseur:</strong> {product.supplier_name || '—'}</p>
              <p><strong>Marge specifique:</strong> {product.margin_specific != null ? `${product.margin_specific}%` : '— (par defaut)'}</p>
              <p><strong>Prix manuel:</strong> {Number(product.price_is_manual) ? 'Oui' : 'Non (calcule)'}</p>
              <p><strong>Stock:</strong> {product.quantity}</p>
              <p style={{ gridColumn: '1 / -1' }}><strong>Description:</strong> {product.description || '—'}</p>
            </div>
          )}
          {tab === 'history' && <PriceHistoryChart productId={product.id} />}
          {tab === 'compat' && <CompatibilityManager productId={product.id} canEdit={canEdit} />}
        </div>
        <div className="modal-footer">
          <button className="btn btn-ghost" onClick={onClose}>Fermer</button>
        </div>
      </div>
    </div>
  );
}

export default ProductDetailModal;
