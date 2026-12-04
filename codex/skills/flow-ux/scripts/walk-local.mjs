import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const [scenarioFile, evidencePath] = process.argv.slice(2);
if (!scenarioFile || !evidencePath) {
  console.error('Usage: node walk-local.mjs <scenario.json> <evidence directory>');
  process.exit(2);
}

const specPath = resolve(scenarioFile);
const spec = JSON.parse(readFileSync(specPath,'utf8'));
if (typeof spec.file!=='string' || !spec.paths?.length) {
  throw Error('Scenario needs a local file and at least one path.');
}
const target = pathToFileURL(resolve(dirname(specPath),spec.file)).href;
const evidence = resolve(evidencePath);
mkdirSync(evidence,{recursive:true});

let playwright;
try { playwright = createRequire(resolve('playwright-resolver.cjs'))('playwright'); }
catch { playwright = await import('playwright'); }
const executablePath = process.env.PLAYWRIGHT_CHROME_EXECUTABLE;
const browser = await playwright.chromium.launch(executablePath ? {executablePath} : {});
const passes = [];

try {
  for (const [pathIndex, path] of spec.paths.entries()) {
    const phone = path.viewport==='phone';
    const page = await browser.newPage(phone
      ? {viewport:{width:390,height:844},hasTouch:true,isMobile:true}
      : {viewport:{width:1280,height:860}});
    const result = {path:path.name,viewport:phone?'phone':'desktop',steps:[],errors:[]};
    passes.push(result);
    page.setDefaultTimeout(4000);
    await page.route(/^https?:/,route=>route.abort());
    page.on('pageerror',error=>result.errors.push(error.message));
    try {
      await page.goto(target,{waitUntil:'load',timeout:10000});
      for (const [stepIndex,step] of path.steps.entries()) {
        const record = {action:step.action,selector:step.selector,description:step.description};
        result.steps.push(record);
        const subject = step.selector ? page.locator(step.selector) : null;
        try {
          switch (step.action) {
            case 'fill': await subject.fill(step.value); break;
            case 'click': await subject.click(); break;
            case 'tap': await subject.tap(); break;
            case 'select': await subject.selectOption(step.value); break;
            case 'press': await page.keyboard.press(step.value); break;
            case 'type': await page.keyboard.type(step.value); break;
            case 'reload': await page.reload({waitUntil:'load',timeout:10000}); break;
            case 'observe': {
              const visible = await subject.isVisible();
              record.observed = visible ? {visible,text:(await subject.innerText()).trim().slice(0,500)} : {visible};
              break;
            }
            default: throw Error('Unknown action '+step.action);
          }
          record.focus = await page.evaluate(()=>{
            const element = document.activeElement;
            return {tag:element.tagName,id:element.id,name:element.getAttribute('name')};
          });
          if (step.screenshot) {
            const name = (pathIndex+1)+'-'+(stepIndex+1)+'.png';
            await page.screenshot({path:join(evidence,name),timeout:5000});
            record.screenshot = name;
          }
        } catch (error) {
          record.unverified = error.message;
          break;
        }
      }
    } catch (error) {
      result.errors.push(error.message);
    } finally {
      await page.close();
    }
  }
} finally {
  await browser.close();
  writeFileSync(join(evidence,'walkthrough.json'),JSON.stringify(passes,null,2)+'\n');
}
for (const path of passes) {
  console.log(path.path, path.viewport, path.steps.length+' step(s)', path.errors.length+' error(s)');
  for (const step of path.steps) {
    if (step.observed) console.log(' ',step.description??step.selector,JSON.stringify(step.observed));
    if (step.unverified) console.log('  Unverified:',step.unverified.split('\n')[0]);
  }
}
if (passes.some(path=>path.errors.length||path.steps.some(step=>step.unverified))) process.exitCode = 1;
