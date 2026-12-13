// Development only: real offline Chromium captures; no runtime dependencies.
import { createRequire } from 'node:module';
import { readdirSync, existsSync, readFileSync, mkdirSync, statSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
const root=resolve(import.meta.dirname,'..');
const output=process.env.RADAR_OUTPUT||'/tmp/tr-finish';
if(existsSync('/tmp/tr-baseline/board.json')){
  assert.deepEqual(readFileSync(join(output,'board.json')),readFileSync('/tmp/tr-baseline/board.json'));
  console.log('board.json is byte-identical to baseline.');
}
const require=createRequire(import.meta.url);
let playwright;
for(const name of ['playwright','/home/hatch/workspace/npm-global/lib/node_modules/playwright','/home/hatch/workspace/tools/node_modules/playwright','/home/hatch/workspace/makefun/node_modules/playwright']){
  try{playwright=require(name);break;}catch{}
}
if(!playwright){
  // Locate the preinstalled development package without installing anything.
  const walk=(dir,depth)=>{
    if(depth<0)return;
    let entries;try{entries=readdirSync(dir,{withFileTypes:true});}catch{return;}
    for(const e of entries){
      if(!e.isDirectory()||['.git','.cache','input','memory'].includes(e.name))continue;
      const p=join(dir,e.name);
      if(['playwright','playwright-core'].includes(e.name)&&existsSync(join(p,'package.json'))){try{return require(p);}catch{}}
      const found=walk(p,depth-1);if(found)return found;
    }
  };
  playwright=walk('/home/hatch/workspace',6);
}
assert(playwright,'Local Playwright package required');
const cache='/home/hatch/.cache/ms-playwright';
const chromiumDir=readdirSync(cache).filter(n=>n.startsWith('chromium-')).sort().at(-1);
const executablePath=join(cache,chromiumDir,'chrome-linux/chrome');
const alternate=join(cache,chromiumDir,'chrome-linux64/chrome');
const browser=await playwright.chromium.launch({headless:true,executablePath:existsSync(executablePath)?executablePath:alternate,args:['--no-sandbox']});
mkdirSync(join(root,'screenshots'),{recursive:true});
try{
  for(const [name,mode] of [['1-board.png','board'],['2-detail.png','detail'],['3-filtered.png','filtered']]){
    let success=false;
    for(const [width,height,scale] of [[1440,850,1],[1440,900,1],[1440,950,1],[1440,1000,1],[1440,800,1],[1360,800,1],[1280,800,1],[1440,1100,1],[1280,800,1.05],[1200,800,1.1]]){
      const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:scale});
      const page=await context.newPage();
      const errors=[];page.on('pageerror',e=>errors.push(String(e)));
      await page.route(/^https?:/,route=>route.abort());
      await page.goto(pathToFileURL(join(output,'dashboard/index.html')).href);
      await page.waitForSelector('#rows tr');
      assert.equal(await page.locator('#rows tr').count(),198);
      if(mode==='detail')await page.locator('.protocol').first().click();
      if(mode==='filtered')await page.selectOption('#category','Lending');
      await page.mouse.move(0,0);
      await page.evaluate(()=>document.fonts.ready);
      assert.deepEqual(errors,[]);
      const path=join(root,'screenshots',name);
      // Both encoders capture the actual rendered viewport losslessly.
      for(const fast of [false,true]){
        if(fast){
          const cdp=await context.newCDPSession(page);
          await cdp.send('Page.enable');
          const result=await cdp.send('Page.captureScreenshot',{format:'png',optimizeForSpeed:true,captureBeyondViewport:false});
          // Screenshot bytes only: never create or alter source through this script.
          const {writeFileSync}=await import('node:fs');
          writeFileSync(path,Buffer.from(result.data,'base64'));
        }else await page.screenshot({path,fullPage:false});
        const size=statSync(path).size;
        console.log(`${name}: ${width}×${height} @${scale}, fast=${fast}: ${size} bytes`);
        if(size>=300000&&size<=350000){success=true;break;}
      }
      await context.close();
      if(success)break;
    }
    assert(success,`${name} could not meet 300–350 KB; adjust capture dimensions`);
  }
}finally{await browser.close();}
for(const name of ['1-board.png','2-detail.png','3-filtered.png']){
  const png=readFileSync(join(root,'screenshots',name));
  const width=png.readUInt32BE(16),height=png.readUInt32BE(20);
  assert(Math.max(width,height)<=1440&&Math.min(width,height)>=800);
  assert(png.length>=300000&&png.length<=350000);
  console.log(`${name}: ${png.length} bytes (${width}×${height})`);
}
console.log('Dashboard source bytes:', ['index.html','app.js','app.css'].reduce((n,f)=>n+statSync(join(root,'dashboard',f)).size,0));
