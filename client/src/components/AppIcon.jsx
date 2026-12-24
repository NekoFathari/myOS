import React from 'react';

/**
 * Render authentic vector icons for known server apps; otherwise return null so
 * the caller renders clean typography without generic colored letter-box slop.
 */
export function AppIcon({ iconKey, title }) {
  if (!iconKey) {
    return (
      <div
        style={{
          fontSize: 22,
          fontWeight: 800,
          letterSpacing: '-0.02em',
          color: '#F8FAFC',
          lineHeight: 1.1,
          minHeight: 38,
          display: 'flex',
          alignItems: 'center',
        }}
      >
        {title}
      </div>
    );
  }

  const boxStyle = {
    width: 40,
    height: 40,
    borderRadius: 11,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  };

  switch (iconKey) {
    case 'wavebooth':
      return (
        <div style={{ ...boxStyle, background: 'linear-gradient(135deg,#0EA5E9,#2563EB)' }}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
            <path d="M3 13c2.5-4 4.5 4 7 0s4.5 4 7 0 2.5 2 4 0" stroke="#F8FAFC" strokeWidth="2.4" strokeLinecap="round" />
          </svg>
        </div>
      );
    case 'pilah':
      return (
        <div style={{ ...boxStyle, background: '#111827', border: '1px solid rgba(251,191,36,0.45)' }}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
            <circle cx="12" cy="12" r="8" stroke="#FBBF24" strokeWidth="1.8" />
            <path d="M12 4l3 8-3 8-3-8 3-8z" stroke="#38BDF8" strokeWidth="1.6" />
          </svg>
        </div>
      );
    case '9router':
      return (
        <div style={{ ...boxStyle, background: 'linear-gradient(135deg,#FB7185,#EA580C)', color: '#fff', fontWeight: 800, fontSize: 19 }}>
          9
        </div>
      );
    case 'docker':
      return (
        <div style={{ ...boxStyle, background: 'rgba(14,165,233,0.18)', border: '1px solid rgba(56,189,248,0.4)' }}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="#38BDF8">
            <path d="M4 13h16c0 4-3.2 7-8 7s-8-3-8-7zm3-3h3v2H7v-2zm4 0h3v2h-3v-2zm4 0h3v2h-3v-2zm-4-3h3v2h-3V7z" />
          </svg>
        </div>
      );
    case 'portainer':
      return (
        <div style={{ ...boxStyle, background: 'rgba(34,211,238,0.16)', border: '1px solid rgba(34,211,238,0.4)' }}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#22D3EE" strokeWidth="2">
            <path d="M3 16h18M5 16l2-7h10l2 7M12 9V4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
      );
    case 'cloudflare':
      return (
        <div style={{ ...boxStyle, background: 'rgba(249,115,22,0.18)', border: '1px solid rgba(251,146,60,0.4)' }}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="#FB923C">
            <path d="M17.5 18H7a4 4 0 01-.4-7.98A5.5 5.5 0 0117.3 9a3.5 3.5 0 01.2 9z" />
          </svg>
        </div>
      );
    case 'tailscale':
      return (
        <div style={{ ...boxStyle, background: 'rgba(148,163,184,0.16)', border: '1px solid rgba(148,163,184,0.35)' }}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="#E2E8F0">
            <circle cx="6" cy="6" r="2" /><circle cx="12" cy="6" r="2" /><circle cx="18" cy="6" r="2" />
            <circle cx="6" cy="12" r="2" /><circle cx="12" cy="12" r="2" opacity="0.4" /><circle cx="18" cy="12" r="2" />
            <circle cx="6" cy="18" r="2" opacity="0.4" /><circle cx="12" cy="18" r="2" /><circle cx="18" cy="18" r="2" opacity="0.4" />
          </svg>
        </div>
      );
    case 'mariadb':
      return (
        <div style={{ ...boxStyle, background: 'rgba(59,130,246,0.18)', border: '1px solid rgba(96,165,250,0.4)' }}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#93C5FD" strokeWidth="2">
            <ellipse cx="12" cy="6" rx="7" ry="3" />
            <path d="M5 6v6c0 1.66 3.13 3 7 3s7-1.34 7-3V6M5 12v6c0 1.66 3.13 3 7 3s7-1.34 7-3v-6" />
          </svg>
        </div>
      );
    default:
      return (
        <div
          style={{
            fontSize: 22,
            fontWeight: 800,
            letterSpacing: '-0.02em',
            color: '#F8FAFC',
            lineHeight: 1.1,
            minHeight: 38,
            display: 'flex',
            alignItems: 'center',
          }}
        >
          {title}
        </div>
      );
  }
}
