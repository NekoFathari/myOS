import React, { useState } from 'react';
import { X } from 'lucide-react';

const SEVERITY_ACCENT = {
  critical: '#F43F5E',
  warn: '#F59E0B',
  info: '#38BDF8',
};

export function NotificationsDrawer({ open, notifications, onClose, onMarkAllRead, onActionTab }) {
  const [filter, setFilter] = useState('all');
  if (!open) return null;

  const categories = [
    { id: 'all', label: 'Semua' },
    { id: 'alert', label: 'Peringatan' },
    { id: 'weather', label: 'Cuaca' },
    { id: 'dvr', label: 'DVR' },
    { id: 'system', label: 'Sistem' },
  ];

  const items = (notifications?.items || []).filter(
    (item) => filter === 'all' || item.category === filter
  );

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <aside className="drawer-panel" onClick={(e) => e.stopPropagation()} aria-label="Panel Notifikasi">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 22 }}>Notifikasi &amp; Aktivitas</h2>
            <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 2 }}>
              {notifications?.unreadCount || 0} belum dibaca · Server .10
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn-ghost tv-focusable" onClick={onMarkAllRead}>
              Tandai Dibaca
            </button>
            <button type="button" className="bell-btn tv-focusable" onClick={onClose} aria-label="Tutup">
              <X size={18} />
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {categories.map((c) => (
            <button
              key={c.id}
              type="button"
              className={`filter-chip tv-focusable ${filter === c.id ? 'active' : ''}`}
              onClick={() => setFilter(c.id)}
            >
              {c.label}
            </button>
          ))}
        </div>

        {items.length === 0 ? (
          <div style={{ padding: 28, textAlign: 'center', color: 'var(--text-muted)', border: '1px dashed var(--border-subtle)', borderRadius: 16 }}>
            Belum ada notifikasi di kategori ini.
          </div>
        ) : (
          items.map((n) => (
            <div
              key={n.id}
              style={{
                borderRadius: 14,
                padding: 14,
                background: 'rgba(15, 23, 42, 0.85)',
                border: '1px solid var(--border-subtle)',
                borderLeft: `4px solid ${SEVERITY_ACCENT[n.severity] || '#38BDF8'}`,
                opacity: n.isRead ? 0.78 : 1,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--text-muted)' }}>
                <span style={{ textTransform: 'uppercase', fontWeight: 700 }}>{n.category}</span>
                <span>{new Date(n.createdAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}</span>
              </div>
              <div style={{ fontWeight: 700, fontSize: 15, marginTop: 4 }}>{n.title}</div>
              <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4 }}>{n.body}</div>
              {n.actionTab && (
                <div style={{ marginTop: 10 }}>
                  <button
                    type="button"
                    className="btn-ghost tv-focusable"
                    onClick={() => {
                      onActionTab(n.actionTab);
                      onClose();
                    }}
                  >
                    {n.actionLabel || 'Buka'}
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </aside>
    </div>
  );
}
