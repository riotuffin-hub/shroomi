import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getDatabase, ref, onValue, set, update } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";
import { getAuth, signInAnonymously } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

const $=id=>document.getElementById(id);
let db=null, auth=null, cloudReady=false, telemetry=[], weatherChart=null, telemetryChart=null, aiChart=null;
let deviceData=null, pomoLeft=1500, pomoTimer=null, alarmTimer=null, alarmAt=null;
const pages={overview:["AI DATA DEEP / NETWORK OVERVIEW","REAL-TIME DEVICE TELEMETRY & VISUAL SIMULATION"],weather:["WEATHER / ENVIRONMENT","LIVE CONDITIONS, HOURLY & WEEKLY FORECASTS"],time:["TIME / PRODUCTIVITY","WORLD CLOCK, ALARM & FOCUS TIMER"],analytics:["ANALYTICS / DATA STREAMS","DEVICE TELEMETRY & SIMULATED ACTIVITY"],settings:["SYSTEM SETTINGS","CLOUD CONNECTION & APPEARANCE"]};
document.querySelectorAll(".nav").forEach(b=>b.onclick=()=>{document.querySelectorAll(".nav").forEach(x=>x.classList.remove("active"));document.querySelectorAll(".section").forEach(x=>x.classList.remove("active"));b.classList.add("active");$(b.dataset.page).classList.add("active");$("pageTitle").textContent=pages[b.dataset.page][0];$("pageSub").textContent=pages[b.dataset.page][1]});
function uptime(s){return `${Math.floor(s/3600)}h ${Math.floor(s%3600/60)}m ${s%60}s`}
async function refreshDevice(){try{let r=await fetch("/api/status",{cache:"no-store"});if(!r.ok)throw Error("not local");deviceData=await r.json();$("device").textContent="ONLINE";$("ip").textContent=`AP ${deviceData.apIP} · LAN ${deviceData.staIP||"not connected"}`;$("heap").textContent=(deviceData.freeHeap/1024).toFixed(0)+" KB";$("heapBig").textContent=(deviceData.freeHeap/1024).toFixed(0)+" KB";$("uptime").textContent=uptime(deviceData.uptime);$("rssi").textContent=deviceData.staConnected?deviceData.rssi+" dBm":"AP MODE";$("rssiBig").textContent=deviceData.staConnected?deviceData.rssi+" dBm":"AP mode";$("signalbar").style.width=deviceData.staConnected?Math.max(5,Math.min(100,(deviceData.rssi+100)*2))+"%":"30%";$("network").textContent=deviceData.staConnected?"CONNECTED":"LOCAL AP";$("networkNote").textContent=deviceData.staConnected?"Router connection active":"Connect ESP32 to internet Wi-Fi";$("deviceInfo").textContent=`ESP32 online · free heap ${deviceData.freeHeap} bytes · uptime ${uptime(deviceData.uptime)} · AP ${deviceData.apIP} · LAN ${deviceData.staIP||"—"}`;addTelemetry(deviceData.freeHeap/1024,deviceData.rssi||0)}catch(e){$("device").textContent="CLOUD / WEB";$("ip").textContent="Local ESP32 endpoint not detected. Online website can still show cloud data.";$("deviceInfo").textContent="No local ESP32 endpoint. For remote device telemetry, configure Firebase in both website and firmware.";$("network").textContent=navigator.onLine?"INTERNET":"OFFLINE";$("networkNote").textContent="Browser connectivity";}}
function addTelemetry(heap,rssi){let t=new Date().toLocaleTimeString();telemetry.push({t,heap,rssi});if(telemetry.length>40)telemetry.shift();if(telemetryChart){telemetryChart.data.labels=telemetry.map(x=>x.t);telemetryChart.data.datasets[0].data=telemetry.map(x=>x.heap);telemetryChart.update("none")}}
function chart(id,label,color){return new Chart($(id),{type:"line",data:{labels:[],datasets:[{label,data:[],borderColor:color,backgroundColor:color+"22",fill:true,tension:.35,pointRadius:1}]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{labels:{color:"#aaa"}}},scales:{x:{ticks:{color:"#777",maxTicksLimit:7},grid:{color:"#292638"}},y:{ticks:{color:"#aaa"},grid:{color:"#292638"}}}}})}
if(window.Chart){weatherChart=chart("weatherChart","Temperature °C","#b45cff");telemetryChart=chart("telemetryChart","Free heap KB","#568dff");aiChart=chart("aiChart","Simulated activity","#d65bff");}
async function geocode(q){let u="https://geocoding-api.open-meteo.com/v1/search?name="+encodeURIComponent(q)+"&count=1&language=en&format=json";let r=await fetch(u);let d=await r.json();if(!d.results?.length)throw Error("Location not found");return d.results[0]}
function desc(c){if(c===0)return"Clear sky";if(c<=3)return"Partly cloudy";if(c===45||c===48)return"Fog";if(c>=51&&c<=67)return"Drizzle / rain";if(c>=80&&c<=82)return"Rain showers";if(c>=95)return"Thunderstorm";return"Cloudy"}

async function loadWeather(q = "Daet, Camarines Norte, Philippines") {
  try {
    $("weatherStatus").textContent = "Finding location…";

    const p = await geocode(q);

    const workerURL =
      "https://buddy-weather.efajeonkielp.workers.dev/";

    const url = new URL(workerURL);
    url.searchParams.set("lat", p.latitude);
    url.searchParams.set("lon", p.longitude);

    $("weatherStatus").textContent = "Connecting to Google Weather…";

    const response = await fetch(url);
    const data = await response.json();

    if (!response.ok) {
      throw Error(data.error || "Google Weather connection failed.");
    }

    const c = data.current;
    const hours = data.hourly.forecastHours || [];
    const days = data.daily.forecastDays || [];

    const temperature = c.temperature?.degrees;
    const humidity = c.relativeHumidity;
    const wind = c.wind?.speed?.value;
    const condition =
      c.weatherCondition?.description?.text || "Unknown conditions";

    if (temperature === undefined) {
      throw Error("Google Weather returned incomplete data.");
    }

    $("wtemp").textContent = temperature.toFixed(1) + "°";
  const locationName =
  p.name + ", " + (p.admin1 || p.country);

// Update the main dashboard location labels
if ($("mainLocation")) {
  $("mainLocation").textContent = locationName;
}

if ($("locationName")) {
  $("locationName").textContent = locationName;
}

// Update the WEATHER label in the dashboard
if ($("weatherLocationLabel")) {
  $("weatherLocationLabel").textContent =
    "WEATHER / " + p.name.toUpperCase();
}

$("wdesc").textContent = condition + " · " + locationName;

    $("whum").textContent =
      humidity !== undefined ? humidity + "%" : "--";

    $("wwind").textContent =
      wind !== undefined ? wind + " km/h" : "--";

    $("weatherStatus").textContent =
      "Google Weather · " + p.name + ", " + p.country;

    $("sideTemp").textContent = temperature.toFixed(1) + "°";
    $("sideWeather").textContent = condition;
    $("sideHum").textContent =
      humidity !== undefined ? humidity + "%" : "--";

    if (weatherChart) {
      weatherChart.data.labels = hours.map(h => {
        const d = h.displayDateTime;
        return d
          ? `${String(d.hours ?? 0).padStart(2, "0")}:00`
          : new Date(h.interval.startTime).toLocaleTimeString(
              [], { hour: "2-digit", minute: "2-digit" }
            );
      });

      weatherChart.data.datasets[0].data =
        hours.map(h => h.temperature?.degrees ?? null);

      weatherChart.update();
    }

    $("daily").innerHTML = days.map(day => {
      const date = day.displayDate;

      const dateText = date
        ? new Date(Date.UTC(
            date.year, date.month - 1, date.day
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

      return `${dateText} — ${description}, ${low}° / ${high}°`;
    }).join("<br>");

    if (!days.length) {
      $("daily").textContent = "Forecast unavailable.";
    }

  } catch (error) {
    console.error("BUDDY Weather Error:", error);
    $("weatherStatus").textContent = error.message;
    $("wdesc").textContent = "Weather unavailable";
  }
}

const WEATHER_CITY_KEY = "buddyWeatherCity";

$("searchWeather").onclick = () => {
  const city = $("city").value.trim();

  if (!city) return;

  localStorage.setItem(WEATHER_CITY_KEY, city);
  loadWeather(city);
};

const savedWeatherCity =
  localStorage.getItem(WEATHER_CITY_KEY) || "Daet";

$("city").value = savedWeatherCity;
loadWeather(savedWeatherCity);
function clocks(){let now=new Date();$("localClock").textContent=now.toLocaleTimeString("en-PH");$("localDate").textContent=now.toLocaleDateString("en-PH",{weekday:"long",year:"numeric",month:"long",day:"numeric"});$("sideClock").textContent=now.toLocaleTimeString("en-PH",{hour:"2-digit",minute:"2-digit"});$("sideDate").textContent=now.toLocaleDateString("en-PH");let tz=$("tz").value;$("worldClock").textContent=new Intl.DateTimeFormat("en-US",{timeZone:tz,hour:"2-digit",minute:"2-digit",second:"2-digit"}).format(now);$("worldDate").textContent=new Intl.DateTimeFormat("en-US",{timeZone:tz,dateStyle:"full"}).format(now);if(alarmAt&&now>=alarmAt){alarmAt=null;$("alarmStatus").textContent="ALARM!";alert("BUDDY alarm!");}}
setInterval(clocks,1000);clocks();$("tz").onchange=clocks;
function renderPomo(){$("pomo").textContent=String(Math.floor(pomoLeft/60)).padStart(2,"0")+":"+String(pomoLeft%60).padStart(2,"0")}
$("pomoStart").onclick=()=>{if(pomoTimer){clearInterval(pomoTimer);pomoTimer=null;$("pomoStart").textContent="Resume";return}if(pomoLeft<=0)pomoLeft=Math.max(1,Number($("focusMin").value))*60;$("pomoStart").textContent="Pause";pomoTimer=setInterval(()=>{pomoLeft--;renderPomo();if(pomoLeft<=0){clearInterval(pomoTimer);pomoTimer=null;$("pomoStart").textContent="Start";$("pomoState").textContent="Session complete";alert("Focus session complete!")}},1000)};
$("pomoReset").onclick=()=>{clearInterval(pomoTimer);pomoTimer=null;pomoLeft=Math.max(1,Number($("focusMin").value))*60;$("pomoStart").textContent="Start";$("pomoState").textContent="Focus session";renderPomo()};
$("setAlarm").onclick=()=>{let v=$("alarmTime").value;if(!v)return;let [h,m]=v.split(":").map(Number),n=new Date();alarmAt=new Date();alarmAt.setHours(h,m,0,0);if(alarmAt<=n)alarmAt.setDate(alarmAt.getDate()+1);$("alarmStatus").textContent="Alarm set for "+alarmAt.toLocaleString()};
$("clearAlarm").onclick=()=>{alarmAt=null;$("alarmStatus").textContent="No alarm set"};
document.querySelectorAll(".swatch").forEach(b=>b.onclick=()=>{let a=b.dataset.accent;document.documentElement.style.setProperty("--accent",a);document.documentElement.style.setProperty("--purple",`rgb(${a})`);localStorage.setItem("buddyAccent",a)});let saved=localStorage.getItem("buddyAccent");if(saved)document.documentElement.style.setProperty("--purple",`rgb(${saved})`);
function neural(){let c=$("neural"),x=c.getContext("2d"),w,h,t=0;function size(){let r=c.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,2);w=r.width;h=r.height;c.width=w*d;c.height=h*d;x.setTransform(d,0,0,d,0,0)}window.addEventListener("resize",size);size();function frame(){x.clearRect(0,0,w,h);t+=.009;for(let k=0;k<38;k++){let ph=k*.17+t*(k%2?1:-.7),base=45+k*2.6;x.beginPath();for(let j=0;j<=220;j++){let a=j/220*Math.PI*2,rad=(base+Math.sin(a*3+ph)*12+Math.cos(a*5-t*2)*7)*Math.min(w,h)*.0032,px=w*.5+Math.cos(a+ph*.08)*rad*1.35,py=h*.51+Math.sin(a+ph*.08)*rad*.68;j?x.lineTo(px,py):x.moveTo(px,py)}x.strokeStyle=`hsla(${270+k%12*2},100%,70%,.18)`;x.lineWidth=k%7===0?1.6:.8;x.shadowBlur=12;x.shadowColor="#b54cff";x.stroke()}x.shadowBlur=0;requestAnimationFrame(frame)}frame()}neural();
function fakeAI(){if(aiChart){let n=Date.now()/1000;aiChart.data.labels.push(new Date().toLocaleTimeString());aiChart.data.datasets[0].data.push(45+Math.sin(n/4)*18+Math.random()*10);if(aiChart.data.labels.length>30){aiChart.data.labels.shift();aiChart.data.datasets[0].data.shift()}aiChart.update("none")}}setInterval(fakeAI,1800);
async function connectFirebase(){let cfg={apiKey:$("fbKey").value.trim(),databaseURL:$("fbDb").value.trim(),projectId:$("fbProject").value.trim(),authDomain:$("fbProject").value.trim()+".firebaseapp.com"};if(!cfg.apiKey||!cfg.databaseURL||!cfg.projectId){$("cloudState").textContent="Please fill all Firebase fields.";return}try{let app=initializeApp(cfg,"buddy-"+Date.now());auth=getAuth(app);await signInAnonymously(auth);db=getDatabase(app);cloudReady=true;$("cloudState").textContent="Firebase connected. Listening for ESP32 telemetry…";$("conn").textContent="CLOUD CONNECTED";onValue(ref(db,"buddy/telemetry"),snap=>{let d=snap.val();if(d){$("deviceNote").textContent="Cloud device telemetry received · "+new Date(d.updatedAt||Date.now()).toLocaleTimeString();if(d.freeHeap){$("heap").textContent=(d.freeHeap/1024).toFixed(0)+" KB";$("heapBig").textContent=(d.freeHeap/1024).toFixed(0)+" KB"}if(d.rssi!==undefined){$("rssi").textContent=d.rssi+" dBm";$("rssiBig").textContent=d.rssi+" dBm"}}});}catch(e){$("cloudState").textContent="Firebase connection failed: "+e.message;}}
$("saveFirebase").onclick=connectFirebase;
$("refreshDevice").onclick=refreshDevice;
$("exportCsv").onclick=()=>{let rows=["time,freeHeapKB,rssi",...telemetry.map(x=>`${x.t},${x.heap},${x.rssi}`)];let a=document.createElement("a");a.href=URL.createObjectURL(new Blob([rows.join("\n")],{type:"text/csv"}));a.download="buddy-telemetry.csv";a.click()};
refreshDevice();
renderPomo();
setInterval(refreshDevice,2500);
window.addEventListener("online",()=>{$("conn").textContent="INTERNET AVAILABLE"});window.addEventListener("offline",()=>{$("conn").textContent="OFFLINE"});
// BUDDY: Save Firebase settings and reconnect after reopening.
$("saveFirebase").onclick = () => {
  const config = {
    apiKey: $("fbKey").value.trim(),
    databaseURL: $("fbDb").value.trim(),
    projectId: $("fbProject").value.trim()
  };

  if (!config.apiKey || !config.databaseURL || !config.projectId) {
    $("cloudState").textContent = "Please fill all Firebase fields.";
    return;
  }

  localStorage.setItem("buddyFirebaseConfig", JSON.stringify(config));
  connectFirebase();
};

// Restore saved Firebase settings when the website opens.
const savedFirebase = JSON.parse(
  localStorage.getItem("buddyFirebaseConfig") || "null"
);

if (savedFirebase) {
  $("fbKey").value = savedFirebase.apiKey;
  $("fbDb").value = savedFirebase.databaseURL;
  $("fbProject").value = savedFirebase.projectId;
  connectFirebase();
}
