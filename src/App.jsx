import { useCallback, useEffect, useRef, useState } from 'react';

const CATEGORIES = ['All', 'Travel', 'Cooking', 'Tech', 'Music', 'Vlog', 'Education'];

async function api(path, options = {}) {
  const token = localStorage.getItem('streambd-token');
  const res = await fetch(path, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Something went wrong');
  return data;
}

const fmt = (n) => {
  if (n >= 10000000) return `${(n / 10000000).toFixed(1).replace(/\.0$/, '')}Cr`;
  if (n >= 100000) return `${(n / 100000).toFixed(1).replace(/\.0$/, '')}L`;
  if (n >= 1000) return `${(n / 1000).toFixed(1).replace(/\.0$/, '')}K`;
  return String(n);
};
const timeAgo = (iso) => {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 3600) return `${Math.max(1, Math.floor(s / 60))} minutes ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} hours ago`;
  if (s < 86400 * 30) return `${Math.floor(s / 86400)} days ago`;
  if (s < 86400 * 365) return `${Math.floor(s / (86400 * 30))} months ago`;
  return `${Math.floor(s / (86400 * 365))} years ago`;
};

function VideoCard({ video, onOpen, onChannel, rank }) {
  return (
    <article className="video-card" onClick={() => onOpen(video.id)}>
      <div className="thumb-wrap">
        <img src={video.thumb} alt="" loading="lazy" />
        <span className="duration">{video.duration}</span>
        {rank ? <span className="rank">#{rank}</span> : null}
        <span className="thumb-play">▶</span>
      </div>
      <div className="video-meta">
        <img className="avatar" src={video.channel?.avatar} alt=""
          onClick={(e) => { e.stopPropagation(); onChannel(video.channel.id); }} />
        <div className="video-text">
          <h3>{video.title}</h3>
          <button className="channel-name"
            onClick={(e) => { e.stopPropagation(); onChannel(video.channel.id); }}>
            {video.channel?.name} <span className="verified">✓</span>
          </button>
          <p>{fmt(video.views)} views · {timeAgo(video.uploadedAt)}</p>
        </div>
      </div>
    </article>
  );
}

function SubscribeButton({ channel, user, onToggle, requireLogin }) {
  if (!channel) return null;
  if (channel.isMine) return <span className="own-channel">Your channel</span>;
  return (
    <button
      className={channel.subscribed ? 'subscribe-btn subscribed' : 'subscribe-btn'}
      onClick={() => (user ? onToggle(channel.id) : requireLogin())}
    >
      {channel.subscribed ? '🔔 Subscribed' : 'Subscribe'}
    </button>
  );
}

export default function App() {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem('streambd-user')); } catch { return null; }
  });
  const [view, setView] = useState('home'); // home|trending|subscriptions|library|watch|channel|upload
  const [videos, setVideos] = useState([]);
  const [category, setCategory] = useState('All');
  const [query, setQuery] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [watch, setWatch] = useState(null); // {video, upNext}
  const [comments, setComments] = useState([]);
  const [commentText, setCommentText] = useState('');
  const [channelPage, setChannelPage] = useState(null);
  const [subData, setSubData] = useState({ videos: [], channels: [] });
  const [library, setLibrary] = useState({ videos: [], liked: [] });
  const [channels, setChannels] = useState([]);
  const [authModal, setAuthModal] = useState(null); // login|register
  const [authForm, setAuthForm] = useState({ name: '', email: '', password: '' });
  const [uploadForm, setUploadForm] = useState({ title: '', category: 'Vlog', videoUrl: '', thumb: '', description: '' });
  const [toast, setToast] = useState('');
  const [loading, setLoading] = useState(true);
  const toastTimer = useRef(null);

  const notify = useCallback((msg) => {
    setToast(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 3200);
  }, []);

  const requireLogin = useCallback(() => {
    notify('Please log in to continue');
    setAuthModal('login');
  }, [notify]);

  const loadVideos = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (view === 'trending') params.set('sort', 'trending');
      if (category !== 'All') params.set('category', category);
      if (query) params.set('q', query);
      const data = await api(`/api/videos?${params}`);
      setVideos(data.videos);
    } catch (e) { notify(e.message); }
    setLoading(false);
  }, [view, category, query, notify]);

  useEffect(() => {
    if (view === 'home' || view === 'trending') loadVideos();
  }, [view, loadVideos]);

  useEffect(() => {
    api('/api/channels').then((d) => setChannels(d.channels)).catch(() => {});
  }, [user]);

  useEffect(() => {
    if (!user) return;
    api('/api/auth/me')
      .then((d) => { setUser(d.user); localStorage.setItem('streambd-user', JSON.stringify(d.user)); })
      .catch(() => { setUser(null); localStorage.removeItem('streambd-token'); localStorage.removeItem('streambd-user'); });
  }, []); // eslint-disable-line

  const openVideo = async (id) => {
    try {
      const data = await api(`/api/videos/${id}`);
      setWatch(data);
      setView('watch');
      window.scrollTo({ top: 0 });
      api(`/api/videos/${id}/view`, { method: 'POST' }).catch(() => {});
      const c = await api(`/api/videos/${id}/comments`);
      setComments(c.comments);
      setCommentText('');
    } catch (e) { notify(e.message); }
  };

  const openChannel = async (id) => {
    try {
      const data = await api(`/api/channels/${id}`);
      setChannelPage(data);
      setView('channel');
      window.scrollTo({ top: 0 });
    } catch (e) { notify(e.message); }
  };

  const toggleSubscribe = async (channelId) => {
    try {
      const data = await api(`/api/channels/${channelId}/subscribe`, { method: 'POST' });
      notify(data.channel.subscribed ? `Subscribed to ${data.channel.name}` : `Unsubscribed from ${data.channel.name}`);
      setUser((u) => {
        const next = { ...u, subscriptions: data.subscriptions };
        localStorage.setItem('streambd-user', JSON.stringify(next));
        return next;
      });
      setWatch((w) => (w && w.video.channel.id === channelId
        ? { ...w, video: { ...w.video, channel: data.channel } } : w));
      setChannelPage((cp) => (cp && cp.channel.id === channelId ? { ...cp, channel: data.channel } : cp));
      setChannels((list) => list.map((c) => (c.id === channelId ? data.channel : c)));
    } catch (e) { notify(e.message); }
  };

  const react = async (action) => {
    if (!user) return requireLogin();
    try {
      const data = await api(`/api/videos/${watch.video.id}/like`, {
        method: 'POST', body: JSON.stringify({ action }),
      });
      setWatch((w) => ({ ...w, video: data.video }));
    } catch (e) { notify(e.message); }
  };

  const submitComment = async () => {
    if (!user) return requireLogin();
    if (!commentText.trim()) return;
    try {
      const data = await api(`/api/videos/${watch.video.id}/comments`, {
        method: 'POST', body: JSON.stringify({ text: commentText }),
      });
      setComments((list) => [data.comment, ...list]);
      setCommentText('');
      setWatch((w) => ({ ...w, video: { ...w.video, commentCount: w.video.commentCount + 1 } }));
    } catch (e) { notify(e.message); }
  };

  const likeComment = async (id) => {
    if (!user) return requireLogin();
    try {
      const data = await api(`/api/comments/${id}/like`, { method: 'POST' });
      setComments((list) => list.map((c) => (c.id === id ? data.comment : c)));
    } catch (e) { notify(e.message); }
  };

  const goSubscriptions = async () => {
    if (!user) return requireLogin();
    try {
      setSubData(await api('/api/subscriptions'));
      setView('subscriptions');
    } catch (e) { notify(e.message); }
  };

  const goLibrary = async () => {
    if (!user) return requireLogin();
    try {
      setLibrary(await api('/api/history'));
      setView('library');
    } catch (e) { notify(e.message); }
  };

  const submitAuth = async () => {
    try {
      const path = authModal === 'register' ? '/api/auth/register' : '/api/auth/login';
      const data = await api(path, { method: 'POST', body: JSON.stringify(authForm) });
      localStorage.setItem('streambd-token', data.token);
      localStorage.setItem('streambd-user', JSON.stringify(data.user));
      setUser(data.user);
      setAuthModal(null);
      notify(`Welcome, ${data.user.name}!`);
      if (view === 'home' || view === 'trending') loadVideos();
    } catch (e) { notify(e.message); }
  };

  const logout = () => {
    localStorage.removeItem('streambd-token');
    localStorage.removeItem('streambd-user');
    setUser(null);
    setView('home');
    notify('Logged out');
  };

  const submitUpload = async () => {
    try {
      const data = await api('/api/videos', { method: 'POST', body: JSON.stringify(uploadForm) });
      setUser(data.user);
      localStorage.setItem('streambd-user', JSON.stringify(data.user));
      notify('Video published!');
      setUploadForm({ title: '', category: 'Vlog', videoUrl: '', thumb: '', description: '' });
      openVideo(data.video.id);
    } catch (e) { notify(e.message); }
  };

  const doSearch = (e) => {
    e.preventDefault();
    setQuery(searchInput.trim());
    setView('home');
  };

  const navItem = (key, icon, label, action) => (
    <button className={view === key ? 'side-item active' : 'side-item'}
      onClick={action || (() => setView(key))}>
      <span className="side-icon">{icon}</span><span className="side-label">{label}</span>
    </button>
  );

  const grid = (list, emptyText, ranked) => (
    list.length ? (
      <div className="video-grid">
        {list.map((v, i) => (
          <VideoCard key={v.id} video={v} rank={ranked ? i + 1 : null}
            onOpen={openVideo} onChannel={openChannel} />
        ))}
      </div>
    ) : <div className="empty">{emptyText}</div>
  );

  return (
    <div className="app">
      <header className="topbar">
        <button className="logo" onClick={() => { setView('home'); setQuery(''); setSearchInput(''); setCategory('All'); }}>
          <span className="logo-play">▶</span> Stream<span className="logo-accent">BD</span>
        </button>
        <form className="search" onSubmit={doSearch}>
          <input value={searchInput} onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search videos, channels…" />
          <button type="submit" aria-label="Search">⌕</button>
        </form>
        <div className="top-actions">
          <button className="upload-btn" onClick={() => (user ? setView('upload') : requireLogin())}>
            ＋ Upload
          </button>
          {user ? (
            <>
              <img className="avatar top-avatar" src={user.avatar} alt={user.name} title={user.name} />
              <button className="ghost-btn" onClick={logout}>Logout</button>
            </>
          ) : (
            <button className="signin-btn" onClick={() => setAuthModal('login')}>Sign in</button>
          )}
        </div>
      </header>

      <aside className="sidebar">
        {navItem('home', '⌂', 'Home')}
        {navItem('trending', '↗', 'Trending')}
        {navItem('subscriptions', '▦', 'Subscriptions', goSubscriptions)}
        {navItem('library', '◷', 'Library', goLibrary)}
        <div className="side-divider" />
        <p className="side-heading">Channels</p>
        {channels.slice(0, 6).map((c) => (
          <button key={c.id} className="side-item channel-item" onClick={() => openChannel(c.id)}>
            <img className="avatar small" src={c.avatar} alt="" />
            <span className="side-label">{c.name}</span>
            {c.subscribed && <span className="sub-dot" />}
          </button>
        ))}
        <div className="side-divider" />
        <p className="side-foot">StreamBD demo<br />React · Express · JWT</p>
      </aside>

      <main className="main">
        {(view === 'home' || view === 'trending') && (
          <>
            {view === 'trending' && (
              <div className="page-head">
                <h1>↗ Trending in Bangladesh</h1>
                <p>Most watched videos right now</p>
              </div>
            )}
            {query && <div className="page-head"><h1>Results for “{query}”</h1></div>}
            <div className="chips">
              {CATEGORIES.map((c) => (
                <button key={c} className={category === c ? 'chip active' : 'chip'}
                  onClick={() => setCategory(c)}>{c}</button>
              ))}
            </div>
            {loading ? <div className="empty">Loading videos…</div>
              : grid(videos, 'No videos found. Try another search.', view === 'trending')}
          </>
        )}

        {view === 'subscriptions' && (
          <>
            <div className="page-head"><h1>Subscriptions</h1><p>Latest from channels you follow</p></div>
            {subData.channels.length > 0 && (
              <div className="sub-channels">
                {subData.channels.map((c) => (
                  <button key={c.id} className="sub-channel" onClick={() => openChannel(c.id)}>
                    <img className="avatar large" src={c.avatar} alt="" />
                    <span>{c.name}</span>
                  </button>
                ))}
              </div>
            )}
            {grid(subData.videos, 'You have not subscribed to any channel yet.')}
          </>
        )}

        {view === 'library' && (
          <>
            <div className="page-head"><h1>Library</h1><p>Your watch history and liked videos</p></div>
            <h2 className="section-title">◷ Watch history</h2>
            {grid(library.videos, 'Videos you watch will appear here.')}
            <h2 className="section-title">♥ Liked videos</h2>
            {grid(library.liked, 'Videos you like will appear here.')}
          </>
        )}

        {view === 'watch' && watch && (
          <div className="watch-layout">
            <div className="watch-main">
              <div className="player-wrap">
                <video key={watch.video.id} src={watch.video.videoUrl} controls autoPlay playsInline
                  poster={watch.video.thumb} />
              </div>
              <h1 className="watch-title">{watch.video.title}</h1>
              <div className="watch-bar">
                <div className="watch-channel">
                  <img className="avatar" src={watch.video.channel.avatar} alt=""
                    onClick={() => openChannel(watch.video.channel.id)} />
                  <div>
                    <button className="channel-name big"
                      onClick={() => openChannel(watch.video.channel.id)}>
                      {watch.video.channel.name} <span className="verified">✓</span>
                    </button>
                    <p>{fmt(watch.video.channel.subscribers)} subscribers</p>
                  </div>
                  <SubscribeButton channel={watch.video.channel} user={user}
                    onToggle={toggleSubscribe} requireLogin={requireLogin} />
                </div>
                <div className="watch-actions">
                  <div className="like-group">
                    <button className={watch.video.liked ? 'like-btn active' : 'like-btn'}
                      onClick={() => react('like')}>👍 {fmt(watch.video.likes)}</button>
                    <button className={watch.video.disliked ? 'like-btn active' : 'like-btn'}
                      onClick={() => react('dislike')}>👎</button>
                  </div>
                  <button className="pill-btn" onClick={() => {
                    navigator.clipboard?.writeText(window.location.href);
                    notify('Link copied');
                  }}>↗ Share</button>
                </div>
              </div>
              <div className="description-box">
                <p className="desc-meta">
                  {fmt(watch.video.views)} views · {timeAgo(watch.video.uploadedAt)} · {watch.video.category}
                </p>
                <p>{watch.video.description || 'No description.'}</p>
              </div>

              <section className="comments">
                <h2>{watch.video.commentCount} Comments</h2>
                <div className="comment-form">
                  <img className="avatar" src={user?.avatar || 'https://picsum.photos/seed/guest/80/80'} alt="" />
                  <div className="comment-input-wrap">
                    <input value={commentText} onChange={(e) => setCommentText(e.target.value)}
                      placeholder={user ? 'Add a comment…' : 'Log in to comment'}
                      onKeyDown={(e) => e.key === 'Enter' && submitComment()} />
                    <div className="comment-actions">
                      <button className="ghost-btn" onClick={() => setCommentText('')}>Cancel</button>
                      <button className="signin-btn" onClick={submitComment}>Comment</button>
                    </div>
                  </div>
                </div>
                {comments.map((c) => (
                  <div key={c.id} className="comment">
                    <img className="avatar" src={c.avatar} alt="" />
                    <div>
                      <p className="comment-head"><b>@{c.name.replace(/\s+/g, '')}</b>
                        <span>{timeAgo(c.createdAt)}</span></p>
                      <p className="comment-text">{c.text}</p>
                      <button className={c.liked ? 'comment-like active' : 'comment-like'}
                        onClick={() => likeComment(c.id)}>👍 {fmt(c.likes)}</button>
                    </div>
                  </div>
                ))}
                {!comments.length && <div className="empty">No comments yet. Be the first!</div>}
              </section>
            </div>

            <aside className="up-next">
              <h2>Up next</h2>
              {watch.upNext.map((v) => (
                <article key={v.id} className="next-card" onClick={() => openVideo(v.id)}>
                  <div className="next-thumb">
                    <img src={v.thumb} alt="" loading="lazy" />
                    <span className="duration">{v.duration}</span>
                  </div>
                  <div>
                    <h3>{v.title}</h3>
                    <p>{v.channel.name}</p>
                    <p>{fmt(v.views)} views · {timeAgo(v.uploadedAt)}</p>
                  </div>
                </article>
              ))}
            </aside>
          </div>
        )}

        {view === 'channel' && channelPage && (
          <>
            <div className="channel-banner">
              <img src={channelPage.channel.banner} alt="" />
            </div>
            <div className="channel-head">
              <img className="avatar xl" src={channelPage.channel.avatar} alt="" />
              <div className="channel-info">
                <h1>{channelPage.channel.name} <span className="verified">✓</span></h1>
                <p className="channel-handle">
                  {channelPage.channel.handle} · {fmt(channelPage.channel.subscribers)} subscribers
                  · {channelPage.channel.videoCount} videos
                </p>
                <p className="channel-desc">{channelPage.channel.description}</p>
              </div>
              <SubscribeButton channel={channelPage.channel} user={user}
                onToggle={toggleSubscribe} requireLogin={requireLogin} />
            </div>
            <h2 className="section-title">Videos</h2>
            {grid(channelPage.videos, 'This channel has no videos yet.')}
          </>
        )}

        {view === 'upload' && (
          <div className="upload-box">
            <h1>Upload video</h1>
            <p className="upload-sub">Publish to your channel with a direct MP4 link.
              Try a sample: <code>https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4</code></p>
            <label>Title</label>
            <input value={uploadForm.title} placeholder="আমার নতুন ভিডিও"
              onChange={(e) => setUploadForm({ ...uploadForm, title: e.target.value })} />
            <label>Category</label>
            <select value={uploadForm.category}
              onChange={(e) => setUploadForm({ ...uploadForm, category: e.target.value })}>
              {CATEGORIES.slice(1).map((c) => <option key={c}>{c}</option>)}
            </select>
            <label>Video URL (.mp4)</label>
            <input value={uploadForm.videoUrl} placeholder="https://example.com/video.mp4"
              onChange={(e) => setUploadForm({ ...uploadForm, videoUrl: e.target.value })} />
            <label>Thumbnail URL (optional)</label>
            <input value={uploadForm.thumb} placeholder="https://example.com/thumb.jpg"
              onChange={(e) => setUploadForm({ ...uploadForm, thumb: e.target.value })} />
            <label>Description</label>
            <textarea rows="4" value={uploadForm.description}
              onChange={(e) => setUploadForm({ ...uploadForm, description: e.target.value })} />
            <button className="signin-btn big" onClick={submitUpload}>Publish video</button>
          </div>
        )}
      </main>

      {authModal && (
        <div className="modal-backdrop" onClick={() => setAuthModal(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setAuthModal(null)}>✕</button>
            <div className="logo modal-logo"><span className="logo-play">▶</span> Stream<span className="logo-accent">BD</span></div>
            <h2>{authModal === 'register' ? 'Create your account' : 'Sign in'}</h2>
            {authModal === 'register' && (
              <>
                <label>Name</label>
                <input value={authForm.name} placeholder="Your name"
                  onChange={(e) => setAuthForm({ ...authForm, name: e.target.value })} />
              </>
            )}
            <label>Email</label>
            <input type="email" value={authForm.email} placeholder="you@example.com"
              onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })} />
            <label>Password</label>
            <input type="password" value={authForm.password} placeholder="••••••••"
              onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })}
              onKeyDown={(e) => e.key === 'Enter' && submitAuth()} />
            <button className="signin-btn big full" onClick={submitAuth}>
              {authModal === 'register' ? 'Create account' : 'Sign in'}
            </button>
            {authModal === 'login' && (
              <button className="demo-btn" onClick={() => setAuthForm({
                name: '', email: 'demo@streambd.app', password: 'Demo@123',
              })}>Use demo account</button>
            )}
            <p className="auth-switch">
              {authModal === 'login' ? 'New to StreamBD? ' : 'Already have an account? '}
              <button onClick={() => setAuthModal(authModal === 'login' ? 'register' : 'login')}>
                {authModal === 'login' ? 'Create account' : 'Sign in'}
              </button>
            </p>
          </div>
        </div>
      )}

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
