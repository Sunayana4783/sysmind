import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import LearningNav from '../components/LearningNav';
import { feedbackAPI } from '../services/api';
import '../styles/learning-theme.css';

const STATUS_LABELS: Record<string, string> = {
  submitted: 'Submitted', under_review: 'Under Review',
  in_progress: 'In Progress', resolved: 'Resolved',
  not_solved: 'Not Solved', reopened: 'Reopened',
};
const STATUS_COLORS: Record<string, string> = {
  submitted: '#3B82F6', under_review: '#D97706', in_progress: '#7C3AED',
  resolved: '#059669', not_solved: '#DC2626', reopened: '#D97706',
};

const TicketView: React.FC = () => {
  const { ticketId } = useParams<{ ticketId: string }>();
  const navigate = useNavigate();
  const [ticket, setTicket] = useState<any>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);
  const [reopenReason, setReopenReason] = useState('');
  const [showReopen, setShowReopen] = useState(false);
  const [msg, setMsg] = useState('');

  const reload = () => {
    if (!ticketId) return;
    feedbackAPI.getTicket(ticketId)
      .then(r => { setTicket((r.data as any).ticket); setMessages((r.data as any).messages); })
      .catch(() => {}).finally(() => setLoading(false));
  };

  useEffect(() => { reload(); }, [ticketId]);

  const sendReply = async () => {
    if (!ticketId || !reply.trim()) return;
    setSending(true);
    try {
      await feedbackAPI.reply(ticketId, reply.trim());
      setReply(''); setMsg('Reply sent.'); reload();
    } catch { setMsg('Failed to send reply.'); }
    finally { setSending(false); }
  };

  const requestReopen = async () => {
    if (!ticketId || !reopenReason.trim()) return;
    setSending(true);
    try {
      await feedbackAPI.reopen(ticketId, reopenReason.trim());
      setReopenReason(''); setShowReopen(false); setMsg('Reopen request sent.'); reload();
    } catch (e: any) { setMsg(e?.message || 'Failed.'); }
    finally { setSending(false); }
  };

  if (loading) return (
    <div className="learn-root"><LearningNav />
      <div style={{ display:'flex', justifyContent:'center', padding:'4rem' }}>
        <div style={{ width:36, height:36, border:'4px solid #EEE9FF', borderTopColor:'#7C5CFC', borderRadius:'50%', animation:'spin 0.75s linear infinite' }}/>
      </div>
    </div>
  );
  if (!ticket) return (
    <div className="learn-root"><LearningNav />
      <div style={{ maxWidth:600, margin:'2rem auto', padding:'0 1.25rem' }}>
        <p style={{ color:'#DC2626' }}>Ticket not found.</p>
        <button onClick={() => navigate('/my-reports')} style={{ color:'#7C5CFC', background:'none', border:'none', cursor:'pointer', fontWeight:700 }}>← Back to My Reports</button>
      </div>
    </div>
  );

  const statusColor = STATUS_COLORS[ticket.status] || '#6B7280';
  const isClosed = ['resolved', 'not_solved'].includes(ticket.status);

  return (
    <div className="learn-root">
      <LearningNav />
      <div style={{ maxWidth:680, margin:'0 auto', padding:'2rem 1.25rem 3rem' }}>

        {/* Back */}
        <button onClick={() => navigate('/my-reports')}
          style={{ background:'none', border:'none', color:'#7C5CFC', fontWeight:700, cursor:'pointer', fontSize:'0.875rem', marginBottom:'1.25rem', padding:0 }}>
          ← Back to My Reports
        </button>

        {/* Ticket header */}
        <div style={{ background:'white', borderRadius:16, border:'1.5px solid #E5E0EF', padding:'1.5rem', marginBottom:'1rem', boxShadow:'0 2px 12px rgba(124,92,252,0.07)' }}>
          <div style={{ fontFamily:'monospace', fontSize:'0.75rem', color:'#9CA3AF', marginBottom:4 }}>{ticket.ticketId}</div>
          <h1 style={{ fontSize:'1.2rem', fontWeight:800, color:'#24212B', margin:'0 0 0.75rem' }}>{ticket.title}</h1>
          <div style={{ display:'flex', gap:'0.5rem', flexWrap:'wrap', marginBottom:'1rem' }}>
            <span style={{ background:`${statusColor}20`, color:statusColor, fontSize:'0.72rem', fontWeight:700, padding:'0.2rem 0.65rem', borderRadius:999 }}>{STATUS_LABELS[ticket.status] || ticket.status}</span>
            <span style={{ background:'#F3F4F6', color:'#4B5563', fontSize:'0.72rem', fontWeight:700, padding:'0.2rem 0.65rem', borderRadius:999 }}>{ticket.category}</span>
            <span style={{ background:'#F3F4F6', color:'#4B5563', fontSize:'0.72rem', fontWeight:700, padding:'0.2rem 0.65rem', borderRadius:999 }}>{ticket.priority} priority</span>
          </div>
          <p style={{ color:'#374151', lineHeight:1.65, margin:0 }}>{ticket.description}</p>
          {ticket.resolutionNote && (
            <div style={{ background:'#F0FDF4', border:'1px solid #86EFAC', borderRadius:10, padding:'0.75rem 1rem', marginTop:'1rem' }}>
              <div style={{ fontSize:'0.75rem', fontWeight:700, color:'#15803D', marginBottom:2 }}>Resolution Note</div>
              <p style={{ margin:0, color:'#374151', fontSize:'0.875rem' }}>{ticket.resolutionNote}</p>
            </div>
          )}
          <div style={{ fontSize:'0.78rem', color:'#9CA3AF', marginTop:'1rem' }}>
            Submitted {new Date(ticket.createdAt).toLocaleString()}
          </div>
        </div>

        {/* Conversation */}
        <div style={{ background:'white', borderRadius:16, border:'1.5px solid #E5E0EF', padding:'1.5rem', marginBottom:'1rem', boxShadow:'0 2px 12px rgba(124,92,252,0.07)' }}>
          <h2 style={{ fontSize:'0.95rem', fontWeight:800, color:'#24212B', margin:'0 0 1rem', paddingBottom:'0.75rem', borderBottom:'1px solid #F3F4F6' }}>Conversation</h2>

          {messages.length === 0 && <p style={{ color:'#9CA3AF', fontSize:'0.875rem' }}>No messages yet. An admin will reply soon.</p>}

          {messages.map((m: any) => (
            <div key={m._id} style={{
              background: m.senderRole === 'admin' ? '#EEE9FF' : '#F9FAFB',
              border: `1px solid ${m.senderRole === 'admin' ? '#C4B5FD' : '#E5E7EB'}`,
              borderRadius:12, padding:'0.875rem 1rem', marginBottom:'0.75rem',
            }}>
              <div style={{ display:'flex', justifyContent:'space-between', fontSize:'0.75rem', marginBottom:4 }}>
                <span style={{ fontWeight:700, color: m.senderRole === 'admin' ? '#7C5CFC' : '#24212B' }}>
                  {m.senderRole === 'admin' ? '⚡ SysMind Support' : 'You'}
                </span>
                <span style={{ color:'#9CA3AF' }}>{new Date(m.createdAt).toLocaleString()}</span>
              </div>
              <p style={{ margin:0, color:'#374151', lineHeight:1.55, fontSize:'0.875rem' }}>{m.message}</p>
            </div>
          ))}

          {/* Reply box — only if ticket is open */}
          {!isClosed && (
            <div style={{ marginTop:'1rem', borderTop:'1px solid #F3F4F6', paddingTop:'1rem' }}>
              <textarea rows={3} value={reply} onChange={e => setReply(e.target.value)}
                placeholder="Write a reply…"
                style={{ width:'100%', border:'1.5px solid #E5E0EF', borderRadius:10, padding:'0.75rem', fontSize:'0.875rem', resize:'vertical', boxSizing:'border-box', outline:'none', fontFamily:'system-ui,sans-serif' }}/>
              <div style={{ display:'flex', gap:'0.75rem', marginTop:'0.5rem' }}>
                <button onClick={sendReply} disabled={sending || !reply.trim()}
                  style={{ background:'#7C5CFC', color:'white', border:'none', borderRadius:10, padding:'0.65rem 1.5rem', fontWeight:700, cursor:'pointer', opacity: (sending||!reply.trim()) ? 0.55 : 1 }}>
                  {sending ? 'Sending…' : 'Send Reply'}
                </button>
              </div>
              {msg && <p style={{ marginTop:'0.5rem', fontSize:'0.82rem', color:'#059669' }}>{msg}</p>}
            </div>
          )}

          {/* Reopen — only if closed */}
          {isClosed && (
            <div style={{ marginTop:'1rem', borderTop:'1px solid #F3F4F6', paddingTop:'1rem' }}>
              {!showReopen ? (
                <button onClick={() => setShowReopen(true)}
                  style={{ background:'#FEF3C7', color:'#B45309', border:'1.5px solid #FDE68A', borderRadius:10, padding:'0.6rem 1.25rem', fontWeight:700, cursor:'pointer', fontSize:'0.875rem' }}>
                  Request Reopen
                </button>
              ) : (
                <>
                  <p style={{ fontSize:'0.82rem', color:'#92400E', fontWeight:600, margin:'0 0 0.5rem' }}>Why do you want to reopen this ticket?</p>
                  <textarea rows={2} value={reopenReason} onChange={e => setReopenReason(e.target.value)}
                    placeholder="Explain why the issue is not resolved…"
                    style={{ width:'100%', border:'1.5px solid #FDE68A', borderRadius:10, padding:'0.65rem', fontSize:'0.875rem', resize:'vertical', boxSizing:'border-box' }}/>
                  <div style={{ display:'flex', gap:'0.5rem', marginTop:'0.5rem' }}>
                    <button onClick={requestReopen} disabled={sending || !reopenReason.trim()}
                      style={{ background:'#D97706', color:'white', border:'none', borderRadius:10, padding:'0.6rem 1.25rem', fontWeight:700, cursor:'pointer', opacity:(sending||!reopenReason.trim())?0.55:1 }}>
                      {sending ? 'Sending…' : 'Submit Request'}
                    </button>
                    <button onClick={() => setShowReopen(false)}
                      style={{ background:'transparent', color:'#9CA3AF', border:'1.5px solid #E5E7EB', borderRadius:10, padding:'0.6rem 1.25rem', fontWeight:700, cursor:'pointer' }}>
                      Cancel
                    </button>
                  </div>
                </>
              )}
              {msg && <p style={{ marginTop:'0.5rem', fontSize:'0.82rem', color:'#059669' }}>{msg}</p>}
            </div>
          )}
        </div>

        {/* Status history */}
        {ticket.statusHistory?.length > 0 && (
          <div style={{ background:'white', borderRadius:16, border:'1.5px solid #E5E0EF', padding:'1.25rem 1.5rem' }}>
            <h2 style={{ fontSize:'0.9rem', fontWeight:800, color:'#24212B', margin:'0 0 0.875rem' }}>Status History</h2>
            {ticket.statusHistory.map((h: any, i: number) => (
              <div key={i} style={{ display:'flex', gap:'0.75rem', marginBottom:'0.5rem', fontSize:'0.8rem' }}>
                <div style={{ width:8, height:8, borderRadius:'50%', background:'#7C5CFC', flexShrink:0, marginTop:4 }}/>
                <div>
                  <span style={{ fontWeight:700 }}>{STATUS_LABELS[h.toStatus] || h.toStatus}</span>
                  {h.note && <span style={{ color:'#6B7280' }}> — {h.note}</span>}
                  <div style={{ color:'#9CA3AF' }}>{new Date(h.changedAt).toLocaleString()}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default TicketView;
