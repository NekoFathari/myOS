import os from 'node:os';
import fs from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

let prevCpuSample = null;
let prevNetSample = null;

function sampleCpuTimes() {
  const cpus = os.cpus();
  let idle = 0;
  let total = 0;
  for (const cpu of cpus) {
    for (const type of Object.keys(cpu.times)) {
      total += cpu.times[type];
    }
    idle += cpu.times.idle;
  }
  return { idle, total, model: cpus[0]?.model || 'CPU', cores: cpus.length };
}

function computeCpuUsagePercent() {
  const current = sampleCpuTimes();
  if (!prevCpuSample) {
    prevCpuSample = current;
    const load1 = os.loadavg()[0] || 0;
    return {
      percent: Math.min(100, Math.round((load1 / Math.max(1, current.cores)) * 100)),
      model: current.model,
      cores: current.cores,
    };
  }
  const idleDiff = current.idle - prevCpuSample.idle;
  const totalDiff = current.total - prevCpuSample.total;
  prevCpuSample = current;
  const percent = totalDiff > 0 ? Math.round(((totalDiff - idleDiff) / totalDiff) * 100) : 0;
  return {
    percent: Math.max(0, Math.min(100, percent)),
    model: current.model,
    cores: current.cores,
  };
}

async function readCpuTempCelsius() {
  if (process.platform !== 'linux') return null;
  try {
    const zones = await fs.readdir('/sys/class/thermal');
    for (const zone of zones) {
      if (!zone.startsWith('thermal_zone')) continue;
      const typePath = `/sys/class/thermal/${zone}/type`;
      const tempPath = `/sys/class/thermal/${zone}/temp`;
      const type = (await fs.readFile(typePath, 'utf8').catch(() => '')).trim().toLowerCase();
      if (type.includes('pkg') || type.includes('x86') || type.includes('core') || type.includes('acpitz') || zone === 'thermal_zone0') {
        const raw = Number((await fs.readFile(tempPath, 'utf8')).trim());
        if (Number.isFinite(raw) && raw > 0) {
          return Math.round(raw > 1000 ? raw / 1000 : raw);
        }
      }
    }
  } catch {
    return null;
  }
  return null;
}

async function readDiskUsage() {
  if (process.platform === 'linux') {
    try {
      const { stdout } = await execFileAsync('df', ['-kP', '/']);
      const lines = stdout.trim().split('\n');
      const parts = lines[lines.length - 1]?.trim().split(/\s+/);
      if (parts && parts.length >= 6) {
        const totalGb = Math.round((Number(parts[1]) / 1024 / 1024) * 10) / 10;
        const usedGb = Math.round((Number(parts[2]) / 1024 / 1024) * 10) / 10;
        const freeGb = Math.round((Number(parts[3]) / 1024 / 1024) * 10) / 10;
        const usedPercent = Number(String(parts[4]).replace('%', '')) || 0;
        return { totalGb, usedGb, freeGb, usedPercent, mount: parts[5] };
      }
    } catch {
      // Fallback below
    }
  } else if (process.platform === 'win32') {
    try {
      const { stdout } = await execFileAsync('powershell', [
        '-NoProfile',
        '-Command',
        "Get-PSDrive -Name C | Select-Object Used,Free | ConvertTo-Json -Compress",
      ]);
      const parsed = JSON.parse(stdout.trim());
      const used = Number(parsed.Used || 0);
      const free = Number(parsed.Free || 0);
      const total = used + free;
      return {
        totalGb: Math.round((total / 1024 ** 3) * 10) / 10,
        usedGb: Math.round((used / 1024 ** 3) * 10) / 10,
        freeGb: Math.round((free / 1024 ** 3) * 10) / 10,
        usedPercent: total > 0 ? Math.round((used / total) * 100) : 0,
        mount: 'C:',
      };
    } catch {
      // Fallback below
    }
  }
  return { totalGb: 0, usedGb: 0, freeGb: 0, usedPercent: 0, mount: '/' };
}

async function readNetworkRatesMbps() {
  if (process.platform !== 'linux') {
    return { rxMbps: 0, txMbps: 0 };
  }
  try {
    const raw = await fs.readFile('/proc/net/dev', 'utf8');
    let rxBytes = 0;
    let txBytes = 0;
    for (const line of raw.split('\n').slice(2)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('lo:')) continue;
      const [ifacePart, statsPart] = trimmed.split(':');
      if (!statsPart || ifacePart.startsWith('veth') || ifacePart.startsWith('docker') || ifacePart.startsWith('br-')) {
        continue;
      }
      const cols = statsPart.trim().split(/\s+/);
      rxBytes += Number(cols[0] || 0);
      txBytes += Number(cols[8] || 0);
    }
    const now = Date.now();
    if (!prevNetSample) {
      prevNetSample = { rxBytes, txBytes, ts: now };
      return { rxMbps: 0, txMbps: 0 };
    }
    const dtSec = Math.max(0.5, (now - prevNetSample.ts) / 1000);
    const rxMbps = Math.round((((rxBytes - prevNetSample.rxBytes) * 8) / 1_000_000 / dtSec) * 10) / 10;
    const txMbps = Math.round((((txBytes - prevNetSample.txBytes) * 8) / 1_000_000 / dtSec) * 10) / 10;
    prevNetSample = { rxBytes, txBytes, ts: now };
    return { rxMbps: Math.max(0, rxMbps), txMbps: Math.max(0, txMbps) };
  } catch {
    return { rxMbps: 0, txMbps: 0 };
  }
}

/**
 * Collect real-time server hardware metrics (CPU, RAM, Storage, Temperature, Load, Network).
 */
export async function collectSystemMetrics() {
  const cpu = computeCpuUsagePercent();
  const totalMemBytes = os.totalmem();
  const freeMemBytes = os.freemem();
  const usedMemBytes = totalMemBytes - freeMemBytes;
  const totalGb = Math.round((totalMemBytes / 1024 ** 3) * 10) / 10;
  const usedGb = Math.round((usedMemBytes / 1024 ** 3) * 10) / 10;
  const freeGb = Math.round((freeMemBytes / 1024 ** 3) * 10) / 10;
  const ramPercent = totalMemBytes > 0 ? Math.round((usedMemBytes / totalMemBytes) * 100) : 0;

  const [tempC, disk, net] = await Promise.all([
    readCpuTempCelsius(),
    readDiskUsage(),
    readNetworkRatesMbps(),
  ]);

  const uptimeSec = Math.floor(os.uptime());
  const loadAvg = os.loadavg().map((v) => Math.round(v * 100) / 100);

  return {
    hostname: os.hostname(),
    platform: process.platform,
    uptimeSec,
    loadAvg,
    cpu: {
      percent: cpu.percent,
      model: cpu.model.replace(/\(R\)|\(TM\)|CPU|@/g, '').replace(/\s+/g, ' ').trim(),
      cores: cpu.cores,
      tempC,
    },
    ram: {
      percent: ramPercent,
      usedGb,
      totalGb,
      freeGb,
    },
    disk,
    network: net,
    collectedAt: Date.now(),
  };
}
