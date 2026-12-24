import React, { useEffect, useState } from 'react';
import { Bell, Monitor } from 'lucide-react';
import { HexaLogo } from './HexaLogo.jsx';

export function Topbar({
  activeTab,
  onSelectTab,
  serverIp,
  statusSummary,
  dvrCount = 6,
  unreadCount = 0,
  onOpenNotifications,
  onEnterAmbient,
}) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 15_000);
    return () => clearInterval(id);
  }, []);

  const tabs = [
    { id: 'home', label: 'Beranda' },
    { id: 'apps', label: 'App Hub' },
    { id: 'dvr', label: `DVR (${dvrCount})` },
    { id: 'status', label: 'Status' },
    { id: 'weather', label: 'Cuaca' },
  ];

  const isDegraded = statusSummary?.state !== 'operational';

  return (
    <header className="topbar">
      <div className="brand-group">
        <HexaLogo size={34} />
        <span className="brand-title">myOS</span>
        <span className="ip-pill">{serverIp}</span>
      </div>

      <nav className="nav-pill-bar" aria-label="Navigasi Utama myOS">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`nav-pill-btn tv-focusable ${activeTab === t.id ? 'active' : ''}`}
            onClick={() => onSelectTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </nav>

      <div className="topbar-right">
        <button
          type="button"
          className="status-chip tv-focusable"
          onClick={() => onSelectTab('status')}
          title="Lihat Status Layanan 90 Hari"
        >
          <span className={`status-dot ${isDegraded ? 'degraded' : 'up'}`} />
          <span>{statusSummary?.label || 'Memuat status...'}</span>
        </button>

        <button
          type="button"
          className="bell-btn tv-focusable"
          onClick={onEnterAmbient}
          title="Mode Ambient TV"
          aria-label="Mode Ambient TV"
        >
          <Monitor size={18} />
        </button>

        <button
          type="button"
          className="bell-btn tv-focusable"
          onClick={onOpenNotifications}
          title="Notifikasi"
          aria-label="Buka Notifikasi"
        >
          <Bell size={18} />
          {unreadCount > 0 && <span className="bell-badge">{unreadCount > 9 ? '9+' : unreadCount}</span>}
        </button>

        <div className="clock-block">
          <div className="clock-time">
            {now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
          </div>
          <div className="clock-date">
            {now.toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short' })}
          </div>
        </div>
      </div>
    </header>
  );
}
