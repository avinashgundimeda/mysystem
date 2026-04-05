const si = require('systeminformation');

const MAX_POINTS = 60;
const series = {
  wifiSignal: [],
  wifiQuality: []
};

function clampPercent(value) {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.max(0, Math.min(100, value));
}

function pushPoint(key, value) {
  const list = series[key];
  const normalizedValue = clampPercent(value);
  list.push(normalizedValue);
  if (list.length > MAX_POINTS) {
    list.shift();
  }
}

function setText(id, value) {
  const element = document.getElementById(id);
  if (element) {
    element.textContent = value;
  }
}

function applyTheme(theme) {
  const selectedTheme = theme === 'dark' ? 'dark' : 'light';
  document.body.setAttribute('data-theme', selectedTheme);

  const toggleButton = document.getElementById('theme-toggle');
  if (toggleButton) {
    toggleButton.textContent = selectedTheme === 'dark' ? 'Light Theme' : 'Dark Theme';
  }
}

function initThemeToggle() {
  const toggleButton = document.getElementById('theme-toggle');
  const savedTheme = localStorage.getItem('theme-preference') || 'light';

  applyTheme(savedTheme);

  if (!toggleButton) {
    return;
  }

  toggleButton.addEventListener('click', () => {
    const currentTheme = document.body.getAttribute('data-theme') || 'light';
    const nextTheme = currentTheme === 'dark' ? 'light' : 'dark';
    localStorage.setItem('theme-preference', nextTheme);
    applyTheme(nextTheme);
    renderCharts();
  });
}

function drawChart(canvasId, points, lineColor, fillColor) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return;
  }

  const width = canvas.width;
  const height = canvas.height;
  const padding = 12;

  ctx.clearRect(0, 0, width, height);

  const isDark = document.body.getAttribute('data-theme') === 'dark';
  ctx.strokeStyle = isDark ? 'rgba(107, 114, 128, 0.4)' : 'rgba(148, 163, 184, 0.28)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i += 1) {
    const y = padding + (i * (height - padding * 2)) / 4;
    ctx.beginPath();
    ctx.moveTo(padding, y);
    ctx.lineTo(width - padding, y);
    ctx.stroke();
  }

  if (points.length < 2) {
    return;
  }

  const plotWidth = width - padding * 2;
  const plotHeight = height - padding * 2;
  const step = plotWidth / (MAX_POINTS - 1);

  ctx.beginPath();
  points.forEach((value, index) => {
    const x = padding + index * step;
    const y = height - padding - (value / 100) * plotHeight;
    if (index === 0) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
  });

  ctx.lineWidth = 2;
  ctx.strokeStyle = lineColor;
  ctx.stroke();

  ctx.lineTo(padding + (points.length - 1) * step, height - padding);
  ctx.lineTo(padding, height - padding);
  ctx.closePath();
  ctx.fillStyle = fillColor;
  ctx.fill();
}

function renderCharts() {
  drawChart('wifi-signal-chart', series.wifiSignal, '#f59e0b', 'rgba(245, 158, 11, 0.2)');
  drawChart('wifi-quality-chart', series.wifiQuality, '#06b6d4', 'rgba(6, 182, 212, 0.2)');
}

async function sampleWiFi() {
  try {
    const [wifiConnections, networkStats] = await Promise.all([
      si.wifiConnections().catch(() => []),
      si.networkStats().catch(() => [])
    ]);

    let wifiSignal = 0;
    let wifiQuality = 0;
    let ssid = 'Not Connected';
    let mac = 'N/A';
    let ip = 'N/A';

    if (Array.isArray(wifiConnections) && wifiConnections.length > 0) {
      const wifi = wifiConnections[0];
      ssid = wifi.ssid || 'Unknown';
      wifiSignal = Math.abs(wifi.signalLevel || 0);
      wifiQuality = wifi.quality || 0;
      mac = wifi.mac || 'N/A';
      ip = wifi.ip4 || wifi.ip || 'N/A';
    }

    wifiSignal = clampPercent(wifiSignal);
    wifiQuality = clampPercent(wifiQuality);

    pushPoint('wifiSignal', wifiSignal);
    pushPoint('wifiQuality', wifiQuality);

    setText('wifi-name', ssid);
    setText('wifi-signal', `${wifiSignal.toFixed(0)}% (${(wifiSignal * -1).toFixed(0)} dBm)`);
    setText('wifi-mac', mac);
    setText('wifi-ip', ip);
    setText('wifi-signal-value', `${wifiSignal.toFixed(0)}%`);
    setText('wifi-quality-value', `${wifiQuality.toFixed(0)}%`);

    renderCharts();
  } catch (error) {
    console.error('Error sampling WiFi:', error);
  }
}

document.addEventListener('DOMContentLoaded', () => {
  initThemeToggle();

  for (let i = 0; i < MAX_POINTS; i += 1) {
    pushPoint('wifiSignal', 0);
    pushPoint('wifiQuality', 0);
  }

  renderCharts();
  sampleWiFi();
  setInterval(sampleWiFi, 1000);
});
