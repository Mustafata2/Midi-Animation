const { app, BrowserWindow, dialog, ipcMain, Menu } = require('electron');
const path = require('path');
const fs = require('fs');

// Not: Eğer bazı sistemlerde siyah ekran sorunu yaşanırsa,
// app.disableHardwareAcceleration(); açılabilir.

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 850,
    minWidth: 900,
    minHeight: 600,
    backgroundColor: '#0a0a0f',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  Menu.setApplicationMenu(null);

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// Open MIDI file dialog
ipcMain.handle('open-file-dialog', async () => {
  if (!mainWindow) return null;
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'MIDI Dosyası Seç',
    filters: [
      { name: 'MIDI Files', extensions: ['mid', 'midi'] }
    ],
    properties: ['openFile']
  });

  if (!result.canceled && result.filePaths.length > 0) {
    const filePath = result.filePaths[0];
    const fileBuffer = fs.readFileSync(filePath);
    return {
      path: filePath,
      name: path.basename(filePath),
      buffer: fileBuffer.buffer.slice(fileBuffer.byteOffset, fileBuffer.byteOffset + fileBuffer.byteLength)
    };
  }
  return null;
});

// Read MIDI file from path
ipcMain.handle('read-file', async (event, filePath) => {
  try {
    const fileBuffer = fs.readFileSync(filePath);
    return {
      path: filePath,
      name: path.basename(filePath),
      buffer: fileBuffer.buffer.slice(fileBuffer.byteOffset, fileBuffer.byteOffset + fileBuffer.byteLength)
    };
  } catch (e) {
    return null;
  }
});

// Save video file
ipcMain.handle('save-video-file', async (event, buffer) => {
  if (!mainWindow) return;
  const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
    title: 'Videoyu Kaydet',
    defaultPath: 'animusic-export.webm',
    filters: [
      { name: 'WebM Video', extensions: ['webm'] }
    ]
  });

  if (!canceled && filePath) {
    // buffer is an ArrayBuffer/Uint8Array passed from renderer
    fs.writeFileSync(filePath, Buffer.from(buffer));
    return filePath;
  } else {
    throw new Error('Canceled');
  }
});

ipcMain.handle('get-app-version', () => app.getVersion());

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
