'use strict';
/* 1.44 E 方案（黄色书页印）：直接使用已导出的 192/512 图标文件，不再程序化重绘旧绿色图标 */
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
for (const size of [192, 512]) {
  const file = path.join(ROOT, 'icon-' + size + '.png');
  if (!fs.existsSync(file)) throw new Error('缺少 icon-' + size + '.png（E 方案黄色书页印图标）');
  const buf = fs.readFileSync(file);
  if (buf.length < 2000) throw new Error('icon-' + size + '.png 文件异常');
  console.log('icon-' + size + '.png ' + buf.length + 'B（E 方案 · 黄色书页印）');
}
