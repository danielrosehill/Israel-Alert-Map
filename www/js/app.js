/**
 * Israel Alert Map — Real-time Pikud HaOref alert geo-visualization
 * Tabs: National Map, Jerusalem Close-Up, Latest Alerts, Settings
 */

// ── Configuration ────────────────────────────────────────────────────────────

const OREF_ALERTS_URL = "https://www.oref.org.il/WarningMessages/alert/alerts.json";
const POLL_INTERVAL = 15000;
const ALERT_PERSIST_MS = 30 * 60 * 1000;
const GREEN_DURATION_MS = 60 * 1000;
const MAX_ALERT_CARDS = 100;
const AUTO_ZOOM_RESET_DELAY = 30000;
const LOCAL_ALERT_MIN_DISPLAY = 30000;

const TILE_URL = "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png";
const TILE_ATTR = '&copy; <a href="https://carto.com/">CARTO</a> &copy; <a href="https://www.openstreetmap.org/copyright">OSM</a>';

const ISRAEL_CENTER = [31.4, 34.8];
const ISRAEL_ZOOM = 8;
const JERUSALEM_CENTER = [31.78, 35.22];
const JERUSALEM_ZOOM = 13;

const CATEGORY_COLORS = {
  1: "#e94560", 2: "#e94560", 3: "#e94560", 4: "#e94560",
  6: "#e94560", 7: "#e94560", 8: "#e94560", 9: "#e94560",
  10: "#e94560", 11: "#e94560", 12: "#e94560",
  13: "#4ecca3", 14: "#ff9800",
};

const CATEGORY_LABELS = {
  1: "Rockets", 2: "UAV", 3: "Chemical", 4: "Warning",
  6: "UAV", 7: "Earthquake", 8: "Earthquake", 9: "CBRNE",
  10: "Infiltration", 11: "Tsunami", 12: "Hazmat",
  13: "All Clear", 14: "Early Warning",
};

const TITLE_TRANSLATIONS = {
  "ירי רקטות וטילים": "Rockets & Missiles",
  "חדירת כלי טיס עוין": "Hostile UAV",
  "חדירת כלי טיס": "Aircraft Intrusion",
  "חדירת מחבלים": "Infiltration",
  "רעידת אדמה": "Earthquake",
  "צונאמי": "Tsunami",
  "חומרים מסוכנים": "Hazmat",
  "אירוע רדיולוגי": "Radiological",
  "התרעת קדם": "Pre-Warning",
  "ירי רקטות": "Rocket Fire",
  "טיל בליסטי": "Ballistic Missile",
  "כלי טיס עוין": "Hostile UAV",
  "היכנסו למרחב המוגן": "Enter Shelter",
  "היכנס למרחב המוגן": "Enter Shelter",
  "הגיעו למרחב המוגן": "Reach Shelter",
  "התרחקו מהחוף": "Move From Shore",
  "ניתן לצאת מהמרחב המוגן אך יש להישאר בקרבתו": "May Leave Shelter",
  "האירוע הסתיים": "All Clear",
};

const SHELTER_TITLES = [
  "האירוע הסתיים",
  "ניתן לצאת מהמרחב המוגן אך יש להישאר בקרבתו",
  "סיום שהייה בסמיכות למרחב המוגן",
  "יש לשהות בסמיכות למרחב המוגן",
  "מגן אך יש להישאר בקרבתו",
];

const SEVERITY_LEVELS = [
  { min: 0,   max: 0,   label: "No Active Threats", color: "#4ecca3" },
  { min: 1,   max: 10,  label: "Low",               color: "#ffeb3b" },
  { min: 11,  max: 50,  label: "Moderate",           color: "#ff9800" },
  { min: 51,  max: 100, label: "Elevated",           color: "#ff5722" },
  { min: 101, max: 200, label: "High",               color: "#e94560" },
  { min: 201, max: 9999,label: "Severe",             color: "#d32f2f" },
];

const AREA_OPTIONS = [
  { he: "\u05d9\u05e8\u05d5\u05e9\u05dc\u05d9\u05dd - \u05d3\u05e8\u05d5\u05dd", en: "Jerusalem South" },
  { he: "\u05d9\u05e8\u05d5\u05e9\u05dc\u05d9\u05dd - \u05de\u05e8\u05db\u05d6", en: "Jerusalem Center" },
  { he: "\u05d9\u05e8\u05d5\u05e9\u05dc\u05d9\u05dd - \u05e6\u05e4\u05d5\u05df", en: "Jerusalem North" },
  { he: "\u05d9\u05e8\u05d5\u05e9\u05dc\u05d9\u05dd - \u05de\u05e2\u05e8\u05d1", en: "Jerusalem West" },
  { he: "\u05d9\u05e8\u05d5\u05e9\u05dc\u05d9\u05dd - \u05de\u05d6\u05e8\u05d7", en: "Jerusalem East" },
  { he: "\u05ea\u05dc \u05d0\u05d1\u05d9\u05d1 - \u05de\u05e8\u05db\u05d6 \u05d4\u05e2\u05d9\u05e8", en: "Tel Aviv Center" },
  { he: "\u05d7\u05d9\u05e4\u05d4 - \u05db\u05e8\u05de\u05dc \u05d5\u05e2\u05d9\u05e8 \u05ea\u05d7\u05ea\u05d9\u05ea", en: "Haifa" },
  { he: "\u05d1\u05d0\u05e8 \u05e9\u05d1\u05e2 - \u05de\u05e2\u05e8\u05d1", en: "Beer Sheva" },
];

const DEFAULT_POLY_STYLE = {
  color: "transparent", weight: 0,
  fillColor: "transparent", fillOpacity: 0,
};

// ── State ────────────────────────────────────────────────────────────────────

let polygonData = {};
let translations = {};
let nationalMap = null;
let jerusalemMap = null;
let nationalLayers = {};
let jerusalemLayers = {};
let areaTimers = {};
let currentAlerts = new Map();
let alertFeed = [];
let pollTimer = null;
let lastSuccessfulPoll = 0;
let pollErrorCount = 0;
let userInteractedWithMap = false;
let autoZoomResetTimer = null;
let localAlertActive = false;
let localAlertTimer = null;
let audioCtx = null;
let previousAlertAreas = new Set();

// ── Settings (persisted to localStorage) ─────────────────────────────────────

function getSetting(key, defaultVal) {
  const v = localStorage.getItem("geomap-" + key);
  if (v === null) return defaultVal;
  if (defaultVal === true || defaultVal === false) return v === "true";
  return v;
}
function setSetting(key, val) {
  localStorage.setItem("geomap-" + key, String(val));
}

let localArea = getSetting("local-area", AREA_OPTIONS[1].he);
let audioEnabled = getSetting("audio", true);
let vibrationEnabled = getSetting("vibration", true);
let speechEnabled = getSetting("speech", false);
let autoZoomEnabled = getSetting("auto-zoom", true);

// TTS modes
let ttsStatusEnabled = getSetting("tts-status", false);       // Announce all alert statuses
let ttsVolumeEnabled = getSetting("tts-volume", false);       // TTS on alert volume threshold
let ttsVolumeThreshold = parseInt(getSetting("tts-volume-threshold", "50"), 10);
const TTS_VOLUME_THRESHOLDS = [10, 20, 50, 100, 200, 300, 400, 500, 600, 700, 800];

// Track last announced count to avoid repeating
let lastAnnouncedCount = -1;
let lastVolumeAnnounceTime = 0;
const VOLUME_ANNOUNCE_COOLDOWN = 60000; // Don't repeat volume TTS more than once per minute

// ── Initialization ───────────────────────────────────────────────────────────

document.addEventListener("DOMContentLoaded", async () => {
  setupTabs();
  setupSettings();
  await loadData();
  initMaps();
  loadPolygonsOnMaps();
  startPolling();
  setInterval(updateHealthIndicator, 5000);
  setInterval(updateRelativeTimes, 30000);
  enableBackgroundMode();
});

function setupTabs() {
  document.querySelectorAll(".tab-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.tab;
      document.querySelectorAll(".tab-panel").forEach(p => p.classList.remove("active"));
      document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
      document.getElementById(target).classList.add("active");
      btn.classList.add("active");
      requestAnimationFrame(() => {
        if (target === "tab-map" && nationalMap) nationalMap.invalidateSize();
        if (target === "tab-jerusalem" && jerusalemMap) jerusalemMap.invalidateSize();
      });
    });
  });
}

function setupSettings() {
  // Area selector
  const areaSelect = document.getElementById("area-select");
  if (areaSelect) {
    AREA_OPTIONS.forEach(opt => {
      const el = document.createElement("option");
      el.value = opt.he;
      el.textContent = opt.en;
      if (opt.he === localArea) el.selected = true;
      areaSelect.appendChild(el);
    });
    areaSelect.addEventListener("change", () => {
      localArea = areaSelect.value;
      setSetting("local-area", localArea);
    });
  }

  // Toggles
  bindToggle("toggle-audio", audioEnabled, v => { audioEnabled = v; setSetting("audio", v); });
  bindToggle("toggle-vibration", vibrationEnabled, v => { vibrationEnabled = v; setSetting("vibration", v); });
  bindToggle("toggle-speech", speechEnabled, v => { speechEnabled = v; setSetting("speech", v); });
  bindToggle("toggle-autozoom", autoZoomEnabled, v => { autoZoomEnabled = v; setSetting("auto-zoom", v); });

  // TTS status toggle
  bindToggle("toggle-tts-status", ttsStatusEnabled, v => { ttsStatusEnabled = v; setSetting("tts-status", v); });

  // TTS volume toggle + threshold dropdown
  bindToggle("toggle-tts-volume", ttsVolumeEnabled, v => {
    ttsVolumeEnabled = v;
    setSetting("tts-volume", v);
    const thresholdGroup = document.getElementById("tts-threshold-group");
    if (thresholdGroup) thresholdGroup.style.display = v ? "block" : "none";
  });

  const thresholdSelect = document.getElementById("tts-threshold-select");
  if (thresholdSelect) {
    TTS_VOLUME_THRESHOLDS.forEach(t => {
      const el = document.createElement("option");
      el.value = t;
      el.textContent = `${t}+ simultaneous alerts`;
      if (t === ttsVolumeThreshold) el.selected = true;
      thresholdSelect.appendChild(el);
    });
    thresholdSelect.addEventListener("change", () => {
      ttsVolumeThreshold = parseInt(thresholdSelect.value, 10);
      setSetting("tts-volume-threshold", ttsVolumeThreshold);
    });
  }

  // Show threshold dropdown if volume TTS is already enabled
  const thresholdGroup = document.getElementById("tts-threshold-group");
  if (thresholdGroup && ttsVolumeEnabled) thresholdGroup.style.display = "block";

  // Battery optimization button
  const batteryBtn = document.getElementById("btn-battery-opt");
  if (batteryBtn) {
    batteryBtn.addEventListener("click", requestBatteryOptimizationExemption);
  }
}

function bindToggle(id, initial, onChange) {
  const el = document.getElementById(id);
  if (!el) return;
  el.checked = initial;
  el.addEventListener("change", () => onChange(el.checked));
}

async function loadData() {
  try {
    const [polyResp, transResp] = await Promise.all([
      fetch("data/area_to_polygon.json"),
      fetch("data/area_translations.json"),
    ]);
    polygonData = await polyResp.json();
    translations = await transResp.json();
  } catch (e) {
    console.error("Failed to load data files:", e);
  }
}

function initMaps() {
  nationalMap = L.map("map-national", {
    center: ISRAEL_CENTER, zoom: ISRAEL_ZOOM,
    zoomControl: true, attributionControl: true,
  });
  L.tileLayer(TILE_URL, { attribution: TILE_ATTR, maxZoom: 18 }).addTo(nationalMap);

  jerusalemMap = L.map("map-jerusalem", {
    center: JERUSALEM_CENTER, zoom: JERUSALEM_ZOOM,
    zoomControl: true, attributionControl: true,
  });
  L.tileLayer(TILE_URL, { attribution: TILE_ATTR, maxZoom: 18 }).addTo(jerusalemMap);

  // Pause auto-zoom on user interaction
  [nationalMap, jerusalemMap].forEach(map => {
    map.on("dragstart zoomstart", () => {
      userInteractedWithMap = true;
      if (autoZoomResetTimer) clearTimeout(autoZoomResetTimer);
      autoZoomResetTimer = setTimeout(() => { userInteractedWithMap = false; }, AUTO_ZOOM_RESET_DELAY);
    });
  });
}

function loadPolygonsOnMaps() {
  for (const [area, coords] of Object.entries(polygonData)) {
    if (!coords || coords.length < 3) continue;
    const latlngs = coords.map(c => [c[0], c[1]]);

    const natPoly = L.polygon(latlngs, DEFAULT_POLY_STYLE).addTo(nationalMap);
    natPoly.bindPopup(""); // will set content on highlight
    nationalLayers[area] = natPoly;

    const jlmPoly = L.polygon(latlngs, DEFAULT_POLY_STYLE).addTo(jerusalemMap);
    jlmPoly.bindPopup("");
    jerusalemLayers[area] = jlmPoly;
  }
}

// ── Alert Polling ────────────────────────────────────────────────────────────

function startPolling() {
  fetchAlerts();
  pollTimer = setInterval(fetchAlerts, POLL_INTERVAL);
}

async function nativeFetch(url) {
  if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.CapacitorHttp) {
    const result = await window.Capacitor.Plugins.CapacitorHttp.get({
      url, headers: { "X-Requested-With": "XMLHttpRequest", "Referer": "https://www.oref.org.il/" },
    });
    return {
      ok: result.status >= 200 && result.status < 300,
      status: result.status,
      text: () => Promise.resolve(typeof result.data === "string" ? result.data : JSON.stringify(result.data)),
    };
  }
  return fetch(url, {
    headers: { "X-Requested-With": "XMLHttpRequest", "Referer": "https://www.oref.org.il/" },
    cache: "no-store",
  });
}

async function fetchAlerts() {
  try {
    const resp = await nativeFetch(OREF_ALERTS_URL);

    if (!resp.ok) {
      pollErrorCount++;
      processAlerts([]);
      updateHealthIndicator();
      return;
    }

    const text = await resp.text();
    const clean = (text || "").replace(/^\uFEFF/, "").trim();

    pollErrorCount = 0;
    lastSuccessfulPoll = Date.now();
    updateHealthIndicator();

    if (!clean) { processAlerts([]); return; }

    const data = JSON.parse(clean);
    processAlerts(normalizeAlerts(data));
  } catch (e) {
    pollErrorCount++;
    updateHealthIndicator();
    console.warn("Alert fetch error:", e);
  }
}

function normalizeAlerts(data) {
  if (Array.isArray(data)) return data;
  if (data && typeof data === "object" && data.data) {
    const areas = Array.isArray(data.data) ? data.data : [data.data];
    const catNum = parseInt(data.cat || data.category || "1", 10);
    const title = data.title || "";
    return areas.map(area => ({
      data: area,
      category: remapCategory(catNum, title),
      title, alertDate: new Date().toISOString(),
    }));
  }
  return [];
}

function remapCategory(cat, title) {
  if (isShelterInstruction(title)) return 13;
  if (isEarlyWarning(title)) return 14;
  return cat;
}

function isShelterInstruction(title) {
  return title && SHELTER_TITLES.some(t => title.includes(t) || t.includes(title));
}

function isEarlyWarning(title) {
  return title && title.includes("בדקות הקרובות צפויות להתקבל התרעות");
}

// ── Alert Processing ─────────────────────────────────────────────────────────

function processAlerts(freshAlerts) {
  const now = Date.now();
  const newAreas = [];

  for (const alert of freshAlerts) {
    const area = alert.data;
    const cat = parseInt(alert.category, 10);
    if (cat >= 15 && cat <= 28) continue;

    if (cat === 13) {
      highlightArea(area, 13);
      addToFeed(area, cat, alert.title, alert.alertDate);
      setTimeout(() => { clearArea(area); currentAlerts.delete(area); }, GREEN_DURATION_MS);
      continue;
    }

    const existing = currentAlerts.get(area);
    if (!existing || existing.category === 13) {
      currentAlerts.set(area, {
        category: cat, title: alert.title,
        alertDate: alert.alertDate, firstSeen: now,
      });
      highlightArea(area, cat);
      addToFeed(area, cat, alert.title, alert.alertDate);
      newAreas.push(area);

      // Check local area alert
      if (area === localArea && !localAlertActive) {
        triggerLocalAlert(area, cat, alert.title);
      }
    }
  }

  // Expire old alerts
  for (const [area, info] of currentAlerts) {
    if (info.category === 13) continue;
    const maxAge = info.category === 14 ? 5 * 60 * 1000 : ALERT_PERSIST_MS;
    if (now - info.firstSeen > maxAge) {
      clearArea(area);
      currentAlerts.delete(area);
    }
  }

  // Auto-zoom to new alerts
  if (newAreas.length > 0 && autoZoomEnabled && !userInteractedWithMap) {
    autoZoomToAlerts(newAreas);
  }

  // Dismiss local alert if area cleared
  if (localAlertActive && !currentAlerts.has(localArea)) {
    dismissLocalAlert();
  }

  updateStatusBar();

  // TTS announcements
  announceAlertStatus();
  announceVolumeThreshold();

  previousAlertAreas = new Set(currentAlerts.keys());
}

// ── Auto-Zoom ────────────────────────────────────────────────────────────────

function autoZoomToAlerts(areas) {
  const allActiveAreas = [...currentAlerts.keys()].filter(a => {
    const info = currentAlerts.get(a);
    return info && info.category !== 13;
  });

  const bounds = L.latLngBounds([]);
  for (const area of allActiveAreas) {
    const poly = nationalLayers[area];
    if (poly) bounds.extend(poly.getBounds());
  }

  if (!bounds.isValid()) return;

  // Determine which map tab is active
  const activeTab = document.querySelector(".tab-panel.active");
  const map = activeTab?.id === "tab-jerusalem" ? jerusalemMap : nationalMap;

  map.flyToBounds(bounds, {
    padding: [40, 40],
    maxZoom: 12,
    duration: 1.2,
  });

  // After a period of no alerts, return to default view
  if (autoZoomResetTimer) clearTimeout(autoZoomResetTimer);
  autoZoomResetTimer = setTimeout(() => {
    if (currentAlerts.size === 0 || [...currentAlerts.values()].every(a => a.category === 13)) {
      if (activeTab?.id === "tab-jerusalem") {
        jerusalemMap.flyTo(JERUSALEM_CENTER, JERUSALEM_ZOOM, { duration: 1 });
      } else {
        nationalMap.flyTo(ISRAEL_CENTER, ISRAEL_ZOOM, { duration: 1 });
      }
    }
  }, 60000);
}

// ── Polygon Popups (tap-to-info) ─────────────────────────────────────────────

function highlightArea(area, category) {
  const color = CATEGORY_COLORS[category] || "#e94560";
  const style = { color, weight: 2, fillColor: color, fillOpacity: 0.4 };

  const label = CATEGORY_LABELS[category] || "Alert";
  const areaEn = translations[area] || "";
  const popupContent = `<div style="font-family:sans-serif;font-size:13px;">
    <b>${escapeHtml(area)}</b>${areaEn ? `<br><span style="color:#aaa">${escapeHtml(areaEn)}</span>` : ""}
    <br><span style="color:${color};font-weight:600">${label}</span>
  </div>`;

  if (nationalLayers[area]) {
    nationalLayers[area].setStyle(style);
    nationalLayers[area].setPopupContent(popupContent);
  }
  if (jerusalemLayers[area]) {
    jerusalemLayers[area].setStyle(style);
    jerusalemLayers[area].setPopupContent(popupContent);
  }

  if (areaTimers[area]) { clearTimeout(areaTimers[area]); delete areaTimers[area]; }
}

function clearArea(area) {
  if (nationalLayers[area]) nationalLayers[area].setStyle(DEFAULT_POLY_STYLE);
  if (jerusalemLayers[area]) jerusalemLayers[area].setStyle(DEFAULT_POLY_STYLE);
  if (areaTimers[area]) { clearTimeout(areaTimers[area]); delete areaTimers[area]; }
}

// ── Local Alert Overlay ──────────────────────────────────────────────────────

function triggerLocalAlert(area, category, title) {
  localAlertActive = true;
  const overlay = document.getElementById("local-alert-overlay");
  if (!overlay) return;

  const isRed = category !== 14 && category !== 13;
  const label = translateTitle(title) || CATEGORY_LABELS[category] || "Alert";
  const areaEn = translations[area] || area;

  overlay.className = "local-overlay " + (isRed ? "overlay-red" : category === 14 ? "overlay-orange" : "overlay-green");
  overlay.innerHTML = `
    <div class="overlay-content">
      <div class="overlay-icon">${isRed ? "&#x26A0;" : category === 14 ? "&#x26A0;" : "&#x2714;"}</div>
      <div class="overlay-title">${isRed ? "RED ALERT" : category === 14 ? "WARNING" : "ALL CLEAR"}</div>
      <div class="overlay-label">${escapeHtml(label)}</div>
      <div class="overlay-area">${escapeHtml(areaEn)}</div>
      <button class="overlay-dismiss" onclick="dismissLocalAlert()">Dismiss</button>
    </div>`;
  overlay.classList.remove("hidden");

  // Audio & haptics
  if (isRed) {
    playRedAlertTone();
    vibrateDevice([200, 100, 200, 100, 200, 100, 400]);
    speakAlert(`Red alert. ${label}. ${areaEn}. Take shelter immediately.`);
  } else if (category === 14) {
    playWarningTone();
    vibrateDevice([150, 100, 150, 100, 150]);
    speakAlert(`Warning. ${label}. ${areaEn}.`);
  } else {
    playAllClearTone();
    vibrateDevice([100]);
    speakAlert(`All clear. ${areaEn}.`);
  }

  // Minimum display time
  if (localAlertTimer) clearTimeout(localAlertTimer);
  localAlertTimer = setTimeout(() => { localAlertTimer = null; }, LOCAL_ALERT_MIN_DISPLAY);
}

function dismissLocalAlert() {
  if (localAlertTimer) return; // min display not elapsed
  localAlertActive = false;
  const overlay = document.getElementById("local-alert-overlay");
  if (overlay) overlay.classList.add("hidden");
}

// ── Audio ────────────────────────────────────────────────────────────────────

function getAudioCtx() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  return audioCtx;
}

function playRedAlertTone() {
  if (!audioEnabled) return;
  const ctx = getAudioCtx(); const now = ctx.currentTime;
  for (let i = 0; i < 3; i++) {
    const t = now + i * 0.8;
    playTone(ctx, 880, "square", 0.3, t, 0.35);
    playTone(ctx, 660, "square", 0.3, t + 0.4, 0.35);
  }
}

function playWarningTone() {
  if (!audioEnabled) return;
  const ctx = getAudioCtx(); const now = ctx.currentTime;
  for (let i = 0; i < 3; i++) {
    playTone(ctx, 520, "sine", 0.25, now + i * 0.5, 0.3);
  }
}

function playAllClearTone() {
  if (!audioEnabled) return;
  const ctx = getAudioCtx(); const now = ctx.currentTime;
  [523, 659, 784].forEach((freq, i) => {
    playTone(ctx, freq, "sine", 0.2, now + i * 0.3, 0.25);
  });
}

function playTone(ctx, freq, type, vol, start, dur) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type; osc.frequency.value = freq;
  gain.gain.setValueAtTime(vol, start);
  gain.gain.exponentialRampToValueAtTime(0.01, start + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(start); osc.stop(start + dur);
}

// ── Vibration ────────────────────────────────────────────────────────────────

function vibrateDevice(pattern) {
  if (!vibrationEnabled) return;
  if (navigator.vibrate) navigator.vibrate(pattern);
}

// ── Speech ───────────────────────────────────────────────────────────────────

function speakAlert(message) {
  if (!speechEnabled || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(message);
  u.rate = 0.9; u.volume = 1;
  window.speechSynthesis.speak(u);
}

function speakTTS(message) {
  if (!("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(message);
  u.rate = 0.9; u.volume = 1;
  window.speechSynthesis.speak(u);
}

// ── TTS: Announce All Statuses ──────────────────────────────────────────────

function announceAlertStatus() {
  if (!ttsStatusEnabled) return;
  const active = [...currentAlerts.values()].filter(a => a.category !== 13);
  const count = active.length;

  // Don't re-announce same count
  if (count === lastAnnouncedCount) return;
  lastAnnouncedCount = count;

  if (count === 0) {
    speakTTS("All clear. No active alerts across Israel.");
  } else {
    const redCount = active.filter(a => a.category !== 14).length;
    const warningCount = active.filter(a => a.category === 14).length;
    let msg = `${count} active alert${count !== 1 ? "s" : ""} across Israel.`;
    if (redCount > 0 && warningCount > 0) {
      msg += ` ${redCount} red alert${redCount !== 1 ? "s" : ""}, ${warningCount} warning${warningCount !== 1 ? "s" : ""}.`;
    } else if (redCount > 0) {
      msg += ` ${redCount} red alert${redCount !== 1 ? "s" : ""}.`;
    } else {
      msg += ` ${warningCount} warning${warningCount !== 1 ? "s" : ""}.`;
    }
    speakTTS(msg);
  }
}

// ── TTS: Alert Volume Threshold ─────────────────────────────────────────────

function announceVolumeThreshold() {
  if (!ttsVolumeEnabled) return;
  const now = Date.now();
  if (now - lastVolumeAnnounceTime < VOLUME_ANNOUNCE_COOLDOWN) return;

  const active = [...currentAlerts.values()].filter(a => a.category !== 13);
  const count = active.length;

  if (count >= ttsVolumeThreshold) {
    lastVolumeAnnounceTime = now;
    const severity = getSeverity(count);
    speakTTS(`Alert volume threshold reached. ${count} simultaneous alerts. Severity level: ${severity.label}.`);
  }
}

// ── Background Service & Battery Optimization ───────────────────────────────

function getBackgroundMode() {
  if (window.Capacitor && window.Capacitor.Plugins) {
    return window.Capacitor.Plugins.BackgroundMode || null;
  }
  return null;
}

function requestBatteryOptimizationExemption() {
  const bg = getBackgroundMode();
  if (bg && bg.disableBatteryOptimizations) {
    bg.disableBatteryOptimizations();
  } else if (bg && bg.requestDisableBatteryOptimizations) {
    bg.requestDisableBatteryOptimizations();
  } else {
    alert("To ensure reliable background alerts, please disable battery optimization for this app in your device Settings > Apps > Israel Alert Map > Battery > Unrestricted.");
  }
}

function enableBackgroundMode() {
  const bg = getBackgroundMode();
  if (!bg) return;
  bg.enable();
  bg.setSettings({
    title: "Israel Alert Map",
    text: "Monitoring alerts in background",
    icon: "ic_launcher",
    color: "#e94560",
    resume: true,
    silent: false,
  });
}

// ── Alert Feed (Tab 3) ──────────────────────────────────────────────────────

function addToFeed(area, category, title, alertDate) {
  alertFeed.unshift({
    area, areaEn: translations[area] || "",
    category, title, titleEn: translateTitle(title),
    time: alertDate || new Date().toISOString(),
    timestamp: Date.now(),
    id: Date.now() + Math.random(),
  });
  if (alertFeed.length > MAX_ALERT_CARDS) alertFeed.length = MAX_ALERT_CARDS;
  renderAlertFeed();
}

function renderAlertFeed() {
  const container = document.getElementById("alerts-list");
  if (alertFeed.length === 0) {
    container.innerHTML = `
      <div class="no-alerts-message">
        <div class="no-alerts-icon">&#x2714;</div>
        <div>No recent alerts</div>
        <div class="no-alerts-sub">Polling Pikud HaOref every 15 seconds</div>
      </div>`;
    return;
  }

  container.innerHTML = alertFeed.map(a => {
    const catClass = a.category === 13 ? "cat-13" : a.category === 14 ? "cat-14" : "";
    const typeClass = a.category === 13 ? "type-clear" : a.category === 14 ? "type-warning" : "";
    const timeStr = formatTime(a.time);
    const agoStr = timeAgo(a.timestamp);
    return `
      <div class="alert-card ${catClass}">
        <div class="alert-area">${escapeHtml(a.area)}</div>
        ${a.areaEn ? `<div class="alert-area-en">${escapeHtml(a.areaEn)}</div>` : ""}
        <div class="alert-meta">
          <span class="alert-type ${typeClass}">${escapeHtml(a.titleEn || CATEGORY_LABELS[a.category] || "Alert")}</span>
          <span class="alert-time" data-ts="${a.timestamp}">${timeStr} <span class="alert-ago">${agoStr}</span></span>
        </div>
      </div>`;
  }).join("");
}

function updateRelativeTimes() {
  document.querySelectorAll(".alert-ago").forEach(el => {
    const card = el.closest(".alert-time");
    if (card?.dataset?.ts) el.textContent = timeAgo(parseInt(card.dataset.ts));
  });
}

// ── Status Bar ───────────────────────────────────────────────────────────────

function updateStatusBar() {
  const active = [...currentAlerts.values()].filter(a => a.category !== 13);
  const count = active.length;

  const indicator = document.getElementById("status-indicator");
  const statusText = document.getElementById("status-text");
  const countEl = document.getElementById("active-count");
  const badge = document.getElementById("alert-badge");

  if (count === 0) {
    indicator.className = "status-calm";
    statusText.textContent = "No Active Threats";
    countEl.textContent = "0";
    countEl.className = "";
    countEl.id = "active-count";
    badge.classList.add("hidden");
  } else {
    const hasRed = active.some(a => a.category !== 14);
    indicator.className = hasRed ? "status-active" : "status-warning";
    const severity = getSeverity(count);
    statusText.textContent = severity.label;
    countEl.textContent = count;
    countEl.className = "has-alerts";
    countEl.id = "active-count";
    badge.textContent = count;
    badge.classList.remove("hidden");
  }
}

// ── Health Indicator ─────────────────────────────────────────────────────────

function updateHealthIndicator() {
  const dot = document.getElementById("health-dot");
  const text = document.getElementById("health-text");
  if (!dot || !text) return;

  const now = Date.now();
  const sincePoll = now - lastSuccessfulPoll;

  if (lastSuccessfulPoll === 0) {
    dot.className = ""; text.textContent = "connecting...";
  } else if (pollErrorCount > 3) {
    dot.className = "error"; text.textContent = "error";
  } else if (sincePoll > 60000) {
    dot.className = "stale"; text.textContent = `${Math.floor(sincePoll / 1000)}s ago`;
  } else {
    dot.className = ""; text.textContent = "live";
  }
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function getSeverity(count) {
  for (const s of SEVERITY_LEVELS) { if (count >= s.min && count <= s.max) return s; }
  return SEVERITY_LEVELS[SEVERITY_LEVELS.length - 1];
}

function translateTitle(t) {
  if (!t) return "";
  if (TITLE_TRANSLATIONS[t]) return TITLE_TRANSLATIONS[t];
  for (const [he, en] of Object.entries(TITLE_TRANSLATIONS)) { if (t.includes(he)) return en; }
  return t;
}

function formatTime(dateStr) {
  try {
    const d = new Date(dateStr);
    return isNaN(d.getTime()) ? dateStr : d.toLocaleTimeString("en-IL", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
  } catch { return dateStr; }
}

function timeAgo(ts) {
  const diff = Math.max(0, Date.now() - ts);
  if (diff < 60000) return "just now";
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
  return `${Math.floor(diff / 86400000)}d ago`;
}

function escapeHtml(str) {
  const el = document.createElement("span");
  el.textContent = str;
  return el.innerHTML;
}
