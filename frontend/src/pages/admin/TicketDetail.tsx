import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import AdminNav from '../../components/AdminNav';
import { adminAPI } from '../../services/api';
import './Admin.css';

const STATUSES = ['submitted','under_review','in_progress','resolved','not_solved','reopened'];
const STATUS_LABELS: Record<string,string> = { submitted:'Submitted', under_review:'Under Review', in_progress:'In Progress', resolved:'Resolved', not_solved:'Not Solved', reopened:'Reopened' };
const STATUS_CLS: Record<string,string> = { submitted:'blue', under_review:'yellow', in_progress:'purple', resolved:'green', not_solved:'red', reopened:'yellow' };

const TicketDetail: React.FC = () => {
  const { ticketId } = useParams<{ ticketId: string }>();
  const navigate = useNavigate();
  const [ticket, setTicket] = useState<any>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [newStatus, setNewStatus] = useState('');
  const [statusNote, setStatusNote] = useState('');
  const [comment, setComment] = useState('');
  const [visibility, setVisibility] = useState<'public'|'internal'>('public');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');

  const reload = () => {
    if (!ticketId) return;
    adminAPI.getFeedbackTicket(ticketId)
      .then(r => { setTicket(r.data.ticket); setMessages(r.data.messages); setNewStatus(r.data.ticket.status); })
      .catch(() => {}).finally(() => setLoading(false));
  };
  useEffect(() => { reload(); }, [ticketId]);

  const updateStatus = async () => {
    if (!ticketId || !newStatus) return;
    setSaving(true);
    try {
      await adminAPI.updateTicketStatus(ticketId, newStatus, statusNote);
      setMsg('Status updated.'); setStatusNote(''); reload();
    } catch { setMsg('Failed to update status.'); } finally { setSaving(false); }
  };

  const addComment = async () => {
    if (!ticketId || !comment.trim()) return;
    setSaving(true);
    try {
      await adminAPI.addComment(ticketId, comment.trim(), visibility);
      setMsg('Comment added.'); setComment(''); reload();
    } catch { setMsg('Failed to add comment.'); } finally { setSaving(false); }
  };

  if (loading) return <div style={{ minHeight:'100vh', background:'#F8FAFC' }}><AdminNav/><div className="adm-loading"><div className="adm-spinner"/></div></div>;
  if (!ticket) return <div style={{ minHeight:'100vh', background:'#F8FAFC' }}><AdminNav/><div className="adm-page"><p>Ticket not found.</p></div></div>;

  return (
    <div style={{ minHeight:'100vh', background:'#F8FAFC' }}>
      <AdminNav/>
      <main className="adm-page">
        <button className="adm-btn adm-btn--outline adm-btn--small" style={{ marginBottom:'1.25rem' }} onClick={() => navigate(-1)}>← Back</button>

        {/* Header */}
        <div className="adm-card">
          <div style={{ display:'flex', justifyContent:'space-between', flexWrap:'wrap', gap:'0.75rem' }}>
            <div>
              <div style={{ fontFamily:'monospace', fontSize:'0.8rem', color:'#9CA3AF' }}>{ticket.ticketId}</div>
              <h2 style={{ margin:'0.25rem 0 0.5rem', fontSize:'1.2rem', fontWeight:800, color:'#1E1B4B' }}>{ticket.title}</h2>
              <div style={{ display:'flex', gap:'0.5rem', flexWrap:'wrap' }}>
                <span className={`adm-badge adm-badge--${STATUS_CLS[ticket.status] || 'gray'}`}>{STATUS_LABELS[ticket.status] || ticket.status}</span>
                <span className="adm-badge adm-badge--gray">{ticket.category}</span>
                <span className={`adm-badge adm-badge--${ticket.priority==='high'?'red':ticket.priority==='medium'?'yellow':'green'}`}>{ticket.priority}</span>
              </div>
            </div>
            <div style={{ textAlign:'right', fontSize:'0.82rem', color:'#9CA3AF' }}>
              <div>By: <strong>{ticket.userId?.username}</strong> ({ticket.userId?.email})</div>
              <div>{new Date(ticket.createdAt).toLocaleString()}</div>
            </div>
          </div>
          <p style={{ margin:'1rem 0 0', color:'#374151', lineHeight:1.6 }}>{ticket.description}</p>
        </div>

        <div style={{ display:'grid', gridTemplateColumns:'1fr 320px', gap:'1.25rem', alignItems:'start' }}>
          {/* Messages */}
          <div>
            <div className="adm-card">
              <h3 className="adm-card__title">Conversation</h3>
              {messages.length === 0 && <p style={{ color:'#9CA3AF' }}>No messages yet.</p>}
              {messages.map((m: any) => (
                <div key={m._id} style={{
                  background: m.visibility==='internal' ? '#FFFBEB' : m.senderRole==='admin' ? '#EEF2FF' : '#F9FAFB',
                  border:`1px solid ${m.visibility==='internal'?'#FDE68A':m.senderRole==='admin'?'#C7D2FE':'#E5E7EB'}`,
                  borderRadius:12, padding:'0.875rem 1rem', marginBottom:'0.75rem',
                }}>
                  <div style={{ display:'flex', justifyContent:'space-between', fontSize:'0.78rem', marginBottom:4 }}>
                    <span style={{ fontWeight:700 }}>{m.senderId?.username || '?'} <span style={{ color:'#9CA3AF', fontWeight:400 }}>({m.senderRole})</span></span>
                    <span style={{ color:'#9CA3AF' }}>{new Date(m.createdAt).toLocaleString()}</span>
                  </div>
                  {m.visibility === 'internal' && <div style={{ fontSize:'0.72rem', color:'#B45309', fontWeight:700, marginBottom:4 }}>⚠ Internal note (admin only)</div>}
                  <p style={{ margin:0, color:'#374151', lineHeight:1.55 }}>{m.message}</p>
                </div>
              ))}

              {/* Add comment */}
              <div style={{ marginTop:'1rem', borderTop:'1px solid #F3F4F6', paddingTop:'1rem' }}>
                <div style={{ display:'flex', gap:'0.5rem', marginBottom:'0.5rem' }}>
                  <label style={{ fontSize:'0.82rem', fontWeight:600 }}>
                    <input type="radio" name="vis" value="public" checked={visibility==='public'} onChange={() => setVisibility('public')}/> Public reply
                  </label>
                  <label style={{ fontSize:'0.82rem', fontWeight:600, marginLeft:'0.75rem' }}>
                    <input type="radio" name="vis" value="internal" checked={visibility==='internal'} onChange={() => setVisibility('internal')}/> Internal note
                  </label>
                </div>
                <textarea rows={3} value={comment} onChange={e => setComment(e.target.value)} placeholder="Write a comment…"
                  style={{ width:'100%', borderRadius:10, border:'1.5px solid #E5E7EB', padding:'0.75rem', fontSize:'0.875rem', resize:'vertical', boxSizing:'border-box' }}/>
                <button className="adm-btn adm-btn--primary" style={{ marginTop:'0.5rem' }} disabled={saving || !comment.trim()} onClick={addComment}>
                  {saving ? 'Sending…' : 'Send'}
                </button>
              </div>
            </div>
          </div>

          {/* Right sidebar */}
          <div>
            {/* Status update */}
            <div className="adm-card">
              <h3 className="adm-card__title">Update Status</h3>
              <select className="adm-select" style={{ width:'100%', marginBottom:'0.75rem' }} value={newStatus} onChange={e => setNewStatus(e.target.value)}>
                {STATUSES.map(s => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
              </select>
              <textarea rows={2} value={statusNote} onChange={e => setStatusNote(e.target.value)}
                placeholder="Resolution note (optional)…"
                style={{ width:'100%', borderRadius:10, border:'1.5px solid #E5E7EB', padding:'0.75rem', fontSize:'0.875rem', resize:'vertical', boxSizing:'border-box', marginBottom:'0.75rem' }}/>
              <button className="adm-btn adm-btn--primary" style={{ width:'100%' }} disabled={saving} onClick={updateStatus}>
                {saving ? 'Saving…' : 'Save Status'}
              </button>
              {msg && <p style={{ marginTop:'0.5rem', fontSize:'0.82rem', color:'#059669' }}>{msg}</p>}
            </div>

            {/* Status history */}
            <div className="adm-card">
              <h3 className="adm-card__title">Status History</h3>
              {ticket.statusHistory?.map((h: any, i: number) => (
                <div key={i} style={{ fontSize:'0.8rem', borderLeft:'2px solid #E5E7EB', paddingLeft:'0.75rem', marginBottom:'0.5rem' }}>
                  <div style={{ fontWeight:700 }}>{STATUS_LABELS[h.toStatus] || h.toStatus}</div>
                  {h.note && <div style={{ color:'#6B7280' }}>{h.note}</div>}
                  <div style={{ color:'#9CA3AF' }}>{new Date(h.changedAt).toLocaleString()}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default TicketDetail;
