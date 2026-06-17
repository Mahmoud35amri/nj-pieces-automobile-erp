import React, { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import { FiPlus, FiEdit2, FiTrash2, FiLock, FiUnlock } from 'react-icons/fi';
import api from '../api';

function Users({ user }) {
  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: '', email: '', password: '', role_id: '3' });

  const isSuperAdmin = user?.role === 'superadmin';

  const fetchData = async () => {
    try {
      const [usersRes, rolesRes] = await Promise.all([
        api.get('/users'),
        api.get('/users/roles'),
      ]);
      setUsers(usersRes.data.data);
      setRoles(rolesRes.data.data);
    } catch (err) {
      toast.error('Erreur de chargement');
    }
  };

  useEffect(() => { fetchData(); }, []);

  const openAdd = () => {
    setEditing(null);
    setForm({ name: '', email: '', password: '', role_id: '3' });
    setShowModal(true);
  };

  const openEdit = (u) => {
    setEditing(u);
    const roleObj = roles.find((r) => r.name === u.role);
    setForm({ name: u.name, email: u.email, password: '', role_id: roleObj ? String(roleObj.id) : '3' });
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editing) {
        await api.put(`/users/${editing.id}`, {
          name: form.name,
          email: form.email,
          role_id: Number(form.role_id),
          is_locked: false,
        });
        toast.success('Utilisateur modifie');
      } else {
        await api.post('/users', {
          name: form.name,
          email: form.email,
          password: form.password,
          role_id: Number(form.role_id),
        });
        toast.success('Utilisateur cree');
      }
      setShowModal(false);
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Erreur');
    }
  };

  const toggleLock = async (u) => {
    try {
      await api.put(`/users/${u.id}`, {
        name: u.name,
        email: u.email,
        role_id: roles.find((r) => r.name === u.role)?.id || 3,
        is_locked: !u.is_locked,
      });
      toast.success(u.is_locked ? 'Compte deverrouille' : 'Compte verrouille');
      fetchData();
    } catch (err) { toast.error('Erreur'); }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Supprimer cet utilisateur ?')) return;
    try {
      await api.delete(`/users/${id}`);
      toast.success('Utilisateur supprime');
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Erreur');
    }
  };

  return (
    <div>
      <div className="page-header">
        <h1>Utilisateurs</h1>
        <button className="btn btn-primary" onClick={openAdd}><FiPlus /> Ajouter</button>
      </div>

      <div className="table-container">
        {users.length === 0 ? (
          <div className="empty-state">Aucun utilisateur</div>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>Nom</th>
                <th>Email</th>
                <th>Role</th>
                <th>Statut</th>
                <th>Derniere connexion</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td><strong>{u.name}</strong></td>
                  <td>{u.email}</td>
                  <td><span className={`badge badge-${u.role}`}>{u.role}</span></td>
                  <td>
                    {u.is_locked ? (
                      <span className="badge badge-cancelled">Verrouille</span>
                    ) : (
                      <span className="badge badge-ok">Actif</span>
                    )}
                  </td>
                  <td>{u.last_login ? new Date(u.last_login).toLocaleString() : 'Jamais'}</td>
                  <td>
                    <button className="btn btn-sm btn-warning" onClick={() => openEdit(u)}><FiEdit2 /></button>
                    <button className="btn btn-sm btn-ghost" onClick={() => toggleLock(u)} title={u.is_locked ? 'Deverrouiller' : 'Verrouiller'}>
                      {u.is_locked ? <FiUnlock /> : <FiLock />}
                    </button>
                    {isSuperAdmin && (
                      <button className="btn btn-sm btn-danger" onClick={() => handleDelete(u.id)}><FiTrash2 /></button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {showModal && (
        <div className="modal-overlay">
          <div className="modal">
            <div className="modal-header">
              <h3>{editing ? 'Modifier Utilisateur' : 'Nouvel Utilisateur'}</h3>
              <button className="modal-close" onClick={() => setShowModal(false)}>X</button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="modal-body">
                <div className="form-group">
                  <label>Nom *</label>
                  <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
                </div>
                <div className="form-group">
                  <label>Email *</label>
                  <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
                </div>
                {!editing && (
                  <div className="form-group">
                    <label>Mot de passe *</label>
                    <input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
                  </div>
                )}
                <div className="form-group">
                  <label>Role</label>
                  <select value={form.role_id} onChange={(e) => setForm({ ...form, role_id: e.target.value })}>
                    {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                  </select>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-ghost" onClick={() => setShowModal(false)}>Annuler</button>
                <button type="submit" className="btn btn-primary">{editing ? 'Modifier' : 'Creer'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default Users;
