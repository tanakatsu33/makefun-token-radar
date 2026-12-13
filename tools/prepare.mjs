// Import sealed data and the mandatory, unmodified vendor dependency from the supplied kit.
import { mkdirSync, copyFileSync } from 'node:fs';
import { resolve } from 'node:path';
const kit = resolve('../batch-20261213-2116/x-token-radar-01/token-radar-01-kit');
for (const dir of ['input', 'vendor', 'screenshots']) mkdirSync(dir, { recursive: true });
copyFileSync(`${kit}/input/snapshot.json`, 'input/snapshot.json');
copyFileSync(`${kit}/starter/vendor/makefun-board.ts`, 'vendor/makefun-board.ts');
console.log('Imported sealed snapshot and byte-for-byte vendor dependency; no starter application code copied.');
