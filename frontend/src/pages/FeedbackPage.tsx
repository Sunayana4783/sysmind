import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AppShell from '../components/AppShell';
import { feedbackAPI } from '../services/api';

const CATEGORIES = [
  { value: 'bug',       label: 'Bug Report' },
  { value: 'technical', label: 'Technical Issue' },
  { value: 'feature',   label: 'Feature Request' },
  { value: 'general',   label: 'General Feedback' },
  { value: 'content',   label: 'Learning Content' },
  { value: 'other',     label: 'Other' },
];

const FeedbackPage: React.FC = () => {
  const navigate = useNavigate();
  const [form, setForm] = useState({ title: '', description: '', category: 'bug', priority: 'medium' });
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.description.trim()) { setError('Title and description are required.'); return; }
    setLoading(true); setError('');
    try {
      const r = await feedbackAPI.submit(form);
      setSuccess(`Ticket submitted! ID: ${(r.data as any).ticket.ticketId}`);
      setForm({ title: '', description: '', category: 'bug', priority: 'medium' });
    } catch (err: any) {
      setError(err?.message || 'Submission failed.');
    } finally { setLoading(false); }
  };

  const fieldStyle: React.CSSProperties = {
    width: '100%',
    border: '1px solid var(--sh-line)',
    borderRadius: 8,
    padding: '9px 12px',
    fontSize: 12,
    boxSizing: 'border-box',
    outline: 'none',
    background: 'var(--sh-panel2)',
    color: 'var(--sh-text)',
    fontFamily: 'DM Sans, sans-serif',
    transition: 'border-color 0.15s',
  };
  const labelStyle: React.CSSProperties = {
    display: 'block',
    fontSize: 10,
    fontWeight: 700,
    color: 'var(--sh-muted)',
    marginBottom: 5,
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
  };

  return (
    <AppShell activePage="Feedback">
      <div className="sh-page-heading">
        <div>
          <span className="sh-eyebrow">HELP &amp; SUPPORT</span>
          <h1>Feedback &amp; Support</h1>
          <p>Report issues, request features or send general feedback.</p>
        </div>
      </div>

      <div style={{ maxWidth: 580 }}>
        {success && (
          <div style={{
            background: 'rgba(88,203,161,0.1)', border: '1px solid rgba(88,203,161,0.35)',
            borderRadius: 10, padding: '12px 16px', marginBottom: 14,
            color: '#72d8b2', fontWeight: 700, fontSize: 12,
            display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12,
          }}>
            <span>{success}</span>
            <button onClick={() => navigate('/my-reports')} style={{
              background: 'rgba(88,203,161,0.2)', color: '#72d8b2', border: 'none',
              borderRadius: 7, padding: '5px 12px', cursor: 'pointer', fontWeight: 700, fontSize: 11,
            }}>View My Reports</button>
          </div>
        )}
        {error && (
          <div style={{
            background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)',
            borderRadius: 10, padding: '10px 14px', marginBottom: 14,
            color: '#f87171', fontWeight: 600, fontSize: 12,
          }}>{error}</div>
        )}

        <form onSubmit={submit} style={{
          background: 'var(--sh-panel)',
          borderRadius: 12,
          border: '1px solid var(--sh-line)',
          padding: '20px',
          boxShadow: '0 2px 10px rgba(0,0,0,0.07)',
        }}>
          <div style={{ marginBottom: 14 }}>
            <label style={labelStyle}>Title *</label>
            <input
              value={form.title}
              onChange={e => setForm({ ...form, title: e.target.value })}
              placeholder="Brief title for your issue…"
              style={fieldStyle}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 14 }}>
            <div>
              <label style={labelStyle}>Category</label>
              <select value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}
                style={fieldStyle}>
                {CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
              </select>
            </div>
            <div>
              <label style={labelStyle}>Priority</label>
              <select value={form.priority} onChange={e => setForm({ ...form, priority: e.target.value })}
                style={fieldStyle}>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>
          </div>

          <div style={{ marginBottom: 18 }}>
            <label style={labelStyle}>Description *</label>
            <textarea
              value={form.description}
              onChange={e => setForm({ ...form, description: e.target.value })}
              rows={5}
              placeholder="Describe the issue in detail…"
              style={{ ...fieldStyle, resize: 'vertical' }}
            />
          </div>

          <div style={{ display: 'flex', gap: 10 }}>
            <button type="submit" disabled={loading} className="sh-btn-primary">
              {loading ? 'Submitting…' : 'Submit Ticket'}
            </button>
            <button type="button" onClick={() => navigate('/my-reports')} className="sh-btn-outline">
              View My Reports
            </button>
          </div>
        </form>
      </div>
    </AppShell>
  );
};

export default FeedbackPage;
