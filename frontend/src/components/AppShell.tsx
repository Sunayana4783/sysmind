/**
 * AppShell — Sidebar + Topbar wrapper for all authenticated pages.
 * Replaces the old Navbar. All protected routes render inside this.
 *
 * Usage:
 *   <AppShell page="Dashboard">
 *     <Dashboard />
 *   </AppShell>
 */
import React, { useState, useEffect, createContext, useContext } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import {
  Activity, ArrowRight, Bell, BookOpen, BrainCircuit,
  ChevronDown, ChevronRight, CircleHelp, GraduationCap,
  LayoutDashboard, LifeBuoy, Menu, MoreHorizontal,
  Search, Settings, ShieldCheck, Sparkles, Target,
  Trophy, Users, Workflow, X, LogOut, FileText,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import '../styles/shell-theme.css';

// ── Theme context (dark/light toggle shared app-wide) ──────────────────────
interface ThemeCtx { dark: boolean; toggle: () => void; }
const ThemeContext = createContext<ThemeCtx>({ dark: true, toggle: () => {} });
export const useShellTheme = () => useContext(ThemeContext);

// ── Toast context ──────────────────────────────────────────────────────────
interface ToastCtx { show: (msg: string) => void; }
const ToastContext = createContext<ToastCtx>({ show: () => {} });
export const useToast = () => useContext(ToastContext);

// ── Nav structure ──────────────────────────────────────────────────────────
const NAV = [
  {
    label: 'Workspace',
    items: [
      { name: 'Overview',         Icon: LayoutDashboard, path: '/dashboard' },
      { name: 'Learning paths',   Icon: BookOpen,        path: '/learning/hld' },
      { name: 'Architecture lab', Icon: Workflow,        path: '/architecture-lab', badge: 'LAB' },
      { name: 'Quizzes',          Icon: CircleHelp,      path: '/weekly-quiz' },
    ],
  },
  {
    label: 'Personal',
    items: [
      { name: 'My progress',   Icon: Target,  path: '/my-progress' },
      { name: 'Achievements',  Icon: Trophy,  path: '/achievements' },
      { name: 'My profile',    Icon: Users,   path: '/profile' },
    ],
  },
  {
    label: 'Support',
    items: [
      { name: 'Feedback',       Icon: FileText,  path: '/feedback' },
      { name: 'Notifications',  Icon: Bell,      path: '/notifications' },
    ],
  },
  {
    label: 'Management',
    items: [
      { name: 'Admin overview', Icon: ShieldCheck, path: '/admin/dashboard' },
    ],
  },
];

// ── AppShell ───────────────────────────────────────────────────────────────
interface AppShellProps {
  children: React.ReactNode;
  /** Active nav item name, used to highlight sidebar */
  activePage?: string;
}

const AppShell: React.FC<AppShellProps> = ({ children, activePage }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [dark, setDark]           = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed]  = useState(() => localStorage.getItem('sh_collapsed') === '1');
  const [toast, setToast]         = useState('');
  const [searchVal, setSearchVal] = useState('');

  const toggleCollapse = () => setCollapsed(c => {
    const next = !c;
    localStorage.setItem('sh_collapsed', next ? '1' : '0');
    return next;
  });

  // Apply theme to <html> so CSS vars kick in
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    document.body.style.background = dark ? '#0a0f1d' : '#f4f6fb';
  }, [dark]);

  // Auto-dismiss toast
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  // Close mobile sidebar on route change
  useEffect(() => { setMobileOpen(false); }, [location.pathname]);

  const handleSearch = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && searchVal.trim()) {
      navigate(`/learning/hld?q=${encodeURIComponent(searchVal.trim())}`);
      setSearchVal('');
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  // Determine active page from pathname if not passed explicitly
  const currentPage = activePage || (() => {
    const p = location.pathname;
    if (p === '/dashboard')       return 'Overview';
    if (p.startsWith('/learning')) return 'Learning paths';
    if (p.startsWith('/architecture-lab')) return 'Architecture lab';
    if (p.startsWith('/weekly-quiz')) return 'Quizzes';
    if (p.startsWith('/my-progress'))  return 'My progress';
    if (p.startsWith('/achievements'))  return 'Achievements';
    if (p.startsWith('/profile'))       return 'My profile';
    if (p.startsWith('/feedback'))      return 'Feedback';
    if (p.startsWith('/notifications')) return 'Notifications';
    if (p.startsWith('/admin'))         return 'Admin overview';
    return 'Overview';
  })();

  const initials = user?.username
    ? user.username.slice(0, 1).toUpperCase()
    : user?.email?.slice(0, 1).toUpperCase() ?? 'S';

  return (
    <ThemeContext.Provider value={{ dark, toggle: () => setDark(d => !d) }}>
      <ToastContext.Provider value={{ show: setToast }}>
        <div className={`sh-app${collapsed ? ' sidebar-collapsed' : ''}`}>

          {/* ── Sidebar ─────────────────────────────────────────── */}
          <aside className={`sh-sidebar${mobileOpen ? ' open' : ''}`}>

            {/* Collapse toggle — desktop only */}
            <button
              className="sh-collapse-btn"
              onClick={toggleCollapse}
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              <ChevronRight size={13} />
            </button>

            {/* Brand */}
            <div className="sh-brand">
              <div className="sh-brand-mark">
                <BrainCircuit size={22} />
              </div>
              <div className="sh-brand-text">
                <b>sysmind</b>
                <small>DESIGN · LEARN · BUILD</small>
              </div>
              <button className="sh-icon-btn sh-mobile-close" onClick={() => setMobileOpen(false)}>
                <X size={17} />
              </button>
            </div>

            {/* Workspace badge */}
            <div className="sh-workspace">
              <div className="sh-avatar">{initials}</div>
              <div className="sh-workspace-info">
                <b>SysMind Workspace</b>
                <small>{user?.email ?? 'Personal workspace'}</small>
              </div>
              <ChevronDown size={14} color="var(--sh-muted)" />
            </div>

            {/* Nav */}
            {NAV.map(group => {
              // Hide admin section for non-admins
              if (group.label === 'Management' && user?.role !== 'admin') return null;
              return (
                <div className="sh-nav-group" key={group.label}>
                  <span className="sh-nav-label">{group.label}</span>
                  {group.items.map(({ name, Icon, path, badge }) => (
                    <Link
                      key={name}
                      to={path}
                      data-label={name}
                      className={`sh-nav-item${currentPage === name ? ' active' : ''}`}
                    >
                      <Icon size={16} />
                      <span>{name}</span>
                      {badge && <span className="sh-nav-badge">{badge}</span>}
                    </Link>
                  ))}
                </div>
              );
            })}

            {/* Bottom section */}
            <div className="sh-sidebar-bottom">
              <div className="sh-upgrade-card">
                <div style={{ color: '#b5aaff', marginBottom: 8 }}>
                  <Sparkles size={16} />
                </div>
                <b>Keep your momentum</b>
                <p>Small daily progress builds strong system designers.</p>
                <button onClick={() => navigate('/learning/hld')}>
                  Explore learning <ArrowRight size={13} />
                </button>
              </div>

              <Link to="/profile" className="sh-nav-item">
                <Settings size={16} />
                <span>Settings</span>
              </Link>
              <Link to="/feedback" className="sh-nav-item">
                <LifeBuoy size={16} />
                <span>Help center</span>
              </Link>

              <div className="sh-user-mini">
                <div className="sh-avatar">{initials}</div>
                <div className="sh-user-mini-info">
                  <b>{user?.username ?? 'Learner'}</b>
                  <small>{user?.email ?? ''}</small>
                </div>
                <button
                  className="sh-icon-btn"
                  title="Logout"
                  onClick={handleLogout}
                  style={{ width: 24, height: 24 }}
                >
                  <LogOut size={14} />
                </button>
              </div>
            </div>
          </aside>

          {/* Mobile scrim */}
          {mobileOpen && (
            <div className="sh-scrim" onClick={() => setMobileOpen(false)} />
          )}

          {/* ── Main ────────────────────────────────────────────── */}
          <main className="sh-main">

            {/* Topbar */}
            <header className="sh-topbar">
              <button className="sh-mobile-menu sh-icon-btn" onClick={() => setMobileOpen(true)}>
                <Menu size={19} />
              </button>

              <div className="sh-crumb">
                <span>Workspace</span>
                <ChevronRight size={13} />
                <b>{currentPage}</b>
              </div>

              <div className="sh-top-actions">
                {/* Search */}
                <label className="sh-search">
                  <Search size={15} />
                  <input
                    placeholder="Search anything..."
                    value={searchVal}
                    onChange={e => setSearchVal(e.target.value)}
                    onKeyDown={handleSearch}
                  />
                  <kbd>⌘ K</kbd>
                </label>

                {/* Theme toggle */}
                <button
                  className="sh-icon-btn"
                  title={dark ? 'Switch to light' : 'Switch to dark'}
                  onClick={() => setDark(d => !d)}
                >
                  <Sparkles size={16} />
                </button>

                {/* Notifications */}
                <button
                  className="sh-icon-btn"
                  title="Notifications"
                  onClick={() => navigate('/notifications')}
                >
                  <Bell size={16} />
                  <span className="sh-notif-dot" />
                </button>

                {/* Avatar */}
                <div
                  className="sh-avatar sh-avatar--round"
                  style={{ cursor: 'pointer' }}
                  onClick={() => navigate('/profile')}
                  title="My profile"
                >
                  {initials}
                </div>
              </div>
            </header>

            {/* Page content */}
            <div className="sh-content">
              {children}
            </div>

            {/* Footer */}
            <footer className="sh-footer">
              <span>© 2026 SysMind</span>
              <span>Built to make system design visual.</span>
              <span>MLRIT Student Project</span>
            </footer>
          </main>

          {/* Toast */}
          {toast && (
            <div className="sh-toast">
              <Activity size={15} />
              {toast}
              <button onClick={() => setToast('')}><X size={13} /></button>
            </div>
          )}
        </div>
      </ToastContext.Provider>
    </ThemeContext.Provider>
  );
};

export default AppShell;
