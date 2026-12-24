import React, { useEffect, useState } from 'react';
import { HexaLogo } from './HexaLogo.jsx';

export function AmbientMode({ weather, sysmon, statusSummary, dvrCount, onExit }) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 5000);
    return () => clearInterval(id);
  }, []);

  const isDegraded = statusSummary?.state !== 'operational';

  return (
    <div
      onClick={onExit}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === 'Escape' || e.key === ' ') onExit();
      }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 90,
        background: 'radial-gradient(circle at 75% 20%, rgba(56,189,248,0.16), transparent 55%), radial-gradient(circle at 20% 80%, rgba(79,70,229,0.22), transparent 55%), #050811',
        padding: '44px 60px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        cursor: 'pointer',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <HexaLogo size={38} />
          <span style={{ fontSize: 26, fontWeight: 800 }}>myOS</span>
          <span style={{ fontSize: 12, letterSpacing: '0.12em', color: 'var(--sky-fold)', fontWeight: 700 }}>
            AMBIENT
          </span>
        </div>

        <div className="glass-card" style={{ padding: '16px 22px', display: 'flex', alignItems: 'center', gap: 18 }}>
          <div>
            <div style={{ fontSize: 38, fontWeight: 800, lineHeight: 1 }}>{weather?.current?.temp ?? 29}°C</div>
            <div style={{ fontSize: 13, color: 'var(--sky-fold)', marginTop: 4 }}>
              {weather?.cityLabel || 'Surabaya'} · BMKG
            </div>
          </div>
          <div style={{ textAlign: 'right', fontSize: 13 }}>
            <div style={{ color: 'var(--degraded)', fontWeight: 700 }}>{weather?.current?.condition || 'Berawan'}</div>
            <div style={{ color: 'var(--text-muted)' }}>Lembab {weather?.current?.humidity ?? 78}%</div>
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 24, flexWrap: 'wrap' }}>
        <div>
          <div style={{ fontSize: 'clamp(72px, 11vw, 132px)', fontWeight: 800, lineHeight: 0.95, letterSpacing: '-0.04em' }}>
            {now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
          </div>
          <div style={{ fontSize: 26, color: 'var(--text-secondary)', marginTop: 10 }}>
            {now.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
          </div>
          <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 8 }}>
            Mode Ambient · myOS · Tekan OK / klik di mana saja untuk kembali ke Beranda
          </div>
        </div>

        <div className="glass-card" style={{ padding: '16px 22px', display: 'flex', alignItems: 'center', gap: 12 }}>
          <span className={`status-dot ${isDegraded ? 'degraded' : 'up'}`} />
          <div>
            <div style={{ fontWeight: 700, fontSize: 15 }}>{statusSummary?.label || 'Server Aktif'}</div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', marginTop: 3 }}>
              CPU {sysmon?.cpu?.percent ?? 0}% · RAM {sysmon?.ram?.percent ?? 0}% · {sysmon?.disk?.freeGb ?? 0}G Bebas · {dvrCount} Cam
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
