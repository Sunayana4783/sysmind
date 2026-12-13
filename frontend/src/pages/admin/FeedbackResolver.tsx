import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AdminNav from '../../components/AdminNav';
import { adminAPI } from '../../services/api';
import './Admin.css';

const STATUS_LABELS: Record<string, { label:string; cls:string }> = {
  submitted:    { label:'Submitted',    cls:'blue'   },
  under_review: { label:'Under Review', cls:'yellow' },
  in_progress:  { label:'In Progress',  cls:'purple' },
  resolved:     { label:'Resolved',     cls:'green'  },
  not_solved:   { label:'Not Solved',   cls:'red'    },
  reopened:     { label:'Reopened',     cls:'yellow' },
};
const PRIORITY_CLS: Record<string,string> = { low:'green', medium:'yellow', high:'red' };

const FeedbackResolver: React.FC = () => {
  const navigate = useNavigate();
  const [tickets, setTickets] = useState<any[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [category, setCategory] = useState('');
  const [priority, setPriority] = useState('');
  const [loading, setLoading] = useState(true);

  const load = (p = 1) => {
    setLoading(true);
    const params: any = { page: p, limit: 15 };
    if (search)   params.search   = search;
    if (status)   params.status   = status;
    if (category) params.category = category;
    if (priority) params.priority = priority;
    adminAPI.getFeedbacks(params)
      .then(r => { setTickets(r.data.tickets); setTotal(r.data.total); setPages(r.data.pages); setPage(p); })
      .catch(() => {}).finally(() => setLoading(false));
  };

  useEffect(() => {
    adminAPI.getFeedbackStats().then(r => setStats(r.data)).catch(() => {});
    load(1);
  }, []);

  return (
    <div style={{ minHeight:'100vh', background:'#F8FAFC' }}>
      <AdminNav />
      <main className="adm-page">
        <div className="adm-page__header">
          <h1 className="adm-page__title">Feedback Resolver</h1>
          <p className="adm-page__sub">{total} tickets total</p>
        </div>

        {/* Stats row */}
        {stats && (
          <div className="adm-stats-grid" style={{ marginBottom:'1.5rem' }}>
            {Object.entries(STATUS_LABELS).map(([k, v]) => (
              <div key={k} className="adm-stat-card" style={{ '--card-color':'#7C5CFC','--card-bg':'#F5F3FF' } as React.CSSProperties}>
                <span className={`adm-badge adm-badge--${v.cls}`} style={{ fontSize:'0.8rem', padding:'0.25rem 0.65rem' }}>{v.label}</span>
                <div className="adm-stat-card__value">{(stats as any)[k] || 0}</div>
              </div>
            ))}
          </div>
        )}

        {/* Filters */}
        <div className="adm-toolbar">
          <input className="adm-search" placeholder="Search ticket ID, user, title…" value={search} onChange={e => setSearch(e.target.value)} onKeyDown={e => e.key==='Enter' && load(1)}/>
          <select className="adm-select" value={status} onChange={e => { setStatus(e.target.value); }}>
            <option value="">All Statuses</option>
            {Object.entries(STATUS_LABELS).map(([k,v]) => <option key={k} value={k}>{v.label}</option>)}
          </select>
          <select className="adm-select" value={category} onChange={e => setCategory(e.target.value)}>
            <option value="">All Categories</option>
            {['bug','technical','feature','general','content','other'].map(c => <option key={c} value={c}>{c}</option>)}
          </select>
          <select className="adm-select" value={priority} onChange={e => setPriority(e.target.value)}>
            <option value="">All Priorities</option>
            <option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option>
          </select>
          <button className="adm-btn adm-btn--primary" onClick={() => load(1)}>Filter</button>
          <button className="adm-btn adm-btn--outline" onClick={() => { setSearch(''); setStatus(''); setCategory(''); setPriority(''); setTimeout(() => load(1), 0); }}>Clear</button>
        </div>

        {loading ? <div className="adm-loading"><div className="adm-spinner"/></div> : (
          <>
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr><th>Ticket ID</th><th>User</th><th>Title</th><th>Category</th><th>Priority</th><th>Status</th><th>Date</th><th>Action</th></tr>
                </thead>
                <tbody>
                  {tickets.length === 0 && <tr><td colSpan={8} style={{ textAlign:'center', color:'#9CA3AF', padding:'2rem' }}>No tickets found</td></tr>}
                  {tickets.map(t => (
                    <tr key={t._id}>
                      <td style={{ fontFamily:'monospace', fontSize:'0.8rem' }}>{t.ticketId}</td>
                      <td><div style={{ fontWeight:600 }}>{t.userId?.username || '—'}</div><div style={{ fontSize:'0.75rem', color:'#9CA3AF' }}>{t.userId?.email}</div></td>
                      <td style={{ maxWidth:180, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{t.title}</td>
                      <td><span className="adm-badge adm-badge--gray">{t.category}</span></td>
                      <td><span className={`adm-badge adm-badge--${PRIORITY_CLS[t.priority]}`}>{t.priority}</span></td>
                      <td><span className={`adm-badge adm-badge--${STATUS_LABELS[t.status]?.cls || 'gray'}`}>{STATUS_LABELS[t.status]?.label || t.status}</span></td>
                      <td style={{ fontSize:'0.8rem', color:'#9CA3AF' }}>{new Date(t.createdAt).toLocaleDateString()}</td>
                      <td><button className="adm-btn adm-btn--outline adm-btn--small" onClick={() => navigate(`/admin/feedback/${t.ticketId}`)}>Open</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {pages > 1 && (
              <div className="adm-pagination">
                <button className="adm-page-btn" disabled={page<=1} onClick={() => load(page-1)}>‹</button>
                {Array.from({ length: Math.min(pages, 7) }, (_, i) => i + 1).map(p => (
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

export default FeedbackResolver;
