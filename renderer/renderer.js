const si = require('systeminformation');

function formatBytes(bytes) {
  if (!Number.isFinite(bytes)) {
    return 'N/A';
  }

  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let value = bytes;
  let unitIndex = 0;

  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }

  return `${value.toFixed(value >= 10 || unitIndex === 0 ? 0 : 1)} ${units[unitIndex]}`;
}

function formatUptime(seconds) {
  if (!Number.isFinite(seconds)) {
    return 'N/A';
  }

  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);

  return [
    days ? `${days}d` : null,
    hours ? `${hours}h` : null,
    `${minutes}m`
  ].filter(Boolean).join(' ');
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
  });
}

async function loadInfoData() {
  try {
    const [osInfo, system, cpu, mem, battery, graphics, wifi, network, usb, time, load, disks, cpuTemp, memLayout, processes, networkStats] = await Promise.all([
      si.osInfo(),
      si.system(),
      si.cpu(),
      si.mem(),
      si.battery(),
      si.graphics(),
      si.wifiNetworks().catch(() => []),
      si.networkInterfaces(),
      si.usb(),
      si.time(),
      si.currentLoad(),
      si.fsSize(),
      si.cpuTemperature().catch(() => ({})),
      si.memLayout().catch(() => []),
      si.processes().catch(() => ({ all: 0, running: 0, blocked: 0 })),
      si.networkStats().catch(() => [])
    ]);

    const bestWifi = Array.isArray(wifi) && wifi.length > 0
      ? wifi.slice().sort((a, b) => (b.signalLevel || 0) - (a.signalLevel || 0))[0]
      : null;
    const activeNet = network.find(item => item.operstate === 'up' && !item.internal);

    setText('hostname', osInfo.hostname || '—');
    setText('platform', `${osInfo.platform || '—'} ${osInfo.arch || ''}`.trim());
    setText('version', osInfo.release || osInfo.version || '—');
    setText('os-distro', osInfo.distro || '—');
    setText('os-build', osInfo.build || '—');
    setText('os-kernel', osInfo.kernel || '—');
    setText('os-arch', osInfo.arch || '—');
    setText('uptime', formatUptime(time.uptime));

    setText('manufacturer', system.manufacturer || '—');
    setText('model', system.model || '—');

    setText('cpu-brand', cpu.brand || '—');
    setText('cpu-cores', `${cpu.cores ?? '—'} cores`);
    setText('cpu-physical-cores', `${cpu.physicalCores ?? '—'} physical`);
    setText('cpu-speed', `${cpu.speed || '—'} GHz`);
    setText('cpu-load', `${Math.round(load.currentLoad || 0)}%`);
    setText('cpu-cache-l2', formatBytes((cpu.cache?.l2 || 0) * 1024) || '—');
    setText('cpu-cache-l3', formatBytes((cpu.cache?.l3 || 0) * 1024) || '—');
    setText('cpu-temperature', cpuTemp.main ? `${cpuTemp.main.toFixed(1)}°C` : '—');
    setText('cpu-voltage', cpu.voltage ? `${cpu.voltage.toFixed(2)}V` : '—');
    setText('cpu-max-speed', cpu.speedmax ? `${cpu.speedmax} GHz` : '—');

    setText('mem-total', formatBytes(mem.total));
    setText('mem-used', formatBytes(mem.used));
    setText('mem-free', formatBytes(mem.free));
    setText('swap-used', formatBytes(mem.swapused));
    setText('swap-total', formatBytes(mem.swaptotal));

    if (memLayout && memLayout.length > 0) {
      const firstMem = memLayout[0];
      setText('mem-type', firstMem.type || '—');
      setText('mem-speed', firstMem.clockSpeed ? `${firstMem.clockSpeed} MHz` : '—');
      setText('mem-manufacturer', firstMem.manufacturer || '—');
      setText('mem-layout', `${memLayout.length} slot(s)`);
    } else {
      setText('mem-type', '—');
      setText('mem-speed', '—');
      setText('mem-manufacturer', '—');
      setText('mem-layout', '—');
    }

    setText('battery-percent', battery.hasBattery ? `${battery.percent || 0}%` : '—');
    setText('battery-status', battery.hasBattery ? (battery.isCharging ? 'Charging' : 'Not charging') : 'No battery');

    setText('gpu-model', graphics.controllers?.[0]?.model || '—');
    setText('gpu-res', graphics.displays?.[0]
      ? `${graphics.displays[0].resolutionX || '—'}x${graphics.displays[0].resolutionY || '—'}`
      : '—');

    setText('display-count', String(graphics.displays?.length || 0));
    const primaryDisplay = graphics.displays?.[0];
    if (primaryDisplay) {
      setText('display-primary', `${primaryDisplay.resolutionX || '—'}x${primaryDisplay.resolutionY || '—'}`);
      setText('display-refresh', primaryDisplay.refreshRate ? `${primaryDisplay.refreshRate} Hz` : '—');
    } else {
      setText('display-primary', '—');
      setText('display-refresh', '—');
    }

    setText('wifi-name', bestWifi?.ssid || '—');
    setText('wifi-signal', bestWifi ? `${bestWifi.quality || 0}%` : '—');
    setText('wifi-count', String(Array.isArray(wifi) ? wifi.length : 0));

    setText('net-iface', activeNet?.iface || '—');
    setText('net-ip', activeNet?.ip4 || '—');
    setText('net-ipv6', activeNet?.ip6 || '—');
    setText('net-mac', activeNet?.mac || '—');
    setText('net-speed', activeNet?.speed ? `${activeNet.speed} Mbps` : '—');

    const primaryDisk = Array.isArray(disks) && disks.length > 0 ? disks[0] : null;
    if (primaryDisk) {
      setText('disk-mount', primaryDisk.mount || primaryDisk.fs || '—');
      setText('disk-total', formatBytes(primaryDisk.size));
      setText('disk-used', formatBytes(primaryDisk.used));
      setText('disk-free', formatBytes(primaryDisk.available));
      setText('disk-percent', `${Math.round(primaryDisk.use || 0)}%`);
    } else {
      setText('disk-mount', '—');
      setText('disk-total', '—');
      setText('disk-used', '—');
      setText('disk-free', '—');
      setText('disk-percent', '—');
    }

    setText('process-count', String(processes.running || 0));
    setText('thread-count', String(processes.all || 0));

    const bootTime = new Date(time.timezone && time.uptime
      ? Date.now() - (time.uptime * 1000)
      : 0);
    setText('boot-time', bootTime.toLocaleString());

    const netStats = Array.isArray(networkStats) && networkStats.length > 0 ? networkStats[0] : null;
    const openFilesCount = netStats?.connections?.length || processes.ignoring || 0;
    const socketCount = netStats?.connections?.filter(c => c.type === 'socket')?.length || 0;

    setText('open-files', openFilesCount > 0 ? String(openFilesCount) : '—');
    setText('net-connections', netStats?.connections?.length > 0 ? String(netStats.connections.length) : '—');
    setText('socket-count', socketCount > 0 ? String(socketCount) : '—');

    const usbList = document.getElementById('usb-list');
    if (usbList) {
      usbList.innerHTML = '';

      if (usb.length === 0) {
        const item = document.createElement('li');
        item.textContent = 'No USB devices detected';
        usbList.appendChild(item);
      } else {
        usb.forEach(device => {
          const item = document.createElement('li');
          item.textContent = `${device.name || 'Unknown device'} (${device.type || 'Unknown type'})`;
          usbList.appendChild(item);
        });
      }
    }
  } catch (error) {
    console.error('Failed to load system information:', error);
    setText('hostname', '—');
  }
}

document.addEventListener('DOMContentLoaded', () => {
  initThemeToggle();
  loadInfoData();
});