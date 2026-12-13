import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AdminNav from '../../components/AdminNav';
import { notificationAPI } from '../../services/api';
import './Admin.css';

const AdminNotifications: React.FC = () => {
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState<any[]>([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);

  const load = () => {
    notificationAPI.getAll().then(r => {
      setNotifications(r.data.notifications);
      setUnread(r.data.unread);
    }).catch(() => {}).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const markAllRead = async () => {
    await notificationAPI.markAllRead();
    setUnread(0);
    setNotifications(ns => ns.map(n => ({ ...n, isRead: true })));
  };

  const markRead = async (id: string) => {
    await notificationAPI.markRead(id);
    setNotifications(ns => ns.map(n => n._id === id ? { ...n, isRead: true } : n));
    setUnread(u => Math.max(0, u - 1));
  };

  return (
    <div style={{ minHeight:'100vh', background:'#F8FAFC' }}>
      <AdminNav />
      <main className="adm-page">
        <div className="adm-page__header" style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start' }}>
          <div>
            <h1 className="adm-page__title">Notifications {unread > 0 && <span className="adm-badge adm-badge--red" style={{ fontSize:'0.75rem' }}>{unread} new</span>}</h1>
            <p className="adm-page__sub">{notifications.length} total notifications</p>
          </div>
          {unread > 0 && <button className="adm-btn adm-btn--outline" onClick={markAllRead}>Mark all read</button>}
        </div>

        {loading ? <div className="adm-loading"><div className="adm-spinner"/></div> : (
          <div>
            {notifications.length === 0 && <div className="adm-empty"><div className="adm-empty__icon">◑</div><p>No notifications yet.</p></div>}
            {notifications.map(n => (
              <div key={n._id} onClick={() => { if (!n.isRead) markRead(n._id); if (n.ticketId) navigate(`/admin/feedback/${n.ticketId}`); }}
                style={{
                  background: n.isRead ? 'white' : '#EEF2FF',
                  border: `1.5px solid ${n.isRead ? '#E5E7EB' : '#C7D2FE'}`,
                  borderRadius:12, padding:'1rem 1.25rem', marginBottom:'0.75rem',
                  cursor: n.ticketId ? 'pointer' : 'default',
                  transition:'border-color 0.2s',
                }}>
                <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start' }}>
                  <div>
                    <div style={{ fontWeight: n.isRead ? 600 : 800, color:'#1E1B4B', fontSize:'0.9rem' }}>{n.title}</div>
                    <div style={{ color:'#6B7280', fontSize:'0.83rem', marginTop:2 }}>{n.message}</div>
                  </div>
                  <div style={{ display:'flex', flexDirection:'column', alignItems:'flex-end', gap:4, flexShrink:0, marginLeft:'1rem' }}>
                    <span style={{ fontSize:'0.75rem', color:'#9CA3AF' }}>{new Date(n.createdAt).toLocaleString()}</span>
                    {!n.isRead && <span className="adm-badge adm-badge--blue" style={{ fontSize:'0.68rem' }}>New</span>}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
};

export default AdminNotifications;
