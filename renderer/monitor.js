const si = require('systeminformation');

const MAX_POINTS = 60;
const series = {
  cpu: [],
  memory: [],
  wifi: [],
  gpu: [],
  cpuTemp: [],
  gpuTemp: [],
  gpu1: []
};

let systemInfo = {
  cpuName: '',
  gpuNames: [],
  totalMemory: 0
};

function clampPercent(value) {
  if (!Number.isFinite(value)) {
    return 0;
  }

  return Math.max(0, Math.min(100, value));
}

function pushPoint(key, value) {
  const list = series[key];
  // For temperature keys, normalize to 0-100 scale (0-100°C = 0-100%)
  const isTemp = key === 'cpuTemp' || key === 'gpuTemp';
  const normalizedValue = isTemp ? clampPercent(value) : clampPercent(value);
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
  drawChart('cpu-chart', series.cpu, '#22c55e', 'rgba(34, 197, 94, 0.22)');
  drawChart('memory-chart', series.memory, '#38bdf8', 'rgba(56, 189, 248, 0.22)');
  drawChart('wifi-chart', series.wifi, '#f59e0b', 'rgba(245, 158, 11, 0.2)');
  drawChart('gpu-chart', series.gpu, '#f43f5e', 'rgba(244, 63, 94, 0.18)');
  drawChart('cpu-temp-chart', series.cpuTemp, '#a855f7', 'rgba(168, 85, 247, 0.22)');
  drawChart('gpu-temp-chart', series.gpuTemp, '#ec4899', 'rgba(236, 72, 153, 0.22)');
  drawChart('gpu1-chart', series.gpu1, '#8b5cf6', 'rgba(139, 92, 246, 0.22)');
}

async function initSystemInfo() {
  try {
    const [cpu, mem, graphics] = await Promise.all([
      si.cpu(),
      si.mem(),
      si.graphics()
    ]);

    systemInfo.cpuName = cpu.brand || 'Unknown CPU';
    systemInfo.totalMemory = mem.total;
    systemInfo.gpuNames = [];

    const gpuControllers = graphics.controllers ?? [];
    gpuControllers.forEach((gpu, index) => {
      const gpuName = gpu.model || `GPU ${index}`;
      systemInfo.gpuNames.push(gpuName);
    });

    setText('cpu-name', systemInfo.cpuName);
    if (systemInfo.gpuNames.length > 0) {
      setText('gpu-name', systemInfo.gpuNames[0]);
    }
    if (systemInfo.gpuNames.length > 1) {
      setText('gpu1-name', systemInfo.gpuNames[1]);
    }
  } catch (error) {
    console.error('Failed to initialize system info:', error);
  }
}

async function sampleMonitor() {
  try {
    const [load, mem, wifiConnections, graphics, temperatures] = await Promise.all([
      si.currentLoad(),
      si.mem(),
      si.wifiConnections().catch(() => []),
      si.graphics(),
      si.cpuTemperature().catch(() => ({}))
    ]);

    const cpuUsage = clampPercent(load.currentLoad);
    const memoryUsage = mem.total > 0 ? clampPercent((mem.used / mem.total) * 100) : 0;
    const memoryUsedGB = (mem.used / (1024 ** 3)).toFixed(2);
    const memoryTotalGB = (mem.total / (1024 ** 3)).toFixed(2);

    let wifiUsage = 0;
    if (Array.isArray(wifiConnections) && wifiConnections.length > 0) {
      const connected = wifiConnections[0];
      wifiUsage = connected.quality ?? connected.signalLevel ?? 0;
    }
    wifiUsage = clampPercent(wifiUsage);

    let gpuUsage = 0;
    let gpu1Usage = 0;
    let gpuTemp = 0;

    const gpuControllers = graphics.controllers ?? [];
    if (gpuControllers.length > 0) {
      const gpuController = gpuControllers[0];
      gpuUsage = gpuController.utilizationGpu ?? gpuController.memoryUsed ?? 0;
      gpuTemp = gpuController.temperatureGpu ?? 0;
    }

    // GPU1 (second GPU)
    if (gpuControllers[1]) {
      gpu1Usage = gpuControllers[1].utilizationGpu ?? 0;
    }

    gpuUsage = clampPercent(gpuUsage);
    gpu1Usage = clampPercent(gpu1Usage);

    let cpuTemp = temperatures.main ?? 0;

    pushPoint('cpu', cpuUsage);
    pushPoint('memory', memoryUsage);
    pushPoint('wifi', wifiUsage);
    pushPoint('gpu', gpuUsage);
    pushPoint('cpuTemp', cpuTemp);
    pushPoint('gpuTemp', gpuTemp);
    pushPoint('gpu1', gpu1Usage);

    setText('cpu-value', `${cpuUsage.toFixed(0)}%`);
    setText('memory-value', `${memoryUsage.toFixed(0)}%`);
    setText('memory-info', `${memoryUsedGB} GB / ${memoryTotalGB} GB`);
    setText('wifi-value', `${wifiUsage.toFixed(0)}%`);
    setText('gpu-value', `${gpuUsage.toFixed(0)}%`);
    setText('cpu-temp-value', `${cpuTemp.toFixed(1)}°C`);
    setText('gpu-temp-value', `${gpuTemp.toFixed(1)}°C`);
    setText('gpu1-value', `${gpu1Usage.toFixed(0)}%`);
    renderCharts();
  } catch (error) {
    console.error('Failed to sample monitor data:', error);
  }
}

document.addEventListener('DOMContentLoaded', () => {
  initThemeToggle();

  for (let i = 0; i < MAX_POINTS; i += 1) {
    pushPoint('cpu', 0);
    pushPoint('memory', 0);
    pushPoint('wifi', 0);
    pushPoint('gpu', 0);
    pushPoint('cpuTemp', 0);
    pushPoint('gpuTemp', 0);
    pushPoint('gpu1', 0);
  }

  renderCharts();
  initSystemInfo();
  sampleMonitor();
  setInterval(sampleMonitor, 1000);
});