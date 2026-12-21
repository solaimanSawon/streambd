'use strict';
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const PORT = 3199;
const BASE = `http://localhost:${PORT}`;
const dataFile = path.join(os.tmpdir(), `streambd-test-${Date.now()}.json`);
let passed = 0; let failed = 0;
function check(name, ok) {
  if (ok) { passed += 1; console.log(`PASS  ${name}`); }
  else { failed += 1; console.log(`FAIL  ${name}`); }
}
async function call(method, url, body, token) {
  const res = await fetch(BASE + url, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, data: await res.json().catch(() => ({})) };
}

async function main() {
  const server = spawn('node', ['server/index.js'], {
    cwd: path.join(__dirname, '..'),
    env: { ...process.env, PORT: String(PORT), DATA_FILE: dataFile },
    stdio: 'ignore',
  });
  try {
    for (let i = 0; i < 40; i += 1) {
      try { const r = await fetch(`${BASE}/health`); if (r.ok) break; } catch { /* wait */ }
      await new Promise((r) => setTimeout(r, 250));
    }

    const health = await call('GET', '/health');
    check('health ok', health.data.ok === true && health.data.service === 'streambd');

    const videos = await call('GET', '/api/videos');
    check('seeded videos >= 18', videos.data.videos.length >= 18);
    check('video has channel + thumb', Boolean(videos.data.videos[0].channel?.name && videos.data.videos[0].thumb));

    const trending = await call('GET', '/api/videos?sort=trending');
    check('trending sorted by views', trending.data.videos[0].views >= trending.data.videos[1].views);

    const search = await call('GET', '/api/videos?q=' + encodeURIComponent('বিরিয়ানি'));
    check('search finds biryani video', search.data.videos.length >= 1);

    const category = await call('GET', '/api/videos?category=Tech');
    check('category filter', category.data.videos.every((v) => v.category === 'Tech') && category.data.videos.length >= 3);

    const badLogin = await call('POST', '/api/auth/login', { email: 'demo@streambd.app', password: 'wrong' });
    check('wrong password rejected', badLogin.status === 401);

    const login = await call('POST', '/api/auth/login', { email: 'demo@streambd.app', password: 'Demo@123' });
    check('demo login', Boolean(login.data.token));
    const token = login.data.token;
    check('demo subscribed to 2 channels', login.data.user.subscriptions.length === 2);

    const detail = await call('GET', '/api/videos/4', null, token);
    check('video detail + up next', detail.data.video.id === 4 && detail.data.upNext.length > 0);
    const viewsBefore = detail.data.video.views;
    const viewed = await call('POST', '/api/videos/4/view', {}, token);
    check('view count increments', viewed.data.views === viewsBefore + 1);

    const history = await call('GET', '/api/history', null, token);
    check('history recorded', history.data.videos[0].id === 4 && history.data.videos.length >= 3);

    const like = await call('POST', '/api/videos/1/like', { action: 'like' }, token);
    check('like video', like.data.video.liked === true);

    const comments = await call('GET', '/api/videos/4/comments');
    check('seeded comments', comments.data.comments.length >= 2);
    const added = await call('POST', '/api/videos/4/comments', { text: 'দারুণ ভিডিও!' }, token);
    check('add comment', added.status === 201 && added.data.comment.text === 'দারুণ ভিডিও!');
    const commentLike = await call('POST', `/api/comments/${added.data.comment.id}/like`, {}, token);
    check('like comment', commentLike.data.comment.liked === true && commentLike.data.comment.likes === 1);

    const guestComment = await call('POST', '/api/videos/4/comments', { text: 'hi' });
    check('guest comment blocked', guestComment.status === 401);

    const channels = await call('GET', '/api/channels', null, token);
    check('6 seeded channels', channels.data.channels.length === 6);
    const sub = await call('POST', '/api/channels/2/subscribe', {}, token);
    check('subscribe toggle on', sub.data.channel.subscribed === true);
    const unsub = await call('POST', '/api/channels/2/subscribe', {}, token);
    check('subscribe toggle off', unsub.data.channel.subscribed === false);

    const subs = await call('GET', '/api/subscriptions', null, token);
    check('subscription feed', subs.data.videos.length > 0 && subs.data.channels.length === 2);

    const channel = await call('GET', '/api/channels/1');
    check('channel page videos', channel.data.channel.name.length > 0 && channel.data.videos.length >= 3);

    const upload = await call('POST', '/api/videos', {
      title: 'আমার প্রথম ভিডিও', category: 'Vlog',
      videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4',
      description: 'Test upload',
    }, token);
    check('upload video creates channel video', upload.status === 201 && upload.data.video.channel.isMine === true);

    const badUpload = await call('POST', '/api/videos', { title: 'x', videoUrl: 'https://youtube.com/watch?v=1' }, token);
    check('non-mp4 upload rejected', badUpload.status === 400);

    const register = await call('POST', '/api/auth/register', {
      name: 'New User', email: `user${Date.now()}@example.com`, password: 'Secret@123',
    });
    check('register new user with channel', register.status === 201 && Boolean(register.data.user.channelId));
  } finally {
    server.kill();
    try { fs.unlinkSync(dataFile); } catch { /* ignore */ }
  }
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(1); });
