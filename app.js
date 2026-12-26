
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

    $(button.dataset.page).classList.add("active");

    $("pageTitle").textContent = pages[button.dataset.page][0];
    $("pageSub").textContent = pages[button.dataset.page][1];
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

    $("device").textContent = "ONLINE";

    $("ip").textContent =
      `AP ${deviceData.apIP} · LAN ${deviceData.staIP || "not connected"}`;

    $("heap").textContent =
      (deviceData.freeHeap / 1024).toFixed(0) + " KB";

    $("heapBig").textContent =
      (deviceData.freeHeap / 1024).toFixed(0) + " KB";

    $("uptime").textContent = uptime(deviceData.uptime);

    $("rssi").textContent =
      deviceData.staConnected
        ? deviceData.rssi + " dBm"
        : "AP MODE";

    $("rssiBig").textContent =
      deviceData.staConnected
        ? deviceData.rssi + " dBm"
        : "AP mode";

    $("signalbar").style.width =
      deviceData.staConnected
        ? Math.max(5, Math.min(100, (deviceData.rssi + 100) * 2)) + "%"
        : "30%";

    $("network").textContent =
      deviceData.staConnected ? "CONNECTED" : "LOCAL AP";

    $("networkNote").textContent =
      deviceData.staConnected
        ? "Router connection active"
        : "Connect ESP32 to internet Wi-Fi";

    $("deviceInfo").textContent =
      `ESP32 online · free heap ${deviceData.freeHeap} bytes · uptime ${uptime(deviceData.uptime)} · AP ${deviceData.apIP} · LAN ${deviceData.staIP || "—"}`;

    addTelemetry(
      deviceData.freeHeap / 1024,
      deviceData.rssi || 0
    );

  } catch (error) {
    $("device").textContent = "CLOUD / WEB";

    $("ip").textContent =
      "Local ESP32 endpoint not detected. Online website can still show cloud data.";

    $("deviceInfo").textContent =
      "No local ESP32 endpoint. For remote device telemetry, configure Firebase in both website and firmware.";

    $("network").textContent =
      navigator.onLine ? "INTERNET" : "OFFLINE";

    $("networkNote").textContent = "Browser connectivity";
  }
}

// TELEMETRY
function addTelemetry(heap, rssi) {
  const time = new Date().toLocaleTimeString();

  telemetry.push({
    t: time,
    heap,
    rssi
  });

  if (telemetry.length > 40) {
    telemetry.shift();
  }

  if (telemetryChart) {
    telemetryChart.data.labels = telemetry.map(x => x.t);

    telemetryChart.data.datasets[0].data =
      telemetry.map(x => x.heap);

    telemetryChart.update("none");
  }
}

// CHARTS
function chart(id, label, color) {
  return new Chart($(id), {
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
          labels: {
            color: "#aaa"
          }
        }
      },

      scales: {
        x: {
          ticks: {
            color: "#777",
            maxTicksLimit: 7
          },
          grid: {
            color: "#292638"
          }
        },

        y: {
          ticks: {
            color: "#aaa"
          },
          grid: {
            color: "#292638"
          }
        }
      }
    }
  });
}

if (window.Chart) {
  weatherChart = chart(
    "weatherChart",
    "Temperature °C",
    "#b45cff"
  );

  telemetryChart = chart(
    "telemetryChart",
    "Free heap KB",
    "#568dff"
  );

  aiChart = chart(
    "aiChart",
    "Simulated activity",
    "#d65bff"
  );
}

// LOCATION SEARCH
async function geocode(query) {
  const url =
    "https://geocoding-api.open-meteo.com/v1/search?name=" +
    encodeURIComponent(query) +
    "&count=1&language=en&format=json";

  const response = await fetch(url);
  const data = await response.json();

  if (!data.results?.length) {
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
    $("weatherStatus").textContent = "Finding location…";

    const place = await geocode(query);

    if (requestId !== weatherRequestId) return;

    const workerURL =
      "https://buddy-weather.efajeonkielp.workers.dev/";

    const url = new URL(workerURL);

    url.searchParams.set("lat", place.latitude);
    url.searchParams.set("lon", place.longitude);

    $("weatherStatus").textContent =
      "Connecting to Google Weather…";

    const response = await fetch(url);
    const data = await response.json();

    if (requestId !== weatherRequestId) return;

    if (!response.ok) {
      throw Error(
        data.error || "Google Weather connection failed."
      );
    }

    const current = data.current;

    const hours =
      data.hourly?.forecastHours || [];

    const days =
      data.daily?.forecastDays || [];

    if (!current) {
      throw Error("Google Weather returned incomplete data.");
    }

    const temperature =
      current.temperature?.degrees;

    const humidity =
      current.relativeHumidity;

    const wind =
      current.wind?.speed?.value;

    const condition =
      current.weatherCondition?.description?.text ||
      "Unknown conditions";

    if (temperature === undefined) {
      throw Error("Google Weather returned incomplete data.");
    }

    const locationName =
      place.name + ", " + (place.admin1 || place.country);

    // CURRENT WEATHER
    $("wtemp").textContent =
      temperature.toFixed(1) + "°";

    $("wdesc").textContent =
      condition + " · " + locationName;

    $("whum").textContent =
      humidity !== undefined ? humidity + "%" : "--";

    $("wwind").textContent =
      wind !== undefined ? wind + " km/h" : "--";

    $("weatherStatus").textContent =
      "Google Weather · " + locationName;

    // RIGHT-SIDE DASHBOARD WEATHER
    $("sideTemp").textContent =
      temperature.toFixed(1) + "°";

    $("sideWeather").textContent = condition;

    $("sideHum").textContent =
      humidity !== undefined ? humidity + "%" : "--";

    // UPDATE LOCATION LABEL ONLY WHEN A CITY WAS SAVED
    // OR THE USER EXPLICITLY SEARCHED FOR ONE.
    if (showLocation) {
      $("weatherLocationLabel").textContent =
        "WEATHER / " + place.name.toUpperCase();
    }

    // HOURLY FORECAST
    if (weatherChart) {
      weatherChart.data.labels = hours.map(hour => {
        const date = hour.displayDateTime;

        return date
          ? `${String(date.hours ?? 0).padStart(2, "0")}:00`
          : new Date(hour.interval.startTime).toLocaleTimeString(
              [],
              {
                hour: "2-digit",
                minute: "2-digit"
              }
            );
      });

      weatherChart.data.datasets[0].data =
        hours.map(hour =>
          hour.temperature?.degrees ?? null
        );

      weatherChart.update();
    }

    // DAILY FORECAST
    $("daily").innerHTML = days.map(day => {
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

      const low =
        day.minTemperature?.degrees ?? "--";

      const high =
        day.maxTemperature?.degrees ?? "--";

      return `${dateText} — ${description}, ${low}° / ${high}°`;
    }).join("<br>");

    if (!days.length) {
      $("daily").textContent = "Forecast unavailable.";
    }

  } catch (error) {
    if (requestId !== weatherRequestId) return;

    console.error("BUDDY Weather Error:", error);

    $("weatherStatus").textContent = error.message;
    $("wdesc").textContent = "Weather unavailable";
  }
}

// CITY SEARCH AND SAVING
$("searchWeather").onclick = () => {
  const city = $("city").value.trim();

  if (!city) return;

  localStorage.setItem(WEATHER_CITY_KEY, city);

  // Show the selected city in the dashboard label.
  loadWeather(city, true);
};

// RESTORE SAVED CITY
const savedWeatherCity =
  localStorage.getItem(WEATHER_CITY_KEY);

if (savedWeatherCity) {
  $("city").value = savedWeatherCity;

  loadWeather(savedWeatherCity, true);

} else {
  $("city").value = "Daet, Camarines Norte, Philippines";

  // Load Daet weather initially, but keep the label as WEATHER.
  loadWeather("Daet, Camarines Norte, Philippines", false);
}

// CLOCKS
function clocks() {
  const now = new Date();

  $("localClock").textContent =
    now.toLocaleTimeString("en-PH");

  $("localDate").textContent =
    now.toLocaleDateString("en-PH", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric"
    });

  $("sideClock").textContent =
    now.toLocaleTimeString("en-PH", {
      hour: "2-digit",
      minute: "2-digit"
    });

  $("sideDate").textContent =
    now.toLocaleDateString("en-PH");

  const timezone = $("tz").value;

  $("worldClock").textContent =
    new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit"
    }).format(now);

  $("worldDate").textContent =
    new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      dateStyle: "full"
    }).format(now);

  if (alarmAt && now >= alarmAt) {
    alarmAt = null;
    $("alarmStatus").textContent = "ALARM!";
    alert("BUDDY alarm!");
  }
}

setInterval(clocks, 1000);
clocks();

$("tz").onchange = clocks;

// POMODORO
function renderPomo() {
  $("pomo").textContent =
    String(Math.floor(pomoLeft / 60)).padStart(2, "0") +
    ":" +
    String(pomoLeft % 60).padStart(2, "0");
}

$("pomoStart").onclick = () => {
  if (pomoTimer) {
    clearInterval(pomoTimer);
    pomoTimer = null;

    $("pomoStart").textContent = "Resume";
    return;
  }

  if (pomoLeft <= 0) {
    pomoLeft = Math.max(1, Number($("focusMin").value)) * 60;
  }

  $("pomoStart").textContent = "Pause";

  pomoTimer = setInterval(() => {
    pomoLeft--;
    renderPomo();

    if (pomoLeft <= 0) {
      clearInterval(pomoTimer);
      pomoTimer = null;

      $("pomoStart").textContent = "Start";
      $("pomoState").textContent = "Session complete";

      alert("Focus session complete!");
    }
  }, 1000);
};

$("pomoReset").onclick = () => {
  clearInterval(pomoTimer);
  pomoTimer = null;

  pomoLeft = Math.max(1, Number($("focusMin").value)) * 60;

  $("pomoStart").textContent = "Start";
  $("pomoState").textContent = "Focus session";

  renderPomo();
};

// ALARM
$("setAlarm").onclick = () => {
  const value = $("alarmTime").value;

  if (!value) return;

  const [hour, minute] = value.split(":").map(Number);

  const now = new Date();

  alarmAt = new Date();

  alarmAt.setHours(hour, minute, 0, 0);

  if (alarmAt <= now) {
    alarmAt.setDate(alarmAt.getDate() + 1);
  }

  $("alarmStatus").textContent =
    "Alarm set for " + alarmAt.toLocaleString();
};

$("clearAlarm").onclick = () => {
  alarmAt = null;
  $("alarmStatus").textContent = "No alarm set";
};

// THEMES
document.querySelectorAll(".swatch").forEach(button => {
  button.onclick = () => {
    const accent = button.dataset.accent;

    document.documentElement.style.setProperty(
      "--accent",
      accent
    );

    document.documentElement.style.setProperty(
      "--purple",
      `rgb(${accent})`
    );

    localStorage.setItem("buddyAccent", accent);
  };
});

const savedAccent = localStorage.getItem("buddyAccent");

if (savedAccent) {
  document.documentElement.style.setProperty(
    "--accent",
    savedAccent
  );

  document.documentElement.style.setProperty(
    "--purple",
    `rgb(${savedAccent})`
  );
}

// NEURAL ANIMATION
function neural() {
  const canvas = $("neural");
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

    context.setTransform(
      ratio, 0, 0, ratio, 0, 0
    );
  }

  window.addEventListener("resize", size);

  size();

  function frame() {
    context.clearRect(0, 0, width, height);

    time += 0.009;

    for (let k = 0; k < 38; k++) {
      const phase =
        k * 0.17 + time * (k % 2 ? 1 : -0.7);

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

        if (j) {
          context.lineTo(x, y);
        } else {
          context.moveTo(x, y);
        }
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

  aiChart.data.labels.push(
    new Date().toLocaleTimeString()
  );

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
    apiKey: $("fbKey").value.trim(),
    databaseURL: $("fbDb").value.trim(),
    projectId: $("fbProject").value.trim(),
    authDomain:
      $("fbProject").value.trim() + ".firebaseapp.com"
  };

  if (
    !config.apiKey ||
    !config.databaseURL ||
    !config.projectId
  ) {
    $("cloudState").textContent =
      "Please fill all Firebase fields.";

    return;
  }

  try {
    const app = initializeApp(
      config,
      "buddy-" + Date.now()
    );

    auth = getAuth(app);

    await signInAnonymously(auth);

    db = getDatabase(app);

    cloudReady = true;

    $("cloudState").textContent =
      "Firebase connected. Listening for ESP32 telemetry…";

    $("conn").textContent = "CLOUD CONNECTED";

    onValue(ref(db, "buddy/telemetry"), snapshot => {
      const data = snapshot.val();

      if (!data) return;

      $("deviceNote").textContent =
        "Cloud device telemetry received · " +
        new Date(data.updatedAt || Date.now()).toLocaleTimeString();

      if (data.freeHeap) {
        $("heap").textContent =
          (data.freeHeap / 1024).toFixed(0) + " KB";

        $("heapBig").textContent =
          (data.freeHeap / 1024).toFixed(0) + " KB";
      }

      if (data.rssi !== undefined) {
        $("rssi").textContent = data.rssi + " dBm";
        $("rssiBig").textContent = data.rssi + " dBm";
      }
    });

  } catch (error) {
    $("cloudState").textContent =
      "Firebase connection failed: " + error.message;
  }
}

// SAVE FIREBASE SETTINGS
$("saveFirebase").onclick = () => {
  const config = {
    apiKey: $("fbKey").value.trim(),
    databaseURL: $("fbDb").value.trim(),
    projectId: $("fbProject").value.trim()
  };

  if (
    !config.apiKey ||
    !config.databaseURL ||
    !config.projectId
  ) {
    $("cloudState").textContent =
      "Please fill all Firebase fields.";

    return;
  }

  localStorage.setItem(
    "buddyFirebaseConfig",
    JSON.stringify(config)
  );

  connectFirebase();
};

// RESTORE FIREBASE SETTINGS
const savedFirebase = JSON.parse(
  localStorage.getItem("buddyFirebaseConfig") || "null"
);

if (savedFirebase) {
  $("fbKey").value = savedFirebase.apiKey;
  $("fbDb").value = savedFirebase.databaseURL;
  $("fbProject").value = savedFirebase.projectId;

  connectFirebase();
}

// DEVICE BUTTONS
$("refreshDevice").onclick = refreshDevice;

$("exportCsv").onclick = () => {
  const rows = [
    "time,freeHeapKB,rssi",
    ...telemetry.map(x =>
      `${x.t},${x.heap},${x.rssi}`
    )
  ];

  const link = document.createElement("a");

  link.href = URL.createObjectURL(
    new Blob([rows.join("\n")], {
      type: "text/csv"
    })
  );

  link.download = "buddy-telemetry.csv";
  link.click();

  URL.revokeObjectURL(link.href);
};

// INITIALIZATION
refreshDevice();
renderPomo();

setInterval(refreshDevice, 2500);

window.addEventListener("online", () => {
  $("conn").textContent = "INTERNET AVAILABLE";
});

window.addEventListener("offline", () => {
  $("conn").textContent = "OFFLINE";
});
