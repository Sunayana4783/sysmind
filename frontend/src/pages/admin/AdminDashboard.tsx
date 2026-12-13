import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AdminNav from '../../components/AdminNav';
import { adminAPI } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import './Admin.css';

interface Stats { totalUsers:number; activeUsers:number; totalModulesDone:number; totalQuizzesTaken:number; totalWeeklyTests:number; }

const AdminDashboard: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    adminAPI.getStats().then(r => setStats(r.data)).catch(() => {}).finally(() => setLoading(false));
  }, []);

  const cards = stats ? [
    { label:'Total Students',      value: stats.totalUsers,        icon:'◎', color:'#4F46E5', bg:'#EEF2FF' },
    { label:'Active Accounts',     value: stats.activeUsers,       icon:'◉', color:'#059669', bg:'#ECFDF5' },
    { label:'Modules Completed',   value: stats.totalModulesDone,  icon:'◈', color:'#0284C7', bg:'#EFF6FF' },
    { label:'Module Quiz Attempts',value: stats.totalQuizzesTaken, icon:'▣', color:'#D97706', bg:'#FFFBEB' },
    { label:'Weekly Tests Taken',  value: stats.totalWeeklyTests,  icon:'◆', color:'#7C3AED', bg:'#F5F3FF' },
  ] : [];

  const quickLinks = [
    { label:'Student Activity', path:'/admin/student-activity', icon:'◉', desc:'Monitor login & learning activity' },
    { label:'Feedback Resolver',path:'/admin/feedback',         icon:'◆', desc:'Manage and resolve support tickets' },
    { label:'User Management',  path:'/admin/users',            icon:'◎', desc:'View and manage user accounts' },
    { label:'Analytics',        path:'/admin/analytics',        icon:'▣', desc:'Learning and test performance data' },
    { label:'Learning Interface',path:'/admin/learning',        icon:'◈', desc:'Browse all 14 HLD learning modules' },
  ];

  return (
    <div style={{ minHeight:'100vh', background:'#F8FAFC' }}>
      <AdminNav />
      <main className="adm-page">
        <div className="adm-page__header">
          <h1 className="adm-page__title">Admin Overview</h1>
          <p className="adm-page__sub">Welcome back, {user?.username}. Here's your platform at a glance.</p>
        </div>

        {loading ? (
          <div className="adm-loading"><div className="adm-spinner"/></div>
        ) : (
          <>
            {/* Stats */}
            <div className="adm-stats-grid">
              {cards.map(c => (
                <div key={c.label} className="adm-stat-card" style={{ '--card-color':c.color, '--card-bg':c.bg } as React.CSSProperties}>
                  <span className="adm-stat-card__icon">{c.icon}</span>
                  <div>
                    <div className="adm-stat-card__value">{c.value.toLocaleString()}</div>
                    <div className="adm-stat-card__label">{c.label}</div>
                  </div>
                </div>
              ))}
            </div>

            {/* Quick links */}
            <h2 className="adm-section-title">Quick Access</h2>
            <div className="adm-quick-grid">
              {quickLinks.map(l => (
                <button key={l.path} className="adm-quick-card" onClick={() => navigate(l.path)}>
                  <span className="adm-quick-card__icon">{l.icon}</span>
                  <div>
                    <div className="adm-quick-card__label">{l.label}</div>
                    <div className="adm-quick-card__desc">{l.desc}</div>
                  </div>
                  <span className="adm-quick-card__arrow">→</span>
                </button>
              ))}
            </div>
          </>
        )}
      </main>
    </div>
  );
};

export default AdminDashboard;
