/** Frigate Popup Card: collects Frigate snapshots while person detection is
 * active on any configured camera, then holds the gallery after the last
 * camera stops detecting. Works standalone or inside a Bubble Card popup. */

const CARD_VERSION = '1.7.0';
const MIN_TILE_WIDTH = 240;
const CARD_TAG = 'frigate-popup-card';
const EDITOR_TAG = 'frigate-popup-card-editor';

const THEMES = [
  { value: 'default', label: 'Default' },
  { value: 'cyberpunk', label: 'Cyberpunk' },
  { value: 'lcars', label: 'LCARS (starship console)' },
  { value: 'pipboy', label: 'Pip-Boy (wasteland terminal)' },
  { value: 'pipboy_amber', label: 'Pip-Boy Amber (wasteland terminal)' },
  { value: 'matrix', label: 'Matrix (digital rain)' },
  { value: 'tron', label: 'Tron (the grid)' },
  { value: 'nostromo', label: 'Nostromo (MU/TH/UR terminal)' },
  { value: 'synthwave', label: 'Synthwave (neon sunset)' },
  { value: 'hal9000', label: 'HAL 9000 (calm and red)' },
  { value: 'back_to_the_future', label: 'Back to the Future (flux capacitor)' },
];

const DEFAULT_CONFIG = {
  cameras: [],
  labels: ['person'],
  frigate_instance_id: 'frigate',
  columns: 3,
  rows: 2,
  hold_seconds: 30,
  theme: 'default',
  show_camera_names: true,
  show_timestamps: true,
  show_status: true,
  title: '',
  debug: false,
  min_tile_width: MIN_TILE_WIDTH,
};

function prettify(name) {
  if (!name) return '';
  return name
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function parseList(value) {
  if (Array.isArray(value)) {
    return value.map((v) => String(v).trim()).filter(Boolean);
  }
  if (typeof value === 'string') {
    return value
      .split(',')
      .map((v) => v.trim())
      .filter(Boolean);
  }
  return [];
}

const STYLES = `
  :host {
    display: block;
    --fpc-bg: var(--ha-card-background, var(--card-background-color, #ffffff));
    --fpc-surface: var(--secondary-background-color, rgba(0, 0, 0, 0.04));
    --fpc-border: var(--divider-color, rgba(0, 0, 0, 0.12));
    --fpc-text: var(--primary-text-color, #212121);
    --fpc-dim: var(--secondary-text-color, #727272);
    --fpc-accent: var(--accent-color, #03a9f4);
    --fpc-accent-2: var(--accent-color, #03a9f4);
    --fpc-badge-bg: rgba(0, 0, 0, 0.6);
    --fpc-badge-text: #ffffff;
    --fpc-font: inherit;
    --fpc-radius: var(--ha-card-border-radius, 12px);
    --fpc-glow: none;
    --fpc-font-weight: 500;
    --fpc-text-transform: none;
    --fpc-letter-spacing: normal;
    position: relative;
  }

  ha-card {
    background: var(--fpc-bg);
    border: 1px solid var(--fpc-border);
    border-radius: var(--fpc-radius);
    box-shadow: var(--ha-card-box-shadow, none);
    color: var(--fpc-text);
    font-family: var(--fpc-font);
    overflow: hidden;
    position: relative;
    height: 100%;
  }

  .frame {
    position: relative;
    display: flex;
    flex-direction: column;
    height: 100%;
    box-sizing: border-box;
  }

  .fpc-crt::after {
    content: '';
    position: absolute;
    inset: 0;
    background: repeating-linear-gradient(
      0deg,
      rgba(0, 0, 0, 0.22) 0px,
      rgba(0, 0, 0, 0.22) 1px,
      transparent 1px,
      transparent 3px
    );
    pointer-events: none;
    z-index: 3;
  }

  .fpc-rain::before {
    content: '';
    position: absolute;
    inset: 0;
    background-image: repeating-linear-gradient(
      90deg,
      transparent 0px,
      transparent 46px,
      rgba(0, 255, 65, 0.05) 46px,
      rgba(0, 255, 65, 0.05) 48px
    );
    animation: fpc-rain 2.4s linear infinite;
    pointer-events: none;
    z-index: 0;
  }

  @keyframes fpc-rain {
    from { background-position: 0 0; }
    to { background-position: 0 120px; }
  }

  .fpc-grid-bg::before {
    content: '';
    position: absolute;
    inset: 0;
    background-image:
      linear-gradient(rgba(63, 185, 255, 0.07) 1px, transparent 1px),
      linear-gradient(90deg, rgba(63, 185, 255, 0.07) 1px, transparent 1px);
    background-size: 26px 26px;
    pointer-events: none;
    z-index: 0;
  }

  .fpc-sunset::before {
    content: '';
    position: absolute;
    inset: 0;
    background: radial-gradient(
      ellipse 120% 55% at 50% 115%,
      rgba(255, 110, 199, 0.28),
      rgba(255, 184, 107, 0.14) 45%,
      transparent 75%
    );
    pointer-events: none;
    z-index: 0;
  }

  header {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 10px 14px;
    z-index: 2;
  }

  .title {
    flex: 1;
    font-size: 15px;
    font-weight: var(--fpc-font-weight);
    text-transform: var(--fpc-text-transform);
    letter-spacing: var(--fpc-letter-spacing);
    color: var(--fpc-accent);
    text-shadow: var(--fpc-glow);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .clear-btn {
    background: transparent;
    border: 1px solid var(--fpc-border);
    border-radius: 6px;
    color: var(--fpc-dim);
    cursor: pointer;
    font: inherit;
    font-size: 12px;
    padding: 3px 10px;
    z-index: 2;
  }

  .clear-btn:hover {
    color: var(--fpc-text);
    border-color: var(--fpc-accent);
  }

  .status {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    padding: 0 14px 8px;
    z-index: 2;
  }

  .chip {
    align-items: center;
    background: var(--fpc-surface);
    border: 1px solid var(--fpc-border);
    border-radius: 999px;
    color: var(--fpc-dim);
    display: inline-flex;
    font-size: 11px;
    gap: 5px;
    padding: 2px 9px;
    text-transform: var(--fpc-text-transform);
  }

  .chip .dot {
    background: var(--fpc-dim);
    border-radius: 50%;
    height: 7px;
    width: 7px;
  }

  .chip.active {
    color: var(--fpc-accent);
    border-color: var(--fpc-accent);
    text-shadow: var(--fpc-glow);
  }

  .chip.active .dot {
    background: var(--fpc-accent);
    box-shadow: 0 0 6px var(--fpc-accent);
    animation: fpc-pulse 1.2s ease-in-out infinite;
  }

  @keyframes fpc-pulse {
    0%, 100% { opacity: 1; }
    50% { opacity: 0.35; }
  }

  .grid {
    display: grid;
    grid-template-columns: repeat(var(--fpc-columns, 3), 1fr);
    gap: 6px;
    padding: 0 14px 14px;
    z-index: 1;
    position: relative;
  }

  .tile {
    background: var(--fpc-surface);
    border: 1px solid var(--fpc-border);
    border-radius: 8px;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    position: relative;
  }

  .tile .imgwrap {
    aspect-ratio: 16 / 10;
    position: relative;
  }

  .tile .imgwrap img {
    display: block;
    height: 100%;
    object-fit: cover;
    transition: opacity 0.4s ease;
    width: 100%;
  }

  .tile .imgwrap img.fpc-fade {
    inset: 0;
    opacity: 0;
    position: absolute;
  }

  .tile .imgwrap img.fpc-fade.fpc-shown {
    opacity: 1;
  }

  [hidden] {
    display: none !important;
  }

  .tile .stamp {
    color: var(--fpc-dim);
    font-size: 10px;
    padding: 4px 6px 5px;
    text-align: center;
    text-transform: var(--fpc-text-transform);
  }

  .tile .label {
    align-items: center;
    background: var(--fpc-badge-bg);
    border-radius: 4px;
    bottom: 5px;
    box-sizing: border-box;
    color: var(--fpc-badge-text);
    display: flex;
    font-size: 10px;
    gap: 6px;
    left: 5px;
    max-width: calc(100% - 10px);
    padding: 2px 7px;
    position: absolute;
    text-transform: var(--fpc-text-transform);
  }

  .tile .label .cam {
    color: var(--fpc-accent);
    font-weight: 700;
  }

  .tile .live {
    background: var(--fpc-accent);
    border-radius: 50%;
    height: 6px;
    width: 6px;
    animation: fpc-pulse 1.2s ease-in-out infinite;
  }

  .tile .placeholder {
    align-items: center;
    color: var(--fpc-dim);
    display: flex;
    height: 100%;
    justify-content: center;
  }

  .placeholder-icon {
    font-size: 22px;
    opacity: 0.6;
  }

  .idle {
    align-items: center;
    color: var(--fpc-dim);
    display: flex;
    flex-direction: column;
    gap: 8px;
    justify-content: center;
    padding: 28px 14px;
    text-align: center;
    z-index: 1;
  }

  .idle .icon {
    font-size: 30px;
    opacity: 0.7;
  }

  .idle .note {
    font-size: 12px;
  }

  .error {
    background: var(--fpc-surface);
    border: 1px solid var(--fpc-accent-2);
    border-radius: 8px;
    color: var(--fpc-text);
    font-size: 13px;
    margin: 0 14px 14px;
    padding: 10px 14px;
    z-index: 1;
  }

  .hal-eye {
    background: radial-gradient(circle at 35% 35%, #ff6b6b, #b30000 70%);
    border-radius: 50%;
    box-shadow: 0 0 12px rgba(255, 43, 43, 0.8);
    height: 18px;
    width: 18px;
  }

  .debug {
    color: var(--fpc-dim);
    font-size: 11px;
    padding: 0 14px 12px;
    position: relative;
    z-index: 1;
  }

  .flux {
    inset: 0;
    pointer-events: none;
    position: absolute;
    z-index: 0;
  }

  .flux .arm {
    animation: fpc-fluxflash 1.8s linear infinite;
    background: linear-gradient(
      180deg,
      #ff3b30 0%,
      #ff9500 40%,
      #ffd60a 70%,
      rgba(255, 214, 10, 0) 100%
    );
    border-radius: 10px;
    box-shadow:
      0 0 18px 6px rgba(255, 90, 0, 0.5),
      inset 0 0 6px rgba(255, 255, 255, 0.45);
    height: 44%;
    left: calc(50% - 7px);
    opacity: 0.35;
    position: absolute;
    top: 50%;
    transform-origin: top center;
    width: 14px;
  }

  .flux .a1 {
    transform: rotate(0deg);
    animation-delay: 0s;
  }

  .flux .a2 {
    transform: rotate(147deg);
    animation-delay: 0.6s;
  }

  .flux .a3 {
    transform: rotate(213deg);
    animation-delay: 1.2s;
  }

  .flux .hub {
    background: radial-gradient(circle at 40% 40%, #fffbe6, #ffd60a 45%, #ff3b30 80%);
    border-radius: 50%;
    box-shadow: 0 0 26px 9px rgba(255, 140, 0, 0.75);
    height: 24px;
    left: 50%;
    position: absolute;
    top: 50%;
    transform: translate(-50%, -50%);
    width: 24px;
  }

  @keyframes fpc-fluxflash {
    0%, 100% { opacity: 0.3; }
    6% { opacity: 1; }
    32% { opacity: 0.45; }
  }
`;

const THEME_VARS = {
  default: '',
  cyberpunk: `
    :host {
      --fpc-bg: #0a0a12;
      --fpc-surface: #12121f;
      --fpc-border: rgba(255, 46, 196, 0.45);
      --fpc-text: #eaf6ff;
      --fpc-dim: #5d6b8c;
      --fpc-accent: #00f0ff;
      --fpc-accent-2: #ff2ec4;
      --fpc-badge-bg: rgba(0, 240, 255, 0.12);
      --fpc-badge-text: #eaf6ff;
      --fpc-font: 'Share Tech Mono', 'Segoe UI', sans-serif;
      --fpc-radius: 4px;
      --fpc-glow: 0 0 8px rgba(0, 240, 255, 0.75);
      --fpc-font-weight: 600;
      --fpc-text-transform: uppercase;
      --fpc-letter-spacing: 0.08em;
    }
    ha-card { box-shadow: inset 0 0 24px rgba(255, 46, 196, 0.12); }
  `,
  lcars: `
    :host {
      --fpc-bg: #000000;
      --fpc-surface: #181818;
      --fpc-border: #ff9900;
      --fpc-text: #ffcc99;
      --fpc-dim: #cc7a33;
      --fpc-accent: #ff9900;
      --fpc-accent-2: #99ccff;
      --fpc-badge-bg: rgba(255, 153, 0, 0.85);
      --fpc-badge-text: #000000;
      --fpc-font: 'Antonio', 'Arial Narrow', sans-serif;
      --fpc-radius: 28px 6px 28px 6px;
      --fpc-glow: none;
      --fpc-font-weight: 700;
      --fpc-text-transform: uppercase;
      --fpc-letter-spacing: 0.12em;
    }
    ha-card { border: none; padding: 4px; box-sizing: border-box; }
    header {
      background: var(--fpc-accent);
      border-radius: 24px 0 0 0;
      color: #000;
      margin-bottom: 8px;
      padding: 8px 16px;
    }
    header .title { color: #000; text-shadow: none; }
    header .clear-btn { border-color: rgba(0, 0, 0, 0.4); color: rgba(0, 0, 0, 0.6); }
    header .clear-btn:hover { color: #000; border-color: #000; }
    .status { padding-bottom: 10px; }
  `,
  pipboy: `
    :host {
      --fpc-bg: #0a0f0a;
      --fpc-surface: #101a11;
      --fpc-border: #1f5c33;
      --fpc-text: #2bd97e;
      --fpc-dim: #1a7a45;
      --fpc-accent: #2bd97e;
      --fpc-accent-2: #a9ffcb;
      --fpc-badge-bg: rgba(0, 18, 5, 0.8);
      --fpc-badge-text: #2bd97e;
      --fpc-font: 'VT323', 'Courier New', monospace;
      --fpc-radius: 6px;
      --fpc-glow: 0 0 6px rgba(43, 217, 126, 0.7);
      --fpc-font-weight: 400;
      --fpc-text-transform: uppercase;
      --fpc-letter-spacing: 0.06em;
    }
    ha-card { box-shadow: inset 0 0 40px rgba(0, 0, 0, 0.6); }
  `,
  pipboy_amber: `
    :host {
      --fpc-bg: #16130b;
      --fpc-surface: #1f1a0e;
      --fpc-border: #8a6d1f;
      --fpc-text: #ffb000;
      --fpc-dim: #a67c1a;
      --fpc-accent: #ffb000;
      --fpc-accent-2: #ffd166;
      --fpc-badge-bg: rgba(0, 0, 0, 0.75);
      --fpc-badge-text: #ffb000;
      --fpc-font: 'VT323', 'Courier New', monospace;
      --fpc-radius: 6px;
      --fpc-glow: 0 0 6px rgba(255, 176, 0, 0.7);
      --fpc-font-weight: 400;
      --fpc-text-transform: uppercase;
      --fpc-letter-spacing: 0.06em;
    }
    ha-card { box-shadow: inset 0 0 40px rgba(0, 0, 0, 0.6); }
  `,
  matrix: `
    :host {
      --fpc-bg: #000000;
      --fpc-surface: #030a03;
      --fpc-border: rgba(0, 255, 65, 0.4);
      --fpc-text: #00ff41;
      --fpc-dim: #008f1f;
      --fpc-accent: #00ff41;
      --fpc-accent-2: #aaffbb;
      --fpc-badge-bg: rgba(0, 20, 0, 0.85);
      --fpc-badge-text: #00ff41;
      --fpc-font: 'Share Tech Mono', 'Courier New', monospace;
      --fpc-radius: 0px;
      --fpc-glow: 0 0 7px rgba(0, 255, 65, 0.8);
      --fpc-font-weight: 400;
      --fpc-text-transform: uppercase;
      --fpc-letter-spacing: 0.08em;
    }
    ha-card { box-shadow: inset 0 0 30px rgba(0, 255, 65, 0.08); }
  `,
  tron: `
    :host {
      --fpc-bg: linear-gradient(180deg, #04070f 0%, #0a1428 100%);
      --fpc-surface: rgba(63, 185, 255, 0.06);
      --fpc-border: rgba(63, 185, 255, 0.55);
      --fpc-text: #cfeaff;
      --fpc-dim: #4d7ba6;
      --fpc-accent: #6ee0ff;
      --fpc-accent-2: #ffb84d;
      --fpc-badge-bg: rgba(4, 12, 24, 0.85);
      --fpc-badge-text: #cfeaff;
      --fpc-font: 'Orbitron', 'Segoe UI', sans-serif;
      --fpc-radius: 4px;
      --fpc-glow: 0 0 9px rgba(110, 224, 255, 0.8);
      --fpc-font-weight: 600;
      --fpc-text-transform: uppercase;
      --fpc-letter-spacing: 0.14em;
    }
    ha-card { border-width: 1px; box-shadow: inset 0 0 22px rgba(63, 185, 255, 0.12); }
  `,
  nostromo: `
    :host {
      --fpc-bg: #050d05;
      --fpc-surface: #081408;
      --fpc-border: #2f6b3f;
      --fpc-text: #9effc4;
      --fpc-dim: #4d8a63;
      --fpc-accent: #9effc4;
      --fpc-accent-2: #ffd166;
      --fpc-badge-bg: rgba(0, 0, 0, 0.8);
      --fpc-badge-text: #9effc4;
      --fpc-font: 'Courier New', monospace;
      --fpc-radius: 2px;
      --fpc-glow: 0 0 5px rgba(158, 255, 196, 0.6);
      --fpc-font-weight: 700;
      --fpc-text-transform: uppercase;
      --fpc-letter-spacing: 0.1em;
    }
    ha-card { border-width: 2px; box-shadow: inset 0 0 34px rgba(0, 0, 0, 0.7); }
  `,
  synthwave: `
    :host {
      --fpc-bg: linear-gradient(180deg, #1a0b2e 0%, #0d0518 100%);
      --fpc-surface: rgba(255, 110, 199, 0.07);
      --fpc-border: rgba(255, 110, 199, 0.5);
      --fpc-text: #f5e9ff;
      --fpc-dim: #9b7bb8;
      --fpc-accent: #ff6ec7;
      --fpc-accent-2: #ffb86b;
      --fpc-badge-bg: rgba(26, 11, 46, 0.85);
      --fpc-badge-text: #f5e9ff;
      --fpc-font: 'Orbitron', 'Segoe UI', sans-serif;
      --fpc-radius: 10px;
      --fpc-glow: 0 0 9px rgba(255, 110, 199, 0.8);
      --fpc-font-weight: 600;
      --fpc-text-transform: uppercase;
      --fpc-letter-spacing: 0.1em;
    }
    ha-card { border-width: 1px; box-shadow: inset 0 0 26px rgba(255, 110, 199, 0.12); }
  `,
  hal9000: `
    :host {
      --fpc-bg: #161616;
      --fpc-surface: #1f1f1f;
      --fpc-border: #333333;
      --fpc-text: #d9d9d9;
      --fpc-dim: #8a8a8a;
      --fpc-accent: #ff2b2b;
      --fpc-accent-2: #ff2b2b;
      --fpc-badge-bg: rgba(0, 0, 0, 0.78);
      --fpc-badge-text: #d9d9d9;
      --fpc-font: 'Eurostile', 'Segoe UI', sans-serif;
      --fpc-radius: 14px;
      --fpc-glow: 0 0 10px rgba(255, 43, 43, 0.7);
      --fpc-font-weight: 500;
      --fpc-text-transform: uppercase;
      --fpc-letter-spacing: 0.16em;
    }
  `,
  back_to_the_future: `
    :host {
      --fpc-bg: linear-gradient(180deg, #191b1f 0%, #101114 100%);
      --fpc-surface: #1d2026;
      --fpc-border: rgba(143, 152, 163, 0.65);
      --fpc-text: #e8f4ff;
      --fpc-dim: #7d8a99;
      --fpc-accent: #ff9500;
      --fpc-accent-2: #ffd60a;
      --fpc-badge-bg: rgba(16, 17, 20, 0.85);
      --fpc-badge-text: #ffd60a;
      --fpc-font: 'Eurostile', 'Segoe UI', sans-serif;
      --fpc-radius: 14px;
      --fpc-glow: 0 0 9px rgba(255, 149, 0, 0.8);
      --fpc-font-weight: 600;
      --fpc-text-transform: uppercase;
      --fpc-letter-spacing: 0.12em;
    }
    ha-card {
      box-shadow:
        inset 0 0 0 2px rgba(143, 152, 163, 0.35),
        inset 0 0 34px rgba(255, 120, 0, 0.07),
        0 0 18px rgba(255, 120, 0, 0.15);
    }
  `,
};

const DECORATIONS = {
  default: [],
  cyberpunk: [],
  lcars: [],
  pipboy: ['fpc-crt'],
  pipboy_amber: ['fpc-crt'],
  matrix: ['fpc-crt', 'fpc-rain'],
  tron: ['fpc-grid-bg'],
  nostromo: ['fpc-crt'],
  synthwave: ['fpc-sunset'],
  hal9000: [],
  back_to_the_future: ['fpc-flux'],
};

class FrigatePopupCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._config = { ...DEFAULT_CONFIG };
    this._hass = null;
    this._unsubEvents = null;
    this._subscribing = false;
    this._subscribeError = null;

    this._images = [];
    this._imageUrls = new Map();
    this._activeEvents = new Map();
    this._holdTimer = null;
    this._fetchTokens = new Map();
    this._unmatchedCameras = new Set();
    this._eventCount = 0;
    this._lastEvent = null;
    this._lastWidth = 0;
    this._resizeObserver = null;

    this._renderScheduled = false;
  }

  static getConfigElement() {
    return document.createElement(EDITOR_TAG);
  }

  static getStubConfig(hass) {
    const cameras = [];
    if (hass && hass.states) {
      for (const entityId of Object.keys(hass.states)) {
        const match = entityId.match(/^binary_sensor\.(.+)_person_occupancy$/);
        if (match && cameras.length < 4) cameras.push(match[1]);
      }
    }
    return { ...DEFAULT_CONFIG, cameras };
  }

  setConfig(config) {
    if (!config || typeof config !== 'object') {
      throw new Error('Invalid configuration');
    }
    const cameras = parseList(config.cameras);
    if (config.cameras !== undefined && cameras.length === 0) {
      throw new Error('At least one Frigate camera name is required');
    }
    const labels = parseList(config.labels);
    const num = (value, fallback, min) => {
      const parsed = Number(value);
      if (!Number.isFinite(parsed) || (min !== undefined && parsed < min)) {
        return fallback;
      }
      return Math.floor(parsed);
    };
    this._config = {
      ...DEFAULT_CONFIG,
      ...config,
      cameras,
      labels: labels.length ? labels : DEFAULT_CONFIG.labels,
      frigate_instance_id: String(config.frigate_instance_id || 'frigate').trim(),
      columns: num(config.columns, DEFAULT_CONFIG.columns, 1),
      rows: num(config.rows, DEFAULT_CONFIG.rows, 1),
      hold_seconds: num(config.hold_seconds, DEFAULT_CONFIG.hold_seconds, 0),
      theme: THEMES.some((t) => t.value === config.theme)
        ? config.theme
        : DEFAULT_CONFIG.theme,
      show_camera_names: config.show_camera_names !== false,
      show_timestamps: config.show_timestamps !== false,
      show_status: config.show_status !== false,
      title: typeof config.title === 'string' ? config.title : '',
      debug: config.debug === true,
      min_tile_width: num(config.min_tile_width, MIN_TILE_WIDTH, 80),
    };
    this._cameraLookup = new Map(
      this._config.cameras.map((cam) => [FrigatePopupCard._normalize(cam), cam])
    );

    if (this._hass && !this._unsubEvents && !this._subscribing) {
      this._subscribe();
    }
    this._scheduleRender();
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._unsubEvents && !this._subscribing) {
      this._subscribe();
    }
    this._scheduleRender();
  }

  getCardSize() {
    return Math.max(3, this._config.rows + 1);
  }

  getGridOptions() {
    return { rows: 'auto', columns: 'full' };
  }

  disconnectedCallback() {
    this._unsubscribe();
    if (this._resizeObserver) {
      this._resizeObserver.disconnect();
      this._resizeObserver = null;
    }
    if (this._holdTimer) {
      clearTimeout(this._holdTimer);
      this._holdTimer = null;
    }
  }

  connectedCallback() {
    if (this._hass && !this._unsubEvents && !this._subscribing) {
      this._subscribe();
    }
    if (typeof ResizeObserver !== 'undefined' && !this._resizeObserver) {
      this._resizeObserver = new ResizeObserver(() => {
        if (this.offsetWidth !== this._lastWidth) {
          this._lastWidth = this.offsetWidth;
          this._scheduleRender();
        }
      });
      this._resizeObserver.observe(this);
    }
    this._scheduleRender();
  }

  async _subscribe() {
    if (!this._hass || !this._hass.connection || this._subscribing || this._unsubEvents) {
      return;
    }
    this._subscribing = true;
    this._subscribeError = null;
    try {
      this._unsubEvents = await this._hass.connection.subscribeMessage(
        (msg) => this._handleEventPayload(msg),
        {
          type: 'frigate/events/subscribe',
          instance_id: this._config.frigate_instance_id,
        }
      );
    } catch (err) {
      this._unsubEvents = null;
      this._subscribeError =
        'Could not subscribe to Frigate events. Check that the Frigate ' +
        'integration (v5.0+) is loaded and that "Frigate instance ID" ' +
        'matches your Frigate MQTT client_id (default: frigate).';
    }
    this._subscribing = false;
    this._scheduleRender();
  }

  async _unsubscribe() {
    if (this._unsubEvents) {
      const unsub = this._unsubEvents;
      this._unsubEvents = null;
      try {
        await unsub();
      } catch (err) {
        this._unsubEvents = null;
      }
    }
  }

  static _normalize(name) {
    return String(name || '')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '');
  }

  _handleEventPayload(payload) {
    let data = payload;
    if (typeof payload === 'string') {
      try {
        data = JSON.parse(payload);
      } catch (err) {
        return;
      }
    }
    if (!data || typeof data !== 'object') {
      return;
    }
    this._eventCount += 1;
    const info = data.after || data.before || {};
    this._lastEvent = {
      type: data.type || '(none)',
      camera: info.camera || '(none)',
      label: info.label || '(none)',
    };
    if (this._config.debug) {
      console.log('frigate-popup-card debug event:', data);
    }
    this._scheduleRender();
    const type = data.type;
    const event = type === 'end' && data.before ? data.before : data.after;
    if (!event || !event.id || !event.camera) {
      return;
    }
    const cameraKey = FrigatePopupCard._normalize(event.camera);
    const knownCamera = this._cameraLookup.get(cameraKey);
    if (this._cameraLookup.size && !knownCamera) {
      if (!this._unmatchedCameras.has(event.camera)) {
        this._unmatchedCameras.add(event.camera);
        console.warn(
          `frigate-popup-card: received a Frigate event from camera "${event.camera}" ` +
            `(label "${event.label}") which is not in the configured cameras ` +
            `[${[...this._cameraLookup.values()].join(', ')}]. ` +
            'Update the card configuration with this exact camera name to show its snapshots.'
        );
        this._scheduleRender();
      }
      return;
    }
    const labels = new Set(this._config.labels);
    if (labels.size && !labels.has(event.label)) {
      return;
    }

    this._unmatchedCameras.delete(event.camera);

    if (type === 'new') {
      this._onDetectionStart(event);
    } else if (type === 'update') {
      if (event.end_time != null && this._activeEvents.has(event.id)) {
        this._onDetectionEnd(event);
      } else {
        this._refreshImage(event);
      }
    } else if (type === 'end') {
      this._onDetectionEnd(event);
    }
  }

  _onDetectionStart(event) {
    this._activeEvents.set(event.id, event.camera);
    if (this._holdTimer) {
      clearTimeout(this._holdTimer);
      this._holdTimer = null;
    }
    this._addImage(event);
  }

  _onDetectionEnd(event) {
    this._activeEvents.delete(event.id);
    this._refreshImage(event);
    this._maybeStartHold();
  }

  _maybeStartHold() {
    if (this._holdTimer || this._activeEvents.size > 0 || this._images.length === 0) {
      return;
    }
    if (this._config.hold_seconds === 0) {
      this._scheduleRender();
      return;
    }
    this._holdTimer = setTimeout(() => {
      this._holdTimer = null;
      this._clearGallery();
    }, this._config.hold_seconds * 1000);
    this._scheduleRender();
  }

  _clearGallery() {
    for (const image of this._images) {
      const url = this._imageUrls.get(image.id);
      if (url) {
        URL.revokeObjectURL(url);
        this._imageUrls.delete(image.id);
      }
      const token = this._fetchTokens.get(image.id);
      if (token) {
        token.cancelled = true;
        this._fetchTokens.delete(image.id);
      }
    }
    this._images = [];
    this._scheduleRender();
  }

  _addImage(event) {
    const existing = this._images.find((img) => img.id === event.id);
    if (existing) {
      existing.camera = event.camera;
      existing.startTime = event.start_time;
      existing.active = true;
      this._scheduleRender();
      return;
    }

    const capacity = this._config.columns * this._config.rows;
    const image = {
      id: event.id,
      camera: event.camera,
      startTime: event.start_time,
      active: true,
      url: null,
      failed: false,
    };
    this._images.unshift(image);
    while (this._images.length > capacity) {
      const removed = this._images.pop();
      const url = this._imageUrls.get(removed.id);
      if (url) {
        URL.revokeObjectURL(url);
        this._imageUrls.delete(removed.id);
      }
      const token = this._fetchTokens.get(removed.id);
      if (token) {
        token.cancelled = true;
        this._fetchTokens.delete(removed.id);
      }
    }
    this._scheduleRender();
    this._loadThumbnail(image);
  }

  _refreshImage(event) {
    const image = this._images.find((img) => img.id === event.id);
    if (!image) {
      return;
    }
    image.active = false;
    this._loadThumbnail(image);
  }

  _thumbnailEndpoint(eventId) {
    const instance = encodeURIComponent(this._config.frigate_instance_id);
    return `/api/frigate/${instance}/thumbnail/${encodeURIComponent(eventId)}`;
  }

  async _loadThumbnail(image) {
    const priorToken = this._fetchTokens.get(image.id);
    if (priorToken) {
      priorToken.cancelled = true;
    }
    const token = { cancelled: false };
    this._fetchTokens.set(image.id, token);

    const endpoint = this._thumbnailEndpoint(image.id);
    try {
      const response = await this._hass.fetchWithAuth(endpoint);
      if (token.cancelled) {
        return;
      }
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const blob = await response.blob();
      if (token.cancelled) {
        return;
      }
      const oldUrl = this._imageUrls.get(image.id);
      const url = URL.createObjectURL(blob);
      this._imageUrls.set(image.id, url);
      image.url = url;
      image.failed = false;
      if (oldUrl) {
        URL.revokeObjectURL(oldUrl);
      }
    } catch (err) {
      if (!token.cancelled && !this._imageUrls.has(image.id)) {
        image.failed = true;
      }
    }
    if (!token.cancelled) {
      this._fetchTokens.delete(image.id);
      this._scheduleRender();
    }
  }

  _formatTime(timestamp) {
    if (timestamp == null || !this._hass) {
      return '';
    }
    try {
      const locale = (this._hass.locale && this._hass.locale.language) || undefined;
      return new Date(timestamp * 1000).toLocaleTimeString(locale, {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
    } catch (err) {
      return '';
    }
  }

  _cameraActive(camera) {
    const key = FrigatePopupCard._normalize(camera);
    for (const cam of this._activeEvents.values()) {
      if (FrigatePopupCard._normalize(cam) === key) {
        return true;
      }
    }
    return false;
  }

  _scheduleRender() {
    if (this._renderScheduled || !this.isConnected) {
      return;
    }
    this._renderScheduled = true;
    requestAnimationFrame(() => {
      this._renderScheduled = false;
      this._render();
    });
  }

  _render() {
    this._ensureSkeleton();
    const theme = this._skeletonTheme;

    const capacity = this._config.columns * this._config.rows;
    const shown = this._images.slice(0, capacity);
    let cols = Math.max(1, Math.min(this._config.columns, shown.length || 1));
    const width = this.offsetWidth;
    if (width > 80) {
      const minTile = Math.max(80, this._config.min_tile_width || MIN_TILE_WIDTH);
      const maxCols = Math.max(
        1,
        Math.floor((width - 28 + 6) / (minTile + 6))
      );
      cols = Math.min(cols, maxCols);
    }

    const headerParts = [];
    if (theme === 'hal9000') {
      headerParts.push('<div class="hal-eye"></div>');
    }
    const titleText = this._config.title || 'Frigate Detections';
    headerParts.push(`<div class="title">${this._escape(titleText)}</div>`);
    if (shown.length > 0) {
      headerParts.push(
        '<button class="clear-btn" type="button" data-action="clear">Clear</button>'
      );
    }
    this._header.innerHTML = headerParts.join('');
    const clearBtn = this._header.querySelector('[data-action="clear"]');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        if (this._holdTimer) {
          clearTimeout(this._holdTimer);
          this._holdTimer = null;
        }
        this._clearGallery();
      });
    }

    if (this._config.show_status && this._config.cameras.length > 0) {
      this._status.hidden = false;
      this._status.innerHTML = this._config.cameras
        .map((cam) => {
          const active = this._cameraActive(cam);
          return `<span class="chip${active ? ' active' : ''}"><span class="dot"></span>${this._escape(prettify(cam))}</span>`;
        })
        .join('');
    } else {
      this._status.hidden = true;
      this._status.innerHTML = '';
    }

    const holding = this._holdTimer != null && this._images.length > 0;
    if (this._config.cameras.length === 0) {
      this._grid.hidden = true;
      this._error.hidden = true;
      this._idle.hidden = false;
      this._idle.innerHTML =
        '<span class="icon">&#128247;</span><span class="note">No cameras configured. Edit this card to add Frigate camera names.</span>';
    } else if (this._subscribeError) {
      this._grid.hidden = true;
      this._idle.hidden = true;
      this._error.hidden = false;
      this._error.innerHTML = this._escape(this._subscribeError);
    } else if (shown.length === 0) {
      this._error.hidden = true;
      this._updateGrid([], cols);
      this._idle.hidden = false;
      const unmatched = [...this._unmatchedCameras];
      const mismatchNote =
        unmatched.length > 0
          ? `<span class="note">Receiving events from: <b>${unmatched
              .map((cam) => this._escape(cam))
              .join(', ')}</b>.<br>Edit this card and set "Frigate cameras" to those exact names.</span>`
          : '';
      this._idle.innerHTML = `<span class="icon">${holding ? '&#9209;' : '&#128100;'}</span><span class="note">${holding ? 'Holding last detections...' : 'Waiting for person detection...'}</span>${mismatchNote}`;
    } else {
      this._idle.hidden = true;
      this._error.hidden = true;
      this._updateGrid(shown, cols);
    }

    if (this._config.debug) {
      this._debugEl.hidden = false;
      this._debugEl.innerHTML = `Debug v${CARD_VERSION}: ${this._eventCount} event(s) received${this._lastEvent ? ` &middot; last: type=${this._escape(this._lastEvent.type)} camera=${this._escape(this._lastEvent.camera)} label=${this._escape(this._lastEvent.label)}` : ' &middot; none yet'}`;
    } else {
      this._debugEl.hidden = true;
    }
  }

  _ensureSkeleton() {
    const theme = this._config.theme;
    if (this._grid && this._skeletonTheme === theme && this.shadowRoot.contains(this._grid)) {
      return;
    }
    const decor = (DECORATIONS[theme] || []).join(' ');
    const flux =
      theme === 'back_to_the_future'
        ? '<div class="flux" aria-hidden="true"><span class="arm a1"></span><span class="arm a2"></span><span class="arm a3"></span><span class="hub"></span></div>'
        : '';
    this.shadowRoot.innerHTML = `
      <style>${STYLES}${THEME_VARS[theme] || ''}</style>
      <ha-card class="${decor}">
        <div class="frame">
          ${flux}
          <header></header>
          <div class="status" hidden></div>
          <div class="grid" hidden></div>
          <div class="idle" hidden></div>
          <div class="error" hidden></div>
          <div class="debug" hidden></div>
        </div>
      </ha-card>
    `;
    this._skeletonTheme = theme;
    this._header = this.shadowRoot.querySelector('header');
    this._status = this.shadowRoot.querySelector('.status');
    this._grid = this.shadowRoot.querySelector('.grid');
    this._idle = this.shadowRoot.querySelector('.idle');
    this._error = this.shadowRoot.querySelector('.error');
    this._debugEl = this.shadowRoot.querySelector('.debug');
  }

  _updateGrid(shown, cols) {
    const grid = this._grid;
    if (!shown.length) {
      for (const el of [...grid.children]) {
        if (el.dataset.fading) continue;
        el.dataset.fading = '1';
        if (el.animate) {
          el.animate(
            [{ opacity: 1 }, { opacity: 0, transform: 'scale(0.94)' }],
            { duration: 240, easing: 'ease' }
          ).onfinish = () => el.remove();
        } else {
          el.remove();
        }
      }
      setTimeout(() => {
        if (![...grid.children].some((el) => !el.dataset.fading)) {
          grid.hidden = true;
        }
      }, 280);
      return;
    }
    grid.hidden = false;
    grid.style.setProperty('--fpc-columns', cols);

    const live = [...grid.children].filter((el) => !el.dataset.fading);
    const rects = new Map();
    for (const el of live) {
      rects.set(el.dataset.id, el.getBoundingClientRect());
    }
    const byId = new Map(live.map((el) => [el.dataset.id, el]));

    const pairs = [];
    let index = 0;
    for (const image of shown) {
      let tile = byId.get(image.id);
      const isNew = !tile;
      if (isNew) {
        tile = this._buildTileElement(image);
      } else {
        byId.delete(image.id);
      }
      grid.insertBefore(tile, grid.children[index] || null);
      if (isNew && tile.animate) {
        tile.animate(
          [
            { opacity: 0, transform: 'translateX(-24px) scale(0.95)' },
            { opacity: 1, transform: 'translateX(0) scale(1)' },
          ],
          { duration: 300, easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)' }
        );
      }
      index += 1;
      pairs.push([tile, image]);
    }

    for (const [tile, image] of pairs) {
      this._updateTileElement(tile, image);
    }

    for (const el of byId.values()) {
      el.dataset.fading = '1';
      if (el.animate) {
        el.animate(
          [{ opacity: 1 }, { opacity: 0, transform: 'scale(0.94)' }],
          { duration: 240, easing: 'ease' }
        ).onfinish = () => el.remove();
      } else {
        el.remove();
      }
    }

    for (const el of grid.children) {
      if (el.dataset.fading) continue;
      const old = rects.get(el.dataset.id);
      if (!old || !el.animate) continue;
      const now = el.getBoundingClientRect();
      const dx = old.left - now.left;
      const dy = old.top - now.top;
      if (dx || dy) {
        el.animate(
          [
            { transform: `translate(${dx}px, ${dy}px)` },
            { transform: 'translate(0, 0)' },
          ],
          { duration: 320, easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)' }
        );
      }
    }
  }

  _buildTileElement(image) {
    const tile = document.createElement('div');
    tile.className = 'tile';
    tile.dataset.id = image.id;
    const imgwrap = document.createElement('div');
    imgwrap.className = 'imgwrap';
    imgwrap.innerHTML =
      '<div class="placeholder"><span class="placeholder-icon">&#9203;</span></div>';
    tile.appendChild(imgwrap);
    return tile;
  }

  _updateTileElement(tile, image) {
    const imgwrap = tile.querySelector('.imgwrap');
    const url = this._imageUrls.get(image.id) || image.url;
    const current = imgwrap.querySelector('img');
    if (url && (!current || current.getAttribute('src') !== url)) {
      const img = document.createElement('img');
      img.src = url;
      img.alt = 'Person detected';
      img.classList.add('fpc-fade');
      img.addEventListener('load', () => {
        img.classList.add('fpc-shown');
        setTimeout(() => {
          if (!img.isConnected) return;
          for (const el of imgwrap.querySelectorAll('img')) {
            if (el !== img && !el.classList.contains('fpc-fade')) {
              el.remove();
            }
          }
          img.classList.remove('fpc-fade');
        }, 420);
      });
      imgwrap.insertBefore(img, imgwrap.firstChild);
      const placeholder = imgwrap.querySelector('.placeholder');
      if (placeholder) {
        placeholder.remove();
      }
    }

    const cam = this._config.show_camera_names ? prettify(image.camera) : '';
    let label = imgwrap.querySelector('.label');
    const liveHtml = image.active ? '<span class="live"></span>' : '';
    const labelHtml = cam
      ? `${liveHtml}<span class="cam">${this._escape(cam)}</span>`
      : liveHtml;
    if (labelHtml) {
      if (!label) {
        label = document.createElement('div');
        label.className = 'label';
        imgwrap.appendChild(label);
      }
      label.innerHTML = labelHtml;
    } else if (label) {
      label.remove();
    }

    const time = this._config.show_timestamps
      ? this._formatTime(image.startTime)
      : '';
    let stamp = tile.querySelector('.stamp');
    if (time) {
      if (!stamp) {
        stamp = document.createElement('div');
        stamp.className = 'stamp';
        tile.appendChild(stamp);
      }
      if (stamp.textContent !== time) {
        stamp.textContent = time;
      }
    } else if (stamp) {
      stamp.remove();
    }
  }

  _escape(text) {
    return String(text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
}

const EDITOR_SCHEMA_HINT = 'Frigate camera names as configured in Frigate (e.g. front_door).';

class FrigatePopupCardEditor extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._config = null;
    this._hass = null;
    this._built = false;
    this._lastHint = '';
  }

  setConfig(config) {
    this._config = { ...config };
    if (this._built) {
      this._syncValues();
    } else {
      this._render();
    }
  }

  set hass(hass) {
    this._hass = hass;
    this._render();
  }

  connectedCallback() {
    this._render();
  }

  _discoveredCameras() {
    if (!this._hass || !this._hass.states) {
      return [];
    }
    const found = new Set();
    for (const entityId of Object.keys(this._hass.states)) {
      const match = entityId.match(/^binary_sensor\.(.+)_person_occupancy$/);
      if (match) {
        found.add(match[1]);
      }
    }
    return [...found].sort();
  }

  _value(name) {
    const config = this._config || {};
    if (name === 'cameras') {
      return parseList(config.cameras).join(', ');
    }
    if (name === 'cameras_extra') {
      const known = new Set(
        this._discoveredCameras().map((cam) => FrigatePopupCard._normalize(cam))
      );
      return parseList(config.cameras)
        .filter((cam) => !known.has(FrigatePopupCard._normalize(cam)))
        .join(', ');
    }
    if (name === 'labels') {
      return parseList(config.labels).join(', ') || 'person';
    }
    if (config[name] === undefined) {
      return DEFAULT_CONFIG[name];
    }
    return config[name];
  }

  _update(name, value) {
    if (!this._config) {
      return;
    }
    const next = { ...this._config };
    if (name === 'cameras') {
      next.cameras = parseList(value);
    } else if (name === 'labels') {
      next.labels = parseList(value);
    } else if (name === 'columns' || name === 'rows' || name === 'hold_seconds') {
      const parsed = Number(value);
      next[name] = Number.isFinite(parsed) && parsed >= (name === 'hold_seconds' ? 0 : 1)
        ? Math.floor(parsed)
        : DEFAULT_CONFIG[name];
    } else {
      next[name] = value;
    }
    if (name === 'theme' && !THEMES.some((t) => t.value === value)) {
      next.theme = 'default';
    }
    this._config = next;
    this._dispatch();
  }

  _dispatch() {
    const event = new CustomEvent('config-changed', {
      bubbles: true,
      composed: true,
      detail: { config: this._config },
    });
    this.dispatchEvent(event);
  }

  _toggleCamera(cam, checked) {
    if (!this._config) {
      return;
    }
    const next = { ...this._config };
    const current = parseList(next.cameras);
    const matches = (c) =>
      FrigatePopupCard._normalize(c) === FrigatePopupCard._normalize(cam);
    next.cameras = checked
      ? current.some(matches)
        ? current
        : [...current, cam]
      : current.filter((c) => !matches(c));
    this._config = next;
    this._dispatch();
  }

  _updateCamerasFromForm(extraText) {
    if (!this._config) {
      return;
    }
    const next = { ...this._config };
    const form = this.shadowRoot.querySelector('.form');
    const checked = form
      ? [...form.querySelectorAll('input[type="checkbox"][data-camera]')]
          .filter((el) => el.checked)
          .map((el) => el.getAttribute('data-camera'))
      : [];
    const known = new Set(
      this._discoveredCameras().map((cam) => FrigatePopupCard._normalize(cam))
    );
    const extras = parseList(extraText).filter(
      (cam) => !known.has(FrigatePopupCard._normalize(cam))
    );
    const merged = [...checked];
    for (const cam of extras) {
      if (
        !merged.some(
          (m) => FrigatePopupCard._normalize(m) === FrigatePopupCard._normalize(cam)
        )
      ) {
        merged.push(cam);
      }
    }
    next.cameras = merged;
    this._config = next;
    this._dispatch();
  }

  _render() {
    const discovered = this._discoveredCameras();
    const structureKey = discovered.join('|');
    if (this._built && structureKey === this._structureKey) {
      this._syncHint();
      return;
    }
    this._structureKey = structureKey;

    if (!this._built) {
      this.shadowRoot.innerHTML = `
        <style>
          :host {
            display: block;
            font-family: var(--paper-font-body1_-_font-family, inherit);
          }
          .row {
            display: flex;
            flex-direction: column;
            gap: 4px;
            margin-bottom: 14px;
          }
          label {
            color: var(--primary-text-color, #212121);
            font-size: 12px;
            font-weight: 500;
          }
          .hint {
            color: var(--secondary-text-color, #727272);
            font-size: 11px;
            line-height: 1.4;
          }
          input, select {
            background: var(--secondary-background-color, #f5f5f5);
            border: 1px solid var(--divider-color, #e0e0e0);
            border-radius: 4px;
            box-sizing: border-box;
            color: var(--primary-text-color, #212121);
            font: inherit;
            padding: 8px;
            width: 100%;
          }
          .pair {
            display: grid;
            gap: 10px;
            grid-template-columns: 1fr 1fr;
          }
          input[type='checkbox'] {
            width: auto;
          }
          .toggle {
            align-items: center;
            display: flex;
            gap: 8px;
          }
          .checks {
            display: grid;
            gap: 4px;
            grid-template-columns: 1fr 1fr;
          }
          .check {
            align-items: center;
            display: flex;
            font-size: 13px;
            gap: 8px;
            padding: 4px 0;
          }
          .check input {
            margin: 0;
          }
        </style>
        <div class="form"></div>
      `;
    }
    this._built = true;

    const form = this.shadowRoot.querySelector('.form');
    const hint = discovered.length
      ? 'Detected from your Frigate person occupancy sensors.'
      : 'No Frigate cameras detected yet - they appear once the Frigate integration provides person occupancy sensors. Enter names manually below.';
    this._lastHint = hint;

    const selected = new Set(
      parseList(this._config && this._config.cameras).map((cam) =>
        FrigatePopupCard._normalize(cam)
      )
    );
    const cameraSection =
      discovered.length > 0
        ? `
      <div class="row">
        <label>Frigate cameras</label>
        <div class="checks">
          ${discovered
            .map(
              (cam) => `
            <label class="check" for="chk-cam-${this._escapeAttr(cam)}">
              <input type="checkbox" data-camera="${this._escapeAttr(cam)}" id="chk-cam-${this._escapeAttr(cam)}" ${selected.has(FrigatePopupCard._normalize(cam)) ? 'checked' : ''}>
              <span>${this._escapeAttr(cam)}</span>
            </label>`
            )
            .join('')}
        </div>
        <span class="hint">${hint}</span>
      </div>
      <div class="row">
        <label for="in-cameras_extra">Additional cameras not listed above (comma-separated)</label>
        <input id="in-cameras_extra" type="text" data-name="cameras_extra" value="${this._escapeAttr(this._value('cameras_extra'))}">
      </div>
    `
        : `
      <div class="row">
        <label for="in-cameras">Frigate cameras (comma-separated)</label>
        <input id="in-cameras" type="text" data-name="cameras" value="${this._escapeAttr(this._value('cameras'))}">
        <span class="hint">${hint}</span>
      </div>
    `;

    const rows = [
      { name: 'frigate_instance_id', label: 'Frigate instance ID (MQTT client_id)', type: 'text' },
      { name: 'labels', label: 'Labels to track (comma-separated)', type: 'text' },
      { name: 'columns', label: 'Columns', type: 'number', min: 1, max: 8 },
      { name: 'rows', label: 'Rows', type: 'number', min: 1, max: 8 },
      { name: 'min_tile_width', label: 'Minimum tile width (px)', type: 'number', min: 80, max: 640 },
      { name: 'hold_seconds', label: 'Hold duration after last detection (seconds)', type: 'number', min: 0, max: 3600 },
      { name: 'title', label: 'Title', type: 'text' },
    ];

    const themeOptions = THEMES.map(
      (t) => `<option value="${t.value}" ${this._value('theme') === t.value ? 'selected' : ''}>${t.label}</option>`
    ).join('');

    const toggleRow = (name, label) => `
      <div class="row toggle">
        <input type="checkbox" data-name="${name}" id="chk-${name}" ${this._value(name) ? 'checked' : ''}>
        <label for="chk-${name}">${label}</label>
      </div>
    `;

    form.innerHTML = `
      ${cameraSection}
      ${rows
        .map((row) => {
          const value = this._value(row.name);
          const extra = row.hint ? `<span class="hint">${row.hint}</span>` : '';
          if (row.type === 'number') {
            return `
              <div class="row">
                <label for="in-${row.name}">${row.label}</label>
                <input id="in-${row.name}" type="number" data-name="${row.name}" min="${row.min}" max="${row.max}" value="${value}">
                ${extra}
              </div>
            `;
          }
          return `
            <div class="row">
              <label for="in-${row.name}">${row.label}</label>
              <input id="in-${row.name}" type="text" data-name="${row.name}" value="${this._escapeAttr(String(value))}">
              ${extra}
            </div>
          `;
        })
        .join('')}
      <div class="row">
        <label for="in-theme">Theme</label>
        <select id="in-theme" data-name="theme">${themeOptions}</select>
      </div>
      <div class="pair">
        ${toggleRow('show_camera_names', 'Show camera names')}
        ${toggleRow('show_timestamps', 'Show timestamps')}
      </div>
      <div class="pair">
        ${toggleRow('show_status', 'Show camera status chips')}
        ${toggleRow('debug', 'Show debug info (troubleshooting)')}
      </div>
    `;

    for (const el of form.querySelectorAll('input, select')) {
      const cam = el.getAttribute('data-camera');
      if (cam) {
        el.addEventListener('change', () => {
          this._toggleCamera(cam, el.checked);
        });
        continue;
      }
      const name = el.getAttribute('data-name');
      if (name === 'cameras_extra') {
        el.addEventListener('input', () => {
          this._updateCamerasFromForm(el.value);
        });
        continue;
      }
      const eventName = el.type === 'checkbox' ? 'change' : 'input';
      el.addEventListener(eventName, () => {
        this._update(name, el.type === 'checkbox' ? el.checked : el.value);
      });
    }
    this._syncValues();
  }

  _syncValues() {
    if (!this._built || !this._config) {
      return;
    }
    const form = this.shadowRoot.querySelector('.form');
    if (!form) {
      return;
    }
    const selected = new Set(
      parseList(this._config.cameras).map((cam) =>
        FrigatePopupCard._normalize(cam)
      )
    );
    for (const el of form.querySelectorAll('input, select')) {
      const cam = el.getAttribute('data-camera');
      if (cam) {
        el.checked = selected.has(FrigatePopupCard._normalize(cam));
        continue;
      }
      const name = el.getAttribute('data-name');
      const value = this._value(name);
      if (el.type === 'checkbox') {
        el.checked = Boolean(value);
      } else if (el.value !== String(value) && el !== this.shadowRoot.activeElement) {
        el.value = String(value);
      }
    }
  }

  _syncHint() {
    const discovered = this._discoveredCameras();
    const hint = discovered.length
      ? `${EDITOR_SCHEMA_HINT} Detected: ${discovered.join(', ')}`
      : `${EDITOR_SCHEMA_HINT} None detected yet - they appear once the Frigate integration provides person occupancy sensors.`;
    if (hint === this._lastHint) {
      return;
    }
    this._lastHint = hint;
    const form = this.shadowRoot.querySelector('.form');
    const hintEl = form && form.querySelector('.hint');
    if (hintEl) {
      hintEl.textContent = hint;
    }
  }

  _escapeAttr(text) {
    return String(text).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  }
}

customElements.define(CARD_TAG, FrigatePopupCard);
customElements.define(EDITOR_TAG, FrigatePopupCardEditor);

window.customCards = window.customCards || [];
window.customCards.push({
  type: CARD_TAG,
  name: 'Frigate Popup Card',
  preview: false,
  description:
    'Shows Frigate person-detection snapshots in a grid and holds them after the last camera stops detecting. Works great inside a Bubble Card popup.',
});

console.info(
  `%c FRIGATE-POPUP-CARD %c v${CARD_VERSION} `,
  'color: white; background: #d32f2f; font-weight: 700;',
  'color: #d32f2f; background: white; font-weight: 700;'
);
