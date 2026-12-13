import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import LearningNav from '../components/LearningNav';
import { feedbackAPI } from '../services/api';
import '../styles/learning-theme.css';

const CATEGORIES = [
  { value:'bug',      label:'Bug Report' },
  { value:'technical',label:'Technical Issue' },
  { value:'feature',  label:'Feature Request' },
  { value:'general',  label:'General Feedback' },
  { value:'content',  label:'Learning Content' },
  { value:'other',    label:'Other' },
];

const FeedbackPage: React.FC = () => {
  const navigate = useNavigate();
  const [form, setForm] = useState({ title:'', description:'', category:'bug', priority:'medium' });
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
      setForm({ title:'', description:'', category:'bug', priority:'medium' });
    } catch (err: any) {
      setError(err?.message || 'Submission failed.');
    } finally { setLoading(false); }
  };

  return (
    <div className="learn-root">
      <LearningNav />
      <div style={{ maxWidth:600, margin:'0 auto', padding:'2rem 1.25rem' }}>
        <div style={{ marginBottom:'1.5rem' }}>
          <h1 style={{ fontSize:'1.6rem', fontWeight:800, color:'var(--l-text)', margin:'0 0 0.3rem' }}>Feedback & Support</h1>
          <p style={{ color:'var(--l-text-sec)', margin:0 }}>Report issues, request features or send general feedback.</p>
        </div>

        {success && (
          <div style={{ background:'#ECFDF5', border:'1.5px solid #22c55e', borderRadius:12, padding:'1rem', marginBottom:'1rem', color:'#15803D', fontWeight:700 }}>
            {success}
            <button style={{ marginLeft:'1rem', background:'#22c55e', color:'white', border:'none', borderRadius:8, padding:'0.3rem 0.75rem', cursor:'pointer', fontWeight:700 }} onClick={() => navigate('/my-reports')}>View My Reports</button>
          </div>
        )}
        {error && <div style={{ background:'#FEF2F2', border:'1.5px solid #ef4444', borderRadius:12, padding:'0.875rem 1rem', marginBottom:'1rem', color:'#DC2626', fontWeight:600 }}>{error}</div>}

        <form onSubmit={submit} style={{ background:'white', borderRadius:16, border:'1.5px solid var(--l-border)', padding:'1.5rem', boxShadow:'var(--l-shadow)' }}>
          <div style={{ marginBottom:'1rem' }}>
            <label style={{ display:'block', fontSize:'0.82rem', fontWeight:700, color:'var(--l-text)', marginBottom:4 }}>Title *</label>
            <input value={form.title} onChange={e => setForm({...form, title:e.target.value})}
              placeholder="Brief title for your issue…"
              style={{ width:'100%', border:'1.5px solid var(--l-border)', borderRadius:10, padding:'0.65rem 0.875rem', fontSize:'0.9rem', boxSizing:'border-box', outline:'none' }}/>
          </div>

          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'1rem', marginBottom:'1rem' }}>
            <div>
              <label style={{ display:'block', fontSize:'0.82rem', fontWeight:700, color:'var(--l-text)', marginBottom:4 }}>Category</label>
              <select value={form.category} onChange={e => setForm({...form, category:e.target.value})}
                style={{ width:'100%', border:'1.5px solid var(--l-border)', borderRadius:10, padding:'0.65rem 0.875rem', fontSize:'0.9rem', background:'white' }}>
                {CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
              </select>
            </div>
            <div>
              <label style={{ display:'block', fontSize:'0.82rem', fontWeight:700, color:'var(--l-text)', marginBottom:4 }}>Priority</label>
              <select value={form.priority} onChange={e => setForm({...form, priority:e.target.value})}
                style={{ width:'100%', border:'1.5px solid var(--l-border)', borderRadius:10, padding:'0.65rem 0.875rem', fontSize:'0.9rem', background:'white' }}>
                <option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option>
              </select>
            </div>
          </div>

          <div style={{ marginBottom:'1.25rem' }}>
            <label style={{ display:'block', fontSize:'0.82rem', fontWeight:700, color:'var(--l-text)', marginBottom:4 }}>Description *</label>
            <textarea value={form.description} onChange={e => setForm({...form, description:e.target.value})}
              rows={5} placeholder="Describe the issue in detail…"
              style={{ width:'100%', border:'1.5px solid var(--l-border)', borderRadius:10, padding:'0.65rem 0.875rem', fontSize:'0.9rem', resize:'vertical', boxSizing:'border-box', outline:'none' }}/>
          </div>

          <div style={{ display:'flex', gap:'0.75rem' }}>
            <button type="submit" disabled={loading}
              style={{ background:'var(--l-primary)', color:'white', border:'none', borderRadius:10, padding:'0.72rem 1.75rem', fontWeight:700, cursor:'pointer', fontSize:'0.9rem', opacity:loading?0.6:1 }}>
              {loading ? 'Submitting…' : 'Submit Ticket'}
            </button>
            <button type="button" onClick={() => navigate('/my-reports')}
              style={{ background:'transparent', color:'var(--l-primary)', border:'2px solid var(--l-border)', borderRadius:10, padding:'0.7rem 1.5rem', fontWeight:700, cursor:'pointer', fontSize:'0.9rem' }}>
              View My Reports
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default FeedbackPage;
