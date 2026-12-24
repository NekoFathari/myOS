import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { AppIcon } from '../components/AppIcon.jsx';

export function AppHubView({ apps = [], onOpenApp, onAddApp, onDeleteApp }) {
  const [selectedId, setSelectedId] = useState(apps[0]?.id || null);
  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [url, setUrl] = useState('https://');
  const [openMode, setOpenMode] = useState('auto');

  const selected = apps.find((a) => a.id === selectedId) || apps[0] || null;
  const favorites = apps.filter((a) => a.category === 'favorite' || a.category === 'bookmark');
  const infra = apps.filter((a) => a.category === 'infra' || a.category === 'database' || a.category === 'media');
  const utilities = apps.filter((a) => a.category === 'utility');

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!name.trim() || !url.trim()) return;
    await onAddApp({ name, subtitle, url, category: 'bookmark', openMode });
    setName('');
    setSubtitle('');
    setUrl('https://');
    setShowAdd(false);
  };

  const renderGroup = (title, items, allowAddTile = false) => (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.08em', color: 'var(--text-muted)', textTransform: 'uppercase' }}>
        {title}
      </div>
      <div className="hub-tiles-row">
        {items.map((app) => (
          <div
            key={app.id}
            role="button"
            tabIndex={0}
            className={`hub-tile tv-focusable ${selected?.id === app.id ? 'is-tv-focused' : ''}`}
            onFocus={() => setSelectedId(app.id)}
            onMouseEnter={() => setSelectedId(app.id)}
            onClick={() => onOpenApp(app)}
            onKeyDown={(e) => e.key === 'Enter' && onOpenApp(app)}
          >
            <div className="hub-tile-top">
              <AppIcon iconKey={app.iconKey} title={app.name} />
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                {app.deletable && (
                  <button
                    type="button"
                    aria-label={`Hapus ${app.name}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteApp(app.id);
                    }}
                    style={{ background: 'transparent', border: 'none', color: '#94A3B8', cursor: 'pointer', padding: 2 }}
                  >
                    <Trash2 size={14} />
                  </button>
                )}
                {app.monitored && (
                  <span className={`status-dot ${app.status === 'up' ? 'up' : app.status === 'degraded' ? 'degraded' : 'down'}`} />
                )}
              </div>
            </div>
            <div>
              <div className="hub-tile-title">{app.displayTitle || app.name}</div>
              <div className="hub-tile-sub">{app.subtitle}</div>
            </div>
          </div>
        ))}

        {allowAddTile && (
          <button
            type="button"
            className="hub-tile tv-focusable"
            onClick={() => setShowAdd(true)}
            style={{
              borderStyle: 'dashed',
              borderColor: 'rgba(148,163,184,0.38)',
              alignItems: 'center',
              justifyContent: 'center',
              textAlign: 'center',
              gap: 6,
            }}
          >
            <Plus size={22} color="#38BDF8" />
            <div style={{ fontWeight: 700 }}>+ Tambah App</div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Website atau Bookmark</div>
          </button>
        )}
      </div>
    </section>
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {selected && (
        <div
          className="glass-card"
          style={{
            padding: '18px 22px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 16,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <AppIcon iconKey={selected.iconKey} title={selected.name} />
            <div>
              <div style={{ fontSize: 12, color: 'var(--online)', fontWeight: 700 }}>
                {selected.monitored ? `STATUS: ${String(selected.status || 'UP').toUpperCase()}` : 'APP HUB SHORTCUT'}
              </div>
              <div style={{ fontSize: 22, fontWeight: 800 }}>{selected.displayTitle || selected.name}</div>
              <div style={{ fontSize: 13, color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }}>
                {selected.url || selected.subtitle}
              </div>
            </div>
          </div>
          <button type="button" className="btn-primary tv-focusable" onClick={() => onOpenApp(selected)}>
            ▶ Buka Aplikasi (OK)
          </button>
        </div>
      )}

      {renderGroup('Favorit & Aplikasi Web', favorites, true)}
      {infra.length > 0 && renderGroup('Infrastruktur & Server', infra)}
      {utilities.length > 0 && renderGroup('Utilitas Lokal myOS (Tipografi Bersih)', utilities)}

      {showAdd && (
        <div className="modal-backdrop" onClick={() => setShowAdd(false)}>
          <form className="modal-card" onClick={(e) => e.stopPropagation()} onSubmit={handleCreate}>
            <h3 style={{ marginTop: 0 }}>Tambah Pintasan App Hub</h3>
            <div style={{ display: 'grid', gap: 12 }}>
              <input
                required
                placeholder="Nama App (mis. YouTube TV)"
                value={name}
                onChange={(e) => setName(e.target.value)}
                style={{ padding: 10, borderRadius: 10, background: '#070b14', color: '#fff', border: '1px solid var(--border-strong)' }}
              />
              <input
                placeholder="Keterangan singkat (mis. Hiburan)"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                style={{ padding: 10, borderRadius: 10, background: '#070b14', color: '#fff', border: '1px solid var(--border-strong)' }}
              />
              <input
                required
                placeholder="https://..."
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                style={{ padding: 10, borderRadius: 10, background: '#070b14', color: '#fff', border: '1px solid var(--border-strong)' }}
              />
              <select
                value={openMode}
                onChange={(e) => setOpenMode(e.target.value)}
                style={{ padding: 10, borderRadius: 10, background: '#070b14', color: '#fff', border: '1px solid var(--border-strong)' }}
              >
                <option value="auto">Otomatis (Lokal di dalam myOS, Luar di Tab Baru)</option>
                <option value="iframe">Selalu di dalam jendela myOS</option>
                <option value="tab">Selalu buka di tab baru</option>
              </select>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 18 }}>
              <button type="button" className="btn-ghost" onClick={() => setShowAdd(false)}>Batal</button>
              <button type="submit" className="btn-primary">Simpan ke App Hub</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
