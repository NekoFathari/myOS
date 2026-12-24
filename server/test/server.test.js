import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { openDatabase } from '../src/db.js';
import { loadConfig } from '../src/config.js';
import {
  getServicesStatusReport,
  recordServerHeartbeat,
  recordServiceChecks,
  toDayKey,
} from '../src/services/uptime.js';
import {
  assignEventPerson,
  buildDigestAuthHeader,
  parseIsapiEventXml,
  pruneExpiredDvrEvents,
  recordDvrEvent,
} from '../src/services/dvr.js';
import { createMyOSApp } from '../src/index.js';

test('server heartbeat gap records server_outage and creates dashed bolong slot', () => {
  const db = openDatabase(':memory:');
  const t0 = new Date('2026-12-20T10:00:00+07:00').getTime();
  const t1 = new Date('2026-12-20T12:00:00+07:00').getTime();

  db.prepare(
    `INSERT INTO services (id, name, source, kind, port, url, icon_key, hidden, first_seen_at, last_seen_at, last_status)
     VALUES ('svc:wavebooth', 'WaveBooth', 'systemd', 'web', 5174, 'http://192.168.1.10:5174', 'wavebooth', 0, ?, ?, 'up')`
  ).run(t0, t0);

  const firstOutage = recordServerHeartbeat(db, t0);
  assert.equal(firstOutage, null);

  const secondOutage = recordServerHeartbeat(db, t1);
  assert.ok(secondOutage);
  assert.equal(secondOutage.durationMinutes, 120);

  const report = getServicesStatusReport(db, 90, t1);
  const wavebooth = report.services.find((s) => s.id === 'svc:wavebooth');
  assert.ok(wavebooth);

  const todayBar = wavebooth.bars.find((b) => b.dayKey === toDayKey(t1));
  assert.equal(todayBar.state, 'server_down');
  db.close();
});

test('service down vs up updates honest degraded summary and incidents', () => {
  const db = openDatabase(':memory:');
  const now = Date.now();
  recordServerHeartbeat(db, now);

  db.prepare(
    `INSERT INTO services (id, name, source, kind, port, url, icon_key, hidden, first_seen_at, last_seen_at, last_status)
     VALUES ('docker:warp-proxy', 'warp-proxy', 'docker', 'infra', 10800, NULL, NULL, 0, ?, ?, 'down'),
            ('systemd:pilah', 'Pilah Studio', 'systemd', 'web', 4100, 'http://192.168.1.10:4100', 'pilah', 0, ?, ?, 'up')`
  ).run(now, now, now, now);

  const services = db.prepare('SELECT * FROM services').all();
  const changes = recordServiceChecks(db, services, now);
  assert.equal(changes.length, 1);
  assert.equal(changes[0].type, 'down');

  const report = getServicesStatusReport(db, 90, now);
  assert.equal(report.summary.state, 'degraded');
  assert.match(report.summary.label, /1\/2 Layanan Aktif/);
  assert.equal(report.incidents.length, 1);
  db.close();
});

test('Hikvision ISAPI Digest Auth header and XML event parser work accurately', () => {
  const header = buildDigestAuthHeader({
    method: 'GET',
    uri: '/ISAPI/System/deviceInfo',
    username: 'admin',
    password: 'secret',
    challengeHeader: 'Digest qop="auth", realm="DS-7204HUHI-K1", nonce="abc123", algorithm=MD5',
  });
  assert.match(header, /^Digest username="admin", realm="DS-7204HUHI-K1"/);
  assert.match(header, /response="[a-f0-9]{32}"/);

  const parsed = parseIsapiEventXml(`
    <EventNotificationAlert>
      <channelID>2</channelID>
      <dateTime>2026-12-25T00:45:00+07:00</dateTime>
      <eventType>VMD</eventType>
      <eventState>active</eventState>
      <positionX>40</positionX>
      <positionY>25</positionY>
      <width>24</width>
      <height>50</height>
    </EventNotificationAlert>
  `);
  assert.equal(parsed.channelId, '2');
  assert.equal(parsed.eventType, 'VMD');
  assert.equal(parsed.bbox.x, 40);
  assert.equal(parsed.bbox.w, 24);
});

test('DVR person categorization and 7-day automatic retention prune', async () => {
  const db = openDatabase(':memory:');
  const config = loadConfig({ DVR_RETENTION_DAYS: '7' });
  const now = Date.now();
  const eightDaysAgo = now - 8 * 86_400_000;

  const oldEv = recordDvrEvent(db, config, {
    channelId: '1',
    personId: 'unknown',
    detectedAt: eightDaysAgo,
  });
  const recentEv = recordDvrEvent(db, config, {
    channelId: '2',
    personId: 'unknown',
    detectedAt: now - 3600_000,
  });

  const renamed = assignEventPerson(db, recentEv.id, { personId: 'person-a' });
  assert.equal(renamed.personLabel, 'Orang A');

  const pruned = await pruneExpiredDvrEvents(db, config, now);
  assert.equal(pruned.deletedCount, 1);

  const remaining = db.prepare('SELECT id, person_label FROM dvr_events').all();
  assert.equal(remaining.length, 1);
  assert.equal(remaining[0].id, recentEv.id);
  assert.equal(remaining[0].person_label, 'Orang A');
  assert.notEqual(remaining[0].id, oldEv.id);
  db.close();
});

test('Express API health, PIN protection, and App Hub CRUD work end-to-end', async () => {
  const instance = createMyOSApp({ dbPath: ':memory:', adminPin: '8492', port: 0 });
  await new Promise((resolve) => instance.server.listen(0, '127.0.0.1', resolve));
  const addr = instance.server.address();
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  try {
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const health = await healthRes.json();
    assert.equal(health.ok, true);
    assert.equal(health.name, 'myOS');

    const rootRes = await fetch(`${baseUrl}/`);
    assert.equal(rootRes.status, 200);
    const rootHtml = await rootRes.text();
    assert.match(rootHtml, /myOS/);

    const denied = await fetch(`${baseUrl}/api/apps`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'YouTube', url: 'https://youtube.com' }),
    });
    assert.equal(denied.status, 403);

    const created = await fetch(`${baseUrl}/api/apps`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-myos-pin': '8492' },
      body: JSON.stringify({ name: 'YouTube', url: 'https://youtube.com' }),
    });
    assert.equal(created.status, 201);

    const appsRes = await fetch(`${baseUrl}/api/apps`);
    const apps = await appsRes.json();
    assert.ok(apps.some((a) => a.name === 'YouTube'));
  } finally {
    await new Promise((resolve) => instance.server.close(resolve));
    instance.stopBackgroundLoops();
  }
});
