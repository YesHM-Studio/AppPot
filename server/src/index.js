import express from 'express';
import path from 'path';
import fs from 'fs';
import { createServer } from 'http';
import { Server } from 'socket.io';
import multer from 'multer';
import db from './db/index.js';
import { PORT, PUBLIC_DIR, DEMO_DIR, IMG_DIR, SITE_URL, isProd, ROOT } from './config.js';
import { userFromToken } from './middleware/auth.js';
import { setup } from './setup.js';
import auth from './routes/auth.js';
import listings, { one } from './routes/listings.js';
import admin from './routes/admin.js';
import chat from './routes/chat.js';

setup();
const app = express(), http = createServer(app);
http.keepAliveTimeout = 65000; http.headersTimeout = 66000;
const io = new Server(http, { maxHttpBufferSize: 1e4 });
io.use((s, next) => { const u = userFromToken(s.handshake.auth?.token); if (!u) return next(new Error('login')); s.join(`u:${u.id}`); next(); });

app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use((req, res, next) => {
  res.set({ 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'SAMEORIGIN', 'Referrer-Policy': 'strict-origin-when-cross-origin' });
  next();
});
app.use(express.json({ limit: '100kb' }));
app.get('/health', (req, res) => res.json({ ok: true }));
app.use('/uploads/listings', express.static(IMG_DIR, { maxAge: '30d', immutable: true, index: false }));
app.use('/demo', express.static(DEMO_DIR, { maxAge: '10m', setHeaders: (res) => res.set('X-Robots-Tag', 'noindex') }), (req, res) => res.status(404).type('text').send('없는 화면이에요.'));
app.use('/api', (req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
app.use('/api/auth', auth);
app.use('/api/listings', listings);
app.use('/api/chat', chat(io));
app.use('/api/admin', admin);
app.use('/api', (req, res) => res.status(404).json({ error: '없는 주소예요.' }));

app.get('/robots.txt', (req, res) => res.type('text').send(`User-agent: *\nDisallow: /admin\nDisallow: /my\nDisallow: /chat\nDisallow: /sell\nDisallow: /demo/\nSitemap: ${SITE_URL}/sitemap.xml\n`));
app.get('/sitemap.xml', (req, res) => {
  const rows = db.prepare("SELECT id, updated_at FROM listings WHERE status IN ('live','reserved') ORDER BY published_at DESC LIMIT 5000").all();
  const u = (p, d) => `<url><loc>${SITE_URL}${p}</loc>${d ? `<lastmod>${d.slice(0, 10)}</lastmod>` : ''}</url>`;
  res.type('xml').send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${u('/')}${u('/listings')}${u('/guide')}${rows.map((l) => u(`/listing/${l.id}`, l.updated_at)).join('')}</urlset>`);
});

const html = path.join(PUBLIC_DIR, 'index.html');
if (fs.existsSync(html)) {
  app.use('/assets', express.static(path.join(PUBLIC_DIR, 'assets'), { maxAge: '1y', immutable: true }));
  app.use(express.static(PUBLIC_DIR, { index: false, maxAge: '1h' }));
  const page = fs.readFileSync(html, 'utf8'), e = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  app.get('*', (req, res) => {
    let out = page; const m = req.path.match(/^\/listing\/([\w-]{8,60})$/);
    if (m) { // 카카오톡 등으로 매물 주소를 보냈을 때 제목·사진이 보이게 한다.
      const l = one.get(m[1]);
      if (l && ['live', 'reserved', 'sold'].includes(l.status)) {
        const img = db.prepare('SELECT file FROM images WHERE listing_id = ? ORDER BY sort, rowid LIMIT 1').get(l.id), t = `${l.title} - 앱팟`;
        const fill = (s, re, v) => s.replace(re, (_, a, b) => a + e(v) + b);
        out = fill(out, /(<title>)[^<]*(<\/title>)/, t);
        out = fill(out, /(<meta property="og:title" content=")[^"]*(")/, t);
        out = fill(out, /(<meta property="og:description" content=")[^"]*(")/, l.summary);
        out = fill(out, /(<meta name="description" content=")[^"]*(")/, l.summary);
        if (img) out = out.replace('</head>', () => `<meta property="og:image" content="${SITE_URL}/uploads/listings/${img.file}">\n</head>`);
      } else res.status(404);
    }
    res.set('Cache-Control', 'no-cache').type('html').send(out);
  });
} else app.get('*', (req, res) => res.status(503).send('화면 파일이 없습니다. npm run build 를 먼저 실행하세요.'));

app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  if (err instanceof multer.MulterError) return res.status(400).json({ error: err.code === 'LIMIT_FILE_SIZE' ? '파일이 너무 커요.' : '올릴 수 있는 파일 수를 넘었어요.' });
  const s = err.status || 500;
  if (s >= 500) console.error(err);
  res.status(s).json({ error: s >= 500 ? '서버에 문제가 생겼어요. 잠시 후 다시 시도해 주세요.' : err.type === 'entity.parse.failed' ? '잘못된 요청이에요.' : err.message });
});

http.listen(PORT, () => console.log(`앱팟 서버 http://localhost:${PORT} (자료 폴더: ${ROOT}${isProd && !process.env.DATA_DIR ? ' — 주의: DATA_DIR 미설정, 재배포하면 자료가 사라질 수 있음' : ''})`));
for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => { io.close(); http.close(() => { db.close(); process.exit(0); }); setTimeout(() => process.exit(0), 5000).unref(); });
