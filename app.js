
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getDatabase,
  ref,
  onValue
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";
import {
  getAuth,
  signInAnonymously
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

const $ = id => document.getElementById(id);
const setText = (id, value) => {
  const element = $(id);
  if (element) element.textContent = value;
};

let db = null;
let auth = null;
let cloudReady = false;
let telemetry = [];
let weatherChart = null;
let telemetryChart = null;
let aiChart = null;
let deviceData = null;

let pomoLeft = 1500;
let pomoTimer = null;
let alarmTimer = null;
let alarmAt = null;
let weatherRequestId = 0;

const WEATHER_CITY_KEY = "buddyWeatherCity";
const THEME_KEY = "buddyThemeColor";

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

// NAVIGATION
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

// DEVICE INFORMATION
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

// TELEMETRY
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

// CHARTS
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
        pointRadius: 1
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          labels: { color: "#aaa" }
        }
      },
      scales: {
        x: {
          ticks: { color: "#777", maxTicksLimit: 7 },
          grid: { color: "#292638" }
        },
        y: {
          ticks: { color: "#aaa" },
          grid: { color: "#292638" }
        }
      }
    }
  });
}

if (window.Chart) {
  weatherChart = chart("weatherChart", "Temperature °C", "#b45cff");
  telemetryChart = chart("telemetryChart", "Free heap KB", "#568dff");
  aiChart = chart("aiChart", "Simulated activity", "#d65bff");
}

// WEATHER SYMBOLS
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

// LOCATION SEARCH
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

// GOOGLE WEATHER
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

    // MAIN WEATHER PAGE
    setText("wtemp", temperature.toFixed(1) + "°");
    setText("wdesc", condition + " · " + locationName);
    setText("whum", humidity !== undefined ? humidity + "%" : "--");
    setText("wwind", wind !== undefined ? wind + " km/h" : "--");
    setText("weatherIcon", symbol);

    setText("weatherStatus", "Google Weather · " + locationName);

    // DASHBOARD WEATHER CARD
    setText("sideTemp", temperature.toFixed(1) + "°");
    setText("sideWeather", condition);
    setText("sideHum", humidity !== undefined ? humidity + "%" : "--");
    setText("sideWeatherIcon", symbol);

    if (showLocation) {
      setText("weatherLocationLabel", "WEATHER / " + place.name.toUpperCase());
    }

    // HOURLY FORECAST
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

    // DAILY FORECAST WITH WEATHER SYMBOLS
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

// CITY SEARCH AND SAVING
const searchWeatherButton = $("searchWeather");

if (searchWeatherButton) {
  searchWeatherButton.onclick = () => {
    const city = $("city")?.value.trim();
    if (!city) return;

    localStorage.setItem(WEATHER_CITY_KEY, city);
    loadWeather(city, true);
  };
}

// RESTORE SAVED CITY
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

// CLOCKS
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

// POMODORO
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

// ALARM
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

// CUSTOM THEME COLORS
function applyTheme(hex) {
  if (!hex || !/^#[0-9a-fA-F]{6}$/.test(hex)) return;

  const clean = hex.substring(1);

  const red = parseInt(clean.substring(0, 2), 16);
  const green = parseInt(clean.substring(2, 4), 16);
  const blue = parseInt(clean.substring(4, 6), 16);

  document.documentElement.style.setProperty(
    "--accent",
    `${red},${green},${blue}`
  );

  document.documentElement.style.setProperty(
    "--purple",
    hex
  );

  localStorage.setItem(THEME_KEY, hex);

  if ($("themeColor")) {
    $("themeColor").value = hex;
  }
}

// PRESET COLOR BUTTONS
document.querySelectorAll(".swatch").forEach(button => {
  button.onclick = () => {
    const values = button.dataset.accent.split(",").map(Number);

    const hex = "#" + values.map(value =>
      Math.max(0, Math.min(255, value))
        .toString(16)
        .padStart(2, "0")
    ).join("");

    applyTheme(hex);
  };
});

// CUSTOM COLOR PICKER
if ($("themeColor")) {
  $("themeColor").addEventListener("input", event => {
    applyTheme(event.target.value);
  });
}

// RESTORE PREVIOUS THEME
const savedTheme = localStorage.getItem(THEME_KEY);

if (savedTheme) {
  applyTheme(savedTheme);
} else {
  // Keep compatibility with your old saved theme setting.
  const oldAccent = localStorage.getItem("buddyAccent");

  if (oldAccent) {
    const hex = "#" + oldAccent.split(",").map(value =>
      Number(value).toString(16).padStart(2, "0")
    ).join("");

    applyTheme(hex);
  } else {
    applyTheme("#b45cff");
  }
}

// NEURAL ANIMATION
function neural() {
  const canvas = $("neural");
  if (!canvas) return;

  const context = canvas.getContext("2d");

  let width;
  let height;
  let time = 0;

  function size() {
    const rect = canvas.getBoundingClientRect();
    const ratio = Math.min(devicePixelRatio || 1, 2);

    width = rect.width;
    height = rect.height;

    canvas.width = width * ratio;
    canvas.height = height * ratio;

    context.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  window.addEventListener("resize", size);
  size();

  function frame() {
    context.clearRect(0, 0, width, height);
    time += 0.009;

    for (let k = 0; k < 38; k++) {
      const phase = k * 0.17 + time * (k % 2 ? 1 : -0.7);
      const base = 45 + k * 2.6;

      context.beginPath();

      for (let j = 0; j <= 220; j++) {
        const angle = j / 220 * Math.PI * 2;

        const radius =
          (base +
            Math.sin(angle * 3 + phase) * 12 +
            Math.cos(angle * 5 - time * 2) * 7) *
          Math.min(width, height) * 0.0032;

        const x =
          width * 0.5 +
          Math.cos(angle + phase * 0.08) * radius * 1.35;

        const y =
          height * 0.51 +
          Math.sin(angle + phase * 0.08) * radius * 0.68;

        if (j) context.lineTo(x, y);
        else context.moveTo(x, y);
      }

      context.strokeStyle =
        `hsla(${270 + k % 12 * 2},100%,70%,.18)`;

      context.lineWidth = k % 7 === 0 ? 1.6 : 0.8;
      context.shadowBlur = 12;
      context.shadowColor = "#b54cff";
      context.stroke();
    }

    context.shadowBlur = 0;
    requestAnimationFrame(frame);
  }

  frame();
}

neural();

// SIMULATED AI GRAPH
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

// FIREBASE CONNECTION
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
    cloudReady = true;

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
    });

  } catch (error) {
    setText("cloudState", "Firebase connection failed: " + error.message);
  }
}

// SAVE FIREBASE SETTINGS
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

// RESTORE FIREBASE SETTINGS
const savedFirebase = JSON.parse(
  localStorage.getItem("buddyFirebaseConfig") || "null"
);

if (savedFirebase) {
  if ($("fbKey")) $("fbKey").value = savedFirebase.apiKey;
  if ($("fbDb")) $("fbDb").value = savedFirebase.databaseURL;
  if ($("fbProject")) $("fbProject").value = savedFirebase.projectId;

  connectFirebase();
}

// DEVICE BUTTONS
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

// INITIALIZATION
refreshDevice();
renderPomo();

setInterval(refreshDevice, 2500);

window.addEventListener("online", () => {
  setText("conn", "INTERNET AVAILABLE");
});

window.addEventListener("offline", () => {
  setText("conn", "OFFLINE");
});
