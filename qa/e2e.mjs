// End-to-end QA for 医背 2.0 web preview (real Chromium input + DOM assertions).
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { launch } from './cdp.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..', 'app-web');
const shots = path.join(__dirname, 'shots');
fs.mkdirSync(shots, { recursive: true });

let pass = 0, fail = 0; const failures = [];
function check(name, ok, detail = '') {
  if (ok) { pass++; console.log('  PASS  ' + name + (detail ? '  — ' + detail : '')); }
  else { fail++; failures.push(name + (detail ? ' — ' + detail : '')); console.log('  FAIL  ' + name + (detail ? '  — ' + detail : '')); }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const b = await launch({ root });
let section = 'boot';
async function step(title, fn) {
  section = title; console.log('\n== ' + title);
  try { await fn(); } catch (e) { fail++; failures.push(section + ' threw: ' + String(e && e.message || e).slice(0, 400)); console.log('  ERROR ' + (e && e.stack || e)); }
}
async function waitFor(expr, timeout = 2500, interval = 90) {
  const until = Date.now() + timeout;
  while (Date.now() < until) {
    try { if (await b.evaluate(expr)) return true; } catch (e) {}
    await sleep(interval);
  }
  return false;
}
const errors = () => b.consoleLogs.filter((l) => /^(error|exception)/.test(l.type) || /^log\/error/.test(l.type));
const click = (sel) => b.evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(sel)}); if(!e) return 'missing'; e.click(); return 'ok';})()`);

try {
  await b.goto(b.base + '/index.html', 2200);
  await b.evaluate('localStorage.clear(); sessionStorage.clear();');
  // 首次使用的外观默认跟随当地时段（19:00–06:00 为夜间）；测试需要确定的日间起点，显式落回青岚日间再刷新。
  await b.evaluate("window.__ybV2Debug.setSkin('day');");
  await sleep(300);
  await b.send('Page.reload', { ignoreCache: true });
  await sleep(2200);

  await step('首页基础与 5 个导航、版本号', async () => {
    const st = await b.evaluate(`(()=>{const q=s=>document.querySelector(s);return {v: window.__ybV2Debug && window.__ybV2Debug.view(), body: document.body.className, skin: document.body.getAttribute('data-v2-skin'), nav: [...document.querySelectorAll('.main-nav .nav-btn')].map(x=>x.dataset.view+':'+x.textContent.trim()), title: document.title, ver: (q('.version-pill')||{}).textContent||'', memoHidden: q('#view-memo').hidden};})()`);
    check('初始 view=library', st.v === 'library', JSON.stringify(st.v));
    check('5 个导航（含备忘）', st.nav.length === 5 && st.nav[3].startsWith('memo'), st.nav.join(' | '));
    check('标题为 2.0', /2\.0/.test(st.title), st.title);
    check('版本角标 2.0', /2\.0/.test(st.ver), st.ver);
    check('浅色主题为 day', st.skin === 'day', st.skin);
    check('备忘视图初始隐藏', st.memoHidden === true);
    await b.screenshot(path.join(shots, 'e2e-01-library-empty.png'));
  });

  await step('载入示例数据 → 知识库布局', async () => {
    await b.evaluate(`document.querySelector('#emptyDemoBtn').click()`);
    await sleep(700);
    const st = await b.evaluate(`(()=>({units: document.querySelectorAll('#unitList > *').length, folders: document.querySelectorAll('#folderPanel .folder-card, #folderPanel .folder-card-wrap, #folderPanel .folder-item').length, text: document.querySelector('#unitList').innerText.slice(0,160), foldersText: (document.querySelector('#folderPanel')||{}).innerText ? document.querySelector('#folderPanel').innerText.slice(0,160):''}))()`);
    check('示例单元已载入', st.units >= 3, 'units=' + st.units + ' | ' + st.text.replace(/\n+/g, ' / ').slice(0, 90));
    console.log('     folders:', st.foldersText.replace(/\n+/g, ' / ').slice(0, 120));
    await sleep(450);
    await b.screenshot(path.join(shots, 'e2e-02-library-demo.png'));
  });

  await step('底部导航 → 抽背视图', async () => {
    await click('.main-nav .nav-btn[data-view="review"]');
    check('切换到 review', await waitFor(`window.__ybV2Debug.view()==='review'`, 1200));
    await sleep(700);
    check('review 视图可见', await b.evaluate(`document.querySelector('#view-review').hidden===false`));
    await b.screenshot(path.join(shots, 'e2e-03-review-home.png'));
    // try starting a review
    const startRes = await b.evaluate(`(()=>{const root=document.querySelector('#reviewStage'); const btns=[...root.querySelectorAll('button')]; const b=btns.find(x=>/开始.*抽背|开始抽背/.test(x.textContent)); if(!b) return {started:false, text: root.innerText.slice(0,200)}; b.click(); return {started:true, label:b.textContent.trim()};})()`);
    check('存在“开始抽背”入口', startRes.started === true, JSON.stringify(startRes).slice(0, 160));
    if (startRes.started) {
      await sleep(1100);
      await b.screenshot(path.join(shots, 'e2e-04-review-card.png'));
      const rv = await b.evaluate(`(()=>{const root=document.querySelector('#reviewStage'); return {text: root.innerText.slice(0,300), btns:[...root.querySelectorAll('button')].map(x=>x.textContent.trim().replace(/\\s+/g,' ')).filter(Boolean).slice(0,14)};})()`);
      console.log('     review text:', rv.text.replace(/\n+/g, ' / ').slice(0, 180));
      console.log('     review buttons:', rv.btns.join(' | ').slice(0, 220));
    }
  });

  await step('复习档案视图', async () => {
    await click('.main-nav .nav-btn[data-view="stats"]');
    check('切换到 stats', await waitFor(`window.__ybV2Debug.view()==='stats'`, 1200));
    await sleep(700);
    check('stats 视图可见', await b.evaluate(`document.querySelector('#view-stats').hidden===false`));
    await b.screenshot(path.join(shots, 'e2e-05-stats.png'));
    const t = await b.evaluate(`document.querySelector('#statsStage').innerText.replace(/\\n+/g,' / ').slice(0,260)`);
    console.log('     stats text:', t);
  });

  await step('我的 / 设置文案 / 版本卡', async () => {
    await click('.main-nav .nav-btn[data-view="profile"]');
    check('切换到 profile', await waitFor(`window.__ybV2Debug.view()==='profile'`, 1200));
    await sleep(700);
    await b.screenshot(path.join(shots, 'e2e-06-profile.png'));
    const t = await b.evaluate(`document.querySelector('#profileStage').innerText.replace(/\\n+/g,' / ')`);
    console.log('     profile text:', t.slice(0, 340));
    check('我的页含回退入口', /回退/.test(t));
    check('我的页显示 2.0', /2\.0/.test(t));
    // go settings
    const found = await b.evaluate(`(()=>{const b=[...document.querySelectorAll('#profileStage button, #profileStage [role="button"], #view-profile button')].find(x=>/设置/.test(x.textContent)); if(b){b.click(); return true;} return 'none';})()`);
    await sleep(600);
    if (found === true) {
      await b.screenshot(path.join(shots, 'e2e-07-settings.png'));
      const stt = await b.evaluate(`document.querySelector('#settingsStage').innerText.replace(/\\n+/g,' / ').slice(0,400)`);
      console.log('     settings text:', stt);
    } else console.log('     settings button not found by text');
  });

  await step('备忘录：导航进入、待办新增/完成/筛选', async () => {
    await click('.main-nav .nav-btn[data-view="memo"]');
    check('切换到 memo', await waitFor(`window.__ybV2Debug.view()==='memo'`, 1200));
    await sleep(700);
    const before = await b.evaluate(`document.querySelectorAll('#v2TodoList .v2-todo').length`);
    check('默认示例待办存在', before === 3, 'count=' + before);
    await b.screenshot(path.join(shots, 'e2e-08-memo-todo.png'));
    // add a todo
    const addRes = await b.evaluate(`(()=>{const i=document.querySelector('#v2TodoInput'); i.value='买一本听诊器'; i.dispatchEvent(new Event('input',{bubbles:true})); const btn=document.querySelector('[data-v2-todo-add]'); btn.click(); return {v:i.value, list: document.querySelectorAll('#v2TodoList .v2-todo').length};})()`);
    await sleep(500);
    const added = await b.evaluate(`(()=>{const rows=[...document.querySelectorAll('#v2TodoList .v2-todo')]; return {count: rows.length, texts: rows.map(r=>r.innerText.trim().replace(/\\n+/g,' ')), stored: JSON.parse(localStorage.getItem('yibei_v2_memo_v1')||'{}').todos.length};})()`);
    check('新增待办立即出现', added.count === before + 1 && added.texts.some((x) => x.includes('买一本听诊器')), JSON.stringify(added).slice(0, 200));
    check('待办已持久化', added.stored === before + 1, 'stored=' + added.stored);
    await b.evaluate(`(()=>{const row=[...document.querySelectorAll('#v2TodoList .v2-todo')].find(r=>r.innerText.includes('买一本听诊器')); const btn=row&&row.querySelector('[data-v2-todo-toggle]'); if(btn) btn.click();})()`);
    await sleep(600);
    const toggled = await b.evaluate(`(()=>{const rows=[...document.querySelectorAll('#v2TodoList .v2-todo')]; const row=rows.find(r=>r.innerText.includes('买一本听诊器')); const stored=JSON.parse(localStorage.getItem('yibei_v2_memo_v1')||'{}'); const t=(stored.todos||[]).find(x=>String(x.text||'').includes('买一本听诊器')); return {cls:row?row.className:'none', done:t?t.done:null, text:row?row.innerText.replace(/\\n+/g,' '):''};})()`);
    check('勾选完成待办', toggled.done === true || /\b(is-done|done|completed)\b/.test(toggled.cls), JSON.stringify(toggled).slice(0, 220));
    await sleep(300);
    await b.screenshot(path.join(shots, 'e2e-09-memo-todo-done.png'));
    // filter done
    await b.evaluate(`document.querySelector('[data-v2-filter="done"]').click()`);
    await sleep(400);
    const filtered = await b.evaluate(`(()=>({visible: document.querySelector('#v2TodoList').innerText.replace(/\\n+/g,' / ').slice(0,200), total: document.querySelectorAll('#v2TodoList .v2-todo').length}))()`);
    console.log('     done filter:', JSON.stringify(filtered).slice(0, 240));
    await b.evaluate(`document.querySelector('[data-v2-filter="all"]').click()`);
    await sleep(250);
  });

  await step('备忘录：备忘新建/自动保存/搜索/删除', async () => {
    await click('[data-v2-tab="notes"]');
    check('切到备忘列表', await waitFor(`document.querySelector('.v2-memo-view').getAttribute('data-v2-tab-active')==='notes' || document.querySelector('[data-v2-tab="notes"]').classList.contains('is-active') || !document.querySelector('#v2NotesPanel')?.hidden`, 900));
    await sleep(500);
    await b.screenshot(path.join(shots, 'e2e-10-memo-notes.png'));
    const n0 = await b.evaluate(`document.querySelectorAll('#v2NoteList .v2-note-card, #v2NoteList [data-v2-note-open]').length`);
    await click('[data-v2-note-new]');
    await sleep(500);
    check('备忘编辑层已打开', await b.evaluate(`!document.querySelector('#v2NoteMask').hidden`));
    await b.evaluate(`(()=>{const t=document.querySelector('#v2NoteTitle'); t.value='心内科轮转备忘'; t.dispatchEvent(new Event('input',{bubbles:true})); const x=document.querySelector('#v2NoteBody'); x.value='周一上午跟主任查房，重点复习房颤抗凝与心衰分级。\\n带上听诊器。'; x.dispatchEvent(new Event('input',{bubbles:true}));})()`);
    await sleep(650);
    const st = await b.evaluate(`(()=>{const s=document.querySelector('#v2NoteSaved'); return {saved:s?s.textContent:'', title:document.querySelector('#v2NoteTitle').value, body:document.querySelector('#v2NoteBody').value.length};})()`);
    check('输入后自动保存状态更新', st.saved === '已自动保存', JSON.stringify(st));
    await b.screenshot(path.join(shots, 'e2e-11-note-editor.png'));
    await click('[data-v2-note-close]');
    await sleep(650);
    const list = await b.evaluate(`(()=>({hidden: document.querySelector('#v2NoteMask').hidden, count: document.querySelectorAll('#v2NoteList [data-v2-note-open]').length, text: document.querySelector('#v2NoteList').innerText.replace(/\\n+/g,' / ').slice(0,240), stored: (JSON.parse(localStorage.getItem('yibei_v2_memo_v1')||'{}').notes||[]).length}))()`);
    check('关闭后列表新增该备忘', list.count === n0 + 1 && list.text.includes('心内科轮转备忘'), JSON.stringify(list).slice(0, 260));
    check('备忘已持久化', list.stored === n0 + 1, 'stored=' + list.stored + ' (含默认 1 条)');
    await b.screenshot(path.join(shots, 'e2e-12-memo-notes-after.png'));
    // search
    await b.evaluate(`(()=>{const q=document.querySelector('#v2NoteSearch'); q.value='心内科'; q.dispatchEvent(new Event('input',{bubbles:true}));})()`);
    await sleep(350);
    const search = await b.evaluate(`(()=>({count: document.querySelectorAll('#v2NoteList [data-v2-note-open]').length, text: document.querySelector('#v2NoteList').innerText.replace(/\\n+/g,' / ').slice(0,160)}))()`);
    check('搜索过滤生效', search.count === 1 && search.text.includes('心内科轮转备忘'), JSON.stringify(search).slice(0, 200));
    await b.evaluate(`(()=>{const q=document.querySelector('#v2NoteSearch'); q.value=''; q.dispatchEvent(new Event('input',{bubbles:true}));})()`);
    await sleep(250);
  });

  await step('备忘录：画板拖拽、撤销、保存缩略图', async () => {
    await click('[data-v2-tab="draw"]');
    await sleep(500);
    await b.screenshot(path.join(shots, 'e2e-13-memo-draw-empty.png'));
    await click('[data-v2-draw-new]');
    await sleep(650);
    const open = await b.evaluate(`(()=>{const m=document.querySelector('#v2DrawMask'); const c=document.querySelector('#v2Board'); return {open: !m.hidden, cls:m.className, rect: c?c.getBoundingClientRect().toJSON():null, cw:c?c.width:0, ch:c?c.height:0};})()`);
    check('画板编辑层已打开', open.open === true && open.cls.includes('is-open'), JSON.stringify({ open: open.open, cls: open.cls }));
    check('画板画布存在', !!open.rect && open.cw > 100, JSON.stringify(open.rect));
    await b.screenshot(path.join(shots, 'e2e-14-draw-editor-empty.png'));
    if (open.rect) {
      const r = open.rect;
      const pt = (fx, fy) => [Math.round(r.x + r.width * fx), Math.round(r.y + r.height * fy)];
      // stroke 1: a sine-like wave
      const pts = []; for (let i = 0; i <= 24; i++) { const t = i / 24; pts.push(pt(0.12 + 0.76 * t, 0.34 + 0.10 * Math.sin(t * Math.PI * 3))); }
      await b.drag(pts, 14);
      await sleep(220);
      const after1 = await b.evaluate(`(()=>{const c=document.querySelector('#v2Board'); const g=c.getContext('2d'); let ink=0; try{const d=g.getImageData(0,0,c.width,c.height).data; for(let i=0;i<d.length;i+=40){ if(d[i]<200 || d[i+1]<200 || d[i+2]<200) ink++; }}catch(e){} return {ink, rect: JSON.stringify(c.getBoundingClientRect()), w:c.width};})()`);
      check('真实鼠标拖拽产生笔迹', after1.ink > 20, 'sampled ink=' + after1.ink);
      // stroke 2: a diagonal
      const pts2 = [pt(0.2, 0.60), pt(0.35, 0.55), pt(0.5, 0.6), pt(0.65, 0.66), pt(0.8, 0.58)];
      await b.drag(pts2, 16);
      await sleep(200);
      // undo once should remove stroke 2
      await click('[data-v2-draw-tool="undo"]');
      await sleep(350);
      await click('[data-v2-draw-tool="undo"]');
      await sleep(250);
      // redraw so there is visible content for screenshot/saving
      await b.drag(pts, 12);
      await sleep(200);
      await b.drag(pts2, 14);
      await sleep(350);
      await b.screenshot(path.join(shots, 'e2e-15-draw-editor-drawn.png'));
      const title = await b.evaluate(`(()=>{const t=document.querySelector('#v2DrawTitle'); if(t){t.value='心电传导草图'; t.dispatchEvent(new Event('input',{bubbles:true})); return t.value;} return 'no-title';})()`);
      console.log('     drawing title:', title);
      await click('[data-v2-draw-save]');
      await sleep(800);
      const saved = await b.evaluate(`(()=>{const m=JSON.parse(localStorage.getItem('yibei_v2_memo_v1')||'{}'); const d=(m.drawings||[]); const last=d[0]||{}; const card=document.querySelector('#v2DrawList .v2-draw-card'); return {count:d.length, hasData: !!last.data && last.data.indexOf('data:image')===0, title:last.title||'', card:!!card, cardHtml: card?card.innerText.replace(/\\n+/g,' / ').slice(0,120):'', img: card && card.querySelector('img') ? card.querySelector('img').naturalWidth : 0};})()`);
      check('关闭画板保存到本地', saved.count >= 1 && saved.hasData, JSON.stringify(saved).slice(0, 260));
      check('画板缩略图卡片出现', saved.card === true && saved.img > 0, 'imgNaturalWidth=' + saved.img + ' ' + (saved.cardHtml || ''));
      await sleep(400);
      await b.screenshot(path.join(shots, 'e2e-16-memo-draw-saved.png'));
    }
  });

  await step('主题：点击后延迟落定，不提前换肤；落定途中忽略其他选择', async () => {
    await click('[data-v2-open-theme]');
    await sleep(500);
    const opened = await b.evaluate(`(()=>{const m=document.querySelector('#v2ThemeMask'); return {open: m && !m.hidden, text: m ? m.innerText.replace(/\\n+/g,' / ').slice(0,200) : ''};})()`);
    check('外观选择卡打开', opened.open === true, opened.text);
    await b.screenshot(path.join(shots, 'e2e-17-theme-sheet.png'));
    // 点击的瞬间：旧外观必须原封不动，只给出“正在落定”的反馈
    const clicked = await b.evaluate(`(()=>{const c=document.querySelector('[data-v2-skin-pick="night"]'); c.click(); return {skin: document.body.getAttribute('data-v2-skin'), status: (document.querySelector('#v2SkinStatus')||{}).textContent||''};})()`);
    check('点击瞬间仍是日间主题（未提前换肤）', clicked.skin === 'day', JSON.stringify({ skin: clicked.skin }));
    check('出现“正在落定”反馈', /正在落定/.test(clicked.status), clicked.status);
    await sleep(130);
    const midSkin = await b.evaluate(`(()=>{ document.querySelector('[data-v2-skin-pick="day"]').click(); return document.body.getAttribute('data-v2-skin'); })()`);
    check('动画过程中皮肤尚未变化', midSkin === 'day', 'skin=' + midSkin);
    await sleep(360);
    const landed = await b.evaluate(`({skin: document.body.getAttribute('data-v2-skin'), style: localStorage.getItem('yibei_v2_style_v1')||'', status: (document.querySelector('#v2SkinStatus')||{}).textContent||'', htmlBg: document.documentElement.style.backgroundColor})`);
    check('动画落定后切到夜间', landed.skin === 'night' && /"skin":"night"/.test(landed.style), JSON.stringify({ skin: landed.skin, style: landed.style, status: landed.status }).slice(0, 180));
    await sleep(950);
    const afterSheet = await b.evaluate(`({hidden: document.querySelector('#v2ThemeMask').hidden, skin: document.body.getAttribute('data-v2-skin')})`);
    check('外观面板自动收起', afterSheet.hidden === true, JSON.stringify({ hidden: afterSheet.hidden }));
    console.log('     night theme: skin=' + landed.skin + ' htmlBg=' + landed.htmlBg + ' status=' + landed.status);
    await b.screenshot(path.join(shots, 'e2e-18-night-memo.png'));
    // 夜间 -> 日间的落定途中，再点夜间应当被忽略（只认第一个落定目标）
    await click('[data-v2-open-theme]');
    await sleep(450);
    await b.evaluate(`document.querySelector('[data-v2-skin-pick="day"]').click()`);
    await sleep(40);
    await b.evaluate(`document.querySelector('[data-v2-skin-pick="night"]').click()`);
    await sleep(500);
    const guard = await b.evaluate(`({skin: document.body.getAttribute('data-v2-skin'), style: localStorage.getItem('yibei_v2_style_v1')||''})`);
    check('落定途中点击其他外观被忽略（只认第一个）', guard.skin === 'day' && /"skin":"day"/.test(guard.style), JSON.stringify({ skin: guard.skin, style: guard.style }).slice(0, 120));
    await sleep(900);
    // 再切回夜间，留作后续夜间复习流程的截图
    await click('[data-v2-open-theme]');
    await sleep(450);
    await b.evaluate(`document.querySelector('[data-v2-skin-pick="night"]').click()`);
    await sleep(1250);
    const backNight = await b.evaluate(`({skin: document.body.getAttribute('data-v2-skin'), hidden: document.querySelector('#v2ThemeMask').hidden})`);
    check('夜间外观可再次切换并落定', backNight.skin === 'night', JSON.stringify(backNight));
  });

  await step('完整抽背：评分 2.0 → FSRS 排期落库 → 会话总结', async () => {
    await click('.main-nav .nav-btn[data-view="review"]');
    check('切回抽背', await waitFor(`window.__ybV2Debug.view()==='review'`, 1200));
    await sleep(650);
    await b.screenshot(path.join(shots, 'e2e-19-night-review-home.png'));
    await b.evaluate(`(()=>{const btn=[...document.querySelectorAll('#reviewStage button')].find(x=>/开始今日抽背/.test(x.textContent)); if(btn) btn.click();})()`);
    await sleep(500);
    const picked = await b.evaluate(`(()=>{const btn=[...document.querySelectorAll('button')].find(x=>x.offsetParent!==null && /今日到期/.test(x.textContent) && /按今天/.test(x.textContent)); if(!btn) return false; btn.click(); return true;})()`);
    check('抽背模式选择今日到期', picked === true);
    await sleep(900);
    let sawFlipModal = false;
    for (let round = 0; round < 3; round++) {
      const bt = await b.evaluate(`document.querySelector('#reviewStage').innerText`);
      check('第 ' + (round + 1) + ' 题进入答题卡', bt.includes('RECALL CARD'));
      const nFill = await b.evaluate(`(()=>{const ins=[...document.querySelectorAll('#reviewStage .blank-input')]; let n=0; for(const i of ins){ if(!i.value && !i.readOnly){ i.value=(i.dataset.answer||'').split('|')[0] || 'x'; i.dispatchEvent(new Event('input',{bubbles:true})); n++; } } return n;})()`);
      check('第 ' + (round + 1) + ' 题填空已作答', nFill > 0, 'filled=' + nFill);
      await b.evaluate(`(()=>{const btn=[...document.querySelectorAll('#reviewStage button')].find(x=>x.offsetParent!==null && /检查全部/.test(x.textContent)); if(btn) btn.click();})()`);
      await sleep(600);
      const flipFound = await b.evaluate(`(()=>{const btn=[...document.querySelectorAll('#reviewStage button')].find(x=>x.offsetParent!==null && /翻面/.test(x.textContent)); if(!btn) return false; btn.click(); return true;})()`);
      if (flipFound) {
        await sleep(1050);
        const modal = await b.evaluate(`(()=>{const r=document.querySelector('#flipModalRoot'); const panel=document.querySelector('#flipRatingPanel'); return {visible: !r.hidden, rates: [...r.querySelectorAll('.flip-rate')].filter(x=>x.offsetParent!==null).length, panel: !!(panel && panel.offsetParent!==null)};})()`);
        check('翻面卡弹层出现并可自评', modal.visible === true && modal.rates === 3 && modal.panel === true, JSON.stringify(modal));
        if (modal.visible) {
          sawFlipModal = true;
          await b.screenshot(path.join(shots, 'e2e-20-night-flip.png'));
          await b.evaluate(`document.querySelector('#flipModalRoot .flip-rate[data-flip-rate="remember"]').click()`);
          await sleep(500);
          check('翻面自评后弹层关闭', await b.evaluate(`document.querySelector('#flipModalRoot').hidden === true`));
        }
      }
      let txt = '';
      const until = Date.now() + 6500;
      while (Date.now() < until) {
        txt = await b.evaluate(`document.querySelector('#reviewStage').innerText.replace(/\\n+/g,' / ')`);
        if (/记忆分/.test(txt)) break;
        await sleep(150);
      }
      check('第 ' + (round + 1) + ' 题出现记忆分', /记忆分/.test(txt), txt.slice(-120));
      check('第 ' + (round + 1) + ' 题给出下次复习间隔', /[1-9]\d*\s*天后复习/.test(txt), (txt.match(/\d+\s*天后复习/) || [''])[0]);
      if (round === 0) await b.screenshot(path.join(shots, 'e2e-21-night-review-result.png'));
      const moved = await b.evaluate(`(()=>{const btn=[...document.querySelectorAll('#reviewStage button')].find(x=>x.offsetParent!==null && /立即继续/.test(x.textContent)); if(!btn) return false; btn.click(); return true;})()`);
      check('可继续到下一题/总结', moved === true || round === 2, 'moved=' + moved);
      await sleep(850);
    }
    check('抽背中至少出现过一张翻面自评卡', sawFlipModal === true);
    const sumOk = await waitFor(`/本次抽背结束|SESSION COMPLETE/.test(document.querySelector('#reviewStage').innerText)`, 5000);
    check('三题完成进入本次总结', sumOk === true);
    await sleep(500);
    await b.screenshot(path.join(shots, 'e2e-22-night-session-summary.png'));
    const sum = await b.evaluate(`document.querySelector('#reviewStage').innerText.replace(/\\n+/g,' / ').slice(0,500)`);
    console.log('     summary:', sum);
    const saved = await b.evaluate(`(()=>{const s=JSON.parse(localStorage.getItem('yibei_v1_state')||'{}'); return {units:(s.units||[]).map(u=>({t:u.title,rc:u.reviewCount,lr:u.lastReviewed,nr:u.nextReview,s:u.sched&&u.sched.s,d:u.sched&&u.sched.d,reps:u.sched&&u.sched.reps,score:u.lastResult&&u.lastResult.score,interval:u.lastResult&&u.lastResult.interval})), hist:(s.history||[]).slice(0,5).map(h=>({t:h.title,score:h.score,interval:h.interval,nr:h.nextReview,errors:h.errors}))};})()`);
    check('3 个知识点均已记录复习与 FSRS 状态', saved.units.length === 3 && saved.units.every((u) => u.rc === 1 && u.reps === 1 && u.s > 0 && u.d > 0 && !!u.nr), JSON.stringify(saved.units.map((u) => [u.s, u.d, u.nr, u.score])).slice(0, 220));
    check('全对 100 分 → 首次稳定度 S=2 / 间隔 2 天', saved.units.every((u) => u.score === 100 && Math.abs(u.s - 2) < 0.02 && u.interval === 2), JSON.stringify(saved.units.map((u) => [u.score, u.s, u.interval])).slice(0, 180));
    check('复习历史新增 3 条', saved.hist.length === 3 && saved.hist.every((h) => h.score === 100 && h.errors === 0), JSON.stringify(saved.hist.map((h) => [h.t, h.score, h.interval])).slice(0, 220));
    await b.evaluate(`(()=>{const btn=[...document.querySelectorAll('#reviewStage button')].find(x=>/查看复习档案/.test(x.textContent)); if(btn) btn.click();})()`);
    await sleep(900);
    const stat = await b.evaluate(`({v: window.__ybV2Debug.view(), text: (document.querySelector('#statsStage').innerText||'').replace(/\\n+/g,' / ').slice(0,200)})`);
    check('总结可进入复习档案', stat.v === 'stats', 'view=' + stat.v);
    await b.screenshot(path.join(shots, 'e2e-23-night-stats.png'));
  });

  await step('回退 1.47 原版：确认弹窗 → 原版页面；数据保留，可回到 2.0', async () => {
    await click('.main-nav .nav-btn[data-view="profile"]');
    check('切到我的', await waitFor(`window.__ybV2Debug.view()==='profile'`, 1200));
    await sleep(600);
    await b.screenshot(path.join(shots, 'e2e-24-night-profile.png'));
    const hasBtn = await b.evaluate(`!!document.querySelector('[data-v2-rollback]')`);
    check('存在回退 1.47 入口', hasBtn === true);
    await b.evaluate(`document.querySelector('[data-v2-rollback]').click()`);
    await sleep(450);
    const dialog = await b.evaluate(`(()=>{const m=document.querySelector('#modalRoot'); return {open: m && !m.hidden, text: m ? m.innerText.replace(/\\n+/g,' / ').slice(0,240) : ''};})()`);
    check('回退确认弹窗与原版说明', dialog.open === true && /1\.47/.test(dialog.text) && /原版/.test(dialog.text), dialog.text);
    await b.screenshot(path.join(shots, 'e2e-25-rollback-confirm.png'));
    await b.evaluate(`document.querySelector('#modalRoot [data-modal-confirm]').click()`);
    const went = await waitFor(`location.pathname.indexOf('legacy-1.47') !== -1`, 6000);
    check('确认后跳到 1.47 原版页面', went === true);
    await sleep(1800);
    const legacy = await b.evaluate(`({href: location.href, hasV2: typeof window.__ybV2Debug !== 'undefined', v2class: document.body.classList.contains('yb-v2'), ls: (()=>{const s=JSON.parse(localStorage.getItem('yibei_v1_state')||'{}'); const m=JSON.parse(localStorage.getItem('yibei_v2_memo_v1')||'{}'); return {units:(s.units||[]).length, reviewed:(s.units||[]).filter(u=>u.reviewCount>=1).length, memoNotes:(m.notes||[]).length, drawings:(m.drawings||[]).length, skin:localStorage.getItem('yibei_v2_style_v1')};})()})`);
    console.log('     legacy:', JSON.stringify(legacy).slice(0, 360));
    check('进入 1.47 原版（无 2.0 运行时）', legacy.hasV2 === false && legacy.v2class === false && /legacy-1\.47/.test(legacy.href), legacy.href);
    check('回退后原有数据仍在', legacy.ls.units === 3 && legacy.ls.reviewed === 3 && legacy.ls.memoNotes >= 2 && legacy.ls.drawings === 1, JSON.stringify(legacy.ls));
    await b.screenshot(path.join(shots, 'e2e-26-legacy-1.47.png'));
    const backBtn = await b.evaluate(`(()=>{const el=document.getElementById('yibeiBackTo20'); if(!el) return null; const r=el.getBoundingClientRect(); return {text:el.innerText, w:Math.round(r.width), h:Math.round(r.height), bottom:Math.round(r.bottom), visible:r.width>0&&r.height>0};})()`);
    console.log('     legacy back button:', JSON.stringify(backBtn));
    check('原版副本提供「返回 2.0」入口', !!backBtn && /返回 2\.0/.test(backBtn.text) && backBtn.visible === true && backBtn.w >= 70 && backBtn.h >= 40, JSON.stringify(backBtn));
    await b.evaluate(`document.getElementById('yibeiBackTo20').click()`);
    const cameBack = await waitFor(`location.pathname.indexOf('legacy-1.47') === -1 && typeof window.__ybV2Debug !== 'undefined'`, 8000);
    check('点击「返回 2.0」回到新版页面', cameBack === true);
    await sleep(800);
    const back = await b.evaluate(`({hasV2: typeof window.__ybV2Debug !== 'undefined', skin: document.body.getAttribute('data-v2-skin'), units: JSON.parse(localStorage.getItem('yibei_v1_state')||'{}').units.length, view: window.__ybV2Debug ? window.__ybV2Debug.view() : 'none', reviewed: (JSON.parse(localStorage.getItem('yibei_v1_state')||'{}').units||[]).filter(u=>u.reviewCount>=1).length})`);
    check('可回到 2.0 且数据保留', back.hasV2 === true && back.units === 3 && back.reviewed === 3 && back.skin === 'night', JSON.stringify(back));
    console.log('     back:', JSON.stringify(back));
    await sleep(700);
    await b.screenshot(path.join(shots, 'e2e-27-back-to-2.0.png'));
  });

  await step('无运行时报错', async () => {
    const errs = errors();
    check('浏览器控制台无 error/exception', errs.length === 0, errs.map((x) => x.type + ': ' + x.text).join(' || ').slice(0, 500));
  });
} finally {
  await b.close();
}

console.log('\n==== SUMMARY: pass=' + pass + ' fail=' + fail);
if (failures.length) { console.log('FAILURES:'); for (const f of failures) console.log(' - ' + f); process.exitCode = 1; }
