import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const clientRoot = path.resolve(import.meta.dirname, '..');

test('Hexa-Fold Loop SVG brand assets exist in client/public/brand', () => {
  const required = [
    'myos-logo-hexafold.svg',
    'myos-favicon.svg',
    'myos-lockup-dark.svg',
  ];
  for (const file of required) {
    const full = path.join(clientRoot, 'public', 'brand', file);
    assert.ok(fs.existsSync(full), `Missing brand SVG: ${file}`);
  }
});

test('CSS includes TV focus ring and server_down dashed bolong bar styles', () => {
  const css = fs.readFileSync(path.join(clientRoot, 'src', 'styles', 'myos.css'), 'utf8');
  assert.match(css, /\.tv-focusable:focus-visible/);
  assert.match(css, /\.uptime-bar\.server_down/);
  assert.match(css, /border:\s*1px dashed/);
  assert.match(css, /\.mobile-bottom-nav/);
});

test('AppIcon avoids random colored letter boxes when iconKey is absent', () => {
  const src = fs.readFileSync(path.join(clientRoot, 'src', 'components', 'AppIcon.jsx'), 'utf8');
  assert.match(src, /if \(!iconKey\)/);
  assert.match(src, /case 'wavebooth':/);
  assert.match(src, /case 'pilah':/);
  assert.match(src, /case '9router':/);
});
