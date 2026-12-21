import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users, CheckCircle2, BookOpen, ClipboardList,
  FileText, BarChart2, Settings, Activity, ChevronRight,
} from 'lucide-react';
import AppShell from '../../components/AppShell';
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
    { label: 'Total Students',       value: stats.totalUsers,        Icon: Users,          color: '#4F46E5', bg: '#EEF2FF' },
    { label: 'Active Accounts',      value: stats.activeUsers,       Icon: Activity,       color: '#059669', bg: '#ECFDF5' },
    { label: 'Modules Completed',    value: stats.totalModulesDone,  Icon: CheckCircle2,   color: '#0284C7', bg: '#EFF6FF' },
    { label: 'Module Quiz Attempts', value: stats.totalQuizzesTaken, Icon: ClipboardList,  color: '#D97706', bg: '#FFFBEB' },
    { label: 'Weekly Tests Taken',   value: stats.totalWeeklyTests,  Icon: BarChart2,      color: '#7C3AED', bg: '#F5F3FF' },
  ] : [];

  const quickLinks = [
    { label: 'Student Activity',  path: '/admin/student-activity', Icon: Activity,     desc: 'Monitor login & learning activity' },
    { label: 'Feedback Resolver', path: '/admin/feedback',         Icon: FileText,     desc: 'Manage and resolve support tickets' },
    { label: 'User Management',   path: '/admin/users',            Icon: Users,        desc: 'View and manage user accounts' },
    { label: 'Analytics',         path: '/admin/analytics',        Icon: BarChart2,    desc: 'Learning and test performance data' },
    { label: 'Learning Interface',path: '/admin/learning',         Icon: BookOpen,     desc: 'Browse all 14 HLD learning modules' },
  ];

  return (
    <AppShell activePage="Admin overview">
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
                <div key={c.label} className="adm-stat-card" style={{ '--card-color': c.color, '--card-bg': c.bg } as React.CSSProperties}>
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
