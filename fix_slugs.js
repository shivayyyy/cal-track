const fs = require('fs');
let file = fs.readFileSync('packages/database/prisma/seed-templates.ts', 'utf8');

const slugsStart = file.indexOf('const EXERCISE_SLUGS: Record<string, string> = {');
const slugsEnd = file.indexOf('};', slugsStart);

let slugsBlock = file.substring(slugsStart, slugsEnd);

const lines = slugsBlock.split('\n');
const seen = new Set();
const newLines = [];

for (const line of lines) {
  const match = line.match(/^\s*'([^']+)'\s*:/);
  if (match) {
    const key = match[1];
    if (seen.has(key)) {
      continue; // skip duplicate
    }
    seen.add(key);
  }
  newLines.push(line);
}

const newBlock = newLines.join('\n');
file = file.substring(0, slugsStart) + newBlock + file.substring(slugsEnd);
fs.writeFileSync('packages/database/prisma/seed-templates.ts', file);
