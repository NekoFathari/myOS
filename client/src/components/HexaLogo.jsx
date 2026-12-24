import React from 'react';

export function HexaLogo({ size = 34 }) {
  return (
    <img
      src="/brand/myos-logo-hexafold.svg"
      alt="myOS Hexa-Fold Loop"
      width={size}
      height={size}
      style={{ display: 'block', flexShrink: 0 }}
    />
  );
}
