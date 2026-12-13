import React from 'react';
import AdminNav from '../../components/AdminNav';
import './Admin.css';

const AdminSettings: React.FC = () => (
  <div style={{ minHeight:'100vh', background:'#F8FAFC' }}>
    <AdminNav />
    <main className="adm-page">
      <h1 className="adm-page__title">Settings</h1>
      <div className="adm-card" style={{ maxWidth:480 }}>
        <h3 className="adm-card__title">Platform Settings</h3>
        <p style={{ color:'#6B7280', fontSize:'0.9rem' }}>
          Settings configuration will be available in a future update.
        </p>
      </div>
    </main>
  </div>
);

export default AdminSettings;
