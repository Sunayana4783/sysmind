import React from 'react';
import AdminNav from '../../components/AdminNav';
import { useAuth } from '../../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import './Admin.css';

const AdminProfile: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <div style={{ minHeight:'100vh', background:'#F8FAFC' }}>
      <AdminNav />
      <main className="adm-page">
        <h1 className="adm-page__title">Admin Profile</h1>

        <div className="adm-card" style={{ maxWidth:480 }}>
          <div style={{ display:'flex', alignItems:'center', gap:'1.25rem', marginBottom:'1.5rem' }}>
            <div style={{ width:64, height:64, borderRadius:'50%', background:'#1E1B4B', display:'flex', alignItems:'center', justifyContent:'center', fontSize:'1.6rem', fontWeight:800, color:'white' }}>
              {user?.username?.[0]?.toUpperCase()}
            </div>
            <div>
              <div style={{ fontSize:'1.1rem', fontWeight:800, color:'#1E1B4B' }}>{user?.username}</div>
              <div style={{ color:'#9CA3AF', fontSize:'0.85rem' }}>{user?.email}</div>
              <span className="adm-badge adm-badge--purple" style={{ marginTop:4 }}>Admin</span>
            </div>
          </div>

          {[['Username', user?.username], ['Email', user?.email], ['Role', 'Administrator'],
            ['Account Status', 'Active'], ['Member Since', user?.createdAt ? new Date(user.createdAt).toLocaleDateString() : '—']].map(([k,v]) => (
            <div key={k as string} style={{ display:'flex', justifyContent:'space-between', padding:'0.75rem 0', borderBottom:'1px solid #F3F4F6' }}>
              <span style={{ color:'#9CA3AF', fontSize:'0.875rem' }}>{k}</span>
              <span style={{ fontWeight:600, color:'#1E1B4B', fontSize:'0.875rem' }}>{v as string}</span>
            </div>
          ))}

          <div style={{ marginTop:'1.5rem', display:'flex', gap:'0.75rem' }}>
            <button className="adm-btn adm-btn--outline" onClick={() => navigate('/admin/dashboard')}>Dashboard</button>
            <button className="adm-btn adm-btn--danger" onClick={() => { logout(); navigate('/login'); }}>Logout</button>
          </div>
        </div>
      </main>
    </div>
  );
};

export default AdminProfile;
