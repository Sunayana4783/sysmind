import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import LearningNav from '../components/LearningNav';
import { notificationAPI } from '../services/api';
import '../styles/learning-theme.css';

const Notifications: React.FC = () => {
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState<any[]>([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    notificationAPI.getAll()
      .then(r => { setNotifications(r.data.notifications); setUnread(r.data.unread); })
      .catch(() => {}).finally(() => setLoading(false));
  }, []);

  const markAllRead = async () => {
    await notificationAPI.markAllRead();
    setUnread(0);
    setNotifications(ns => ns.map(n => ({ ...n, isRead: true })));
  };

  const markRead = async (id: string, ticketId?: string) => {
    await notificationAPI.markRead(id);
    setNotifications(ns => ns.map(n => n._id === id ? { ...n, isRead: true } : n));
    setUnread(u => Math.max(0, u - 1));
    if (ticketId) navigate(`/my-report/${ticketId}`);
  };

  return (
    <div className="learn-root">
      <LearningNav />
      <div style={{ maxWidth:600, margin:'0 auto', padding:'2rem 1.25rem' }}>
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:'1.5rem', flexWrap:'wrap', gap:'0.75rem' }}>
          <div>
            <h1 style={{ fontSize:'1.6rem', fontWeight:800, color:'var(--l-text)', margin:'0 0 0.3rem' }}>
              Notifications
              {unread > 0 && <span style={{ background:'#ef4444', color:'white', fontSize:'0.72rem', fontWeight:800, padding:'0.15rem 0.55rem', borderRadius:999, marginLeft:'0.5rem' }}>{unread}</span>}
            </h1>
            <p style={{ color:'var(--l-text-sec)', margin:0 }}>{notifications.length} total</p>
          </div>
          {unread > 0 && (
            <button onClick={markAllRead}
              style={{ background:'transparent', color:'var(--l-primary)', border:'1.5px solid var(--l-border)', borderRadius:10, padding:'0.5rem 1rem', fontWeight:700, cursor:'pointer', fontSize:'0.82rem' }}>
              Mark all read
            </button>
          )}
        </div>

        {loading ? <div style={{ textAlign:'center', padding:'3rem', color:'var(--l-text-sec)' }}>Loading…</div>
          : notifications.length === 0
          ? <div style={{ textAlign:'center', padding:'3rem', color:'var(--l-text-sec)' }}>
              <div style={{ fontSize:'2.5rem', marginBottom:'0.75rem' }}>◑</div>
              <p>No notifications yet.</p>
            </div>
          : notifications.map(n => (
            <div key={n._id}
              onClick={() => markRead(n._id, n.ticketId)}
              style={{
                background: n.isRead ? 'white' : '#EEE9FF',
                border: `1.5px solid ${n.isRead ? '#E5E0EF' : '#C4B5FD'}`,
                borderRadius:14, padding:'1rem 1.25rem', marginBottom:'0.75rem',
                cursor: n.ticketId ? 'pointer' : 'default', transition:'border-color 0.2s',
              }}>
              <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start' }}>
                <div>
                  <div style={{ fontWeight: n.isRead ? 600 : 800, color:'var(--l-text)', fontSize:'0.9rem' }}>{n.title}</div>
                  <div style={{ color:'var(--l-text-sec)', fontSize:'0.82rem', marginTop:2 }}>{n.message}</div>
                </div>
                <div style={{ flexShrink:0, marginLeft:'1rem', textAlign:'right' }}>
                  <div style={{ fontSize:'0.75rem', color:'#9CA3AF' }}>{new Date(n.createdAt).toLocaleString()}</div>
                  {!n.isRead && <span style={{ background:'#7C5CFC', color:'white', fontSize:'0.68rem', fontWeight:800, padding:'0.12rem 0.5rem', borderRadius:999, marginTop:4, display:'inline-block' }}>New</span>}
                </div>
              </div>
            </div>
          ))
        }
      </div>
    </div>
  );
};

export default Notifications;
