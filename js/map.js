/* ==========================================================================
   三國志：群雄霸業 — 古風山水輿圖渲染器 3.0
   重大視覺升級：
   - 20 座城池全面重繪為「古風飛簷城樓建築」（大城三層皇城／中城雙層箭樓／小城關隘）
   - 高對比深墨金框雙行城名牌（抗手機深色模式反色，城名與兵力 100% 銳利清晰！）
   - 單指拖曳滑動＋放大縮小＋自動聚焦
   ========================================================================== */

window.MapView = (function () {
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const BASE_W = 1000;
  const BASE_H = 680;

  let onCitySelectCb = null;
  let currentSvg = null;
  let viewBox = { x: 0, y: 0, w: BASE_W, h: BASE_H };
  let userHasPanned = false;
  let lastFocusedCityId = null;

  function isMobileViewport() {
    return window.innerWidth <= 860;
  }

  function el(tag, attrs, parent) {
    const node = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, String(v)));
    }
    if (parent) parent.appendChild(node);
    return node;
  }

  function getSeasonTint(month) {
    if (month >= 3 && month <= 5) return 'rgba(116, 170, 96, 0.08)';
    if (month >= 6 && month <= 8) return 'rgba(214, 138, 52, 0.09)';
    if (month >= 9 && month <= 11) return 'rgba(196, 114, 38, 0.11)';
    return 'rgba(98, 146, 192, 0.12)';
  }

  function clampViewBox(vb) {
    vb.w = Math.max(360, Math.min(BASE_W, vb.w));
    vb.h = vb.w * (BASE_H / BASE_W);
    vb.x = Math.max(0, Math.min(BASE_W - vb.w, vb.x));
    vb.y = Math.max(0, Math.min(BASE_H - vb.h, vb.y));
    return vb;
  }

  function applyViewBox() {
    if (!currentSvg) return;
    clampViewBox(viewBox);
    currentSvg.setAttribute('viewBox', `${viewBox.x.toFixed(1)} ${viewBox.y.toFixed(1)} ${viewBox.w.toFixed(1)} ${viewBox.h.toFixed(1)}`);
  }

  function focusOnPoint(cx, cy, zoomFactor) {
    const w = BASE_W / zoomFactor;
    const h = BASE_H / zoomFactor;
    viewBox = clampViewBox({ x: cx - w / 2, y: cy - h / 2, w, h });
    applyViewBox();
  }

  function zoomBy(multiplier) {
    userHasPanned = true;
    const cx = viewBox.x + viewBox.w / 2;
    const cy = viewBox.y + viewBox.h / 2;
    viewBox.w = viewBox.w / multiplier;
    viewBox.h = viewBox.h / multiplier;
    viewBox.x = cx - viewBox.w / 2;
    viewBox.y = cy - viewBox.h / 2;
    applyViewBox();
  }

  function resetFit() {
    userHasPanned = true;
    viewBox = { x: 0, y: 0, w: BASE_W, h: BASE_H };
    applyViewBox();
  }

  function attachPanEvents(svg) {
    let dragging = false;
    let moved = false;
    let startClientX = 0;
    let startClientY = 0;
    let startVbX = 0;
    let startVbY = 0;

    function onStart(cx, cy) {
      dragging = true;
      moved = false;
      startClientX = cx;
      startClientY = cy;
      startVbX = viewBox.x;
      startVbY = viewBox.y;
    }

    function onMove(cx, cy) {
      if (!dragging) return;
      const dxPx = cx - startClientX;
      const dyPx = cy - startClientY;
      if (Math.abs(dxPx) > 5 || Math.abs(dyPx) > 5) moved = true;
      if (!moved) return;
      userHasPanned = true;
      const rect = svg.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const scaleX = viewBox.w / rect.width;
      const scaleY = viewBox.h / rect.height;
      viewBox.x = startVbX - dxPx * scaleX;
      viewBox.y = startVbY - dyPx * scaleY;
      applyViewBox();
    }

    function onEnd() {
      dragging = false;
      setTimeout(() => { svg._justDragged = false; }, 60);
      if (moved) svg._justDragged = true;
    }

    svg.addEventListener('touchstart', (e) => {
      if (e.touches.length === 1) onStart(e.touches[0].clientX, e.touches[0].clientY);
    }, { passive: true });
    svg.addEventListener('touchmove', (e) => {
      if (e.touches.length === 1 && dragging) onMove(e.touches[0].clientX, e.touches[0].clientY);
    }, { passive: true });
    svg.addEventListener('touchend', onEnd, { passive: true });

    svg.addEventListener('mousedown', (e) => { if (e.button === 0) onStart(e.clientX, e.clientY); });
    window.addEventListener('mousemove', (e) => { if (dragging) onMove(e.clientX, e.clientY); });
    window.addEventListener('mouseup', () => { if (dragging) onEnd(); });
  }

  // 繪製 3D 等角立體古風城郭建築（帶石磚城牆陰影、角樓、銅釘拱門、樓閣暖燈火與飛簷金脊）
  function drawFortressIcon(parent, tier, color, isPlayer, isSelected) {
    const fg = el('g', { filter: 'url(#cityShadow)' }, parent);

    // 選中發光底座／我方金環底座
    if (isSelected) {
      el('ellipse', { cx: 0, cy: 11, rx: 35, ry: 12.5, fill: 'rgba(218, 56, 36, 0.32)', stroke: '#ffd659', 'stroke-width': 2.2, 'stroke-dasharray': '5 3' }, fg);
    } else if (isPlayer) {
      el('ellipse', { cx: 0, cy: 11, rx: 30, ry: 10, fill: 'rgba(232, 188, 84, 0.34)' }, fg);
    }

    const stoneL = '#9e8f75';   // 向光石磚面
    const stoneR = '#6e604b';   // 背光石磚面
    const stoneTop = '#bfb195'; // 城頭走道
    const ink = '#24180d';
    const eaveDark = '#2d333b'; // 黛青古瓦

    if (tier === '大城') {
      // 護城河底座陰影
      el('polygon', { points: '0,16 -30,6 0,-4 30,6', fill: 'rgba(35, 58, 72, 0.35)' }, fg);
      // 3D 立體城基（左向光面＋右背光面）
      el('polygon', { points: '-26,5 0,14 0,0 -26,-8', fill: stoneL, stroke: ink, 'stroke-width': 1.2 }, fg);
      el('polygon', { points: '0,14 26,5 26,-8 0,0', fill: stoneR, stroke: ink, 'stroke-width': 1.2 }, fg);
      // 石磚紋理細線
      el('line', { x1: -25, y1: -1, x2: 0, y2: 7, stroke: '#7a6c55', 'stroke-width': 0.8 }, fg);
      el('line', { x1: 0, y1: 7, x2: 25, y2: -1, stroke: '#524635', 'stroke-width': 0.8 }, fg);
      // 城頂平台
      el('polygon', { points: '0,0 -26,-8 0,-16 26,-8', fill: stoneTop, stroke: ink, 'stroke-width': 1 }, fg);
      // 前方拱形城門（朱紅銅釘大門）
      el('path', { d: 'M -6,12 L -6,5 Q -3,2 0,4 L 0,14 Z', fill: '#5c1812', stroke: '#d6a54b', 'stroke-width': 0.9 }, fg);
      // 左右兩座立體角樓
      el('rect', { x: -24, y: -16, width: 7, height: 8, fill: '#b5a589', stroke: ink, 'stroke-width': 0.9 }, fg);
      el('polygon', { points: '-27,-15 -20.5,-21 -14,-15', fill: color, stroke: '#ffe49c', 'stroke-width': 0.9 }, fg);
      el('rect', { x: 17, y: -16, width: 7, height: 8, fill: '#87785e', stroke: ink, 'stroke-width': 0.9 }, fg);
      el('polygon', { points: '14,-15 20.5,-21 27,-15', fill: color, stroke: '#ffe49c', 'stroke-width': 0.9 }, fg);
      // 中央主殿樓身＋朱紅門柱＋暖黃燈火
      el('rect', { x: -12, y: -20, width: 24, height: 11, fill: '#8a231b', stroke: ink, 'stroke-width': 1.1 }, fg);
      el('rect', { x: -8, y: -17, width: 4, height: 5, fill: '#ffdc7d' }, fg);
      el('rect', { x: -2, y: -17, width: 4, height: 5, fill: '#ffdc7d' }, fg);
      el('rect', { x: 4, y: -17, width: 4, height: 5, fill: '#ffdc7d' }, fg);
      // 第一層黛青重簷（勢力色鑲邊）
      el('path', { d: 'M -20,-18 Q -10,-22 -8,-25 L 8,-25 Q 10,-22 20,-18 L 15,-16 L -15,-16 Z', fill: eaveDark, stroke: '#f0c665', 'stroke-width': 1.1 }, fg);
      // 上層皇殿＋頂層勢力色大屋頂＋金寶頂
      el('rect', { x: -8, y: -31, width: 16, height: 7, fill: '#a32b22', stroke: ink, 'stroke-width': 0.9 }, fg);
      el('rect', { x: -3, y: -29, width: 6, height: 3.5, fill: '#ffe48f' }, fg);
      el('path', { d: 'M -16,-29 Q -7,-35 0,-40 Q 7,-35 16,-29 L 11,-27 L -11,-27 Z', fill: color, stroke: '#ffe79e', 'stroke-width': 1.3 }, fg);
      el('circle', { cx: 0, cy: -41, r: 2.6, fill: '#ffd966', stroke: ink, 'stroke-width': 0.8 }, fg);
    } else if (tier === '中城') {
      // 3D 立體郡城（雙面磚牆＋朱門＋雙層箭樓）
      el('polygon', { points: '-22,5 0,13 0,0 -22,-7', fill: stoneL, stroke: ink, 'stroke-width': 1.1 }, fg);
      el('polygon', { points: '0,13 22,5 22,-7 0,0', fill: stoneR, stroke: ink, 'stroke-width': 1.1 }, fg);
      el('polygon', { points: '0,0 -22,-7 0,-14 22,-7', fill: stoneTop, stroke: ink, 'stroke-width': 0.9 }, fg);
      el('path', { d: 'M -5,11 L -5,5 Q -2.5,2.5 0,4.5 L 0,13 Z', fill: '#5c1812', stroke: '#d6a54b', 'stroke-width': 0.8 }, fg);
      // 主城箭樓＋燈火
      el('rect', { x: -10, y: -19, width: 20, height: 11, fill: '#7d261e', stroke: ink, 'stroke-width': 1 }, fg);
      el('rect', { x: -6, y: -16, width: 3.5, height: 4.5, fill: '#ffdc7d' }, fg);
      el('rect', { x: 2.5, y: -16, width: 3.5, height: 4.5, fill: '#ffdc7d' }, fg);
      // 飛簷屋頂
      el('path', { d: 'M -18,-17 Q -8,-24 0,-31 Q 8,-24 18,-17 L 13,-15 L -13,-15 Z', fill: color, stroke: '#ffe79e', 'stroke-width': 1.2 }, fg);
      el('circle', { cx: 0, cy: -32, r: 2.1, fill: '#ffd966' }, fg);
    } else {
      // 3D 邊塞關隘石堡＋烽火台
      el('polygon', { points: '-18,5 0,12 0,1 -18,-5', fill: stoneL, stroke: ink, 'stroke-width': 1.1 }, fg);
      el('polygon', { points: '0,12 18,5 18,-5 0,1', fill: stoneR, stroke: ink, 'stroke-width': 1.1 }, fg);
      el('polygon', { points: '0,1 -18,-5 0,-11 18,-5', fill: stoneTop, stroke: ink, 'stroke-width': 0.9 }, fg);
      el('rect', { x: -8, y: -15, width: 16, height: 10, fill: '#6e5840', stroke: ink, 'stroke-width': 1 }, fg);
      el('rect', { x: -3, y: -12, width: 6, height: 4, fill: '#ffcf66' }, fg);
      el('path', { d: 'M -14,-14 Q -6,-20 0,-25 Q 6,-20 14,-14 L 10,-12 L -10,-12 Z', fill: color, stroke: '#ffe79e', 'stroke-width': 1.1 }, fg);
    }

    // 城樓旁飄揚的大帥旗（清晰顯示勢力色＋姓氏單字！）
    const flagX = tier === '大城' ? 21 : 17;
    const flagTopY = tier === '大城' ? -42 : -34;
    el('line', { x1: flagX, y1: 4, x2: flagX, y2: flagTopY, stroke: '#2c1b0e', 'stroke-width': 2.2 }, fg);
    el('path', {
      d: `M ${flagX},${flagTopY} L ${flagX + 20},${flagTopY + 2} L ${flagX + 16},${flagTopY + 10} L ${flagX + 20},${flagTopY + 18} L ${flagX},${flagTopY + 16} Z`,
      fill: color, stroke: '#fff3cf', 'stroke-width': 1.2
    }, fg);
    return { flagX: flagX + 8.5, flagY: flagTopY + 12.5 };
  }

  function render(state, selectedCityId, callbacks) {
    onCitySelectCb = callbacks.onCitySelect;
    const container = document.getElementById('map-container');
    if (!container) return;
    container.innerHTML = '';

    const mobile = isMobileViewport();
    const selCity = state.cities[selectedCityId];

    if (mobile && selCity && (!userHasPanned || lastFocusedCityId !== selectedCityId)) {
      if (!userHasPanned) {
        const w = BASE_W / 1.72;
        const h = BASE_H / 1.72;
        viewBox = clampViewBox({ x: selCity.x - w / 2, y: selCity.y - h / 2, w, h });
      }
    } else if (!mobile && !userHasPanned) {
      viewBox = { x: 0, y: 0, w: BASE_W, h: BASE_H };
    }
    lastFocusedCityId = selectedCityId;

    const svg = el('svg', {
      viewBox: `${viewBox.x} ${viewBox.y} ${viewBox.w} ${viewBox.h}`,
      preserveAspectRatio: 'xMidYMid meet',
      id: 'ancient-map-svg'
    }, container);
    currentSvg = svg;

    const defs = el('defs', {}, svg);

    const bgGrad = el('radialGradient', { id: 'parchmentGrad', cx: '48%', cy: '46%', r: '68%' }, defs);
    el('stop', { offset: '0%', 'stop-color': '#f9efd9' }, bgGrad);
    el('stop', { offset: '55%', 'stop-color': '#ead7b4' }, bgGrad);
    el('stop', { offset: '100%', 'stop-color': '#cbb07f' }, bgGrad);

    const seaGrad = el('linearGradient', { id: 'seaGrad', x1: '0%', y1: '0%', x2: '100%', y2: '100%' }, defs);
    el('stop', { offset: '0%', 'stop-color': '#9bb8c2', 'stop-opacity': '0.52' }, seaGrad);
    el('stop', { offset: '100%', 'stop-color': '#658899', 'stop-opacity': '0.82' }, seaGrad);

    const mtGrad = el('linearGradient', { id: 'mtGrad', x1: '0%', y1: '0%', x2: '0%', y2: '100%' }, defs);
    el('stop', { offset: '0%', 'stop-color': '#6c795b', 'stop-opacity': '0.5' }, mtGrad);
    el('stop', { offset: '100%', 'stop-color': '#b49f78', 'stop-opacity': '0.06' }, mtGrad);

    const shadow = el('filter', { id: 'cityShadow', x: '-35%', y: '-35%', width: '170%', height: '170%' }, defs);
    el('feDropShadow', { dx: 0, dy: 2.5, stdDeviation: 2.2, 'flood-color': '#1a0f05', 'flood-opacity': '0.45' }, shadow);

    el('rect', { x: 0, y: 0, width: 1000, height: 680, fill: 'url(#parchmentGrad)' }, svg);
    el('rect', { x: 0, y: 0, width: 1000, height: 680, fill: getSeasonTint(state.month) }, svg);

    const grid = el('g', { stroke: '#8c6f4b', 'stroke-width': 0.5, opacity: 0.14 }, svg);
    for (let x = 120; x < 900; x += 120) el('line', { x1: x, y1: 22, x2: x, y2: 658 }, grid);
    for (let y = 110; y < 650; y += 110) el('line', { x1: 22, y1: y, x2: 978, y2: y }, grid);

    el('path', {
      d: 'M 862,0 L 1000,0 L 1000,680 L 845,680 Q 892,600 942,540 Q 960,460 886,390 Q 860,320 886,250 Q 852,180 862,110 Q 842,50 862,0 Z',
      fill: 'url(#seaGrad)'
    }, svg);

    const mtLayer = el('g', {}, svg);
    const peaks = [
      'M 65,152 Q 95,95 125,148 Q 145,105 175,152 Z',
      'M 555,158 Q 585,96 615,155 Q 635,112 662,158 Z',
      'M 278,348 Q 312,292 346,345 Q 378,288 416,348 Q 436,312 465,348 Z',
      'M 135,442 Q 168,366 202,438 Q 222,390 250,442 Z',
      'M 148,572 Q 182,510 218,570 Q 238,530 264,572 Z',
      'M 442,624 Q 478,568 514,622 Q 535,584 562,624 Z',
      'M 712,630 Q 748,572 786,628 Q 808,592 836,630 Z'
    ];
    peaks.forEach(d => {
      el('path', { d, fill: 'url(#mtGrad)', stroke: '#6c5a41', 'stroke-width': 1.2, 'stroke-opacity': 0.4 }, mtLayer);
    });

    const yellowRiver = 'M 68,205 Q 195,222 295,215 Q 395,180 455,225 Q 530,242 615,245 Q 720,235 852,204';
    el('path', { d: yellowRiver, fill: 'none', stroke: '#d6bc8a', 'stroke-width': 11, opacity: 0.55, 'stroke-linecap': 'round' }, svg);
    el('path', { d: yellowRiver, fill: 'none', stroke: '#5d8396', 'stroke-width': 6, opacity: 0.68, 'stroke-linecap': 'round' }, svg);

    const yangtzeRiver = 'M 130,565 Q 250,590 365,580 Q 470,555 565,520 Q 670,485 775,455 Q 860,430 945,425';
    el('path', { d: yangtzeRiver, fill: 'none', stroke: '#c9b38b', 'stroke-width': 13, opacity: 0.55, 'stroke-linecap': 'round' }, svg);
    el('path', { d: yangtzeRiver, fill: 'none', stroke: '#4c778f', 'stroke-width': 7.5, opacity: 0.72, 'stroke-linecap': 'round' }, svg);

    const labels = [
      { text: '黃　河', x: 455, y: 202, cls: 'water' },
      { text: '長　江', x: 638, y: 476, cls: 'water' },
      { text: '河　北', x: 720, y: 145, cls: 'region' },
      { text: '涼　州', x: 138, y: 235, cls: 'region' },
      { text: '中　原', x: 565, y: 295, cls: 'region' },
      { text: '西　蜀', x: 245, y: 452, cls: 'region' },
      { text: '荊　州', x: 585, y: 505, cls: 'region' },
      { text: '江　東', x: 856, y: 472, cls: 'region' },
      { text: '東　海', x: 942, y: 270, cls: 'water' }
    ];
    labels.forEach(lb => {
      const t = el('text', {
        x: lb.x, y: lb.y,
        'text-anchor': 'middle',
        fill: lb.cls === 'water' ? '#3d6378' : '#735739',
        opacity: lb.cls === 'water' ? 0.7 : 0.3,
        'font-size': lb.cls === 'water' ? 16 : 22,
        'font-family': '"Noto Serif TC", "DFKai-SB", serif',
        'font-weight': 700,
        'pointer-events': 'none'
      }, svg);
      t.textContent = lb.text;
    });

    el('rect', { x: 12, y: 12, width: 976, height: 656, fill: 'none', stroke: '#7d5f3b', 'stroke-width': 2.6, opacity: 0.78 }, svg);
    el('rect', { x: 18, y: 18, width: 964, height: 644, fill: 'none', stroke: '#b88b44', 'stroke-width': 1, 'stroke-dasharray': '5 4', opacity: 0.62 }, svg);
    [[18, 18, 1, 1], [982, 18, -1, 1], [18, 662, 1, -1], [982, 662, -1, -1]].forEach(([cx, cy, sx, sy]) => {
      el('path', {
        d: `M ${cx},${cy + 20 * sy} L ${cx},${cy} L ${cx + 20 * sx},${cy}`,
        fill: 'none', stroke: '#9b2b22', 'stroke-width': 3, opacity: 0.72
      }, svg);
    });

    const titleBox = el('g', { transform: 'translate(32, 30)', 'pointer-events': 'none' }, svg);
    el('rect', { x: 0, y: 0, width: 152, height: 58, rx: 5, fill: 'rgba(250, 242, 224, 0.9)', stroke: '#8c6f4b', 'stroke-width': 1.4 }, titleBox);
    el('rect', { x: 8, y: 10, width: 26, height: 38, rx: 3, fill: '#a82820' }, titleBox);
    const sealT1 = el('text', { x: 21, y: 26, 'text-anchor': 'middle', fill: '#fff8eb', 'font-size': 12, 'font-family': '"Noto Serif TC", serif', 'font-weight': 700 }, titleBox);
    sealT1.textContent = '天';
    const sealT2 = el('text', { x: 21, y: 42, 'text-anchor': 'middle', fill: '#fff8eb', 'font-size': 12, 'font-family': '"Noto Serif TC", serif', 'font-weight': 700 }, titleBox);
    sealT2.textContent = '下';
    const t1 = el('text', { x: 92, y: 26, 'text-anchor': 'middle', fill: '#3b2917', 'font-size': 17, 'font-family': '"Noto Serif TC", serif', 'font-weight': 700 }, titleBox);
    t1.textContent = '九州輿地圖';
    const t2 = el('text', { x: 92, y: 45, 'text-anchor': 'middle', fill: '#a82820', 'font-size': 12, 'font-weight': 700 }, titleBox);
    t2.textContent = state.scenarioName;

    const compass = el('g', { transform: 'translate(925, 608)', opacity: 0.65, 'pointer-events': 'none' }, svg);
    el('circle', { r: 26, fill: 'rgba(248, 240, 220, 0.58)', stroke: '#7a5c3a', 'stroke-width': 1.3 }, compass);
    el('polygon', { points: '0,-18 4,-3 0,-6 -4,-3', fill: '#a82820' }, compass);
    el('polygon', { points: '0,18 4,3 0,6 -4,3', fill: '#5a4632' }, compass);
    [['北', 0, -29], ['南', 0, 36], ['東', 32, 4], ['西', -32, 4]].forEach(([ch, x, y]) => {
      const ct = el('text', { x, y, 'text-anchor': 'middle', fill: '#4e3922', 'font-size': 11, 'font-family': '"Noto Serif TC", serif', 'font-weight': 700 }, compass);
      ct.textContent = ch;
    });

    // 城際官道
    const roadLayer = el('g', { id: 'map-roads' }, svg);
    const drawn = new Set();
    const selAdj = new Set(selCity ? selCity.adj : []);

    // 確保城池座標一律讀取最新地圖排版（連舊存檔也會立即生效不重疊！）
    const metaById = Object.fromEntries(GameData.CITIES.map(m => [m.id, m]));
    GameData.CITIES.forEach(c1 => {
      c1.adj.forEach(c2Id => {
        const key = [c1.id, c2Id].sort().join('--');
        if (drawn.has(key)) return;
        drawn.add(key);
        const c2 = metaById[c2Id];
        if (!c2) return;
        const isAdjToSelected = (c1.id === selectedCityId && selAdj.has(c2Id)) || (c2Id === selectedCityId && selAdj.has(c1.id));
        el('line', {
          x1: c1.x, y1: c1.y, x2: c2.x, y2: c2.y,
          class: isAdjToSelected ? 'road-line highlight' : 'road-line'
        }, roadLayer);
      });
    });

    // 20 座 3D 立體古風城郭＋高對比雙行清晰名牌
    const cityLayer = el('g', { id: 'map-cities' }, svg);
    GameData.CITIES.forEach(meta => {
      const city = state.cities[meta.id];
      city.x = meta.x;
      city.y = meta.y;
      const faction = state.factions[city.owner];
      const color = faction ? faction.color : '#777';
      const isSelected = city.id === selectedCityId;
      const isPlayer = city.owner === state.playerFaction;

      const g = el('g', {
        class: 'city-node',
        'data-city': city.id,
        transform: `translate(${meta.x}, ${meta.y})`
      }, cityLayer);

      // 加大觸控感應區
      el('rect', { x: -46, y: -38, width: 92, height: 84, fill: 'transparent' }, g);

      // 古風飛簷城樓＋帥旗
      const flagPos = drawFortressIcon(g, city.tier, color, isPlayer, isSelected);
      const leaderChar = faction ? faction.name.slice(0, 1) : '空';
      const flagText = el('text', {
        x: flagPos.flagX, y: flagPos.flagY,
        'text-anchor': 'middle',
        fill: '#ffffff',
        'font-size': 11.5,
        'font-family': '"Noto Serif TC", "DFKai-SB", serif',
        'font-weight': 700,
        'pointer-events': 'none'
      }, g);
      flagText.textContent = leaderChar;

      // 委任方針小徽章（農／軍／衡）掛於城樓左上角
      if (isPlayer && (city.delegated || (city.policy && city.policy !== 'manual'))) {
        const pol = city.policy || 'balanced';
        const pColor = pol === 'domestic' ? '#2a7d4f' : pol === 'military' ? '#c94a1f' : '#2b6f8f';
        const pChar = pol === 'domestic' ? '農' : pol === 'military' ? '軍' : '衡';
        el('circle', { cx: -22, cy: -22, r: 9.5, fill: pColor, stroke: '#fff', 'stroke-width': 1.6 }, g);
        const dt = el('text', { x: -22, y: -17.5, 'text-anchor': 'middle', fill: '#fff', 'font-size': 11, 'font-weight': 700 }, g);
        dt.textContent = pChar;
      }

      // 高對比雙行清晰城名牌匾（深墨底＋純白城名＋亮金兵力，完全不使用模糊描邊！）
      const plaqueY = 12;
      el('rect', {
        x: -42, y: plaqueY, width: 84, height: 34, rx: 6,
        fill: isSelected ? '#9e1c14' : '#1b130c',
        stroke: isSelected ? '#ffe484' : '#d6b062',
        'stroke-width': isSelected ? 2 : 1.4
      }, g);

      // 左側勢力色識別條
      el('rect', {
        x: -41, y: plaqueY + 1, width: 6, height: 32, rx: 4,
        fill: color
      }, g);

      // 第一行：城名（純白無描邊，極致銳利）
      const nameTxt = el('text', {
        x: 3, y: plaqueY + 15.5,
        'text-anchor': 'middle',
        fill: '#ffffff',
        'font-size': 14.5,
        'font-weight': 700,
        'letter-spacing': '1px',
        'pointer-events': 'none'
      }, g);
      nameTxt.textContent = city.name;

      // 第二行：兵力（亮金純淨字體，深淺模式皆清晰！）
      const troopTxt = el('text', {
        x: 3, y: plaqueY + 29.5,
        'text-anchor': 'middle',
        fill: '#ffd978',
        'font-size': 11.5,
        'font-weight': 700,
        'pointer-events': 'none'
      }, g);
      troopTxt.textContent = `${(city.troops / 1000).toFixed(1)}k 兵`;

      g.addEventListener('click', () => {
        if (svg._justDragged) return;
        if (onCitySelectCb) onCitySelectCb(city.id);
      });
      g.addEventListener('mouseenter', (ev) => showTooltip(ev, state, city));
      g.addEventListener('mousemove', (ev) => moveTooltip(ev));
      g.addEventListener('mouseleave', hideTooltip);
    });

    el('g', { id: 'map-anim-layer' }, svg);
    attachPanEvents(svg);
    renderLegend(state);
  }

  function renderLegend(state) {
    const legend = document.getElementById('map-legend');
    if (!legend) return;
    const counts = {};
    Object.values(state.cities).forEach(c => {
      counts[c.owner] = (counts[c.owner] || 0) + 1;
    });
    const activeFactions = Object.values(state.factions)
      .filter(f => counts[f.id] > 0)
      .sort((a, b) => (counts[b.id] || 0) - (counts[a.id] || 0));

    legend.innerHTML = activeFactions.map(f => `
      <span class="legend-item">
        <span class="flag-dot" style="background:${f.color}"></span>
        ${f.name}${f.id === state.playerFaction ? '(你)' : ''} ${counts[f.id]}城
      </span>
    `).join('');
  }

  function showTooltip(ev, state, city) {
    if (isMobileViewport()) return;
    const tip = document.getElementById('map-tooltip');
    if (!tip) return;
    const faction = state.factions[city.owner];
    const offCount = Object.values(state.officers).filter(o => o.cityId === city.id && o.factionId === city.owner).length;
    const isAlly = GameEngine.isAllied(state, state.playerFaction, city.owner);
    tip.innerHTML = `
      <div style="font-weight:700;font-size:14px;margin-bottom:3px;color:#ffd98a;">
        ${city.name}（${city.region}・${city.tier}）
      </div>
      <div>歸屬：<strong>${faction ? faction.name : '無主'}</strong> ${isAlly ? '<span style="color:#86e0a5">[同盟]</span>' : ''}</div>
      <div>兵力：${city.troops.toLocaleString()} ｜ 士氣：${city.morale}</div>
      <div>城防：${city.defense} ｜ 駐將：${offCount} 名</div>
      <div style="color:#cbb896;margin-top:2px;">${city.desc}</div>
    `;
    tip.classList.remove('hidden');
    moveTooltip(ev);
  }

  function moveTooltip(ev) {
    const tip = document.getElementById('map-tooltip');
    const stage = document.getElementById('map-stage');
    if (!tip || !stage) return;
    const rect = stage.getBoundingClientRect();
    let left = ev.clientX - rect.left + 16;
    let top = ev.clientY - rect.top + 14;
    if (left + 190 > rect.width) left = ev.clientX - rect.left - 185;
    if (top + 120 > rect.height) top = ev.clientY - rect.top - 115;
    tip.style.left = `${Math.max(8, left)}px`;
    tip.style.top = `${Math.max(8, top)}px`;
  }

  function hideTooltip() {
    const tip = document.getElementById('map-tooltip');
    if (tip) tip.classList.add('hidden');
  }

  function animateMarch(fromCity, toCity, factionColor, labelText, onDone) {
    const midX = (fromCity.x + toCity.x) / 2;
    const midY = (fromCity.y + toCity.y) / 2;
    if (isMobileViewport()) {
      focusOnPoint(midX, midY, 1.5);
    }

    const animLayer = document.getElementById('map-anim-layer');
    if (!animLayer) {
      if (onDone) onDone();
      return;
    }
    animLayer.innerHTML = '';

    el('line', {
      x1: fromCity.x, y1: fromCity.y, x2: toCity.x, y2: toCity.y,
      stroke: '#d43528', 'stroke-width': 6, 'stroke-dasharray': '10 6', opacity: 0.94
    }, animLayer);

    const token = el('g', { transform: `translate(${fromCity.x}, ${fromCity.y})` }, animLayer);
    el('circle', { r: 22, fill: factionColor, stroke: '#ffe294', 'stroke-width': 3.2 }, token);
    const icon = el('text', { x: 0, y: 6.5, 'text-anchor': 'middle', fill: '#fff', 'font-size': 18, 'font-weight': 700 }, token);
    icon.textContent = '⚔️';
    el('rect', { x: -42, y: -44, width: 84, height: 20, rx: 4, fill: '#1c120a', stroke: '#ffd978', 'stroke-width': 1.2 }, token);
    const lbl = el('text', { x: 0, y: -30, 'text-anchor': 'middle', fill: '#fff8eb', 'font-size': 13, 'font-weight': 700 }, token);
    lbl.textContent = labelText || '大軍出征';

    const duration = 850;
    const startTime = Date.now();
    let completed = false;

    function finishOnce() {
      if (completed) return;
      completed = true;
      animLayer.innerHTML = '';
      if (onDone) onDone();
    }

    function step() {
      if (completed) return;
      const t = Math.min(1, (Date.now() - startTime) / duration);
      const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      const cx = fromCity.x + (toCity.x - fromCity.x) * ease;
      const cy = fromCity.y + (toCity.y - fromCity.y) * ease;
      token.setAttribute('transform', `translate(${cx.toFixed(1)}, ${cy.toFixed(1)})`);
      if (t < 1) {
        requestAnimationFrame(step);
      } else {
        setTimeout(finishOnce, 120);
      }
    }
    requestAnimationFrame(step);
    // 保底機制：避免手機省電模式下動畫暫停而卡住進不了戰場
    setTimeout(finishOnce, duration + 250);
  }

  return {
    render,
    animateMarch,
    zoomBy,
    resetFit,
    focusCity(city) {
      if (!city) return;
      userHasPanned = false;
      focusOnPoint(city.x, city.y, isMobileViewport() ? 1.72 : 1.0);
    }
  };
})();
