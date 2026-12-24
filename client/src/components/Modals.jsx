import React, { useState } from 'react';
import { ArrowLeft, ExternalLink, Lock, X } from 'lucide-react';

export function EmbeddedAppModal({ app, onClose }) {
  if (!app) return null;
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="embedded-app-shell" onClick={(e) => e.stopPropagation()}>
        <div
          style={{
            padding: '12px 18px',
            background: '#0b1220',
            borderBottom: '1px solid var(--border-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <button type="button" className="btn-primary tv-focusable" onClick={onClose}>
              <ArrowLeft size={16} /> Kembali ke myOS
            </button>
            <div>
              <div style={{ fontWeight: 700, fontSize: 15 }}>{app.displayTitle || app.name}</div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>{app.url}</div>
            </div>
          </div>
          <a
            href={app.url}
            target="_blank"
            rel="noreferrer"
            className="btn-ghost tv-focusable"
            style={{ textDecoration: 'none' }}
          >
            Buka Tab Baru <ExternalLink size={15} />
          </a>
        </div>
        <iframe
          src={app.url}
          title={app.name}
          style={{ flex: 1, width: '100%', border: 'none', background: '#fff' }}
        />
      </div>
    </div>
  );
}

export function PinPromptModal({ open, onCancel, onSubmit }) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  if (!open) return null;

  const handleConfirm = async (e) => {
    e.preventDefault();
    setError('');
    const ok = await onSubmit(pin);
    if (!ok) {
      setError('PIN salah. Coba lagi (default: 8492).');
    } else {
      setPin('');
    }
  };

  return (
    <div className="modal-backdrop" onClick={onCancel}>
      <form className="modal-card" onClick={(e) => e.stopPropagation()} onSubmit={handleConfirm}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Lock size={20} color="#38BDF8" />
            <h3 style={{ margin: 0, fontSize: 18 }}>Masukkan PIN Admin</h3>
          </div>
          <button type="button" className="bell-btn" onClick={onCancel}><X size={16} /></button>
        </div>
        <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 0 }}>
          Aksi kontrol server, ubah profil DVR, dan pengelolaan App Hub dilindungi PIN agar aman di TV rumah.
        </p>
        <input
          type="password"
          inputMode="numeric"
          autoFocus
          value={pin}
          onChange={(e) => setPin(e.target.value)}
          placeholder="Masukkan PIN (mis. 8492)"
          style={{
            width: '100%',
            padding: '12px 14px',
            borderRadius: 12,
            border: '1px solid var(--border-strong)',
            background: '#070b14',
            color: '#f8fafc',
            fontFamily: 'var(--font-mono)',
            fontSize: 18,
            letterSpacing: '0.2em',
          }}
        />
        {error && <div style={{ color: '#fb7185', fontSize: 13, marginTop: 8 }}>{error}</div>}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 18 }}>
          <button type="button" className="btn-ghost" onClick={onCancel}>Batal</button>
          <button type="submit" className="btn-primary">Buka Kunci</button>
        </div>
      </form>
    </div>
  );
}

export function SettingsModal({ open, settings, onClose, onSave }) {
  const [adm4, setAdm4] = useState(settings?.bmkgAdm4 || '35.78.04.1001');
  const [cityLabel, setCityLabel] = useState(settings?.bmkgCityLabel || 'Surabaya - Jawa Timur');
  const [idleSec, setIdleSec] = useState(settings?.ambientIdleSeconds ?? 180);
  const [requirePin, setRequirePin] = useState(settings?.requirePinForControl ?? true);

  if (!open) return null;

  const submit = async (e) => {
    e.preventDefault();
    await onSave({
      bmkgAdm4: adm4,
      bmkgCityLabel: cityLabel,
      ambientIdleSeconds: Number(idleSec),
      requirePinForControl: requirePin,
    });
    onClose();
  };

  const inputStyle = {
    width: '100%',
    padding: '10px 12px',
    borderRadius: 10,
    border: '1px solid var(--border-strong)',
    background: '#070b14',
    color: '#f8fafc',
    fontSize: 14,
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <form className="modal-card" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <h3 style={{ margin: 0, fontSize: 19 }}>Pengaturan myOS</h3>
          <button type="button" className="bell-btn" onClick={onClose}><X size={16} /></button>
        </div>

        <div style={{ display: 'grid', gap: 12 }}>
          <label style={{ fontSize: 13 }}>
            <span style={{ display: 'block', marginBottom: 6, color: 'var(--text-secondary)' }}>Kode Wilayah BMKG (adm4)</span>
            <input style={inputStyle} value={adm4} onChange={(e) => setAdm4(e.target.value)} />
          </label>
          <label style={{ fontSize: 13 }}>
            <span style={{ display: 'block', marginBottom: 6, color: 'var(--text-secondary)' }}>Nama Kota Tampilan</span>
            <input style={inputStyle} value={cityLabel} onChange={(e) => setCityLabel(e.target.value)} />
          </label>
          <label style={{ fontSize: 13 }}>
            <span style={{ display: 'block', marginBottom: 6, color: 'var(--text-secondary)' }}>Waktu Idle ke Mode Ambient (detik)</span>
            <input type="number" min="30" style={inputStyle} value={idleSec} onChange={(e) => setIdleSec(e.target.value)} />
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 14, marginTop: 4 }}>
            <input type="checkbox" checked={requirePin} onChange={(e) => setRequirePin(e.target.checked)} />
            <span>Kunci aksi kontrol server &amp; App Hub dengan PIN Admin</span>
          </label>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 20 }}>
          <button type="button" className="btn-ghost" onClick={onClose}>Tutup</button>
          <button type="submit" className="btn-primary">Simpan Pengaturan</button>
        </div>
      </form>
    </div>
  );
}
