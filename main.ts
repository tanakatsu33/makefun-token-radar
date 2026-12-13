// Node 22, standard library only. Deterministic sealed-snapshot dashboard builder.
// Value formula and caveats are documented in lib/model.ts and README.md.
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseSnapshot, buildRadar, boardIssue, dataScript } from './lib/model.ts';
import { buildDossier } from './vendor/makefun-board.ts';
const root=fileURLToPath(new URL('.',import.meta.url));
function arg(name: string, fallback: string): string {
  const i=process.argv.indexOf('--'+name);
  if(i<0) return fallback;
  const value=process.argv[i+1];
  if(!value || value.startsWith('--')) throw Error(`--${name} requires a path`);
  return value;
}
let input=arg('input', existsSync('/input/snapshot.json')?'/input/snapshot.json':join(root,'input/snapshot.json'));
if(!input.endsWith('.json')) input=join(input,'snapshot.json');
const out=resolve(arg('output',process.env.MAKEFUN_OUTPUT_DIR ?? '/output'));
if(out===resolve(root)) throw Error('Output must not overwrite repository');
const snapshot=parseSnapshot(readFileSync(input,'utf8'));
const {board,radar}=buildRadar(snapshot);
const issue=boardIssue(board,snapshot); if(issue) throw Error(issue);
mkdirSync(out,{recursive:true});
writeFileSync(join(out,'board.json'),JSON.stringify({rows:board})+'\n');
writeFileSync(join(out,'data.js'),dataScript(radar));
cpSync(join(root,'dashboard'),join(out,'dashboard'),{recursive:true});
// Preview mode is for browser capture only; a normal run always requires the final screenshots.
if(process.argv.includes('--preview')) console.log('Preview ready; dossier deferred until screenshots exist.');
else {
  cpSync(join(root,'screenshots'),join(out,'screenshots'),{recursive:true});
  writeFileSync(join(out,'dossier.json'),buildDossier(out,{text_max_bytes:65536,screenshots:{max:3,max_bytes:524288},dashboard:{max_files:400,max_bytes:4194304}}));
}
console.log(`${board.length} ranked; ${snapshot.watchlist.length}/${snapshot.watchlist.length} watchlist; ${radar.excluded.length} set aside`);
for(const row of board.slice(0,10)) console.log(`${row.rank}. ${row.name} | score/value $${row.implied_value_usd.toLocaleString('en-US')}`);
