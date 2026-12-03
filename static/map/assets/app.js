/* 分析图底图本地版 · 核心逻辑 */
(function () {
  'use strict';

  var $ = function (s) { return document.querySelector(s); };
  var $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };
  var STORAGE_KEY = 'gh-map-local-config';
  var TUNE_KEY = 'gh-map-local-tune';
  var PLANS_KEY = 'gh-map-local-plans';
  var HUE_FIELDS = window.HUE_FIELDS || ['hr', 'ho', 'hy', 'hg', 'hl', 'hb', 'hp', 'hm'];
  var FX_FIELDS = ['hue', 'sat', 'bri', 'con', 'gray', 'invert', 'sepia', 'cr', 'cg', 'cb'].concat(HUE_FIELDS);
  var SIGNED_FIELDS = ['cr', 'cg', 'cb'].concat(HUE_FIELDS);
  function fxUnit(f) { return f === 'hue' ? '°' : (SIGNED_FIELDS.indexOf(f) >= 0 ? '' : '%'); }
  function fxText(f, v) {
    return SIGNED_FIELDS.indexOf(f) >= 0 ? (v > 0 ? '+' : '') + v : v + fxUnit(f);
  }
  var COLOR_FIELDS = ['bg', 'road', 'building', 'water', 'green', 'boundary'];

  var state = {
    map: null,
    mouseTool: null,
    key: '',
    secret: '',
    sid: '99',
    customStyle: '',
    currentFx: 'none',
    tuneMode: false,
    fxParams: null,
    palette: null,
    viewMode: '2D',
    markers: [],
    markerSeq: 0,
    selectedMarker: null,
    addingMarker: false,
    rect: null,
    rectEditor: null,
    ratio: 'free',
    measureKind: null,
    placeSearch: null,
    autoComplete: null,
    aMapLoaded: false
  };

  /* ---------- 通用 UI ---------- */
  var toastTimer = null;
  function toast(msg) {
    var el = $('#toast');
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.hidden = true; }, 2600);
  }

  function showPlaceholder(show) {
    $('#map-placeholder').hidden = !show;
  }

  /* ---------- 配置 ---------- */
  function loadConfig() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var c = JSON.parse(raw);
        state.key = c.key || '';
        state.secret = c.secret || '';
        state.sid = c.sid || window.DEFAULT_STYLE_SID;
        state.customStyle = c.customStyle || '';
      }
      var t = JSON.parse(localStorage.getItem(TUNE_KEY) || '{}');
      state.tuneMode = !!t.tuneMode;
      state.fxParams = Object.assign({}, window.DEFAULT_FX_PARAMS, t.fxParams || {});
      state.palette = Object.assign({}, window.DEFAULT_PALETTE, t.palette || {});
    } catch (e) {
      state.fxParams = Object.assign({}, window.DEFAULT_FX_PARAMS);
      state.palette = Object.assign({}, window.DEFAULT_PALETTE);
    }
  }

  function saveTuneState() {
    try {
      localStorage.setItem(TUNE_KEY, JSON.stringify({
        tuneMode: state.tuneMode, fxParams: state.fxParams, palette: state.palette
      }));
    } catch (e) { /* ignore */ }
  }

  function saveConfig() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        key: state.key, secret: state.secret, sid: state.sid, customStyle: state.customStyle
      }));
    } catch (e) { /* ignore */ }
  }

  function openConfig() {
    $('#cfg-key').value = state.key;
    $('#cfg-secret').value = state.secret;
    $('#cfg-style').value = state.customStyle;
    $('#config-modal').hidden = false;
  }

  function closeConfig() { $('#config-modal').hidden = true; }

  $('#ph-config').addEventListener('click', openConfig);
  $$('[data-action="setting"]').forEach(function (b) { b.addEventListener('click', openConfig); });
  $$('[data-action="close-config"]').forEach(function (b) { b.addEventListener('click', closeConfig); });
  $('#cfg-cancel').addEventListener('click', closeConfig);
  $('#cfg-save').addEventListener('click', function () {
    var key = $('#cfg-key').value.trim();
    var secret = $('#cfg-secret').value.trim();
    var customStyle = $('#cfg-style').value.trim();
    if (!key) { toast('请先填写高德 Key'); return; }
    state.key = key;
    state.secret = secret;
    state.customStyle = customStyle;
    saveConfig();
    closeConfig();
    showPlaceholder(false);
    bootMap(true);
    syncTextSub();
  });

  /* ---------- 加载高德 JS API ---------- */
  function loadAMap(cb) {
    if (state.aMapLoaded && window.AMap) { cb(); return; }
    if (!state.key) { showPlaceholder(true); return; }
    window._AMapSecurityConfig = { securityJsCode: state.secret || '' };
    var plugins = 'AMap.PlaceSearch,AMap.AutoComplete,AMap.MouseTool,AMap.RectangleEditor';
    var s = document.createElement('script');
    s.src = 'https://webapi.amap.com/maps?v=2.0&key=' + encodeURIComponent(state.key) + '&plugin=' + plugins;
    s.onload = function () {
      state.aMapLoaded = true;
      cb();
    };
    s.onerror = function () {
      showPlaceholder(true);
      toast('高德地图脚本加载失败，请检查网络或 Key');
    };
    document.head.appendChild(s);
  }

  /* ---------- 初始化地图 ---------- */
  var DEFAULT_3D_PITCH = 50; // 3D 默认俯仰角：pitch=0 是正俯视，看不到立体建筑
  function createMapInstance(opts) {
    opts = opts || {};
    if (opts.viewMode) state.viewMode = opts.viewMode;
    var is3D = state.viewMode === '3D';
    state.map = new AMap.Map('map', {
      resizeEnable: true,
      viewMode: state.viewMode,
      // 高德 3D 必须在构造时给 pitch（0-83°）才能看到立体效果；
      // pitch=0 等同正俯视，与 2D 无异，这是「3D 看起来没用」的根因。
      pitch: opts.pitch != null ? opts.pitch : (is3D ? DEFAULT_3D_PITCH : 0),
      rotateEnable: true,
      pitchEnable: true,
      mapStyle: 'amap://styles/normal',
      center: opts.center || [121.487876, 31.213895],
      zoom: opts.zoom != null ? opts.zoom : 14,
      // 高德 2.0 的 showLabel 只能在构造时设置，无运行时切换接口；
      // 因此需要切换文字层时重建地图实例。
      showLabel: opts.showLabel !== false,
      WebGLParams: { preserveDrawingBuffer: true }
    });
    if (opts.rotation) { try { state.map.setRotation(opts.rotation); } catch (e) {} }
    state.mouseTool = new AMap.MouseTool(state.map);
    state.mouseTool.on('draw', onDraw);
    bindMapEvents();
    initSearch();
    applyMapStyle();
    applyFeatureVisibility();
    updateStatus();
  }

  /* 依据当前要素/文字细分开关设置 setFeatures（初始化与重建地图后恢复用）。
     不触发滤镜重算，避免与 applyMapStyle 重复。 */
  function applyFeatureVisibility() {
    if (!state.map) return;
    var list = ['bg'];
    if ($('#f-road').checked && $('#f-text-road').checked) list.push('road');
    if ($('#f-building').checked) list.push('building');
    if ($('#f-poi').checked && $('#f-text-poi').checked) list.push('point');
    try { state.map.setFeatures(list); } catch (e) { /* 版本差异时忽略 */ }
  }

  function bootMap(reinit) {
    loadAMap(function () {
      if (state.map && reinit) {
        applyMapStyle();
        return;
      }
      if (state.map) return;
      createMapInstance({ showLabel: $('#f-text') ? $('#f-text').checked : true });
      renderStyles();
      toast('地图已加载，选择右侧风格开始出图');
    });
  }

  /* 重建地图并完整恢复状态。
     高德 2.0 的 showLabel（文字层）和 viewMode（2D/3D）都只能在构造时设置，
     运行时切换不可靠（尤其 3D→2D→3D 切不回去），因此两种切换都走重建。
     opts: { viewMode, pitch, showLabel }，未传的字段沿用当前状态。 */
  function rebuildMap(opts) {
    opts = opts || {};
    if (!state.map || !window.AMap) return;
    var c = state.map.getCenter();
    var center = [c.getLng(), c.getLat()];
    var zoom = state.map.getZoom();
    var pitch = 0, rotation = 0;
    try { pitch = state.map.getPitch(); } catch (e) {}
    try { rotation = state.map.getRotation(); } catch (e) {}

    // 目标状态：显式传入优先，否则沿用当前；并同步回 state
    var viewMode = opts.viewMode || state.viewMode;
    state.viewMode = viewMode;
    if (opts.pitch != null) pitch = opts.pitch;
    var showLabel = opts.showLabel != null ? opts.showLabel : $('#f-text').checked;

    // 保存标记数据
    var markerData = state.markers.map(function (m) {
      return { lng: m.lng, lat: m.lat, text: m.text, color: m.color, size: m.size, shape: m.shape };
    });
    // 保存框选范围
    var rectBounds = null;
    if (state.rect) {
      try {
        var b = state.rect.getBounds();
        rectBounds = [b.getSouthWest().getLng(), b.getSouthWest().getLat(),
                      b.getNorthEast().getLng(), b.getNorthEast().getLat()];
      } catch (e) {}
    }

    // 销毁并清空容器
    try { if (state.rectEditor) { state.rectEditor.close(); state.rectEditor = null; } } catch (e) {}
    try { state.map.destroy(); } catch (e) {}
    state.map = null;
    state.rect = null;
    document.getElementById('map').innerHTML = '';

    // 3D 模式下 pitch 若≤0 要补默认俯仰角，否则重建后会退化成正俯视；
    // 2D 模式下强制 pitch=0（构造里 2D 的 pitch 无效）
    if (viewMode === '3D' && pitch < 10) pitch = DEFAULT_3D_PITCH;
    if (viewMode === '2D') pitch = 0;
    createMapInstance({
      center: center, zoom: zoom, pitch: pitch, rotation: rotation,
      viewMode: viewMode, showLabel: showLabel
    });

    // 恢复标记
    state.markers = [];
    markerData.forEach(function (d) {
      var m = {
        id: ++state.markerSeq, lng: d.lng, lat: d.lat, text: d.text,
        color: d.color, size: d.size, shape: d.shape, marker: null
      };
      var mk = new AMap.Marker({
        position: [d.lng, d.lat], content: markerContent(m),
        anchor: 'bottom-center', offset: new AMap.Pixel(0, 4), draggable: true
      });
      mk.on('click', function (e) { e.stopPropagation && e.stopPropagation(); selectMarker(m); });
      mk.on('dragend', function () {
        var p = mk.getPosition();
        m.lng = p.getLng(); m.lat = p.getLat();
        updateStatus();
      });
      state.map.add(mk);
      m.marker = mk;
      state.markers.push(m);
    });
    renderMarkerList();
    state.selectedMarker = null;
    $('#marker-editor').hidden = true;

    // 恢复框选矩形
    if (rectBounds) {
      state.rect = new AMap.Rectangle({
        bounds: new AMap.Bounds([rectBounds[0], rectBounds[1]], [rectBounds[2], rectBounds[3]]),
        strokeColor: '#2563eb', strokeWeight: 2, fillColor: '#2563eb', fillOpacity: .12
      });
      state.map.add(state.rect);
      state.rectEditor = new AMap.RectangleEditor(state.map, state.rect);
      state.rectEditor.open();
      updateFrameCoords();
    }
  }

  function getMapLayers() {
    return document.querySelector('#map .amap-layers') ||
           document.querySelector('#map .amap-layer') ||
           document.querySelector('#map .amap-maps > div:first-child') ||
           document.querySelector('#map canvas');
  }

  function updateChannelMatrix() {
    var m = document.getElementById('tune-mat');
    if (m) m.setAttribute('values', window.buildTuneMatrix(state.fxParams));
  }
  function setLayerFilter(fx) {
    state.currentFx = fx || 'none';
    var layers = getMapLayers();
    if (layers) layers.style.filter = state.currentFx;
  }
  function applyCurrentFilter() {
    state.currentFx = window.buildFilter(state.fxParams);
    updateChannelMatrix();
    setLayerFilter(state.currentFx);
  }

  /* 官方样式用 setMapStyle（你的 Key 可直接加载）；
     规划云配色用高德标准底图 + CSS 滤镜，绕开无权访问的外部样式 ID */
  function applyMapStyle() {
    if (!state.map) return;

    // 手动调色模式：要素几何用 setFeatures（可靠），配色用滤镜；
    // 与文字细分开关保持同一套判断（道路/兴趣点文字与其实体同图层）
    if (state.tuneMode) {
      var feat = ['bg'];
      if ($('#f-road').checked && $('#f-text-road').checked) feat.push('road');
      if ($('#f-building').checked) feat.push('building');
      if ($('#f-poi').checked && $('#f-text-poi').checked) feat.push('point');
      try { state.map.setFeatures(feat); } catch (e) {}
      applyCurrentFilter();
      setTimeout(function () { setLayerFilter(state.currentFx); }, 350);
      return;
    }

    var style = window.MAP_STYLE_MAP[state.sid];
    if (!style) return;

    if (state.customStyle) {
      try { state.map.setMapStyle('amap://styles/' + state.customStyle); } catch (e) { /* ignore */ }
      setLayerFilter('none');
      return;
    }

    if (style.group === 'official' && style.officialId) {
      try { state.map.setMapStyle('amap://styles/' + style.officialId); } catch (e) { /* ignore */ }
      setLayerFilter('none');
    } else {
      try { state.map.setMapStyle('amap://styles/normal'); } catch (e) { /* ignore */ }
      setLayerFilter(style.fx || 'none');
    }

    // 底图重载后图层 DOM 可能重建，延迟补一次滤镜
    setTimeout(function () { setLayerFilter(state.currentFx); }, 350);
  }

  /* 文字细分控制（即时生效的近似方案）。
     高德 2.0 无「按文字类别单独开关」的 Map API；setFeatures 只支持四类，
     且 road=道路及道路标注、point=兴趣点(图标+名称) 是绑定的。因此：
       - 「道路名称」开关连动 road 要素（会连同道路线一起显示/隐藏）
       - 「兴趣点名称」开关连动 point 要素（会连同 POI 图标一起显示/隐藏）
       - 「行政地名」高德无任何独立接口，只能随总开关，UI 上禁用并说明
     这样点开关立刻通过 setFeatures 生效，不依赖任何外部样式 ID。 */
  function applyTextFeature() {
    if (!state.map) return;
    applyFeatureVisibility();
    if (state.tuneMode) applyMapStyle();
  }

  function applyStyle(sid) {
    state.sid = sid;
    saveConfig();
    if (state.map) {
      applyMapStyle();
      toast('已切换风格：' + (window.MAP_STYLE_MAP[sid] || {}).name);
    }
    renderStyles();
  }

  /* ---------- 风格面板 ---------- */
  var styleGroup = 'custom';
  function renderStyles() {
    var box = $('#style-list');
    box.innerHTML = '';
    window.MAP_STYLES.filter(function (s) { return s.group === styleGroup; }).forEach(function (s) {
      var btn = document.createElement('button');
      btn.className = 'style-card' + (s.sid === state.sid ? ' is-active' : '');
      btn.title = s.name;
      var thumb;
      if (s.thumb) {
        var filt = s.thumbFilter && s.thumbFilter !== 'none' ? (' style="filter:' + s.thumbFilter + '"') : '';
        thumb = '<div class="style-thumb"><img src="' + s.thumb + '" alt="" loading="lazy"' + filt + ' onerror="this.parentNode.innerHTML=\'<div class=&quot;style-preview&quot; style=&quot;background:' + s.bg + '\"></div>\'"></div>';
      } else {
        thumb = '<div class="style-thumb"><div class="style-preview" style="background:' + s.bg + ';--rd:' + s.road + ';--wt:' + s.water + '"><i></i></div></div>';
      }
      btn.innerHTML = thumb +
        '<div class="style-meta"><strong>' + s.name + '</strong><small>' + (s.tag || s.sid) + '</small></div>' +
        '<svg class="style-check"><use href="#i-check"/></svg>';
      btn.addEventListener('click', function () { applyStyle(s.sid); });
      box.appendChild(btn);
    });
  }

  $$('.sp-tab').forEach(function (tab) {
    tab.addEventListener('click', function () {
      styleGroup = tab.dataset.group;
      $$('.sp-tab').forEach(function (t) { t.classList.toggle('is-active', t === tab); });
      var isTune = styleGroup === 'tune';
      $('#style-list').hidden = isTune;
      $('#tune-panel').hidden = !isTune;
      state.tuneMode = isTune;
      if (isTune) syncTuneUI();
      syncTextSub();
      applyMapStyle();
      saveTuneState();
      renderStyles();
    });
  });

  var FEATURE_IDS = ['f-region', 'f-road', 'f-building', 'f-poi', 'f-text',
                     'f-text-admin', 'f-text-road', 'f-text-poi'];

  function collectFeatures() {
    return {
      region: $('#f-region').checked,
      road: $('#f-road').checked,
      building: $('#f-building').checked,
      poi: $('#f-poi').checked,
      text: $('#f-text').checked,
      adminText: $('#f-text-admin').checked,
      roadText: $('#f-text-road').checked,
      poiText: $('#f-text-poi').checked
    };
  }

  var lastTextOn = null;

  function applyFeatures(changedId) {
    if (!state.map) return;
    var f = collectFeatures();

    // 若改动的是总文字开关，重建地图以应用 showLabel（高德 2.0 唯一可靠方式）
    if ((changedId === 'f-text') && lastTextOn !== null && lastTextOn !== f.text) {
      lastTextOn = f.text;
      syncTextSub();
      rebuildMap({ showLabel: f.text });
      toast(f.text ? '地名文字层已开启' : '地名文字层已关闭');
      return;
    }
    lastTextOn = f.text;

    // 细分文字开关（高德 2.0 近似方案）：即时改 setFeatures
    if (changedId === 'f-text-road' || changedId === 'f-text-poi') {
      // 文字细分与其实体要素是同一图层，保持一致：改文字开关时同步实体开关
      if (changedId === 'f-text-road') $('#f-road').checked = f.roadText;
      if (changedId === 'f-text-poi') $('#f-poi').checked = f.poiText;
      applyTextFeature();
      toast(changedId === 'f-text-road'
        ? (f.roadText ? '道路及路名已显示' : '道路及路名已隐藏')
        : (f.poiText ? '兴趣点及名称已显示' : '兴趣点及名称已隐藏'));
      return;
    }
    // 点实体要素开关时，也同步对应的文字细分开关，避免两处状态打架
    if (changedId === 'f-road') $('#f-text-road').checked = f.road;
    if (changedId === 'f-poi') $('#f-text-poi').checked = f.poi;

    // 其余要素：setFeatures 仅支持 bg/road/building/point 四类（高德 2.0）
    applyTextFeature();
  }

  FEATURE_IDS.forEach(function (id) {
    var el = $('#' + id);
    if (el) el.addEventListener('change', function () { applyFeatures(id); });
  });

  function syncTextSub() {
    var on = $('#f-text').checked;
    $('#text-sub').style.opacity = on ? '1' : '.45';
    ['f-text-admin', 'f-text-road', 'f-text-poi'].forEach(function (id) {
      var input = $('#' + id);
      // 行政地名：高德 2.0 无独立接口，始终禁用，由总开关统一控制
      input.disabled = !on || id === 'f-text-admin';
      input.parentNode.classList.toggle('disabled', !on || id === 'f-text-admin');
    });
    var hint = $('#text-sub-hint');
    if (hint) hint.textContent = !on
      ? '总开关已关闭，全部地名文字隐藏。'
      : '道路名称 / 兴趣点名称即时生效（高德会连同道路线 / 图标一起隐藏）；行政地名高德无单独接口，请用总开关控制。';
  }
  $('#f-text').addEventListener('change', syncTextSub);

  /* ---------- 手动调色 ---------- */
  function syncTuneUI() {
    FX_FIELDS.forEach(function (f) {
      var el = $('#fx-' + f);
      if (!el) return;
      el.value = state.fxParams[f];
      document.querySelector('[data-val="' + f + '"]').textContent = fxText(f, state.fxParams[f]);
    });
    COLOR_FIELDS.forEach(function (f) {
      var el = $('#c-' + f);
      if (el) el.value = state.palette[f];
    });
    updateChannelMatrix();
  }

  FX_FIELDS.forEach(function (f) {
    var el = $('#fx-' + f);
    if (!el) return;
    el.addEventListener('input', function () {
      state.fxParams[f] = parseInt(el.value, 10);
      document.querySelector('[data-val="' + f + '"]').textContent = fxText(f, state.fxParams[f]);
      applyCurrentFilter();
      saveTuneState();
    });
  });

  COLOR_FIELDS.forEach(function (f) {
    var el = $('#c-' + f);
    if (!el) return;
    el.addEventListener('change', function () {
      state.palette[f] = el.value;
      applyMapStyle();
      saveTuneState();
    });
  });

  $('#fx-reset').addEventListener('click', function () {
    state.fxParams = Object.assign({}, window.DEFAULT_FX_PARAMS);
    syncTuneUI();
    applyMapStyle();
    saveTuneState();
    toast('全局滤镜已重置');
  });

  $('#hue-reset').addEventListener('click', function () {
    HUE_FIELDS.forEach(function (f) { state.fxParams[f] = 0; });
    syncTuneUI();
    applyCurrentFilter();
    saveTuneState();
    toast('分色饱和度已重置');
  });

  $('#color-reset').addEventListener('click', function () {
    state.palette = Object.assign({}, window.DEFAULT_PALETTE);
    syncTuneUI();
    applyMapStyle();
    saveTuneState();
    toast('要素配色已重置');
  });

  $('#apply-colors').addEventListener('click', function () {
    applyMapStyle();
    toast('要素配色已应用');
  });

  function loadPlans() {
    try { return JSON.parse(localStorage.getItem(PLANS_KEY) || '[]'); }
    catch (e) { return []; }
  }
  function savePlans(list) {
    try { localStorage.setItem(PLANS_KEY, JSON.stringify(list)); } catch (e) { /* ignore */ }
  }
  function renderPlans() {
    var box = $('#plan-list');
    if (!box) return;
    box.innerHTML = '';
    loadPlans().forEach(function (plan, i) {
      var d = document.createElement('div');
      d.className = 'plan-item';
      d.innerHTML = '<span>' + escapeHtml(plan.name) + '</span>' +
        '<button data-act="apply" data-i="' + i + '">应用</button>' +
        '<button class="del" data-act="del" data-i="' + i + '">删</button>';
      d.querySelector('[data-act="apply"]').addEventListener('click', function () {
        state.fxParams = Object.assign({}, window.DEFAULT_FX_PARAMS, plan.fx || {});
        state.palette = Object.assign({}, window.DEFAULT_PALETTE, plan.palette || {});
        syncTuneUI();
        applyMapStyle();
        saveTuneState();
        toast('已应用方案：' + plan.name);
      });
      d.querySelector('[data-act="del"]').addEventListener('click', function () {
        var list = loadPlans();
        list.splice(i, 1);
        savePlans(list);
        renderPlans();
      });
      box.appendChild(d);
    });
  }

  $('#save-plan').addEventListener('click', function () {
    var name = $('#plan-name').value.trim();
    if (!name) { toast('请输入方案名称'); return; }
    var list = loadPlans();
    list.unshift({
      name: name,
      fx: Object.assign({}, state.fxParams),
      palette: Object.assign({}, state.palette)
    });
    if (list.length > 30) list.length = 30;
    savePlans(list);
    $('#plan-name').value = '';
    renderPlans();
    toast('已保存方案：' + name);
  });

  /* ---------- 搜索 ---------- */
  function initSearch() {
    if (!window.AMap) return;
    state.placeSearch = new AMap.PlaceSearch({ city: '全国', pageSize: 5 });
    state.autoComplete = new AMap.AutoComplete({ city: '全国' });
  }

  $('#search-input').addEventListener('input', function () {
    var kw = this.value.trim();
    if (!kw || !state.autoComplete) { $('#suggest').hidden = true; return; }
    state.autoComplete.search(kw, function (status, result) {
      var tips = (result && result.tips) || [];
      if (!tips.length) { $('#suggest').hidden = true; return; }
      var box = $('#suggest');
      box.innerHTML = '';
      tips.slice(0, 8).forEach(function (tip) {
        var d = document.createElement('div');
        d.innerHTML = '<b>' + (tip.name || '') + '</b><small>' + (tip.district || tip.city || '') + '</small>';
        d.addEventListener('click', function () {
          $('#search-input').value = tip.name;
          box.hidden = true;
          locate(tip);
        });
        box.appendChild(d);
      });
      box.hidden = false;
    });
  });

  $('#search-form').addEventListener('submit', function (e) {
    e.preventDefault();
    $('#suggest').hidden = true;
    var kw = $('#search-input').value.trim();
    if (!kw) return;
    if (!state.map) { toast('请先配置并加载地图'); return; }
    state.placeSearch.search(kw, function (status, result) {
      var pois = result && result.poiList && result.poiList.pois;
      if (pois && pois.length) {
        locate(pois[0]);
      } else {
        toast('未找到该地点，可尝试更完整的名称');
      }
    });
  });

  function locate(item) {
    if (!state.map) return;
    var loc = item.location;
    if (!loc) { toast('该地点暂无坐标信息'); return; }
    state.map.setCenter([loc.lng, loc.lat]);
    state.map.setZoom(15);
    updateStatus();
  }

  /* ---------- 视角与状态 ---------- */
  function toggleView() {
    if (!state.map) { toast('请先配置并加载地图'); return; }
    var to3D = state.viewMode !== '3D';
    var target = to3D ? '3D' : '2D';
    // 用重建地图切换：viewMode/pitch 都是构造参数，保证 3D↔2D 都能来回切
    // （运行时 setViewMode 从 3D 降到 2D 后再切回 3D 会失效，导致"回不来"）
    rebuildMap({
      viewMode: target,
      pitch: to3D ? DEFAULT_3D_PITCH : 0,
      showLabel: $('#f-text').checked
    });
    $('#view-mode-btn').textContent = target + ' 视角';
    $$('[data-action="view"]').forEach(function (b) { b.classList.toggle('is-active', to3D); });
    updateStatus();
    toast(to3D ? '已切到 3D：右键拖动可旋转 / 倾斜' : '已切到 2D 平面视角');
  }

  function bindMapEvents() {
    state.map.on('moveend', updateStatus);
    state.map.on('zoomend', updateStatus);
    state.map.on('pitchchange', updateStatus);
    state.map.on('click', function (e) {
      if (!state.addingMarker) return;
      addMarkerAt(e.lnglat.getLng(), e.lnglat.getLat());
      state.addingMarker = false;
      var btn = $('#add-marker');
      if (btn) btn.textContent = '在地图上加点';
    });
  }

  function updateStatus() {
    if (!state.map) return;
    var c = state.map.getCenter();
    $('#status-pos').textContent = c ? (c.getLng().toFixed(6) + ', ' + c.getLat().toFixed(6)) : '—';
    $('#status-zoom').textContent = '缩放 ' + state.map.getZoom();
    $('#status-view').textContent = '视角 ' + state.viewMode;
  }

  /* ---------- 工具面板 ---------- */
  function openPanel(name) {
    var p = $('#tool-panel');
    p.hidden = false;
    $$('.tool-pane').forEach(function (el) { el.hidden = el.dataset.pane !== name; });
    $$('#rail .rail-btn').forEach(function (b) { b.classList.remove('is-active'); });
    var mapBtn = { marker: 'marker', frame: 'frame', rule: 'rule', area: 'area' };
    if (mapBtn[name]) {
      var btn = document.querySelector('[data-action="' + mapBtn[name] + '"]');
      if (btn) btn.classList.add('is-active');
    }
  }
  function closePanel() { $('#tool-panel').hidden = true; }

  $$('#rail .rail-btn').forEach(function (b) {
    b.addEventListener('click', function () {
      var a = b.dataset.action;
      if (a === 'style') {
        var p = $('#style-panel');
        p.classList.toggle('is-hidden');
        $('#style-reopen').hidden = !p.classList.contains('is-hidden');
        return;
      }
      if (a === 'close-panel') { closePanel(); return; }
      if (a === 'view') { toggleView(); return; }
      if (a === 'export') { exportImage(false); return; }
      if (a === 'clear-measure') { clearMeasure(); return; }
      if (a === 'search') { $('#search-input').focus(); return; }
      if (a === 'fullscreen') { toggleFullscreen(); return; }
      if (a === 'setting') return; // 由上方统一处理
      openPanel(a === 'area' || a === 'rule' ? 'measure' : a);
      if (a === 'rule') startMeasure('rule');
      if (a === 'area') startMeasure('area');
    });
  });
  $$('[data-action="close-panel"]').forEach(function (b) { b.addEventListener('click', closePanel); });
  $('#view-mode-btn').addEventListener('click', toggleView);
  $$('.top-actions [data-action="export"]').forEach(function (b) {
    b.addEventListener('click', function () { exportImage(false); });
  });
  $('.sp-collapse').addEventListener('click', function () {
    var p = $('#style-panel');
    p.classList.toggle('is-hidden');
    $('#style-reopen').hidden = !p.classList.contains('is-hidden');
  });
  $('#style-reopen').addEventListener('click', function () {
    $('#style-panel').classList.remove('is-hidden');
    this.hidden = true;
  });

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen && document.documentElement.requestFullscreen();
    } else {
      document.exitFullscreen && document.exitFullscreen();
    }
  }

  /* ---------- 区位标点 ---------- */
  var SHAPES = {
    pin: 'M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7z',
    circle: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z',
    ring: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm0 4a5 5 0 1 1 0 10 5 5 0 0 1 0-10z',
    square: 'M4 4h16v16H4z',
    diamond: 'M12 2 22 12 12 22 2 12z'
  };

  function markerContent(m) {
    var color = m.color || '#ef4444';
    var size = m.size || 22;
    var shape = SHAPES[m.shape] ? m.shape : 'pin';
    var label = m.text ? '<em class="mk-label">' + escapeHtml(m.text) + '</em>' : '';
    return '<div class="mk mk-' + shape + '" style="--mk:' + color + ';--mk-size:' + size + 'px">' +
      '<svg viewBox="0 0 24 24"><path d="' + SHAPES[shape] + '"/></svg>' + label + '</div>';
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function addMarkerAt(lng, lat) {
    var m = {
      id: ++state.markerSeq,
      lng: lng, lat: lat,
      text: '区位 ' + state.markerSeq,
      color: '#ef4444', size: 22, shape: 'pin',
      marker: null
    };
    var mk = new AMap.Marker({
      position: [lng, lat],
      content: markerContent(m),
      anchor: 'bottom-center',
      offset: new AMap.Pixel(0, 4),
      draggable: true
    });
    m.marker = mk;
    mk.on('click', function (e) { e.stopPropagation && e.stopPropagation(); selectMarker(m); });
    mk.on('dragend', function () {
      var p = mk.getPosition();
      m.lng = p.getLng(); m.lat = p.getLat();
      updateStatus();
    });
    state.map.add(mk);
    state.markers.push(m);
    renderMarkerList();
    selectMarker(m);
  }

  function selectMarker(m) {
    state.selectedMarker = m;
    $('#marker-editor').hidden = false;
    $('#marker-text').value = m.text;
    $('#marker-color').value = m.color;
    $('#marker-size').value = String(m.size);
    $('#marker-shape').value = m.shape;
    renderMarkerList();
  }

  function refreshMarker(m) {
    m.marker.setContent(markerContent(m));
    renderMarkerList();
  }

  function renderMarkerList() {
    var box = $('#marker-list');
    box.innerHTML = '';
    state.markers.forEach(function (m) {
      var d = document.createElement('div');
      d.className = 'marker-item' + (m === state.selectedMarker ? ' is-selected' : '');
      d.innerHTML = '<i class="marker-dot" style="background:' + m.color + '"></i><span>' + escapeHtml(m.text) + '</span>';
      d.addEventListener('click', function () { selectMarker(m); });
      box.appendChild(d);
    });
  }

  $('#add-marker').addEventListener('click', function () {
    if (!state.map) { toast('请先配置并加载地图'); return; }
    state.addingMarker = !state.addingMarker;
    this.textContent = state.addingMarker ? '点击地图放置…' : '在地图上加点';
    toast(state.addingMarker ? '请在地图上单击放置标点' : '已退出加点模式');
  });

  $('#apply-marker').addEventListener('click', function () {
    var m = state.selectedMarker;
    if (!m) return;
    m.text = $('#marker-text').value.trim() || '未命名';
    m.color = $('#marker-color').value;
    m.size = parseInt($('#marker-size').value, 10);
    m.shape = $('#marker-shape').value;
    refreshMarker(m);
    toast('标点已更新');
  });

  $('#delete-marker').addEventListener('click', function () {
    var m = state.selectedMarker;
    if (!m) return;
    state.map.remove(m.marker);
    state.markers = state.markers.filter(function (x) { return x !== m; });
    state.selectedMarker = null;
    $('#marker-editor').hidden = true;
    renderMarkerList();
  });

  $('#clear-markers').addEventListener('click', function () {
    if (!state.map) return;
    state.markers.forEach(function (m) { state.map.remove(m.marker); });
    state.markers = [];
    state.selectedMarker = null;
    $('#marker-editor').hidden = true;
    renderMarkerList();
    toast('标点已清空');
  });

  /* ---------- 测量 ---------- */
  function startMeasure(kind) {
    if (!state.map) { toast('请先配置并加载地图'); return; }
    clearMeasure();
    state.measureKind = kind;
    $('#measure-title').textContent = kind === 'rule' ? '测距' : '测面积';
    $('#measure-hint').textContent = '在地图上依次点击，双击结束绘制。';
    if (kind === 'rule') state.mouseTool.rule({ strokeColor: '#2563eb', fillColor: '#2563eb' });
    else state.mouseTool.measureArea({ strokeColor: '#22c55e', fillColor: '#22c55e' });
  }

  function onDraw(e) {
    if (state.measureKind) {
      var obj = e.obj;
      if (state.measureKind === 'rule') {
        var d = obj.getDistance();
        $('#measure-result').textContent = '距离：' + (d >= 1000 ? (d / 1000).toFixed(2) + ' km' : d.toFixed(1) + ' m');
      } else {
        var a = obj.getArea();
        $('#measure-result').textContent = '面积：' + (a >= 1e6 ? (a / 1e6).toFixed(3) + ' km²' : a.toFixed(1) + ' m²');
      }
      state.measureKind = null;
      return;
    }
    if (state.drawingFrame) {
      state.rect = e.obj;
      state.drawingFrame = false;
      if (state.rectEditor) { state.rectEditor.close(); state.rectEditor = null; }
      state.rectEditor = new AMap.RectangleEditor(state.map, state.rect);
      state.rectEditor.open();
      updateFrameCoords();
    }
  }

  function clearMeasure() {
    if (!state.mouseTool) return;
    state.measureKind = null;
    state.mouseTool.close(true);
    $('#measure-result').textContent = '';
  }
  $('#measure-rule').addEventListener('click', function () { startMeasure('rule'); });
  $('#measure-area').addEventListener('click', function () { startMeasure('area'); });
  $('#clear-measure').addEventListener('click', clearMeasure);

  /* ---------- 框选 ---------- */
  var RATIOS = [
    ['free', '自由'], ['0.5', '1:2'], ['0.5625', '9:16'], ['0.666667', '2:3'], ['0.75', '3:4'],
    ['1', '1:1'], ['1.333333', '4:3'], ['1.5', '3:2'], ['1.777778', '16:9'], ['2', '2:1']
  ];
  (function initRatios() {
    var box = $('#ratio-grid');
    RATIOS.forEach(function (r) {
      var b = document.createElement('button');
      b.textContent = r[1];
      b.dataset.ratio = r[0];
      if (r[0] === state.ratio) b.classList.add('is-active');
      b.addEventListener('click', function () {
        state.ratio = r[0];
        $$('#ratio-grid button').forEach(function (x) { x.classList.toggle('is-active', x === b); });
        applyRatio();
      });
      box.appendChild(b);
    });
  })();

  $('#draw-frame').addEventListener('click', function () {
    if (!state.map) { toast('请先配置并加载地图'); return; }
    clearMeasure();
    state.drawingFrame = true;
    state.mouseTool.rectangle({ strokeColor: '#22c55e', strokeWeight: 2, fillColor: '#22c55e', fillOpacity: 0.12 });
    toast('请在地图上拖出矩形');
  });

  $('#clear-frame').addEventListener('click', function () {
    if (state.rectEditor) { state.rectEditor.close(); state.rectEditor = null; }
    if (state.rect) { state.map.remove(state.rect); state.rect = null; }
    $('#frame-coords').value = '';
  });

  function updateFrameCoords() {
    if (!state.rect) return;
    var b = state.rect.getBounds();
    var sw = b.getSouthWest(), ne = b.getNorthEast();
    $('#frame-coords').value =
      '西 ' + sw.getLng().toFixed(6) + '  南 ' + sw.getLat().toFixed(6) + '\n' +
      '东 ' + ne.getLng().toFixed(6) + '  北 ' + ne.getLat().toFixed(6);
  }

  function applyRatio() {
    if (!state.rect || state.ratio === 'free') return;
    var b = state.rect.getBounds();
    var c = b.getCenter();
    var w = b.getEast() - b.getWest();
    var h = b.getNorth() - b.getSouth();
    var ratio = parseFloat(state.ratio);
    var area = Math.max(w * h, 1e-10);
    var nh = Math.sqrt(area / ratio);
    var nw = area / nh;
    var sw = new AMap.LngLat(c.getLng() - nw / 2, c.getLat() - nh / 2);
    var ne = new AMap.LngLat(c.getLng() + nw / 2, c.getLat() + nh / 2);
    state.rect.setBounds(new AMap.Bounds(sw, ne));
    updateFrameCoords();
  }

  $('#save-frame').addEventListener('click', function () {
    if (!state.rect) { toast('请先绘制框选'); return; }
    try {
      var b = state.rect.getBounds();
      localStorage.setItem('gh-map-local-frame', JSON.stringify({
        west: b.getWest(), south: b.getSouth(), east: b.getEast(), north: b.getNorth()
      }));
      toast('已保存框选');
    } catch (e) { toast('保存失败'); }
  });

  $('#restore-frame').addEventListener('click', function () {
    try {
      var raw = localStorage.getItem('gh-map-local-frame');
      if (!raw) { toast('尚无保存的框选'); return; }
      var b = JSON.parse(raw);
      if (state.rect) state.map.remove(state.rect);
      state.rect = new AMap.Rectangle({
        map: state.map,
        bounds: new AMap.Bounds([b.west, b.south], [b.east, b.north]),
        strokeColor: '#22c55e', strokeWeight: 2, fillColor: '#22c55e', fillOpacity: 0.12
      });
      if (state.rectEditor) state.rectEditor.close();
      state.rectEditor = new AMap.RectangleEditor(state.map, state.rect);
      state.rectEditor.open();
      updateFrameCoords();
      toast('已恢复框选');
    } catch (e) { toast('恢复失败'); }
  });

  $('#download-frame').addEventListener('click', function () { exportImage(true); });

  /* ---------- 导出 ---------- */
  function setExportDecor(enabled) {
    // 导出时按面板选项调整标点显示与缩放
    var mode = enabled ? 'export-on' : 'export-off';
    document.body.classList.toggle('map-export', enabled);
    document.body.classList.toggle('hide-marker-symbol', enabled && !$('#frame-markers').checked && !$('#export-markers').checked);
    document.body.classList.toggle('hide-marker-label', enabled && !$('#frame-labels').checked && !$('#export-labels').checked);
    var sym = parseFloat($('#symbol-scale').value) || 2;
    var lab = parseFloat($('#label-scale').value) || 2;
    document.documentElement.style.setProperty('--export-symbol-scale', enabled ? sym : 1);
    document.documentElement.style.setProperty('--export-label-scale', enabled ? lab : 1);
  }

  function downloadCanvas(canvas, name) {
    try {
      var a = document.createElement('a');
      a.download = name;
      a.href = canvas.toDataURL('image/png');
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch (e) {
      toast('导出失败：' + e.message);
    }
  }

  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  async function exportImage(useFrame) {
    if (!state.map) { toast('请先配置并加载地图'); return; }
    if (useFrame && !state.rect) { toast('请先在地图上绘制框选范围'); return; }
    toast('正在生成图片…');

    var el = $('#map');
    var oldW = el.style.width, oldH = el.style.height;
    var oldCenter = state.map.getCenter();
    var oldZoom = state.map.getZoom();

    try {
      var targetW, targetH;
      if (useFrame) {
        var ratio = state.ratio === 'free' ? null : parseFloat(state.ratio);
        var baseW = 1400;
        targetW = baseW;
        targetH = ratio ? Math.round(baseW / ratio) : Math.round(el.clientHeight * baseW / el.clientWidth);
        // 限制极端比例导致的超大画布
        if (targetH > 3000) { targetH = 3000; targetW = Math.round(targetH * ratio); }
        el.style.width = targetW + 'px';
        el.style.height = targetH + 'px';
        state.map.resize();
        var b = state.rect.getBounds();
        try { state.map.fitBounds(b, { padding: [8, 8, 8, 8] }); }
        catch (e) { try { state.map.setBounds(b); } catch (e2) { /* ignore */ } }
      } else {
        targetW = el.clientWidth;
        targetH = el.clientHeight;
      }

      setExportDecor(true);
      await wait(650);
      var scale = 2;
      var canvas = await html2canvas(el, {
        backgroundColor: '#ffffff',
        scale: scale,
        useCORS: true,
        allowTaint: false,
        logging: false,
        width: targetW,
        height: targetH,
        windowWidth: targetW,
        windowHeight: targetH
      });
      // 把 CSS 滤镜 + 调色矩阵烘焙进导出图片（矩阵仅在滤镜链确实启用时应用）
      var cssFx = (state.currentFx || '').replace(/url\(#tune-matrix\)/g, '').replace(/\s+/g, ' ').trim();
      var hasChannel = (state.currentFx || '').indexOf('url(#tune-matrix)') >= 0;
      if ((cssFx && cssFx !== 'none') || hasChannel) {
        var out = document.createElement('canvas');
        out.width = canvas.width;
        out.height = canvas.height;
        var ctx = out.getContext('2d');
        if (cssFx && cssFx !== 'none') {
          ctx.filter = cssFx;
          ctx.drawImage(canvas, 0, 0);
          ctx.filter = 'none';
        } else {
          ctx.drawImage(canvas, 0, 0);
        }
        if (hasChannel) {
          try {
            var m = window.buildTuneMatrix(state.fxParams).split(/\s+/).map(Number);
            var img = ctx.getImageData(0, 0, out.width, out.height);
            var d = img.data;
            for (var i = 0; i < d.length; i += 4) {
              var r = d[i], g = d[i + 1], b = d[i + 2];
              d[i]     = Math.max(0, Math.min(255, m[0] * r + m[1] * g + m[2] * b + m[4] * 255));
              d[i + 1] = Math.max(0, Math.min(255, m[5] * r + m[6] * g + m[7] * b + m[9] * 255));
              d[i + 2] = Math.max(0, Math.min(255, m[10] * r + m[11] * g + m[12] * b + m[14] * 255));
            }
            ctx.putImageData(img, 0, 0);
          } catch (e) { /* 画布被跨域瓦片污染时跳过通道烘焙 */ }
        }
        canvas = out;
      }
      var name = '分析图底图_' + new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-') + '.png';
      downloadCanvas(canvas, name);
      toast('已导出 PNG（长边约 ' + Math.max(canvas.width, canvas.height) + 'px）');
    } catch (e) {
      toast('导出失败：' + (e.message || e));
    } finally {
      setExportDecor(false);
      el.style.width = oldW;
      el.style.height = oldH;
      state.map.resize();
      state.map.setCenter(oldCenter);
      state.map.setZoom(oldZoom);
    }
  }

  /* ---------- 启动 ---------- */
  loadConfig();
  renderStyles();
  syncTuneUI();
  lastTextOn = $('#f-text').checked;
  syncTextSub();
  renderPlans();
  if (state.tuneMode) {
    $$('.sp-tab').forEach(function (t) {
      t.classList.toggle('is-active', t.dataset.group === 'tune');
    });
    $('#style-list').hidden = true;
    $('#tune-panel').hidden = false;
  }
  if (state.key) {
    showPlaceholder(false);
    bootMap(false);
  } else {
    showPlaceholder(true);
  }
})();
