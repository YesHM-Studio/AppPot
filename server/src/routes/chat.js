import { Router } from 'express';
import path from 'path';
import fs from 'fs';
import multer from 'multer';
import { randomUUID as uuid } from 'crypto';
import db, { now } from '../db/index.js';
import { member } from '../middleware/auth.js';
import { CHAT_DIR } from '../config.js';
import { Bad, h, str, limit, rm } from '../lib.js';

export default function chat(io) {
  const r = Router();
  r.use(member);
  const OK_EXT = ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.pdf', '.txt', '.zip', '.xlsx', '.docx', '.pptx', '.hwp', '.hwpx'];
  const upload = multer({ dest: path.join(CHAT_DIR, '../tmp'), limits: { fileSize: 20 * 1024 * 1024, files: 1 } });

  const getRoom = db.prepare('SELECT * FROM rooms WHERE id = ?');
  const inRoom = (req) => {
    const x = getRoom.get(req.params.id);
    if (!x || (x.buyer_id !== req.user.id && x.seller_id !== req.user.id)) throw new Bad('대화를 찾을 수 없어요.', 404);
    return x;
  };
  const msgOut = (m) => ({ id: m.id, room_id: m.room_id, sender_id: m.sender_id, body: m.body, file_name: m.file_name, created_at: m.created_at });
  const markRead = (room, uid) => db.prepare(`UPDATE rooms SET ${room.buyer_id === uid ? 'buyer_read_at' : 'seller_read_at'} = ? WHERE id = ?`).run(now(), room.id);

  function send(room, uid, body, file = null, name = null) {
    const m = { id: uuid(), room_id: room.id, sender_id: uid, body, file, file_name: name, created_at: now() };
    db.transaction(() => {
      db.prepare('INSERT INTO messages (id, room_id, sender_id, body, file, file_name, created_at) VALUES (@id,@room_id,@sender_id,@body,@file,@file_name,@created_at)').run(m);
      db.prepare('UPDATE rooms SET last_at = ? WHERE id = ?').run(m.created_at, room.id);
      markRead(room, uid);
    })();
    io.to(`u:${room.buyer_id}`).to(`u:${room.seller_id}`).emit('message', msgOut(m));
    return msgOut(m);
  }

  r.get('/rooms', h((req, res) => {
    const id = req.user.id;
    res.json(db.prepare(`
      SELECT r.id, r.last_at, r.listing_id, l.title, l.status, l.price, l.kind, r.buyer_id = @id AS buying,
        CASE WHEN r.buyer_id = @id THEN s.name ELSE b.name END other,
        (SELECT CASE WHEN m.file_name IS NOT NULL THEN '파일: ' || m.file_name ELSE m.body END FROM messages m WHERE m.room_id = r.id ORDER BY m.created_at DESC, m.rowid DESC LIMIT 1) last,
        (SELECT COUNT(*) FROM messages m WHERE m.room_id = r.id AND m.sender_id <> @id AND m.created_at > CASE WHEN r.buyer_id = @id THEN r.buyer_read_at ELSE r.seller_read_at END) unread
      FROM rooms r JOIN listings l ON l.id = r.listing_id JOIN users b ON b.id = r.buyer_id JOIN users s ON s.id = r.seller_id
      WHERE r.buyer_id = @id OR r.seller_id = @id ORDER BY r.last_at DESC`).all({ id }));
  }));

  // 매물 문의: 처음이면 방을 만들고 첫 글을 보낸다.
  r.post('/rooms', h((req, res) => {
    limit(`room:${req.user.id}`, 30, 3600000);
    const l = db.prepare('SELECT * FROM listings WHERE id = ?').get(str(req.body?.listing_id, 60)), body = str(req.body?.body, 2000);
    if (!l || !['live', 'reserved'].includes(l.status)) throw new Bad('지금은 문의할 수 없는 매물이에요.');
    if (l.seller_id === req.user.id) throw new Bad('내 매물에는 문의할 수 없어요.');
    let room = db.prepare('SELECT * FROM rooms WHERE listing_id = ? AND buyer_id = ?').get(l.id, req.user.id);
    if (!room && !body) throw new Bad('문의 내용을 적어 주세요.');
    if (!room) {
      const id = uuid(), t = now();
      db.prepare('INSERT INTO rooms (id, listing_id, buyer_id, seller_id, created_at, last_at) VALUES (?,?,?,?,?,?)').run(id, l.id, req.user.id, l.seller_id, t, t);
      room = getRoom.get(id);
    }
    if (body) send(room, req.user.id, body);
    res.json({ id: room.id });
  }));

  r.get('/rooms/:id/messages', h((req, res) => {
    const room = inRoom(req); markRead(room, req.user.id);
    res.json(db.prepare('SELECT * FROM (SELECT *, rowid rid FROM messages WHERE room_id = ? ORDER BY created_at DESC, rowid DESC LIMIT 300) ORDER BY created_at, rid').all(room.id).map(msgOut));
  }));
  r.post('/rooms/:id/read', h((req, res) => { markRead(inRoom(req), req.user.id); res.json({ ok: true }); }));

  r.post('/rooms/:id/messages', h((req, res) => {
    limit(`msg:${req.user.id}`, 60, 60000, '메시지를 너무 빨리 보내고 있어요.');
    const room = inRoom(req), body = str(req.body?.body, 2000);
    if (!body) throw new Bad('내용을 적어 주세요.');
    res.json(send(room, req.user.id, body));
  }));

  r.post('/rooms/:id/files', upload.single('file'), h((req, res) => {
    const f = req.file; if (!f) throw new Bad('파일을 골라 주세요.');
    try {
      limit(`file:${req.user.id}`, 30, 3600000);
      const room = inRoom(req), name = str(Buffer.from(f.originalname, 'latin1').toString('utf8').replace(/[\\/\x00-\x1f]/g, '_'), 120) || '파일', ext = path.extname(name).toLowerCase();
      if (!OK_EXT.includes(ext)) throw new Bad('사진·PDF·문서·ZIP 파일만 보낼 수 있어요.');
      const file = uuid() + ext; fs.renameSync(f.path, path.join(CHAT_DIR, file));
      res.json(send(room, req.user.id, '', file, name));
    } catch (e) { rm(f.path); throw e; }
  }));

  // 채팅 파일은 대화 당사자만 내려받는다.
  r.get('/rooms/:id/files/:mid', h((req, res) => {
    const room = inRoom(req), m = db.prepare('SELECT * FROM messages WHERE id = ? AND room_id = ?').get(req.params.mid, room.id);
    if (!m?.file) throw new Bad('파일을 찾을 수 없어요.', 404);
    res.download(path.join(CHAT_DIR, m.file), m.file_name);
  }));
  return r;
}
