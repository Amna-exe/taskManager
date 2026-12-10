'use strict';

const fs = require('fs');
const path = require('path');

const projectRoot = path.resolve(__dirname, '..');
const distDirectory = path.join(projectRoot, 'dist');

fs.rmSync(distDirectory, { recursive: true, force: true });
fs.mkdirSync(distDirectory, { recursive: true });

for (const filename of ['server.js', 'package.json', 'package-lock.json']) {
  fs.copyFileSync(
    path.join(projectRoot, filename),
    path.join(distDirectory, filename)
  );
}

fs.cpSync(
  path.join(projectRoot, 'public'),
  path.join(distDirectory, 'public'),
  { recursive: true }
);

const sourceDateEpoch = Number(process.env.SOURCE_DATE_EPOCH);
const buildTimestamp = Number.isFinite(sourceDateEpoch) && sourceDateEpoch >= 0
  ? new Date(sourceDateEpoch * 1000).toISOString()
  : new Date().toISOString();

fs.writeFileSync(
  path.join(distDirectory, 'build-info.json'),
  `${JSON.stringify({
    buildTimestamp,
    buildNumber: process.env.BUILD_NUMBER || 'local',
  }, null, 2)}\n`
);

console.log(`Build output created at ${distDirectory}.`);
