import crypto from 'node:crypto';

/**
 * Built-in utility shortcuts (clean typography when no brand icon exists, matching anti-slop rules).
 */
function buildBuiltinHubTiles(config) {
  return [
    {
      id: 'builtin:dvr',
      name: 'DVR',
      displayTitle: 'DVR Live',
      subtitle: `${config.dvr.channels} Kamera · ISAPI`,
      url: 'internal://dvr',
      category: 'favorite',
      iconKey: null,
      openMode: 'internal',
      status: 'up',
    },
    {
      id: 'builtin:bmkg',
      name: 'BMKG',
      displayTitle: 'Radar BMKG',
      subtitle: 'Cuaca & Peringatan',
      url: 'internal://weather',
      category: 'favorite',
      iconKey: null,
      openMode: 'internal',
      status: 'up',
    },
    {
      id: 'builtin:status',
      name: 'Status',
      displayTitle: 'Server Status',
      subtitle: 'Uptime 90 Hari',
      url: 'internal://status',
      category: 'utility',
      iconKey: null,
      openMode: 'internal',
      status: 'up',
    },
    {
      id: 'builtin:settings',
      name: 'Set',
      displayTitle: 'Pengaturan myOS',
      subtitle: 'PIN, BMKG & DVR',
      url: 'internal://settings',
      category: 'utility',
      iconKey: null,
      openMode: 'internal',
      status: 'up',
    },
  ];
}

/**
 * Merge auto-discovered server web services, built-in myOS utilities, and user bookmarks.
 */
export function getAppHubList(db, config) {
  const services = db.prepare('SELECT * FROM services WHERE hidden = 0 ORDER BY name ASC').all();
  const customApps = db.prepare('SELECT * FROM apps ORDER BY sort_order ASC, name ASC').all();

  const discoveredTiles = services
    .filter((s) => s.url || s.kind === 'web' || s.icon_key)
    .map((s) => ({
      id: `svc:${s.id}`,
      name: s.name,
      displayTitle: s.name,
      subtitle: s.port ? `:${s.port} · ${s.source}` : s.source,
      url: s.url || '',
      category: s.kind === 'web' ? 'favorite' : 'infra',
      iconKey: s.icon_key || null,
      openMode: s.url ? 'iframe' : 'none',
      status: s.last_status,
      monitored: true,
    }));

  const bookmarkTiles = customApps.map((a) => ({
    id: a.id,
    name: a.name,
    displayTitle: a.name,
    subtitle: a.subtitle || a.url,
    url: a.url,
    category: a.category || 'bookmark',
    iconKey: a.icon_key || null,
    openMode: a.open_mode || 'auto',
    status: null,
    monitored: false,
    deletable: true,
  }));

  const merged = [...discoveredTiles, ...buildBuiltinHubTiles(config), ...bookmarkTiles];

  // Deduplicate by lowercase name while keeping priority order
  const seen = new Set();
  const unique = [];
  for (const item of merged) {
    const key = item.name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(item);
  }
  return unique;
}

export function addCustomApp(db, { name, subtitle = '', url, category = 'bookmark', openMode = 'auto', iconKey = null }) {
  const id = `app:${crypto.randomUUID().slice(0, 8)}`;
  db.prepare(`
    INSERT INTO apps (id, name, subtitle, url, category, icon_key, open_mode, pinned, sort_order)
    VALUES (?, ?, ?, ?, ?, ?, ?, 1, 50)
  `).run(id, name.trim(), subtitle.trim(), url.trim(), category, iconKey, openMode);

  return db.prepare('SELECT * FROM apps WHERE id = ?').get(id);
}

export function removeCustomApp(db, appId) {
  const res = db.prepare('DELETE FROM apps WHERE id = ?').run(appId);
  return res.changes > 0;
}
