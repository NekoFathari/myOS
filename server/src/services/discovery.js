import http from 'node:http';
import net from 'node:net';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const ICON_RULES = [
  { match: /wavebooth|photobooth/i, iconKey: 'wavebooth', kind: 'web', defaultPort: 5174 },
  { match: /pilah/i, iconKey: 'pilah', kind: 'web', defaultPort: 4100 },
  { match: /9router/i, iconKey: '9router', kind: 'web', defaultPort: 20128 },
  { match: /portainer/i, iconKey: 'portainer', kind: 'web', defaultPort: 9000 },
  { match: /cloudflare|cloudflared/i, iconKey: 'cloudflare', kind: 'infra' },
  { match: /tailscale/i, iconKey: 'tailscale', kind: 'infra' },
  { match: /mariadb|mysql/i, iconKey: 'mariadb', kind: 'database', defaultPort: 3306 },
  { match: /docker/i, iconKey: 'docker', kind: 'infra' },
  { match: /mediamtx/i, iconKey: 'mediamtx', kind: 'media', defaultPort: 8888 },
  { match: /nginx/i, iconKey: null, kind: 'infra', defaultPort: 80 },
  { match: /immich/i, iconKey: null, kind: 'web', defaultPort: 2283 },
  { match: /openproject/i, iconKey: null, kind: 'web', defaultPort: 8080 },
  { match: /hermes/i, iconKey: null, kind: 'web' },
];

export function classifyServiceMeta(name, port = null) {
  const rule = ICON_RULES.find((r) => r.match.test(name));
  return {
    iconKey: rule?.iconKey ?? null,
    kind: rule?.kind ?? (port ? 'web' : 'service'),
    port: port || rule?.defaultPort || null,
  };
}

function queryDockerSocket(socketPath, reqPath) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      { socketPath, path: reqPath, method: 'GET', timeout: 2500 },
      (res) => {
        let body = '';
        res.setEncoding('utf8');
        res.on('data', (chunk) => { body += chunk; });
        res.on('end', () => {
          try {
            resolve(JSON.parse(body));
          } catch (err) {
            reject(err);
          }
        });
      }
    );
    req.on('error', reject);
    req.on('timeout', () => { req.destroy(new Error('Docker socket timeout')); });
    req.end();
  });
}

async function discoverDockerServices(dockerSocket, serverIp) {
  try {
    const containers = await queryDockerSocket(dockerSocket, '/containers/json?all=1');
    if (!Array.isArray(containers)) return [];

    return containers.map((c) => {
      const rawName = (c.Names?.[0] || c.Id?.slice(0, 12) || 'container').replace(/^\//, '');
      const publicPort = c.Ports?.find((p) => p.PublicPort)?.PublicPort || null;
      const meta = classifyServiceMeta(rawName, publicPort);
      const state = String(c.State || '').toLowerCase();
      const statusText = String(c.Status || '').toLowerCase();
      let status = 'down';
      if (state === 'running') {
        status = statusText.includes('unhealthy') ? 'degraded' : 'up';
      }
      return {
        id: `docker:${rawName}`,
        name: rawName,
        source: 'docker',
        kind: meta.kind,
        port: meta.port,
        url: publicPort ? `http://${serverIp}:${publicPort}` : null,
        iconKey: meta.iconKey,
        status,
        detail: c.Status || c.State || '',
      };
    });
  } catch {
    return [];
  }
}

const RELEVANT_SYSTEMD_ALLOW = /(wavebooth|pilah|9router|nginx|mariadb|mysql|tailscaled|mediamtx|docker|cloudflared|myos)/i;

async function discoverSystemdServices(serverIp) {
  if (process.platform !== 'linux') return [];
  try {
    const { stdout } = await execFileAsync('systemctl', [
      'list-units',
      '--type=service',
      '--all',
      '--no-pager',
      '--plain',
      '--no-legend',
    ]);
    const results = [];
    for (const line of stdout.split('\n')) {
      const parts = line.trim().split(/\s+/);
      if (parts.length < 4) continue;
      const unit = parts[0].replace(/\.service$/, '');
      if (!RELEVANT_SYSTEMD_ALLOW.test(unit)) continue;
      const active = parts[2];
      const sub = parts[3];
      const meta = classifyServiceMeta(unit);
      let status = 'down';
      if (active === 'active' && (sub === 'running' || sub === 'exited')) {
        status = 'up';
      } else if (active === 'activating' || active === 'reloading') {
        status = 'degraded';
      }
      results.push({
        id: `systemd:${unit}`,
        name: unit,
        source: 'systemd',
        kind: meta.kind,
        port: meta.port,
        url: meta.port && meta.kind === 'web' ? `http://${serverIp}:${meta.port}` : null,
        iconKey: meta.iconKey,
        status,
        detail: `${active}/${sub}`,
      });
    }
    return results;
  } catch {
    return [];
  }
}

async function probeTcpPort(host, port, timeoutMs = 1000) {
  const started = Date.now();
  return new Promise((resolve) => {
    const socket = net.createConnection({ host, port, timeout: timeoutMs });
    socket.on('connect', () => {
      const latencyMs = Date.now() - started;
      socket.destroy();
      resolve({ ok: true, latencyMs });
    });
    socket.on('timeout', () => {
      socket.destroy();
      resolve({ ok: false, latencyMs: timeoutMs });
    });
    socket.on('error', () => {
      socket.destroy();
      resolve({ ok: false, latencyMs: Date.now() - started });
    });
  });
}

async function discoverListeningPorts(serverIp) {
  if (process.platform !== 'linux') return [];
  try {
    const { stdout } = await execFileAsync('ss', ['-tlnp']);
    const discovered = [];
    const seenPorts = new Set();
    for (const line of stdout.split('\n').slice(1)) {
      const match = line.match(/:(\d+)\s+.*users:\(\("([^"]+)"/);
      if (!match) continue;
      const port = Number(match[1]);
      const proc = match[2];
      if (!port || port < 80 || port === 53 || port === 22 || seenPorts.has(port)) continue;
      seenPorts.add(port);
      const meta = classifyServiceMeta(proc, port);
      discovered.push({
        id: `port:${port}`,
        name: `${proc} (:${port})`,
        source: 'port',
        kind: meta.kind,
        port,
        url: `http://${serverIp}:${port}`,
        iconKey: meta.iconKey,
        status: 'up',
        detail: `listening :${port}`,
      });
    }
    return discovered;
  } catch {
    return [];
  }
}

/**
 * Discover active services from Docker, systemd, and listening ports, plus probe
 * already-persisted services so missing/stopped services remain visible as down.
 */
export async function discoverAndProbeServices(db, config, options = {}) {
  const [dockerList, systemdList, portList] = options.skipOsScan
    ? [[], [], []]
    : await Promise.all([
        discoverDockerServices(config.dockerSocket, config.serverIp),
        discoverSystemdServices(config.serverIp),
        discoverListeningPorts(config.serverIp),
      ]);

  const byId = new Map();
  for (const item of [...dockerList, ...systemdList]) {
    byId.set(item.id, item);
  }
  const claimedPorts = new Set([...byId.values()].map((s) => s.port).filter(Boolean));
  for (const item of portList) {
    if (!claimedPorts.has(item.port)) {
      byId.set(item.id, item);
    }
  }

  const existingRows = db.prepare('SELECT * FROM services').all();
  for (const row of existingRows) {
    if (!byId.has(row.id)) {
      let status = 'down';
      let latencyMs = null;
      if (row.port && !options.skipPortProbe) {
        const probeHost = row.source === 'manual' ? config.serverIp : '127.0.0.1';
        const res = await probeTcpPort(probeHost, row.port, 800);
        status = res.ok ? 'up' : 'down';
        latencyMs = res.latencyMs;
      }
      byId.set(row.id, {
        id: row.id,
        name: row.name,
        source: row.source,
        kind: row.kind,
        port: row.port,
        url: row.url,
        iconKey: row.icon_key,
        status,
        latencyMs,
      });
    }
  }

  const now = Date.now();
  const upsert = db.prepare(`
    INSERT INTO services (id, name, source, kind, port, url, icon_key, hidden, first_seen_at, last_seen_at, last_status, last_latency_ms)
    VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      kind = excluded.kind,
      port = COALESCE(excluded.port, services.port),
      url = COALESCE(excluded.url, services.url),
      icon_key = COALESCE(excluded.icon_key, services.icon_key),
      last_seen_at = excluded.last_seen_at,
      last_status = excluded.last_status,
      last_latency_ms = excluded.last_latency_ms
  `);

  const newlyDiscovered = [];
  const prevIds = new Set(existingRows.map((r) => r.id));

  for (const svc of byId.values()) {
    let latencyMs = svc.latencyMs ?? null;
    if (svc.status === 'up' && svc.port && latencyMs === null && !options.skipPortProbe) {
      const probe = await probeTcpPort('127.0.0.1', svc.port, 600);
      latencyMs = probe.latencyMs;
    }
    upsert.run(
      svc.id,
      svc.name,
      svc.source,
      svc.kind,
      svc.port,
      svc.url,
      svc.iconKey,
      now,
      now,
      svc.status,
      latencyMs
    );
    if (!prevIds.has(svc.id)) {
      newlyDiscovered.push(svc);
    }
  }

  return {
    services: db.prepare('SELECT * FROM services WHERE hidden = 0 ORDER BY name ASC').all(),
    newlyDiscovered,
  };
}
