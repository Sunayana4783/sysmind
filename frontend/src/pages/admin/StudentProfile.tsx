import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import AdminNav from '../../components/AdminNav';
import { adminAPI } from '../../services/api';
import './Admin.css';

const HLD_TOTAL = 140;
const TOPIC_LABELS: Record<string, string> = {
  'caching':'Caching','system-architecture':'System Architecture','scalability':'Scalability',
  'load-balancing':'Load Balancing','database-design':'Database Design','microservices':'Microservices',
  'api-gateway':'API Gateway','message-queues':'Message Queues','cdn':'CDN',
  'distributed-systems':'Distributed Systems','reliability-patterns':'Reliability Patterns',
  'estimation-capacity':'Estimation','realtime-streaming':'Real-Time','observability-slos':'Observability',
};

const StudentProfile: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [data, setData]       = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');

  const loadData = () => {
    if (!id) return;
    setLoading(true); setFetchError('');
    adminAPI.getStudentDetail(id)
      .then(r => setData(r.data))
      .catch(e => setFetchError(e?.response?.data?.message || e?.message || 'Failed to load.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadData(); }, [id]);

  if (loading) return <div style={{ minHeight:'100vh', background:'#F8FAFC' }}><AdminNav/><div className="adm-loading"><div className="adm-spinner"/></div></div>;

  if (fetchError) return (
    <div style={{ minHeight:'100vh', background:'#F8FAFC' }}>
      <AdminNav/>
      <div className="adm-page">
        <button className="adm-btn adm-btn--outline adm-btn--small" style={{ marginBottom:'1rem' }} onClick={() => navigate(-1)}>← Back</button>
        <div className="adm-card">
          <p style={{ color:'#DC2626', fontWeight:700 }}>Error loading student profile</p>
          <p style={{ color:'#6B7280', fontSize:'0.85rem', marginTop:'0.5rem' }}>{fetchError}</p>
          <p style={{ color:'#9CA3AF', fontSize:'0.82rem', marginTop:'0.25rem' }}>The backend may be starting up. Wait 30 seconds and retry.</p>
          <button className="adm-btn adm-btn--primary" style={{ marginTop:'1rem' }} onClick={loadData}>Retry</button>
        </div>
      </div>
    </div>
  );

  if (!data) return (
    <div style={{ minHeight:'100vh', background:'#F8FAFC' }}>
      <AdminNav/>
      <div className="adm-page">
        <button className="adm-btn adm-btn--outline adm-btn--small" style={{ marginBottom:'1rem' }} onClick={() => navigate(-1)}>← Back</button>
        <p>Student not found.</p>
      </div>
    </div>
  );

  const user        = data.user        || {};
  const sessions    = data.sessions    || { total:0, lastLogin:null, lastLogout:null, history:[] };
  const progress    = data.progress    || { modulesCompleted:0, topicProgress:{} };
  const moduleTests = data.moduleTests || { total:0, passed:0, attempts:[] };
  const weeklyTests = data.weeklyTests || { total:0, results:[] };
  const topicTotals  = data.topicTotals  || {};
  const totalModules = data.totalModules || 140;
  // For the header, compute from topicTotals so it matches what's shown per card
  const displayTotal = Object.values(topicTotals).reduce((a: number, b: any) => a + Number(b), 0) || totalModules;
  const hldPct = Math.min(100, Math.round((progress.modulesCompleted / displayTotal) * 100));

  return (
    <div style={{ minHeight:'100vh', background:'#F8FAFC' }}>
      <AdminNav />
      <main className="adm-page">
        <button className="adm-btn adm-btn--outline adm-btn--small" style={{ marginBottom:'1.25rem' }} onClick={() => navigate(-1)}>← Back</button>

        {/* Section A — Personal Info */}
        <div className="adm-card">
          <h2 className="adm-card__title">Personal Information</h2>
          <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(200px,1fr))', gap:'1rem' }}>
            {[['Username', user.username], ['Email', user.email], ['User ID', user._id],
              ['Registered', new Date(user.createdAt).toLocaleDateString()],
              ['Status', user.accountStatus]].map(([k, v]) => (
              <div key={k as string} style={{ minWidth:0 }}>
                <div style={{ fontSize:'0.75rem', color:'#9CA3AF', fontWeight:600, textTransform:'uppercase' }}>{k}</div>
                <div style={{ fontWeight:700, color:'#1E1B4B', marginTop:2, wordBreak:'break-all', overflow:'hidden' }}>{v}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Section B — Login Activity */}
        <div className="adm-card">
          <h2 className="adm-card__title">Login Activity</h2>
          <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(160px,1fr))', gap:'1rem', marginBottom:'1.25rem' }}>
            {[['Total Logins', sessions.total],
              ['Last Login', sessions.lastLogin ? new Date(sessions.lastLogin).toLocaleString() : 'Never'],
              ['Last Logout', sessions.lastLogout ? new Date(sessions.lastLogout).toLocaleString() : '—']].map(([k, v]) => (
              <div key={k as string}>
                <div style={{ fontSize:'0.75rem', color:'#9CA3AF', fontWeight:600, textTransform:'uppercase' }}>{k}</div>
                <div style={{ fontWeight:700, color:'#1E1B4B', marginTop:2 }}>{v}</div>
              </div>
            ))}
          </div>
          {sessions.history.length > 0 && (
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead><tr><th>Login</th><th>Logout</th><th>Duration</th></tr></thead>
                <tbody>
                  {sessions.history.slice(0, 5).map((s: any, i: number) => (
                    <tr key={i}>
                      <td>{s.loginAt ? new Date(s.loginAt).toLocaleString() : '—'}</td>
                      <td>{s.logoutAt ? new Date(s.logoutAt).toLocaleString() : '—'}</td>
                      <td>{s.durationSeconds ? `${Math.round(s.durationSeconds / 60)} min` : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Section C — Learning Progress */}
        <div className="adm-card">
          <h2 className="adm-card__title">Learning Progress</h2>
          <div style={{ marginBottom:'1rem' }}>
            <div style={{ display:'flex', justifyContent:'space-between', fontSize:'0.85rem', fontWeight:700, marginBottom:4 }}>
              <span>HLD Completion</span>
              <span style={{ color:'#7C5CFC' }}>{hldPct}% — {progress.modulesCompleted} of {displayTotal} modules</span>
            </div>
            <div className="adm-progress"><div className="adm-progress__fill" style={{ width:`${hldPct}%` }}/></div>
          </div>
          <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(220px,1fr))', gap:'0.75rem' }}>
            {Object.entries(progress.topicProgress).map(([slug, tp]: [string, any]) => {
              const completed  = tp.completed.length;
              // Use actual DB count; if not available yet, use completed count itself
              const topicTotal = topicTotals[slug] || completed || 10;
              const pct = Math.min(100, Math.round((completed / topicTotal) * 100));
              return (
                <div key={slug} style={{ background:'white', borderRadius:10, padding:'0.75rem', border:'1px solid #E5E7EB' }}>
                  <div style={{ fontSize:'0.82rem', fontWeight:800, color:'#1E1B4B', marginBottom:6 }}>{TOPIC_LABELS[slug] || slug}</div>
                  <div className="adm-progress">
                    <div className="adm-progress__fill" style={{ width:`${pct}%`, background: pct===100?'#22c55e':'#7C5CFC' }}/>
                  </div>
                  <div style={{ fontSize:'0.75rem', color:'#4B5563', marginTop:4, fontWeight:600 }}>
                    {completed}/{topicTotal} modules · {pct}%
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Section D — Module Tests */}
        <div className="adm-card">
          <h2 className="adm-card__title">Module-wise Test Performance</h2>
          <div style={{ display:'flex', gap:'2rem', marginBottom:'1rem' }}>
            <div><div style={{ fontSize:'1.5rem', fontWeight:800, color:'#7C5CFC' }}>{moduleTests.total}</div><div style={{ fontSize:'0.78rem', color:'#9CA3AF' }}>Attempts</div></div>
            <div><div style={{ fontSize:'1.5rem', fontWeight:800, color:'#22c55e' }}>{moduleTests.passed}</div><div style={{ fontSize:'0.78rem', color:'#9CA3AF' }}>Passed</div></div>
          </div>
          {moduleTests.attempts.length > 0 && (
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead><tr><th>Topic</th><th>#</th><th>Score</th><th>Passed</th><th>Date</th></tr></thead>
                <tbody>
                  {moduleTests.attempts.slice(0, 10).map((a: any, i: number) => (
                    <tr key={i}>
                      <td>{TOPIC_LABELS[a.topicSlug] || a.topicSlug}</td>
                      <td>{a.attemptNumber}</td>
                      <td>{a.score?.toFixed(1)}%</td>
                      <td><span className={`adm-badge adm-badge--${a.passed?'green':'red'}`}>{a.passed?'Yes':'No'}</span></td>
                      <td style={{ fontSize:'0.8rem', color:'#9CA3AF' }}>{a.submittedAt ? new Date(a.submittedAt).toLocaleDateString() : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Section E — Weekly Tests */}
        <div className="adm-card">
          <h2 className="adm-card__title">Weekly Test Performance</h2>
          <div style={{ display:'flex', gap:'2rem', marginBottom:'1rem' }}>
            <div><div style={{ fontSize:'1.5rem', fontWeight:800, color:'#7C5CFC' }}>{weeklyTests.total}</div><div style={{ fontSize:'0.78rem', color:'#9CA3AF' }}>Total Tests</div></div>
            {weeklyTests.results[0] && <div><div style={{ fontSize:'1.5rem', fontWeight:800, color:'#0284C7' }}>{weeklyTests.results[0].score_percent?.toFixed(1)}%</div><div style={{ fontSize:'0.78rem', color:'#9CA3AF' }}>Latest Score</div></div>}
          </div>
          {weeklyTests.results.length > 0 && (
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead><tr><th>Grade</th><th>Score</th><th>Correct</th><th>Date</th></tr></thead>
                <tbody>
                  {weeklyTests.results.slice(0, 10).map((r: any, i: number) => (
                    <tr key={i}>
                      <td><span className={`adm-badge adm-badge--${['A','B'].includes(r.grade)?'green':r.grade==='F'?'red':'yellow'}`}>{r.grade}</span></td>
                      <td>{r.score_percent?.toFixed(1)}%</td>
                      <td>{r.correct_count}/{r.total_questions}</td>
                      <td style={{ fontSize:'0.8rem', color:'#9CA3AF' }}>{r.submittedAt ? new Date(r.submittedAt).toLocaleDateString() : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};

export default StudentProfile;
