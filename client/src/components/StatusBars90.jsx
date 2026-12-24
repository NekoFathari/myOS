import React from 'react';

const STATE_TITLE = {
  up: 'Aktif penuh',
  degraded: 'Lambat / gangguan sebagian',
  down: 'Service mati saat server hidup',
  server_down: 'Server mati (celah bolong s/d nyala kembali)',
  untracked: 'Belum terpantau',
};

export function StatusBars90({ bars = [], compact = false }) {
  const list = compact ? bars.slice(-45) : bars;
  return (
    <div
      className="uptime-bars-strip"
      style={compact ? { gridTemplateColumns: `repeat(${Math.max(1, list.length)}, minmax(2px, 1fr))` } : undefined}
    >
      {list.map((b) => (
        <div
          key={b.dayKey}
          className={`uptime-bar ${b.state}`}
          title={`${b.dayKey}: ${STATE_TITLE[b.state] || b.state}${b.uptimePct != null ? ` (${b.uptimePct}%)` : ''}`}
        />
      ))}
    </div>
  );
}

export function UptimeLegend() {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, fontSize: 12, color: 'var(--text-muted)' }}>
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
        <i style={{ width: 10, height: 10, borderRadius: 2, background: 'var(--online)', display: 'inline-block' }} />
        Aktif
      </span>
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
        <i style={{ width: 10, height: 10, borderRadius: 2, background: 'var(--degraded)', display: 'inline-block' }} />
        Lambat
      </span>
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
        <i style={{ width: 10, height: 10, borderRadius: 2, background: 'var(--down)', display: 'inline-block' }} />
        Service Mati
      </span>
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
        <i style={{ width: 10, height: 8, borderRadius: 2, border: '1px dashed rgba(148,163,184,0.75)', display: 'inline-block' }} />
        Server Mati (Bolong)
      </span>
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
        <i style={{ width: 10, height: 10, borderRadius: 2, background: 'rgba(148,163,184,0.25)', display: 'inline-block' }} />
        Belum Terdata
      </span>
    </div>
  );
}
