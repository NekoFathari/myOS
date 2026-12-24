import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..', '..');

/**
 * Load runtime configuration from environment variables with safe LAN defaults.
 * @param {NodeJS.ProcessEnv} [env=process.env]
 */
export function loadConfig(env = process.env) {
  const dataDir = path.resolve(
    rootDir,
    'server',
    env.DATA_DIR || './data'
  );

  return {
    port: Number(env.PORT || 3200),
    host: env.HOST || '0.0.0.0',
    serverIp: env.SERVER_IP || '192.168.1.10',
    tailscaleIp: env.TAILSCALE_IP || '100.68.22.45',
    adminPin: String(env.ADMIN_PIN || '8492'),
    bmkgAdm4: env.BMKG_ADM4 || '35.78.04.1001',
    bmkgCityLabel: env.BMKG_CITY_LABEL || 'Surabaya - Jawa Timur',
    radarLat: Number(env.RADAR_LAT || -7.2575),
    radarLon: Number(env.RADAR_LON || 112.7521),
    dvr: {
      host: env.DVR_HOST || '192.168.1.55',
      port: Number(env.DVR_PORT || 80),
      user: env.DVR_USER || 'admin',
      pass: env.DVR_PASS || '',
      channels: Number(env.DVR_CHANNELS || 6),
      retentionDays: Number(env.DVR_RETENTION_DAYS || 7),
      mediamtxHlsBase: env.MEDIAMTX_HLS_BASE || `http://${env.SERVER_IP || '192.168.1.10'}:8888`,
      mediamtxWebrtcBase: env.MEDIAMTX_WEBRTC_BASE || `http://${env.SERVER_IP || '192.168.1.10'}:8889`,
    },
    dockerSocket: env.DOCKER_SOCKET || '/var/run/docker.sock',
    dataDir,
    dbPath: env.DB_PATH || path.join(dataDir, 'myos.db'),
    clientDistDir: path.join(rootDir, 'client', 'dist'),
    uptimeRetentionDays: Number(env.UPTIME_RETENTION_DAYS || 90),
    checkIntervalMs: Number(env.CHECK_INTERVAL_MS || 60_000),
    sysmonIntervalMs: Number(env.SYSMON_INTERVAL_MS || 3_000),
  };
}
