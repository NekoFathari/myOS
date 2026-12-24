import React, { useEffect, useState } from 'react';
import { Pause, Play, RefreshCw } from 'lucide-react';
import { RadarWidget } from '../components/RadarWidget.jsx';

export function WeatherView({ weather, onRefreshWeather }) {
  const [activeLayer, setActiveLayer] = useState('Curah Hujan');
  const [playing, setPlaying] = useState(true);
  const [frameIndex, setFrameIndex] = useState(0);

  const frames = weather?.radar?.frames || [];
  const totalFrames = Math.max(1, frames.length);

  useEffect(() => {
    if (!playing || totalFrames <= 1) return undefined;
    const id = setInterval(() => {
      setFrameIndex((i) => (i + 1) % totalFrames);
    }, 1500);
    return () => clearInterval(id);
  }, [playing, totalFrames]);

  const layers = ['Curah Hujan', 'Angin', 'Suhu', 'Petir', 'Satelit'];

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.55fr) minmax(300px, 0.85fr)', gap: 16 }}>
      <section className="glass-card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {layers.map((layer) => (
              <button
                key={layer}
                type="button"
                className={`filter-chip tv-focusable ${activeLayer === layer ? 'active' : ''}`}
                onClick={() => setActiveLayer(layer)}
              >
                {layer}
              </button>
            ))}
          </div>
          <button type="button" className="btn-ghost tv-focusable" onClick={onRefreshWeather}>
            <RefreshCw size={14} /> Perbarui BMKG
          </button>
        </div>

        <div style={{ flex: 1, minHeight: 460 }}>
          <RadarWidget weather={weather} activeLayer={activeLayer} frameIndex={frameIndex} />
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <button
            type="button"
            className="btn-primary tv-focusable"
            onClick={() => setPlaying((p) => !p)}
            style={{ width: 42, height: 42, padding: 0, justifyContent: 'center' }}
            aria-label={playing ? 'Jeda Animasi Radar' : 'Putar Animasi Radar'}
          >
            {playing ? <Pause size={18} /> : <Play size={18} />}
          </button>
          <div style={{ minWidth: 160 }}>
            <div style={{ fontSize: 13, fontWeight: 700 }}>Animasi Radar BMKG</div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              {frames[frameIndex]
                ? new Date(frames[frameIndex].time).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
                : 'Live Interval'} WIB
            </div>
          </div>
          <input
            type="range"
            min="0"
            max={Math.max(0, totalFrames - 1)}
            value={frameIndex % totalFrames}
            onChange={(e) => {
              setPlaying(false);
              setFrameIndex(Number(e.target.value));
            }}
            style={{ flex: 1 }}
          />
        </div>
      </section>

      <aside className="glass-card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div>
          <div className="section-kicker">{weather?.cityLabel || 'SURABAYA - JAWA TIMUR'}</div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 14, marginTop: 6 }}>
            <div style={{ fontSize: 54, fontWeight: 800, lineHeight: 1 }}>{weather?.current?.temp ?? 29}°C</div>
            <div>
              <div style={{ fontSize: 18, fontWeight: 700 }}>{weather?.current?.condition || 'Berawan'}</div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Terasa seperti {weather?.current?.feelsLike ?? 31}°C</div>
            </div>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          {[
            { k: 'Kelembaban', v: `${weather?.current?.humidity ?? 78}%` },
            { k: 'Angin', v: `${weather?.current?.windKmh ?? 14} km/j` },
            { k: 'Arah Angin', v: weather?.current?.windDir || 'Tenggara' },
            { k: 'Jarak Pandang', v: weather?.current?.visibility || '10 km' },
          ].map((stat) => (
            <div key={stat.k} style={{ padding: '10px 12px', borderRadius: 12, background: 'rgba(15, 23, 42, 0.72)', border: '1px solid var(--border-subtle)' }}>
              <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{stat.k}</div>
              <div style={{ fontSize: 16, fontWeight: 700, marginTop: 2 }}>{stat.v}</div>
            </div>
          ))}
        </div>

        <div className={`bmkg-alert-box ${weather?.warning?.active ? '' : 'calm'}`}>
          <div style={{ fontSize: 12, fontWeight: 700, color: weather?.warning?.active ? '#FBBF24' : '#34D399' }}>
            ⚠ {weather?.warning?.title || 'Info Cuaca BMKG'}
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>{weather?.warning?.message}</div>
        </div>

        {weather?.earthquake && (
          <div style={{ padding: '10px 12px', borderRadius: 12, background: 'rgba(244, 63, 94, 0.08)', border: '1px solid rgba(244, 63, 94, 0.35)', fontSize: 12 }}>
            <div style={{ fontWeight: 700, color: '#FB7185' }}>
              Gempa BMKG Terbaru · M {weather.earthquake.magnitude}
            </div>
            <div style={{ color: 'var(--text-secondary)', marginTop: 2 }}>
              {weather.earthquake.wilayah} ({weather.earthquake.tanggal} {weather.earthquake.jam})
            </div>
          </div>
        )}

        <div>
          <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.08em', color: 'var(--sky-fold)', marginBottom: 8 }}>
            PRAKIRAAN BMKG KE DEPAN
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {(weather?.daily || []).map((d) => (
              <div key={d.dateKey} style={{ display: 'grid', gridTemplateColumns: '95px 46px 1fr 64px', alignItems: 'center', gap: 8, fontSize: 13 }}>
                <span style={{ fontWeight: 600 }}>{d.label}</span>
                <span style={{ color: 'var(--sky-fold)', fontFamily: 'var(--font-mono)', fontSize: 12 }}>{d.rainChance}%</span>
                <div style={{ height: 6, borderRadius: 999, background: 'rgba(148,163,184,0.16)', overflow: 'hidden' }}>
                  <div style={{ width: `${Math.min(100, d.rainChance)}%`, height: '100%', background: 'linear-gradient(90deg,#38BDF8,#F59E0B)' }} />
                </div>
                <span style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', fontSize: 12 }}>
                  {d.minTemp}°–{d.maxTemp}°
                </span>
              </div>
            ))}
          </div>
        </div>
      </aside>
    </div>
  );
}
