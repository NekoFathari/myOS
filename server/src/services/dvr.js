import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

/**
 * Compute RFC 2617 / 7616 HTTP Digest Authorization header without external packages.
 */
export function buildDigestAuthHeader({ method, uri, username, password, challengeHeader, nc = '00000001' }) {
  const params = {};
  const regex = /(\w+)=(?:"([^"]+)"|([^,\s]+))/g;
  let match;
  while ((match = regex.exec(challengeHeader)) !== null) {
    params[match[1]] = match[2] ?? match[3];
  }

  const algoName = String(params.algorithm || 'MD5').toUpperCase();
  const hashFn = algoName.includes('SHA-256') ? 'sha256' : 'md5';
  const hash = (val) => crypto.createHash(hashFn).update(val).digest('hex');

  const realm = params.realm || '';
  const nonce = params.nonce || '';
  const qop = (params.qop || '').split(',').map((s) => s.trim()).find((q) => q === 'auth') || '';
  const cnonce = crypto.randomBytes(8).toString('hex');

  const ha1 = hash(`${username}:${realm}:${password}`);
  const ha2 = hash(`${method}:${uri}`);
  const response = qop
    ? hash(`${ha1}:${nonce}:${nc}:${cnonce}:${qop}:${ha2}`)
    : hash(`${ha1}:${nonce}:${ha2}`);

  const parts = [
    `username="${username}"`,
    `realm="${realm}"`,
    `nonce="${nonce}"`,
    `uri="${uri}"`,
    `response="${response}"`,
  ];
  if (params.algorithm) parts.push(`algorithm=${params.algorithm}`);
  if (params.opaque) parts.push(`opaque="${params.opaque}"`);
  if (qop) {
    parts.push(`qop=${qop}`);
    parts.push(`nc=${nc}`);
    parts.push(`cnonce="${cnonce}"`);
  }
  return `Digest ${parts.join(', ')}`;
}

/**
 * Perform an HTTP request against Hikvision ISAPI with automatic Digest Auth challenge-response.
 */
export async function digestFetch(url, { method = 'GET', username, password, timeoutMs = 4000 } = {}) {
  const parsed = new URL(url);
  const uri = `${parsed.pathname}${parsed.search}`;

  const first = await fetch(url, { method, signal: AbortSignal.timeout(timeoutMs) });
  if (first.status !== 401) return first;

  const wwwAuth = first.headers.get('www-authenticate') || '';
  if (!wwwAuth.toLowerCase().startsWith('digest')) {
    return first;
  }

  const authHeader = buildDigestAuthHeader({
    method,
    uri,
    username,
    password,
    challengeHeader: wwwAuth,
  });

  return fetch(url, {
    method,
    signal: AbortSignal.timeout(timeoutMs),
    headers: { Authorization: authHeader },
  });
}

/**
 * Parse a Hikvision ISAPI EventNotificationAlert XML payload into structured event fields.
 */
export function parseIsapiEventXml(xmlText) {
  const tag = (name) => {
    const m = xmlText.match(new RegExp(`<${name}[^>]*>([^<]+)</${name}>`, 'i'));
    return m ? m[1].trim() : null;
  };

  const eventType = tag('eventType') || 'VMD';
  const eventState = tag('eventState') || 'active';
  const channelId = tag('channelID') || tag('dynChannelID') || '1';
  const dateTimeRaw = tag('dateTime');
  const detectedAt = dateTimeRaw ? (Date.parse(dateTimeRaw) || Date.now()) : Date.now();

  const x = Number(tag('positionX') ?? tag('X') ?? 36);
  const y = Number(tag('positionY') ?? tag('Y') ?? 24);
  const w = Number(tag('width') ?? 22);
  const h = Number(tag('height') ?? 48);

  return {
    eventType,
    eventState,
    channelId: String(channelId),
    detectedAt,
    bbox: {
      x: Math.max(2, Math.min(85, Number.isFinite(x) ? x : 36)),
      y: Math.max(2, Math.min(80, Number.isFinite(y) ? y : 24)),
      w: Math.max(8, Math.min(60, Number.isFinite(w) ? w : 22)),
      h: Math.max(12, Math.min(75, Number.isFinite(h) ? h : 48)),
    },
  };
}

export function buildDefaultHikvisionChannels(config) {
  const defs = [
    { id: '1', name: 'CAM 01 · Gerbang Depan', rtspChannel: '102', streamSlug: 'cam1' },
    { id: '2', name: 'CAM 02 · Garasi Mobil', rtspChannel: '202', streamSlug: 'cam2' },
    { id: '3', name: 'CAM 03 · Teras Utama', rtspChannel: '302', streamSlug: 'cam3' },
    { id: '4', name: 'CAM 04 · Ruang Tamu', rtspChannel: '402', streamSlug: 'cam4' },
    { id: '5', name: 'IPCAM 01 · Lorong Samping', rtspChannel: '502', streamSlug: 'cam5' },
    { id: '6', name: 'IPCAM 02 · Halaman Belakang', rtspChannel: '602', streamSlug: 'cam6' },
  ];
  return defs.slice(0, Math.max(1, config.dvr.channels || 6)).map((ch) => ({
    ...ch,
    hlsUrl: `${config.dvr.mediamtxHlsBase}/${ch.streamSlug}/index.m3u8`,
    webrtcUrl: `${config.dvr.mediamtxWebrtcBase}/${ch.streamSlug}/`,
    snapshotUrl: `/api/dvr/cameras/${ch.id}/snapshot`,
  }));
}

/**
 * Record a DVR motion/person detection event with 7-day automatic expiry.
 */
export function recordDvrEvent(db, config, {
  channelId,
  channelName,
  eventType = 'person',
  personId = 'unknown',
  confidence = 0.88,
  bbox = { x: 38, y: 24, w: 20, h: 48 },
  snapshotFile = null,
  detectedAt = Date.now(),
}) {
  const person = db.prepare('SELECT id, label FROM dvr_persons WHERE id = ?').get(personId)
    || { id: 'unknown', label: 'Tak Dikenal' };

  const id = crypto.randomUUID();
  const retentionMs = (config.dvr.retentionDays || 7) * 86_400_000;
  const expiresAt = detectedAt + retentionMs;

  db.prepare(`
    INSERT INTO dvr_events (id, channel_id, channel_name, event_type, person_id, person_label, confidence, bbox_json, snapshot_file, detected_at, expires_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    String(channelId),
    channelName || `CAM 0${channelId}`,
    eventType,
    person.id,
    person.label,
    confidence,
    JSON.stringify(bbox),
    snapshotFile,
    detectedAt,
    expiresAt
  );

  return {
    id,
    channelId: String(channelId),
    channelName: channelName || `CAM 0${channelId}`,
    eventType,
    personId: person.id,
    personLabel: person.label,
    confidence,
    bbox,
    snapshotFile,
    detectedAt,
    expiresAt,
  };
}

/**
 * Re-assign or categorize an event to a person (e.g. Orang A, Orang B, Orang C) or create a custom label.
 */
export function assignEventPerson(db, eventId, { personId, customLabel }) {
  let targetId = personId;
  let targetLabel = customLabel?.trim();

  if (targetLabel && !targetId) {
    targetId = `person-${targetLabel.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
    db.prepare(
      'INSERT OR IGNORE INTO dvr_persons (id, label, color, notes, created_at) VALUES (?, ?, ?, ?, ?)'
    ).run(targetId, targetLabel, '#22D3EE', 'Label kustom pengguna', Date.now());
  }

  const person = db.prepare('SELECT id, label FROM dvr_persons WHERE id = ?').get(targetId);
  if (!person) return null;

  const info = db.prepare(
    'UPDATE dvr_events SET person_id = ?, person_label = ? WHERE id = ?'
  ).run(person.id, person.label, eventId);

  if (info.changes === 0) return null;
  return { eventId, personId: person.id, personLabel: person.label };
}

/**
 * Delete DVR events older than 7 days and remove their stored snapshot files.
 */
export async function pruneExpiredDvrEvents(db, config, now = Date.now()) {
  const expired = db
    .prepare('SELECT id, snapshot_file FROM dvr_events WHERE expires_at <= ?')
    .all(now);

  for (const row of expired) {
    if (row.snapshot_file) {
      const fullPath = path.join(config.dataDir, 'dvr-events', path.basename(row.snapshot_file));
      await fs.unlink(fullPath).catch(() => {});
    }
  }

  const result = db.prepare('DELETE FROM dvr_events WHERE expires_at <= ?').run(now);
  return { deletedCount: result.changes };
}

/**
 * Probe Hikvision ISAPI deviceInfo & live snapshot availability without leaking credentials.
 */
export async function checkDvrHealth(config) {
  if (!config.dvr.pass) {
    return {
      online: false,
      isapiReady: false,
      reason: 'Kredensial DVR (DVR_PASS) belum dikonfigurasi di server .env',
      host: config.dvr.host,
    };
  }
  try {
    const res = await digestFetch(`http://${config.dvr.host}:${config.dvr.port}/ISAPI/System/deviceInfo`, {
      username: config.dvr.user,
      password: config.dvr.pass,
      timeoutMs: 3000,
    });
    if (!res.ok) {
      return { online: false, isapiReady: false, reason: `ISAPI HTTP ${res.status}`, host: config.dvr.host };
    }
    const xml = await res.text();
    const model = xml.match(/<model>([^<]+)<\/model>/i)?.[1] || 'Hikvision DVR';
    return { online: true, isapiReady: true, model, host: config.dvr.host };
  } catch (err) {
    return { online: false, isapiReady: false, reason: err.message, host: config.dvr.host };
  }
}

export async function fetchDvrChannelSnapshot(config, channelId) {
  if (!config.dvr.pass) return null;
  const chNum = Number(channelId) || 1;
  const isapiChannel = `${chNum}02`;
  const url = `http://${config.dvr.host}:${config.dvr.port}/ISAPI/Streaming/channels/${isapiChannel}/picture`;
  const res = await digestFetch(url, {
    username: config.dvr.user,
    password: config.dvr.pass,
    timeoutMs: 3500,
  });
  if (!res.ok) return null;
  const arrayBuf = await res.arrayBuffer();
  return Buffer.from(arrayBuf);
}

export function getDvrOverview(db, config, dvrHealth, personFilter = 'all') {
  const channels = buildDefaultHikvisionChannels(config);
  const persons = db.prepare('SELECT * FROM dvr_persons ORDER BY created_at ASC').all();

  const eventsAll = db
    .prepare('SELECT * FROM dvr_events ORDER BY detected_at DESC LIMIT 100')
    .all();

  const parsedEvents = eventsAll.map((ev) => ({
    id: ev.id,
    channelId: ev.channel_id,
    channelName: ev.channel_name,
    eventType: ev.event_type,
    personId: ev.person_id,
    personLabel: ev.person_label,
    confidence: Math.round(Number(ev.confidence || 0) * 100),
    bbox: ev.bbox_json ? JSON.parse(ev.bbox_json) : null,
    snapshotUrl: ev.snapshot_file ? `/api/dvr/events/${ev.id}/snapshot` : null,
    detectedAt: ev.detected_at,
    expiresAt: ev.expires_at,
  }));

  const filteredEvents = personFilter && personFilter !== 'all'
    ? parsedEvents.filter((e) => e.personId === personFilter)
    : parsedEvents;

  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const dailyCounts = [];
  for (let i = config.dvr.retentionDays - 1; i >= 0; i--) {
    const start = todayStart.getTime() - i * 86_400_000;
    const end = start + 86_400_000;
    const dayEvents = parsedEvents.filter((e) => e.detectedAt >= start && e.detectedAt < end);
    const d = new Date(start);
    dailyCounts.push({
      dayKey: d.toISOString().slice(0, 10),
      label: i === 0 ? 'Hari Ini' : d.toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short' }),
      count: dayEvents.length,
      retentionRemainingDays: config.dvr.retentionDays - i,
    });
  }

  const now = Date.now();
  const enrichedChannels = channels.map((ch) => {
    const latestEvent = parsedEvents.find((e) => e.channelId === ch.id && now - e.detectedAt < 10 * 60_000) || null;
    return {
      ...ch,
      online: Boolean(dvrHealth?.online),
      activeDetection: latestEvent,
    };
  });

  const personCounts = persons.map((p) => ({
    ...p,
    count: parsedEvents.filter((e) => e.personId === p.id).length,
  }));

  return {
    health: dvrHealth || { online: false, isapiReady: false, host: config.dvr.host },
    retentionDays: config.dvr.retentionDays,
    channels: enrichedChannels,
    persons: personCounts,
    events: filteredEvents,
    dailyCounts,
  };
}
