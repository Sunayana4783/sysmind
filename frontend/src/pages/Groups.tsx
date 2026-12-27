import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AppShell from '../components/AppShell';
import { groupsAPI } from '../services/api';
import './Groups.css';

const TOPICS = [
  { id: 'caching',              label: 'Caching' },
  { id: 'load-balancing',       label: 'Load Balancing' },
  { id: 'system-architecture',  label: 'System Architecture' },
  { id: 'scalability',          label: 'Scalability' },
  { id: 'database-design',      label: 'Database Design' },
  { id: 'microservices',        label: 'Microservices' },
  { id: 'api-gateway',          label: 'API Gateway' },
  { id: 'message-queues',       label: 'Message Queues' },
  { id: 'cdn',                  label: 'CDN' },
  { id: 'distributed-systems',  label: 'Distributed Systems' },
  { id: 'reliability-patterns', label: 'Reliability Patterns' },
  { id: 'estimation',           label: 'Estimation' },
  { id: 'realtime-streaming',   label: 'Real-time Streaming' },
  { id: 'observability',        label: 'Observability' },
];

const statusColor: Record<string, string> = {
  lobby:     '#f59e0b',
  active:    '#22c55e',
  completed: '#8898b8',
};

const Groups: React.FC = () => {
  const navigate = useNavigate();
  const [groups,  setGroups]  = useState<any[]>([]);
  const [invites, setInvites] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab,     setTab]     = useState<'my' | 'invites' | 'create'>('my');

  // Join by code
  const [codeInput,  setCodeInput]  = useState('');
  const [codeJoining,setCodeJoining]= useState(false);
  const [codeMsg,    setCodeMsg]    = useState('');

  // Create form
  const [form, setForm] = useState({
    name: '', description: '', topics: [] as string[],
    difficulty: 'mixed', durationDays: 7,
  });
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');

  useEffect(() => {
    Promise.all([groupsAPI.list(), groupsAPI.getInvites()])
      .then(([g, i]) => {
        setGroups((g.data as any).groups || []);
        setInvites((i.data as any).invites || []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const toggleTopic = (id: string) => {
    setForm(f => ({
      ...f,
      topics: f.topics.includes(id) ? f.topics.filter(t => t !== id) : [...f.topics, id],
    }));
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return setCreateError('Group name is required');
    if (form.topics.length === 0) return setCreateError('Select at least one topic');
    setCreating(true); setCreateError('');
    try {
      const r = await groupsAPI.create(form);
      const id = (r.data as any).group._id;
      navigate(`/groups/${id}`);
    } catch (err: any) {
      setCreateError(err?.response?.data?.message || err?.message || `Error ${err?.response?.status}: Failed to create group`);
    } finally { setCreating(false); }
  };

  const handleRespond = async (groupId: string, action: 'accept' | 'decline') => {
    try {
      await groupsAPI.respond(groupId, action);
      setInvites(inv => inv.filter(i => i.group._id !== groupId));
      if (action === 'accept') {
        const r = await groupsAPI.list();
        setGroups((r.data as any).groups || []);
      }
    } catch {}
  };

  const handleJoinByCode = async () => {
    if (!codeInput.trim()) return;
    setCodeJoining(true); setCodeMsg('');
    try {
      const r = await groupsAPI.joinByCode(codeInput);
      const gid = (r.data as any).group._id;
      const refreshed = await groupsAPI.list();
      setGroups((refreshed.data as any).groups || []);
      setCodeInput(''); setCodeMsg('');
      navigate(`/groups/${gid}`);
    } catch (err: any) {
      setCodeMsg(err?.response?.data?.message || 'Invalid code');
    } finally { setCodeJoining(false); }
  };

  return (
    <AppShell activePage="Groups">
      <div className="sh-page-heading">
        <div>
          <span className="sh-eyebrow">STUDY TOGETHER</span>
          <h1>Study Groups</h1>
          <p>Create a group, challenge your peers, and compete on a daily quiz leaderboard.</p>
        </div>
        {invites.length > 0 && (
          <span className="grp-invite-badge">{invites.length} pending invite{invites.length > 1 ? 's' : ''}</span>
        )}
      </div>

      {/* Tabs */}
      <div className="grp-tabs">
        <button className={`grp-tab${tab === 'my' ? ' active' : ''}`} onClick={() => setTab('my')}>
          My Groups {groups.length > 0 && <span className="grp-tab-count">{groups.length}</span>}
        </button>
        <button className={`grp-tab${tab === 'invites' ? ' active' : ''}`} onClick={() => setTab('invites')}>
          Invites {invites.length > 0 && <span className="grp-tab-count grp-tab-count--red">{invites.length}</span>}
        </button>
        <button className={`grp-tab${tab === 'create' ? ' active' : ''}`} onClick={() => setTab('create')}>
          + Create Group
        </button>
      </div>

      {/* Join by invite code — always visible */}
      <div className="grp-join-code-row">
        <input
          value={codeInput}
          onChange={e => { setCodeInput(e.target.value.toUpperCase()); setCodeMsg(''); }}
          onKeyDown={e => e.key === 'Enter' && handleJoinByCode()}
          placeholder="Enter invite code (e.g. A3F8C2)"
          maxLength={8}
          className="grp-join-code-input"
        />
        <button className="sh-btn-primary sm" disabled={!codeInput.trim() || codeJoining} onClick={handleJoinByCode}>
          {codeJoining ? 'Joining…' : 'Join'}
        </button>
        {codeMsg && <span className="grp-join-code-msg">{codeMsg}</span>}
      </div>

      {/* My Groups */}
      {tab === 'my' && (
        loading ? (
          <div className="grp-center"><div className="rag-spinner" /></div>
        ) : groups.length === 0 ? (
          <div className="grp-empty">
            <p>You haven't joined any groups yet.</p>
            <button className="sh-btn-primary" onClick={() => setTab('create')}>Create your first group</button>
          </div>
        ) : (
          <div className="grp-list">
            {groups.map(g => (
              <div key={g._id} className="grp-card" onClick={() => navigate(`/groups/${g._id}`)}>
                <div className="grp-card-top">
                  <h3 className="grp-card-name">{g.name}</h3>
                  <span className="grp-status" style={{ color: statusColor[g.status] }}>
                    {g.status.toUpperCase()}
                  </span>
                </div>
                {g.description && <p className="grp-card-desc">{g.description}</p>}
                <div className="grp-card-meta">
                  <span>{g.topics?.length} topic{g.topics?.length !== 1 ? 's' : ''}</span>
                  <span>{g.difficulty}</span>
                  <span>{g.durationDays} day{g.durationDays !== 1 ? 's' : ''}</span>
                </div>
                <div className="grp-card-topics">
                  {g.topics?.slice(0, 4).map((t: string) => (
                    <span key={t} className="grp-topic-chip">{t.replace(/-/g, ' ')}</span>
                  ))}
                  {g.topics?.length > 4 && <span className="grp-topic-chip grp-topic-chip--more">+{g.topics.length - 4}</span>}
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {/* Invites */}
      {tab === 'invites' && (
        <div className="grp-list">
          {invites.length === 0 ? (
            <div className="grp-empty"><p>No pending invites.</p></div>
          ) : invites.map(inv => (
            <div key={inv._id} className="grp-card grp-card--invite">
              <div className="grp-card-top">
                <h3 className="grp-card-name">{inv.group.name}</h3>
                <span className="grp-status" style={{ color: statusColor[inv.group.status] }}>
                  {inv.group.status.toUpperCase()}
                </span>
              </div>
              <p className="grp-card-desc" style={{ marginBottom: 8 }}>
                Invited by <strong>{inv.creatorUsername}</strong>
              </p>
              <div className="grp-card-meta">
                <span>{inv.group.topics?.length} topics</span>
                <span>{inv.group.difficulty}</span>
                <span>{inv.group.durationDays} days</span>
              </div>
              <div className="grp-invite-actions">
                <button className="sh-btn-primary sm" onClick={() => handleRespond(inv.group._id, 'accept')}>
                  Accept
                </button>
                <button className="sh-btn-outline" style={{ padding: '7px 14px', fontSize: 11 }}
                  onClick={() => handleRespond(inv.group._id, 'decline')}>
                  Decline
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Group */}
      {tab === 'create' && (
        <form className="grp-create-form" onSubmit={handleCreate}>
          {createError && <div className="grp-error">{createError}</div>}

          <div className="grp-field">
            <label>Group Name *</label>
            <input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
              placeholder="e.g. Scalability Sprint" maxLength={60} />
          </div>

          <div className="grp-field">
            <label>Description</label>
            <input value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
              placeholder="Optional short description" maxLength={200} />
          </div>

          <div className="grp-field">
            <label>Topics * <span style={{ fontWeight: 400, color: 'var(--sh-muted)' }}>(select at least one)</span></label>
            <div className="grp-topic-grid">
              {TOPICS.map(t => (
                <button type="button" key={t.id}
                  className={`grp-topic-toggle${form.topics.includes(t.id) ? ' selected' : ''}`}
                  onClick={() => toggleTopic(t.id)}>
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grp-field-row">
            <div className="grp-field">
              <label>Difficulty</label>
              <select value={form.difficulty} onChange={e => setForm(f => ({ ...f, difficulty: e.target.value }))}>
                <option value="mixed">Mixed</option>
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
            </div>
            <div className="grp-field">
              <label>Duration (days) <span style={{ color: 'var(--sh-muted)', fontWeight: 400 }}>max 7</span></label>
              <select value={form.durationDays} onChange={e => setForm(f => ({ ...f, durationDays: Number(e.target.value) }))}>
                {[1,2,3,4,5,6,7].map(d => <option key={d} value={d}>{d} day{d > 1 ? 's' : ''}</option>)}
              </select>
            </div>
          </div>

          <div className="grp-create-info">
            <strong>How it works:</strong> After creating, you have 3 days to invite members.
            The quiz starts automatically on day 4 — 5 questions per day, same for everyone.
            Results appear on the group leaderboard after each submission.
          </div>

          <button type="submit" disabled={creating} className="sh-btn-primary">
            {creating ? 'Creating…' : 'Create Group'}
          </button>
        </form>
      )}
    </AppShell>
  );
};

export default Groups;
