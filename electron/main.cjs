const { app, BrowserWindow } = require('electron');
const path = require('path');

function createWindow() {
  const iconFile =
    process.platform === 'win32'
      ? path.join(__dirname, '..', 'build', 'icon.ico')
      : path.join(__dirname, '..', 'build', 'icon.png');

  const win = new BrowserWindow({
    width: 1400,
    height: 890,
    minWidth: 1140,
    minHeight: 740,
    backgroundColor: '#0b0914',
    autoHideMenuBar: true,
    icon: iconFile,
    title: "PIXEL PHASE HOLD'EM",
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    win.loadURL(devUrl);
  } else {
    win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  if (process.env.SMOKE_TEST === '1') {
    win.webContents.on('did-finish-load', async () => {
      try {
        const titleText = await win.webContents.executeJavaScript(
          "document.querySelector('.menu-brand-title')?.textContent || 'MISSING'"
        );
        console.log('SMOKE_RENDERED_TITLE:', titleText);
        app.exit(titleText.includes('HOLD') ? 0 : 1);
      } catch (err) {
        console.error('SMOKE_ERROR:', err);
        app.exit(1);
      }
    });
  }
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
