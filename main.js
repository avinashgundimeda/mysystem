const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const si = require('systeminformation');
const os = require('os');
const { execSync } = require('child_process');

function createWindow() {
    const win = new BrowserWindow({
        width: 1200,
        height: 900,
        webPreferences: {
            nodeIntegration: true,
            contextIsolation: false
        }
    });win.setMenuBarVisibility(false);

    win.loadFile(
  path.join(__dirname, 'renderer', 'index.html'));
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});

app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
    }
});

// IPC Handler for WiFi Info
ipcMain.handle('get-wifi-info', async () => {
    try {
        const wifiConnections = await si.wifiConnections().catch(() => []);

        if (Array.isArray(wifiConnections) && wifiConnections.length > 0) {
            const wifi = wifiConnections[0];
            return {
                ssid: wifi.ssid || 'Unknown',
                signal: wifi.quality || 0,
                strength: wifi.signalLevel || 0,
                mac: wifi.mac || 'N/A',
                ip: wifi.ip4 || 'N/A'
            };
        }
        return null;
    } catch (error) {
        console.error('Error getting WiFi info:', error);
        return null;
    }
});

// IPC Handler for Startup Apps
ipcMain.handle('get-startup-apps', async () => {
    try {
        const platform = os.platform();
        let apps = [];

        if (platform === 'win32') {
            // Windows startup apps from registry
            try {
                const regPath = 'HKEY_LOCAL_MACHINE\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Run';
                const result = execSync(`reg query "${regPath}"`, { encoding: 'utf-8' });

                const lines = result.split('\n');
                apps = lines
                    .filter(line => line.includes('REG_') && !line.includes('HKEY_LOCAL_MACHINE'))
                    .map(line => {
                        const parts = line.trim().split(/\s+/);
                        const name = parts[0] || 'Unknown';
                        return {
                            name: name,
                            startOnBoot: true,
                            enabled: true
                        };
                    });
            } catch (e) {
                console.error('Error reading Windows startup apps:', e);
            }
        } else if (platform === 'linux') {
            // Linux startup apps from autostart directory
            const fs = require('fs');
            const autostartDir = path.join(os.homedir(), '.config/autostart');
            try {
                if (fs.existsSync(autostartDir)) {
                    const files = fs.readdirSync(autostartDir);
                    apps = files
                        .filter(f => f.endsWith('.desktop'))
                        .map(f => ({
                            name: f.replace('.desktop', ''),
                            startOnBoot: true,
                            enabled: true
                        }));
                }
            } catch (e) {
                console.error('Error reading Linux startup apps:', e);
            }
        } else if (platform === 'darwin') {
            // macOS startup apps from LaunchAgents
            const fs = require('fs');
            const launchDir = path.join(os.homedir(), 'Library/LaunchAgents');
            try {
                if (fs.existsSync(launchDir)) {
                    const files = fs.readdirSync(launchDir);
                    apps = files
                        .filter(f => f.endsWith('.plist'))
                        .map(f => ({
                            name: f.replace('.plist', ''),
                            startOnBoot: true,
                            enabled: true
                        }));
                }
            } catch (e) {
                console.error('Error reading macOS startup apps:', e);
            }
        }

        return apps.length > 0 ? apps : [];
    } catch (error) {
        console.error('Error getting startup apps:', error);
        return [];
    }
}); 