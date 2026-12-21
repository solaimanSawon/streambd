'use strict';
const fs = require('fs');
const path = require('path');
const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'streambd-dev-secret-change-in-production';
const DATA_FILE = process.env.DATA_FILE
  || (process.env.VERCEL ? '/tmp/data.json' : path.join(__dirname, 'data.json'));

app.use(express.json({ limit: '1mb' }));

// ------------------------------------------------------------------ seed
const SAMPLE = 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample';
const thumb = (seed) => `https://picsum.photos/seed/${seed}/640/360`;
const daysAgo = (d) => new Date(Date.now() - d * 86400000).toISOString();

function seed() {
  const channels = [
    { id: 1, ownerId: null, name: 'Bangla Travel Diaries', handle: '@BanglaTravel', description: 'বাংলাদেশের প্রতিটি জেলা ঘুরে দেখাই — পাহাড়, নদী, হাওর আর অজানা সব জায়গা।', baseSubscribers: 842000, avatarSeed: 'travel-bd', bannerSeed: 'travel-banner' },
    { id: 2, ownerId: null, name: 'Rannaghor BD', handle: '@RannaghorBD', description: 'ঘরোয়া রান্না সহজভাবে — প্রতিদিনের খাবার থেকে উৎসবের আয়োজন।', baseSubscribers: 1250000, avatarSeed: 'cooking-bd', bannerSeed: 'cooking-banner' },
    { id: 3, ownerId: null, name: 'Tech Shikkha', handle: '@TechShikkha', description: 'বাংলায় প্রোগ্রামিং, গ্যাজেট রিভিউ আর ক্যারিয়ার গাইড।', baseSubscribers: 468000, avatarSeed: 'tech-bd', bannerSeed: 'tech-banner' },
    { id: 4, ownerId: null, name: 'Dhaka Beats', handle: '@DhakaBeats', description: 'লোকগান, আধুনিক গান আর লাইভ সেশন — ঢাকার সুর।', baseSubscribers: 2310000, avatarSeed: 'music-bd', bannerSeed: 'music-banner' },
    { id: 5, ownerId: null, name: 'Daily Vlog BD', handle: '@DailyVlogBD', description: 'ঢাকার জীবন, স্ট্রিট ফুড আর প্রতিদিনের ছোট ছোট গল্প।', baseSubscribers: 965000, avatarSeed: 'vlog-bd', bannerSeed: 'vlog-banner' },
    { id: 6, ownerId: null, name: 'Pathshala Online', handle: '@PathshalaOnline', description: 'SSC, HSC আর বিশ্ববিদ্যালয় ভর্তির প্রস্তুতি — সম্পূর্ণ ফ্রি ক্লাস।', baseSubscribers: 1730000, avatarSeed: 'edu-bd', bannerSeed: 'edu-banner' },
  ];

  const V = (id, channelId, title, category, file, duration, views, likes, days, description) => ({
    id, channelId, title, category,
    videoUrl: `${SAMPLE}/${file}.mp4`,
    thumb: thumb(`streambd-${id}`),
    duration, views, baseLikes: likes,
    uploadedAt: daysAgo(days), description,
  });

  const videos = [
    V(1, 1, 'সাজেক ভ্যালি ভ্রমণ | মেঘের ওপরে এক সকাল', 'Travel', 'BigBuckBunny', '12:47', 1840000, 92000, 3, 'সাজেকের মেঘ, পাহাড়ি রাস্তা আর কংলাক পাহাড় থেকে সূর্যোদয় — পুরো ট্যুর গাইডসহ।'),
    V(2, 1, 'সুন্দরবনে তিন দিন | বাঘের খোঁজে নৌকা ভ্রমণ', 'Travel', 'ElephantsDream', '18:22', 1265000, 64000, 9, 'কটকা, কচিখালী আর হিরণ পয়েন্ট — সুন্দরবনের গভীরে তিন দিনের অভিযান।'),
    V(3, 1, 'কক্সবাজার থেকে সেন্টমার্টিন | সম্পূর্ণ গাইড', 'Travel', 'ForBiggerFun', '15:08', 942000, 41000, 16, 'জাহাজের টিকিট, হোটেল, খাবার — সেন্টমার্টিন ভ্রমণের সব খরচ এক ভিডিওতে।'),
    V(4, 2, 'পারফেক্ট কাচ্চি বিরিয়ানি | হান্ডিতে রান্নার গোপন কৌশল', 'Cooking', 'ForBiggerBlazes', '14:31', 3210000, 188000, 2, 'ঢাকাইয়া কাচ্চির আসল স্বাদ বাসায় — মাংস মেরিনেশন থেকে দম দেওয়া পর্যন্ত।'),
    V(5, 2, '১০ মিনিটে মজার নাস্তা | ব্যস্ত সকালের জন্য', 'Cooking', 'ForBiggerEscapes', '8:54', 765000, 38000, 6, 'ডিম, পাউরুটি আর সবজি দিয়ে ঝটপট তিনটি নাস্তার রেসিপি।'),
    V(6, 2, 'ইলিশ ভাজা আর সরষে ইলিশ | পদ্মার স্বাদ', 'Cooking', 'Sintel', '11:19', 1580000, 87000, 12, 'সরষে বাটার সঠিক অনুপাত আর ইলিশ ভাজার টিপস।'),
    V(7, 3, 'JavaScript শিখুন বাংলায় | সম্পূর্ণ কোর্স পর্ব ১', 'Tech', 'TearsOfSteel', '22:40', 584000, 34000, 4, 'ভ্যারিয়েবল, ফাংশন আর DOM — একদম শূন্য থেকে JavaScript।'),
    V(8, 3, '২০২৬-এর সেরা বাজেট স্মার্টফোন | কোনটা কিনবেন?', 'Tech', 'SubaruOutbackOnStreetAndDirt', '10:26', 1102000, 52000, 7, '২০ হাজার টাকার মধ্যে সেরা পাঁচটি ফোনের ক্যামেরা ও ব্যাটারি টেস্ট।'),
    V(9, 3, 'React দিয়ে ওয়েবসাইট বানানো | লাইভ প্রজেক্ট', 'Tech', 'ForBiggerJoyrides', '26:13', 397000, 21000, 14, 'কম্পোনেন্ট, হুক আর API — লাইভ কোডিং করে পুরো একটি ওয়েব অ্যাপ।'),
    V(10, 4, 'লালনগীতি লাইভ | খাঁচার ভিতর অচিন পাখি', 'Music', 'BigBuckBunny', '6:48', 2740000, 154000, 5, 'ঢাকার স্টুডিওতে ধারণ করা লালনের অমর গান, নতুন আয়োজনে।'),
    V(11, 4, 'বৃষ্টির দিনের গান | আধুনিক বাংলা মেলোডি', 'Music', 'ElephantsDream', '5:37', 1935000, 98000, 11, 'বর্ষার বিকেলের জন্য শান্ত সুরের একটি গান।'),
    V(12, 4, 'ঢাকার ব্যান্ড মিউজিকের ইতিহাস | ডকুমেন্টারি', 'Music', 'Sintel', '19:55', 621000, 29000, 21, 'আশির দশক থেকে আজ — বাংলা ব্যান্ড সংগীতের যাত্রা।'),
    V(13, 5, 'পুরান ঢাকার স্ট্রিট ফুড ট্যুর | ৫০০ টাকায় কত খাওয়া যায়?', 'Vlog', 'ForBiggerMeltdowns', '16:44', 2210000, 117000, 1, 'বাকরখানি, হাজীর বিরিয়ানি আর বিউটি লাচ্ছি — পুরান ঢাকার সেরা স্বাদ।'),
    V(14, 5, 'ঢাকার যানজটে একদিন | বাস, রিকশা আর মেট্রো', 'Vlog', 'ForBiggerFun', '13:29', 888000, 43000, 8, 'মিরপুর থেকে মতিঝিল — তিন মাধ্যমে যাতায়াতের অভিজ্ঞতা।'),
    V(15, 5, 'আমার নতুন বাসা ট্যুর | ছোট্ট ফ্ল্যাট সাজানো', 'Vlog', 'ForBiggerEscapes', '11:02', 514000, 26000, 18, 'কম বাজেটে ছোট ফ্ল্যাট সুন্দর করে সাজানোর আইডিয়া।'),
    V(16, 6, 'HSC পদার্থবিজ্ঞান | নিউটনীয় বলবিদ্যা সম্পূর্ণ ক্লাস', 'Education', 'TearsOfSteel', '31:18', 743000, 39000, 6, 'বোর্ড প্রশ্নসহ নিউটনের সূত্রের সব ধরনের অংক।'),
    V(17, 6, 'ইংরেজি গ্রামার সহজে | Tense শেখার সহজ উপায়', 'Education', 'ForBiggerBlazes', '17:51', 1318000, 72000, 10, 'উদাহরণ দিয়ে সব Tense এক ক্লাসেই পরিষ্কার।'),
    V(18, 6, 'বিশ্ববিদ্যালয় ভর্তি প্রস্তুতি | শেষ ৩০ দিনের রুটিন', 'Education', 'SubaruOutbackOnStreetAndDirt', '14:07', 659000, 31000, 15, 'ঢাবি, বুয়েট ও মেডিকেল ভর্তির শেষ মুহূর্তের প্রস্তুতি পরিকল্পনা।'),
    V(19, 1, 'বান্দরবান নীলগিরি | বাংলাদেশের ছাদে', 'Travel', 'ForBiggerJoyrides', '13:36', 1077000, 58000, 24, 'নীলগিরি, নীলাচল আর চিম্বুক — বান্দরবানের সেরা তিন জায়গা।'),
    V(20, 3, 'AI দিয়ে আয় করা যায়? | বাস্তব অভিজ্ঞতা', 'Tech', 'ForBiggerMeltdowns', '12:58', 1492000, 81000, 3, 'AI টুল ব্যবহার করে ফ্রিল্যান্সিংয়ের বাস্তব চিত্র।'),
  ];

  const users = [{
    id: 1, name: 'Demo Viewer', email: 'demo@streambd.app',
    passwordHash: bcrypt.hashSync('Demo@123', 10),
    channelId: null, subscriptions: [1, 3],
    history: [
      { videoId: 4, at: daysAgo(1) },
      { videoId: 7, at: daysAgo(2) },
      { videoId: 13, at: daysAgo(3) },
    ],
    likedVideos: [4], dislikedVideos: [], likedComments: [],
  }];

  const commentSeed = [
    [4, 'Rahim Uddin', 'বাসায় বানিয়ে দেখলাম, একদম রেস্টুরেন্টের মতো হয়েছে! ধন্যবাদ।', 4200, 1],
    [4, 'Farhana Islam', 'দম দেওয়ার টিপসটা সবচেয়ে কাজে লেগেছে।', 1800, 1],
    [1, 'Tanvir Hasan', 'সাজেক যাওয়ার পরিকল্পনা ছিল, এই ভিডিও দেখে সব পরিষ্কার হয়ে গেল।', 2600, 2],
    [1, 'Sharmin Akter', 'মেঘের দৃশ্যগুলো অসাধারণ লেগেছে।', 940, 2],
    [13, 'Ariful Islam', 'পুরান ঢাকার খাবারের কোনো তুলনা নেই!', 3100, 1],
    [7, 'Nusrat Jahan', 'বাংলায় এত সুন্দর করে JavaScript বোঝানো আর কোথাও দেখিনি।', 1500, 3],
    [10, 'Kamal Hossain', 'লালনের গান শুনে মন ভরে গেল।', 2200, 4],
    [20, 'Sabbir Rahman', 'বাস্তব কথা বলেছেন, হাইপ ছাড়া। ভালো লাগল।', 870, 2],
  ];
  const comments = commentSeed.map(([videoId, name, text, likes, days], i) => ({
    id: i + 1, videoId, userId: null, name, text,
    baseLikes: likes, createdAt: daysAgo(days),
  }));

  return { users, channels, videos, comments, nextIds: { user: 2, channel: 7, video: 21, comment: comments.length + 1 } };
}

let db;
try {
  db = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
} catch {
  db = seed();
  save();
}
function save() {
  try { fs.writeFileSync(DATA_FILE, JSON.stringify(db, null, 2)); } catch { /* read-only fs */ }
}

// ------------------------------------------------------------------ helpers
const bad = (res, message, status = 400) => res.status(status).json({ error: message });
const wrap = (fn) => (req, res) => Promise.resolve(fn(req, res)).catch((e) => {
  console.error(e); bad(res, 'Server error', 500);
});
const signToken = (user) => jwt.sign({ id: user.id, email: user.email }, JWT_SECRET, { expiresIn: '30d' });

function auth(req, res, next) {
  const header = req.headers.authorization || '';
  try {
    const payload = jwt.verify(header.replace('Bearer ', ''), JWT_SECRET);
    req.user = db.users.find((u) => u.id === payload.id);
    if (!req.user) return bad(res, 'User not found', 401);
    next();
  } catch { return bad(res, 'Login required', 401); }
}
function optionalAuth(req, res, next) {
  const header = req.headers.authorization || '';
  try {
    const payload = jwt.verify(header.replace('Bearer ', ''), JWT_SECRET);
    req.user = db.users.find((u) => u.id === payload.id) || null;
  } catch { req.user = null; }
  next();
}

const channelById = (id) => db.channels.find((c) => c.id === Number(id));
const videoById = (id) => db.videos.find((v) => v.id === Number(id));

function publicChannel(c, user) {
  const extra = db.users.filter((u) => u.subscriptions.includes(c.id)).length;
  return {
    id: c.id, name: c.name, handle: c.handle, description: c.description,
    avatar: `https://picsum.photos/seed/${c.avatarSeed}/160/160`,
    banner: `https://picsum.photos/seed/${c.bannerSeed}/1280/320`,
    subscribers: c.baseSubscribers + extra,
    videoCount: db.videos.filter((v) => v.channelId === c.id).length,
    subscribed: user ? user.subscriptions.includes(c.id) : false,
    isMine: user ? user.channelId === c.id : false,
  };
}
function publicVideo(v, user) {
  const c = channelById(v.channelId);
  const userLikes = db.users.filter((u) => u.likedVideos.includes(v.id)).length;
  return {
    id: v.id, title: v.title, description: v.description, category: v.category,
    videoUrl: v.videoUrl, thumb: v.thumb, duration: v.duration,
    views: v.views, likes: v.baseLikes + userLikes, uploadedAt: v.uploadedAt,
    channel: c ? publicChannel(c, user) : null,
    liked: user ? user.likedVideos.includes(v.id) : false,
    disliked: user ? user.dislikedVideos.includes(v.id) : false,
    commentCount: db.comments.filter((cm) => cm.videoId === v.id).length,
  };
}
function publicComment(cm, user) {
  const extra = db.users.filter((u) => u.likedComments.includes(cm.id)).length;
  return {
    id: cm.id, videoId: cm.videoId, name: cm.name, text: cm.text,
    likes: cm.baseLikes + extra, createdAt: cm.createdAt,
    liked: user ? user.likedComments.includes(cm.id) : false,
    avatar: `https://picsum.photos/seed/comment-${cm.id}-${encodeURIComponent(cm.name)}/80/80`,
  };
}
function publicUser(u) {
  return {
    id: u.id, name: u.name, email: u.email, channelId: u.channelId,
    subscriptions: u.subscriptions,
    avatar: `https://picsum.photos/seed/user-${u.id}/160/160`,
  };
}
function ensureChannel(user) {
  if (user.channelId && channelById(user.channelId)) return channelById(user.channelId);
  const handle = '@' + user.name.replace(/[^a-zA-Z0-9]/g, '') + user.id;
  const channel = {
    id: db.nextIds.channel++, ownerId: user.id, name: user.name, handle,
    description: `${user.name}-এর অফিসিয়াল চ্যানেল।`,
    baseSubscribers: 0, avatarSeed: `user-${user.id}`, bannerSeed: `banner-${user.id}`,
  };
  db.channels.push(channel);
  user.channelId = channel.id;
  return channel;
}

// ------------------------------------------------------------------ routes
app.get('/health', (req, res) => res.json({ ok: true, service: 'streambd' }));

app.post('/api/auth/register', wrap(async (req, res) => {
  const { name, email, password } = req.body || {};
  if (!name || !email || !password) return bad(res, 'Name, email and password are required');
  if (password.length < 6) return bad(res, 'Password must be at least 6 characters');
  const cleanEmail = String(email).trim().toLowerCase();
  if (db.users.some((u) => u.email === cleanEmail)) return bad(res, 'Email already registered', 409);
  const user = {
    id: db.nextIds.user++, name: String(name).trim(), email: cleanEmail,
    passwordHash: bcrypt.hashSync(password, 10),
    channelId: null, subscriptions: [], history: [],
    likedVideos: [], dislikedVideos: [], likedComments: [],
  };
  db.users.push(user);
  ensureChannel(user);
  save();
  res.status(201).json({ token: signToken(user), user: publicUser(user) });
}));

app.post('/api/auth/login', wrap(async (req, res) => {
  const { email, password } = req.body || {};
  const user = db.users.find((u) => u.email === String(email || '').trim().toLowerCase());
  if (!user || !bcrypt.compareSync(password || '', user.passwordHash)) {
    return bad(res, 'Invalid email or password', 401);
  }
  res.json({ token: signToken(user), user: publicUser(user) });
}));

app.get('/api/auth/me', auth, (req, res) => res.json({ user: publicUser(req.user) }));

app.get('/api/videos', optionalAuth, (req, res) => {
  let list = [...db.videos];
  const { category, q, sort, channelId } = req.query;
  if (category && category !== 'All') list = list.filter((v) => v.category === category);
  if (channelId) list = list.filter((v) => v.channelId === Number(channelId));
  if (q) {
    const needle = String(q).toLowerCase();
    list = list.filter((v) => v.title.toLowerCase().includes(needle)
      || v.category.toLowerCase().includes(needle)
      || (channelById(v.channelId)?.name || '').toLowerCase().includes(needle));
  }
  if (sort === 'trending') list.sort((a, b) => b.views - a.views);
  else list.sort((a, b) => new Date(b.uploadedAt) - new Date(a.uploadedAt));
  res.json({ videos: list.map((v) => publicVideo(v, req.user)) });
});

app.get('/api/videos/:id', optionalAuth, (req, res) => {
  const video = videoById(req.params.id);
  if (!video) return bad(res, 'Video not found', 404);
  const upNext = db.videos
    .filter((v) => v.id !== video.id)
    .sort((a, b) => (b.category === video.category) - (a.category === video.category) || b.views - a.views)
    .slice(0, 12)
    .map((v) => publicVideo(v, req.user));
  res.json({ video: publicVideo(video, req.user), upNext });
});

app.post('/api/videos/:id/view', optionalAuth, (req, res) => {
  const video = videoById(req.params.id);
  if (!video) return bad(res, 'Video not found', 404);
  video.views += 1;
  if (req.user) {
    req.user.history = req.user.history.filter((h) => h.videoId !== video.id);
    req.user.history.unshift({ videoId: video.id, at: new Date().toISOString() });
    req.user.history = req.user.history.slice(0, 60);
  }
  save();
  res.json({ views: video.views });
});

app.post('/api/videos/:id/like', auth, (req, res) => {
  const video = videoById(req.params.id);
  if (!video) return bad(res, 'Video not found', 404);
  const action = req.body?.action;
  const u = req.user;
  if (action === 'like') {
    u.likedVideos = u.likedVideos.includes(video.id)
      ? u.likedVideos.filter((id) => id !== video.id)
      : [...u.likedVideos, video.id];
    u.dislikedVideos = u.dislikedVideos.filter((id) => id !== video.id);
  } else if (action === 'dislike') {
    u.dislikedVideos = u.dislikedVideos.includes(video.id)
      ? u.dislikedVideos.filter((id) => id !== video.id)
      : [...u.dislikedVideos, video.id];
    u.likedVideos = u.likedVideos.filter((id) => id !== video.id);
  } else return bad(res, 'Action must be like or dislike');
  save();
  res.json({ video: publicVideo(video, u) });
});

app.get('/api/videos/:id/comments', optionalAuth, (req, res) => {
  const video = videoById(req.params.id);
  if (!video) return bad(res, 'Video not found', 404);
  const comments = db.comments
    .filter((c) => c.videoId === video.id)
    .sort((a, b) => b.baseLikes - a.baseLikes || new Date(b.createdAt) - new Date(a.createdAt))
    .map((c) => publicComment(c, req.user));
  res.json({ comments });
});

app.post('/api/videos/:id/comments', auth, (req, res) => {
  const video = videoById(req.params.id);
  if (!video) return bad(res, 'Video not found', 404);
  const text = String(req.body?.text || '').trim();
  if (!text) return bad(res, 'Comment cannot be empty');
  if (text.length > 1000) return bad(res, 'Comment is too long');
  const comment = {
    id: db.nextIds.comment++, videoId: video.id, userId: req.user.id,
    name: req.user.name, text, baseLikes: 0, createdAt: new Date().toISOString(),
  };
  db.comments.push(comment);
  save();
  res.status(201).json({ comment: publicComment(comment, req.user) });
});

app.post('/api/comments/:id/like', auth, (req, res) => {
  const comment = db.comments.find((c) => c.id === Number(req.params.id));
  if (!comment) return bad(res, 'Comment not found', 404);
  const u = req.user;
  u.likedComments = u.likedComments.includes(comment.id)
    ? u.likedComments.filter((id) => id !== comment.id)
    : [...u.likedComments, comment.id];
  save();
  res.json({ comment: publicComment(comment, u) });
});

app.get('/api/channels', optionalAuth, (req, res) => {
  res.json({ channels: db.channels.map((c) => publicChannel(c, req.user)) });
});

app.get('/api/channels/:id', optionalAuth, (req, res) => {
  const channel = channelById(req.params.id);
  if (!channel) return bad(res, 'Channel not found', 404);
  const videos = db.videos
    .filter((v) => v.channelId === channel.id)
    .sort((a, b) => new Date(b.uploadedAt) - new Date(a.uploadedAt))
    .map((v) => publicVideo(v, req.user));
  res.json({ channel: publicChannel(channel, req.user), videos });
});

app.post('/api/channels/:id/subscribe', auth, (req, res) => {
  const channel = channelById(req.params.id);
  if (!channel) return bad(res, 'Channel not found', 404);
  if (req.user.channelId === channel.id) return bad(res, 'You cannot subscribe to your own channel');
  const u = req.user;
  u.subscriptions = u.subscriptions.includes(channel.id)
    ? u.subscriptions.filter((id) => id !== channel.id)
    : [...u.subscriptions, channel.id];
  save();
  res.json({ channel: publicChannel(channel, u), subscriptions: u.subscriptions });
});

app.get('/api/subscriptions', auth, (req, res) => {
  const videos = db.videos
    .filter((v) => req.user.subscriptions.includes(v.channelId))
    .sort((a, b) => new Date(b.uploadedAt) - new Date(a.uploadedAt))
    .map((v) => publicVideo(v, req.user));
  const channels = req.user.subscriptions
    .map((id) => channelById(id)).filter(Boolean)
    .map((c) => publicChannel(c, req.user));
  res.json({ videos, channels });
});

app.get('/api/history', auth, (req, res) => {
  const videos = req.user.history
    .map((h) => videoById(h.videoId)).filter(Boolean)
    .map((v) => publicVideo(v, req.user));
  const liked = req.user.likedVideos
    .map((id) => videoById(id)).filter(Boolean)
    .map((v) => publicVideo(v, req.user));
  res.json({ videos, liked });
});

app.post('/api/videos', auth, (req, res) => {
  const { title, category, videoUrl, thumb: thumbUrl, description, duration } = req.body || {};
  if (!title || !videoUrl) return bad(res, 'Title and video URL are required');
  if (!/^https?:\/\/.+\.mp4(\?.*)?$/i.test(String(videoUrl).trim())) {
    return bad(res, 'Video URL must be a direct .mp4 link');
  }
  const channel = ensureChannel(req.user);
  const video = {
    id: db.nextIds.video++, channelId: channel.id,
    title: String(title).trim(),
    category: category || 'Vlog',
    videoUrl: String(videoUrl).trim(),
    thumb: thumbUrl && /^https?:\/\//.test(thumbUrl) ? thumbUrl : thumb(`upload-${Date.now()}`),
    duration: duration || '0:00',
    views: 0, baseLikes: 0,
    uploadedAt: new Date().toISOString(),
    description: String(description || '').trim(),
  };
  db.videos.unshift(video);
  save();
  res.status(201).json({ video: publicVideo(video, req.user), user: publicUser(req.user) });
});

// ------------------------------------------------------------------ static
const dist = path.join(__dirname, '..', 'dist');
app.use(express.static(dist));
app.use((req, res) => {
  if (req.path.startsWith('/api/')) return bad(res, 'Not found', 404);
  res.sendFile(path.join(dist, 'index.html'));
});

if (require.main === module) {
  app.listen(PORT, () => console.log(`StreamBD চলছে: http://localhost:${PORT}`));
}
module.exports = app;
