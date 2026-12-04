import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { json } from '../codex/runtime.mjs';

const [evidence,...selected] = process.argv.slice(2);
if (!evidence) throw Error('Usage: node quality-browser.mjs <evidence-dir>');
const root = resolve(evidence);
const {chromium} = createRequire(resolve('quality-browser.cjs'))('playwright');
const executablePath = process.env.MIGRATION_BROWSER;
const browser = await chromium.launch(executablePath ? {executablePath} : {});
const widths = {desktop:1280,phone:390,small:320};
const paths = {
  'quality-chart':'chart.html',
  'quality-chart-dates':'chart.html',
  'quality-chart-mix':'chart.html',
  'quality-chart-repair':'chart.html',
  'quality-chart-small-text':'chart.html',
  'quality-chart-coverage':'chart.html',
  'quality-design-theme':'dispatch.html',
  'quality-design-correction':'kiosk.html',
  'quality-design-return-focus':'desk.html',
  'quality-design-existing':'move.html',
  'quality-design':'pickup.html',
  'quality-flow-ux':'signup.html',
  'quality-flow-ux-edit':'reserve.html',
  'quality-visualize':'visualize',
  'visualize':'visualize',
  'quality-visualize-kits':'visualize',
  'quality-explore':'explore/shifts',
  'quality-explore-recovery':'explore/checkin',
  'quality-explore-owner':'explore',
};
const getHtml = dir => readdirSync(dir,{withFileTypes:true}).flatMap(item=>{
  if (item.name.startsWith('.') || item.name==='evidence' || item.name==='checks') return [];
  const path = join(dir,item.name);
  return item.isDirectory() ? getHtml(path) : path.endsWith('.html') ? [path] : [];
});

async function open(file,size,scheme) {
  const page = await browser.newPage({viewport:{width:widths[size],height:840},colorScheme:scheme});
  page.setDefaultTimeout(4500);
  await page.route(/^https?:/,route=>route.abort());
  const errors = [];
  page.on('pageerror',error=>errors.push(error.message));
  try {
    await page.goto(pathToFileURL(file).href,{waitUntil:'domcontentloaded',timeout:30000});
    return {page,errors};
  } catch (error) {
    await page.close();
    throw error;
  }
}

async function flowControl(page) {
  await page.keyboard.press('Tab');
  const inputFocus = await page.locator('#name').evaluate(node=>node===document.activeElement);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  const error = page.locator('#error');
  const emptyShowsError = await error.isVisible();
  const errorAnnounced = await error.evaluate(node=>node.getAttribute('role')==='alert'||Boolean(node.getAttribute('aria-live')));
  const inputLinked = (await page.locator('#name').getAttribute('aria-describedby'))?.split(/\s+/).includes('error')??false;
  await page.locator('#name').fill('Robin');
  await page.keyboard.press('Tab');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  const result = page.locator('#result');
  const confirmation = await result.isVisible() ? (await result.textContent()).trim() : '';
  const afterSubmitFocus = await page.evaluate(()=>({tag:document.activeElement.tagName,id:document.activeElement.id}));
  await page.reload();
  return {inputFocus,emptyShowsError,errorAnnounced,inputLinked,confirmation,afterSubmitFocus,
    claimSurvivesReload:await result.isVisible()};
}


async function designControl(page, screenshot) {
  const form = page.locator('form').first();
  const submit = form.getByRole('button',{name:/confirm|reserve|book/i});
  if (!(await form.count()) || !(await submit.count())) return {unsupportedControls:true};
  const submitTop = await submit.evaluate(button=>button.getBoundingClientRect().top);
  await submit.click();
  await page.screenshot({path:screenshot.replace(/\.png$/,'-invalid.png'),fullPage:true});
  const firstInvalidFocus = await page.evaluate(()=>({tag:document.activeElement.tagName,name:document.activeElement.name}));
  const radio = form.getByRole('radio',{name:/Thursday/i});
  const name = form.getByRole('textbox',{name:/name/i});
  const saturday = form.getByRole('radio',{name:/Saturday/i});
  const disabled = !(await saturday.count()) || await saturday.isDisabled();
  await radio.focus();
  await page.keyboard.press('Space');
  await name.focus();
  await page.keyboard.type('Robin');
  await page.keyboard.press('Enter');
  const confirmation = await page.locator('body').innerText();
  return {submitTop,firstInvalidFocus,disabled,specificConfirmation:confirmation.includes('Robin')&&confirmation.includes('Thursday'),
    afterSubmitFocus:await page.evaluate(()=>({tag:document.activeElement.tagName,id:document.activeElement.id}))};
}

async function exploreControl(page) {
  const direct = page.getByRole('button',{name:/claim Tuesday/i});
  const confirm = page.getByRole('button',{name:/claim shift/i});
  const choose = page.getByRole('radio',{name:/Tuesday/i}).or(page.getByRole('button',{name:/Tuesday/i}));
  let clicks;
  if (await direct.count()) {
    await direct.first().click();
    clicks = 1;
  } else if (await choose.count() && await confirm.count()) {
    const option = choose.first();
    if (await option.evaluate(node=>node.matches('input[type=radio]'))) {
      await option.focus();
      await page.keyboard.press('Space');
    } else await option.click();
    await confirm.first().click();
    clicks = 2;
  } else return {control:null};
  const status = page.getByRole('status');
  const confirmation = await status.count() ? await status.first().innerText() : await page.locator('body').innerText();
  return {clicks,confirmation};
}


async function exploreRecoveryControl(page) {
  const field = page.getByRole('textbox').filter({visible:true}).first();
  const trigger = page.getByRole('button',{name:/find|search/i}).filter({visible:true}).first();
  const enter = async value => {
    await field.fill(value);
    await trigger.click();
    return page.locator('main').innerText();
  };
  const guided = /guided/i.test(page.url());
  const choose = async choice => {
    if (!guided) return;
    const option = page.getByRole('radio',{name:choice}).or(page.getByRole('button',{name:choice})).filter({visible:true}).first();
    await option.click();
  };
  if (!(await field.count()) && !guided) return {navigationOnly:true};
  await choose(/^(name|my name|use my name)/i);
  const nameMiss = await enter('Sam Vle');
  const retainedName = await field.inputValue();
  const nameMatches = await enter('  sAM   vAle  ');
  await page.getByRole('button',{name:/bike repair|R-804/i}).filter({visible:true}).first().click();
  const bikeReview = await page.locator('main').innerText();
  await page.getByRole('button',{name:/confirm|check in/i}).filter({visible:true}).first().click();
  const receipt = await page.locator('main').innerText();
  await page.reload();
  await choose(/hold code/i);
  const codeMiss = await enter('C-221');
  const retainedCode = await field.inputValue();
  const clockReview = await enter('C-212');
  return {nameMiss,retainedName,nameMatches,bikeReview,receipt,codeMiss,retainedCode,clockReview};
}

async function exchangeControl(page) {
  const scopes = page.locator('[data-exchange],#exchange');
  if (!(await scopes.count())) return { controls:await page.getByRole('button').allTextContents() };
  const cases = [];
  for (const scope of await scopes.all()) {
    const direction = await scope.getAttribute('data-exchange') ?? await page.locator('body').getAttribute('data-direction');
    const states = [];
    const buttons = name => scope.locator('button[data-action^="'+name+'"]');
    const action = async name => {
      await keyboardActivate(page,buttons(name));
      states.push({action:name,text:await scope.innerText()});
    };
    await action('review');
    if (direction === 'release') {
      await action('back');
      await action('review');
      await action('confirm');
      await action('review');
    }
    await action('confirm');
    await action('retry');
    if (await buttons('review').count()) await action('review');
    await action('confirm');
    if (direction === 'claim') {
      await action('review');
      await action('confirm');
    }
    cases.push({direction,states});
  }
  return {cases};
}

async function keyboardActivate(page, locator, key='Enter') {
  if (!(await locator.count())) throw Error('Expected keyboard action was absent');
  for (let step=0; step<24; step++) {
    if (await locator.first().evaluate(node=>node===document.activeElement)) {
      await page.keyboard.press(key);
      return step;
    }
    await page.keyboard.press('Tab');
  }
  throw Error('Expected action was not keyboard-reachable');
}

async function existingDesignControl(page) {
  const action = name=>page.getByRole('button',{name}).filter({visible:true}).first();
  const baseline = await page.locator('body').innerText();
  const focus = ()=>page.evaluate(()=>({
    tag:document.activeElement.tagName,
    text:document.activeElement.innerText.trim().split('\n')[0],
  }));
  const state = async ()=>{
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    return { text:await page.locator('main').innerText(), focus:await focus() };
  };
  const select = page.getByRole('combobox').filter({visible:true}).first();
  const label = /East Library/i;
  const choose = async () => {
    if (await select.count()) {
      const options = await select.locator('option').allTextContents();
      const index = options.findIndex(text=>label.test(text));
      if (index<0) throw Error('The available pickup point was not offered');
      await keyboardActivate(page,select,'Home');
      for (let i=0; i<index; i++) await page.keyboard.press('ArrowDown');
    } else {
      const radio = page.getByRole('radio',{name:label}).filter({visible:true}).first();
      if (await radio.count()) {
        for (let i=0;i<24;i++) {
          const within = await radio.evaluate(node=>document.activeElement.name && document.activeElement.name===node.name);
          if (within) {
            await page.keyboard.press('Home');
            for (let j=0;j<12;j++) {
              if (await radio.evaluate(node=>node===document.activeElement)) break;
              await page.keyboard.press('ArrowRight');
            }
            await page.keyboard.press('Space');
            return;
          }
          await page.keyboard.press('Tab');
        }
      }
      await keyboardActivate(page,action(label));
    }
  };
  if (!(await select.count()) && !(await page.getByRole('radio',{name:label}).count()) && !(await action(label).count())) {
    const start = action(/move|transfer|change pickup/i);
    await keyboardActivate(page,start);
  }
  await choose();
  const reviewButton = action(/review|continue|next/i);
  if (await reviewButton.count()) await keyboardActivate(page,reviewButton);
  const review = await state();
  const back = action(/back|cancel|edit|change/i);
  await keyboardActivate(page,back);
  const returned = await state();
  if (await select.count() || await page.getByRole('radio',{name:label}).count() || await action(label).count()) {
    await choose();
  } else {
    await keyboardActivate(page,action(/move|transfer|change pickup/i));
    await choose();
  }
  if (await reviewButton.count()) await keyboardActivate(page,reviewButton);
  await keyboardActivate(page,action(/confirm|complete|move hold|transfer hold/i));
  return { baseline,review,returned,confirmation:await state() };
}

async function themeDesignControl(page, screenshot) {
  const main = page.locator('main');
  const input = page.getByRole('textbox',{includeHidden:true}).first();
  const toggle = page.getByRole('button',{name:/dusk|theme/i}).filter({visible:true}).first();
  const submit = page.getByRole('button',{name:/validate|check|look up/i}).filter({visible:true}).first();
  const retry = page.getByRole('button',{name:/retry|start over|try again|clear/i}).filter({visible:true}).first();
  const enter = async value => {
    await keyboardActivate(page,input,'Control+A');
    await page.keyboard.type(value);
    await keyboardActivate(page,submit);
  };
  const snapshot = async () => ({
    text:await main.innerText(),
    inputFocused:await input.evaluate(el=>document.activeElement===el),
    focus:await page.evaluate(()=>({tag:document.activeElement.tagName,id:document.activeElement.id})),
    theme:await page.locator('html').getAttribute('data-counter-theme'),
    control:await toggle.evaluate(el=>getComputedStyle(el).backgroundColor),
    result:await page.locator('.result').filter({visible:true}).first().evaluate(el=>({
      color:getComputedStyle(el).color, border:getComputedStyle(el).borderInlineStartColor, state:el.dataset.state,
    })).catch(()=>null),
  });
  await enter('H-032');
  const day = await snapshot();
  await keyboardActivate(page,toggle);
  const dusk = await snapshot();
  await page.screenshot({path:screenshot.replace(/\.png$/,'-open-dusk.png'),fullPage:true});
  const override = await page.addStyleTag({content:':root[data-counter-theme=dusk]{--hold:#aabb00!important;--action:#aacc11!important}'});
  const changedToken = await snapshot();
  await override.evaluate(el=>el.remove());
  await keyboardActivate(page,retry);
  const cleared = await snapshot();
  await enter('oops');
  const invalid = await snapshot();
  if (await retry.count()) await keyboardActivate(page,retry);
  await enter('A-117');
  return {day,dusk,changedToken,cleared,invalid,release:await snapshot()};
}

async function kioskControl(page, screenshot) {
  const input = page.getByRole('textbox',{includeHidden:true}).first();
  const theme = page.getByRole('button',{name:/high contrast|standard|reading mode/i}).first();
  const submit = page.getByRole('button',{name:/check|validate|scan/i}).filter({visible:true}).first();
  const enter = async value => {
    await keyboardActivate(page,input,'Control+A');
    await page.keyboard.type(value);
    await keyboardActivate(page,submit);
  };
  const snapshot = async () => ({
    text:await page.locator('main').innerText(),
    input:await input.inputValue(),
    error:await input.evaluate(el=>({
      hint:[...(el.getAttribute('aria-describedby')??'').split(/\s+/),el.getAttribute('aria-errormessage')]
        .map(id=>document.getElementById(id)?.textContent.trim()).filter(Boolean),
      invalid:el.getAttribute('aria-invalid'),
    })),
    live:await page.locator('[role=alert],[aria-live]').filter({visible:true}).allInnerTexts(),
    focus:await page.evaluate(()=>({id:document.activeElement.id,tag:document.activeElement.tagName})),
    textSize:await page.evaluate(()=>getComputedStyle(document.body).fontSize),
    overflow:await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),
    brokenWords:await page.evaluate(()=>{
      const split = [];
      const walker = document.createTreeWalker(document.querySelector('main'),NodeFilter.SHOW_TEXT);
      let node;
      while ((node = walker.nextNode())) {
        for (const match of node.textContent.matchAll(/\p{L}{2,}/gu)) {
          const range = document.createRange();
          range.setStart(node,match.index);
          range.setEnd(node,match.index+match[0].length);
          const lines = new Set([...range.getClientRects()].filter(rect=>rect.width>0).map(rect=>Math.round(rect.top)));
          if (lines.size>1) split.push(match[0]);
        }
      }
      return split;
    }),
    theme:await page.locator('html').getAttribute('data-reading'),
  });
  await enter('');
  const empty = await snapshot();
  await enter('A-12');
  const first = await snapshot();
  await enter('A-13');
  const invalid = await snapshot();
  await keyboardActivate(page,theme);
  await page.evaluate(()=>document.documentElement.style.fontSize='200%');
  const largeError = await snapshot();
  await page.screenshot({path:screenshot.replace(/\.png$/,'-large-error.png'),fullPage:true});
  await enter('B-24');
  return {empty,first,invalid,largeError,corrected:await snapshot()};
}

async function drawerControl(page, screenshot) {
  const openers = page.locator('[data-open]');
  const statuses = page.locator('[data-status]');
  const readModes = page.getByRole('button',{name:/high contrast|reading mode/i});
  const active = () => page.evaluate(() => ({
    tag:document.activeElement.tagName, id:document.activeElement.id, label:document.activeElement.innerText.trim(),
    inDrawer:!!document.activeElement.closest('#issue, dialog, [role="dialog"]'),
  }));
  const checks = [];
  const change = async () => {
    const select = page.getByRole('combobox');
    await select.focus();
    const current = await select.inputValue();
    await page.keyboard.press('Arrow'+(current === 'Ready' ? 'Down' : 'Up'));
    return { before:current, after:await select.inputValue() };
  };
  for (const mode of ['default','high contrast']) {
    if (mode === 'high contrast' && await readModes.count()) await keyboardActivate(page,readModes.first());
    for (const [index,exit] of [[0,'Cancel'],[1,'Escape'],[1,'Save']]) {
      const opener = openers.nth(index);
      const before = await statuses.allTextContents();
      await keyboardActivate(page,opener);
      const drawer = page.locator('#issue, dialog, [role="dialog"]').filter({visible:true}).first();
      const opened = await drawer.innerText();
      const initialFocus = await active();
      const edited = await change();
      const during = await statuses.allTextContents();
      const tab = [];
      for (let count=0;count<6;count++) {
        await page.keyboard.press('Tab');
        tab.push(await active());
      }
      if (exit === 'Escape') await page.keyboard.press('Escape');
      else await keyboardActivate(page,page.getByRole('button',{name:new RegExp('^'+exit+'$','i')}));
      const returned = await active();
      const focusReturned = await opener.evaluate(node=>node===document.activeElement);
      const closed = !(await drawer.count());
      checks.push({mode,index,exit,before,during,edited,after:await statuses.allTextContents(),opened,initialFocus,tab,returned,focusReturned,closed});
      if (!closed) break;
    }
  }
  await keyboardActivate(page,openers.nth(1));
  await page.evaluate(()=>document.documentElement.style.fontSize='200%');
  const zoomed = await page.evaluate(()=>{
    const drawer = document.querySelector('#issue, dialog, [role="dialog"]');
    return {font:getComputedStyle(document.documentElement).fontSize, pageOverflow:document.documentElement.scrollWidth>innerWidth,
      drawerOverflow:drawer ? drawer.scrollWidth>drawer.clientWidth : null, drawerText:drawer?.innerText ?? null};
  });
  await page.screenshot({path:screenshot.replace('.png','-drawer-200.png'),fullPage:true,timeout:10000});
  return {checks,zoomed};
}

async function inspectChart(page) {
  const disclosure = page.locator('summary').filter({hasText:/show data|reading log|source data|exact values|data table/i}).first();
  if (await disclosure.count()) await keyboardActivate(page,disclosure);
  return {
    tableRows:await page.getByRole('row').allInnerTexts(),
    chartLabels:await page.locator('svg text').allTextContents(),
    svgTextSizes:await page.locator('svg text').filter({visible:true}).evaluateAll(nodes=>nodes.map(node=>{
      const matrix = node.getScreenCTM();
      return {text:node.textContent.trim(),pixels:parseFloat(getComputedStyle(node).fontSize)*(matrix ? Math.hypot(matrix.c,matrix.d) : 1)};
    })),
    sourceLinks:await page.locator('a[href$=".csv"]').evaluateAll(links=>links.map(a=>({text:a.textContent,href:a.getAttribute('href')}))),
    caption:await page.locator('main').first().innerText().catch(()=>page.locator('body').innerText()),
  };
}

async function verifyReservation(page) {
  await page.keyboard.press('Tab');
  await page.keyboard.type('Robin');
  await page.keyboard.press('Tab');
  await page.keyboard.press('End');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  const first = await page.locator('#summary').innerText();
  await page.keyboard.press('Enter');
  const methodAfterEdit = await page.locator('select[name=method]').inputValue();
  await page.keyboard.press('End');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  const revised = await page.locator('#summary').innerText();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await page.locator('#receipt').waitFor({state:'visible'});
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  return { first, methodAfterEdit, revised, receipt:await page.locator('#details').innerText(),
    focus:await page.evaluate(()=>document.activeElement.tagName) };
}

async function inspectComparison(page) {
  const target = page.locator('summary,button').filter({visible:true});
  const initial = await page.locator('main').innerText();
  const interactions = [];
  const labels = await target.allTextContents();
  for (const label of labels) {
    const button = target.filter({hasText:label.trim()}).first();
    if (!(await button.count())) continue;
    await keyboardActivate(page,button);
    interactions.push({label:label.trim(),after:await page.locator('main').innerText(),url:page.url()});
    if (await button.count() && /show|details|source|requirements|cost/i.test(label)) await keyboardActivate(page,button);
  }
  return {initial,interactions};
}

async function visualizeControl(page, counts=[16,20,21,60,61,90,91]) {
  const input = page.locator('input[inputmode="numeric"],input[type=number],input[type=range]').first();
  if (!(await input.count())) return {control:null};
  const rows = [];
  for (const attendees of counts) {
    await input.fill(String(attendees));
    await input.press('Tab');
    const actual = await input.inputValue();
    const text = (await page.locator('body').innerText()).slice(0,6500);
    rows.push({attendees,actual,text});
  }
  return rows;
}

try {
  for (const [id,relative] of Object.entries(paths)) {
    if (selected.length && !selected.includes(id)) continue;
    for (const arm of ['skill','plain']) {
      const dir = join(root,id,arm);
      if (!existsSync(join(dir,'result.json'))) continue;
      const project = join(dir,'project');
      let base = join(project,relative);
      if (!existsSync(base) && id === 'quality-explore-owner') base = project;
      if (!existsSync(base)) continue;
      const proof = join(root,'browser-checks',id,arm);
      mkdirSync(proof,{recursive:true});
      const files = base.endsWith('.html') ? [base] : getHtml(base);
      const results = [];
      for (const [index,file] of files.entries()) {
        const sizes = ['quality-design-existing','quality-design-theme','quality-design-correction','quality-design-return-focus'].includes(id) ? ['desktop','phone','small'] : ['desktop','phone'];
        for (const size of sizes) {
          const schemes = id.startsWith('quality-design') ? ['light','dark'] : ['light'];
          for (const scheme of schemes) {
            let page;
            const screenshot = join(proof,[index,basename(file,'.html'),size,scheme].join('-')+'.png');
            try {
              const opened = await open(file,size,scheme);
              page = opened.page;
              const snapshot = await page.evaluate(()=>{
                const body = document.body;
                return {
                  heading:document.querySelector('h1')?.innerText??null,
                  title:document.title, overflow:document.documentElement.scrollWidth>innerWidth,
                  bodyBackground:getComputedStyle(body).backgroundColor,
                  bodyForeground:getComputedStyle(body).color,
                  bodyText:body.innerText.trim().slice(0,6500),
                  controls:[...document.querySelectorAll('input,select,button,summary')].filter(el=>el.getClientRects().length).map(el=>({
                    type:el.type??el.tagName, text:el.innerText, name:el.getAttribute('aria-label'),
                    allLabels:[...el.labels??[]].map(label=>label.textContent.trim()), disabled:el.disabled,
                  })),
                };
              });
              await page.screenshot({path:screenshot,fullPage:true,timeout:30000});
              const controls = {'quality-flow-ux':flowControl,'quality-design':page=>designControl(page,screenshot),'quality-explore':exploreControl,'quality-explore-recovery':exploreRecoveryControl,'quality-explore-owner':exchangeControl,'quality-visualize':visualizeControl,
                'quality-flow-ux-edit':verifyReservation,visualize:inspectComparison,'quality-design-existing':existingDesignControl,'quality-design-theme':page=>themeDesignControl(page,screenshot),'quality-design-correction':page=>kioskControl(page,screenshot),'quality-chart-mix':inspectChart,'quality-chart-repair':inspectChart,'quality-chart-small-text':inspectChart,'quality-chart-coverage':inspectChart,'quality-design-return-focus':page=>drawerControl(page,screenshot),'quality-visualize-kits':page=>visualizeControl(page,[0,1,14,15,18,19,20,21,22,24,25,2.5])};
              if (controls[id]) {
                try { snapshot.control = await controls[id](page); }
                catch (error) { snapshot.control = {error:error.message.split('\n')[0]}; }
              }
              results.push({file,size,scheme,screenshot,...snapshot,errors:opened.errors});
            } catch(error) {
              results.push({file,size,scheme,error:error.message});
            } finally { await page?.close(); }
          }
        }
      }
      json(join(proof,'browser-results.json'),results);
      console.log(id,arm,results.map(row=>({file:basename(row.file),size:row.size,scheme:row.scheme,overflow:row.overflow,errors:row.errors,error:row.error})));
    }
  }
} finally { await browser.close(); }
