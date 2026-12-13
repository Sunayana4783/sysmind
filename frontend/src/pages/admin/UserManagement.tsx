import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AdminNav from '../../components/AdminNav';
import { adminAPI } from '../../services/api';
import './Admin.css';

const UserManagement: React.FC = () => {
  const navigate = useNavigate();
  const [users, setUsers] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState<string | null>(null);

  const load = (p = 1) => {
    setLoading(true);
    adminAPI.getUsers({ search, status, page: p })
      .then(r => { setUsers(r.data.users); setTotal(r.data.total); setPages(r.data.pages); setPage(p); })
      .catch(() => {}).finally(() => setLoading(false));
  };

  useEffect(() => { load(1); }, []);

  const toggleStatus = async (id: string, current: string) => {
    const next = current === 'active' ? 'suspended' : 'active';
    if (!window.confirm(`${next === 'suspended' ? 'Suspend' : 'Reactivate'} this account?`)) return;
    setUpdating(id);
    try {
      await adminAPI.updateUserStatus(id, next);
      setUsers(us => us.map(u => u._id === id ? { ...u, accountStatus: next } : u));
    } catch { alert('Failed to update status.'); } finally { setUpdating(null); }
  };

  return (
    <div style={{ minHeight:'100vh', background:'#F8FAFC' }}>
      <AdminNav />
      <main className="adm-page">
        <div className="adm-page__header">
          <h1 className="adm-page__title">User Management</h1>
          <p className="adm-page__sub">{total} registered students</p>
        </div>

        <div className="adm-toolbar">
          <input className="adm-search" placeholder="Search by name or email…" value={search} onChange={e => setSearch(e.target.value)} onKeyDown={e => e.key==='Enter' && load(1)}/>
          <select className="adm-select" value={status} onChange={e => setStatus(e.target.value)}>
            <option value="">All Statuses</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
          </select>
          <button className="adm-btn adm-btn--primary" onClick={() => load(1)}>Search</button>
          <button className="adm-btn adm-btn--outline" onClick={() => { setSearch(''); setStatus(''); setTimeout(() => load(1), 0); }}>Clear</button>
        </div>

        {loading ? <div className="adm-loading"><div className="adm-spinner"/></div> : (
          <>
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr><th>Username</th><th>Email</th><th>Status</th><th>Verified</th><th>Registered</th><th>Modules</th><th>Quizzes</th><th>Actions</th></tr>
                </thead>
                <tbody>
                  {users.length === 0 && <tr><td colSpan={8} style={{ textAlign:'center', color:'#9CA3AF', padding:'2rem' }}>No users found</td></tr>}
                  {users.map(u => (
                    <tr key={u._id}>
                      <td style={{ fontWeight:600 }}>{u.username}</td>
                      <td style={{ color:'#6B7280', fontSize:'0.85rem' }}>{u.email}</td>
                      <td><span className={`adm-badge adm-badge--${u.accountStatus==='active'?'green':'red'}`}>{u.accountStatus}</span></td>
                      <td><span className={`adm-badge adm-badge--${u.isVerified?'green':'yellow'}`}>{u.isVerified?'Yes':'No'}</span></td>
                      <td style={{ fontSize:'0.82rem', color:'#9CA3AF' }}>{new Date(u.createdAt).toLocaleDateString()}</td>
                      <td>{u.modulesCompleted}</td>
                      <td>{u.quizzesTaken}</td>
                      <td style={{ display:'flex', gap:'0.4rem' }}>
                        <button className="adm-btn adm-btn--outline adm-btn--small" onClick={() => navigate(`/admin/student-activity/${u._id}`)}>View</button>
                        <button
                          className={`adm-btn adm-btn--small ${u.accountStatus==='active'?'adm-btn--danger':'adm-btn--outline'}`}
                          disabled={updating === u._id}
                          onClick={() => toggleStatus(u._id, u.accountStatus)}
                        >
                          {updating === u._id ? '…' : u.accountStatus==='active' ? 'Suspend' : 'Activate'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {pages > 1 && (
              <div className="adm-pagination">
                <button className="adm-page-btn" disabled={page<=1} onClick={() => load(page-1)}>‹</button>
                {Array.from({ length: Math.min(pages,7) }, (_,i) => i+1).map(p => (
                  <button key={p} className={`adm-page-btn${p===page?' adm-page-btn--active':''}`} onClick={() => load(p)}>{p}</button>
                ))}
                <button className="adm-page-btn" disabled={page>=pages} onClick={() => load(page+1)}>›</button>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
};

export default UserManagement;
