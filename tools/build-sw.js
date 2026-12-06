// 產生離線用的 sw.js（列出所有要先存到手機裡的檔案）。
// 新增或更換頭像、圖示、程式檔之後，執行一次：node tools/build-sw.js
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const listDir = (dir) => fs.readdirSync(path.join(root, dir))
  .filter(f => !f.startsWith('.'))
  .sort()
  .map(f => `${dir}/${f}`);

const core = [
  './',
  'index.html',
  'manifest.json',
  'css/style.css',
  ...listDir('js'),
  ...listDir('assets/icons')
];
const portraits = listDir('assets/portraits');

// 版本號由檔案內容決定：檔案改變時，手機上的舊資料才會換新。
// 程式與頭像分開計算，只改程式時不必重新下載全部頭像。
const crypto = require('crypto');
const digest = (files) => {
  const h = crypto.createHash('sha1');
  files.filter(f => f !== './').forEach(f => h.update(f).update(fs.readFileSync(path.join(root, f))));
  return h.digest('hex').slice(0, 10);
};
const coreVersion = digest(core);
const portraitVersion = digest(portraits);

const template = fs.readFileSync(path.join(__dirname, 'sw-template.js'), 'utf8');
const out = template
  .replace('__CORE_VERSION__', coreVersion)
  .replace('__PORTRAIT_VERSION__', portraitVersion)
  .replace('__CORE__', JSON.stringify(core, null, 2))
  .replace('__PORTRAITS__', JSON.stringify(portraits));
fs.writeFileSync(path.join(root, 'sw.js'), out);
console.log(`sw.js 已更新（程式版本 ${coreVersion}、頭像版本 ${portraitVersion}，核心 ${core.length} 個檔案、頭像 ${portraits.length} 張）`);
