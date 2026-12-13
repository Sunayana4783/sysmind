import React, { useEffect, useState } from 'react';
import AdminNav from '../../components/AdminNav';
import { adminAPI } from '../../services/api';
import './Admin.css';

const LearningAnalytics: React.FC = () => {
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    adminAPI.getStats().then(r => setStats(r.data)).catch(() => {}).finally(() => setLoading(false));
  }, []);

  return (
    <div style={{ minHeight:'100vh', background:'#F8FAFC' }}>
      <AdminNav />
      <main className="adm-page">
        <div className="adm-page__header">
          <h1 className="adm-page__title">Learning Analytics</h1>
          <p className="adm-page__sub">Platform-wide learning and test statistics</p>
        </div>

        {loading ? <div className="adm-loading"><div className="adm-spinner"/></div> : stats && (
          <>
            <div className="adm-stats-grid">
              {[
                { label:'Total Students',     value:stats.totalUsers,         color:'#4F46E5', bg:'#EEF2FF' },
                { label:'Active Accounts',    value:stats.activeUsers,        color:'#059669', bg:'#ECFDF5' },
                { label:'Modules Completed',  value:stats.totalModulesDone,   color:'#0284C7', bg:'#EFF6FF' },
                { label:'Module Quiz Attempts',value:stats.totalQuizzesTaken, color:'#D97706', bg:'#FFFBEB' },
                { label:'Weekly Tests',       value:stats.totalWeeklyTests,   color:'#7C3AED', bg:'#F5F3FF' },
              ].map(c => (
                <div key={c.label} className="adm-stat-card" style={{ '--card-color':c.color,'--card-bg':c.bg } as React.CSSProperties}>
                  <div>
                    <div className="adm-stat-card__value">{c.value.toLocaleString()}</div>
                    <div className="adm-stat-card__label">{c.label}</div>
                  </div>
                </div>
              ))}
            </div>

            <div className="adm-card" style={{ marginTop:'1.5rem' }}>
              <h3 className="adm-card__title">Platform Summary</h3>
              <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(200px,1fr))', gap:'1.25rem' }}>
                <div style={{ textAlign:'center' }}>
                  <div style={{ fontSize:'2.5rem', fontWeight:900, color:'#7C5CFC' }}>{stats.totalUsers}</div>
                  <div style={{ color:'#9CA3AF', fontSize:'0.85rem' }}>Registered Students</div>
                </div>
                <div style={{ textAlign:'center' }}>
                  <div style={{ fontSize:'2.5rem', fontWeight:900, color:'#059669' }}>
                    {stats.totalUsers > 0 ? Math.round((stats.activeUsers / stats.totalUsers) * 100) : 0}%
                  </div>
                  <div style={{ color:'#9CA3AF', fontSize:'0.85rem' }}>Active Rate</div>
                </div>
                <div style={{ textAlign:'center' }}>
                  <div style={{ fontSize:'2.5rem', fontWeight:900, color:'#0284C7' }}>
                    {stats.totalUsers > 0 ? (stats.totalModulesDone / stats.totalUsers).toFixed(1) : 0}
                  </div>
                  <div style={{ color:'#9CA3AF', fontSize:'0.85rem' }}>Avg Modules / Student</div>
                </div>
                <div style={{ textAlign:'center' }}>
                  <div style={{ fontSize:'2.5rem', fontWeight:900, color:'#D97706' }}>
                    {stats.totalUsers > 0 ? (stats.totalQuizzesTaken / stats.totalUsers).toFixed(1) : 0}
                  </div>
                  <div style={{ color:'#9CA3AF', fontSize:'0.85rem' }}>Avg Quizzes / Student</div>
                </div>
              </div>
            </div>

            <div className="adm-card">
              <h3 className="adm-card__title">HLD Coverage (14 Topics × 10 Modules = 140 total)</h3>
              <div style={{ background:'#F9FAFB', borderRadius:10, padding:'1.25rem', textAlign:'center' }}>
                <div style={{ fontSize:'2rem', fontWeight:900, color:'#7C5CFC' }}>{stats.totalModulesDone.toLocaleString()}</div>
                <div style={{ color:'#9CA3AF', fontSize:'0.9rem', marginTop:4 }}>Total module completions across all students</div>
                <div style={{ marginTop:'1rem' }}>
                  <div className="adm-progress" style={{ maxWidth:400, margin:'0 auto' }}>
                    <div className="adm-progress__fill" style={{ width:`${Math.min(100, (stats.totalModulesDone / (stats.totalUsers * 140)) * 100)}%` }}/>
                  </div>
                  <div style={{ fontSize:'0.8rem', color:'#9CA3AF', marginTop:4 }}>
                    {stats.totalUsers > 0 ? Math.round((stats.totalModulesDone / (stats.totalUsers * 140)) * 100) : 0}% average completion per student
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
};

export default LearningAnalytics;
