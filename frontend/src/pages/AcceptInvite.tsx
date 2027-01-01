/**
 * AcceptInvite — account setup page for invited users.
 *
 * Flow:
 *  1. On mount: read ?token= from URL, call GET /api/auth/invite/validate
 *  2. Prefill email (read-only) from API response
 *  3. User enters password + confirm password
 *  4. POST /api/auth/invite/setup → receives JWT → auto-login → /dashboard
 */
import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import api, { authAPI } from '../services/api';
import '../styles/shell-theme.css';
import './Auth.css';

// Eye icon — same as Login.tsx
const EyeIcon = ({ open }: { open: boolean }) => open ? (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
       strokeLinecap="round" strokeLinejoin="round">
    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
    <circle cx="12" cy="12" r="3"/>
  </svg>
) : (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
       strokeLinecap="round" strokeLinejoin="round">
    <path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94"/>
    <path d="M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19"/>
    <line x1="1" y1="1" x2="23" y2="23"/>
  </svg>
);

type Stage = 'loading' | 'invalid' | 'expired' | 'used' | 'form' | 'success';

const AcceptInvite: React.FC = () => {
  const [searchParams]    = useSearchParams();
  const navigate          = useNavigate();

  const token = searchParams.get('token') || '';

  const [stage,           setStage]           = useState<Stage>('loading');
  const [email,           setEmail]           = useState('');
  const [username,        setUsername]        = useState('');
  const [expiresAt,       setExpiresAt]       = useState<string>('');
  const [password,        setPassword]        = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass,        setShowPass]        = useState(false);
  const [showConfirm,     setShowConfirm]     = useState(false);
  const [error,           setError]           = useState('');
  const [submitting,      setSubmitting]      = useState(false);

  // ── Apply saved theme before render ────────────────────────────────────────
  useEffect(() => {
    const saved = localStorage.getItem('sh_theme') ?? 'dark';
    document.documentElement.setAttribute('data-theme', saved);
    document.body.style.background = 'var(--sh-bg)';
  }, []);

  // ── Validate token on mount ────────────────────────────────────────────────
  useEffect(() => {
    if (!token) { setStage('invalid'); return; }

    api.get(`/auth/invite/validate?token=${encodeURIComponent(token)}`)
      .then(r => {
        const d = r.data as any;
        setEmail(d.email);
        setUsername(d.username);
        setExpiresAt(d.expiresAt);
        setStage('form');
      })
      .catch(err => {
        const status = err?.response?.status;
        const msg    = err?.response?.data?.message || '';
        if (status === 410 && msg.toLowerCase().includes('used'))    setStage('used');
        else if (status === 410 && msg.toLowerCase().includes('expired')) setStage('expired');
        else setStage('invalid');
      });
  }, [token]);

  // ── Password strength helpers ──────────────────────────────────────────────
  const strength = (() => {
    if (!password) return { score: 0, label: '', color: '' };
    let s = 0;
    if (password.length >= 8)          s++;
    if (/[A-Z]/.test(password))        s++;
    if (/[0-9]/.test(password))        s++;
    if (/[^A-Za-z0-9]/.test(password)) s++;
    const map: Record<number, { label: string; color: string }> = {
      1: { label: 'Weak',    color: '#ef4444' },
      2: { label: 'Fair',    color: '#f59e0b' },
      3: { label: 'Good',    color: '#22c55e' },
      4: { label: 'Strong',  color: '#7C5CFC' },
    };
    return { score: s, ...(map[s] || { label: '', color: '' }) };
  })();

  // ── Submit ─────────────────────────────────────────────────────────────────
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (password !== confirmPassword) {
      setError('Passwords do not match.'); return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.'); return;
    }
    if (!/[A-Z]/.test(password)) {
      setError('Password must contain at least one uppercase letter.'); return;
    }
    if (!/[0-9]/.test(password)) {
      setError('Password must contain at least one number.'); return;
    }

    setSubmitting(true);
    try {
      const r = await api.post('/auth/invite/setup', { token, password, confirmPassword });
      const { token: jwt } = r.data as any;

      // Store JWT — AuthContext reads from localStorage on next route load
      localStorage.setItem('token', jwt);

      // Navigate to dashboard; the route's ProtectedRoute will re-validate and grant access
      navigate('/dashboard', { replace: true });
      // Force a full reload so AuthContext re-initialises with the new token
      window.location.href = '/dashboard';
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  // ─────────────────────────────────────────────────────────────────────────
  // Render helpers
  // ─────────────────────────────────────────────────────────────────────────

  const cardStyle: React.CSSProperties = {
    background: 'var(--sh-panel)',
    border: '1px solid var(--sh-line)',
    borderRadius: 14,
    padding: '2.25rem 2rem',
    maxWidth: 420,
    width: '100%',
    boxShadow: '0 8px 32px rgba(0,0,0,0.18)',
    textAlign: 'center' as const,
  };

  if (stage === 'loading') return (
    <div className="auth-page">
      <div style={cardStyle}>
        <div style={{ display:'flex', justifyContent:'center', padding:'2rem' }}>
          <div style={{ width:36, height:36, border:'3px solid rgba(147,133,255,0.2)',
            borderTopColor:'#7C5CFC', borderRadius:'50%', animation:'spin 0.75s linear infinite' }} />
        </div>
        <p style={{ color:'var(--sh-muted)', fontSize:13 }}>Validating your invitation…</p>
      </div>
    </div>
  );

  if (stage === 'invalid') return (
    <div className="auth-page">
      <div style={cardStyle}>
        <div style={{ fontSize:40, marginBottom:12 }}>🔗</div>
        <h2 style={{ fontFamily:'Manrope,sans-serif', fontSize:20, fontWeight:800, color:'var(--sh-text)', margin:'0 0 8px' }}>
          Invalid Invitation
        </h2>
        <p style={{ color:'var(--sh-muted)', fontSize:13, lineHeight:1.6, marginBottom:20 }}>
          This invitation link is not valid. It may have been copied incorrectly.
        </p>
        <Link to="/login" style={{ color:'#7C5CFC', fontSize:13, fontWeight:600 }}>← Go to Login</Link>
      </div>
    </div>
  );

  if (stage === 'expired') return (
    <div className="auth-page">
      <div style={cardStyle}>
        <div style={{ fontSize:40, marginBottom:12 }}>⏰</div>
        <h2 style={{ fontFamily:'Manrope,sans-serif', fontSize:20, fontWeight:800, color:'var(--sh-text)', margin:'0 0 8px' }}>
          Invitation Expired
        </h2>
        <p style={{ color:'var(--sh-muted)', fontSize:13, lineHeight:1.6, marginBottom:20 }}>
          This invitation link has expired. Please ask the administrator to send a new invitation.
        </p>
        <Link to="/login" style={{ color:'#7C5CFC', fontSize:13, fontWeight:600 }}>← Go to Login</Link>
      </div>
    </div>
  );

  if (stage === 'used') return (
    <div className="auth-page">
      <div style={cardStyle}>
        <div style={{ fontSize:40, marginBottom:12 }}>✅</div>
        <h2 style={{ fontFamily:'Manrope,sans-serif', fontSize:20, fontWeight:800, color:'var(--sh-text)', margin:'0 0 8px' }}>
          Already Accepted
        </h2>
        <p style={{ color:'var(--sh-muted)', fontSize:13, lineHeight:1.6, marginBottom:20 }}>
          This invitation has already been used. Your account is active — please log in.
        </p>
        <Link to="/login" style={{
          display:'inline-block', background:'#7C5CFC', color:'white',
          borderRadius:8, padding:'10px 24px', fontWeight:700, fontSize:13,
          textDecoration:'none',
        }}>Go to Login</Link>
      </div>
    </div>
  );

  // ── Main form ──────────────────────────────────────────────────────────────
  return (
    <div className="auth-page">
      <div style={{ ...cardStyle, textAlign: 'left' }}>

        {/* Brand */}
        <div style={{ textAlign:'center', marginBottom:24 }}>
          <div style={{
            display:'inline-flex', alignItems:'center', gap:8,
            background:'linear-gradient(135deg,#7C5CFC,#5b7fe9)',
            borderRadius:12, padding:'8px 16px',
          }}>
            <svg width="20" height="20" viewBox="0 0 16 20" fill="none">
              <path d="M8 0L0 10h6l-1 8 8-10H7L8 0z" fill="#fff"/>
            </svg>
            <span style={{ color:'#fff', fontFamily:'Manrope,sans-serif', fontWeight:800, fontSize:16 }}>
              SysMind
            </span>
          </div>
        </div>

        <h2 style={{
          fontFamily:'Manrope,sans-serif', fontSize:20, fontWeight:800,
          color:'var(--sh-text)', margin:'0 0 4px', textAlign:'center',
        }}>
          Set up your account
        </h2>
        <p style={{ color:'var(--sh-muted)', fontSize:12, textAlign:'center', marginBottom:24 }}>
          Welcome, <strong style={{ color:'var(--sh-text)' }}>{username}</strong>! Create a password to get started.
          {expiresAt && (
            <span style={{ display:'block', marginTop:4, color:'#f59e0b', fontSize:11 }}>
              Link expires {new Date(expiresAt).toLocaleString('en-IN', { day:'numeric', month:'short', hour:'2-digit', minute:'2-digit' })}
            </span>
          )}
        </p>

        {error && (
          <div style={{
            background:'rgba(239,68,68,0.1)', border:'1px solid rgba(239,68,68,0.3)',
            borderRadius:8, padding:'10px 14px', marginBottom:16,
            color:'#f87171', fontSize:12, fontWeight:600,
          }}>{error}</div>
        )}

        <form onSubmit={handleSubmit} style={{ display:'flex', flexDirection:'column', gap:16 }}>

          {/* Email — read-only */}
          <div className="auth-form__group">
            <label className="auth-form__label">Email address</label>
            <input
              type="email"
              value={email}
              readOnly
              className="auth-form__input"
              style={{ opacity:0.7, cursor:'not-allowed', background:'var(--sh-panel2)' }}
            />
            <span style={{ fontSize:10, color:'var(--sh-muted)', marginTop:3 }}>
              Your email is pre-filled and cannot be changed.
            </span>
          </div>

          {/* Password */}
          <div className="auth-form__group">
            <label className="auth-form__label">New password</label>
            <div className="auth-input-wrap">
              <input
                type={showPass ? 'text' : 'password'}
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="Min. 8 chars, 1 uppercase, 1 number"
                className="auth-form__input"
                required
                autoComplete="new-password"
              />
              <button type="button" className="auth-eye-btn" onClick={() => setShowPass(s => !s)}>
                <EyeIcon open={showPass} />
              </button>
            </div>
            {/* Strength bar */}
            {password && (
              <div style={{ marginTop:6 }}>
                <div style={{ height:4, borderRadius:4, background:'var(--sh-line)', overflow:'hidden' }}>
                  <div style={{
                    height:'100%', borderRadius:4,
                    width:`${(strength.score / 4) * 100}%`,
                    background: strength.color,
                    transition:'width 0.3s',
                  }} />
                </div>
                <span style={{ fontSize:10, color: strength.color, marginTop:3, display:'block' }}>
                  {strength.label}
                </span>
              </div>
            )}
          </div>

          {/* Confirm password */}
          <div className="auth-form__group">
            <label className="auth-form__label">Confirm password</label>
            <div className="auth-input-wrap">
              <input
                type={showConfirm ? 'text' : 'password'}
                value={confirmPassword}
                onChange={e => setConfirmPassword(e.target.value)}
                placeholder="Re-enter your password"
                className="auth-form__input"
                required
                autoComplete="new-password"
              />
              <button type="button" className="auth-eye-btn" onClick={() => setShowConfirm(s => !s)}>
                <EyeIcon open={showConfirm} />
              </button>
            </div>
            {confirmPassword && password !== confirmPassword && (
              <span style={{ fontSize:10, color:'#ef4444', marginTop:3, display:'block' }}>
                Passwords do not match
              </span>
            )}
            {confirmPassword && password === confirmPassword && (
              <span style={{ fontSize:10, color:'#22c55e', marginTop:3, display:'block' }}>
                Passwords match ✓
              </span>
            )}
          </div>

          {/* Password requirements */}
          <div style={{
            background:'rgba(147,133,255,0.06)', border:'1px solid rgba(147,133,255,0.18)',
            borderRadius:8, padding:'10px 12px', fontSize:11, color:'var(--sh-muted)', lineHeight:1.7,
          }}>
            Password must be at least <strong>8 characters</strong> and include
            an <strong>uppercase letter</strong> and a <strong>number</strong>.
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="auth-form__submit"
            style={{ marginTop:4 }}
          >
            {submitting ? (
              <><span className="spinner spinner--sm" style={{ marginRight:8 }} />Setting up account…</>
            ) : 'Create Account & Continue'}
          </button>
        </form>

        <p style={{ textAlign:'center', fontSize:12, color:'var(--sh-muted)', marginTop:20 }}>
          Already have an account? <Link to="/login" style={{ color:'#7C5CFC', fontWeight:600 }}>Log in</Link>
        </p>
      </div>
    </div>
  );
};

export default AcceptInvite;
