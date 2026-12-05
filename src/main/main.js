const { app, BrowserWindow, ipcMain, dialog, session } = require('electron');
const path = require('path');
const fs = require('fs');

let mainWindow;
let transcriptWindow;

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 400,
    height: 600,
    resizable: true,
    frame: true,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js')
    }
  });

  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));
  
  if (process.argv.includes('--dev')) {
    mainWindow.webContents.openDevTools();
  }
}

function createTranscriptWindow() {
  transcriptWindow = new BrowserWindow({
    width: 800,
    height: 400,
    x: 100,
    y: 100,
    frame: true,
    resizable: true,
    alwaysOnTop: true,
    transparent: false,
    backgroundColor: '#1e1e1e',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js')
    }
  });

  transcriptWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  transcriptWindow.loadFile(path.join(__dirname, '../renderer/transcript.html'));
  
  if (process.argv.includes('--dev')) {
    transcriptWindow.webContents.openDevTools();
  }

  transcriptWindow.on('closed', () => {
    transcriptWindow = null;
  });
}

// IPC Handlers
ipcMain.handle('open-transcript-window', () => {
  if (!transcriptWindow) {
    createTranscriptWindow();
  } else {
    transcriptWindow.focus();
  }
  return true;
});

ipcMain.handle('send-transcript-update', (event, data) => {
  if (transcriptWindow && !transcriptWindow.isDestroyed()) {
    transcriptWindow.webContents.send('transcript-update', data);
  }
});

ipcMain.handle('clear-transcript', () => {
  if (transcriptWindow && !transcriptWindow.isDestroyed()) {
    transcriptWindow.webContents.send('clear-transcript');
  }
});

ipcMain.handle('save-transcript', async (event, content) => {
  const result = await dialog.showSaveDialog({
    title: 'Save Transcript',
    defaultPath: `transcript-${Date.now()}.txt`,
    filters: [
      { name: 'Text Files', extensions: ['txt'] },
      { name: 'Markdown', extensions: ['md'] }
    ]
  });

  if (!result.canceled && result.filePath) {
    try {
      fs.writeFileSync(result.filePath, content, 'utf-8');
      return { success: true, path: result.filePath };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }
  return { success: false, error: 'Cancelled' };
});

// Grant only what the app needs: audio input and copying the transcript
const ALLOWED_PERMISSIONS = new Set(['media', 'clipboard-sanitized-write']);

app.whenReady().then(() => {
  session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => {
    callback(ALLOWED_PERMISSIONS.has(permission));
  });
  createMainWindow();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createMainWindow();
  }
});
