import React, { useState } from 'react';
import { Cloud, CloudLightning, CloudRain, Sun } from 'lucide-react';
import { AppIcon } from '../components/AppIcon.jsx';
import { RadarWidget } from '../components/RadarWidget.jsx';
import { StatusBars90 } from '../components/StatusBars90.jsx';

function WeatherMiniIcon({ icon }) {
  if (icon === 'thunder') return <CloudLightning size={20} color="#F59E0B" />;
  if (icon === 'rain' || icon === 'heavy-rain') return <CloudRain size={20} color="#38BDF8" />;
  if (icon === 'clear') return <Sun size={20} color="#FBBF24" />;
  return <Cloud size={20} color="#CBD5E1" />;
}

function RingGauge({ value, label, sub, color = '#38BDF8' }) {
  const pct = Math.max(0, Math.min(100, Number(value || 0)));
  const r = 27;
  const c = 2 * Math.PI * r;
  const offset = c - (pct / 100) * c;

  return (
    <div className="gauge-item">
      <div className="gauge-ring">
        <svg width="68" height="68" viewBox="0 0 68 68">
          <circle cx="34" cy="34" r={r} fill="none" stroke="rgba(148,163,184,0.18)" strokeWidth="6" />
          <circle
            cx="34"
            cy="34"
            r={r}
            fill="none"
            stroke={color}
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={offset}
            transform="rotate(-90 34 34)"
          />
        </svg>
        <div className="gauge-ring-label">{pct}%</div>
      </div>
      <div>
        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{label}</div>
        <div style={{ fontSize: 14, fontWeight: 700, fontFamily: 'var(--font-mono)' }}>{sub}</div>
      </div>
    </div>
  );
}

export function HomeView({ data, onNavigate, onOpenApp, onOpenNotifications }) {
  const [snapshotFailed, setSnapshotFailed] = useState(false);

  const weather = data?.weather;
  const dvr = data?.dvr;
  const sysmon = data?.sysmon;
  const status = data?.status;
  const apps = (data?.apps || []).slice(0, 8);
  const channels = dvr?.channels || [];
  const mainCam = channels[0];
  const activeEv = mainCam?.activeDetection || dvr?.events?.[0] || null;
  const latestNotif = data?.notifications?.items?.[0];

  const isDegraded = status?.summary?.state !== 'operational';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="home-hero-grid">
        <section className="glass-card weather-hero-card">
          <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
            <div>
              <div className="section-kicker">
                CUACA &amp; RADAR BMKG · {weather?.cityLabel || 'SURABAYA'}
              </div>
              <div className="temp-hero">
                <div className="temp-big">{weather?.current?.temp ?? 29}°C</div>
                <div>
                  <div style={{ fontSize: 18, fontWeight: 700 }}>{weather?.current?.condition || 'Berawan'}</div>
                  <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                    Terasa {weather?.current?.feelsLike ?? 31}°C · {weather?.current?.humidity ?? 78}% · {weather?.current?.windKmh ?? 14} km/j
                  </div>
                </div>
              </div>

              <div className="hourly-strip">
                {(weather?.hourly || []).map((h, i) => (
                  <div key={`${h.time}-${i}`} className={`hourly-box ${i === 3 ? 'is-highlight' : ''}`}>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 6 }}>{h.time}</div>
                    <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 6 }}>
                      <WeatherMiniIcon icon={h.icon} />
                    </div>
                    <div style={{ fontWeight: 700, fontSize: 15 }}>{h.temp}°</div>
                  </div>
                ))}
              </div>
            </div>

            <div
              className={`bmkg-alert-box ${weather?.warning?.active ? '' : 'calm'} tv-focusable`}
              role="button"
              tabIndex={0}
              onClick={() => onNavigate('weather')}
              onKeyDown={(e) => e.key === 'Enter' && onNavigate('weather')}
              style={{ cursor: 'pointer' }}
            >
              <div style={{ fontSize: 12, fontWeight: 700, color: weather?.warning?.active ? '#FBBF24' : '#34D399' }}>
                {weather?.warning?.title || 'Peringatan Dini BMKG'}
              </div>
              <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 2 }}>
                {weather?.warning?.message}
              </div>
            </div>
          </div>

          <div
            className="tv-focusable"
            role="button"
            tabIndex={0}
            onClick={() => onNavigate('weather')}
            onKeyDown={(e) => e.key === 'Enter' && onNavigate('weather')}
            style={{ cursor: 'pointer', borderRadius: 16 }}
            title="Klik untuk buka Radar Cuaca BMKG penuh"
          >
            <RadarWidget weather={weather} compact />
          </div>
        </section>

        <section className="glass-card dvr-hero-card">
          <div className="card-header-row">
            <span className="section-kicker dvr">
              DVR KEAMANAN · {channels.length} KAMERA {dvr?.health?.online ? 'ONLINE' : 'STANDBY'}
            </span>
            <button type="button" className="btn-ghost tv-focusable" onClick={() => onNavigate('dvr')}>
              Buka {channels.length} Cam →
            </button>
          </div>

          <div className="dvr-hero-body">
            <div
              className="cam-stage tv-focusable"
              role="button"
              tabIndex={0}
              onClick={() => onNavigate('dvr')}
              onKeyDown={(e) => e.key === 'Enter' && onNavigate('dvr')}
              style={{ cursor: 'pointer' }}
            >
              {dvr?.health?.online && mainCam && !snapshotFailed ? (
                <img
                  src={mainCam.snapshotUrl}
                  alt={mainCam.name}
                  onError={() => setSnapshotFailed(true)}
                />
              ) : (
                <div style={{ textAlign: 'center', padding: 20, color: 'var(--text-muted)' }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-secondary)' }}>
                    {mainCam?.name || 'CAM 01'}
                  </div>
                  <div style={{ fontSize: 12, marginTop: 6 }}>
                    {dvr?.health?.reason || 'Menunggu koneksi stream Hikvision / mediamtx'}
                  </div>
                </div>
              )}

              <div className="cam-overlay-top">
                <span className="cam-pill">
                  <span style={{ color: dvr?.health?.online ? '#10B981' : '#F59E0B' }}>●</span> {mainCam?.name || 'CAM 01'}
                </span>
                {activeEv && (
                  <span className="cam-pill" style={{ borderColor: 'rgba(245,158,11,0.55)', color: '#FBBF24' }}>
                    {activeEv.personLabel.toUpperCase()} · {dvr?.retentionDays || 7} HR
                  </span>
                )}
              </div>

              {activeEv?.bbox && (
                <div
                  className="person-bbox"
                  style={{
                    left: `${activeEv.bbox.x}%`,
                    top: `${activeEv.bbox.y}%`,
                    width: `${activeEv.bbox.w}%`,
                    height: `${activeEv.bbox.h}%`,
                  }}
                >
                  <div className="person-bbox-tag">
                    {activeEv.personLabel} · {new Date(activeEv.detectedAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' })} · {activeEv.confidence}%
                  </div>
                </div>
              )}
            </div>

            <div className="cam-side-list">
              {channels.slice(1, 4).map((cam) => (
                <button
                  key={cam.id}
                  type="button"
                  className="cam-mini-tile tv-focusable"
                  onClick={() => onNavigate('dvr')}
                >
                  <span style={{ fontSize: 12, fontWeight: 600 }}>
                    <span style={{ color: cam.online ? '#10B981' : '#F43F5E', marginRight: 6 }}>●</span>
                    {cam.name.replace(/^CAM\s*/, '')}
                  </span>
                </button>
              ))}
              {channels.length > 4 && (
                <button
                  type="button"
                  className="cam-mini-tile tv-focusable"
                  style={{
                    justifyContent: 'center',
                    flexDirection: 'column',
                    background: 'rgba(56, 189, 248, 0.10)',
                    borderColor: 'rgba(56, 189, 248, 0.35)',
                  }}
                  onClick={() => onNavigate('dvr')}
                >
                  <span style={{ fontSize: 14, fontWeight: 700, color: '#38BDF8' }}>
                    +{channels.length - 4} Kamera Lain
                  </span>
                  <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    Cam 05 – 0{channels.length}
                  </span>
                </button>
              )}
            </div>
          </div>
        </section>
      </div>

      <section>
        <div className="hub-strip-header" style={{ marginBottom: 12 }}>
          <div style={{ fontSize: 19, fontWeight: 800 }}>
            App Hub <span style={{ color: 'var(--text-muted)', fontWeight: 500 }}>· Akses Cepat Layanan Server</span>
          </div>

          {latestNotif && (
            <button
              type="button"
              className="hub-ticker-pill tv-focusable"
              onClick={onOpenNotifications}
            >
              <span className="status-dot degraded" />
              <span>Notif: {latestNotif.title} · Buka Lonceng</span>
            </button>
          )}

          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            Panah ← → dengan Remote TV · OK untuk membuka
          </div>
        </div>

        <div className="hub-tiles-row">
          {apps.map((app) => (
            <button
              key={app.id}
              type="button"
              className="hub-tile tv-focusable"
              onClick={() => onOpenApp(app)}
            >
              <div className="hub-tile-top">
                <AppIcon iconKey={app.iconKey} title={app.name} />
                {app.monitored && (
                  <span className={`status-dot ${app.status === 'up' ? 'up' : app.status === 'degraded' ? 'degraded' : 'down'}`} />
                )}
              </div>
              <div>
                <div className="hub-tile-title">{app.displayTitle || app.name}</div>
                <div className="hub-tile-sub">{app.subtitle}</div>
              </div>
            </button>
          ))}
        </div>
      </section>

      <div className="home-bottom-grid">
        <section className="glass-card sysmon-card">
          <div className="card-header-row">
            <span className="section-kicker">
              MONITORING SERVER · {sysmon?.hostname || '192.168.1.10'}
            </span>
            <span style={{ fontSize: 12, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
              Load {sysmon?.loadAvg?.[0] ?? 0}
            </span>
          </div>

          <div className="gauges-row">
            <RingGauge
              value={sysmon?.cpu?.percent ?? 0}
              label="CPU"
              sub={sysmon?.cpu?.cores ? `${sysmon.cpu.cores} Core` : 'Prosesor'}
              color="#38BDF8"
            />
            <RingGauge
              value={sysmon?.ram?.percent ?? 0}
              label="RAM"
              sub={`${sysmon?.ram?.usedGb ?? 0} / ${sysmon?.ram?.totalGb ?? 0}G`}
              color="#818CF8"
            />
            <RingGauge
              value={sysmon?.disk?.usedPercent ?? 0}
              label="Storage"
              sub={`${sysmon?.disk?.freeGb ?? 0}G Free`}
              color="#10B981"
            />
            <RingGauge
              value={sysmon?.cpu?.tempC ? Math.min(100, sysmon.cpu.tempC) : 42}
              label="Suhu"
              sub={sysmon?.cpu?.tempC ? `${sysmon.cpu.tempC}°C` : 'Normal'}
              color="#F59E0B"
            />
          </div>
        </section>

        <section
          className="glass-card uptime-card tv-focusable"
          role="button"
          tabIndex={0}
          onClick={() => onNavigate('status')}
          onKeyDown={(e) => e.key === 'Enter' && onNavigate('status')}
          style={{ cursor: 'pointer' }}
        >
          <div className="card-header-row" style={{ marginBottom: 10 }}>
            <span
              className="status-chip"
              style={{
                borderColor: isDegraded ? 'rgba(245,158,11,0.45)' : 'rgba(16,185,129,0.45)',
                background: isDegraded ? 'rgba(245,158,11,0.1)' : 'rgba(16,185,129,0.1)',
              }}
            >
              <span className={`status-dot ${isDegraded ? 'degraded' : 'up'}`} />
              {status?.summary?.label || 'Memeriksa layanan...'}
            </span>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Auto-discover ✓ · 90 Hari</span>
          </div>

          {(status?.services || []).slice(0, 3).map((svc) => (
            <div key={svc.id} className="uptime-row">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 600 }}>
                <span className={`status-dot ${svc.status === 'up' ? 'up' : svc.status === 'degraded' ? 'degraded' : 'down'}`} />
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{svc.name}</span>
              </div>
              <StatusBars90 bars={svc.bars} compact />
              <div style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', fontSize: 13, color: svc.status === 'up' ? '#10B981' : '#F59E0B' }}>
                {svc.uptimePct.toFixed(2)}%
              </div>
            </div>
          ))}

          {(status?.services || []).length === 0 && (
            <div style={{ fontSize: 13, color: 'var(--text-muted)', padding: '12px 0' }}>
              Belum ada layanan terdeteksi. Buka tab Status untuk memindai Docker/systemd.
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
