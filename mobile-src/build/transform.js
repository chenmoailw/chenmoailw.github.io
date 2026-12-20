'use strict';
/* 从线上 1.33 页面取回源码，注入移动端适配与 PWA 元信息，生成 index.html */
const fs = require('fs');
const path = require('path');
const https = require('https');
const http = require('http');

const ROOT = path.resolve(__dirname, '..');
const SRC = process.env.SOURCE_URL || 'https://4mf5ux2hrmn3a.doubao.link/app/app_17kym7c29z8';

function get(url, depth = 0) {
  if (depth > 5) return Promise.reject(new Error('重定向过多'));
  const mod = url.startsWith('https') ? https : http;
  return new Promise((resolve, reject) => {
    const req = mod.get(url, { headers: { 'User-Agent': 'yibei-pages-builder' } }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume();
        resolve(get(new URL(res.headers.location, url).toString(), depth + 1));
        return;
      }
      if (res.statusCode !== 200) { res.resume(); reject(new Error('HTTP ' + res.statusCode)); return; }
      const chunks = [];
      res.on('data', (d) => chunks.push(d));
      res.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    });
    req.on('error', reject);
    req.setTimeout(30000, () => req.destroy(new Error('请求超时')));
  });
}

const BRIEF_SECTION = `
十一、移动端（PWA 形态，独立迭代；当前 1.46）
- 形态与构建：本文件是移动端 PWA 产物。build/transform.js 从 1.33 单文件源码抓取 → patchMobile() 定点改写 → 注入 src/mobile.css + src/theme143.css（1.43 主题层）+ src/theme144.css（1.44 修订层）+ src/theme145.css（1.45 修订层）与 src/mobile.js + src/theme143.js + src/theme144.js + src/theme145.js（1.45 文案/版本补丁），并在主 IIFE 的 boot() 前依次注入 src/hook144.js + src/hook145.js（1.45 行为改造）→ index.html；桌面端 1.33 不受影响。只允许改 src/mobile.css、src/theme143.css、src/theme144.css、src/theme145.css、src/mobile.js、src/theme143.js、src/theme144.js、src/theme145.js、src/hook144.js、src/hook145.js、manifest.webmanifest、sw.js、build/transform.js、build/make-icons.js；不要直接改源 医背1.33.html。源文件存放在 chenmoailw/chenmoailw.github.io 仓库 mobile-src/，推该仓库 main 触发 Actions 用 mobile-src 重建并发布 Pages。sw 缓存 yibei-1.46-v1，标题/设置/我的版本号同步 1.46。
- 机型基准：iPhone 17（CSS 402×874，安全区上 62 / 下 34），兼容 ≤820px；旧功能保持不回退。
- 既有规则（勿回退）：
  1) .topbar ≤820px 隐藏；知识库单栅逐层浏览（默认全部归纳夹根层；点夹/面包屑只下钻，点知识点/新建才进编辑），刷新回根层；搜索匹配全部知识点标题 + 归纳夹名并补路径；空草稿 draft 离开/切页/启动自动清除且不进回收站；多选「转移」#mBulkMoveBtn/#mMoveSheet，目标禁用自身与后代。
  2) 返回：无悬浮返回钮/行内返回条。知识库可返回（编辑页或子夹）时底部导航知识库键图标换 ←、文字换「返回」；离开知识库恢复书本图标+「知识库」。左缘右滑仅知识库非初始界面触发，采用上下级双页跟手平移（当前页与上级页交界线=拇指位置；松手按阈值/速度完成或回弹，见 1.42 专项）；根层/其它主 tab 不触发。悬浮加号 #mFloatAdd（left 26px、56px、明黄圆章+墨线）仅知识库+夹内+列表态+非多选显示，点击复用 #newUnitBtn/createUnit。
  3) 导航：bottom calc(1px + safe-b)、padding 5 5 8、radius 25、按钮 min-height 53；胶囊 1.44 起改为自研弹簧果冻引擎（见 1.44 专项 ⑥，旧 WAAPI 动画已被覆盖，仅保留隐藏/宽度为 0 不覆盖缓存的兜底与几何测量）；单击当前导航键不刷新；1.45 起已取消双击刷新（长按 300ms 进入拖动果冻、松手所在键才打开、滑出/上滑取消）；知识库键显示「返回」时单击执行返回。
  4) 备份导入为合并：__yb138.importBackupMerge 保留现有，仅追加本机没有的归纳夹/知识点/画板/历史，同内容去重、id 冲突换新 id；导入后回知识库根层。
  5) 抽背卡：#reviewStage .recall-card 卡内纵向 flex，.review-content 内部滚动（--m-card-max 由 fitReviewCard 写入），.review-actions 卡底常驻；抽背首页 .recall-hero 与强调色随当前主题（彩虹单独渐变）；答错鼓励 .fx-note 按安全区下移避开刘海/灵动岛。
  6) 输入与选取：所有输入控件字号 ≥16px；禁止缩放（viewport + gesture/多指/dblclick/Ctrl 滚轮快捷键）；展示型文本禁止长按选取，仅 input/textarea/select/[contenteditable]/编辑区可选取。
  7) 主题/会员：THEME_TIER green:free/blue:go/yellow:plus/purple:pro/red:max/gold:ultra/rainbow:ultra；游客 currentTier 恒 free，boot 清 guests，越权回 green；订阅会员须登录；注册必填昵称；游客/登录/退出即时同步主题与会员卡等级样式。
  8) 弹窗：登录/注册单列铺满纵滚；会员 .plan-grid 内部滚动、激活条底部固定；未来 14 天柱状图横向滚动；抽背处编辑弹窗 #clozePopover 在移动端键盘弹出时保持可见可输入，不随 resize/scroll 被关闭。
  9) 视觉：PRO+ 的 .profile-member 与 .recall-hero 只做颜色/亮度/柔光呼吸（.m-breath，不缩放不改尺寸）；导航灯条 1.43 起隐藏（display:none，规则保留可恢复）；状态栏提醒 #mStatusPush 与原生 yibeiNotify 通知桥保留；新建归纳夹 #newFolderBtn 加强；主 tab 切换瞬时恢复原滚动位置（.view 无入场动画、scroll-behavior:auto）。
  10) 挖空/翻面显示与行引导：编辑态 cloze-chip 主题色下划线按字数占位、flip-chip 单行虚线框贴字宽 / 多行成块；多行 flip 后光标在下方新行，单行与多行 cloze 可同行续写；normalizeEditorLines 把顶层裸文本/br 归一为 .m-ed-line，行末 ::after 显示回车符「↵」（不入正文）；选区含已有 data-cloze/data-flip 拒绝；涂鸦板抽背处（flip-media[data-flip-kind="board"]）按多行翻面处理：所在行不显示行末回车符，自动在其下一行生成带回车符的可输入行。
  11) 1.41 已验收规则（勿回退）：子归纳夹为 .m-folder-grid 一行 4 个 58×58 方形栅格（左到右换行、行间零重叠），知识点排在栅格下一行；长按子归纳夹 0.7 秒确认删除并进回收站可恢复；键盘态文本保持编辑框内原位置；编辑工具栏有记忆式键盘锁定胶囊 #mKbLockBtn（yibei_v141_kb_lock），开启时任何点击不拉键盘；无选区点挖空/翻面进入待选模式，自动选取小段并显示错行确认按钮 #mSelConfirm，拖动选区隐藏、停止约 260ms 再出现。
- 1.44 专项（1.44 保留，勿回退）：
  ① 编辑页标题即正文第一行：隐藏 .editor-masthead（NO.序号/上下移/保存状态/删除按钮）与 .title-row 独立标题输入；标题保存在 .m-ed-title（编辑框第一行，默认 20px/800 标题字号），committed 时从第一行抽取 unit.title，正文 html 不含标题行；所属归纳夹仅保留工具栏下方紧凑胶囊 #mFolderBar。
  ② 工具栏固定三行、禁止横向滚动：第一行 撤销/重做｜B I U S｜颜色/高亮/清除格式；第二行 字号｜分点/序号/缩进/反缩进｜显答案；第三行 键盘锁定｜表格/挖空/翻面/图片（移除涂鸦 #boardBtn，隐藏 #boardDrawer 与已有 board 翻面卡）。键盘弹出时仍保持三行完整、不换行溢出、不重叠，工具按钮 30px、行内不允许收缩。
  ③ 抽背处气泡修复：主题层下 #mChipBubbleBtn 文字颜色必须为墨色（不可用白色），箭头底色与表面一致；点击「编辑该抽背处内容」不再打开 #clozePopover，改为原地编辑 chip（显示原文）并在其下方/上方弹出小容器 #mInlineActions：取消挖空/取消翻面 + 保存修改，等高、间距适中；开启键盘锁定也允许就地编辑；Escape/点空白取消并还原。
  ④ 抽背处前后留白：编辑态 cloze-chip / flip-chip 左右 margin 约 .38em，仅视觉不改正文。
  ⑤ 归纳夹递归删除与回收站树形恢复：删除 A 连同所有后代归纳夹与知识点一并进入 state.trash（每条含可重建父子关系与顺序的 trashContext）；父删子同步隐藏；回收站树形缩进展示，可单独恢复/彻底删除；彻底删除父夹弹窗声明连带子夹/知识点一起永久删除；恢复父夹连带恢复未被彻底删除的后代并回原位置（原父夹不存在则回到根层）。normalizeTrashList 必须兼容并保留 kind:'folder' 条目与 trashContext。
  ⑥ 底部导航「玻璃果冻 2.0」（2026-12-20 原地优化，同日二次/三次微调，版本号仍为 1.44，勿回退）：选中胶囊用左右边缘双端弹簧（三次优化：按目标距离连续变速——以按钮中心间距为 1 格，距离 1/2/3 格连续 smoothstep 插值：领先端 KL 480→560→640、CL 19→21→23；拖尾端 KT 220→250→280、CT 13.8→15→16.2；整块限速 VMAX 410→560→710px/s；拉伸上限 1.24×→1.29×→1.34×，硬上限仍 1.34×）形成橡皮糖式拉伸，到站压缩回弹更明显并略压扁/变高（纵向体积系数 0.26，压扁下限 0.88、变高上限 1.06）；保留明黄圆章底色、玻璃顶部高光与随速度滑动柔光斑。胶囊为全圆角 26px、明黄玻璃渐变+墨线内沿；四个导航键各配一枚 3D 果冻圆章图标（pointer-events:none 不挡点击，知识库墨绿书本 / 抽背珊瑚靶心 / 复习档案靛蓝柱状图 / 我的墨黑笑脸，可返回时知识库换墨绿箭头圆章）：微调后图标底尺寸 40px×40px、选中 1.10 倍并上移 8px（最终约 44px，窄屏 36px×1.08 上移 7px），图标弹起用更 Q 的 cubic-bezier(.16,1.72,.30,1) 0.48s，可略超出胶囊顶且不压住标签；旧图标缩小退场；去掉 iOS 灰色点击残影、整键缩放与激活键自带的浅色底块（高亮只由移动胶囊承担，拉伸/压扁时不会露出方块）。胶囊全程收在导航条内（左右各留 4px），拉伸上限 1.34×、压缩下限 0.80×（超限时保中心速度收拢、不衰减整块速度），连点/折返不得失控或盖住相邻文字；点击瞬间同步换目标、可打断并保留当前速度；极速「知识库→我的→知识库」先向我的方向冲出可见距离（约 30%~100%，最少约 80px）再折返（极速点回保留 78ms 冲出）；真实时钟步进、单帧最多推进 1/50s（卡顿帧不追帧不瞬移），逐帧只改 #navPill 的 transform 与 --nav-glint/--nav-shine，不对 width/left 做动画；初始化延时与 ResizeObserver 仅在按钮几何真的变化时才能落位，不得打断正在播放的动画；支持 prefers-reduced-motion 直接落位。核心锚点 src/hook144.js 的 __m144Nav* / __m144JellyIcons / __m144NavMountIcons 与 src/theme144.css 末尾 .main-nav .m-jelly-ico / .main-nav .nav-pill::before/::after。三次微调补充（按距离变速，勿回退）：目标距离取 max(当前胶囊中心→新目标, 上一目标→新目标)，极速折返保留远跳冲劲；改目标时 vmaxCap/stretchCur 逐小步平滑收敛并保留当前速度，禁止速度或拉伸阶跃、瞬移；参数插值锚点 __m144NavPitch/__m144NavProfile 与 S.profile/vmaxCap/stretchCur；1 格轻弹、2 格标准、3 格快而长弹，实际速度需在 60/120Hz 与多视口下慢放核对。
  ⑦ 硬投影不得被滚动/裁切容器切平（2026-12-20 原地修复，版本号仍为 1.44，勿回退）：圆章波普外投影（尤其 3px 3px 0 硬投影）必须完整显示；#folderPanel（max-width:520px 时 max-height:168px、overflow:auto）与 .membership-dialog #planGrid（overflow-y:auto/overflow-x:hidden）等裁切容器须给硬投影留 ≥4px 墨影区，采用「负外边距向外借 + 等量 padding 向内补」保持内容位置与宽度分毫不变，且不得新增横向滚动条：#folderPanel 在 ≤820px 下 margin-left/right:-4px、margin-bottom:4px、padding:0 4px 4px（≤520px max-height:172px）；#planGrid 在 ≤820px 下 margin-left/right:-2px、padding-left/right:4px。修复后须跑多视口+多页面 DOM 外投影裁剪审计与截图核对。
  ⑧ 冷启动开机图「夜航」（2026-12-20 新增，版本号仍为 1.44，勿回退）：仅在冷启动/新会话展示一次，页面内热切回、切后台再回来（未重载）不重复展示；判定键为 sessionStorage 的 yibei_splash_seen_v1，新 WebView/新会话为空时展示并立刻写标记，同会话刷新不重复。画面仅保留净化版夜航图（深墨绿星空 + 金色宋体金句“学如逆水行舟，不进则退。” + 橙红大脑灯塔、奶油书页、纸船、纸浪、暖黄光束），不得再出现“医背”名称、副标题、按钮或多余说明文字；原图对应的 JPEG base64 文本 src/splash-night.b64.txt 由 transform.js 拼成 data URI 内嵌进单文件 index.html（不新增外链资源、无需重装 IPA、sw 缓存名随 1.45 升为 yibei-1.45-v1）；顶部安全区保留奶油底 #FBF6E8 以保证原生壳深色状态栏可读，其余铺满；展示约 1.75s 后 0.46s 淡出（合计约 2.2s），轻点可提前跳过（开始 320ms 内不响应）；prefers-reduced-motion 下缩短淡出与停留；切后台立即移除，回来后不再出现。
  ⑨ 编辑页占位提示避让标题（2026-12-20 修正，版本号仍为 1.44，勿回退）：1.44 编辑框首行标题（.m-ed-title）存在且正文为空、编辑区未聚焦时，#editorPlaceholder 必须动态定位在标题块下方（通过标题与 .editor-paper 的 getBoundingClientRect 计算，top 随标题换行/缩放实时更新，至少留 10px 间距），不得压住标题行文字；标题为空、正文有内容或编辑区聚焦时隐藏规则不变；提示词文案与步骤条不变；用 __m144PlacePlaceholder / __m144WatchPlaceholder 与 ResizeObserver 兜底。
- 1.46 专项（当前，勿回退）：
  ① 方案 B 页面转场（替代 1.45 的 24% 视差）：进入下级时旧页留在原位不位移（旧页快照底层仅轻压暗 8%），新页整页置顶从右滑入覆盖；返回时当前子页快照置顶整页向右退出，上级页留在原位，压暗层淡出；时长 440ms / cubic-bezier(.22,.78,.22,1)；底部导航 z-index 70 始终最上层，转场层 66，新页临时层 67；左缘右滑返回改为子页快照跟手右移、上级页原位不动、底页按进度轻压暗；不得再出现旧页左移裁切标题、圆角投影、双边框并排。
  ② 提醒开关修复：设置页「每日复习提醒」开关改用标准 .switch + .switch-track 结构（只保留一个原生滑块），删除自定义黑点；开启=明黄轨道+右侧单白点，关闭=灰轨道+左侧单白点，不得出现开启后关闭位置残留白点；时间输入禁用/启用与系统通知联动保持。
  ③ 版本号/标题/缓存升到 1.46，V 1.46 显示；1.45 其余已验收功能全部保留。
- 1.45 专项（保留，勿回退；需求 13 项中第 8 项按用户要求暂不执行，保留 X+3 / 1+X / 1 天与现有判分，不跑模拟）：
  ① 标题退格隔离：正文（含空正文第一行 <div><br></div>）行首按退格不能进入/合并标题编辑行；只有点击标题行才能编辑标题（keydown + beforeinput 双保险，仅拦紧邻标题的第一条正文块）。
  ② 子归纳夹名称放大：.m-folder-grid 4 列 66px，.folder-row 66×66，图标 34px，名称 12.5px 两行展示。
  ③ 工具栏保持胶囊：键盘弹出（body.m-kb-content）时有文字标签的工具按钮仍 width:auto、border-radius:99px、height:30px、padding 0 8px，不能变成 30px 椭圆/圆形；纯图标按钮保持 30px 圆形。
  ④ 抽背处就地编辑：点编辑进入 chip 原地编辑时，可点字体颜色打开 #colorPopover 选色且不退出编辑；选色作用于 chip 选区（无选区则整块），保存时保留 <span style="color:..."> 等富文本到 data-answer-html，明文仍存 data-answer 供判分；#mInlineCancelBtn / #mInlineSaveBtn 在触屏上必须响应 click（禁止 touchstart preventDefault 吞点击）；编辑期不得被自动保存打断。
  ⑤ 抽背处行内排版（新问题 2）：一行内抽背处在文字前面时，后面的文字必须继续填补同一行剩余空位；只有行尾剩余空间不足以容纳整块抽背处时，抽背处整体换到下一行（cloze-chip display:inline-block; max-width:100%; cloze-hidden 保持内联换行）；插入抽背前先 normalizeEditorLines，__m139EnsureChipBlock 需把 chip 前后相邻行内节点与 chip 收进同一 .m-ed-line，禁止拆成三行。
  ⑥ 冷启动开机图全屏：页面 #ybSplash 的 .yb-splash-frame top:0、height:100%（去掉顶部安全区留白），并通过 window.webkit.messageHandlers.yibeiSplash.postMessage({visible}) 通知原生壳在启动图期间隐藏状态栏，淡出后恢复；原生 LaunchScreen 首帧即显示夜航图，从点击图标起不白屏（Web 端无原生桥时纯网页全屏）。
  ⑦ 导航长按拖动果冻：在任意导航键长按约 300ms 进入拖拽（未满 300ms 移动 >10px 取消，不拦截普通点击/滚动）；胶囊用双端弹簧跟随手指水平位置，随移动速度拉伸 1→约 1.30×、慢/停时回圆；手指下的导航键图标轻抬、标签变墨色；滑出导航/上滑约 26px 进入取消态（胶囊缩 0.90、上移 12px、半透明）；松手落在目标键才打开该键，滑出/上滑松手回原位；长按同键松手不刷新；拖动结束吞掉合成 click，同时保留 1.44 点击果冻动画从当前位置接管。双击导航刷新已彻底取消。
  ⑧ 页面转场（1.45 旧版，1.46 已改为方案 B，作废勿用）：旧版 24% 视差会让旧页裁切标题、双边框并排，禁止回退。
  ⑨ 切页状态保持：切换主 tab 返回原界面时，页面滚动位置、复习档案柱状图横向位置、选中日期/展开状态保持不变；renderStats 计算数据签名，未变且有内容时跳过重绘，重绘前保存 .bar-chart.scrollLeft 等并在重绘后恢复；switchView 前后按 view 捕获/恢复内部滚动容器（hook145）。
  ⑩ 柱状图纵向滚动：.bar-chart touch-action:pan-x pan-y，手指上滑可滚动下方内容，横滑仍滚柱子，overscroll-behavior-x:contain。
  ⑪ 系统定时通知（替换应用内假横幅）：删除 #mStatusPush 及 showStatusPush 展示逻辑；设置页注入「复习提醒」卡（#m145NotifyToggle 默认开、#m145NotifyTime 默认 20:00 可改，保存到 state.settings.notifications）；网页通过 yibeiNotify 发送 {enabled,time,due,total}；原生壳用 UNCalendarNotificationTrigger 按日重复调度，标题「医背」、正文「今日尚未复习，还有n个知识点等着你」（n=due，n=0 不通知并移除待发），关闭/清零移除通知，数据变化、启动、进出后台重排；无原生桥时仅提示 iOS 自用版生效。
  ⑫ 全对动画提示词加半透明奶油磨砂底板（.fx-correct .fx-copy），不与抽背内容直接重叠。
  ⑬ 第 8 项（复习时间逻辑+评分系统+模拟）用户明确 1.45 暂不执行：严禁改公式或运行模拟。
- 1.43 专项（保留）：
  ① 视觉基线「圆章波普」：奶油纸 #FBF6E8 + 18px 点阵、墨线 #181510 1.5–1.8px + 3px 硬投影、圆形图章、明黄 #F7C948 高亮；主题样式单独放在 src/theme143.css（由 transform.js 追加在 mobile.css 之后一起注入），仍全部是 @media(max-width:820px) 段。
  ② 结构强调色固定明黄：导航选中胶囊、当前夹条、FAB、主 CTA、挖空输入、14 天柱、主题选中框用 --sun；--accent 仍由 applyTheme 驱动，保留在 cloze-chip 下划线、会员卡等细节。主题弹窗原句（导航/柱子/我的卡一起换色）在启动时由 src/theme143.js 改写为「挖空下划线、会员卡与细节强调」，与实际一致。
  ③ 尺寸锚点不动：58px 子夹栅格、导航 padding/按钮高度、抽背卡 --m-card-max 均未改；圆章 38px 放在 58px 格内。知识库面板仅在 body:not(.m-editor-open) 下 min-height:calc(100dvh - 150px)，编辑态必须让位（1.43 曾因无条件 display:flex!important 覆盖导致编辑区掉到列表下方，已修）。
  ④ 编辑页一框到底：.editor-panel::after 覆盖 1.6px 墨框；.editor-paper 全宽、无自身边框、顶部虚线分隔；翻面占位用 #editorContent .flip-chip:not(.flip-media) 墨线虚线 + 浅黄底。
  ⑤ 抽背卡 min-height:min(calc(100dvh - 176px),var(--m-card-max,714px)) 补足空卡高度；hero 标题 em 墨块 line-height 1.16、padding 2/7/3，不裁字、不压上一行。
  ⑥ body 两层背景必须 repeat,no-repeat，否则顶部黄光每 560px 重复成黄带（已修）。
  ⑦ 导航顶部呼吸灯条 display:none（与 1.33「灯条只呼吸颜色」不同，为本主题取舍）；恢复时删掉该条规则即可。
  ⑧ 浮动加号 #mFloatAdd 改明黄圆章（left 26px、56px、墨线 inset + 3px 硬投影），位置逻辑不变。

  ⑩ 版本显示：mobile.js 原文把「我的→版本信息」行尾 V 1.33/36/37/38 统一改写成 V 1.39；1.43 起不改 mobile.js，由 src/theme143.js + src/theme144.js + src/theme145.js 追加补丁把 .profile-menu-value 里的旧版本串（含 V 1.39/1.43/1.44）统一改写为 V 1.46（MutationObserver 持续兜底），发布前请确认该行显示 V 1.46。
  ⑨ 布局收口（1.43 收尾）：编辑器「显答案」并入键盘锁一行，工具栏 330→191px；抽背到期说明改为浅黄提示条；卡片硬投影加深到 .34–.42；主题标题改「换一个强调色」，预览只演示真正会变的强调色。
- 1.42 专项（保留）：
  ① 抽背处气泡箭头：positionChipBubble 的箭头必须指向被点击的抽背处中心（气泡在抽背处下方时箭头朝上，在上方时朝下；箭头 x 对准 chip 中心并限制在气泡内）。
  ② 抽背处编辑弹窗键盘：点击气泡「编辑该抽背处内容」打开 #clozePopover 后，键盘弹出不得触发 resize/scroll 把弹窗关闭；弹窗输入框可正常聚焦并保持键盘；点完成后关闭并同步收键盘。
  ③ 知识库左缘右滑返回：仅知识库非初始界面（编辑页/子归纳夹）启用；跟手时克隆当前页作顶层快照，真实上级页同步渲染在屏幕左侧，二者交界线=手指 x；当前页右移、上级页跟进；松手按交界线阈值或速度用缓动向 W 完成返回或向 0 回弹恢复；整个过渡无闪白、无跳变。
  ④ 单击底部当前导航键不刷新界面（1.42 曾加 ≤320ms 双击刷新，1.45 已取消）；知识库导航键显示「返回」时单击仍执行返回。
  ⑤ 下级页面转场（1.46 起按方案 B：新页整页从右覆盖原位旧页，见 1.46 专项 ①）：无闪白/无硬切。
  ⑥ 涂鸦板抽背处按多行翻面块处理：同行不显示回车符，并在下一行自动生成带回车符的行；同行仍可输入文字。
  ⑦ 编辑页收起键盘等操作后底部导航「返回」按钮不得消失/宽度为 0：syncNavPill 在导航或按钮矩形宽 <10px 时直接返回不覆盖缓存；标签切换、键盘收起后 rAF 重新同步胶囊。
- 关键锚点：APP_VERSION / SCHEMA_VERSION / STORAGE_KEY(yibei_v1_state)=units/folders/boards/trash/history/settings；renderSidebar / renderEditor / renderReviewLanding / renderReviewUnit / finalizeCurrentUnit；exportBackup / importBackupFile；switchView / activateNav / syncNavPill；openClozePopover / closeClozePopover / markSelectionAsChip / savedRange；deleteFolder / restoreTrashEntry / renderTrashModal / purgeTrashEntry / clearTrash；window.__yb137{commit,purgeDraft,moveSelection,folders,selection}；window.__yb138{importBackupMerge}；window.__yb140{dueCount,notifyDue,scrollMem,applyBreathFx,updateNavGlow}；window.__yb141{baseMark,setSavedRange,editChip,deleteFolder}；window.__yb142{navigateFolder,selectUnit,createUnit,switchView,refreshView,currentView,activeFolderId,activeUnitId,commitCurrentUnit,purgeDraft,syncNavPill}；mobile.js: suppressEditor / updateFloating / leaveEditorToList / canGoBackInLibrary / setupEdgeBack / setupPageTransitions / setupNavDoubleTap / setupChipBubble / setupKeyboardUX / setupKeyboardLock / setupSelectionMode / setupFolderLongPress；DOM：#editorWorkspace #editorContent #unitList #folderCrumbs #folderBackSlot #mFloatAdd #newFolderBtn #navPill #reviewStage #reviewContent #clozePopover #importFile .main-nav #mStatusPush #mChipBubble #mKbLockBtn #mSelConfirm .m-folder-grid .m-page-layer。
`;

function injectBrief(html) {
  html = html.replace('<title>医背 1.33 · 医学生的抽背备忘录</title>', '<title>医背 1.46 · 医学生的抽背备忘录（移动端）</title>');
  html = html.replace('医背 1.33 — 面向医学生的知识点备忘录', '医背 1.46 移动端 — 面向医学生的知识点备忘录');
  html = html.replace('医背 1.33 · 为医学生而作', '医背 1.46 · 为医学生而作');
  html = html.replace(/SETTINGS · V 1\.(?:33|34|35|36|37|38|39|4[0-5])/g, 'SETTINGS · V 1.46');
  html = html.replace('<span class="version-pill">V 1.33</span>', '<span class="version-pill">V 1.46</span>');
  html = html.replace('<span>VERSION 1.33</span>', '<span>VERSION 1.46</span>');
  html = html.replace("const APP_VERSION = '1.33';", "const APP_VERSION = '1.46';");
  html = html.replace(/V 1\.4[0-5]<\/span>/g, 'V 1.46</span>');
  const open = /<script type="text\/plain" id="ai-work-brief"[^>]*>/;
  const m = html.match(open);
  must(!!m, '找不到 AI 必读块');
  let head = m[0]
    .replace('data-version="1.33"', 'data-version="1.46"')
    .replace('data-updated="2026-12-14"', 'data-updated="2026-12-20"');
  html = html.replace(m[0], head);
  const start = html.indexOf(head) + head.length;
  const end = html.indexOf('</script>', start);
  must(end > start, 'AI 必读块结构异常');
  let body = html.slice(start, end);
  body = body.replace('当前只维护网页版。', '当前只维护网页版。【1.34 修订】移动端已单独适配为 PWA 并独立迭代，见第十一节；"桌面优先 / 暂不做移动端"仅针对 1.33 及更早。');
  body = body.replace('版本：1.33 ｜ 最后更新：2026-12-14 ｜ 形态：单文件 HTML + 原生 JS，无构建', '版本：1.46（移动端）｜基线：桌面 1.33 ｜ 最后更新：2026-12-20 ｜ 形态：单文件 HTML + 原生 JS，无构建');
  const VER_NEW = '\n- 1.46（当前，移动端）：页面转场改为方案 B（新页整页从右覆盖、旧页原位不动仅轻压暗 8%）；修复设置页每日复习提醒开关重复白点；版本/缓存升 1.46。\n- 1.45（移动端）：完成 13 项需求中除第 8 项（复习排期/评分暂不执行，保留 X+3 / 1+X / 1 天公式）外的 12 项：正文退格不跳标题、子归纳夹名称放大、工具栏保持胶囊、抽背处可并行选字体颜色并在触屏正常响应取消/保存、开机图全屏且无顶部状态栏留白、导航长按 300ms 拖动果冻松手切换、页面转场升级为 24% 视差 440ms、切页保留滚动与柱状图状态、柱状图支持纵向滚动、应用内假通知横幅改为系统定时通知（设置可开关改时间，默认 20:00）、全对提示词加半透明底板、取消双击导航刷新；并修复抽背处行内排版（前方文字后继续填空位，行尾放不下整块才换行）。\n- 1.44（移动端）：编辑页精简为「标题即正文第一行」：取消 NO.序号/保存状态/删除等 masthead 与独立标题栏、取消涂鸦入口并隐藏已有涂鸦板；工具栏重排为固定三行（文字格式 / 段落与显答案 / 键盘锁定与插入），键盘弹出不再横向滚动或按钮重叠；修复抽背处气泡提示词不可见；抽背处前后增加视觉留白；点击编辑改为就地编辑，底部小容器双按钮（取消挖空/翻面、保存修改）；归纳夹删除改为递归带入子夹与知识点进回收站，回收站树形展示并可逐项恢复/彻底删除，恢复父夹会恢复未彻底删除的子内容并回到原位置。2026-12-20 原地优化：底部导航升级为玻璃果冻 2.0——双端液态弹簧胶囊（橡皮糖拉伸 + 压缩回弹）、4 键 3D 果冻圆章图标（选中弹大上浮、返回态箭头圆章）、去掉点击残影，极速往返先冲后返，明黄底色加玻璃高光，不升版本；并写入“每次优化前先讨论”硬性规则。2026-12-20 二次微调（仍 1.44）：3D 图标由 44px 缩至 40px（窄屏 36px），胶囊阻尼由 26/18 降到 21/15、限速 510、拉伸上限 1.34×、纵向压扁系数 0.26，果冻回弹更明显但不越界不盖字；同时清除激活键自带浅色底块，过渡中只显示运动中的明黄胶囊。2026-12-20 原地修复（仍 1.44）：滚动/裁切容器裁切硬投影——知识库「当前位置」明黄条的 3px 硬投影与会员弹窗选中方案卡的 3px 硬投影不再被右侧切平，滚动容器以负外边距外借+等量 padding 内补留白，卡片位置与宽度不变。2026-12-20 三次微调（仍 1.44）：底部导航果冻按目标距离连续变速——1 格轻弹（限速 410px/s、拉伸 1.24×、弹簧稍软）、2 格标准（560px/s、1.29×）、3 格快而长弹（710px/s、1.34×、弹簧略紧），无档位跳变；折返保留远跳冲劲，改目标时速度/拉伸上限平滑收敛不瞬移。2026-12-20 再次原地更新（仍 1.44）：新增冷启动开机图「夜航」——仅冷启动/新会话展示一次（sessionStorage 判定），热切回不重复，约 2.2 秒后淡出、可轻点跳过，画面仅保留夜航图与金句“学如逆水行舟，不进则退。”，不显示应用名/按钮/多余文字；图片以 JPEG data URI 内嵌进单文件 index.html，无需重装 IPA；同时修复编辑页已输入标题与“开始记录这条知识点。”占位提示重叠：标题存在且正文为空时提示自动排在标题下方并随换行/缩放重算位置。\n- 1.43（移动端）：换用「圆章波普」视觉——奶油纸点阵、墨线硬投影、圆章图章、明黄结构高亮；逐屏重做知识库/编辑/抽背/档案/设置/我的/弹窗；修复编辑态知识库未隐藏、背景黄光重复、柱状图溢出、主题选中环；逻辑与交互未改。\n- 1.42（移动端）：修复抽背处气泡箭头指向与编辑弹窗键盘闪退；知识库左缘右滑改为上下级双页跟手平移返回（松手按阈值/速度完成或回弹）；单击底部当前导航键不刷新、仅快速双击当前导航键刷新（知识库返回态单击仍返回）；下级页面转场改为旧页左移出屏、新页从右缘左移入场；涂鸦板抽背处按多行翻面块处理并自动生成下一行回车行；修复编辑页收起键盘后底部返回按钮消失。\n- 1.41（移动端）：子归纳夹改为一行 4 个 58×58 方块栅格，知识点在下一行；长按归纳夹 0.7 秒确认删除并进入回收站（可恢复）；键盘态取消底部锁定，打开键盘时文本保持编辑框内原位置；点击挖空/翻面改为指向性气泡，点「编辑该抽背处内容」才弹编辑；编辑工具栏新增记忆式键盘锁定胶囊；无选区点挖空/翻面先进入待选模式，点文字自动选取小段并出现错行确认按钮，拖动选区时确认按钮隐藏。';  const anchor = '游客只能使用免费功能，选订阅会员须先登录，退出登录后主题同步切回免费苔绿。';
  body = body.replace('- 1.44（当前，移动端）', '- 1.44（移动端）');
  body = body.replace('- 1.43（当前，移动端）', '- 1.43（移动端）');
  body = body.replace('- 1.42（当前，移动端）', '- 1.42（移动端）');
  body = body.replace('- 1.41（当前，移动端）', '- 1.41（移动端）');
  body = body.replace('- 1.40（当前，移动端）', '- 1.40（移动端）');
  body = body.replace('- 1.38（当前，移动端）', '- 1.38（移动端）');
  if (body.indexOf('1.46（当前，移动端）') < 0) {
    const i = body.indexOf(anchor);
    if (i > 0) {
      const at = i + anchor.length;
      body = body.slice(0, at) + VER_NEW + body.slice(at);
    }
  }
  // 用最新的移动端章节整体替换旧章节，避免 AI 必读越积越大；同时清理冲突的旧说明
  const secStart = body.indexOf('十一、移动端');
  if (secStart > 0) body = body.slice(0, secStart).replace(/\s+$/, '\n') + BRIEF_SECTION;
  else body = body.replace(/\s*$/, '\n') + BRIEF_SECTION;
  const WORK_RULE = `
【每次工作前先讨论 · 硬性规则（2026-12-20 起，优先级高于速度）】
- 用户每提出一轮新的优化/修改需求，先不要直接动手改代码。先用简明、直白的话和用户沟通一轮（合作讨论，不单向输出）：① 能不能做（可行性）；② 准备怎么改（思路/方案）；③ 可能出现的问题、取舍或需要用户拍板的选择（有推荐就直接给推荐）。
- 等用户确认后再动手；用户已确认的方案按确认内容执行。若只是继续已确认的修改或修 bug，不重复讨论。
- 每次迭代同步更新本 AI 必读，防止长对话遗忘硬性要求；用户说“不产生新版本/原地优化”时不改版本号；改完必须真实运行验证，不破坏既有功能。
`;
  return html.slice(0, start) + WORK_RULE + body + html.slice(end);
}
function must(cond, msg) {
  if (!cond) throw new Error('转换失败：' + msg);
}

function replaceOnce(html, from, to, label) {
  const i = html.indexOf(from);
  must(i >= 0, '找不到锚点：' + label);
  must(html.indexOf(from, i + 1) < 0, '锚点不唯一：' + label);
  return html.slice(0, i) + to + html.slice(i + from.length);
}

/* ============================================================
   1.37 · 只在「移动端构建产物」上做的定点改写（源文件 医背1.33.html 不动）
   ============================================================ */
const HOOK_137 = `
  /* ========== 1.37 移动端外壳钩子（由 build/transform.js 注入；桌面端 1.33 不含） ========== */
  let folderDeleteArmId = null;
  let folderDeleteArmTimer = 0;

  function draftUnitIsEmpty(u) {
    if (!u) return false;
    const html = String(u.html || '');
    const plain = html.replace(/<[^>]*>/g, ' ').replace(/&nbsp;|&#160;/g, ' ').trim();
    if (String(u.title || '').trim() || plain) return false;
    if (/<img|<table|<canvas|<svg|data-cloze|data-flip|data-image|board/i.test(html)) return false;
    return true;
  }

  function purgeDraftUnits(exceptId = null, opts = {}) {
    if (isLoadingEditor) return false;
    let removed = false;
    const keep = [];
    state.units.forEach((u) => {
      if (u && u.draft && u.id !== exceptId && draftUnitIsEmpty(u)) {
        removed = true;
        if (activeUnitId === u.id) activeUnitId = null;
      } else {
        keep.push(u);
      }
    });
    if (!removed) return false;
    state.units = keep;
    normalizeOrder(state.units);
    if (!activeUnitId || !getUnit(activeUnitId)) {
      activeUnitId = sortedUnits().find((u) => (u.folderId || null) === (activeFolderId || null))?.id || null;
    }
    saveState();
    if (!opts.skipRender) {
      renderSidebar();
      renderEditor();
      updateHeader();
    }
    return true;
  }

  function disarmFolderDelete() {
    window.clearTimeout(folderDeleteArmTimer);
    folderDeleteArmTimer = 0;
    folderDeleteArmId = null;
    $$('.folder-row-del.armed').forEach((btn) => {
      btn.classList.remove('armed');
      btn.setAttribute('aria-label', '删除归纳夹：连续点击两次');
      const copy = btn.querySelector('.delete-copy');
      if (copy) copy.textContent = '删除';
    });
    $$('.folder-row.delete-armed').forEach((row) => row.classList.remove('delete-armed'));
  }

  function folderBlockReason(folderId) {
    const kids = folderChildren(folderId).length;
    const units = countUnitsInFolder(folderId, true);
    if (!kids && !units) return '';
    return (kids ? kids + ' 个子归纳夹' : '') + (kids && units ? '、' : '') + (units ? units + ' 个知识点' : '');
  }

  function deleteEmptyFolderNow(id) {
    const folder = getFolder(id);
    if (!folder) return false;
    const blocked = folderBlockReason(id);
    if (blocked) {
      showToast('「' + folder.name + '」里还有 ' + blocked + '，无法删除，请先将内部内容清空后再试', 'info', 3200);
      return false;
    }
    state.folders = state.folders.filter((f) => f.id !== id);
    normalizeOrder(state.folders);
    if (activeFolderId === id) {
      const parent = folder.parentId || null;
      activeFolderId = parent && getFolder(parent) ? parent : null;
    }
    if (activeUnitId && !getUnit(activeUnitId)) activeUnitId = null;
    saveState();
    renderSidebar();
    renderEditor();
    updateHeader();
    showToast('已删除归纳夹「' + folder.name + '」', 'success', 2200);
    return true;
  }

  function armOrDeleteFolder(id, button) {
    if (multiSelect) return;
    const folder = getFolder(id);
    if (!folder) return;
    const blocked = folderBlockReason(id);
    if (blocked) {
      disarmFolderDelete();
      showToast('「' + folder.name + '」里还有 ' + blocked + '，无法删除，请先将内部内容清空后再试', 'info', 3200);
      return;
    }
    if (folderDeleteArmId !== id) {
      disarmFolderDelete();
      folderDeleteArmId = id;
      if (button) {
        button.classList.add('armed');
        const row = button.closest('.folder-row');
        if (row) row.classList.add('delete-armed');
        button.setAttribute('aria-label', '再次点击确认删除归纳夹');
        const copy = button.querySelector('.delete-copy');
        if (copy) copy.textContent = '再点删除';
      }
      folderDeleteArmTimer = window.setTimeout(disarmFolderDelete, 3200);
      return;
    }
    disarmFolderDelete();
    const btn = button || document.querySelector('.folder-row-del[data-folder-del="' + id + '"]');
    const row = btn ? btn.closest('.folder-row') : null;
    if (row) row.classList.add('deleting');
    window.setTimeout(() => { deleteEmptyFolderNow(id); }, 320);
  }

  function folderDescendantIds(rootId) {
    const out = new Set();
    const walk = (pid, guard = 0) => {
      if (guard > 30) return;
      folderChildren(pid).forEach((f) => {
        if (out.has(f.id)) return;
        out.add(f.id);
        walk(f.id, guard + 1);
      });
    };
    walk(rootId);
    return out;
  }

  function moveSelectedTo(targetFolderId) {
    const targetId = targetFolderId || null;
    if (targetId && !getFolder(targetId)) return { ok: false, error: '目标归纳夹不存在' };
    const unitIds = Array.from(selectedIds).filter((id) => getUnit(id));
    const folderIds = Array.from(selectedFolderIds).filter((id) => getFolder(id));
    if (!unitIds.length && !folderIds.length) return { ok: false, error: '还没有勾选要转移的内容' };
    for (let i = 0; i < folderIds.length; i += 1) {
      const fid = folderIds[i];
      if (targetId && fid === targetId) return { ok: false, error: '不能把归纳夹转移到它自己里面' };
      if (targetId && folderDescendantIds(fid).has(targetId)) return { ok: false, error: '不能把归纳夹转移到它自己的子归纳夹里' };
    }
    commitCurrentUnit({ silent: true });
    let moved = 0;
    unitIds.forEach((id) => {
      const u = getUnit(id);
      if (!u) return;
      if ((u.folderId || null) !== targetId) { u.folderId = targetId; u.updatedAt = new Date().toISOString(); moved += 1; }
    });
    folderIds.forEach((id) => {
      const f = getFolder(id);
      if (!f) return;
      if ((f.parentId || null) !== targetId) { f.parentId = targetId; moved += 1; }
    });
    if (!moved) return { ok: false, error: '所选内容已经在目标位置了' };
    normalizeOrder(state.units);
    normalizeOrder(state.folders);
    saveState();
    multiSelect = false;
    selectedIds.clear();
    selectedFolderIds.clear();
    disarmQuickDelete();
    disarmFolderDelete();
    renderFolderSelect(getUnit(activeUnitId)?.folderId || '');
    renderSidebar();
    renderEditor();
    updateHeader();
    return { ok: true, moved, targetName: targetId ? getFolder(targetId).name : '最外层' };
  }

  window.__yb137 = {
    commit: () => commitCurrentUnit({ silent: true }),
    purgeDraft: purgeDraftUnits,
    moveSelection: moveSelectedTo,
    folders: () => state.folders.map((f) => ({ id: f.id, name: f.name, parentId: f.parentId || null })),
    selection: () => ({ units: Array.from(selectedIds), folders: Array.from(selectedFolderIds) })
  };
`;

/* ============================================================
   1.38 · 只在「移动端构建产物」上做的定点改写
   - 导航胶囊过渡更顺、更跟手
   - 备份导入改为合并（保留现有，只追加新内容）
   - 翻面支持跨行选区
   ============================================================ */
const HOOK_138 = String.raw`
  /* ========== 1.38 移动端外壳钩子（由 build/transform.js 注入；桌面端 1.33 不含） ========== */
  function selectionTextForFlip(range, fragment) {
    const box = document.createElement('div');
    try { box.appendChild(fragment.cloneNode(true)); } catch (e) {}
    const out = [];
    const blockRe = /^(P|DIV|LI|TR|H[1-6]|BLOCKQUOTE|PRE|TABLE|UL|OL)$/;
    const walk = (node) => {
      if (!node) return;
      if (node.nodeType === 3) { out.push(node.nodeValue || ''); return; }
      if (node.nodeType !== 1) return;
      const tag = node.tagName;
      if (tag === 'BR') { out.push('\n'); return; }
      const isBlock = blockRe.test(tag);
      if (isBlock && out.length && out[out.length - 1] !== '\n') out.push('\n');
      const isCell = tag === 'TD' || tag === 'TH';
      if (isCell && out.length && out[out.length - 1] !== '\n' && out[out.length - 1] !== ' ') out.push(' ');
      node.childNodes.forEach(walk);
      if (isBlock && out.length && out[out.length - 1] !== '\n') out.push('\n');
    };
    box.childNodes.forEach(walk);
    let text = out.join('')
      .replace(/\r/g, '')
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n[ \t]+/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
    if (!text) {
      try { text = String(range.toString() || '').replace(/\r/g, '').trim(); } catch (e) {}
    }
    return text;
  }

  /* 导航胶囊：快速连点时从当前动画位置接续，时长更短更跟手 */
  syncNavPill = function (animate = true) {
    const nav = $('.main-nav');
    const pill = $('#navPill');
    if (!nav || !pill) return;
    const active = $('.nav-btn.active', nav);
    if (!active) return;
    const navRect = nav.getBoundingClientRect();
    const btnRect = active.getBoundingClientRect();
    /* 1.42：导航隐藏或尚未布局时矩形为 0，不能用 0 覆盖胶囊有效宽度（否则返回按钮消失） */
    if (navRect.width < 10 || btnRect.width < 10) return;
    const toX = btnRect.left - navRect.left - nav.clientLeft;
    const toW = btnRect.width;
    let fromX = Number.isFinite(pill._navX) ? pill._navX : toX;
    let fromW = Number.isFinite(pill._navW) ? pill._navW : toW;
    if (pill._navAnimation) {
      try {
        const computed = getComputedStyle(pill);
        const matrix = new DOMMatrixReadOnly(computed.transform);
        fromX = matrix.m41;
        fromW = parseFloat(computed.width) || fromW;
      } catch (e) {}
      pill._navAnimation.cancel();
      pill._navAnimation = null;
    }
    const distance = Math.abs(toX - fromX) + Math.abs(toW - fromW);
    const shouldAnimate = animate && pill._navReady && distance > .5
      && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
      && typeof pill.animate === 'function';
    pill.style.transition = 'none';
    pill.style.width = toW + 'px';
    pill.style.transform = 'translate3d(' + toX + 'px,0,0)';
    if (shouldAnimate) {
      const duration = Math.round(Math.min(330, Math.max(230, 200 + distance * .16)));
      const animation = pill.animate([
        { transform: 'translate3d(' + fromX + 'px,0,0)', width: fromW + 'px', offset: 0 },
        { transform: 'translate3d(' + toX + 'px,0,0)', width: toW + 'px', offset: 1 }
      ], { duration, easing: 'cubic-bezier(.22,.86,.24,1)', fill: 'none' });
      pill._navAnimation = animation;
      animation.onfinish = () => {
        if (pill._navAnimation === animation) pill._navAnimation = null;
      };
    }
    pill._navX = toX;
    pill._navW = toW;
    pill._navReady = true;
  };

  /* 备份合并导入：现有内容全部保留，只追加本机没有的知识点 / 归纳夹 / 画板 / 复习记录 */
  async function importBackupMerge(file) {
    if (!file) return { ok: false };
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!parsed || !Array.isArray(parsed.units)) throw new Error('缺少 units');
      const inFoldersCount = Array.isArray(parsed.folders) ? parsed.folders.length : 0;
      const ok = await confirmDialog({
        title: '合并导入这份备份？',
        message: '本机现有内容会全部保留，只把备份里本机没有的知识点和归纳夹加进来；相同内容不会重复，也不会覆盖现有内容。',
        confirmText: '保留现有并合并',
        danger: false,
        extra: '备份中有 <strong>' + parsed.units.length + '</strong> 条知识点、<strong>' + inFoldersCount + '</strong> 个归纳夹；本机现有 <strong>' + state.units.length + '</strong> 条知识点、<strong>' + state.folders.length + '</strong> 个归纳夹。'
      });
      if (!ok) return { ok: false, cancelled: true };

      commitCurrentUnit({ silent: true });
      if (typeof purgeDraftUnits === 'function') purgeDraftUnits(null, { skipRender: true });

      let addedUnits = 0;
      let skippedUnits = 0;
      let addedFolders = 0;
      const unitIdMap = new Map();

      /* ---- 归纳夹：同 id / 同父同名复用；父级先解析，缺的追加 ---- */
      const normFolders = inFoldersCount
        ? parsed.folders.slice(0, MAX_FOLDERS * 2).map((f, i) => normalizeFolder(f, i))
        : [];
      const folderIdMap = new Map();
      const pending = normFolders.slice();
      let guard = 0;
      while (pending.length && guard < 600) {
        guard += 1;
        let progressed = false;
        for (let i = 0; i < pending.length; ) {
          const nf = pending[i];
          const oldId = nf.id;
          const rawParentId = nf.parentId || null;
          const parentStillPending = rawParentId && pending.some((x) => x.id === rawParentId && x !== nf);
          if (parentStillPending && !folderIdMap.has(rawParentId)) { i += 1; continue; }
          const mappedParent = rawParentId ? (folderIdMap.get(rawParentId) || null) : null;
          const existingById = state.folders.find((f) => f.id === oldId);
          if (existingById) {
            folderIdMap.set(oldId, existingById.id);
            pending.splice(i, 1); progressed = true; continue;
          }
          const existingSame = state.folders.find((f) => String(f.name || '').trim() === nf.name && (f.parentId || null) === mappedParent);
          if (existingSame) {
            folderIdMap.set(oldId, existingSame.id);
            pending.splice(i, 1); progressed = true; continue;
          }
          if (state.folders.length >= MAX_FOLDERS) {
            folderIdMap.set(oldId, null);
            pending.splice(i, 1); progressed = true; continue;
          }
          let newId = oldId;
          while (state.folders.some((f) => f.id === newId)) newId = genId('f');
          state.folders.push({
            ...nf, id: newId, parentId: mappedParent,
            order: state.folders.length + 1
          });
          folderIdMap.set(oldId, newId);
          addedFolders += 1;
          pending.splice(i, 1); progressed = true;
        }
        if (!progressed) {
          const nf = pending.shift();
          const oldId = nf.id;
          if (state.folders.length < MAX_FOLDERS) {
            let newId = oldId;
            while (state.folders.some((f) => f.id === newId)) newId = genId('f');
            state.folders.push({ ...nf, id: newId, parentId: null, order: state.folders.length + 1 });
            addedFolders += 1;
            folderIdMap.set(oldId, newId);
          } else {
            folderIdMap.set(oldId, null);
          }
        }
      }
      normalizeOrder(state.folders);

      /* ---- 画板：只补本机没有的 id ---- */
      if (!state.boards || typeof state.boards !== 'object') state.boards = {};
      if (parsed.boards && typeof parsed.boards === 'object' && !Array.isArray(parsed.boards)) {
        let boardSlots = MAX_BOARDS - Object.keys(state.boards).length;
        Object.keys(parsed.boards).forEach((id) => {
          if (boardSlots <= 0) return;
          if (!/^[A-Za-z0-9_-]{5,80}$/.test(id)) return;
          if (state.boards[id]) return;
          const data = String(parsed.boards[id] || '');
          if (/^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(data) && data.length < 1800000) {
            state.boards[id] = data;
            boardSlots -= 1;
          }
        });
      }

      /* ---- 知识点：按 标题 + 归属夹 + 正文 去重；同内容跳过，冲突 id 换新 id 保留两边 ---- */
      const unitPrint = (u) => String(u.title || '').trim() + '\u0001' + (u.folderId || '') + '\u0001' + String(u.html || '');
      const existingByPrint = new Map();
      state.units.forEach((u) => {
        const k = unitPrint(u);
        if (!existingByPrint.has(k)) existingByPrint.set(k, u.id);
      });
      const existingUnitIds = new Set(state.units.map((u) => u.id));
      const incomingUnits = parsed.units.slice(0, MAX_UNITS);
      incomingUnits.forEach((raw, i) => {
        const nu = normalizeUnit(raw, i);
        const oldId = nu.id;
        nu.folderId = nu.folderId ? (folderIdMap.get(nu.folderId) || null) : null;
        const key = unitPrint(nu);
        const dupId = existingByPrint.get(key);
        if (dupId) {
          skippedUnits += 1;
          if (oldId && !unitIdMap.has(oldId)) unitIdMap.set(oldId, dupId);
          return;
        }
        if (state.units.length >= MAX_UNITS) { skippedUnits += 1; return; }
        let newId = nu.id;
        if (existingUnitIds.has(newId)) newId = genId('u');
        while (existingUnitIds.has(newId)) newId = genId('u');
        nu.id = newId;
        nu.order = state.units.length + 1;
        state.units.push(nu);
        existingUnitIds.add(newId);
        existingByPrint.set(key, newId);
        if (oldId) unitIdMap.set(oldId, newId);
        addedUnits += 1;
      });
      normalizeOrder(state.units);

      /* ---- 复习记录：去重后追加，不影响现有记录 ---- */
      const histIds = new Set(state.history.map((h) => h.id));
      const histKey = (h) => [h.unitId, h.date, h.at, h.errors, h.blanks].join('|');
      const histKeys = new Set(state.history.map(histKey));
      let addedHistory = 0;
      const incomingHist = (Array.isArray(parsed.history) ? parsed.history : []).slice(0, MAX_HISTORY);
      incomingHist.forEach((raw) => {
        const nh = normalizeHistory(raw);
        if (!nh) return;
        if (nh.unitId && unitIdMap.has(nh.unitId)) nh.unitId = unitIdMap.get(nh.unitId);
        const hk = histKey(nh);
        if (histKeys.has(hk)) return;
        if (state.history.length >= MAX_HISTORY) return;
        let hid = nh.id;
        if (histIds.has(hid)) hid = genId('h');
        while (histIds.has(hid)) hid = genId('h');
        nh.id = hid;
        histIds.add(hid);
        histKeys.add(hk);
        state.history.push(nh);
        addedHistory += 1;
      });

      reviewSession = null;
      multiSelect = false;
      selectedIds.clear();
      selectedFolderIds.clear();
      disarmQuickDelete();
      if (typeof disarmFolderDelete === 'function') disarmFolderDelete();
      if (!activeUnitId || !getUnit(activeUnitId)) activeUnitId = state.units[0]?.id || null;
      saveState();
      updateHeader();
      renderSidebar();
      renderEditor();
      switchView('library', { force: true });
      if (typeof window.__yb138AfterImport === 'function') {
        try { window.__yb138AfterImport(); } catch (e) {}
      }
      const skippedText = skippedUnits ? '，跳过重复 ' + skippedUnits + ' 条' : '';
      showToast('已合并导入：新增 ' + addedUnits + ' 条知识点、' + addedFolders + ' 个归纳夹' + skippedText, 'success', 3600);
      return { ok: true, addedUnits, skippedUnits, addedFolders, addedHistory };
    } catch (err) {
      console.warn('[医背] 合并导入失败', err);
      showToast('导入失败：文件不是有效的医背备份', 'error', 4000);
      return { ok: false, error: String((err && err.message) || err) };
    }
  }

  window.__yb138 = {
    importBackupMerge
  };
`;

/* ============================================================
   1.39 · 只在移动端构建产物上做的定点改写 / 钩子
   ============================================================ */
const HOOK_139 = String.raw`
  /* ========== 1.39 移动端外壳钩子（由 build/transform.js 注入；桌面端 1.33 不含） ========== */
  function __m139Esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  /* 1.39 挖空/翻面显示：按实际字数占位；多行用 pre-wrap，挖空是主题色下划线，翻面是虚线框 */
  renderChipInner = function (chip, answer) {
    if (!chip) return;
    if (chip.hasAttribute('data-flip')) {
      const kind = chip.getAttribute('data-flip-kind') || 'text';
      if (kind === 'image' || kind === 'board') {
        chip.classList.remove('m-chip-single', 'm-chip-multi');
        const source = chip.querySelector('.flip-media-content') || chip.querySelector('.flip-hidden');
        let inner = source ? source.innerHTML : '';
        if (kind === 'image') {
          const img = chip.querySelector('img');
          if (img && img.getAttribute('src')) inner = img.outerHTML;
          else {
            const src = chip.getAttribute('data-image-src') || '';
            inner = src ? '<img src="' + __m139Esc(src) + '" alt="知识点图片">' : __m139Esc(answer || '图片');
          }
        }
        if (kind === 'board' && !inner.trim()) inner = __m139Esc('涂鸦板');
        chip.innerHTML = '<span class="flip-chip-icon"><svg class="icon"><use href="#i-' + (kind === 'image' ? 'image' : 'brush') + '"></use></svg></span><span class="flip-visible">' + (kind === 'image' ? '图片' : '涂鸦板') + '</span><span class="flip-hidden">' + inner + '</span>';
        return;
      }
      const str = String(answer == null ? '' : answer);
      const multi = str.indexOf('\n') >= 0;
      chip.classList.toggle('m-chip-multi', multi);
      chip.classList.toggle('m-chip-single', !multi);
      chip.innerHTML = '<span class="flip-chip-icon"><svg class="icon"><use href="#i-flip"></use></svg></span><span class="flip-visible">翻面</span><span class="flip-hidden">' + __m139Esc(str) + '</span>';
      return;
    }
    const str = String(answer == null ? '' : answer);
    const multi = str.indexOf('\n') >= 0;
    chip.classList.toggle('m-chip-multi', multi);
    chip.classList.toggle('m-chip-single', !multi);
    chip.innerHTML = '<span class="cloze-visible">空</span><span class="cloze-hidden">' + __m139Esc(str) + '</span>';
  };

  function __m139IsEmptyBlock(el) {
    if (!el || el.nodeType !== 1) return false;
    if (!/^(DIV|P|LI|H1|H2|H3|H4|BLOCKQUOTE)$/.test(el.tagName)) return false;
    if (el.querySelector('[data-cloze],[data-flip],img,table,canvas,svg,ul,ol')) return false;
    return !String(el.textContent || '').replace(/\u00a0/g, ' ').trim();
  }

  function __m139EnsureChipBlock(editor, chip) {
    let block = chip.parentElement;
    if (!block || block === editor || !block.matches || !block.matches('div,p,li,h1,h2,h3,h4,blockquote')) {
      const d = document.createElement('div');
      d.className = 'm-ed-line';
      if (chip.parentNode) chip.parentNode.insertBefore(d, chip);
      else editor.appendChild(d);
      d.appendChild(chip);
      block = d;
    }
    return block;
  }

  function __m139CleanupAroundChip(chip, block, multi) {
    try {
      let n = block.nextElementSibling;
      let guard = 0;
      while (n && guard < 8 && __m139IsEmptyBlock(n)) {
        const next = n.nextElementSibling;
        n.remove();
        n = next;
        guard += 1;
      }
      if (multi) {
        let p = block.previousElementSibling;
        let pg = 0;
        while (p && pg < 6 && __m139IsEmptyBlock(p)) {
          const prev = p.previousElementSibling;
          p.remove();
          p = prev;
          pg += 1;
        }
      }
    } catch (e) {}
  }

  function __m139CaretBelowChip(editor, chip, block) {
    const host = block || chip.closest('div,p,li,h1,h2,h3,h4,blockquote') || chip;
    let next = host.nextElementSibling;
    let guard = 0;
    while (next && guard < 8 && __m139IsEmptyBlock(next)) {
      const t = next;
      next = next.nextElementSibling;
      t.remove();
      guard += 1;
    }
    if (!next || !/^(DIV|P)$/.test(next.tagName) || (next.textContent || '').trim() || next.querySelector('[data-cloze],[data-flip],img,table')) {
      const fresh = document.createElement('div');
      fresh.className = 'm-ed-line';
      fresh.innerHTML = '<br>';
      const parent = host.parentNode;
      if (next) parent.insertBefore(fresh, next);
      else parent.insertBefore(fresh, host.nextSibling);
      next = fresh;
    }
    const r = document.createRange();
    const first = next.firstChild;
    if (first && first.nodeType === 3) r.setStart(first, 0);
    else {
      const br = next.querySelector('br');
      if (br) r.setStartBefore(br);
      else r.selectNodeContents(next);
    }
    r.collapse(true);
    return r;
  }

  /* 1.39 选区挖空/翻面：多行都支持；翻面多行成块，光标放到板块下方新行 */
  markSelectionAsChip = function (kind = 'cloze') {
    const editor = $('#editorContent');
    const unit = getUnit(activeUnitId);
    const isFlip = kind === 'flip';
    if (!editor || !unit) {
      showToast('请先新建或选择一条知识点', 'info');
      return;
    }
    const range = restoreEditorRange();
    if (!range || range.collapsed) {
      showToast('先选中要' + (isFlip ? '翻面' : '挖空') + '的文字，再点「' + (isFlip ? '翻面' : '挖空') + '」', 'info', 2600);
      return;
    }
    const fragment = range.cloneContents();
    if (fragment.querySelector && fragment.querySelector('[data-cloze],[data-flip]')) {
      showToast('选区里有已经挖空或翻面的内容，请分开处理', 'error');
      return;
    }
    let selected = '';
    try {
      selected = (typeof selectionTextForFlip === 'function') ? selectionTextForFlip(range, fragment) : range.toString();
    } catch (e) { selected = range.toString(); }
    const answer = String(selected || '')
      .replace(/\u00a0/g, ' ')
      .replace(/\r/g, '')
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n[ \t]+/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
    if (!answer) {
      showToast('没有选中可设置的文字', 'info');
      return;
    }
    if (answer.length > 1200) {
      showToast('一次' + (isFlip ? '翻面' : '挖空') + '最多 1200 个字符', 'error', 2800);
      return;
    }
    const multi = answer.indexOf('\n') >= 0;
    const chip = document.createElement('span');
    chip.className = (isFlip ? 'flip-chip' : 'cloze-chip') + (multi ? ' m-chip-multi' : ' m-chip-single');
    chip.setAttribute('contenteditable', 'false');
    chip.setAttribute(isFlip ? 'data-flip' : 'data-cloze', '');
    chip.setAttribute('data-id', genId(isFlip ? 'f' : 'c'));
    chip.setAttribute('data-answer', answer);
    renderChipInner(chip, answer);
    try {
      range.deleteContents();
      range.insertNode(chip);
    } catch (insertErr) {
      showToast('这处选区无法设置，请换一段文字试试', 'error');
      return;
    }
    const block = __m139EnsureChipBlock(editor, chip);
    if (isFlip && multi) block.classList.add('m-flip-block-line');
    __m139CleanupAroundChip(chip, block, multi);
    let after;
    if (isFlip && multi) {
      after = __m139CaretBelowChip(editor, chip, block);
    } else {
      /* 同行后仍可输入：若 chip 后没有可放光标的文本，补一个不可见占位文本节点，光标停在同行 */
      let nextNode = chip.nextSibling;
      if (!nextNode || (nextNode.nodeType === 1 && nextNode.tagName === 'BR') || (nextNode.nodeType === 3 && !nextNode.nodeValue)) {
        const pad = document.createTextNode('\u200B');
        chip.parentNode.insertBefore(pad, chip.nextSibling);
        after = document.createRange();
        after.setStart(pad, 1);
        after.collapse(true);
      } else {
        after = document.createRange();
        after.setStartAfter(chip);
        after.collapse(true);
      }
    }
    try {
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(after);
      savedRange = after.cloneRange();
    } catch (e) {}
    notifyEditorChange();
    updateToolbarState();
    if (typeof scheduleNormalizeEditorLines === 'function') scheduleNormalizeEditorLines();
    showToast('已' + (isFlip ? '设为翻面' : '挖空') + '「' + (answer.length > 18 ? answer.slice(0, 18) + '…' : answer) + '」', 'success', 1800);
    window.setTimeout(() => {
      editor.focus({ preventScroll: true });
      try {
        const sel = window.getSelection();
        if (sel && savedRange) { sel.removeAllRanges(); sel.addRange(savedRange); }
      } catch (e) {}
    }, 0);
  };

  /* 1.39 编辑态行结构归一：顶层裸文本 / BR 都变成行块，便于每行显示回车符；不改已保存文本内容 */
  let __m139Normalizing = false;
  let __m139NormRaf = 0;
  let __m139Composing = false;

  function normalizeEditorLines() {
    const editor = $('#editorContent');
    if (!editor || __m139Normalizing || __m139Composing) return;
    const sel = window.getSelection();
    let saved = null;
    if (sel && sel.rangeCount && editor.contains(sel.anchorNode)) {
      try {
        const rg = sel.getRangeAt(0);
        saved = { sc: rg.startContainer, so: rg.startOffset, ec: rg.endContainer, eo: rg.endOffset };
      } catch (e) {}
    }
    const blockRe = /^(P|DIV|LI|UL|OL|TABLE|H1|H2|H3|H4|BLOCKQUOTE|PRE|HR|FIGURE|SECTION)$/;
    __m139Normalizing = true;
    let changed = false;
    try {
      const nodes = Array.from(editor.childNodes);
      if (!nodes.length) return;
      let run = [];
      const flush = () => {
        if (!run.length) return;
        const meaningful = run.some((n) => {
          if (n.nodeType === 3) return String(n.nodeValue || '').replace(/\u00a0/g, ' ').trim() !== '';
          return n.nodeType === 1;
        });
        const onlySpace = run.every((n) => n.nodeType === 3 && !String(n.nodeValue || '').trim());
        if (!meaningful && onlySpace) {
          const next = run[run.length - 1].nextSibling;
          if (next && next.nodeType === 1 && blockRe.test(next.tagName)) {
            run.forEach((n) => n.remove());
            run = [];
            changed = true;
            return;
          }
        }
        const d = document.createElement('div');
        d.className = 'm-ed-line';
        run[0].parentNode.insertBefore(d, run[0]);
        run.forEach((n) => d.appendChild(n));
        if (!d.childNodes.length || (String(d.textContent || '').trim() === '' && !d.querySelector('br,img,[data-cloze],[data-flip]'))) {
          d.innerHTML = '<br>';
        }
        run = [];
        changed = true;
      };
      nodes.forEach((n) => {
        if (!n.parentNode) return;
        if (n.nodeType === 8) { n.remove(); changed = true; return; }
        if (n.nodeType === 1 && blockRe.test(n.tagName)) {
          flush();
          if (/^(DIV|P)$/.test(n.tagName) && (!n.childNodes.length || (String(n.textContent || '').trim() === '' && !n.querySelector('br,img,[data-cloze],[data-flip]')))) {
            if (!n.querySelector('br')) { n.innerHTML = '<br>'; changed = true; }
          }
          return;
        }
        if (n.nodeType === 1 && n.tagName === 'BR') {
          flush();
          const d = document.createElement('div');
          d.className = 'm-ed-line';
          d.innerHTML = '<br>';
          editor.insertBefore(d, n);
          n.remove();
          changed = true;
          return;
        }
        run.push(n);
      });
      flush();
      /* 1.42：涂鸦板抽背处视为多行翻面块，所在行不显示行末回车符；自动在其下方补一行可输入行 */
      const boardChips = Array.from(editor.querySelectorAll('.flip-chip.flip-media[data-flip-kind="board"]'));
      boardChips.forEach((chip) => {
        let line = chip.parentElement;
        while (line && line.parentElement !== editor && line !== editor) line = line.parentElement;
        if (!line || line === editor) return;
        if (!line.classList.contains('m-board-line')) { line.classList.add('m-board-line'); changed = true; }
        const next = line.nextElementSibling;
        if (!next || !/^(DIV|P|LI|H1|H2|H3|H4|BLOCKQUOTE)$/.test(next.tagName)) {
          const fresh = document.createElement('div');
          fresh.className = 'm-ed-line';
          fresh.innerHTML = '<br>';
          editor.insertBefore(fresh, line.nextSibling);
          changed = true;
        } else if (!next.querySelector('br,[data-cloze],[data-flip],img,table') && String(next.textContent || '').trim() === '') {
          next.innerHTML = '<br>';
          changed = true;
        }
      });
      if (saved && changed) {
        try {
          if (editor.contains(saved.sc) && editor.contains(saved.ec)) {
            const r = document.createRange();
            r.setStart(saved.sc, saved.so);
            r.setEnd(saved.ec, saved.eo);
            if (sel) { sel.removeAllRanges(); sel.addRange(r); }
          }
        } catch (e) {}
      }
    } finally {
      __m139Normalizing = false;
    }
  }

  function scheduleNormalizeEditorLines() {
    if (__m139NormRaf) return;
    __m139NormRaf = window.requestAnimationFrame(() => {
      __m139NormRaf = 0;
      normalizeEditorLines();
    });
  }

  const __m139EditorEl = $('#editorContent');
  if (__m139EditorEl) {
    __m139EditorEl.addEventListener('compositionstart', () => { __m139Composing = true; });
    __m139EditorEl.addEventListener('compositionend', () => {
      __m139Composing = false;
      window.setTimeout(scheduleNormalizeEditorLines, 0);
    });
    __m139EditorEl.addEventListener('input', () => { if (!__m139Composing) scheduleNormalizeEditorLines(); });
    __m139EditorEl.addEventListener('keyup', () => { if (!__m139Composing) scheduleNormalizeEditorLines(); });
    __m139EditorEl.addEventListener('focus', () => { window.setTimeout(scheduleNormalizeEditorLines, 0); });
    try {
      new MutationObserver(() => { if (!__m139Composing) scheduleNormalizeEditorLines(); })
        .observe(__m139EditorEl, { childList: true });
    } catch (e) {}
    window.setTimeout(scheduleNormalizeEditorLines, 120);
  }

  /* 1.39 滚动位置记忆：主 tab 切回保留；进入下级（编辑页/设置子页/抽背会话）不记忆 */
  const __m139ScrollMem = Object.create(null);

  function __m139ScrollKey(view) {
    if (view === 'library') {
      if (document.body.classList.contains('m-focus-editor')) return null;
      const fid = (typeof activeFolderId !== 'undefined' && activeFolderId) ? activeFolderId : null;
      return fid ? ('library:' + fid) : 'library';
    }
    if (view === 'review') return reviewSession ? null : 'review';
    if (view === 'stats') return 'stats';
    if (view === 'profile') return 'profile';
    return null;
  }

  /* 1.39 附带修正：未填标题时自动标题不泄露挖空/翻面隐藏答案，并去掉占位零宽字符 */
  function __m139DeriveTitle(unit) {
    if (!unit) return '未命名知识点';
    if (unit.title && unit.title.trim()) return unit.title.trim();
    try {
      const tpl = document.createElement('template');
      tpl.innerHTML = String(unit.html || '');
      tpl.content.querySelectorAll('.cloze-hidden,.flip-hidden').forEach((n) => n.remove());
      const text = (tpl.content.textContent || '').replace(/[\u200B\uFEFF]/g, '').replace(/\s+/g, ' ').trim();
      if (text) return text.slice(0, 26) + (text.length > 26 ? '…' : '');
    } catch (e) {}
    return '未命名知识点';
  }
  deriveTitle = __m139DeriveTitle;

  /* 1.40 瞬时回切：切页时拦截原函数里的 scrollTo({top:0,behavior:'smooth'})，返回后同一轮 JS 同步设回记忆位置 */
  const __m139OrigSwitchView = switchView;
  switchView = async function (view, options = {}) {
    const prevView = currentView;
    if (view !== prevView) {
      const prevKey = __m139ScrollKey(prevView);
      if (prevKey) __m139ScrollMem[prevKey] = window.scrollY || window.pageYOffset || 0;
    }
    const realScrollTo = window.scrollTo;
    window.scrollTo = function (a, b) {
      /* 只吞掉原 switchView 末尾的“回到顶部（平滑/自动）”，其它滚动照常 */
      if (a && typeof a === 'object' && a.top === 0 && (a.left === undefined || a.left === 0)) return;
      if (arguments.length === 2 && a === 0 && b === 0) return;
      return realScrollTo.apply(window, arguments);
    };
    let ret;
    try {
      ret = await __m139OrigSwitchView.call(this, view, options);
    } finally {
      window.scrollTo = realScrollTo;
    }
    if (currentView === view && (prevView !== view || options.force)) {
      const key = __m139ScrollKey(view);
      const target = (key && __m139ScrollMem[key]) ? __m139ScrollMem[key] : 0;
      /* 同步、瞬时恢复：无平滑滚动、无延时二次设置，避免肉眼可见的慢滑/卡壳 */
      try { realScrollTo.call(window, { top: target, left: 0, behavior: 'instant' }); }
      catch (e) { realScrollTo.call(window, 0, target); }
    }
    return ret;
  };

  /* 1.39 状态栏提醒数据：今日还有多少条知识点待复习 */
  function __m139DueCount() {
    try {
      if (typeof getDueUnits === 'function') return getDueUnits().length;
    } catch (e) {}
    return 0;
  }
  function __m139NotifyDue() {
    const due = __m139DueCount();
    try {
      if (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.yibeiNotify) {
        window.webkit.messageHandlers.yibeiNotify.postMessage({ due: due, total: (state && state.units ? state.units.length : 0) });
      }
    } catch (e) {}
    return due;
  }

  window.__yb139 = {
    dueCount: __m139DueCount,
    notifyDue: __m139NotifyDue,
    scrollMem: __m139ScrollMem,
    normalizeEditorLines: normalizeEditorLines,
    scheduleNormalizeEditorLines: scheduleNormalizeEditorLines
  };
  window.__yb140 = Object.assign({}, window.__yb139);
`;


const HOOK_141 = String.raw`
  /* ========== 1.41 移动端外壳钩子（仍在本 IIFE 闭包内） ========== */
  const __m141BaseMark = markSelectionAsChip;
  const __m141OrigOpenCloze = openClozePopover;

  function __m141SetSavedRange(range) {
    if (range && range.cloneRange) savedRange = range.cloneRange();
  }

  function __m141EditChip(chip) {
    if (!chip) return;
    if (currentView !== 'library') return;
    try { __m141OrigOpenCloze(chip); } catch (e) {}
  }

  /* 1.41 删除归纳夹：确认后删除，归纳夹本身进回收站；子夹上移父级、直属知识点回未归类 */
  async function __m141DeleteFolder(folderId) {
    const folder = getFolder(folderId);
    if (!folder) return false;
    const kids = folderChildren(folderId);
    const directUnits = state.units.filter((u) => u.folderId === folderId);
    const confirmText = '归纳夹「' + folder.name + '」会被删除。'
      + (kids.length ? '它的 ' + kids.length + ' 个子归纳夹会移到上一层；' : '')
      + (directUnits.length ? '里面的 ' + directUnits.length + ' 条知识点会回到“未归类”，不会丢；' : '')
      + '被删除的归纳夹会先放进回收站，可从回收站恢复。';
    const ok = await confirmDialog({
      title: '删除归纳夹？',
      message: confirmText,
      confirmText: '移入回收站',
      danger: true
    });
    if (!ok) return false;
    const oldParent = folder.parentId || null;
    kids.forEach((child) => { child.parentId = oldParent; });
    directUnits.forEach((u) => { u.folderId = null; });
    state.folders = state.folders.filter((f) => f.id !== folderId);
    normalizeOrder(state.folders);
    const entry = JSON.parse(JSON.stringify(folder));
    entry.kind = 'folder';
    entry.trashedAt = new Date().toISOString();
    entry.trashContext = { parentId: oldParent, order: folder.order || 0 };
    state.trash = [entry, ...(state.trash || [])].slice(0, MAX_TRASH);
    if (activeFolderId === folderId) activeFolderId = oldParent;
    if (activeFolderId && !getFolder(activeFolderId)) activeFolderId = null;
    saveState();
    updateHeader();
    renderSidebar();
    renderEditor();
    showToast('归纳夹已移入回收站，可随时恢复', 'success', 2400);
    return true;
  }
  deleteFolder = __m141DeleteFolder;

  /* 1.41 回收站支持归纳夹条目 */
  const __m141OrigRestoreTrashEntry = restoreTrashEntry;
  restoreTrashEntry = function (id) {
    const trash = state.trash || [];
    const idx = trash.findIndex((item) => item.id === id);
    if (idx < 0) return;
    const entry = trash[idx];
    if (entry.kind !== 'folder') return __m141OrigRestoreTrashEntry(id);
    const folder = JSON.parse(JSON.stringify(entry));
    delete folder.kind;
    delete folder.trashedAt;
    delete folder.trashContext;
    if (!folder.name) folder.name = '未命名归纳夹';
    let parentId = entry.trashContext && entry.trashContext.parentId ? entry.trashContext.parentId : null;
    if (parentId && !getFolder(parentId)) parentId = null;
    folder.parentId = parentId;
    if (getFolder(folder.id)) folder.id = genId('f');
    state.folders.push(folder);
    normalizeOrder(state.folders);
    state.trash.splice(idx, 1);
    saveState();
    updateHeader();
    renderSidebar();
    renderEditor();
    if (!state.trash.length) closeTrashModal(); else renderTrashModal();
    showToast('已恢复归纳夹「' + folder.name + '」', 'success', 2200);
  };

  const __m141OrigPurgeTrashEntry = purgeTrashEntry;
  purgeTrashEntry = async function (id) {
    const entry = (state.trash || []).find((item) => item.id === id);
    if (!entry) return;
    if (entry.kind !== 'folder') return __m141OrigPurgeTrashEntry(id);
    const ok = await confirmDialog({
      title: '彻底删除这个归纳夹？',
      message: '彻底删除后无法恢复，归纳夹条目会永久消失。里面的知识点已回到“未归类/上层归纳夹”，不会一起丢失。',
      confirmText: '彻底删除',
      danger: true,
      extra: '「' + escapeHtml(entry.name || '未命名归纳夹') + '」将永久移出本机数据。'
    });
    if (!ok) return;
    state.trash = (state.trash || []).filter((item) => item.id !== id);
    saveState();
    renderTrashModal();
    renderSidebar();
    showToast('已彻底删除归纳夹', 'info', 1800);
  };

  clearTrash = async function () {
    const trash = state.trash || [];
    if (!trash.length) return;
    const folderCount = trash.filter((item) => item.kind === 'folder').length;
    const unitCount = trash.length - folderCount;
    const ok = await confirmDialog({
      title: '清空回收站？',
      message: '回收站中的归纳夹和知识点会被永久删除，无法再恢复。',
      confirmText: '清空回收站',
      danger: true,
      extra: '当前有 <strong>' + trash.length + '</strong> 条（' + folderCount + ' 个归纳夹、' + unitCount + ' 条知识点）。'
    });
    if (!ok) return;
    state.trash = [];
    saveState();
    renderTrashModal();
    renderSidebar();
    showToast('回收站已清空', 'info', 1800);
  };

  renderTrashModal = function () {
    const root = $('#trashModalRoot');
    if (!root) return;
    const list = $('#trashList');
    const foot = $('#trashFoot');
    if (!list || !foot) return;
    const trash = state.trash || [];
    if (!trash.length) {
      list.innerHTML = '<div class="trash-empty">'
        + '<svg class="icon"><use href="#i-check"></use></svg>'
        + '<p>回收站是空的。</p>'
        + '<small>在列表里删除知识点、长按归纳夹删除，内容会先来到这里。</small>'
        + '</div>';
      foot.innerHTML = '<span>删掉的内容不会立刻消失，先在这里留一步后悔药。</span>';
      return;
    }
    list.innerHTML = trash.map((item) => {
      const isFolder = item.kind === 'folder';
      const trashedKey = toKey(new Date(item.trashedAt));
      const title = isFolder ? (item.name || '未命名归纳夹') : deriveTitle(item);
      const summary = isFolder ? '' : unitItemSummary(item);
      return '<div class="trash-item">'
        + '<span class="trash-item-copy">'
        + '<strong>' + escapeHtml(title) + '</strong>'
        + '<span>' + (isFolder ? '<em class="m-trash-kind">归纳夹</em>' : '') + (summary ? escapeHtml(summary) + ' · ' : '') + escapeHtml(dateLabel(trashedKey, true)) + ' ' + escapeHtml(timeLabel(item.trashedAt)) + '</span>'
        + '</span>'
        + '<span class="trash-item-actions">'
        + '<button class="trash-restore" type="button" data-trash-restore="' + escapeAttr(item.id) + '"><svg class="icon icon-xs"><use href="#i-undo"></use></svg>恢复</button>'
        + '<button class="trash-purge" type="button" data-trash-purge="' + escapeAttr(item.id) + '" aria-label="彻底删除" title="彻底删除"><svg class="icon"><use href="#i-trash"></use></svg></button>'
        + '</span>'
        + '</div>';
    }).join('');
    foot.innerHTML = '<span>保留最近 ' + Math.min(trash.length, MAX_TRASH) + ' 条 · 恢复后回到原位置</span>'
      + '<button class="btn btn-danger-soft btn-sm" type="button" data-trash-clear><svg class="icon icon-sm"><use href="#i-trash"></use></svg>清空回收站</button>';
  };

  window.__yb141 = {
    baseMark: function (kind) { try { __m141BaseMark(kind); } catch (e) {} },
    setSavedRange: __m141SetSavedRange,
    editChip: __m141EditChip,
    deleteFolder: __m141DeleteFolder
  };
`;



const HOOK_142 = String.raw`
  /* ========== 1.42 移动端外壳钩子（仍在本 IIFE 闭包内） ========== */
  function __m142RefreshView(view) {
    if (!view) return;
    try {
      if (view === 'library') {
        commitCurrentUnit({ silent: true });
        updateHeader();
        renderSidebar();
        renderEditor();
      } else if (view === 'review') {
        renderReviewView();
      } else if (view === 'stats') {
        renderStats();
      } else if (view === 'settings') {
        renderSettings();
      } else if (view === 'profile') {
        renderProfile();
      }
    } catch (e) {}
  }

  window.__yb142 = {
    navigateFolder: function (folderId) { navigateFolder(folderId); },
    selectUnit: function (id) { selectUnit(id); },
    createUnit: function () { createUnit(); },
    switchView: function (view, options) { return switchView(view, options); },
    refreshView: __m142RefreshView,
    currentView: function () { return currentView; },
    activeFolderId: function () { return activeFolderId; },
    activeUnitId: function () { return activeUnitId; },
    folderDepth: function (id) {
      let d = 0; let f = id ? getFolder(id) : null;
      while (f) { d++; f = f.parentId ? getFolder(f.parentId) : null; }
      return d;
    },
    commitCurrentUnit: function () { try { commitCurrentUnit({ silent: true }); } catch (e) {} },
    purgeDraft: function (keepId) { try { if (typeof purgeDraftUnits === 'function') purgeDraftUnits(keepId || null); } catch (e) {} },
    renderSidebar: function () { try { renderSidebar(); } catch (e) {} },
    renderEditor: function () { try { renderEditor(); } catch (e) {} },
    updateHeader: function () { try { updateHeader(); } catch (e) {} },
    syncNavPill: function (animate) { try { if (typeof syncNavPill === 'function') syncNavPill(animate === true); } catch (e) {} },
    getFolder: function (id) { return getFolder(id); }
  };

  /* 1.42：抽背首页 → 答题卡 也走「旧页左移、新页从右缘左移入场」的平移转场 */
  const __m142OrigStartReviewSession = startReviewSession;
  startReviewSession = function (options) {
    let ctx = null;
    try { if (typeof window.__m142BeforeReviewPush === 'function') ctx = window.__m142BeforeReviewPush(); } catch (e) {}
    const ret = __m142OrigStartReviewSession.apply(this, arguments);
    try { if (typeof window.__m142AfterReviewPush === 'function') window.__m142AfterReviewPush(ctx); } catch (e) {}
    return ret;
  };

  /* 1.42：涂鸦板 chip 插入后立即归一行：当前行隐藏回车符，并在下一行生成新的可输入行 */
  const __m142OrigEnsureBoardChip = ensureBoardChip;
  ensureBoardChip = function () {
    const r = __m142OrigEnsureBoardChip.apply(this, arguments);
    try {
      if (typeof scheduleNormalizeEditorLines === 'function') scheduleNormalizeEditorLines();
      else if (window.__yb140 && typeof window.__yb140.scheduleNormalizeEditorLines === 'function') window.__yb140.scheduleNormalizeEditorLines();
    } catch (e) {}
    return r;
  };
`;

function patchMobile(html) {
  // 1) 视口：禁止手势/双击放大
  html = replaceOnce(html,
    '<meta name="viewport" content="width=device-width, initial-scale=1.0">',
    '<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, minimum-scale=1.0, user-scalable=no, viewport-fit=cover">',
    'viewport');

  // 2) 搜索框文案
  html = replaceOnce(html,
    '<input class="search-input" id="searchInput" type="search" autocomplete="off" placeholder="搜索知识点标题…" aria-label="搜索知识点标题">',
    '<input class="search-input" id="searchInput" type="search" autocomplete="off" placeholder="搜索全部知识点 / 归纳夹…" aria-label="搜索全部知识点标题或归纳夹名称">',
    'searchInput');

  // 3) 搜索范围：全部知识点标题 + 全部归纳夹
  html = replaceOnce(html,
`  function visibleFolderIds() {
    if (($('#searchInput')?.value || '').trim()) return [];
    return folderChildren(activeFolderId).map((f) => f.id);
  }`,
`  function visibleFolderIds() {
    const q = ($('#searchInput')?.value || '').trim().toLowerCase();
    if (q) return state.folders.filter((f) => String(f.name || '').toLowerCase().includes(q)).map((f) => f.id);
    return folderChildren(activeFolderId).map((f) => f.id);
  }`,
    'visibleFolderIds');

  html = replaceOnce(html,
`    let visible = unitsForActiveFolder();
    if (query) {
      visible = visible.filter((unit) => deriveTitle(unit).toLowerCase().includes(query));
    }
    const childFolders = query ? [] : folderChildren(activeFolderId);`,
`    let visible = unitsForActiveFolder();
    let childFolders = folderChildren(activeFolderId);
    if (query) {
      visible = units.filter((unit) => deriveTitle(unit).toLowerCase().includes(query));
      childFolders = state.folders.filter((folder) => String(folder.name || '').toLowerCase().includes(query));
    }`,
    'renderSidebar-search');

  html = replaceOnce(html,
`  function visibleUnitIds() {
    const query = ($('#searchInput')?.value || '').trim().toLowerCase();
    return unitsForActiveFolder()
      .filter((unit) => !query || deriveTitle(unit).toLowerCase().includes(query))
      .map((unit) => unit.id);
  }`,
`  function visibleUnitIds() {
    const query = ($('#searchInput')?.value || '').trim().toLowerCase();
    if (query) return sortedUnits().filter((unit) => deriveTitle(unit).toLowerCase().includes(query)).map((unit) => unit.id);
    return unitsForActiveFolder().map((unit) => unit.id);
  }`,
    'visibleUnitIds');

  // 4) 归纳夹行右侧「打开 →」删除：1.41 改为长按删除，不再渲染行内删除按钮
  html = replaceOnce(html,
    '          <span class="folder-row-arrow"><span>打开</span><svg class="icon"><use href="#i-arrow-right"></use></svg></span>',
    '',
    'folder-row-arrow-removed');

  // 4.1) 1.41 子归纳夹包裹为方块栅格；知识点列表仍在其后单独排版
  html = replaceOnce(html,
    '      parts.push(folderHtml);',
    "      parts.push('<div class=\"m-folder-grid\">' + folderHtml + '</div>');",
    'folder-grid-wrap');

  // 5) 搜索结果里知识点行显示所属归纳夹路径
  html = replaceOnce(html,
    '            <span class="unit-sub"><span>${escapeHtml(unitItemSummary(unit))}</span><span>·</span><span>${escapeHtml(scheduleText(unit))}</span></span>',
    '            <span class="unit-sub">${query \u0026\u0026 folder ? `<span class="m-search-path"><svg class="icon"><use href="#i-folder"></use></svg>${escapeHtml(folderPath(unit.folderId).map((p) => p.name).join(\' / \'))}</span><span>·</span>` : \'\'}<span>${escapeHtml(unitItemSummary(unit))}</span><span>·</span><span>${escapeHtml(scheduleText(unit))}</span></span>',
    'unit-sub-path');

  html = replaceOnce(html,
    "      if (!activeFolderId) parts.push('<div class=\"list-section-label list-section-muted\">未归类知识点 · 可在编辑区归入归纳夹</div>');",
    "      if (query) parts.push('<div class=\"list-section-label list-section-muted\">全库匹配的知识点 · 不限当前归纳夹</div>');\n      else if (!activeFolderId) parts.push('<div class=\"list-section-label list-section-muted\">未归类知识点 · 可在编辑区归入归纳夹</div>');",
    'search-unit-label');

  html = replaceOnce(html,
    "query ? '没有找到匹配的知识点。<br>换一个关键词试试。'",
    "query ? '没有找到匹配的知识点或归纳夹。<br>换一个关键词试试。'",
    'search-empty-text');

  // 6) 点搜索结果里的归纳夹 / 面包屑：先清空搜索框再下钻
  html = replaceOnce(html,
`        if (multiSelect) {
          toggleSelectFolder(folderId);
        } else {
          commitCurrentUnit({ silent: true });
          activeFolderId = folderId;`,
`        if (multiSelect) {
          toggleSelectFolder(folderId);
        } else {
          const si = $('#searchInput'); if (si && si.value) si.value = '';
          commitCurrentUnit({ silent: true });
          activeFolderId = folderId;`,
    'folder-click-clear-search');

  html = replaceOnce(html,
`          if (multiSelect) toggleSelectFolder(folderId);
          else {
            commitCurrentUnit({ silent: true });
            activeFolderId = folderId;`,
`          if (multiSelect) toggleSelectFolder(folderId);
          else {
            const si = $('#searchInput'); if (si && si.value) si.value = '';
            commitCurrentUnit({ silent: true });
            activeFolderId = folderId;`,
    'folder-keydown-clear-search');

  html = replaceOnce(html,
`  function navigateFolder(nextFolderId) {
    const normalized = nextFolderId || null;
    if (normalized && !getFolder(normalized)) return;
    commitCurrentUnit({ silent: true });`,
`  function navigateFolder(nextFolderId) {
    const normalized = nextFolderId || null;
    if (normalized && !getFolder(normalized)) return;
    const si = $('#searchInput'); if (si && si.value) si.value = '';
    commitCurrentUnit({ silent: true });
    if (typeof purgeDraftUnits === 'function') purgeDraftUnits(null);`,
    'navigateFolder');

  // 7) 空知识点草稿：createUnit 打 draft 标记；commit 有内容后摘掉标记；离开时清理空草稿
  //    编辑页自带的垃圾桶删除空草稿时：不弹确认、不进回收站，直接清除
  html = replaceOnce(html,
`  async function deleteActiveUnit() {
    const unit = getUnit(activeUnitId);
    if (!unit) return;
    const ok = await confirmDialog({`,
`  async function deleteActiveUnit() {
    const unit = getUnit(activeUnitId);
    if (!unit) return;
    if (unit.draft && typeof draftUnitIsEmpty === 'function' && draftUnitIsEmpty(unit)) {
      if (typeof purgeDraftUnits === 'function') purgeDraftUnits(null);
      return;
    }
    const ok = await confirmDialog({`,
    'deleteActiveUnit-draft');

  html = replaceOnce(html,
`      lastResult: null,
      blankStats: {}
    };
    state.units.push(unit);`,
`      lastResult: null,
      blankStats: {},
      draft: true
    };
    if (typeof purgeDraftUnits === 'function') purgeDraftUnits(null);
    state.units.push(unit);`,
    'createUnit-draft');

  html = replaceOnce(html,
`    unit.title = title;
    unit.html = html;
    unit.blankStats = stats;`,
`    unit.title = title;
    unit.html = html;
    unit.blankStats = stats;
    if (unit.draft) {
      const plainDraft = String(html || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;|&#160;/g, ' ').trim();
      if (title || plainDraft || /<img|<table|<canvas|<svg|data-cloze|data-flip|data-image|board/i.test(String(html || ''))) delete unit.draft;
    }`,
    'commitCurrentUnit-draft');

  html = replaceOnce(html,
`  function selectUnit(id) {
    disarmQuickDelete();
    if (id === activeUnitId) return;
    if (id !== null) commitCurrentUnit({ silent: true });
    if (id !== null && !getUnit(id)) return;`,
`  function selectUnit(id) {
    disarmQuickDelete();
    if (id === activeUnitId) return;
    if (id !== null) commitCurrentUnit({ silent: true });
    if (typeof purgeDraftUnits === 'function') purgeDraftUnits(id);
    if (id !== null && !getUnit(id)) return;`,
    'selectUnit-purge');

  html = replaceOnce(html,
`      commitCurrentUnit({ silent: true });
    }
    currentView = view;`,
`      commitCurrentUnit({ silent: true });
    }
    if (typeof purgeDraftUnits === 'function') purgeDraftUnits(null);
    currentView = view;`,
    'switchView-purge');

  html = replaceOnce(html,
`    state = loadState();
    activeUnitId = sortedUnits()[0]?.id || null;`,
`    state = loadState();
    if (typeof purgeDraftUnits === 'function') purgeDraftUnits(null, { skipRender: true });
    activeUnitId = sortedUnits()[0]?.id || null;`,
    'boot-purge');

  html = replaceOnce(html,
`      blankStats: cleanStats(unit.blankStats)
    };
  }

  function normalizeTrashEntry`,
`      blankStats: cleanStats(unit.blankStats),
      ...(unit.draft === true ? { draft: true } : {})
    };
  }

  function normalizeTrashEntry`,
    'normalizeUnit-draft');

  html = replaceOnce(html,
`      entries.push(entry);
    });`,
`      if (!(unit.draft && typeof draftUnitIsEmpty === 'function' && draftUnitIsEmpty(unit))) entries.push(entry);
    });`,
    'trashUnitsNow-skip-draft');

  // 8) 归纳夹删除按钮的点击委托（必须排在 app 的 [data-folder-row] 判断之前）
  html = replaceOnce(html,
`    $('#unitList').addEventListener('click', (event) => {
      const folderRow = event.target.closest('[data-folder-row]');`,
`    $('#unitList').addEventListener('click', (event) => {
      const folderDelBtn = event.target.closest('[data-folder-del]');
      if (folderDelBtn) {
        event.preventDefault();
        event.stopPropagation();
        armOrDeleteFolder(folderDelBtn.dataset.folderDel, folderDelBtn);
        return;
      }
      const folderRow = event.target.closest('[data-folder-row]');`,
    'unitList-folder-del');

  // 9) 游客不能订阅会员：未登录时 currentMembership 恒为免费版，入口与激活都拦下
  html = replaceOnce(html,
`  function currentMembership() {
    const saved = readMembershipStore()[membershipOwnerKey()] || {};`,
`  function currentMembership() {
    if (!currentLocalUser()) return { tier: 'free', billing: 'monthly', activatedAt: null };
    const saved = readMembershipStore()[membershipOwnerKey()] || {};`,
    'currentMembership-guest');

  html = replaceOnce(html,
`  function openMembershipModal() {
    const root = $('#membershipModalRoot');
    if (!root) return;`,
`  function openMembershipModal() {
    if (!currentLocalUser()) {
      showToast('请先登录 / 注册，登录后才能选择订阅会员', 'info', 3000);
      openAuthModal('login');
      return;
    }
    const root = $('#membershipModalRoot');
    if (!root) return;`,
    'openMembershipModal-guest');

  html = replaceOnce(html,
`  function activateMembership() {
    const plan = getMembershipPlan(membershipSelectedTier);`,
`  function activateMembership() {
    if (!currentLocalUser()) {
      closeMembershipModal();
      showToast('请先登录 / 注册，登录后才能选择订阅会员', 'info', 3000);
      openAuthModal('login');
      return;
    }
    const plan = getMembershipPlan(membershipSelectedTier);`,
    'activateMembership-guest');

  // 9.0) 1.42：移动端新建知识点后不抢在转场动画中聚焦标题（由 mobile.js 在转场结束后再聚焦）
  html = replaceOnce(html,
    "    window.setTimeout(() => $('#titleInput')?.focus(), 80);",
    "    if (!window.matchMedia('(max-width: 820px)').matches) window.setTimeout(() => $('#titleInput')?.focus(), 80);",
    'createUnit-mobile-focus');

  // 9.1) 1.42：移动端键盘弹出会触发 resize/scroll，不得因此关闭抽背处编辑弹窗（否则键盘瞬间收起）
  html = replaceOnce(html,
`    window.addEventListener('resize', () => {
      closeColorPopover();
      closeClozePopover();
    });
    window.addEventListener('scroll', () => {
      closeColorPopover();
      closeClozePopover();
    }, { passive: true });`,
`    window.addEventListener('resize', () => {
      closeColorPopover();
      if (!window.matchMedia('(max-width: 820px)').matches) closeClozePopover();
    });
    window.addEventListener('scroll', () => {
      closeColorPopover();
      if (!window.matchMedia('(max-width: 820px)').matches) closeClozePopover();
    }, { passive: true });`,
    'mobile-popover-keep');

  // 9.2) 1.42：单击当前主 tab 不刷新（由移动端双击逻辑接管刷新）
  html = replaceOnce(html,
`    if (view === currentView && !options.force) {
      if (view === 'review') renderReviewView();
      if (view === 'stats') renderStats();
      if (view === 'settings') renderSettings();
      if (view === 'profile') renderProfile();
      return;
    }`,
`    if (view === currentView && !options.force) {
      /* 1.42：同视图单击不刷新；移动端快速双击才刷新当前视图 */
      return;
    }`,
    'same-view-no-single-refresh');

  // 10) 注入 1.37 / 1.38 / 1.39 / 1.40 钩子（在 boot() 之前，仍在同一个 IIFE 内，能直接访问闭包里的 state / 函数）
  html = replaceOnce(html,
    '\n  boot();\n})();\n</script>',
    '\n' + HOOK_137 + '\n' + HOOK_138 + '\n' + HOOK_139 + '\n' + HOOK_141 + '\n' + HOOK_142 + '\n  boot();\n})();\n</script>',
    'hook-137-138');

  // 11) 1.38 翻面支持跨行选区：仅取消 isFlip 的多行拦截，选区含已有挖空/翻面仍在前面拒绝
  html = replaceOnce(html,
    '    if (selectionLooksMultiline(range, fragment)) {',
    '    if (!isFlip && selectionLooksMultiline(range, fragment)) {',
    'flip-multiline-guard');

  html = replaceOnce(html,
`    const selected = range.toString();
    const answer = selected.trim();`,
`    const selected = isFlip && typeof selectionTextForFlip === 'function'
      ? selectionTextForFlip(range, fragment)
      : range.toString();
    const answer = selected.replace(/\\r/g, '').replace(/[ \\t]+\\n/g, '\\n').replace(/\\n{3,}/g, '\\n\\n').trim();`,
    'flip-multiline-text');

  // 跨行翻面后，清掉被删空的相邻段落，避免多出空行
  html = replaceOnce(html,
`      range.insertNode(chip);
    } catch (e) {`,
`      range.insertNode(chip);
      if (isFlip) {
        try {
          [chip.previousElementSibling, chip.nextElementSibling].forEach((el) => {
            if (el && /^(P|DIV|LI)$/.test(el.tagName) && !el.textContent.trim() && !el.querySelector('[data-cloze],[data-flip],img,table,br')) el.remove();
          });
        } catch (e) {}
      }
    } catch (e) {`,
    'flip-multiline-cleanup');

  // 11.5) 1.45：sanitizeHtml 保留抽背处富文本答案属性（renderChipInner 会再次严格白名单清洗）
  html = replaceOnce(html,
    "if (tag === 'span' && (name === 'data-cloze' || name === 'data-flip' || name === 'data-flip-kind' || name === 'data-id' || name === 'data-answer' || name === 'data-board-id' || name === 'data-image-src')) {",
    "if (tag === 'span' && (name === 'data-cloze' || name === 'data-flip' || name === 'data-flip-kind' || name === 'data-id' || name === 'data-answer' || name === 'data-answer-html' || name === 'data-board-id' || name === 'data-image-src')) {",
    'answer-html-attr');

  // 12) 1.44 行为改造钩子（读取 src/hook144.js，在主 IIFE 的 boot() 之前注入）
  //     冷启动开机图「夜航」以 JPEG data URI 内嵌进单文件 index.html，避免新增外链与 iOS 壳缺文件
  const hook144Path = path.join(ROOT, 'src', 'hook144.js');
  if (fs.existsSync(hook144Path)) {
    const splashPath = path.join(ROOT, 'src', 'splash-night.b64.txt');
    must(fs.existsSync(splashPath), '找不到开机图 src/splash-night.b64.txt');
    const splashB64 = fs.readFileSync(splashPath, 'utf8').replace(/\s+/g, '');
    must(/^\/9j\//.test(splashB64) && splashB64.length > 100000, '开机图 base64 内容异常');
    const splashDataUri = 'data:image/jpeg;base64,' + splashB64;
    let hook144 = fs.readFileSync(hook144Path, 'utf8');
    must(hook144.includes('__YB_SPLASH_SRC__'), 'hook144.js 缺少开机图占位符 __YB_SPLASH_SRC__');
    hook144 = hook144.replace('__YB_SPLASH_SRC__', splashDataUri);
    html = replaceOnce(html,
      '\n  boot();\n})();\n</script>',
      '\n' + hook144 + '\n  boot();\n})();\n</script>',
      'hook-144');
  }
  // 13) 1.45 行为改造钩子（插在 hook144 之后、boot() 之前，同一 IIFE 内）
  const hook145Path = path.join(ROOT, 'src', 'hook145.js');
  if (fs.existsSync(hook145Path)) {
    let hook145 = fs.readFileSync(hook145Path, 'utf8');
    html = replaceOnce(html,
      '\n  boot();\n})();\n</script>',
      '\n' + hook145 + '\n  boot();\n})();\n</script>',
      'hook-145');
  }
  return html;
}

async function main() {
  let css = fs.readFileSync(path.join(ROOT, 'src', 'mobile.css'), 'utf8');
  const themePath = path.join(ROOT, 'src', 'theme143.css');
  if (fs.existsSync(themePath)) css += '\n' + fs.readFileSync(themePath, 'utf8');
  const theme144Path = path.join(ROOT, 'src', 'theme144.css');
  if (fs.existsSync(theme144Path)) css += '\n' + fs.readFileSync(theme144Path, 'utf8');
  const theme145Path = path.join(ROOT, 'src', 'theme145.css');
  if (fs.existsSync(theme145Path)) css += '\n' + fs.readFileSync(theme145Path, 'utf8');
  let js = fs.readFileSync(path.join(ROOT, 'src', 'mobile.js'), 'utf8');
  const jsThemePath = path.join(ROOT, 'src', 'theme143.js');
  if (fs.existsSync(jsThemePath)) js += '\n' + fs.readFileSync(jsThemePath, 'utf8');
  const jsTheme144Path = path.join(ROOT, 'src', 'theme144.js');
  if (fs.existsSync(jsTheme144Path)) js += '\n' + fs.readFileSync(jsTheme144Path, 'utf8');
  const jsTheme145Path = path.join(ROOT, 'src', 'theme145.js');
  if (fs.existsSync(jsTheme145Path)) js += '\n' + fs.readFileSync(jsTheme145Path, 'utf8');

  console.log('抓取源码 ' + SRC);
  let raw = await get(SRC);
  console.log('原始大小 ' + raw.length);

  // 先去掉平台编辑器注入的调试属性，否则标签匹配不上
  raw = raw.replace(/ data-inspector-id="[^"]*"/g, '');

  // 线上链接外面套了一层预览宿主（base、统计脚本、悬浮工具条），把内嵌的应用文档整段取出来
  const start = raw.indexOf('<meta charset="UTF-8">');
  const end = raw.lastIndexOf('</html>');
  must(start > 0 && end > start + 300000, '未能从宿主页面中定位应用文档 start=' + start + ' end=' + end);
  let html = '<!DOCTYPE html>\n<html lang="zh-CN">\n<head>\n' + raw.slice(start, end) + '</html>';
  console.log('剥离宿主后 ' + html.length + ' 字符');

  // 1~10. 移动端定点改写（视口、搜索、草稿、删夹、转移钩子、游客会员门禁）
  html = patchMobile(html);

  // 2. 线上字体改为非阻塞（用模板字符串避开嵌套引号）
  html = html.replace(
    /<link rel="stylesheet" href="https:\/\/miaoda\.feishu\.cn\/fonts\/css2[^"]*">/,
    (m) => m.replace('<link rel="stylesheet"', `<link rel="stylesheet" media="print" onload="this.media='all'"`)
  );

  // 3. 头部：CSP + manifest + 图标
  const head = `
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://miaoda.feishu.cn https://*.feishucdn.com; img-src 'self' data: blob:; font-src 'self' data: https://miaoda.feishu.cn https://*.feishucdn.com; connect-src 'self'; media-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'none'">
<link rel="manifest" href="manifest.webmanifest">
<meta name="theme-color" content="#FBF6E8">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
<meta name="apple-mobile-web-app-title" content="医背">
<link rel="apple-touch-icon" href="icon-192.png">
`;
  must(html.includes('</head>'), '找不到 </head>');
  html = html.replace('</head>', head + '<style id="yibei-mobile-adapt">\n' + css + '\n</style>\n</head>');

  // 3.5 版本号 / 标题 / AI 必读声明（1.37 移动端）
  html = injectBrief(html);

  // 4. 行为补丁
  must(html.includes('</body>'), '找不到 </body>');
  html = html.replace('</body>', '<script id="yibei-mobile-patch">\n' + js + '\n</script>\n</body>');

  fs.writeFileSync(path.join(ROOT, 'index.html'), html, 'utf8');
  console.log('生成 index.html ' + html.length + ' 字符');

  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.webmanifest'), 'utf8'));
  console.log('manifest: ' + manifest.name + ' / icons=' + manifest.icons.length);
}

if (require.main === module) {
  main().catch((e) => {
    console.error(e && e.stack || e);
    process.exit(1);
  });
}

module.exports = { get, must, injectBrief, patchMobile };
