/**
 * Format timestamp as local YYYY-MM-DD key for daily 90-day uptime bars.
 * @param {number} ts
 */
export function toDayKey(ts = Date.now()) {
  const d = new Date(ts);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Record server heartbeat every check interval. If a gap larger than gapThresholdMs
 * occurred since the last heartbeat, record a server_outage and mark affected day_keys
 * so uptime bars render an empty dashed "bolong" gap instead of pretending the server was up.
 */
export function recordServerHeartbeat(db, now = Date.now(), gapThresholdMs = 3 * 60_000) {
  const minuteTs = Math.floor(now / 60_000) * 60_000;
  const lastRow = db.prepare('SELECT MAX(minute_ts) AS last_ts FROM server_heartbeats').get();
  const lastTs = lastRow?.last_ts || null;

  let outageDetected = null;
  if (lastTs && minuteTs - lastTs > gapThresholdMs) {
    const durationMinutes = Math.max(1, Math.round((minuteTs - lastTs) / 60_000));
    db.prepare(
      'INSERT INTO server_outages (started_at, ended_at, duration_minutes) VALUES (?, ?, ?)'
    ).run(lastTs, minuteTs, durationMinutes);

    const startDay = new Date(lastTs);
    startDay.setHours(0, 0, 0, 0);
    const endDay = new Date(minuteTs);
    endDay.setHours(0, 0, 0, 0);

    const services = db.prepare('SELECT id FROM services').all();
    for (let t = startDay.getTime(); t <= endDay.getTime(); t += 86_400_000) {
      const dayKey = toDayKey(t);
      const dayStart = t;
      const dayEnd = t + 86_400_000;
      const overlapMs = Math.max(0, Math.min(minuteTs, dayEnd) - Math.max(lastTs, dayStart));
      const overlapMin = Math.max(1, Math.round(overlapMs / 60_000));

      for (const svc of services) {
        db.prepare(`
          INSERT INTO uptime_daily (service_id, day_key, checks_total, checks_up, checks_degraded, checks_down, server_down_minutes, avg_latency_ms)
          VALUES (?, ?, 0, 0, 0, 0, ?, 0)
          ON CONFLICT(service_id, day_key) DO UPDATE SET
            server_down_minutes = uptime_daily.server_down_minutes + excluded.server_down_minutes
        `).run(svc.id, dayKey, overlapMin);
      }
    }

    db.prepare(
      'INSERT INTO incidents (service_id, service_name, severity, message, started_at, resolved_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(
      null,
      'Server 192.168.1.10',
      'critical',
      `Server mati / tidak merespons selama ${durationMinutes} menit (celah bolong dicatat)`,
      lastTs,
      minuteTs
    );

    outageDetected = { startedAt: lastTs, endedAt: minuteTs, durationMinutes };
  }

  db.prepare('INSERT OR IGNORE INTO server_heartbeats (minute_ts) VALUES (?)').run(minuteTs);
  return outageDetected;
}

/**
 * Record one check tick for every active service and update open/resolved incidents.
 */
export function recordServiceChecks(db, services, now = Date.now()) {
  const dayKey = toDayKey(now);
  const upsertDaily = db.prepare(`
    INSERT INTO uptime_daily (service_id, day_key, checks_total, checks_up, checks_degraded, checks_down, server_down_minutes, avg_latency_ms)
    VALUES (?, ?, 1, ?, ?, ?, 0, ?)
    ON CONFLICT(service_id, day_key) DO UPDATE SET
      checks_total = uptime_daily.checks_total + 1,
      checks_up = uptime_daily.checks_up + excluded.checks_up,
      checks_degraded = uptime_daily.checks_degraded + excluded.checks_degraded,
      checks_down = uptime_daily.checks_down + excluded.checks_down,
      avg_latency_ms = CASE
        WHEN uptime_daily.checks_total = 0 THEN excluded.avg_latency_ms
        ELSE ROUND((uptime_daily.avg_latency_ms * uptime_daily.checks_total + excluded.avg_latency_ms) / (uptime_daily.checks_total + 1))
      END
  `);

  const stateChanges = [];

  for (const svc of services) {
    const status = svc.last_status || svc.status || 'up';
    const isUp = status === 'up' ? 1 : 0;
    const isDeg = status === 'degraded' ? 1 : 0;
    const isDown = status === 'down' ? 1 : 0;
    upsertDaily.run(svc.id, dayKey, isUp, isDeg, isDown, svc.last_latency_ms || 0);

    const openIncident = db
      .prepare('SELECT id FROM incidents WHERE service_id = ? AND resolved_at IS NULL ORDER BY started_at DESC LIMIT 1')
      .get(svc.id);

    if (status === 'down' && !openIncident) {
      db.prepare(
        'INSERT INTO incidents (service_id, service_name, severity, message, started_at, resolved_at) VALUES (?, ?, ?, ?, ?, NULL)'
      ).run(svc.id, svc.name, 'down', `${svc.name} tidak merespons (offline)`, now);
      stateChanges.push({ type: 'down', service: svc });
    } else if (status === 'up' && openIncident) {
      db.prepare('UPDATE incidents SET resolved_at = ? WHERE id = ?').run(now, openIncident.id);
      stateChanges.push({ type: 'recovered', service: svc });
    }
  }

  return stateChanges;
}

/**
 * Build 90-day uptime bar strip for each service.
 */
export function getServicesStatusReport(db, days = 90, now = Date.now()) {
  const services = db.prepare('SELECT * FROM services WHERE hidden = 0 ORDER BY name ASC').all();
  const dailyRows = db.prepare('SELECT * FROM uptime_daily').all();
  const firstHeartbeat = db.prepare('SELECT MIN(minute_ts) AS first_ts FROM server_heartbeats').get()?.first_ts;
  const firstTrackDayKey = firstHeartbeat ? toDayKey(firstHeartbeat) : toDayKey(now);

  const dayKeys = [];
  const todayStart = new Date(now);
  todayStart.setHours(0, 0, 0, 0);
  for (let i = days - 1; i >= 0; i--) {
    dayKeys.push(toDayKey(todayStart.getTime() - i * 86_400_000));
  }

  const dailyMap = new Map();
  for (const row of dailyRows) {
    dailyMap.set(`${row.service_id}::${row.day_key}`, row);
  }

  let activeCount = 0;
  let offlineCount = 0;
  let degradedCount = 0;

  const items = services.map((svc) => {
    if (svc.last_status === 'up') activeCount++;
    else if (svc.last_status === 'degraded') degradedCount++;
    else offlineCount++;

    let sumChecks = 0;
    let sumWeightedUp = 0;

    const bars = dayKeys.map((dayKey) => {
      const row = dailyMap.get(`${svc.id}::${dayKey}`);
      if (!row) {
        if (dayKey < firstTrackDayKey) {
          return { dayKey, state: 'untracked', uptimePct: null };
        }
        return { dayKey, state: 'server_down', uptimePct: 0 };
      }

      if (row.checks_total > 0) {
        sumChecks += row.checks_total;
        sumWeightedUp += row.checks_up + row.checks_degraded * 0.5;
      }

      if (row.server_down_minutes >= 5 && row.checks_up === 0) {
        return { dayKey, state: 'server_down', uptimePct: 0, serverDownMinutes: row.server_down_minutes };
      }

      const upRatio = row.checks_total > 0 ? row.checks_up / row.checks_total : 0;
      const downRatio = row.checks_total > 0 ? row.checks_down / row.checks_total : 0;

      let state = 'up';
      if (row.server_down_minutes >= 30) {
        state = 'server_down';
      } else if (downRatio >= 0.5) {
        state = 'down';
      } else if (row.checks_down > 0 || row.checks_degraded > 0 || upRatio < 0.99) {
        state = 'degraded';
      }

      return {
        dayKey,
        state,
        uptimePct: row.checks_total > 0 ? Math.round((upRatio * 10000)) / 100 : 0,
        serverDownMinutes: row.server_down_minutes || 0,
      };
    });

    const uptimePct = sumChecks > 0
      ? Math.round((sumWeightedUp / sumChecks) * 10000) / 100
      : (svc.last_status === 'up' ? 100 : 0);

    return {
      id: svc.id,
      name: svc.name,
      source: svc.source,
      kind: svc.kind,
      port: svc.port,
      url: svc.url,
      iconKey: svc.icon_key,
      status: svc.last_status,
      latencyMs: svc.last_latency_ms,
      uptimePct,
      bars,
    };
  });

  const incidents = db
    .prepare('SELECT * FROM incidents ORDER BY started_at DESC LIMIT 20')
    .all();

  const total = services.length;
  let summaryState = 'operational';
  let summaryLabel = `${activeCount}/${total} Layanan Aktif`;
  if (total === 0) {
    summaryState = 'degraded';
    summaryLabel = 'Memindai Layanan Server...';
  } else if (offlineCount > 0 || degradedCount > 0) {
    summaryState = 'degraded';
    summaryLabel = `${activeCount}/${total} Layanan Aktif · ${offlineCount + degradedCount} Gangguan`;
  }

  return {
    summary: {
      state: summaryState,
      label: summaryLabel,
      total,
      active: activeCount,
      offline: offlineCount,
      degraded: degradedCount,
    },
    services: items,
    incidents,
  };
}
