import express from 'express';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { getSetting, setSetting } from '../db.js';
import { collectSystemMetrics } from '../services/sysmon.js';
import { discoverAndProbeServices } from '../services/discovery.js';
import { getServicesStatusReport, recordServiceChecks } from '../services/uptime.js';
import { fetchBmkgWeatherAndRadar } from '../services/bmkg.js';
import {
  assignEventPerson,
  checkDvrHealth,
  fetchDvrChannelSnapshot,
  getDvrOverview,
  recordDvrEvent,
} from '../services/dvr.js';
import { addCustomApp, getAppHubList, removeCustomApp } from '../services/apphub.js';
import { addNotification, listNotifications, markAllNotificationsRead } from '../services/notifications.js';

const execFileAsync = promisify(execFile);

function dockerControl(socketPath, containerName, action) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        socketPath,
        path: `/containers/${encodeURIComponent(containerName)}/${action}`,
        method: 'POST',
        timeout: 8000,
      },
      (res) => {
        res.resume();
        res.on('end', () => {
          if (res.statusCode >= 200 && res.statusCode < 400) resolve(true);
          else reject(new Error(`Docker ${action} HTTP ${res.statusCode}`));
        });
      }
    );
    req.on('error', reject);
    req.end();
  });
}

export function createApiRouter({ db, config, state, broadcast }) {
  const router = express.Router();

  const getRuntimeConfig = () => {
    const saved = getSetting(db, 'runtime', {});
    return {
      ...config,
      bmkgAdm4: saved.bmkgAdm4 || config.bmkgAdm4,
      bmkgCityLabel: saved.bmkgCityLabel || config.bmkgCityLabel,
      requirePinForControl: saved.requirePinForControl ?? true,
      ambientIdleSeconds: saved.ambientIdleSeconds ?? 180,
      adminPin: saved.adminPin || config.adminPin,
    };
  };

  const requirePin = (req, res, next) => {
    const rt = getRuntimeConfig();
    if (!rt.requirePinForControl) return next();
    const pin = String(req.headers['x-myos-pin'] || req.body?.pin || '');
    if (pin && pin === rt.adminPin) return next();
    return res.status(403).json({ error: 'PIN Admin diperlukan untuk aksi kontrol ini', pinRequired: true });
  };

  router.get('/health', (_req, res) => {
    res.json({
      ok: true,
      name: 'myOS',
      version: '1.0.0',
      serverIp: config.serverIp,
      tailscaleIp: config.tailscaleIp,
      uptimeSec: Math.floor(process.uptime()),
    });
  });

  router.get('/overview', async (_req, res) => {
    try {
      const rt = getRuntimeConfig();
      const [sysmon, weather] = await Promise.all([
        state.lastSysmon || collectSystemMetrics(),
        fetchBmkgWeatherAndRadar(rt),
      ]);
      const statusReport = getServicesStatusReport(db, config.uptimeRetentionDays);
      const apps = getAppHubList(db, rt);
      const dvr = getDvrOverview(db, rt, state.dvrHealth);
      const notifications = listNotifications(db);

      res.json({
        meta: {
          serverIp: rt.serverIp,
          tailscaleIp: rt.tailscaleIp,
          version: '1.0.0',
        },
        settings: {
          bmkgAdm4: rt.bmkgAdm4,
          bmkgCityLabel: rt.bmkgCityLabel,
          requirePinForControl: rt.requirePinForControl,
          ambientIdleSeconds: rt.ambientIdleSeconds,
          dvrHost: rt.dvr.host,
          dvrConfigured: Boolean(rt.dvr.pass),
        },
        sysmon,
        status: statusReport,
        apps,
        weather,
        dvr,
        notifications,
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.get('/sysmon', async (_req, res) => {
    const sysmon = await collectSystemMetrics();
    state.lastSysmon = sysmon;
    res.json(sysmon);
  });

  router.get('/status', (_req, res) => {
    res.json(getServicesStatusReport(db, config.uptimeRetentionDays));
  });

  router.post('/status/discover', async (_req, res) => {
    try {
      const rt = getRuntimeConfig();
      const { services, newlyDiscovered } = await discoverAndProbeServices(db, rt);
      recordServiceChecks(db, services);
      for (const svc of newlyDiscovered) {
        addNotification(db, {
          category: 'system',
          severity: 'info',
          title: `Service Baru Terdeteksi: ${svc.name}`,
          body: `Layanan baru dari ${svc.source} otomatis masuk ke App Hub & Status 90 Hari.`,
          actionLabel: 'Cek Status',
          actionTab: 'status',
        });
      }
      const report = getServicesStatusReport(db, config.uptimeRetentionDays);
      broadcast({ type: 'status_update', data: report });
      res.json({ newlyDiscoveredCount: newlyDiscovered.length, report });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.post('/services/:id/action', requirePin, async (req, res) => {
    const serviceId = req.params.id;
    const { action } = req.body || {};
    const svc = db.prepare('SELECT * FROM services WHERE id = ?').get(serviceId);
    if (!svc) return res.status(404).json({ error: 'Service tidak ditemukan' });

    try {
      if (action === 'hide') {
        db.prepare('UPDATE services SET hidden = 1 WHERE id = ?').run(serviceId);
        return res.json({ ok: true, hidden: true });
      }
      if (action === 'unhide') {
        db.prepare('UPDATE services SET hidden = 0 WHERE id = ?').run(serviceId);
        return res.json({ ok: true, hidden: false });
      }
      if (!['restart', 'start', 'stop'].includes(action)) {
        return res.status(400).json({ error: 'Aksi tidak valid' });
      }

      if (svc.source === 'docker') {
        await dockerControl(config.dockerSocket, svc.name, action);
      } else if (svc.source === 'systemd' && process.platform === 'linux') {
        await execFileAsync('systemctl', [action, `${svc.name}.service`]);
      } else {
        return res.status(400).json({ error: `Kontrol otomatis belum didukung untuk sumber ${svc.source}` });
      }

      addNotification(db, {
        category: 'system',
        severity: 'info',
        title: `Aksi ${action.toUpperCase()}: ${svc.name}`,
        body: `Service ${svc.name} berhasil dijalankan perintah ${action}.`,
        actionLabel: 'Lihat Status',
        actionTab: 'status',
      });
      return res.json({ ok: true, action, serviceId });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  router.get('/weather', async (req, res) => {
    try {
      const rt = getRuntimeConfig();
      const weather = await fetchBmkgWeatherAndRadar(rt, {
        adm4: req.query.adm4 ? String(req.query.adm4) : undefined,
        force: req.query.force === '1',
      });
      res.json(weather);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.get('/weather/radar-image', async (_req, res) => {
    try {
      const upstream = await fetch('https://inderaja.bmkg.go.id/Radar/SBY_MAX.png', {
        signal: AbortSignal.timeout(5000),
      });
      if (!upstream.ok) return res.status(502).json({ error: 'Radar BMKG sementara tidak tersedia' });
      const buf = Buffer.from(await upstream.arrayBuffer());
      res.setHeader('Content-Type', 'image/png');
      res.setHeader('Cache-Control', 'public, max-age=180');
      return res.send(buf);
    } catch {
      return res.status(504).json({ error: 'Timeout mengambil citra radar BMKG' });
    }
  });

  router.get('/dvr', async (req, res) => {
    const rt = getRuntimeConfig();
    if (req.query.refresh === '1') {
      state.dvrHealth = await checkDvrHealth(rt);
    }
    const person = req.query.person ? String(req.query.person) : 'all';
    res.json(getDvrOverview(db, rt, state.dvrHealth, person));
  });

  router.get('/dvr/cameras/:id/snapshot', async (req, res) => {
    try {
      const rt = getRuntimeConfig();
      const jpeg = await fetchDvrChannelSnapshot(rt, req.params.id);
      if (!jpeg) {
        return res.status(503).json({ error: 'Snapshot kamera tidak tersedia atau DVR belum dikonfigurasi' });
      }
      res.setHeader('Content-Type', 'image/jpeg');
      res.setHeader('Cache-Control', 'no-store');
      return res.send(jpeg);
    } catch (err) {
      return res.status(502).json({ error: err.message });
    }
  });

  router.get('/dvr/events/:id/snapshot', async (req, res) => {
    const ev = db.prepare('SELECT snapshot_file FROM dvr_events WHERE id = ?').get(req.params.id);
    if (!ev?.snapshot_file) return res.status(404).json({ error: 'Snapshot event tidak ada' });
    const safePath = path.join(config.dataDir, 'dvr-events', path.basename(ev.snapshot_file));
    try {
      const data = await fs.readFile(safePath);
      res.setHeader('Content-Type', 'image/jpeg');
      return res.send(data);
    } catch {
      return res.status(404).json({ error: 'File snapshot sudah terhapus' });
    }
  });

  router.post('/dvr/events', (req, res) => {
    const rt = getRuntimeConfig();
    const { channelId = '1', channelName, eventType = 'person', personId = 'unknown', confidence = 0.9, bbox } = req.body || {};
    const created = recordDvrEvent(db, rt, {
      channelId,
      channelName,
      eventType,
      personId,
      confidence,
      bbox,
    });
    const notif = addNotification(db, {
      category: 'dvr',
      severity: 'warn',
      title: `Deteksi ${created.personLabel} di ${created.channelName}`,
      body: `Event gerak tercatat pada ${new Date(created.detectedAt).toLocaleTimeString('id-ID')} WIB (disimpan 7 hari).`,
      actionLabel: 'Lihat Cam',
      actionTab: 'dvr',
    });
    broadcast({ type: 'dvr_event', data: created });
    broadcast({ type: 'notification', data: notif });
    res.status(201).json(created);
  });

  router.patch('/dvr/events/:id/person', requirePin, (req, res) => {
    const { personId, customLabel } = req.body || {};
    const updated = assignEventPerson(db, req.params.id, { personId, customLabel });
    if (!updated) return res.status(404).json({ error: 'Event atau profil orang tidak ditemukan' });
    return res.json(updated);
  });

  router.get('/apps', (_req, res) => {
    res.json(getAppHubList(db, getRuntimeConfig()));
  });

  router.post('/apps', requirePin, (req, res) => {
    const { name, subtitle, url, category, openMode, iconKey } = req.body || {};
    if (!name || !url) return res.status(400).json({ error: 'Nama dan URL aplikasi wajib diisi' });
    const app = addCustomApp(db, { name, subtitle, url, category, openMode, iconKey });
    res.status(201).json(app);
  });

  router.delete('/apps/:id', requirePin, (req, res) => {
    const removed = removeCustomApp(db, req.params.id);
    if (!removed) return res.status(404).json({ error: 'Aplikasi tidak ditemukan' });
    return res.json({ ok: true });
  });

  router.get('/notifications', (req, res) => {
    const category = req.query.category ? String(req.query.category) : 'all';
    res.json(listNotifications(db, category));
  });

  router.post('/notifications/read-all', (_req, res) => {
    markAllNotificationsRead(db);
    res.json({ ok: true });
  });

  router.post('/auth/verify-pin', (req, res) => {
    const rt = getRuntimeConfig();
    const pin = String(req.body?.pin || '');
    res.json({ valid: pin === rt.adminPin });
  });

  router.get('/settings', (_req, res) => {
    const rt = getRuntimeConfig();
    res.json({
      bmkgAdm4: rt.bmkgAdm4,
      bmkgCityLabel: rt.bmkgCityLabel,
      requirePinForControl: rt.requirePinForControl,
      ambientIdleSeconds: rt.ambientIdleSeconds,
      dvrHost: rt.dvr.host,
      dvrConfigured: Boolean(rt.dvr.pass),
    });
  });

  router.patch('/settings', requirePin, (req, res) => {
    const prev = getSetting(db, 'runtime', {});
    const { bmkgAdm4, bmkgCityLabel, requirePinForControl, ambientIdleSeconds, newPin } = req.body || {};
    const next = {
      ...prev,
      ...(bmkgAdm4 ? { bmkgAdm4: String(bmkgAdm4).trim() } : {}),
      ...(bmkgCityLabel ? { bmkgCityLabel: String(bmkgCityLabel).trim() } : {}),
      ...(typeof requirePinForControl === 'boolean' ? { requirePinForControl } : {}),
      ...(Number.isFinite(Number(ambientIdleSeconds)) ? { ambientIdleSeconds: Math.max(30, Number(ambientIdleSeconds)) } : {}),
      ...(newPin && String(newPin).trim().length >= 4 ? { adminPin: String(newPin).trim() } : {}),
    };
    setSetting(db, 'runtime', next);
    res.json({ ok: true, settings: next });
  });

  return router;
}
