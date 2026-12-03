/* 分析图底图本地版 · 风格配置
 * 每套风格用「调色板 + 高德自定义样式 JSON」实现，使用你自己的 Key 即可生效，
 * 不依赖规划云账号下的样式 ID（那些 ID 在别的 Key 下无权加载，会导致切换无变化）。
 * 缩略图与配色灵感来自 guihuayun.com/maps 公开页面。
 */
(function (global) {
  'use strict';

  // [sid, 名称, 分组, 标签, 卡片背景色, 调色板]
  // 调色板顺序: bg 背景/陆地, road 道路, building 建筑, water 水系, green 绿地, boundary 行政边界
  var STYLES = [
    // ---- 规划云风格（本地化重绘） ----
    ['0',   '灰白肌理', 'custom', '规划云', '#d9ded6', ['#e8ece8','#ffffff','#d5dbd5','#b8d4e0','#d8e6d0','#c2cbc4']],
    ['1',   '米黄纸张', 'custom', '规划云', '#e9e5d8', ['#f0eadb','#fffcf2','#e0d8c4','#bcd6d8','#dce5cc','#d3c9b2']],
    ['2',   '冷灰极简', 'custom', '规划云', '#d6dce0', ['#dfe3e6','#ffffff','#c8ced3','#b7c9d4','#d3dbd9','#b9c3c9']],
    ['3',   '复古暖调', 'custom', '规划云', '#e5e1d6', ['#ece5d5','#fff9ea','#d9cfba','#a9c9cf','#d5ddc3','#cec2a8']],
    ['4',   '深灰肌理', 'custom', '规划云', '#cfd6d2', ['#c8ced2','#e8ecee','#aeb6bc','#9fb7c4','#bfc9c2','#a3adb3']],
    ['7',   '低饱和绿', 'custom', '规划云', '#e2e6e1', ['#e2e6e3','#fafbf9','#d0d6d2','#bed6dd','#d7e2d4','#c6d0ca']],
    ['10',  '冷蓝灰',   'custom', '规划云', '#dfe3e6', ['#dbe2e8','#f4f8fb','#c5d0d9','#a8c6da','#cfdce0','#bcc9d2']],
    ['11',  '暖灰调',   'custom', '规划云', '#e8e4da', ['#eee8dd','#fdfaf3','#ded4c4','#bad3d6','#dce2cf','#d4c8b8']],
    ['16',  '素描白',   'custom', '规划云', '#d9dde1', ['#f2f2f0','#ffffff','#d8d8d6','#d0dfe4','#e0e6dc','#cfd4d2']],
    ['19',  '深蓝夜景', 'custom', '规划云', '#e3e0d4', ['#1e2d3d','#34485d','#2a3b4d','#142536','#263b3a','#45607a']],
    ['54',  '淡雅灰',   'custom', '规划云', '#d7dbdd', ['#eef0ee','#ffffff','#dfe3e0','#cfe0e6','#e2e9dd','#d3dbd8']],
    ['61',  '宣纸色',   'custom', '规划云', '#d5dbd7', ['#f5f1e6','#fffdf5','#e6dfcc','#c8dcd9','#e4e9d8','#d8cfba']],
    ['87',  '蓝灰规划', 'custom', '规划云', '#dbdfe3', ['#dce4e8','#f6f9fa','#c6d3da','#a6c6d8','#d0dcd8','#b9ccd6']],
    ['88',  '牛皮纸',   'custom', '规划云', '#e6e1d7', ['#eadfc8','#fbf4e2','#d6c7a8','#b5cfcd','#d8dcc0','#c5b694']],
    ['89',  '浅灰底',   'custom', '规划云', '#dedad0', ['#eaecea','#ffffff','#d6d9d6','#c4d8df','#dfe5dc','#cdd3d0']],
    ['99',  '标准绿',   'custom', '规划云', '#dfe3dd', ['#e8efd9','#ffffff','#e0e4dc','#a9d7f2','#d4e6c8','#c3cfb4']],
    ['100', '高对比',   'custom', '规划云', '#d8ddd9', ['#dfe4df','#ffffff','#bcc5bd','#9fc8dc','#c8d9c0','#a9b5ab']],
    ['101', '极夜深蓝', 'custom', '规划云', '#d5dadc', ['#1a2634','#2f4256','#253548','#10202e','#223631','#42596f']],
    ['102', '灰白留白', 'custom', '规划云', '#e4e0d6', ['#f0f2f1','#ffffff','#e2e5e3','#d2e0e6','#e6ebe4','#d5dbd8']],

    // ---- 高德官方配色（本地化重绘） ----
    ['103', '标准',   'official', '原版', '#e8efd9', ['#e8efd9','#ffffff','#e0e4dc','#a9d7f2','#d4e6c8','#c3cfb4']],
    ['104', '幻影黑', 'official', '深色', '#28313b', ['#28313b','#3d4650','#333d47','#18242e','#2b3a38','#4a5663']],
    ['105', '月光银', 'official', '浅色', '#eef1f4', ['#eef1f4','#ffffff','#e2e7eb','#d8e7ef','#e6ece8','#d3dbe1']],
    ['106', '远山黛', 'official', '清雅', '#dfe5e8', ['#dfe5e8','#f8fafb','#d2dade','#b7ccd6','#d8e2de','#c4ced4']],
    ['107', '草色青', 'official', '清新', '#dcebd4', ['#dcebd4','#fffdf3','#d2e0cc','#a7d8d0','#c8e0b8','#b8d2a8']],
    ['108', '雅士灰', 'official', '灰调', '#cfd2d4', ['#cfd2d4','#eef0f1','#c0c6c9','#b9c5cb','#cbd2cc','#b4bcc0']],
    ['109', '涂鸦',   'official', '明快', '#f3df82', ['#f3df82','#fff4cc','#ecd18a','#6fb8d3','#e8d98a','#d6b95e']],
    ['110', '马卡龙', 'official', '柔和', '#f5ddd8', ['#f5ddd8','#fff8e8','#eed6d2','#b7dce2','#e8dfd4','#dfc4bc']],
    ['111', '靛青蓝', 'official', '蓝调', '#c6d7df', ['#c6d7df','#eaf3f6','#b8ccd6','#79abc4','#bed6d6','#a3bcc9']],
    ['112', '极夜蓝', 'official', '深蓝', '#173247', ['#173247','#294b62','#203c50','#0c405a','#1c3e42','#3a5a70']],
    ['113', '酱籽',   'official', '酒红', '#3d2930', ['#3d2930','#60434b','#4a323a','#2b3545','#3a3038','#6b4a55']],

    // ---- 新增推荐配色（本地滤镜实现，切换必定可见） ----
    ['c1', '墨绿山水', 'custom', '推荐', '#cfe0d2', ['#dce8dc','#ffffff','#c8d8ca','#a8c8cc','#bcd8bf','#b0c4b6']],
    ['c2', '暖橙夕阳', 'custom', '推荐', '#f0dcc4', ['#f2e2cc','#fff6e8','#e6d0b4','#c8dccf','#e8dcc0','#d8bfa0']],
    ['c3', '青蓝科技', 'custom', '推荐', '#cfe0e8', ['#d8e8ee','#f4fafb','#c2d6e0','#98c4dc','#c8dcd8','#aac4d0']],
    ['c4', '黑白线稿', 'custom', '推荐', '#f0f0f0', ['#f5f5f5','#ffffff','#e0e0e0','#e8e8e8','#eeeeee','#cccccc']],
    ['c5', '复古图纸', 'custom', '推荐', '#e6dcc0', ['#eee3c8','#fdf6e2','#ded0ae','#bcd0c4','#dcd8b8','#c8b894']],
    ['c6', '薄荷清新', 'custom', '推荐', '#dceee2', ['#e4f0e8','#fbfefb','#d0e4d6','#b8dcd8','#cce8cc','#b8d4c4']]
  ];

  // 规划云风格：用标准底图 + CSS 滤镜实现，完全不依赖外部样式 ID
  var FX_MAP = {
    '0':   'grayscale(.85) contrast(1.15)',
    '1':   'sepia(.45) saturate(.7)',
    '2':   'grayscale(1) brightness(1.05) contrast(1.1)',
    '3':   'sepia(.6) saturate(.65) hue-rotate(-8deg)',
    '4':   'grayscale(.75) brightness(.9)',
    '7':   'saturate(.5) brightness(1.03)',
    '10':  'hue-rotate(180deg) saturate(.45)',
    '11':  'sepia(.3) hue-rotate(8deg)',
    '16':  'grayscale(.6) contrast(1.25) brightness(1.05)',
    '19':  'invert(.88) hue-rotate(175deg) saturate(.7)',
    '54':  'saturate(.35) brightness(1.1)',
    '61':  'sepia(.25) saturate(.7) brightness(1.05)',
    '87':  'hue-rotate(190deg) saturate(.65)',
    '88':  'sepia(.7) saturate(.55) hue-rotate(-10deg)',
    '89':  'grayscale(.5) brightness(1.08)',
    '99':  'none',
    '100': 'grayscale(.3) contrast(1.3)',
    '101': 'invert(1) hue-rotate(180deg) saturate(.8)',
    '102': 'grayscale(.75) brightness(1.12)',
    'c1':  'hue-rotate(28deg) saturate(.62) brightness(.96) contrast(1.08)',
    'c2':  'sepia(.5) saturate(1.15) hue-rotate(-18deg)',
    'c3':  'hue-rotate(172deg) saturate(1.08) contrast(1.1)',
    'c4':  'grayscale(1) contrast(1.45) brightness(1.06)',
    'c5':  'sepia(.55) saturate(.72) contrast(1.06) brightness(1.03)',
    'c6':  'hue-rotate(82deg) saturate(.85) brightness(1.05)'
  };
  // 高德官方样式模板 ID，用 setMapStyle 切换，你的 Key 可直接加载
  var OFFICIAL_ID_MAP = {
    '103': 'normal', '104': 'dark', '105': 'light', '106': 'whitesmoke',
    '107': 'fresh', '108': 'grey', '109': 'graffiti', '110': 'macaron',
    '111': 'blue', '112': 'darkblue', '113': 'wine'
  };

  var custom = [], official = [];
  STYLES.forEach(function (row) {
    var p = row[5];
    var item = {
      sid: row[0],
      name: row[1],
      group: row[2],
      tag: row[3],
      bg: row[4],
      palette: { bg: p[0], road: p[1], building: p[2], water: p[3], green: p[4], boundary: p[5] }
    };
    item.fx = FX_MAP[row[0]] || 'none';
    item.officialId = OFFICIAL_ID_MAP[row[0]] || '';
    item.road = item.palette.road;
    item.water = item.palette.water;
    if (item.group === 'custom') {
      if (item.sid === '101') {
        item.thumb = 'https://up.caup.net/guihuayun/map_thumb/101_2.jpg';
      } else if (/^c\d$/.test(item.sid)) {
        // 新增推荐配色：本质是「标准底图 + 本地滤镜」，用标准底图缩略图套同一滤镜作预览，
        // 所见即所得；规划云服务器上没有 c1~c6 的缩略图（直接访问是 404）。
        item.thumb = 'https://up.caup.net/guihuayun/map_thumb/99.jpg';
        item.thumbFilter = item.fx || 'none';
      } else {
        item.thumb = 'https://up.caup.net/guihuayun/map_thumb/' + item.sid + '.jpg';
      }
      custom.push(item);
    } else {
      official.push(item);
    }
  });

  /* 生成高德自定义样式 JSON。opts: {road, building, point} */
  global.buildStyleJson = function (style, opts) {
    opts = opts || {};
    var p = style.palette;
    var on = function (v) { return v === false ? 'off' : 'on'; };
    var showRoad = on(opts.road);
    var showBuilding = on(opts.building);
    var showLabel = on(opts.point);
    return [
      { featureType: 'background', elementType: 'geometry', stylers: { color: p.bg } },
      { featureType: 'water', elementType: 'geometry', stylers: { color: p.water } },
      { featureType: 'landscape', elementType: 'geometry', stylers: { color: p.green } },
      { featureType: 'road', elementType: 'geometry', stylers: { color: p.road, visibility: showRoad } },
      { featureType: 'road', elementType: 'geometry.fill', stylers: { color: p.road, visibility: showRoad } },
      { featureType: 'building', elementType: 'geometry', stylers: { color: p.building, visibility: showBuilding } },
      { featureType: 'administrative', elementType: 'geometry', stylers: { color: p.boundary } },
      { featureType: 'poi', elementType: 'labels', stylers: { visibility: showLabel } },
      { featureType: 'road', elementType: 'labels', stylers: { visibility: showLabel } },
      { featureType: 'administrative', elementType: 'labels', stylers: { visibility: showLabel } },
      { featureType: 'transit', elementType: 'labels', stylers: { visibility: showLabel } }
    ];
  };

  global.MAP_STYLES = custom.concat(official);
  global.MAP_STYLE_MAP = (function () {
    var m = {};
    global.MAP_STYLES.forEach(function (s) { m[s.sid] = s; });
    return m;
  })();
  global.DEFAULT_STYLE_SID = '99';

  /* 手动调色所需的默认值与工具 */
  global.DEFAULT_PALETTE = {
    bg: '#e8efd9', road: '#ffffff', building: '#e0e4dc',
    water: '#a9d7f2', green: '#d4e6c8', boundary: '#c3cfb4'
  };
  global.DEFAULT_FX_PARAMS = {
    hue: 0, sat: 100, bri: 100, con: 100, gray: 0, invert: 0, sepia: 0,
    cr: 0, cg: 0, cb: 0,
    hr: 0, ho: 0, hy: 0, hg: 0, hl: 0, hb: 0, hp: 0, hm: 0
  };

  var HUE_FIELDS = ['hr', 'ho', 'hy', 'hg', 'hl', 'hb', 'hp', 'hm'];
  global.HUE_FIELDS = HUE_FIELDS;
  /* 每个色相滑块对 R/G/B 通道的增益方向。
     注意：单个线性矩阵无法严格按色相分箱；这里用「色相定向增益 + 保持中性色」
     的近似，让每个滑块主要影响对应色系，且中性灰不被染色。 */
  var HUE_GAINS = {
    hr: [ 1.00, -0.40, -0.40],  // 红
    ho: [ 0.80,  0.35, -0.55],  // 橙
    hy: [ 0.60,  0.60, -0.80],  // 黄
    hg: [-0.40,  1.00, -0.40],  // 绿
    hl: [-0.50,  0.70,  0.50],  // 浅绿
    hb: [-0.40, -0.40,  1.00],  // 蓝
    hp: [ 0.35, -0.50,  0.80],  // 紫
    hm: [ 0.70, -0.60,  0.70]   // 洋红
  };
  var LUMA = [0.299, 0.587, 0.114];

  function hasMatrix(p) {
    if (!p) return false;
    if (p.cr || p.cg || p.cb) return true;
    for (var i = 0; i < HUE_FIELDS.length; i++) if (p[HUE_FIELDS[i]]) return true;
    return false;
  }

  /* 由滑块参数生成 CSS filter 字符串 */
  global.buildFilter = function (p) {
    if (!p) return 'none';
    var a = [];
    if (p.hue) a.push('hue-rotate(' + p.hue + 'deg)');
    if (p.sat != null && p.sat !== 100) a.push('saturate(' + p.sat + '%)');
    if (p.bri != null && p.bri !== 100) a.push('brightness(' + p.bri + '%)');
    if (p.con != null && p.con !== 100) a.push('contrast(' + p.con + '%)');
    if (p.gray) a.push('grayscale(' + p.gray + '%)');
    if (p.invert) a.push('invert(' + p.invert + '%)');
    if (p.sepia) a.push('sepia(' + p.sepia + '%)');
    if (hasMatrix(p)) a.push('url(#tune-matrix)');
    return a.length ? a.join(' ') : 'none';
  };

  /* 把「RGB 通道增益」与「8 色定向饱和度」合并为一个 4x5 矩阵。
     屏幕用 SVG feColorMatrix 实时应用，导出时对像素应用同一矩阵，保证所见即所得。
     色相部分用 M = D + (1-D)·luma 形式，确保中性灰 R=G=B 调整后保持不变。 */
  global.buildTuneMatrix = function (p) {
    p = p || {};
    var clamp = function (x, lo, hi) { return Math.max(lo, Math.min(hi, x)); };
    var num = function (x) { return Number(x) || 0; };
    var ch = [
      clamp(1 + num(p.cr) / 200, 0, 4),
      clamp(1 + num(p.cg) / 200, 0, 4),
      clamp(1 + num(p.cb) / 200, 0, 4)
    ];
    var off = [num(p.cr) / 500, num(p.cg) / 500, num(p.cb) / 500];

    var d = [1, 1, 1];
    HUE_FIELDS.forEach(function (f) {
      var k = num(p[f]) / 100;
      if (!k) return;
      var g = HUE_GAINS[f];
      d[0] += k * g[0]; d[1] += k * g[1]; d[2] += k * g[2];
    });
    d = d.map(function (x) { return clamp(x, 0.15, 3); });

    var sat = [];
    for (var i = 0; i < 3; i++) {
      for (var j = 0; j < 3; j++) {
        sat[i * 3 + j] = (i === j ? d[i] : 0) + (1 - d[i]) * LUMA[j];
      }
    }
    var out = [];
    for (var i = 0; i < 3; i++) {
      for (var j = 0; j < 3; j++) out[i * 5 + j] = ch[i] * sat[i * 3 + j];
      out[i * 5 + 3] = 0;
      out[i * 5 + 4] = off[i];
    }
    out[15] = 0; out[16] = 0; out[17] = 0; out[18] = 1; out[19] = 0;
    return out.map(function (x) { return String(Math.round(x * 10000) / 10000); }).join(' ');
  };

  global.buildChannelMatrix = global.buildTuneMatrix;

  /* 由调色板生成高德自定义样式规则数组（用于要素级配色 + 地名文字层细分） */
  global.buildCustomStyleJson = function (palette, opts) {
    opts = opts || {};
    var p = palette || global.DEFAULT_PALETTE;
    var on = function (v) { return v === false ? 'off' : 'on'; };
    var road = on(opts.road), building = on(opts.building), poi = on(opts.poi);
    var textOn = opts.text !== false;
    var adminLabel = on(textOn && opts.adminText !== false);
    var roadLabel = on(textOn && opts.roadText !== false);
    var poiLabel = on(textOn && opts.poiText !== false);
    return [
      { featureType: 'background', elementType: 'geometry', stylers: { color: p.bg } },
      { featureType: 'water', elementType: 'geometry', stylers: { color: p.water } },
      { featureType: 'landscape', elementType: 'geometry', stylers: { color: p.green } },
      { featureType: 'road', elementType: 'geometry', stylers: { color: p.road, visibility: road } },
      { featureType: 'road', elementType: 'labels', stylers: { visibility: roadLabel } },
      { featureType: 'building', elementType: 'geometry', stylers: { color: p.building, visibility: building } },
      { featureType: 'administrative', elementType: 'geometry', stylers: { color: p.boundary } },
      { featureType: 'administrative', elementType: 'labels', stylers: { visibility: adminLabel } },
      { featureType: 'poi', elementType: 'geometry', stylers: { visibility: poi } },
      { featureType: 'poi', elementType: 'labels', stylers: { visibility: poiLabel } },
      { featureType: 'transit', elementType: 'labels', stylers: { visibility: roadLabel } }
    ];
  };

  /* 生成高德 setMapStyle 可直接接受的自定义样式 JSON 字符串。
     高德 2.0 的 Map.setMapStyle(value:string) 接受样式 ID 或自定义样式 JSON 字符串；
     标准结构为 { version, styles:[{featureType,elementType,stylers}] }。 */
  global.buildCustomStyleString = function (palette, opts) {
    return JSON.stringify({
      version: '1.0',
      styles: global.buildCustomStyleJson(palette, opts)
    });
  };
})(window);
