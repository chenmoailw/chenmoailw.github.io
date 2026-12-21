#!/usr/bin/env node
'use strict';
/* 把构建产物整理成可直接静态部署的 web 目录：manifest.webmanifest -> manifest.json 同步引用 */
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const target = path.resolve(process.argv[2] || path.join(ROOT, 'dist'));
if (!fs.existsSync(path.join(ROOT, 'index.html'))) {
  console.error('缺少 index.html，请先执行 node build/transform.js');
  process.exit(1);
}
fs.mkdirSync(target, { recursive: true });
for (const f of ['sw.js', 'icon-192.png', 'icon-512.png']) {
  fs.copyFileSync(path.join(ROOT, f), path.join(target, f));
}
let index = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').replace(/manifest\.webmanifest/g, 'manifest.json');
fs.writeFileSync(path.join(target, 'index.html'), index);
let sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8').replace(/manifest\.webmanifest/g, 'manifest.json');
fs.writeFileSync(path.join(target, 'sw.js'), sw);
fs.copyFileSync(path.join(ROOT, 'manifest.webmanifest'), path.join(target, 'manifest.json'));
console.log('已生成可直接静态部署的 web 目录：' + target);
