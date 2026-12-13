import React, { useEffect, useState } from 'react';
import AdminNav from '../../components/AdminNav';
import { adminAPI } from '../../services/api';
import './Admin.css';

const TestAnalytics: React.FC = () => {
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
          <h1 className="adm-page__title">Test Analytics</h1>
          <p className="adm-page__sub">Module-wise and weekly test performance across all students</p>
        </div>

        {loading ? <div className="adm-loading"><div className="adm-spinner"/></div> : stats && (
          <>
            {/* Summary cards */}
            <div className="adm-stats-grid" style={{ marginBottom:'2rem' }}>
              {[
                { label:'Module Quiz Attempts', value: stats.totalQuizzesTaken,  color:'#D97706', bg:'#FFFBEB' },
                { label:'Weekly Tests Taken',   value: stats.totalWeeklyTests,   color:'#7C3AED', bg:'#F5F3FF' },
                { label:'Total Students',        value: stats.totalUsers,         color:'#4F46E5', bg:'#EEF2FF' },
              ].map(c => (
                <div key={c.label} className="adm-stat-card"
                  style={{ '--card-color':c.color,'--card-bg':c.bg } as React.CSSProperties}>
                  <div>
                    <div className="adm-stat-card__value">{c.value.toLocaleString()}</div>
                    <div className="adm-stat-card__label">{c.label}</div>
                  </div>
                </div>
              ))}
            </div>

            {/* Module Tests */}
            <div className="adm-card" style={{ marginBottom:'1.5rem' }}>
              <h3 className="adm-card__title">A. Module-wise Tests</h3>
              <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(200px,1fr))', gap:'1.25rem' }}>
                <div style={{ textAlign:'center' }}>
                  <div style={{ fontSize:'2.5rem', fontWeight:900, color:'#D97706' }}>{stats.totalQuizzesTaken}</div>
                  <div style={{ color:'#9CA3AF', fontSize:'0.85rem' }}>Total Attempts</div>
                </div>
                <div style={{ textAlign:'center' }}>
                  <div style={{ fontSize:'2.5rem', fontWeight:900, color:'#059669' }}>
                    {stats.totalUsers > 0 ? (stats.totalQuizzesTaken / stats.totalUsers).toFixed(1) : 0}
                  </div>
                  <div style={{ color:'#9CA3AF', fontSize:'0.85rem' }}>Avg Attempts / Student</div>
                </div>
                <div style={{ textAlign:'center' }}>
                  <div style={{ fontSize:'2.5rem', fontWeight:900, color:'#4F46E5' }}>14</div>
                  <div style={{ color:'#9CA3AF', fontSize:'0.85rem' }}>Topics with Quizzes</div>
                </div>
              </div>
            </div>

            {/* Weekly Tests */}
            <div className="adm-card">
              <h3 className="adm-card__title">B. Weekly AI Assessments</h3>
              <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(200px,1fr))', gap:'1.25rem' }}>
                <div style={{ textAlign:'center' }}>
                  <div style={{ fontSize:'2.5rem', fontWeight:900, color:'#7C3AED' }}>{stats.totalWeeklyTests}</div>
                  <div style={{ color:'#9CA3AF', fontSize:'0.85rem' }}>Total Weekly Tests</div>
                </div>
                <div style={{ textAlign:'center' }}>
                  <div style={{ fontSize:'2.5rem', fontWeight:900, color:'#059669' }}>
                    {stats.totalUsers > 0 ? (stats.totalWeeklyTests / stats.totalUsers).toFixed(1) : 0}
                  </div>
                  <div style={{ color:'#9CA3AF', fontSize:'0.85rem' }}>Avg Tests / Student</div>
                </div>
                <div style={{ textAlign:'center' }}>
                  <div style={{ fontSize:'2.5rem', fontWeight:900, color:'#0284C7' }}>20</div>
                  <div style={{ color:'#9CA3AF', fontSize:'0.85rem' }}>Questions per Test</div>
                </div>
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
};

export default TestAnalytics;
