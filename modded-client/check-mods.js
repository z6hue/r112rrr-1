'use strict';

const fs = require('fs');
const path = require('path');

const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, 'mods-manifest.json'), 'utf8'));
const modsDir = path.join(__dirname, 'mods');

console.log(`Minecraft: ${manifest.minecraft}`);
console.log(`Loader: ${manifest.loader}`);
console.log(`Expected mods: ${manifest.mods.length}`);

if (!fs.existsSync(modsDir)) {
  console.log('❌ مجلد mods غير موجود.');
  process.exitCode = 1;
  return;
}

const present = new Set(fs.readdirSync(modsDir).filter((x) => x.toLowerCase().endsWith('.jar')));
const missing = manifest.mods.filter((name) => !present.has(name));

if (!missing.length) {
  console.log('✅ كل المودات المطلوبة موجودة.');
  process.exitCode = 0;
} else {
  console.log(`❌ مودات ناقصة: ${missing.length}`);
  for (const name of missing) console.log(` - ${name}`);
  process.exitCode = 1;
}
