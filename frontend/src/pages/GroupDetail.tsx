import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import AppShell from '../components/AppShell';
import { groupsAPI } from '../services/api';
import './Groups.css';
import './GroupDetail.css';

const statusColor: Record<string, string> = {
  lobby: '#f59e0b', active: '#22c55e', completed: '#8898b8',
};

const GroupDetail: React.FC = () => {
  const { id }   = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [group,       setGroup]       = useState<any>(null);
  const [members,     setMembers]     = useState<any[]>([]);
  const [leaderboard, setLeaderboard] = useState<any[]>([]);
  const [myRole,      setMyRole]      = useState('member');
  const [loading,     setLoading]     = useState(true);
  const [tab,         setTab]         = useState<'info' | 'leaderboard' | 'members'>('info');

  // Invite state
  const [inviteQuery,   setInviteQuery]   = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [inviting,      setInviting]      = useState<string | null>(null);
  const [inviteMsg,     setInviteMsg]     = useState('');

  useEffect(() => {
    if (!id) return;
    Promise.all([
      groupsAPI.get(id),
      groupsAPI.getMembers(id),
      groupsAPI.getLeaderboard(id),
    ]).then(([g, m, l]) => {
      setGroup((g.data as any).group);
      setMyRole((g.data as any).myRole);
      setMembers((m.data as any).members || []);
      setLeaderboard((l.data as any).leaderboard || []);
    }).catch(() => navigate('/groups'))
      .finally(() => setLoading(false));
  }, [id]);

  const handleSearch = async () => {
    if (inviteQuery.length < 2) return;
    try {
      const r = await groupsAPI.searchUsers(inviteQuery);
      setSearchResults((r.data as any).users || []);
    } catch {}
  };

  const handleInvite = async (username: string) => {
    if (!id) return;
    setInviting(username); setInviteMsg('');
    try {
      await groupsAPI.invite(id, username);
      setInviteMsg(`Invite sent to ${username}`);
      setSearchResults([]);
      setInviteQuery('');
    } catch (err: any) {
      setInviteMsg(err?.response?.data?.message || 'Failed to send invite');
    } finally { setInviting(null); }
  };

  if (loading) return (
    <AppShell activePage="Groups">
      <div style={{ display: 'flex', justifyContent: 'center', padding: '4rem' }}>
        <div className="rag-spinner" />
      </div>
    </AppShell>
  );

  if (!group) return null;

  const isCreator   = myRole === 'creator';
  const canTakeQuiz = group.status === 'active';
  const daysLeft    = group.status === 'active'
    ? Math.max(0, Math.ceil((new Date(group.quizEndsAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24)))
    : 0;

  return (
    <AppShell activePage="Groups">
      {/* Header */}
      <div className="gd-header">
        <div>
          <button className="sh-text-btn" onClick={() => navigate('/groups')} style={{ marginBottom: 8 }}>
            ← Back to Groups
          </button>
          <div className="gd-title-row">
            <h1 className="gd-title">{group.name}</h1>
            <span className="grp-status" style={{ color: statusColor[group.status], fontSize: 11 }}>
              {group.status.toUpperCase()}
            </span>
          </div>
          {group.description && <p className="gd-desc">{group.description}</p>}
        </div>

        <div className="gd-actions">
          {canTakeQuiz && (
            <button className="sh-btn-primary" onClick={() => navigate(`/groups/${id}/quiz`)}>
              Take Today's Quiz →
            </button>
          )}
          {group.status === 'lobby' && (
            <div className="gd-lobby-info">
              Quiz starts {new Date(group.quizStartsAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
            </div>
          )}
          {group.status === 'active' && daysLeft > 0 && (
            <div className="gd-days-left">{daysLeft} day{daysLeft !== 1 ? 's' : ''} remaining</div>
          )}
        </div>
      </div>

      {/* Meta pills */}
      <div className="gd-meta">
        {group.topics?.map((t: string) => (
          <span key={t} className="grp-topic-chip">{t.replace(/-/g, ' ')}</span>
        ))}
        <span className="grp-topic-chip" style={{ background: 'var(--sh-line)', color: 'var(--sh-muted)' }}>
          {group.difficulty}
        </span>
        <span className="grp-topic-chip" style={{ background: 'var(--sh-line)', color: 'var(--sh-muted)' }}>
          {group.durationDays} days
        </span>
        <span className="grp-topic-chip" style={{ background: 'var(--sh-line)', color: 'var(--sh-muted)' }}>
          5 questions/day
        </span>
      </div>

      {/* Tabs */}
      <div className="grp-tabs" style={{ marginTop: 20 }}>
        <button className={`grp-tab${tab === 'info' ? ' active' : ''}`} onClick={() => setTab('info')}>Info</button>
        <button className={`grp-tab${tab === 'leaderboard' ? ' active' : ''}`} onClick={() => setTab('leaderboard')}>
          Leaderboard {leaderboard.length > 0 && <span className="grp-tab-count">{leaderboard.length}</span>}
        </button>
        <button className={`grp-tab${tab === 'members' ? ' active' : ''}`} onClick={() => setTab('members')}>
          Members <span className="grp-tab-count">{members.length}</span>
        </button>
      </div>

      {/* Info tab */}
      {tab === 'info' && (
        <div className="gd-info-grid">
          <div className="gd-info-card">
            <div className="gd-info-label">Status</div>
            <div className="gd-info-value" style={{ color: statusColor[group.status] }}>
              {group.status.toUpperCase()}
            </div>
          </div>
          <div className="gd-info-card">
            <div className="gd-info-label">Invite Code</div>
            <div className="gd-info-value" style={{ fontFamily: 'monospace', letterSpacing: 2 }}>
              {group.inviteCode || '—'}
            </div>
          </div>
          <div className="gd-info-card">
            <div className="gd-info-label">Quiz Start</div>
            <div className="gd-info-value" style={{ fontSize: 13 }}>
              {new Date(group.quizStartsAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
            </div>
          </div>
          <div className="gd-info-card">
            <div className="gd-info-label">Quiz End</div>
            <div className="gd-info-value" style={{ fontSize: 13 }}>
              {new Date(group.quizEndsAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
            </div>
          </div>
        </div>
      )}

      {/* Leaderboard tab */}
      {tab === 'leaderboard' && (
        <div className="gd-leaderboard">
          {leaderboard.length === 0 ? (
            <div className="grp-empty">
              <p>
                {group.status === 'completed'
                  ? 'No one attempted the quiz in this group.'
                  : group.status === 'lobby'
                  ? 'Quiz starts after the lobby period ends.'
                  : 'No scores yet — be the first to take today\'s quiz!'}
              </p>
            </div>
          ) : (
            <div className="gd-lb-table">
              <div className="gd-lb-header">
                <span>Rank</span><span>Username</span>
                <span>Correct</span><span>Days Played</span>
              </div>
              {leaderboard.map(entry => (
                <div key={entry.userId} className={`gd-lb-row${entry.isMe ? ' gd-lb-row--me' : ''}`}>
                  <span className="gd-lb-rank">
                    {entry.rank === 1 ? '🥇' : entry.rank === 2 ? '🥈' : entry.rank === 3 ? '🥉' : `#${entry.rank}`}
                  </span>
                  <span className="gd-lb-name">
                    {entry.username} {entry.isMe && <span className="gd-you-badge">you</span>}
                  </span>
                  <span className="gd-lb-score">{entry.totalCorrect} / {entry.totalAnswered}</span>
                  <span className="gd-lb-days">{entry.daysPlayed} day{entry.daysPlayed !== 1 ? 's' : ''}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Members tab */}
      {tab === 'members' && (
        <div className="gd-members">
          {/* Invite panel — any member can invite, not completed */}
          {group.status !== 'completed' && (
            <div className="gd-invite-panel">
              <label className="gd-invite-label">Invite by username</label>
              <div className="gd-invite-row">
                <input
                  value={inviteQuery}
                  onChange={e => { setInviteQuery(e.target.value); setSearchResults([]); }}
                  onKeyDown={e => e.key === 'Enter' && handleSearch()}
                  placeholder="Search username…"
                  className="gd-invite-input"
                />
                <button className="sh-btn-outline" style={{ padding: '8px 14px', fontSize: 11 }}
                  onClick={handleSearch}>Search</button>
              </div>
              {inviteMsg && (
                <div className={`gd-invite-msg${inviteMsg.includes('sent') ? ' gd-invite-msg--ok' : ' gd-invite-msg--err'}`}>
                  {inviteMsg}
                </div>
              )}
              {searchResults.length > 0 && (
                <div className="gd-search-results">
                  {searchResults.map(u => (
                    <div key={u.id} className="gd-search-row">
                      <span>{u.username}</span>
                      <button className="sh-btn-primary sm"
                        disabled={inviting === u.username}
                        onClick={() => handleInvite(u.username)}>
                        {inviting === u.username ? 'Sending…' : 'Invite'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Member list (usernames only) */}
          <div className="gd-member-list">
            {members.map(m => (
              <div key={String(m.userId)} className="gd-member-row">
                <div className="gd-member-avatar">{m.username.slice(0, 1).toUpperCase()}</div>
                <div>
                  <div className="gd-member-name">{m.username}</div>
                  <div className="gd-member-role">{m.role}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </AppShell>
  );
};

export default GroupDetail;
