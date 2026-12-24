import React, { useEffect, useState } from 'react';

/**
 * Interactive BMKG + RainViewer Doppler Radar panel.
 */
export function RadarWidget({ weather, compact = false, activeLayer = 'Curah Hujan', frameIndex = 0 }) {
  const [pulsePhase, setPulsePhase] = useState(0);
  const [bmkgImgFailed, setBmkgImgFailed] = useState(false);

  useEffect(() => {
    const id = setInterval(() => setPulsePhase((p) => (p + 1) % 360), 1200);
    return () => clearInterval(id);
  }, []);

  const frames = weather?.radar?.frames || [];
  const selectedFrame = frames[frameIndex % Math.max(1, frames.length)] || null;
  const lat = weather?.radar?.lat ?? -7.2575;
  const lon = weather?.radar?.lon ?? 112.7521;

  const zoom = 7;
  const xTile = Math.floor(((lon + 180) / 360) * 2 ** zoom);
  const latRad = (lat * Math.PI) / 180;
  const yTile = Math.floor(
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * 2 ** zoom
  );

  const radarTileUrl = selectedFrame ? `${selectedFrame.tileBase}/${zoom}/${xTile}/${yTile}/2/1_1.png` : null;

  const cities = [
    { name: 'Surabaya', x: '48%', y: '56%', main: true },
    { name: 'Bangkalan', x: '62%', y: '34%' },
    { name: 'Gresik', x: '38%', y: '38%' },
    { name: 'Sidoarjo', x: '50%', y: '70%' },
    { name: 'Mojokerto', x: '34%', y: '74%' },
  ];

  const drift = Math.sin((pulsePhase * Math.PI) / 180) * 4;

  return (
    <div
      style={{
        position: 'relative',
        borderRadius: 16,
        overflow: 'hidden',
        border: '1px solid rgba(56, 189, 248, 0.25)',
        background: 'radial-gradient(circle at 48% 55%, #0c1f3d 0%, #070d1a 78%)',
        minHeight: compact ? 220 : 480,
        height: '100%',
      }}
    >
      <svg
        viewBox="0 0 400 300"
        preserveAspectRatio="xMidYMid slice"
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0.9 }}
      >
        <defs>
          <radialGradient id="rainCell1" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#EF4444" stopOpacity="0.82" />
            <stop offset="45%" stopColor="#F59E0B" stopOpacity="0.65" />
            <stop offset="75%" stopColor="#10B981" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#10B981" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="rainCell2" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.65" />
            <stop offset="55%" stopColor="#10B981" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#10B981" stopOpacity="0" />
          </radialGradient>
        </defs>

        <path
          d="M0 155 Q95 140 185 162 T395 150 L400 300 L0 300 Z"
          fill="rgba(30, 58, 138, 0.14)"
        />
        <circle cx="192" cy="168" r="35" fill="none" stroke="rgba(148,163,184,0.22)" strokeDasharray="3 4" />
        <circle cx="192" cy="168" r="72" fill="none" stroke="rgba(148,163,184,0.18)" strokeDasharray="3 4" />
        <circle cx="192" cy="168" r="110" fill="none" stroke="rgba(148,163,184,0.14)" strokeDasharray="3 4" />
        <circle cx="192" cy="168" r="148" fill="none" stroke="rgba(148,163,184,0.10)" strokeDasharray="3 4" />

        <ellipse cx={245 + drift} cy={104 - drift * 0.5} rx="52" ry="34" fill="url(#rainCell1)" />
        <ellipse cx={140 + drift * 0.7} cy={205 + drift * 0.4} rx="44" ry="26" fill="url(#rainCell2)" />
      </svg>

      {radarTileUrl && (
        <img
          src={radarTileUrl}
          alt="Layer Radar Hujan"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            opacity: 0.65,
            mixBlendMode: 'screen',
            pointerEvents: 'none',
          }}
        />
      )}

      {activeLayer === 'Satelit' && !bmkgImgFailed && (
        <img
          src="/api/weather/radar-image"
          alt="Radar BMKG"
          onError={() => setBmkgImgFailed(true)}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            opacity: 0.72,
            mixBlendMode: 'screen',
            pointerEvents: 'none',
          }}
        />
      )}

      {cities.slice(0, compact ? 1 : cities.length).map((c) => (
        <div
          key={c.name}
          style={{
            position: 'absolute',
            left: c.x,
            top: c.y,
            transform: 'translate(-50%, -50%)',
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            fontSize: compact ? 11 : 12,
            fontWeight: c.main ? 700 : 500,
            color: '#F8FAFC',
            textShadow: '0 1px 6px rgba(0,0,0,0.85)',
          }}
        >
          <span
            style={{
              width: c.main ? 9 : 6,
              height: c.main ? 9 : 6,
              borderRadius: 999,
              background: c.main ? '#F8FAFC' : '#38BDF8',
              boxShadow: c.main ? '0 0 10px rgba(248,250,252,0.9)' : 'none',
            }}
          />
          {!compact && <span>{c.name}</span>}
        </div>
      ))}

      <div
        style={{
          position: 'absolute',
          top: 12,
          left: 12,
          right: 12,
          display: 'flex',
          justifyContent: 'space-between',
          pointerEvents: 'none',
        }}
      >
        <span className="cam-pill" style={{ fontSize: 11, fontWeight: 700, color: '#38BDF8' }}>
          ● RADAR BMKG · {activeLayer.toUpperCase()}
        </span>
        {selectedFrame && (
          <span className="cam-pill" style={{ fontSize: 11, fontFamily: 'var(--font-mono)' }}>
            {new Date(selectedFrame.time).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })} WIB
          </span>
        )}
      </div>

      <div
        style={{
          position: 'absolute',
          bottom: 10,
          left: 12,
          display: 'inline-flex',
          alignItems: 'center',
          gap: 8,
          padding: '4px 10px',
          borderRadius: 999,
          background: 'rgba(7, 11, 20, 0.82)',
          border: '1px solid var(--border-subtle)',
          fontSize: 11,
          color: 'var(--text-secondary)',
        }}
      >
        <span style={{ display: 'inline-flex', gap: 3 }}>
          <i style={{ width: 8, height: 5, borderRadius: 2, background: '#10B981' }} />
          <i style={{ width: 8, height: 5, borderRadius: 2, background: '#F59E0B' }} />
          <i style={{ width: 8, height: 5, borderRadius: 2, background: '#EF4444' }} />
        </span>
        Ringan → Lebat (dBZ)
      </div>
    </div>
  );
}
