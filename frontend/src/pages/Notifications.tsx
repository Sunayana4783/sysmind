import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AppShell from '../components/AppShell';
import { notificationAPI } from '../services/api';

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
    <AppShell activePage="Notifications">
      <div className="sh-page-heading">
        <div>
          <span className="sh-eyebrow">INBOX</span>
          <h1>
            Notifications
            {unread > 0 && (
              <span style={{
                background: '#ef4444', color: 'white',
                fontSize: 10, fontWeight: 800,
                padding: '2px 8px', borderRadius: 999, marginLeft: 10,
                verticalAlign: 'middle',
              }}>{unread}</span>
            )}
          </h1>
          <p>{notifications.length} total</p>
        </div>
        {unread > 0 && (
          <button className="sh-btn-outline" style={{ fontSize: 11 }} onClick={markAllRead}>
            Mark all read
          </button>
        )}
      </div>

      <div style={{ maxWidth: 600 }}>
        {loading ? (
          <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--sh-muted)' }}>Loading…</div>
        ) : notifications.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--sh-muted)' }}>
            <div style={{ fontSize: '2rem', marginBottom: 10 }}>◑</div>
            <p style={{ margin: 0 }}>No notifications yet.</p>
          </div>
        ) : notifications.map(n => (
          <div
            key={n._id}
            onClick={() => markRead(n._id, n.ticketId)}
            style={{
              background: n.isRead ? 'var(--sh-panel)' : 'rgba(147,133,255,0.08)',
              border: `1px solid ${n.isRead ? 'var(--sh-line)' : 'rgba(147,133,255,0.3)'}`,
              borderRadius: 11,
              padding: '12px 16px',
              marginBottom: 10,
              cursor: n.ticketId ? 'pointer' : 'default',
              transition: 'border-color 0.2s, background 0.2s',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
              <div>
                <div style={{
                  fontWeight: n.isRead ? 500 : 700,
                  color: 'var(--sh-text)',
                  fontSize: 12,
                  marginBottom: 3,
                }}>{n.title}</div>
                <div style={{ color: 'var(--sh-muted)', fontSize: 11, lineHeight: 1.5 }}>{n.message}</div>
              </div>
              <div style={{ flexShrink: 0, textAlign: 'right' }}>
                <div style={{ fontSize: 10, color: 'var(--sh-muted)', whiteSpace: 'nowrap' }}>
                  {new Date(n.createdAt).toLocaleString()}
                </div>
                {!n.isRead && (
                  <span style={{
                    background: 'var(--sh-accent)', color: 'white',
                    fontSize: 9, fontWeight: 800,
                    padding: '2px 7px', borderRadius: 999,
                    marginTop: 5, display: 'inline-block',
                  }}>New</span>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </AppShell>
  );
};

export default Notifications;
