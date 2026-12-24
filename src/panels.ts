import { stationDial } from './radio'
import { hasBackup, diskMode } from './storage'
import { icon, mark } from './icons'
import { wordmark } from './wordmark'
import { Game, notes } from './game'
import { count, items, plans, recipes, rotten, usable, type Cost } from './items'
import { day, format, list, settings, type World } from './world'
import type { Stack } from './shared'
import { esc, shownHealth, tile } from './hud'
import { sites, biome } from './land'

export const btn = (action: string, label: string, s = '', symbol = '') =>
  `<button data-act="${action}" class="${s}">${symbol ? icon(symbol) : ''}${label}</button>`
function panel(label: string, title: string, body: string, cls = '') {
  return `<section class="panel ${cls}"><header><div><small>${label}</small><h2>${title}</h2></div>${btn('back', '返回　Esc', 'back', 'close')}</header>${body}</section>`
}
export function menu(page: string) {
  const worlds = list()
  if (page === 'cover')
    return `<div class="cover">${mark}<h1>荒野余生</h1><div class="roman">WILD REMAINS</div>${btn('menu', '进入主菜单', 'primary', 'play')}</div>`
  return `<div class="home">
 <div class="wordmark"><div class="crest" aria-hidden="true">${mark}</div>${wordmark}</div>
 <nav>${worlds.length ? btn('continue', '继续游戏', 'primary', 'play') : ''}
 ${btn('new', '创建新世界', worlds.length ? '' : 'primary', 'plus')}
 ${!worlds.length ? '<button disabled>' + icon('play') + '继续游戏</button>' : ''}
 ${btn('saves', '存档管理', '', 'save') + btn('settings', '游戏设置', '', 'gear') + btn('help', '操作说明', '', 'book') + btn('cover', '返回启动页', '', 'exit')}</nav>
 </div><footer><span>孤岛生存　/　单人模式　v0.1.0</span><span>${worlds.length ? '最近游玩　·　' + esc(worlds[0].name) + '　/　第 ' + day(worlds[0].t) + ' 天' : '南岸　·　晨潮'}</span></footer>`
}
export const pause = (w: World, embedded: boolean) =>
  panel(
    '第 ' + day(w.t) + ' 天　 /　' + format(w.t),
    esc(w.name),
    `<nav>${btn('resume', '继续游戏', 'primary', 'play') + (embedded ? btn('unstick', '移出卡住的构件', '', 'play') : '') + btn('save', '手动保存', '', 'save') + btn('settings', '游戏设置', '', 'gear') + btn('help', '操作说明', '', 'book') + btn('export', '导出当前存档', '', 'pack') + btn('leave', '保存并返回主菜单', '', 'exit')}</nav>`,
    'narrow'
  )
export function newWorld() {
  return panel(
    '漂流者手记　/　开篇',
    '创建新世界',
    `<form id="create">
 <label>世界名称<input id="name" maxlength="22" required value="潮汐岛"></label>
 <label>地图种子<input id="seed" type="number" step="1" min="1" max="2147483646" required value="${Math.floor(Math.random() * 999999 + 1)}"></label>
 <p>你在南岸醒来，身边只剩一点食物和水。收集脚边的树枝与石块，赶在夜色降临前找到住处。</p>
 <button class="primary wide" type="submit">${icon('compass')}踏上岛屿</button></form>`,
    'narrow'
  )
}
export function rename(w: World) {
  return panel(
    '存档管理　/　第 ' + day(w.t) + ' 天　·　种子 ' + w.seed,
    '更改世界名称',
    `<form id="rename"><label>世界名称<input id="world-title" maxlength="32" required autocomplete="off" value="${esc(w.name)}"></label>
    <p>只修改本机这份存档的名称，已有进度和上一次备份都会保留。</p>
    <button class="primary wide" type="submit">${icon('save')}保存名称</button></form>`,
    'narrow'
  )
}
export function archives(confirm: string) {
  const worlds = list()
  return panel(
    '本机存档　/　' + worlds.length + ' 个世界　·　' + diskMode(),
    '存档管理',
    `<div class="scroll">
 ${
   worlds
     .map(
       (
         w
       ) => `<div class="line archive"><div><h3>${esc(w.name)}</h3>第 ${day(w.t)} 天 · ${format(w.t)}　种子 ${w.seed}<time>${new Date(w.date).toLocaleString('zh-CN')}</time></div>
 ${w.id === confirm ? btn('erase:' + w.id, '确认删除', 'danger') + btn('saves', '取消') : btn('load:' + w.id, '进入', 'primary') + btn('rename:' + w.id, '改名') + btn('backup:' + w.id, '导出') + (hasBackup(w.id) ? btn('restore:' + w.id, '恢复上次') : '') + btn('del:' + w.id, '删除', 'danger')}</div>`
     )
     .join('') || '<p>暂无本地世界。创建新世界，或从备份恢复旅程。</p>'
 }</div>
 <div class="line">${btn('import', '导入存档', '', 'save')}<input type="file" id="file" accept=".json" hidden><span>导入和恢复均另存为新世界</span></div>`
  )
}
export function options() {
  let s = ''
  const labels: Record<string, string> = {
    quality: '画面质量',
    shadow: '阴影质量',
    distance: '渲染距离 / 米',
    fov: '视野 / 度',
    sens: '鼠标灵敏度',
    volume: '音量',
    minutes: '每天的现实分钟数',
    bob: '视角晃动',
    lens: '电影调色与薄雾（均衡以上）',
    fps: '显示帧率',
  }
  const range: Record<string, number[]> = {
    distance: [120, 500, 20],
    fov: [55, 100, 1],
    sens: [0.2, 3, 0.05],
    volume: [0, 1, 0.01],
    minutes: [5, 120, 5],
  }
  for (const [k, name] of Object.entries(labels)) {
    let x = settings[k as keyof typeof settings],
      a = range[k]
    let input =
      typeof x === 'boolean'
        ? `<input data-opt="${k}" type="checkbox" ${x ? 'checked' : ''}>`
        : a
          ? `<input data-opt="${k}" type="range" min="${a[0]}" max="${a[1]}" step="${a[2]}" value="${x}"><output>${x}</output>`
          : `<select data-opt="${k}">${[k === 'shadow' ? '关闭' : '流畅', '均衡', '精细'].map((v, i) => '<option value="' + i + '" ' + (i === x ? 'selected' : '') + '>' + v + '</option>').join('')}</select>`
    if (k === 'fps')
      s +=
        '<label class="option">帧率上限<select data-opt="frameLimit">' +
        [0, 30, 60, 90, 120]
          .map(
            (v) =>
              '<option value="' +
              v +
              '" ' +
              (settings.frameLimit === v ? 'selected' : '') +
              '>' +
              (v ? v + ' 帧 / 秒' : '跟随显示器') +
              '</option>'
          )
          .join('') +
        '</select></label>'
    s += `<label class="option">${name}${input}</label>`
  }
  return panel(
    '偏好　/　自动记忆',
    '游戏设置',
    `<div class="scroll">${s}</div><div class="line">${btn('fullscreen', document.fullscreenElement ? '退出全屏' : '切换全屏') + btn('reset', '恢复默认') + btn('back', '完成', 'primary')}</div>`,
    'options'
  )
}
export const help = () =>
  panel(
    '生存指南　/　键鼠',
    '操作说明',
    `<div class="scroll help">
<h3>在海岸醒来</h3>
<p>若浏览器拒绝锁定鼠标，按住左键拖动可转向，单击使用物品，方向键也可转向。低头对准树枝和石头，按 E 拾取。按 Tab 制作石斧。新物品优先进入快捷栏，选中斧头后对树干按住左键。野草能提供纤维，石镐能开采岩石。</p>
<div class="pairs">${['W A S D|移动', '鼠标 / 方向键|观察方向', 'Shift / 空格|冲刺 / 跳跃、上浮', 'Ctrl / C|蹲伏、下潜', 'E|采集、开门、饮水、使用', '左键|工具、进食、钓鱼', 'Tab|背包与制作', '1 – 9 / 滚轮|选择物品', 'B / R|建造 / 旋转', '右键|放置或交互', 'X / G|管理构件 / 给火添柴', 'M / F|地图与手记 / 火把', 'H|开关引导', 'F2|下载无界面风景照', 'Esc|收起预览、暂停、返回'].map((t) => '<div><b>' + t.replace('|', '</b>') + '</div>').join('')}</div>
<h3>搭建营地</h3><p>在平地铺地基，站到上面，瞄准边缘搭墙和木门。对准墙壁上半部盖屋顶。右键连续放置，左键收起。按 X 修理或拆除瞄准的构件。屋顶完好度低于 25% 会漏雨。</p>
<p>二层需要两格相邻地基。在第一格建墙，对准墙上部放木地板。在另一格中心放楼梯，按 R 将高端转向二层地板，上楼后再建墙和屋顶。</p>
<h3>制作与钓鱼</h3><p>按 Tab 打开行囊。右键配方可追踪材料，按住 Shift 点击最多制作五次。按住 Shift 点击储物格可以快速转移。装备钓竿后面向水域，左键抛竿，等浮漂下沉后再按左键收线。</p>
<h3>遇到野兽</h3><p>灰狼和野猪会主动攻击。预警出现时可退开，或用斧头左击打断。命中的动物会短暂泛红、向后退，斧头消耗耐久。受伤时画面会标明原因和生命损失。</p>
<h3>失温</h3><p>体温低于 33°C 会掉血。上岸后按 F 点燃火把，换工具也能取暖。潜水会熄灭火把。暴雨和高山上，优先找屋檐、篝火或保暖衣。</p>
<h3>过夜与远行</h3><p>靠近篝火按 E 烹饪。在床边按 E 休息并设置重生点。向西北走到河边饮水，拿水壶左键装水。农田需播种和浇水。按 M 查看地图，点击设置路标，六处遗迹藏有手记和失联中继台的线索。</p></div>`
  )
export function info(s: Stack, t: number) {
  const it = items[s.id]
  const bonus = [it.food && '饱食 +' + it.food, it.drink && '水分 +' + it.drink, it.hp && '生命 +' + it.hp]
    .filter(Boolean)
    .join('　')
  const description = rotten(s, t) ? '<span class="bad">已腐败，食用会中毒。</span>' : it.desc
  const life = it.life && !rotten(s, t) ? '　剩余 ' + Math.ceil(it.life - t + s.born!) + ' 小时' : ''
  return `<strong>${it.name} ×${s.n}</strong>　${description}${s.d ? '　耐久 ' + Math.ceil(s.d) + ' / ' + it.d : ''}${life}${bonus ? '<br>' + bonus : ''}`
}
function cost(c: Cost, w: World) {
  return Object.entries(c)
    .map(([id, n]) => {
      const available = usable(w.bag, id, w.t)
      return `<span class="${available < n ? 'bad' : ''}">${items[id].name} ${available}/${n}</span>`
    })
    .join('　')
}
export const categories: Record<string, string> = {
  all: '全部',
  ready: '可制',
  tools: '工具',
  life: '补给',
  station: '设施',
}
export function inventory(g: Game, chest: boolean, chosen: string, category = 'all') {
  const w = g.w,
    b = w.bag,
    p = w.p,
    at = g.stations()
  const pick = chosen
    ? chosen.startsWith('b')
      ? b[+chosen.slice(1)]
      : g.focus?.items?.[+chosen.slice(1)]
    : null
  const a = chest
    ? `<h3>${g.focus!.kind === 'cache' ? '遗留物资' : '储物箱'}</h3><div class="grid box">${g.focus!.items!.map((s, i) => tile(s, i, w, 'c' + i, 'c' + i === chosen)).join('')}</div>
 <p>拖拽物品与行囊交换，按住 Shift 点击快速转移。</p>${btn('transfer', '转移选中物品')}${btn('takeall', '全部取出')}`
    : `<h3>物品制作 <small>　右键配方可追踪材料</small></h3>
 <div class="filters">${Object.entries(categories)
   .map(([k, v]) => btn('filter:' + k, v, k === category ? 'active' : ''))
   .join('')}</div>
 <div class="recipes scroll">${
   recipes
     .map((r, i) => {
       const near = !r.at || at.has(r.at),
         ready =
           near &&
           (!r.tool || count(b, r.tool)) &&
           Object.entries(r.c).every(([id, n]) => usable(b, id, w.t) >= n)
       const v = items[r.out]
       if (
         (category === 'ready' && !ready) ||
         (category === 'life' && !v.food && !v.hp && !['coat', 'bottle', 'torch', 'rod'].includes(r.out)) ||
         (category === 'tools' && !v.d) ||
         (category === 'station' && !r.at)
       )
         return ''
       return `<button class="recipe ${ready ? 'ready' : ''} ${w.pinned === i ? 'pinned' : ''}" data-act="craft:${i}" title="${v.desc}　Shift 连制 · 右键追踪">${icon(v.icon)}<div><b>${w.pinned === i ? '◆ ' : ''}${v.name} ${r.n > 1 ? '×' + r.n : ''}</b> ${r.at ? '<small class="' + (!near ? 'bad' : '') + '">' + plans[r.at].name + '</small>' : ''}${r.tool ? '<small class="' + (!count(b, r.tool) ? 'bad' : '') + '">需木工锯</small>' : ''}<br>${cost(r.c, w)}</div><strong>${ready ? '制作' : !near ? '需靠近' : '缺少'}</strong></button>`
     })
     .join('') || '<p>还没有可制作的物品。先收集树枝、纤维和石块，或靠近制作设施。</p>'
 }</div>`
  return panel(
    '个人物资　/　' + b.filter(Boolean).length + ' · 45',
    '行囊与制作',
    `<div class="split">
 <div><h3>快捷栏与行囊 ${btn('sort', '自动整理', 'tiny')}</h3><div class="grid">${b.map((s, i) => tile(s, i, w, 'b' + i, 'b' + i === chosen)).join('')}</div>
 <div class="detail">${pick ? info(pick, w.t) : '拖拽交换　·　右键拆分一半　·　点击查看详情'}</div><div class="actions">${btn('eat', '使用') + btn('split', '拆分') + btn('drop', '丢弃') + btn('build', '建造　B')}</div>
 <p>健康 ${shownHealth(p.health)}　 饱食 ${Math.ceil(p.food)}　 水分 ${Math.ceil(p.drink)}　 体力 ${Math.ceil(p.energy)}<br>体温 ${p.temp.toFixed(1)} °C　 疲劳 ${Math.round(p.fatigue)}%　 湿度 ${Math.round(p.wet)}%　 氧气 ${Math.round(p.oxygen)}%</p></div>
 <aside>${a}</aside></div>`,
    'large'
  )
}
export function building(g: Game) {
  return panel(
    '营地　/　建材将在放置时扣除',
    '自由建造',
    `<div class="build scroll">${Object.entries(plans)
      .map(
        ([key, p]) =>
          `<button class="recipe" data-act="plan:${key}">${icon(p.icon)}<div><b>${p.name}</b><br>${cost(p.c, g.w)}<br><span>${p.tip}</span></div></button>`
      )
      .join('')}</div>
 <p>绿色可放置　·　右键确认　·　R 旋转　·　Esc 收起　·　X 修理或拆除</p>`,
    'large'
  )
}
export const mapPanel = (w: World) =>
  panel(
    '岛屿测绘　/　种子 ' + w.seed,
    '海岛地图',
    `<div class="atlas"><div class="chart">
 <canvas id="atlas" aria-label="岛屿地形和营地位置"></canvas>
 <div class="chart-tools"><button id="map-in" aria-label="放大">＋</button><span id="scale"></span><button id="map-out" aria-label="缩小">−</button>
 <button id="map-me">${icon('compass')} 我的位置</button><button id="map-all">全岛</button></div></div>
 <aside><small>所在区域　/　海拔 ${Math.round(w.p.y)} 米</small><h3>${biome(w.p.x, w.p.z)}<span class="coords">${Math.round(w.p.x)}，${Math.round(w.p.z)}</span></h3>
 <div class="waybox"><div id="where"></div>
 <div class="route">${w.home ? '<button id="map-home">回营地</button>' : ''}${w.grave ? '<button id="map-lost">找回物资</button>' : ''}<button id="map-relay">标记电台</button><button id="map-reset">清除</button></div>
 <span>滚轮缩放 · 拖动地图 · 右键清除</span></div>
 <h3>${w.signal ? '已发出求救信号' : '北峰中继台'}</h3>
 <p>${w.signal ? '海峡已收到呼叫。你仍可继续探索和建造。' : w.repaired ? '电台已通电。回到北峰调谐并发出求救信号。' : '可选任务 · 搜寻遗迹中的零件，前往北峰修复电台。<br>' + cost({ part: 1, battery: 1, wire: 2 }, w)}</p>
 <h3>手记　${w.notes.length} / 6 <small>　已探索 ${w.visited.length} 处</small></h3>
 ${w.notes.map((id) => btn('note:' + id, sites.find((s) => 'note-' + s.kind === id)?.name || '手记', 'tiny', 'book')).join('') || '<p>桌面上摊开的旧手记能提供线索。站近些，瞄准它按 E 阅读。</p>'}
 </aside></div>`,
    'large'
  )
export function dialogue(page: string, g: Game, note: string) {
  const q = g.focus
  switch (page) {
    case 'saveFailed':
      return panel(
        '存储空间不足或已禁用',
        '未能保存进度',
        `<p>先将当前世界导出为文件，之后可在存档管理中导入。若直接离开，上次成功保存后的进度将丢失。</p>${btn('export', '导出当前世界', 'primary') + btn('leave', '重试保存并离开') + btn('discard', '放弃未保存的进度', 'danger')}`,
        'narrow'
      )
    case 'sleep':
      return panel(
        '庇护所',
        '休息到清晨',
        `<p>睡到下一个 07:00，恢复疲劳与部分健康。时间会继续流逝，火堆会消耗燃料。此床将成为你的重生点。</p>${btn('sleepNow', '入睡并保存', 'primary', 'moon')}`,
        'narrow'
      )
    case 'manage':
      return panel(
        '营地维护',
        plans[q!.kind].name,
        `<p>完好度 ${Math.floor(q!.hp)}%。修理需 1 木材，拆除返还一半材料，向下取整。</p>${btn('repair', '修理', 'primary') + btn('dismantle', '拆除构件', 'danger')}`,
        'narrow'
      )
    case 'radio': {
      const w = g.w,
        fix = w.repaired
      return panel(
        '北峰中继台　/　' + (fix ? '已通电' : '线路中断'),
        fix ? '搜寻海峡信号' : '修复通信设施',
        fix
          ? `<div class="tune"><div class="ruler"><i id="dial"></i></div><div class="labels"><span>0</span><span>25</span><span>50</span><span>75</span><span>100</span></div>
    <input id="tuner" aria-label="调整接收刻度" type="range" min="0" max="100" value="${w.tuning}">
    <div id="strength"></div><strong id="reading"></strong></div>
    <p>拖动滑块寻找最清晰的信号。强度达到 87% 时可以发报。${w.notes.includes('note-radio') ? '守台人把刻度 ' + stationDial(w) + ' 圈了起来。' : ''}</p>${btn('transmit', '继续调谐', 'primary')}`
          : `<p>风吹得天线轻响。主机还在，只剩调谐器的空槽、断开的铜线和一块漏液的电池。</p><p>${cost({ part: 1, battery: 1, wire: 2 }, w)}</p>
    <p>物资可从遗迹中搜集，或在工作台加工。装好零件后可以随时回来调谐。</p>${btn('install', '安装零件并通电', 'primary', 'radio')}`,
        'narrow'
      )
    }
    case 'note':
      return panel(
        '海上失踪者　/　' + g.w.notes.length + ' 篇',
        sites.find((s) => 'note-' + s.kind === (note || q?.id))?.name || '旧手记',
        `<p class="note">${notes[note || q!.id]}${(note || q!.id) === 'note-radio' ? '<br><br>纸边圈出了一串数字　' + stationDial(g.w) : ''}</p>`,
        'narrow'
      )
    case 'dead':
      return `<section class="panel narrow"><small>第 ${day(g.w.t)} 天</small><h2>你失去了意识</h2>${g.lethalCause ? '<p class="note">致命伤害　·　' + esc(g.lethalCause) + '</p>' : ''}<p>${g.w.bag.some(Boolean) ? '行囊里的物资遗落在原地，可根据地图标记找回。' : '行囊为空，没有遗落新的物资。'}再次出发时会从最近登记的床或海滩醒来。</p>${btn('respawn', '重新出发', 'primary')}</section>`
    default:
      return panel(
        '第 ' + day(g.w.signalTime) + ' 天　/　' + format(g.w.signalTime) + '　北峰应答',
        '电台那头传来人声',
        `<p class="note">“这里是海峡巡航队。我们看到了你的坐标。请保持信号。”<br><br>你把最后一页手记摊在风里。海岸亮起了一点微光。</p><p>求救信号已经发出，岛屿将继续保留。</p>${btn('resume', '继续在岛上生活', 'primary')}`,
        'narrow'
      )
  }
}
