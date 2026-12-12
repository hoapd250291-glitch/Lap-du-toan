const { app, BrowserWindow, Menu, shell, dialog } = require('electron');
const path = require('path');
const fs = require('fs');

// Chỉ cho chạy 1 cửa sổ (mở lần 2 sẽ đưa cửa sổ cũ lên)
if (!app.requestSingleInstanceLock()) { app.quit(); }

let win;
const stateFile = path.join(app.getPath('userData'), 'window.json');
const loadState = () => { try { return JSON.parse(fs.readFileSync(stateFile, 'utf8')); } catch (e) { return {}; } };
const saveState = () => {
  if (!win) return;
  try {
    const b = win.getNormalBounds();
    fs.writeFileSync(stateFile, JSON.stringify({ ...b, max: win.isMaximized() }));
  } catch (e) {}
};

function create() {
  const st = loadState();
  win = new BrowserWindow({
    width: st.width || 1400, height: st.height || 850, x: st.x, y: st.y,
    minWidth: 900, minHeight: 600,
    backgroundColor: '#0f172a',
    title: 'Dự toán BDTX',
    icon: path.join(__dirname, 'build', 'icon.png'),
    autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, nodeIntegration: false, spellcheck: false }
  });
  Menu.setApplicationMenu(null);
  if (st.max) win.maximize();
  win.loadFile(path.join(__dirname, 'index.html'));

  // Link ngoài mở bằng trình duyệt; cửa sổ con (nếu có) mở trong app
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) { shell.openExternal(url); return { action: 'deny' }; }
    return { action: 'allow' };
  });

  // Tải file (Xuất Excel, Lưu JSON, Lưu HTML...) -> hộp thoại chọn nơi lưu
  win.webContents.session.on('will-download', (e, item) => {
    item.setSaveDialogOptions({ defaultPath: path.join(app.getPath('documents'), item.getFilename()) });
  });

  // Phím tắt: F11 toàn màn hình, Ctrl +/-/0 thu phóng, F12 devtools, F5 tải lại
  win.webContents.on('before-input-event', (e, i) => {
    if (i.type !== 'keyDown') return;
    const wc = win.webContents;
    if (i.key === 'F11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
    else if (i.key === 'F12') { wc.toggleDevTools(); e.preventDefault(); }
    else if (i.control && (i.key === '=' || i.key === '+')) { wc.setZoomLevel(wc.getZoomLevel() + 0.5); e.preventDefault(); }
    else if (i.control && i.key === '-') { wc.setZoomLevel(wc.getZoomLevel() - 0.5); e.preventDefault(); }
    else if (i.control && i.key === '0') { wc.setZoomLevel(0); e.preventDefault(); }
  });

  win.on('close', saveState);
  win.on('closed', () => { win = null; });
}

app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.whenReady().then(create);
app.on('window-all-closed', () => app.quit());
