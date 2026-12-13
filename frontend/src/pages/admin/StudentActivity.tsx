import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AdminNav from '../../components/AdminNav';
import { adminAPI } from '../../services/api';
import './Admin.css';

interface Student {
  _id: string; username: string; email: string;
  accountStatus: string; createdAt: string;
  modulesCompleted: number; quizzesTaken: number;
  weeklyTests: number; lastActive: string | null;
}

const StudentActivity: React.FC = () => {
  const navigate = useNavigate();
  const [students, setStudents] = useState<Student[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const load = (p = 1, s = search) => {
    setLoading(true);
    adminAPI.getStudentActivity({ search: s, page: p })
      .then(r => { setStudents(r.data.students); setTotal(r.data.total); setPages(r.data.pages); setPage(p); })
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(1, ''); }, []);

  return (
    <div style={{ minHeight:'100vh', background:'#F8FAFC' }}>
      <AdminNav />
      <main className="adm-page">
        <div className="adm-page__header">
          <h1 className="adm-page__title">Student Activity</h1>
          <p className="adm-page__sub">{total} registered students</p>
        </div>

        <div className="adm-toolbar">
          <input className="adm-search" placeholder="Search by name or email…"
            value={search} onChange={e => setSearch(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && load(1, search)} />
          <button className="adm-btn adm-btn--primary" onClick={() => load(1, search)}>Search</button>
          <button className="adm-btn adm-btn--outline" onClick={() => { setSearch(''); load(1, ''); }}>Clear</button>
        </div>

        {loading ? <div className="adm-loading"><div className="adm-spinner"/></div> : (
          <>
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>Name</th><th>Email</th><th>Status</th>
                    <th>Modules</th><th>Quizzes</th><th>Weekly Tests</th>
                    <th>Last Active</th><th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {students.length === 0 && (
                    <tr><td colSpan={8} style={{ textAlign:'center', color:'#9CA3AF', padding:'2rem' }}>No students found</td></tr>
                  )}
                  {students.map(s => (
                    <tr key={s._id}>
                      <td style={{ fontWeight:600 }}>{s.username}</td>
                      <td style={{ color:'#6B7280' }}>{s.email}</td>
                      <td><span className={`adm-badge adm-badge--${s.accountStatus === 'active' ? 'green' : 'red'}`}>{s.accountStatus}</span></td>
                      <td>{s.modulesCompleted}</td>
                      <td>{s.quizzesTaken}</td>
                      <td>{s.weeklyTests}</td>
                      <td style={{ color:'#6B7280', fontSize:'0.82rem' }}>{s.lastActive || 'Never'}</td>
                      <td>
                        <button className="adm-btn adm-btn--outline adm-btn--small"
                          onClick={() => navigate(`/admin/student-activity/${s._id}`)}>
                          View
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {pages > 1 && (
              <div className="adm-pagination">
                <button className="adm-page-btn" disabled={page <= 1} onClick={() => load(page-1)}>‹</button>
                {Array.from({ length: pages }, (_, i) => i + 1).map(p => (
                  <button key={p} className={`adm-page-btn${p === page ? ' adm-page-btn--active' : ''}`} onClick={() => load(p)}>{p}</button>
                ))}
                <button className="adm-page-btn" disabled={page >= pages} onClick={() => load(page+1)}>›</button>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
};

export default StudentActivity;
