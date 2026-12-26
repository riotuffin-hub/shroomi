
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getDatabase, ref, onValue
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";
import {
  getAuth, signInAnonymously
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

const $ = id => document.getElementById(id);
const setText = (id, value) => {
  const el = $(id);
  if (el) el.textContent = value;
};

let db = null;
let auth = null;
let telemetry = [];
let weatherChart = null;
let telemetryChart = null;
let aiChart = null;
let deviceData = null;
let pomoLeft = 1500;
let pomoTimer = null;
let alarmAt = null;
let weatherRequestId = 0;

const WEATHER_CITY_KEY = "buddyWeatherCity";
const THEME_STORAGE_KEY = "buddyCompleteTheme";

const pages = {
  overview: [
    "AI DATA DEEP / NETWORK OVERVIEW",
    "REAL-TIME DEVICE TELEMETRY & VISUAL SIMULATION"
  ],
  weather: [
    "WEATHER / ENVIRONMENT",
    "LIVE CONDITIONS, HOURLY & WEEKLY FORECASTS"
  ],
  time: [
    "TIME / PRODUCTIVITY",
    "WORLD CLOCK, ALARM & FOCUS TIMER"
  ],
  analytics: [
    "ANALYTICS / DATA STREAMS",
    "DEVICE TELEMETRY & SIMULATED ACTIVITY"
  ],
  settings: [
    "SYSTEM SETTINGS",
    "CLOUD CONNECTION & APPEARANCE"
  ]
};

/* =====================================================
   COMPLETE THEME SYSTEM
===================================================== */

const themes = {
  cosmic: {
    name: "Cosmic Purple",
    mode: "dark",
    bg: "#080810",
    panel: "#11111B",
    panel2: "#171522",
    line: "#302D43",
    muted: "#858198",
    fg: "#F3F0FF",
    blue: "#568DFF",
    purple: "#B45CFF",
    pink: "#F05BDC",
    cyan: "#65D9FF",
    accent: "#B45CFF",
    accent2: "#65D9FF",
    visual1: "#281044",
    visual2: "#100D20",
    glow: "180,92,255"
  },

  ocean: {
    name: "Ocean Blue",
    mode: "dark",
    bg: "#091522",
    panel: "#101E2D",
    panel2: "#172A3D",
    line: "#29445B",
    muted: "#8CA6BC",
    fg: "#EAF6FF",
    blue: "#399BFF",
    purple: "#58A9FF",
    pink: "#52C5E8",
    cyan: "#65E5FF",
    accent: "#399BFF",
    accent2: "#65E5FF",
    visual1: "#103B60",
    visual2: "#091522",
    glow: "57,155,255"
  },

  emerald: {
    name: "Emerald Green",
    mode: "dark",
    bg: "#0C1917",
    panel: "#11231E",
    panel2: "#193029",
    line: "#2B4D40",
    muted: "#91AFA1",
    fg: "#E9FFF3",
    blue: "#4BB9A0",
    purple: "#25B77A",
    pink: "#63D6A0",
    cyan: "#8BE9C2",
    accent: "#25B77A",
    accent2: "#8BE9C2",
    visual1: "#14533B",
    visual2: "#0C1917",
    glow: "37,183,122"
  },

  lavender: {
    name: "Lavender",
    mode: "light",
    bg: "#F3EEFF",
    panel: "#FFFFFF",
    panel2: "#F9F6FF",
    line: "#DED3F1",
    muted: "#827397",
    fg: "#35234F",
    blue: "#6B8FE8",
    purple: "#8650D8",
    pink: "#C16ACB",
    cyan: "#60AFC9",
    accent: "#A477E8",
    accent2: "#C16ACB",
    visual1: "#E3D4FF",
    visual2: "#F5F0FF",
    glow: "164,119,232"
  },

  sky: {
    name: "Sky Blue",
    mode: "light",
    bg: "#EAF6FF",
    panel: "#FFFFFF",
    panel2: "#F3FAFF",
    line: "#C8DFEF",
    muted: "#68859D",
    fg: "#193B58",
    blue: "#2689D8",
    purple: "#399DEB",
    pink: "#65B9E9",
    cyan: "#38BFD0",
    accent: "#399DEB",
    accent2: "#38BFD0",
    visual1: "#C4E7FF",
    visual2: "#EDF8FF",
    glow: "57,157,235"
  },

  sunrise: {
    name: "Sunrise",
    mode: "light",
    bg: "#FFF2E8",
    panel: "#FFFFFF",
    panel2: "#FFF8F2",
    line: "#F0D8C4",
    muted: "#92755F",
    fg: "#573B26",
    blue: "#C58A4B",
    purple: "#E9A34D",
    pink: "#E68B75",
    cyan: "#D6A96D",
    accent: "#E9A34D",
    accent2: "#E68B75",
    visual1: "#FFE0BB",
    visual2: "#FFF5EA",
    glow: "233,163,77"
  }
};

let activeTheme = "cosmic";
let customColor = null;
let currentPalette = themes.cosmic;

function hexToRgb(hex) {
  const value = hex.replace("#", "");
  return {
    r: parseInt(value.substring(0, 2), 16),
    g: parseInt(value.substring(2, 4), 16),
    b: parseInt(value.substring(4, 6), 16)
  };
}

function rgbToHex(r, g, b) {
  return "#" + [r, g, b].map(v =>
    Math.max(0, Math.min(255, Math.round(v)))
      .toString(16).padStart(2, "0")
  ).join("");
}

function rgbToHsl(r, g, b) {
  r /= 255;
  g /= 255;
  b /= 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);

    switch (max) {
      case r: h = (g - b) / d + (g < b ? 6 : 0); break;
      case g: h = (b - r) / d + 2; break;
      case b: h = (r - g) / d + 4; break;
    }

    h /= 6;
  }

  return { h: h * 360, s: s * 100, l: l * 100 };
}

function hslToHex(h, s, l) {
  h = ((h % 360) + 360) % 360;
  s /= 100;
  l /= 100;

  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs((h / 60) % 2 - 1));
  const m = l - c / 2;

  let r = 0, g = 0, b = 0;

  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];

  return rgbToHex(
    (r + m) * 255,
    (g + m) * 255,
    (b + m) * 255
  );
}

function generateCustomPalette(hex, mode) {
  const rgb = hexToRgb(hex);
  const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
  const h = hsl.h;

  const light = mode === "light";

  const palette = {
    name: "Custom",
    mode,
    bg: light ? hslToHex(h, 35, 95) : hslToHex(h, 30, 7),
    panel: light ? "#FFFFFF" : hslToHex(h, 25, 12),
    panel2: light ? hslToHex(h, 35, 98) : hslToHex(h, 25, 17),
    line: light ? hslToHex(h, 25, 85) : hslToHex(h, 20, 27),
    muted: light ? hslToHex(h, 12, 43) : hslToHex(h, 12, 62),
    fg: light ? hslToHex(h, 30, 18) : hslToHex(h, 20, 95),
    blue: hslToHex(h + 35, 75, light ? 48 : 65),
    purple: hex,
    pink: hslToHex(h + 35, 65, light ? 58 : 65),
    cyan: hslToHex(h + 160, 65, light ? 43 : 65),
    accent: hex,
    accent2: hslToHex(h + 45, 70, light ? 55 : 65),
    visual1: light ? hslToHex(h, 65, 90) : hslToHex(h, 55, 20),
    visual2: light ? hslToHex(h, 40, 97) : hslToHex(h, 30, 9),
    glow: `${rgb.r},${rgb.g},${rgb.b}`
  };

  return palette;
}

function installThemeStyles() {
  if ($("buddyThemeStyles")) return;

  const style = document.createElement("style");
  style.id = "buddyThemeStyles";

  style.textContent = `
    :root {
      --bg: #080810;
      --panel: #11111b;
      --panel2: #171522;
      --line: #302d43;
      --muted: #858198;
      --fg: #f3f0ff;
      --blue: #568dff;
      --purple: #b45cff;
      --pink: #f05bdc;
      --cyan: #65d9ff;
      --accent: 180,92,255;
      --accent2: #65d9ff;
      --visual1: #281044;
      --visual2: #100d20;
      --theme-shadow: 0 15px 45px rgba(0,0,0,.12);
    }

    body {
      background:
        radial-gradient(ellipse at 52% 40%,
          var(--visual1) 0,
          var(--bg) 58%,
          var(--bg) 100%) !important;
      color: var(--fg) !important;
      transition: background .35s, color .35s;
    }

    .top, .panel {
      background: var(--panel) !important;
      border-color: var(--line) !important;
      color: var(--fg) !important;
      box-shadow: var(--theme-shadow) !important;
    }

    .top {
      background: var(--panel) !important;
    }

    .panel {
      background: linear-gradient(
        145deg,
        var(--panel2),
        var(--panel)
      ) !important;
    }

    .tile, .card {
      background: var(--panel2) !important;
      border-color: var(--line) !important;
      color: var(--fg) !important;
    }

    .nav {
      color: var(--muted) !important;
    }

    .nav small {
      color: var(--muted) !important;
    }

    .nav.active, .nav:hover {
      background: rgba(var(--accent), .14) !important;
      color: var(--fg) !important;
      box-shadow: inset 3px 0 var(--purple) !important;
    }

    .brand span, .purple {
      color: var(--purple) !important;
    }

    .blue, .tile b {
      color: var(--blue) !important;
    }

    .muted, .sub, .footer, .navtitle {
      color: var(--muted) !important;
    }

    .status, .row {
      color: var(--muted) !important;
    }

    .row b {
      color: var(--fg) !important;
    }

    .pill {
      color: var(--purple) !important;
      border-color: var(--purple) !important;
      background: rgba(var(--accent), .08) !important;
    }

    .visual {
      background:
        radial-gradient(
          ellipse at center,
          var(--visual1) 0,
          var(--visual2) 75%
        ) !important;
      border-color: var(--line) !important;
      transition: background .35s, border-color .35s;
    }

    .coretext {
      text-shadow: 0 0 20px var(--purple) !important;
    }

    .coretext small, .vlabel {
      color: var(--muted) !important;
    }

    .btn, select, input, textarea {
      background: var(--panel) !important;
      color: var(--fg) !important;
      border-color: var(--line) !important;
    }

    .btn:hover {
      border-color: var(--purple) !important;
    }

    .btn.primary {
      background: rgba(var(--accent), .18) !important;
      border-color: var(--purple) !important;
      color: var(--fg) !important;
    }

    .bar {
      background: var(--line) !important;
    }

    .bar i {
      background: linear-gradient(
        90deg,
        var(--blue),
        var(--purple),
        var(--accent2)
      ) !important;
    }

    .notice {
      background: var(--panel) !important;
      color: var(--fg) !important;
      border-color: var(--line) !important;
    }

    .dot {
      box-shadow: 0 0 12px #54e6a5;
    }

    .forecast-item {
      border-color: var(--line) !important;
    }

    .forecast-details small {
      color: var(--muted) !important;
    }

    .weather-illustration {
      filter: drop-shadow(0 0 12px rgba(var(--accent), .45)) !important;
    }

    .theme-control {
      margin-top: 13px;
      padding: 13px;
      border: 1px solid var(--line);
      border-radius: 13px;
      background: var(--panel);
      color: var(--fg);
    }

    .theme-control label {
      display: block;
      font-size: 10px;
      color: var(--muted);
      margin-bottom: 8px;
    }

    .theme-control select {
      width: 100%;
      padding: 10px;
      border-radius: 9px;
      font-size: 11px;
    }

    .theme-mode-buttons {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px;
      margin-bottom: 13px;
    }

    .theme-mode-button {
      padding: 10px;
      border-radius: 9px;
      background: var(--panel2);
      border: 1px solid var(--line);
      color: var(--muted);
      cursor: pointer;
      font-size: 11px;
    }

    .theme-mode-button.active {
      color: var(--fg);
      background: rgba(var(--accent), .16);
      border-color: var(--purple);
    }

    .theme-preview {
      display: grid;
      grid-template-columns: repeat(6, 1fr);
      gap: 6px;
      margin-top: 12px;
    }

    .theme-preview span {
      height: 25px;
      border-radius: 7px;
      border: 1px solid var(--line);
    }

    .theme-custom-row {
      display: flex;
      align-items: center;
      gap: 10px;
      margin-top: 13px;
    }

    .theme-custom-row input[type="color"] {
      width: 45px;
      height: 38px;
      padding: 3px;
      cursor: pointer;
    }

    .theme-custom-row small {
      display: block;
      color: var(--muted);
      font-size: 9px;
      margin-top: 3px;
    }

    .theme-note {
      color: var(--muted);
      font-size: 9px;
      line-height: 1.6;
      margin-top: 10px;
    }

    .light-theme .dot {
      box-shadow: 0 0 8px #28b87b;
    }

    @media(max-width:650px) {
      .theme-preview {
        grid-template-columns: repeat(6, 1fr);
      }
    }
  `;

  document.head.appendChild(style);
}

function updateChartsTheme() {
  const palette = currentPalette;

  [weatherChart, telemetryChart, aiChart].forEach(chartInstance => {
    if (!chartInstance) return;

    const dataset = chartInstance.data.datasets[0];

    if (chartInstance === weatherChart) {
      dataset.borderColor = palette.purple;
      dataset.backgroundColor = palette.purple + "22";
    } else if (chartInstance === telemetryChart) {
      dataset.borderColor = palette.blue;
      dataset.backgroundColor = palette.blue + "22";
    } else {
      dataset.borderColor = palette.accent2;
      dataset.backgroundColor = palette.accent2 + "22";
    }

    if (chartInstance.options.plugins?.legend?.labels) {
      chartInstance.options.plugins.legend.labels.color = palette.muted;
    }

    ["x", "y"].forEach(axis => {
      if (chartInstance.options.scales?.[axis]) {
        chartInstance.options.scales[axis].ticks.color = palette.muted;
        chartInstance.options.scales[axis].grid.color = palette.line;
      }
    });

    chartInstance.update("none");
  });
}

function applyPalette(palette) {
  currentPalette = palette;

  const root = document.documentElement;

  const variables = {
    "--bg": palette.bg,
    "--panel": palette.panel,
    "--panel2": palette.panel2,
    "--line": palette.line,
    "--muted": palette.muted,
    "--fg": palette.fg,
    "--blue": palette.blue,
    "--purple": palette.purple,
    "--pink": palette.pink,
    "--cyan": palette.cyan,
    "--accent": palette.glow,
    "--accent2": palette.accent2,
    "--visual1": palette.visual1,
    "--visual2": palette.visual2
  };

  Object.entries(variables).forEach(([key, value]) => {
    root.style.setProperty(key, value);
  });

  document.body.classList.toggle("light-theme", palette.mode === "light");

  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) themeMeta.content = palette.bg;

  updateChartsTheme();
}

function getCurrentMode() {
  return currentPalette.mode || "dark";
}

function getThemeKey() {
  return activeTheme === "custom" ? "custom" : activeTheme;
}

function saveTheme() {
  localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify({
    theme: activeTheme,
    mode: getCurrentMode(),
    customColor
  }));
}

function selectTheme(name) {
  if (name === "custom") {
    const mode = getCurrentMode();
    const color = customColor || currentPalette.accent;
    currentPalette = generateCustomPalette(color, mode);
    activeTheme = "custom";
  } else if (themes[name]) {
    activeTheme = name;
    currentPalette = themes[name];
  }

  applyPalette(currentPalette);
  saveTheme();
  updateThemeControls();
}

function setThemeMode(mode) {
  if (mode !== "dark" && mode !== "light") return;

  if (activeTheme === "custom") {
    currentPalette = generateCustomPalette(
      customColor || currentPalette.accent,
      mode
    );
    applyPalette(currentPalette);
    saveTheme();
    updateThemeControls();
    return;
  }

  const available = Object.entries(themes)
    .filter(([, theme]) => theme.mode === mode);

  if (available.length) {
    selectTheme(available[0][0]);
  }
}

function updateThemeControls() {
  const mode = getCurrentMode();

  const modeButtons = document.querySelectorAll(".theme-mode-button");
  modeButtons.forEach(button => {
    button.classList.toggle("active", button.dataset.mode === mode);
  });

  const select = $("themeSelect");
  if (select) {
    select.value = getThemeKey();
  }

  const colorInput = $("customThemeColor");
  if (colorInput) {
    colorInput.value = customColor || currentPalette.accent;
  }

  const preview = $("themePreview");
  if (preview) {
    preview.innerHTML = [
      currentPalette.bg,
      currentPalette.panel,
      currentPalette.panel2,
      currentPalette.purple,
      currentPalette.blue,
      currentPalette.accent2
    ].map(color => `<span style="background:${color}"></span>`).join("");
  }

  setText(
    "themeDescription",
    `${currentPalette.name} · ${mode.toUpperCase()} MODE`
  );
}

function installThemeControls() {
  const settingsSection = $("settings");
  if (!settingsSection) return;

  const appearanceCard = settingsSection.querySelector(".sectiongrid > .card");
  if (!appearanceCard) return;

  // Hide the old accent-only controls.
  const oldSwatches = appearanceCard.querySelector(".accentrow");
  const oldPicker = appearanceCard.querySelector(".theme-picker");
  const oldDescription = appearanceCard.querySelector("p");

  if (oldSwatches) oldSwatches.style.display = "none";
  if (oldPicker) oldPicker.style.display = "none";

  if (oldDescription) {
    oldDescription.textContent =
      "Choose a complete color scheme for your BUDDY dashboard.";
  }

  if ($("buddyThemeControls")) return;

  const controls = document.createElement("div");
  controls.id = "buddyThemeControls";

  controls.innerHTML = `
    <div class="theme-control">
      <label>APPEARANCE MODE</label>

      <div class="theme-mode-buttons">
        <button class="theme-mode-button" data-mode="dark">
          ☾ Dark
        </button>
        <button class="theme-mode-button" data-mode="light">
          ☀ Light
        </button>
      </div>

      <label>COLOR PALETTE</label>
      <select id="themeSelect">
        <optgroup label="Dark Themes">
          <option value="cosmic">Cosmic Purple</option>
          <option value="ocean">Ocean Blue</option>
          <option value="emerald">Emerald Green</option>
        </optgroup>
        <optgroup label="Light Themes">
          <option value="lavender">Lavender</option>
          <option value="sky">Sky Blue</option>
          <option value="sunrise">Sunrise</option>
        </optgroup>
        <option value="custom">Custom Color</option>
      </select>

      <div class="theme-preview" id="themePreview"></div>

      <div class="theme-custom-row">
        <input type="color" id="customThemeColor" value="#b45cff">
        <div>
          <strong style="font-size:11px">Custom palette</strong>
          <small>Automatically generates complementary colors.</small>
        </div>
      </div>

      <div class="theme-note" id="themeDescription">
        Cosmic Purple · DARK MODE
      </div>
    </div>
  `;

  appearanceCard.appendChild(controls);

  document.querySelectorAll(".theme-mode-button").forEach(button => {
    button.onclick = () => setThemeMode(button.dataset.mode);
  });

  if ($("themeSelect")) {
    $("themeSelect").onchange = event => {
      selectTheme(event.target.value);
    };
  }

  if ($("customThemeColor")) {
    $("customThemeColor").oninput = event => {
      customColor = event.target.value;
      activeTheme = "custom";

      currentPalette = generateCustomPalette(
        customColor,
        getCurrentMode()
      );

      applyPalette(currentPalette);
      saveTheme();
      updateThemeControls();

      if ($("themeSelect")) $("themeSelect").value = "custom";
    };
  }

  updateThemeControls();
}

function restoreTheme() {
  installThemeStyles();

  try {
    const saved = JSON.parse(
      localStorage.getItem(THEME_STORAGE_KEY) || "null"
    );

    if (saved && saved.theme) {
      customColor = saved.customColor || null;

      if (saved.theme === "custom") {
        activeTheme = "custom";
        currentPalette = generateCustomPalette(
          customColor || "#B45CFF",
          saved.mode || "dark"
        );
      } else if (themes[saved.theme]) {
        activeTheme = saved.theme;
        currentPalette = themes[saved.theme];
      }
    } else {
      // Migrate the previous custom accent setting.
      const oldTheme = localStorage.getItem("buddyThemeColor");

      if (oldTheme && /^#[0-9a-f]{6}$/i.test(oldTheme)) {
        customColor = oldTheme;
        activeTheme = "custom";
        currentPalette = generateCustomPalette(oldTheme, "dark");
      }
    }
  } catch (error) {
    console.warn("Could not restore BUDDY theme:", error);
  }

  applyPalette(currentPalette);
  installThemeControls();
}

restoreTheme();

/* =====================================================
   NAVIGATION
===================================================== */

document.querySelectorAll(".nav").forEach(button => {
  button.onclick = () => {
    document.querySelectorAll(".nav").forEach(x =>
      x.classList.remove("active")
    );

    document.querySelectorAll(".section").forEach(x =>
      x.classList.remove("active")
    );

    button.classList.add("active");

    const page = button.dataset.page;
    if ($(page)) $(page).classList.add("active");

    setText("pageTitle", pages[page]?.[0] || "BUDDY");
    setText("pageSub", pages[page]?.[1] || "");
  };
});

/* =====================================================
   DEVICE INFORMATION
===================================================== */

function uptime(seconds) {
  return `${Math.floor(seconds / 3600)}h ${Math.floor(seconds % 3600 / 60)}m ${seconds % 60}s`;
}

async function refreshDevice() {
  try {
    const response = await fetch("/api/status", {
      cache: "no-store"
    });

    if (!response.ok) throw Error("not local");

    deviceData = await response.json();

    setText("device", "ONLINE");

    setText(
      "ip",
      `AP ${deviceData.apIP} · LAN ${deviceData.staIP || "not connected"}`
    );

    setText("heap", (deviceData.freeHeap / 1024).toFixed(0) + " KB");
    setText("heapBig", (deviceData.freeHeap / 1024).toFixed(0) + " KB");
    setText("uptime", uptime(deviceData.uptime));

    setText(
      "rssi",
      deviceData.staConnected ? deviceData.rssi + " dBm" : "AP MODE"
    );

    setText(
      "rssiBig",
      deviceData.staConnected ? deviceData.rssi + " dBm" : "AP mode"
    );

    const signal = $("signalbar");

    if (signal) {
      signal.style.width = deviceData.staConnected
        ? Math.max(5, Math.min(100, (deviceData.rssi + 100) * 2)) + "%"
        : "30%";
    }

    setText("network", deviceData.staConnected ? "CONNECTED" : "LOCAL AP");

    setText(
      "networkNote",
      deviceData.staConnected
        ? "Router connection active"
        : "Connect ESP32 to internet Wi-Fi"
    );

    setText(
      "deviceInfo",
      `ESP32 online · free heap ${deviceData.freeHeap} bytes · uptime ${uptime(deviceData.uptime)} · AP ${deviceData.apIP} · LAN ${deviceData.staIP || "—"}`
    );

    addTelemetry(deviceData.freeHeap / 1024, deviceData.rssi || 0);

  } catch (error) {
    setText("device", "CLOUD / WEB");

    setText(
      "ip",
      "Local ESP32 endpoint not detected. Online website can still show cloud data."
    );

    setText(
      "deviceInfo",
      "No local ESP32 endpoint. For remote device telemetry, configure Firebase in both website and firmware."
    );

    setText("network", navigator.onLine ? "INTERNET" : "OFFLINE");
    setText("networkNote", "Browser connectivity");
  }
}

/* =====================================================
   TELEMETRY
===================================================== */

function addTelemetry(heap, rssi) {
  const time = new Date().toLocaleTimeString();

  telemetry.push({ t: time, heap, rssi });

  if (telemetry.length > 40) telemetry.shift();

  if (telemetryChart) {
    telemetryChart.data.labels = telemetry.map(x => x.t);
    telemetryChart.data.datasets[0].data = telemetry.map(x => x.heap);
    telemetryChart.update("none");
  }
}

/* =====================================================
   CHARTS
===================================================== */

function chart(id, label, color) {
  const canvas = $(id);
  if (!canvas || !window.Chart) return null;

  return new Chart(canvas, {
    type: "line",
    data: {
      labels: [],
      datasets: [{
        label,
        data: [],
        borderColor: color,
        backgroundColor: color + "22",
        fill: true,
        tension: 0.35,
        pointRadius: 2,
        pointHoverRadius: 5
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          labels: { color: currentPalette.muted }
        }
      },
      scales: {
        x: {
          ticks: {
            color: currentPalette.muted,
            maxTicksLimit: 7
          },
          grid: { color: currentPalette.line }
        },
        y: {
          ticks: { color: currentPalette.muted },
          grid: { color: currentPalette.line }
        }
      }
    }
  });
}

if (window.Chart) {
  weatherChart = chart("weatherChart", "Temperature °C", currentPalette.purple);
  telemetryChart = chart("telemetryChart", "Free heap KB", currentPalette.blue);
  aiChart = chart("aiChart", "Simulated activity", currentPalette.accent2);
}

updateChartsTheme();

/* =====================================================
   WEATHER SYMBOLS
===================================================== */

function getWeatherIcon(condition = "") {
  const text = condition.toLowerCase();

  if (text.includes("thunder") || text.includes("lightning")) return "⛈️";
  if (text.includes("snow") || text.includes("sleet")) return "🌨️";
  if (text.includes("heavy rain") || text.includes("heavy shower")) return "🌧️";
  if (text.includes("rain") || text.includes("shower") || text.includes("drizzle")) return "🌦️";
  if (text.includes("fog") || text.includes("mist")) return "🌫️";
  if (text.includes("partly cloudy")) return "🌤️";
  if (text.includes("mostly cloudy")) return "🌥️";
  if (text.includes("cloud")) return "☁️";
  if (text.includes("clear") || text.includes("sunny")) return "☀️";

  return "🌈";
}

/* =====================================================
   WEATHER LOCATION SEARCH
===================================================== */

async function geocode(query) {
  const url =
    "https://geocoding-api.open-meteo.com/v1/search?name=" +
    encodeURIComponent(query) +
    "&count=1&language=en&format=json";

  const response = await fetch(url);
  const data = await response.json();

  if (!response.ok || !data.results?.length) {
    throw Error("Location not found");
  }

  return data.results[0];
}

/* =====================================================
   GOOGLE WEATHER
===================================================== */

async function loadWeather(
  query = "Daet, Camarines Norte, Philippines",
  showLocation = false
) {
  const requestId = ++weatherRequestId;

  try {
    setText("weatherStatus", "Finding location…");

    const place = await geocode(query);
    if (requestId !== weatherRequestId) return;

    const workerURL = "https://buddy-weather.efajeonkielp.workers.dev/";
    const url = new URL(workerURL);

    url.searchParams.set("lat", place.latitude);
    url.searchParams.set("lon", place.longitude);

    setText("weatherStatus", "Connecting to Google Weather…");

    const response = await fetch(url);
    const data = await response.json();

    if (requestId !== weatherRequestId) return;

    if (!response.ok) {
      throw Error(data.error || "Google Weather connection failed.");
    }

    const current = data.current;
    const hours = data.hourly?.forecastHours || [];
    const days = data.daily?.forecastDays || [];

    if (!current) {
      throw Error("Google Weather returned incomplete data.");
    }

    const temperature = current.temperature?.degrees;
    const humidity = current.relativeHumidity;
    const wind = current.wind?.speed?.value;

    const condition =
      current.weatherCondition?.description?.text ||
      "Unknown conditions";

    if (temperature === undefined) {
      throw Error("Google Weather returned incomplete data.");
    }

    const locationName =
      place.name + ", " + (place.admin1 || place.country);

    const symbol = getWeatherIcon(condition);

    setText("wtemp", temperature.toFixed(1) + "°");
    setText("wdesc", condition + " · " + locationName);
    setText("whum", humidity !== undefined ? humidity + "%" : "--");
    setText("wwind", wind !== undefined ? wind + " km/h" : "--");
    setText("weatherIcon", symbol);

    setText("weatherStatus", "Google Weather · " + locationName);

    setText("sideTemp", temperature.toFixed(1) + "°");
    setText("sideWeather", condition);
    setText("sideHum", humidity !== undefined ? humidity + "%" : "--");
    setText("sideWeatherIcon", symbol);

    if (showLocation) {
      setText("weatherLocationLabel", "WEATHER / " + place.name.toUpperCase());
    }

    if (weatherChart) {
      weatherChart.data.labels = hours.map(hour => {
        const date = hour.displayDateTime;

        return date
          ? `${String(date.hours ?? 0).padStart(2, "0")}:00`
          : new Date(hour.interval.startTime).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit"
            });
      });

      weatherChart.data.datasets[0].data = hours.map(
        hour => hour.temperature?.degrees ?? null
      );

      weatherChart.update();
    }

    const dailyElement = $("daily");

    if (dailyElement) {
      dailyElement.innerHTML = days.map(day => {
        const date = day.displayDate;

        const dateText = date
          ? new Date(Date.UTC(
              date.year,
              date.month - 1,
              date.day
            )).toLocaleDateString("en-PH", {
              weekday: "short",
              month: "short",
              day: "numeric",
              timeZone: "UTC"
            })
          : "Forecast";

        const description =
          day.daytimeForecast?.weatherCondition?.description?.text ||
          day.nighttimeForecast?.weatherCondition?.description?.text ||
          "Unknown";

        const low = day.minTemperature?.degrees ?? "--";
        const high = day.maxTemperature?.degrees ?? "--";
        const icon = getWeatherIcon(description);

        return `
          <div class="forecast-item">
            <div class="forecast-icon">${icon}</div>
            <div class="forecast-details">
              <strong>${dateText}</strong>
              <small>${description}</small>
            </div>
            <strong>${low}° / ${high}°</strong>
          </div>
        `;
      }).join("");

      if (!days.length) {
        dailyElement.textContent = "Forecast unavailable.";
      }
    }

  } catch (error) {
    if (requestId !== weatherRequestId) return;

    console.error("BUDDY Weather Error:", error);

    setText("weatherStatus", error.message);
    setText("wdesc", "Weather unavailable");
  }
}

const searchWeatherButton = $("searchWeather");

if (searchWeatherButton) {
  searchWeatherButton.onclick = () => {
    const city = $("city")?.value.trim();
    if (!city) return;

    localStorage.setItem(WEATHER_CITY_KEY, city);
    loadWeather(city, true);
  };
}

const savedWeatherCity = localStorage.getItem(WEATHER_CITY_KEY);

if ($("city")) {
  if (savedWeatherCity) {
    $("city").value = savedWeatherCity;
    loadWeather(savedWeatherCity, true);
  } else {
    $("city").value = "Daet, Camarines Norte, Philippines";
    loadWeather("Daet, Camarines Norte, Philippines", false);
  }
}

/* =====================================================
   CLOCKS
===================================================== */

function clocks() {
  const now = new Date();

  setText("localClock", now.toLocaleTimeString("en-PH"));

  setText(
    "localDate",
    now.toLocaleDateString("en-PH", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric"
    })
  );

  setText(
    "sideClock",
    now.toLocaleTimeString("en-PH", {
      hour: "2-digit",
      minute: "2-digit"
    })
  );

  setText("sideDate", now.toLocaleDateString("en-PH"));

  const timezone = $("tz")?.value || "Asia/Manila";

  setText(
    "worldClock",
    new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit"
    }).format(now)
  );

  setText(
    "worldDate",
    new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      dateStyle: "full"
    }).format(now)
  );

  if (alarmAt && now >= alarmAt) {
    alarmAt = null;
    setText("alarmStatus", "ALARM!");
    alert("BUDDY alarm!");
  }
}

setInterval(clocks, 1000);
clocks();

if ($("tz")) $("tz").onchange = clocks;

/* =====================================================
   POMODORO
===================================================== */

function renderPomo() {
  setText(
    "pomo",
    String(Math.floor(pomoLeft / 60)).padStart(2, "0") +
    ":" +
    String(pomoLeft % 60).padStart(2, "0")
  );
}

if ($("pomoStart")) {
  $("pomoStart").onclick = () => {
    if (pomoTimer) {
      clearInterval(pomoTimer);
      pomoTimer = null;
      $("pomoStart").textContent = "Resume";
      return;
    }

    if (pomoLeft <= 0) {
      pomoLeft = Math.max(1, Number($("focusMin")?.value || 25)) * 60;
    }

    $("pomoStart").textContent = "Pause";

    pomoTimer = setInterval(() => {
      pomoLeft--;
      renderPomo();

      if (pomoLeft <= 0) {
        clearInterval(pomoTimer);
        pomoTimer = null;

        $("pomoStart").textContent = "Start";
        setText("pomoState", "Session complete");

        alert("Focus session complete!");
      }
    }, 1000);
  };
}

if ($("pomoReset")) {
  $("pomoReset").onclick = () => {
    clearInterval(pomoTimer);
    pomoTimer = null;

    pomoLeft = Math.max(1, Number($("focusMin")?.value || 25)) * 60;

    setText("pomoStart", "Start");
    setText("pomoState", "Focus session");

    renderPomo();
  };
}

/* =====================================================
   ALARM
===================================================== */

if ($("setAlarm")) {
  $("setAlarm").onclick = () => {
    const value = $("alarmTime")?.value;
    if (!value) return;

    const [hour, minute] = value.split(":").map(Number);

    const now = new Date();
    alarmAt = new Date();

    alarmAt.setHours(hour, minute, 0, 0);

    if (alarmAt <= now) {
      alarmAt.setDate(alarmAt.getDate() + 1);
    }

    setText("alarmStatus", "Alarm set for " + alarmAt.toLocaleString());
  };
}

if ($("clearAlarm")) {
  $("clearAlarm").onclick = () => {
    alarmAt = null;
    setText("alarmStatus", "No alarm set");
  };
}

/* =====================================================
   THEME-RESPONSIVE NEURAL VISUALIZATION
===================================================== */




/* =====================================================
   BUDDY THEME-BASED VISUALIZATION
   Hybrid style · Slow motion · Optimized rendering
===================================================== */

function neural() {
  const canvas = $("neural");
  if (!canvas) return;

  const ctx = canvas.getContext("2d", {
    alpha: true,
    desynchronized: true
  });

  if (!ctx) return;

  let width = 0;
  let height = 0;
  let phase = 0;
  let lastFrame = 0;
  let animationFrame = null;

  const FPS = 24;
  const FRAME_TIME = 1000 / FPS;
  const MAX_DPR = 1.25;
  const TAU = Math.PI * 2;

  const clamp = (v, min, max) =>
    Math.max(min, Math.min(max, v));

  function rgba(hex, alpha = 1) {
    const clean = (hex || "#ffffff").replace("#", "");
    const value = parseInt(clean, 16);

    const r = (value >> 16) & 255;
    const g = (value >> 8) & 255;
    const b = value & 255;

    return `rgba(${r},${g},${b},${alpha})`;
  }

  function colors() {
    const p = currentPalette || themes.cosmic;

    return {
      bg: p.bg,
      primary: p.accent,
      secondary: p.accent2,
      purple: p.purple,
      blue: p.blue,
      pink: p.pink,
      cyan: p.cyan,
      visual1: p.visual1,
      visual2: p.visual2,
      muted: p.muted,
      mode: p.mode
    };
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();

    width = Math.max(1, rect.width);
    height = Math.max(1, rect.height);

    const dpr = Math.min(
      window.devicePixelRatio || 1,
      MAX_DPR
    );

    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  }

  function clear() {
    ctx.clearRect(0, 0, width, height);
  }

  function line(points, color, alpha = 0.5, thickness = 1.3) {
    if (points.length < 2) return;

    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);

    for (let i = 1; i < points.length; i++) {
      ctx.lineTo(points[i][0], points[i][1]);
    }

    ctx.strokeStyle = color;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = thickness;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  function ellipse(cx, cy, rx, ry, rotation, color, alpha, thickness) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, rotation, 0, TAU);
    ctx.strokeStyle = color;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = thickness;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  function wave(y, amplitude, frequency, offset, color, alpha, thickness) {
    const points = [];
    const segments = 64;

    for (let i = 0; i <= segments; i++) {
      const x = width * i / segments;
      const t = i / segments;

      const displacement =
        Math.sin(t * TAU * frequency + offset) * amplitude +
        Math.sin(t * TAU * frequency * 0.5 - offset * 0.6) *
        amplitude * 0.25;

      points.push([x, y + displacement]);
    }

    line(points, color, alpha, thickness);
  }

  function filledWave(y, amplitude, frequency, offset, color, alpha) {
    const segments = 64;

    ctx.beginPath();
    ctx.moveTo(0, height);

    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const x = t * width;

      const displacement =
        Math.sin(t * TAU * frequency + offset) * amplitude +
        Math.sin(t * TAU * frequency * 0.5 - offset) *
        amplitude * 0.2;

      ctx.lineTo(x, y + displacement);
    }

    ctx.lineTo(width, height);
    ctx.closePath();

    ctx.fillStyle = color;
    ctx.globalAlpha = alpha;
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  function softGlow(x, y, radius, color, alpha) {
    const gradient = ctx.createRadialGradient(
      x, y, 0,
      x, y, radius
    );

    gradient.addColorStop(0, rgba(color, alpha));
    gradient.addColorStop(1, rgba(color, 0));

    ctx.fillStyle = gradient;
    ctx.fillRect(
      x - radius,
      y - radius,
      radius * 2,
      radius * 2
    );
  }

  // ---------------------------------------------------
  // COSMIC PURPLE
  // Energy core, orbital rings and rotating arcs
  // ---------------------------------------------------

  function drawCosmic(c) {
    const cx = width * 0.5;
    const cy = height * 0.5;
    const base = Math.min(width, height) * 0.31;

    softGlow(cx, cy, base * 1.5, c.purple, 0.17);

    // Layered elliptical energy rings
    for (let i = 0; i < 9; i++) {
      const radius = base * (0.42 + i * 0.085);
      const rotation = phase * (i % 2 ? 0.45 : -0.3);

      ellipse(
        cx,
        cy,
        radius,
        radius * (0.42 + i * 0.018),
        rotation,
        i % 2 ? c.secondary : c.purple,
        0.18 + (i % 3) * 0.045,
        i % 3 === 0 ? 1.8 : 1
      );
    }

    // Rotating incomplete orbital arcs
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();

      const radius = base * (0.65 + i * 0.17);
      const start = phase * (i % 2 ? -0.6 : 0.8) + i;
      const end = start + Math.PI * (0.55 + i * 0.08);

      ctx.ellipse(
        cx,
        cy,
        radius,
        radius * 0.48,
        i * 0.35,
        start,
        end
      );

      ctx.strokeStyle = i % 2 ? c.cyan : c.pink;
      ctx.globalAlpha = 0.48;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Inner energy core
    softGlow(cx, cy, base * 0.45, c.primary, 0.20);

    ellipse(
      cx,
      cy,
      base * 0.24,
      base * 0.24,
      phase * 0.2,
      c.secondary,
      0.5,
      1.5
    );

    ellipse(
      cx,
      cy,
      base * 0.14,
      base * 0.14,
      -phase * 0.25,
      c.purple,
      0.55,
      1.5
    );
  }

  // ---------------------------------------------------
  // OCEAN BLUE
  // Flowing currents, layered water and wave crests
  // ---------------------------------------------------

  function drawOcean(c) {
    const center = height * 0.48;

    softGlow(
      width * 0.5,
      center,
      Math.min(width, height) * 0.65,
      c.blue,
      0.13
    );

    // Deep water layers
    filledWave(
      height * 0.65,
      height * 0.12,
      1.2,
      phase,
      c.blue,
      0.10
    );

    filledWave(
      height * 0.75,
      height * 0.10,
      1.5,
      -phase * 0.7,
      c.cyan,
      0.10
    );

    // Main water currents
    for (let i = 0; i < 8; i++) {
      const y = height * (0.25 + i * 0.075);

      wave(
        y,
        height * (0.035 + i * 0.002),
        1.15 + (i % 3) * 0.35,
        phase * (i % 2 ? 0.75 : -0.55) + i * 0.7,
        i % 2 ? c.cyan : c.blue,
        0.30,
        i === 3 ? 2.2 : 1.1
      );
    }

    // Large flowing current arcs
    for (let i = 0; i < 3; i++) {
      const y = height * (0.38 + i * 0.14);

      ellipse(
        width * 0.5,
        y,
        width * (0.27 + i * 0.10),
        height * (0.10 + i * 0.025),
        Math.sin(phase * 0.4 + i) * 0.08,
        i % 2 ? c.cyan : c.secondary,
        0.22,
        1.4
      );
    }
  }

  // ---------------------------------------------------
  // EMERALD GREEN
  // Aurora curtains and organic leaf-like ribbons
  // ---------------------------------------------------

  
  // ---------------------------------------------------
  // EMERALD GREEN — FOREST / NATURE
  // Layered hills, trees, leaves and flowing foliage
  // ---------------------------------------------------

  function drawEmerald(c) {
    const sway = Math.sin(phase * 0.35);

    softGlow(
      width * 0.5,
      height * 0.35,
      Math.min(width, height) * 0.65,
      c.primary,
      0.14
    );

    // Distant forest hills
    filledWave(
      height * 0.57,
      height * 0.09,
      1.1,
      phase * 0.2,
      c.cyan,
      0.10
    );

    filledWave(
      height * 0.68,
      height * 0.08,
      1.3,
      -phase * 0.18,
      c.primary,
      0.16
    );

    filledWave(
      height * 0.80,
      height * 0.055,
      1.5,
      phase * 0.15,
      c.secondary,
      0.13
    );

    // Tree silhouette helper
    function tree(x, ground, scale, color) {
      ctx.save();
      ctx.translate(x, ground);
      ctx.scale(scale, scale);

      // Trunk
      ctx.beginPath();
      ctx.moveTo(-5, 0);
      ctx.lineTo(-3, -75);
      ctx.lineTo(3, -75);
      ctx.lineTo(6, 0);
      ctx.closePath();

      ctx.fillStyle = color;
      ctx.globalAlpha = 0.48;
      ctx.fill();

      // Branching foliage
      for (let i = 0; i < 3; i++) {
        const y = -48 - i * 24;
        const spread = 28 - i * 5;

        ctx.beginPath();
        ctx.moveTo(0, y - 42);
        ctx.bezierCurveTo(
          -spread, y - 22,
          -spread * 1.2, y + 8,
          0, y + 13
        );
        ctx.bezierCurveTo(
          spread * 1.2, y + 8,
          spread, y - 22,
          0, y - 42
        );

        ctx.fillStyle = i % 2 ? c.cyan : c.secondary;
        ctx.globalAlpha = 0.34;
        ctx.fill();
      }

      ctx.restore();
      ctx.globalAlpha = 1;
    }

    // Background trees
    tree(width * 0.12, height * 0.78, 0.72, c.primary);
    tree(width * 0.88, height * 0.79, 0.78, c.primary);

    // Main trees
    tree(width * (0.29 + sway * 0.006), height * 0.88, 1.05, c.secondary);
    tree(width * (0.73 - sway * 0.006), height * 0.87, 0.95, c.primary);

    // Foreground leaves
    for (let side = 0; side < 2; side++) {
      ctx.save();

      const x = side === 0 ? width * 0.06 : width * 0.94;
      const direction = side === 0 ? 1 : -1;

      ctx.translate(x, height * 0.48);
      ctx.scale(direction, 1);

      for (let i = 0; i < 4; i++) {
        const y = i * 29;
        const bend = sway * 5;

        ctx.beginPath();
        ctx.moveTo(0, y + 35);
        ctx.quadraticCurveTo(
          48 + bend, y - 5,
          85, y - 42
        );
        ctx.quadraticCurveTo(
          42, y + 5,
          0, y + 35
        );

        ctx.fillStyle = i % 2 ? c.cyan : c.secondary;
        ctx.globalAlpha = 0.27;
        ctx.fill();
      }

      ctx.restore();
    }

    ctx.globalAlpha = 1;
  }

  // ---------------------------------------------------
  // LAVENDER — DREAMY FLOWER GARDEN
  // Large layered flowers, petals and stems
  // ---------------------------------------------------

  function drawLavender(c) {
    const cx = width * 0.5;
    const cy = height * 0.47;
    const base = Math.min(width, height);

    softGlow(
      cx,
      cy,
      base * 0.65,
      c.purple,
      0.15
    );

    // Flower drawing helper
    function flower(x, y, radius, petalColor, centerColor, rotation) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rotation);

      // Petals
      for (let i = 0; i < 8; i++) {
        ctx.save();
        ctx.rotate(i * TAU / 8);

        ctx.beginPath();
        ctx.moveTo(0, 0);

        ctx.bezierCurveTo(
          -radius * 0.34, -radius * 0.40,
          -radius * 0.30, -radius * 0.95,
          0, -radius
        );

        ctx.bezierCurveTo(
          radius * 0.30, -radius * 0.95,
          radius * 0.34, -radius * 0.40,
          0, 0
        );

        ctx.closePath();

        ctx.fillStyle = petalColor;
        ctx.globalAlpha = 0.28;
        ctx.fill();

        ctx.strokeStyle = petalColor;
        ctx.globalAlpha = 0.62;
        ctx.lineWidth = 1.2;
        ctx.stroke();

        ctx.restore();
      }

      // Flower center
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.17, 0, TAU);
      ctx.fillStyle = centerColor;
      ctx.globalAlpha = 0.75;
      ctx.fill();

      ctx.restore();
      ctx.globalAlpha = 1;
    }

    // Main flower
    flower(
      cx,
      cy,
      base * 0.19,
      c.purple,
      c.pink,
      phase * 0.07
    );

    // Smaller surrounding flowers
    flower(
      width * 0.20,
      height * 0.40,
      base * 0.105,
      c.pink,
      c.purple,
      -0.3
    );

    flower(
      width * 0.80,
      height * 0.37,
      base * 0.12,
      c.secondary,
      c.pink,
      0.25
    );

    // Stems and leaves
    function stem(x, y, scale, lean) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);

      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(
        lean,
        -45,
        0,
        -105
      );

      ctx.strokeStyle = c.secondary;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 2;
      ctx.stroke();

      for (let i = 0; i < 3; i++) {
        const leafY = -24 - i * 24;

        ctx.beginPath();
        ctx.moveTo(0, leafY);
        ctx.quadraticCurveTo(
          -32, leafY - 28,
          -43, leafY - 9
        );
        ctx.quadraticCurveTo(
          -20, leafY + 4,
          0, leafY
        );

        ctx.fillStyle = c.cyan;
        ctx.globalAlpha = 0.22;
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(0, leafY);
        ctx.quadraticCurveTo(
          32, leafY - 28,
          43, leafY - 9
        );
        ctx.quadraticCurveTo(
          20, leafY + 4,
          0, leafY
        );

        ctx.fillStyle = c.purple;
        ctx.globalAlpha = 0.22;
        ctx.fill();
      }

      ctx.restore();
      ctx.globalAlpha = 1;
    }

    stem(width * 0.08, height * 0.92, 0.8, -15);
    stem(width * 0.92, height * 0.92, 0.8, 15);
    stem(width * 0.36, height * 0.95, 0.55, -10);
    stem(width * 0.64, height * 0.95, 0.55, 10);
  }

  // ---------------------------------------------------
  // SKY BLUE — OPEN SKY
  // Sun, drifting clouds and distant mountain layers
  // ---------------------------------------------------

  function drawSky(c) {
    const sunX = width * 0.50;
    const sunY = height * 0.30;
    const sunR = Math.min(width, height) * 0.12;

    softGlow(
      sunX,
      sunY,
      sunR * 2.7,
      c.cyan,
      0.18
    );

    // Sun
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunR, 0, TAU);
    ctx.fillStyle = rgba(c.cyan, 0.22);
    ctx.fill();

    ellipse(
      sunX,
      sunY,
      sunR * 1.35,
      sunR * 1.35,
      0,
      c.blue,
      0.48,
      1.5
    );

    // Sun rays
    for (let i = 0; i < 12; i++) {
      const angle = i * TAU / 12;
      const inner = sunR * 1.5;
      const outer = sunR * 1.85;

      ctx.beginPath();
      ctx.moveTo(
        sunX + Math.cos(angle) * inner,
        sunY + Math.sin(angle) * inner
      );

      ctx.lineTo(
        sunX + Math.cos(angle) * outer,
        sunY + Math.sin(angle) * outer
      );

      ctx.strokeStyle = c.cyan;
      ctx.globalAlpha = 0.35;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    ctx.globalAlpha = 1;

    // Cloud helper
    function cloud(x, y, scale, color, drift) {
      ctx.save();
      ctx.translate(x + drift, y);
      ctx.scale(scale, scale);

      ctx.beginPath();
      ctx.moveTo(-65, 10);

      ctx.bezierCurveTo(
        -83, -8,
        -65, -35,
        -36, -29
      );

      ctx.bezierCurveTo(
        -27, -66,
        24, -65,
        33, -29
      );

      ctx.bezierCurveTo(
        68, -40,
        88, -8,
        66, 10
      );

      ctx.closePath();

      ctx.fillStyle = color;
      ctx.globalAlpha = 0.20;
      ctx.fill();

      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.52;
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.restore();
      ctx.globalAlpha = 1;
    }

    // Slow drifting clouds
    const drift = Math.sin(phase * 0.25) * 12;

    cloud(
      width * 0.20,
      height * 0.26,
      0.72,
      c.blue,
      drift
    );

    cloud(
      width * 0.78,
      height * 0.20,
      0.85,
      c.cyan,
      -drift
    );

    cloud(
      width * 0.48,
      height * 0.55,
      0.55,
      c.blue,
      drift * 0.5
    );

    // Distant mountains
    function mountain(points, color, alpha) {
      ctx.beginPath();
      ctx.moveTo(points[0][0], points[0][1]);

      for (let i = 1; i < points.length; i++) {
        ctx.lineTo(points[i][0], points[i][1]);
      }

      ctx.lineTo(width, height);
      ctx.lineTo(0, height);
      ctx.closePath();

      ctx.fillStyle = color;
      ctx.globalAlpha = alpha;
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    mountain([
      [0, height * 0.74],
      [width * 0.20, height * 0.54],
      [width * 0.38, height * 0.72],
      [width * 0.60, height * 0.53],
      [width * 0.82, height * 0.72],
      [width, height * 0.58]
    ], c.cyan, 0.12);

    mountain([
      [0, height * 0.84],
      [width * 0.25, height * 0.68],
      [width * 0.47, height * 0.82],
      [width * 0.70, height * 0.66],
      [width, height * 0.82]
    ], c.blue, 0.13);
  }

  // ---------------------------------------------------
  // SUNRISE — WARM HORIZON
  // Rising sun, mountain silhouettes and reflections
  // ---------------------------------------------------

  function drawSunrise(c) {
    const cx = width * 0.5;
    const horizon = height * 0.66;
    const sunR = Math.min(width, height) * 0.19;
    const sunY = horizon - sunR * 0.55;

    softGlow(
      cx,
      sunY,
      sunR * 2.8,
      c.pink,
      0.18
    );

    // Sun
    ctx.beginPath();
    ctx.arc(cx, sunY, sunR, Math.PI, TAU);
    ctx.lineTo(cx - sunR, sunY);
    ctx.closePath();

    ctx.fillStyle = rgba(c.pink, 0.22);
    ctx.fill();

    // Sun outline
    ctx.beginPath();
    ctx.arc(cx, sunY, sunR, Math.PI, TAU);
    ctx.strokeStyle = c.primary;
    ctx.globalAlpha = 0.7;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Sunlight rays
    for (let i = 0; i < 11; i++) {
      const angle = Math.PI + i * Math.PI / 10;
      const inner = sunR * 1.18;
      const outer = sunR * 1.45;

      ctx.beginPath();
      ctx.moveTo(
        cx + Math.cos(angle) * inner,
        sunY + Math.sin(angle) * inner
      );

      ctx.lineTo(
        cx + Math.cos(angle) * outer,
        sunY + Math.sin(angle) * outer
      );

      ctx.strokeStyle = c.primary;
      ctx.globalAlpha = 0.35;
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }

    ctx.globalAlpha = 1;

    // Mountain silhouettes
    function ridge(points, color, alpha) {
      ctx.beginPath();
      ctx.moveTo(points[0][0], points[0][1]);

      for (let i = 1; i < points.length; i++) {
        ctx.lineTo(points[i][0], points[i][1]);
      }

      ctx.lineTo(width, height);
      ctx.lineTo(0, height);
      ctx.closePath();

      ctx.fillStyle = color;
      ctx.globalAlpha = alpha;
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    ridge([
      [0, horizon + 12],
      [width * 0.18, height * 0.52],
      [width * 0.38, horizon + 4],
      [width * 0.62, height * 0.53],
      [width * 0.82, horizon],
      [width, height * 0.55]
    ], c.pink, 0.17);

    ridge([
      [0, height * 0.78],
      [width * 0.22, height * 0.67],
      [width * 0.42, height * 0.77],
      [width * 0.67, height * 0.65],
      [width, height * 0.76]
    ], c.primary, 0.20);

    // Horizon reflection
    for (let i = 0; i < 6; i++) {
      const y = height * (0.76 + i * 0.035);
      const inset = i * width * 0.035;

      ctx.beginPath();
      ctx.moveTo(cx - width * 0.18 + inset, y);
      ctx.lineTo(cx + width * 0.18 - inset, y);

      ctx.strokeStyle = i % 2 ? c.pink : c.primary;
      ctx.globalAlpha = 0.24;
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }

    ctx.globalAlpha = 1;
  }

  // ---------------------------------------------------
  // CUSTOM — ABSTRACT COLOR FLOW
  // Layered geometric ribbons using the chosen palette
  // ---------------------------------------------------

  function drawCustom(c) {
    const cx = width * 0.5;
    const cy = height * 0.5;
    const base = Math.min(width, height) * 0.28;

    softGlow(
      cx,
      cy,
      base * 1.8,
      c.primary,
      0.15
    );

    // Large flowing ribbon shapes
    for (let i = 0; i < 5; i++) {
      const offset = phase * (i % 2 ? 0.22 : -0.18) + i * 0.8;

      ctx.beginPath();

      ctx.moveTo(
        -width * 0.1,
        height * (0.25 + i * 0.12)
      );

      ctx.bezierCurveTo(
        width * 0.20,
        height * (0.05 + i * 0.12) + Math.sin(offset) * 18,
        width * 0.68,
        height * (0.85 - i * 0.10) + Math.cos(offset) * 18,
        width * 1.1,
        height * (0.40 + i * 0.08)
      );

      ctx.strokeStyle = i % 2 ? c.secondary : c.primary;
      ctx.globalAlpha = 0.27;
      ctx.lineWidth = 3 + (i % 2);
      ctx.stroke();
    }

    ctx.globalAlpha = 1;

    // Interwoven central arches
    for (let i = 0; i < 4; i++) {
      const radius = base * (0.45 + i * 0.17);

      ctx.beginPath();
      ctx.ellipse(
        cx,
        cy,
        radius * 1.4,
        radius * 0.62,
        phase * 0.08 + i * 0.18,
        0,
        TAU
      );

      ctx.strokeStyle = i % 2 ? c.secondary : c.primary;
      ctx.globalAlpha = 0.28;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    ctx.globalAlpha = 1;
  }


  // ---------------------------------------------------
  // MAIN DRAW
  // ---------------------------------------------------

  function draw() {
    if (!width || !height) return;

    clear();

    const c = colors();

    // Use the actual theme ID, not the display name.
    switch (activeTheme) {
      case "cosmic":
        drawCosmic(c);
        break;

      case "ocean":
        drawOcean(c);
        break;

      case "emerald":
        drawEmerald(c);
        break;

      case "lavender":
        drawLavender(c);
        break;

      case "sky":
        drawSky(c);
        break;

      case "sunrise":
        drawSunrise(c);
        break;

      case "custom":
      default:
        drawCustom(c);
        break;
    }
  }

  // ---------------------------------------------------
  // LOW-LOAD ANIMATION LOOP
  // ---------------------------------------------------

  function animate(timestamp) {
    animationFrame = null;

    if (document.hidden) return;

    if (timestamp - lastFrame >= FRAME_TIME) {
      const delta = lastFrame
        ? Math.min(timestamp - lastFrame, 100)
        : FRAME_TIME;

      lastFrame = timestamp;

      // Slow movement
      phase += delta * 0.00012;

      draw();
    }

    animationFrame = requestAnimationFrame(animate);
  }

  function start() {
    if (animationFrame !== null || document.hidden) return;

    lastFrame = 0;
    animationFrame = requestAnimationFrame(animate);
  }

  function stop() {
    if (animationFrame !== null) {
      cancelAnimationFrame(animationFrame);
      animationFrame = null;
    }
  }

  function visibilityChanged() {
    if (document.hidden) {
      stop();
    } else {
      start();
    }
  }

  window.addEventListener("resize", resize, {
    passive: true
  });

  document.addEventListener(
    "visibilitychange",
    visibilityChanged
  );

  resize();
  start();
}

neural();



/* =====================================================
   SIMULATED AI GRAPH
===================================================== */

function fakeAI() {
  if (!aiChart) return;

  const time = Date.now() / 1000;

  aiChart.data.labels.push(new Date().toLocaleTimeString());

  aiChart.data.datasets[0].data.push(
    45 + Math.sin(time / 4) * 18 + Math.random() * 10
  );

  if (aiChart.data.labels.length > 30) {
    aiChart.data.labels.shift();
    aiChart.data.datasets[0].data.shift();
  }

  aiChart.update("none");
}

setInterval(fakeAI, 1800);

/* =====================================================
   FIREBASE CONNECTION
===================================================== */

async function connectFirebase() {
  const config = {
    apiKey: $("fbKey")?.value.trim(),
    databaseURL: $("fbDb")?.value.trim(),
    projectId: $("fbProject")?.value.trim(),
    authDomain: ($("fbProject")?.value.trim() || "") + ".firebaseapp.com"
  };

  if (!config.apiKey || !config.databaseURL || !config.projectId) {
    setText("cloudState", "Please fill all Firebase fields.");
    return;
  }

  try {
    const app = initializeApp(config, "buddy-" + Date.now());

    auth = getAuth(app);
    await signInAnonymously(auth);

    db = getDatabase(app);

    setText(
      "cloudState",
      "Firebase connected. Listening for ESP32 telemetry…"
    );

    setText("conn", "CLOUD CONNECTED");

    onValue(ref(db, "buddy/telemetry"), snapshot => {
      const data = snapshot.val();
      if (!data) return;

      setText(
        "deviceNote",
        "Cloud device telemetry received · " +
        new Date(data.updatedAt || Date.now()).toLocaleTimeString()
      );

      if (data.freeHeap) {
        setText("heap", (data.freeHeap / 1024).toFixed(0) + " KB");
        setText("heapBig", (data.freeHeap / 1024).toFixed(0) + " KB");
      }

      if (data.rssi !== undefined) {
        setText("rssi", data.rssi + " dBm");
        setText("rssiBig", data.rssi + " dBm");
      }

      setText("device", "CLOUD ONLINE");
    });

  } catch (error) {
    console.error("Firebase connection error:", error);
    setText("cloudState", "Firebase connection failed: " + error.message);
  }
}

if ($("saveFirebase")) {
  $("saveFirebase").onclick = () => {
    const config = {
      apiKey: $("fbKey")?.value.trim(),
      databaseURL: $("fbDb")?.value.trim(),
      projectId: $("fbProject")?.value.trim()
    };

    if (!config.apiKey || !config.databaseURL || !config.projectId) {
      setText("cloudState", "Please fill all Firebase fields.");
      return;
    }

    localStorage.setItem("buddyFirebaseConfig", JSON.stringify(config));
    connectFirebase();
  };
}

const savedFirebase = JSON.parse(
  localStorage.getItem("buddyFirebaseConfig") || "null"
);

if (savedFirebase) {
  if ($("fbKey")) $("fbKey").value = savedFirebase.apiKey;
  if ($("fbDb")) $("fbDb").value = savedFirebase.databaseURL;
  if ($("fbProject")) $("fbProject").value = savedFirebase.projectId;

  connectFirebase();
}

/* =====================================================
   DEVICE BUTTONS
===================================================== */

if ($("refreshDevice")) {
  $("refreshDevice").onclick = refreshDevice;
}

if ($("exportCsv")) {
  $("exportCsv").onclick = () => {
    const rows = [
      "time,freeHeapKB,rssi",
      ...telemetry.map(x => `${x.t},${x.heap},${x.rssi}`)
    ];

    const link = document.createElement("a");

    link.href = URL.createObjectURL(
      new Blob([rows.join("\n")], { type: "text/csv" })
    );

    link.download = "buddy-telemetry.csv";
    link.click();

    URL.revokeObjectURL(link.href);
  };
}

/* =====================================================
   INITIALIZATION
===================================================== */

refreshDevice();
renderPomo();

setInterval(refreshDevice, 2500);

window.addEventListener("online", () => {
  setText("conn", "INTERNET AVAILABLE");
});

window.addEventListener("offline", () => {
  setText("conn", "OFFLINE");
});
