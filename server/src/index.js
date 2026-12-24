import express from 'express';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { WebSocketServer } from 'ws';
import { loadConfig } from './config.js';
import { openDatabase } from './db.js';
import { createApiRouter } from './routes/api.js';
import { collectSystemMetrics } from './services/sysmon.js';
import { discoverAndProbeServices } from './services/discovery.js';
import { getServicesStatusReport, recordServerHeartbeat, recordServiceChecks } from './services/uptime.js';
import { checkDvrHealth, pruneExpiredDvrEvents } from './services/dvr.js';
import { addNotification } from './services/notifications.js';

export function createMyOSApp(customConfig = {}) {
  const config = { ...loadConfig(), ...customConfig };
  const db = openDatabase(config.dbPath);

  const app = express();
  app.use(express.json({ limit: '2mb' }));

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  const broadcast = (payload) => {
    const raw = JSON.stringify(payload);
    for (const client of wss.clients) {
      if (client.readyState === 1) {
        client.send(raw);
      }
    }
  };

  const state = {
    lastSysmon: null,
    dvrHealth: { online: false, isapiReady: false, host: config.dvr.host },
  };

  app.use('/api', createApiRouter({ db, config, state, broadcast }));

  if (fs.existsSync(config.clientDistDir)) {
    app.use(express.static(config.clientDistDir));
    app.get(/^(?!\/api|\/ws).*/, (_req, res) => {
      res.sendFile(path.join(config.clientDistDir, 'index.html'));
    });
  }

  let checkTimer = null;
  let sysmonTimer = null;
  let pruneTimer = null;

  const runHealthCycle = async () => {
    const outage = recordServerHeartbeat(db);
    if (outage) {
      addNotification(db, {
        category: 'alert',
        severity: 'critical',
        title: `Server sempat mati ${outage.durationMinutes} menit`,
        body: 'Status bar uptime otomatis diberi celah bolong pada rentang waktu server tidak aktif.',
        actionLabel: 'Cek Status',
        actionTab: 'status',
      });
    }

    const { services, newlyDiscovered } = await discoverAndProbeServices(db, config);
    const changes = recordServiceChecks(db, services);

    for (const svc of newlyDiscovered) {
      addNotification(db, {
        category: 'system',
        severity: 'info',
        title: `Service Baru: ${svc.name}`,
        body: `Otomatis masuk daftar pantau dan App Hub.`,
        actionLabel: 'Buka Status',
        actionTab: 'status',
      });
    }
    for (const ch of changes) {
      addNotification(db, {
        category: 'alert',
        severity: ch.type === 'down' ? 'critical' : 'info',
        title: ch.type === 'down' ? `${ch.service.name} Offline` : `${ch.service.name} Pulih Kembali`,
        body: ch.type === 'down'
          ? `Layanan ${ch.service.name} berhenti merespons pada pemeriksaan berkala.`
          : `Layanan ${ch.service.name} kembali aktif normal.`,
        actionLabel: 'Cek Status',
        actionTab: 'status',
      });
    }

    state.dvrHealth = await checkDvrHealth(config);
    broadcast({ type: 'status_update', data: getServicesStatusReport(db, config.uptimeRetentionDays) });
  };

  const startBackgroundLoops = () => {
    runHealthCycle().catch(() => {});
    pruneExpiredDvrEvents(db, config).catch(() => {});

    sysmonTimer = setInterval(async () => {
      try {
        const metrics = await collectSystemMetrics();
        state.lastSysmon = metrics;
        broadcast({ type: 'sysmon', data: metrics });
      } catch {
        // Ignore transient read errors
      }
    }, config.sysmonIntervalMs);

    checkTimer = setInterval(() => {
      runHealthCycle().catch(() => {});
    }, config.checkIntervalMs);

    pruneTimer = setInterval(() => {
      pruneExpiredDvrEvents(db, config).catch(() => {});
    }, 60 * 60_000);
  };

  const stopBackgroundLoops = () => {
    clearInterval(sysmonTimer);
    clearInterval(checkTimer);
    clearInterval(pruneTimer);
    wss.close();
    db.close();
  };

  return { app, server, db, config, state, broadcast, startBackgroundLoops, stopBackgroundLoops };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
if (isMain) {
  const instance = createMyOSApp();
  instance.server.listen(instance.config.port, instance.config.host, () => {
    console.log(`myOS server listening on http://${instance.config.host}:${instance.config.port}`);
    instance.startBackgroundLoops();
  });
}
