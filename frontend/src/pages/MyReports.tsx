import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import LearningNav from '../components/LearningNav';
import { feedbackAPI } from '../services/api';
import '../styles/learning-theme.css';

const STATUS_LABELS: Record<string,string> = { submitted:'Submitted', under_review:'Under Review', in_progress:'In Progress', resolved:'Resolved', not_solved:'Not Solved', reopened:'Reopened' };
const STATUS_COLORS: Record<string,string> = { submitted:'#3B82F6', under_review:'#D97706', in_progress:'#7C3AED', resolved:'#059669', not_solved:'#DC2626', reopened:'#D97706' };

const TicketRow: React.FC<{ ticket: any }> = ({ ticket }) => {
  const navigate = useNavigate();
  const color = STATUS_COLORS[ticket.status] || '#6B7280';
  return (
    <div onClick={() => navigate(`/my-report/${ticket.ticketId}`)}
      style={{ background:'white', border:'1.5px solid #E5E0EF', borderRadius:14, padding:'1.1rem 1.25rem', marginBottom:'0.75rem', cursor:'pointer', transition:'border-color 0.2s, box-shadow 0.2s' }}
      onMouseEnter={e => { (e.currentTarget as HTMLElement).style.borderColor='#7C5CFC'; (e.currentTarget as HTMLElement).style.boxShadow='0 4px 16px rgba(124,92,252,0.1)'; }}
      onMouseLeave={e => { (e.currentTarget as HTMLElement).style.borderColor='#E5E0EF'; (e.currentTarget as HTMLElement).style.boxShadow='none'; }}>
      <div style={{ display:'flex', justifyContent:'space-between', flexWrap:'wrap', gap:'0.5rem' }}>
        <div>
          <div style={{ fontFamily:'monospace', fontSize:'0.75rem', color:'#9CA3AF' }}>{ticket.ticketId}</div>
          <div style={{ fontWeight:700, color:'#24212B', margin:'0.2rem 0' }}>{ticket.title}</div>
          <span style={{ background:`${color}20`, color, fontSize:'0.72rem', fontWeight:700, padding:'0.18rem 0.6rem', borderRadius:999 }}>{STATUS_LABELS[ticket.status] || ticket.status}</span>
        </div>
        <div style={{ fontSize:'0.78rem', color:'#9CA3AF', textAlign:'right', display:'flex', flexDirection:'column', justifyContent:'space-between' }}>
          <div>{new Date(ticket.createdAt).toLocaleDateString()}</div>
          <div style={{ color:'#7C5CFC', fontWeight:800, fontSize:'1rem' }}>→</div>
        </div>
      </div>
    </div>
  );
};

const MyReports: React.FC = () => {
  const navigate = useNavigate();
  const [tickets, setTickets] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    feedbackAPI.getMyTickets().then(r => { setTickets((r.data as any).tickets); setTotal((r.data as any).total); }).catch(() => {}).finally(() => setLoading(false));
  }, []);

  return (
    <div className="learn-root">
      <LearningNav />
      <div style={{ maxWidth:640, margin:'0 auto', padding:'2rem 1.25rem' }}>
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:'1.5rem' }}>
          <div>
            <h1 style={{ fontSize:'1.6rem', fontWeight:800, color:'var(--l-text)', margin:'0 0 0.3rem' }}>My Reports</h1>
            <p style={{ color:'var(--l-text-sec)', margin:0 }}>{total} tickets submitted</p>
          </div>
          <button onClick={() => navigate('/feedback')}
            style={{ background:'var(--l-primary)', color:'white', border:'none', borderRadius:10, padding:'0.65rem 1.25rem', fontWeight:700, cursor:'pointer', fontSize:'0.875rem' }}>
            New Ticket
          </button>
        </div>

        {loading ? <div style={{ textAlign:'center', padding:'3rem', color:'var(--l-text-sec)' }}>Loading…</div>
          : tickets.length === 0
          ? <div style={{ textAlign:'center', padding:'3rem', color:'var(--l-text-sec)' }}>
              <div style={{ fontSize:'2.5rem', marginBottom:'0.75rem' }}>◆</div>
              <p>No tickets yet. <button style={{ background:'none', border:'none', color:'var(--l-primary)', fontWeight:700, cursor:'pointer' }} onClick={() => navigate('/feedback')}>Submit one now →</button></p>
            </div>
          : tickets.map(t => <TicketRow key={t._id} ticket={t}/>)
        }
      </div>
    </div>
  );
};

export default MyReports;
