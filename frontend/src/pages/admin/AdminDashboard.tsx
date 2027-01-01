import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users, CheckCircle2, BookOpen, ClipboardList,
  FileText, BarChart2, Activity, ChevronRight, Mail,
  UserPlus, X,
} from 'lucide-react';
import AppShell from '../../components/AppShell';
import { adminAPI } from '../../services/api';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import './Admin.css';

interface Stats { totalUsers:number; activeUsers:number; totalModulesDone:number; totalQuizzesTaken:number; totalWeeklyTests:number; }

// ── Invite Modal ──────────────────────────────────────────────────────────────
const InviteModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [username, setUsername] = useState('');
  const [email,    setEmail]    = useState('');
  const [sending,  setSending]  = useState(false);
  const [result,   setResult]   = useState<{ ok: boolean; msg: string } | null>(null);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !email.trim()) return;
    setSending(true); setResult(null);
    try {
      const r = await api.post('/auth/invite', { username: username.trim(), email: email.trim() });
      setResult({ ok: true, msg: (r.data as any).message || 'Invitation sent!' });
      setUsername(''); setEmail('');
    } catch (err: any) {
      setResult({ ok: false, msg: err?.response?.data?.message || 'Failed to send invitation.' });
    } finally { setSending(false); }
  };

  return (
    <div style={{
      position:'fixed', inset:0, zIndex:9999,
      background:'rgba(0,0,0,0.6)', backdropFilter:'blur(4px)',
      display:'flex', alignItems:'center', justifyContent:'center', padding:16,
    }}>
      <div style={{
        background:'var(--sh-panel)', border:'1px solid var(--sh-line)',
        borderRadius:16, padding:'28px 28px', maxWidth:440, width:'100%',
        boxShadow:'0 20px 60px rgba(0,0,0,0.4)', position:'relative',
      }}>
        {/* Close */}
        <button onClick={onClose} style={{
          position:'absolute', top:14, right:14,
          background:'none', border:'none', color:'var(--sh-muted)',
          cursor:'pointer', display:'grid', placeItems:'center',
        }}><X size={18} /></button>

        {/* Header */}
        <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:20 }}>
          <div style={{ width:36, height:36, borderRadius:10, background:'rgba(147,133,255,0.12)', display:'grid', placeItems:'center' }}>
            <UserPlus size={18} color="#9385ff" />
          </div>
          <div>
            <h3 style={{ fontFamily:'Manrope,sans-serif', fontSize:15, fontWeight:800, color:'var(--sh-text)', margin:0 }}>
              Invite User
            </h3>
            <p style={{ fontSize:11, color:'var(--sh-muted)', margin:0 }}>
              A secure invitation link will be emailed to them.
            </p>
          </div>
        </div>

        {result && (
          <div style={{
            background: result.ok ? 'rgba(34,197,94,0.1)' : 'rgba(239,68,68,0.1)',
            border: `1px solid ${result.ok ? 'rgba(34,197,94,0.3)' : 'rgba(239,68,68,0.3)'}`,
            borderRadius:8, padding:'10px 14px', marginBottom:16,
            color: result.ok ? '#72d8b2' : '#f87171', fontSize:12, fontWeight:600,
          }}>{result.msg}</div>
        )}

        <form onSubmit={handleSend} style={{ display:'flex', flexDirection:'column', gap:14 }}>
          <div style={{ display:'flex', flexDirection:'column', gap:5 }}>
            <label style={{ fontSize:10, fontWeight:700, color:'var(--sh-muted)', textTransform:'uppercase', letterSpacing:'0.5px' }}>
              Username
            </label>
            <input
              value={username}
              onChange={e => setUsername(e.target.value)}
              placeholder="e.g. Snehitha"
              required
              style={{
                background:'var(--sh-panel2)', border:'1px solid var(--sh-line)',
                borderRadius:8, padding:'9px 12px', fontSize:12, color:'var(--sh-text)',
                fontFamily:'DM Sans,sans-serif', outline:'none',
              }}
            />
          </div>

          <div style={{ display:'flex', flexDirection:'column', gap:5 }}>
            <label style={{ fontSize:10, fontWeight:700, color:'var(--sh-muted)', textTransform:'uppercase', letterSpacing:'0.5px' }}>
              Email address
            </label>
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="e.g. snehitha@gmail.com"
              required
              style={{
                background:'var(--sh-panel2)', border:'1px solid var(--sh-line)',
                borderRadius:8, padding:'9px 12px', fontSize:12, color:'var(--sh-text)',
                fontFamily:'DM Sans,sans-serif', outline:'none',
              }}
            />
          </div>

          <div style={{
            background:'rgba(147,133,255,0.06)', border:'1px solid rgba(147,133,255,0.18)',
            borderRadius:8, padding:'10px 12px', fontSize:11, color:'var(--sh-muted)', lineHeight:1.6,
          }}>
            The user will receive a secure email with an invitation link valid for <strong style={{ color:'var(--sh-text)' }}>72 hours</strong>.
            They will set their own password — no temporary password is shared.
          </div>

          <div style={{ display:'flex', gap:10, marginTop:4 }}>
            <button type="submit" disabled={sending} style={{
              flex:1, background:'linear-gradient(120deg,#7669ec,#5c7fe9)',
              color:'#fff', border:'none', borderRadius:8, padding:'10px',
              fontSize:12, fontWeight:700, cursor: sending ? 'not-allowed' : 'pointer',
              opacity: sending ? 0.65 : 1,
            }}>
              {sending ? 'Sending…' : <><Mail size={14} style={{ marginRight:6, verticalAlign:'middle' }} />Send Invitation</>}
            </button>
            <button type="button" onClick={onClose} style={{
              background:'transparent', border:'1px solid var(--sh-line)',
              color:'var(--sh-muted)', borderRadius:8, padding:'10px 16px',
              fontSize:12, fontWeight:600, cursor:'pointer',
            }}>Cancel</button>
          </div>
        </form>
      </div>
    </div>
  );
};

// ── Main Dashboard ────────────────────────────────────────────────────────────
const AdminDashboard: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [stats,      setStats]      = useState<Stats | null>(null);
  const [loading,    setLoading]    = useState(true);
  const [showInvite, setShowInvite] = useState(false);

  useEffect(() => {
    adminAPI.getStats().then(r => setStats(r.data)).catch(() => {}).finally(() => setLoading(false));
  }, []);

  const cards = stats ? [
    { label: 'Total Students',       value: stats.totalUsers,        Icon: Users,         color: '#4F46E5', bg: '#EEF2FF' },
    { label: 'Active Accounts',      value: stats.activeUsers,       Icon: Activity,      color: '#059669', bg: '#ECFDF5' },
    { label: 'Modules Completed',    value: stats.totalModulesDone,  Icon: CheckCircle2,  color: '#0284C7', bg: '#EFF6FF' },
    { label: 'Module Quiz Attempts', value: stats.totalQuizzesTaken, Icon: ClipboardList, color: '#D97706', bg: '#FFFBEB' },
    { label: 'Weekly Tests Taken',   value: stats.totalWeeklyTests,  Icon: BarChart2,     color: '#7C3AED', bg: '#F5F3FF' },
  ] : [];

  const quickLinks = [
    { label: 'Student Activity',  path: '/admin/student-activity', Icon: Activity,    desc: 'Monitor login & learning activity' },
    { label: 'Feedback Resolver', path: '/admin/feedback',         Icon: FileText,    desc: 'Manage and resolve support tickets' },
    { label: 'User Management',   path: '/admin/users',            Icon: Users,       desc: 'View and manage user accounts' },
    { label: 'Analytics',         path: '/admin/analytics',        Icon: BarChart2,   desc: 'Learning and test performance data' },
    { label: 'Learning Interface',path: '/admin/learning',         Icon: BookOpen,    desc: 'Browse all 14 HLD learning modules' },
  ];

  return (
    <AppShell activePage="Admin overview">
      {showInvite && <InviteModal onClose={() => setShowInvite(false)} />}

      <main className="adm-page">
        <div className="adm-page__header" style={{ display:'flex', alignItems:'flex-start', justifyContent:'space-between', flexWrap:'wrap', gap:12 }}>
          <div>
            <h1 className="adm-page__title">Admin Overview</h1>
            <p className="adm-page__sub">Welcome back, {user?.username}. Here's your platform at a glance.</p>
          </div>
          {/* Invite button — prominent, always visible */}
          <button
            onClick={() => setShowInvite(true)}
            style={{
              display:'inline-flex', alignItems:'center', gap:8,
              background:'linear-gradient(120deg,#7669ec,#5c7fe9)',
              color:'#fff', border:'none', borderRadius:9, padding:'10px 18px',
              fontSize:12, fontWeight:700, cursor:'pointer',
              boxShadow:'0 4px 14px rgba(118,105,236,0.3)',
              transition:'filter 0.15s',
            }}
          >
            <UserPlus size={15} /> Invite User
          </button>
        </div>

        {loading ? (
          <div className="adm-loading"><div className="adm-spinner"/></div>
        ) : (
          <>
            {/* Stats */}
            <div className="adm-stats-grid">
              {cards.map(c => (
                <div key={c.label} className="adm-stat-card" style={{ '--card-color':c.color, '--card-bg':c.bg } as React.CSSProperties}>
                  <span className="adm-stat-card__icon">
                    <c.Icon size={18} color={c.color} />
                  </span>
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
                  <span className="adm-quick-card__icon">
                    <l.Icon size={18} />
                  </span>
                  <div>
                    <div className="adm-quick-card__label">{l.label}</div>
                    <div className="adm-quick-card__desc">{l.desc}</div>
                  </div>
                  <ChevronRight size={15} style={{ color: 'var(--sh-muted)', flexShrink: 0 }} />
                </button>
              ))}
            </div>
          </>
        )}
      </main>
    </AppShell>
  );
};

export default AdminDashboard;
