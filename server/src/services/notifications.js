import { randomUUID } from 'node:crypto';

export function addNotification(db, { category, severity, title, body, actionLabel = null, actionTab = null }) {
  const id = randomUUID();
  const createdAt = Date.now();
  db.prepare(`
    INSERT INTO notifications (id, category, severity, title, body, action_label, action_tab, is_read, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)
  `).run(id, category, severity, title, body, actionLabel, actionTab, createdAt);

  db.prepare(`
    DELETE FROM notifications WHERE id NOT IN (
      SELECT id FROM notifications ORDER BY created_at DESC LIMIT 150
    )
  `).run();

  return { id, category, severity, title, body, actionLabel, actionTab, isRead: false, createdAt };
}

export function listNotifications(db, category = 'all') {
  const rows = category && category !== 'all'
    ? db.prepare('SELECT * FROM notifications WHERE category = ? ORDER BY created_at DESC LIMIT 50').all(category)
    : db.prepare('SELECT * FROM notifications ORDER BY created_at DESC LIMIT 50').all();

  const unreadCount = db.prepare('SELECT COUNT(*) AS cnt FROM notifications WHERE is_read = 0').get().cnt;

  return {
    unreadCount,
    items: rows.map((r) => ({
      id: r.id,
      category: r.category,
      severity: r.severity,
      title: r.title,
      body: r.body,
      actionLabel: r.action_label,
      actionTab: r.action_tab,
      isRead: Boolean(r.is_read),
      createdAt: r.created_at,
    })),
  };
}

export function markAllNotificationsRead(db) {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE is_read = 0').run();
}
