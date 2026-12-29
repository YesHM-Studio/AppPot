import path from 'path';
import db from './db/index.js';
import { CHAT_DIR, IMG_DIR } from './config.js';
import { rm } from './lib.js';

export function dropImages(listingId) {
  db.prepare('SELECT file FROM images WHERE listing_id = ?').all(listingId).forEach((i) => rm(path.join(IMG_DIR, i.file)));
  db.prepare('DELETE FROM images WHERE listing_id = ?').run(listingId);
}

// 두 사람 모두 탈퇴한 대화는 파일까지 지운다.
export function dropEmptyRooms() {
  const rooms = db.prepare(`SELECT r.id FROM rooms r JOIN users b ON b.id = r.buyer_id JOIN users s ON s.id = r.seller_id WHERE b.status = 'withdrawn' AND s.status = 'withdrawn'`).all();
  for (const { id } of rooms) {
    db.prepare('SELECT file FROM messages WHERE room_id = ? AND file IS NOT NULL').all(id).forEach((m) => rm(path.join(CHAT_DIR, m.file)));
    db.prepare('DELETE FROM rooms WHERE id = ?').run(id);
  }
}
