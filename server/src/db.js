import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

/**
 * Initialize SQLite database for myOS (90-day uptime, server outages, DVR 7-day events,
 * custom App Hub entries, notifications, and persisted runtime settings).
 * @param {string} dbPath
 */
export function openDatabase(dbPath) {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS services (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      source TEXT NOT NULL,
      kind TEXT NOT NULL,
      port INTEGER,
      url TEXT,
      icon_key TEXT,
      hidden INTEGER NOT NULL DEFAULT 0,
      first_seen_at INTEGER NOT NULL,
      last_seen_at INTEGER NOT NULL,
      last_status TEXT NOT NULL DEFAULT 'unknown',
      last_latency_ms INTEGER
    );

    CREATE TABLE IF NOT EXISTS uptime_daily (
      service_id TEXT NOT NULL,
      day_key TEXT NOT NULL,
      checks_total INTEGER NOT NULL DEFAULT 0,
      checks_up INTEGER NOT NULL DEFAULT 0,
      checks_degraded INTEGER NOT NULL DEFAULT 0,
      checks_down INTEGER NOT NULL DEFAULT 0,
      server_down_minutes INTEGER NOT NULL DEFAULT 0,
      avg_latency_ms INTEGER DEFAULT 0,
      PRIMARY KEY (service_id, day_key),
      FOREIGN KEY (service_id) REFERENCES services(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS server_heartbeats (
      minute_ts INTEGER PRIMARY KEY
    );

    CREATE TABLE IF NOT EXISTS server_outages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      started_at INTEGER NOT NULL,
      ended_at INTEGER NOT NULL,
      duration_minutes INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS incidents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      service_id TEXT,
      service_name TEXT NOT NULL,
      severity TEXT NOT NULL,
      message TEXT NOT NULL,
      started_at INTEGER NOT NULL,
      resolved_at INTEGER
    );

    CREATE TABLE IF NOT EXISTS dvr_persons (
      id TEXT PRIMARY KEY,
      label TEXT NOT NULL,
      color TEXT NOT NULL,
      notes TEXT DEFAULT '',
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS dvr_events (
      id TEXT PRIMARY KEY,
      channel_id TEXT NOT NULL,
      channel_name TEXT NOT NULL,
      event_type TEXT NOT NULL,
      person_id TEXT,
      person_label TEXT NOT NULL,
      confidence REAL NOT NULL DEFAULT 0,
      bbox_json TEXT,
      snapshot_file TEXT,
      detected_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_dvr_events_detected ON dvr_events(detected_at DESC);
    CREATE INDEX IF NOT EXISTS idx_dvr_events_expires ON dvr_events(expires_at);

    CREATE TABLE IF NOT EXISTS apps (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      subtitle TEXT NOT NULL DEFAULT '',
      url TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'bookmark',
      icon_key TEXT,
      open_mode TEXT NOT NULL DEFAULT 'auto',
      pinned INTEGER NOT NULL DEFAULT 1,
      service_id TEXT,
      sort_order INTEGER NOT NULL DEFAULT 100
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      category TEXT NOT NULL,
      severity TEXT NOT NULL,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      action_label TEXT,
      action_tab TEXT,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_notifications_created ON notifications(created_at DESC);
  `);

  seedDefaultPersons(db);
  return db;
}

function seedDefaultPersons(db) {
  const existing = db.prepare('SELECT COUNT(*) AS cnt FROM dvr_persons').get();
  if (existing.cnt > 0) return;

  const now = Date.now();
  const insert = db.prepare(
    'INSERT INTO dvr_persons (id, label, color, notes, created_at) VALUES (?, ?, ?, ?, ?)'
  );
  const defaults = [
    ['person-a', 'Orang A', '#38BDF8', 'Penghuni / Profil Utama'],
    ['person-b', 'Orang B', '#818CF8', 'Penghuni / Profil Kedua'],
    ['person-c', 'Orang C', '#10B981', 'Anggota Keluarga / Tamu Tetap'],
    ['unknown', 'Tak Dikenal', '#F59E0B', 'Perlu identifikasi manual'],
  ];
  for (const [id, label, color, notes] of defaults) {
    insert.run(id, label, color, notes, now);
  }
}

export function getSetting(db, key, fallback = null) {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
  if (!row) return fallback;
  try {
    return JSON.parse(row.value);
  } catch {
    return row.value;
  }
}

export function setSetting(db, key, value) {
  db.prepare(
    `INSERT INTO settings (key, value, updated_at)
     VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
  ).run(key, JSON.stringify(value), Date.now());
}
