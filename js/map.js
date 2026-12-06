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
  const BITMAP_SCALE = 2; // 2000x1360 Retina 高清離屏點陣地圖（徹底免疫三星瀏覽器強制深色模式反色 SVG！）

  let onCitySelectCb = null;
  let currentSvg = null;
  let currentCanvas = null;
  let offscreenBitmap = null;
  let renderSeq = 0;
  let resizeObserver = null;
  let cleanupWindowPan = null;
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

  // 將高清離屏點陣輿圖依目前 viewBox 精準對應 preserveAspectRatio="xMidYMid meet" 繪至可見畫布
  function drawCanvasFrame() {
    if (!currentCanvas || !offscreenBitmap) return;
    const rect = currentCanvas.getBoundingClientRect();
    const cw = rect.width;
    const ch = rect.height;
    if (cw <= 0 || ch <= 0) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const pw = Math.max(1, Math.round(cw * dpr));
    const ph = Math.max(1, Math.round(ch * dpr));
    if (currentCanvas.width !== pw || currentCanvas.height !== ph) {
      currentCanvas.width = pw;
      currentCanvas.height = ph;
    }

    const ctx = currentCanvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    // 填滿暖色羊皮紙邊底（避免任何黑邊或反色留白）
    ctx.fillStyle = '#d9c59d';
    ctx.fillRect(0, 0, pw, ph);

    const scale = Math.min(cw / viewBox.w, ch / viewBox.h);
    const drawX = (cw - viewBox.w * scale) / 2;
    const drawY = (ch - viewBox.h * scale) / 2;

    // 使用與 SVG preserveAspectRatio="xMidYMid meet" 完全一致的座標映射繪製整張輿圖，
    // 讓上下左右溢出區也能顯示完整地圖，零留白黑邊，且與透明互動層 0 誤差對齊！
    const destX = (drawX - viewBox.x * scale) * dpr;
    const destY = (drawY - viewBox.y * scale) * dpr;
    const destW = BASE_W * scale * dpr;
    const destH = BASE_H * scale * dpr;

    ctx.drawImage(offscreenBitmap, 0, 0, offscreenBitmap.width, offscreenBitmap.height, destX, destY, destW, destH);
    ctx.restore();
  }

  function applyViewBox() {
    if (!currentSvg) return;
    clampViewBox(viewBox);
    currentSvg.setAttribute('viewBox', `${viewBox.x.toFixed(1)} ${viewBox.y.toFixed(1)} ${viewBox.w.toFixed(1)} ${viewBox.h.toFixed(1)}`);
    drawCanvasFrame();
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
    if (cleanupWindowPan) {
      cleanupWindowPan();
      cleanupWindowPan = null;
    }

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
      const meetScale = Math.min(rect.width / viewBox.w, rect.height / viewBox.h);
      if (meetScale <= 0) return;
      viewBox.x = startVbX - dxPx / meetScale;
      viewBox.y = startVbY - dyPx / meetScale;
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
    const onWinMove = (e) => { if (dragging) onMove(e.clientX, e.clientY); };
    const onWinUp = () => { if (dragging) onEnd(); };
    window.addEventListener('mousemove', onWinMove);
    window.addEventListener('mouseup', onWinUp);
    cleanupWindowPan = () => {
      window.removeEventListener('mousemove', onWinMove);
      window.removeEventListener('mouseup', onWinUp);
    };
  }

  // 將完整視覺 SVG 轉繪成 2× 高清點陣圖，徹底避開三星瀏覽器對 SVG 元素的強制深色反色濾鏡
  function rasterizeVisualSvg(visualSvg, onReady) {
    const seq = ++renderSeq;
    try {
      const xml = new XMLSerializer().serializeToString(visualSvg);
      const blob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        URL.revokeObjectURL(url);
        if (seq !== renderSeq) return;
        try {
          const bmp = document.createElement('canvas');
          bmp.width = BASE_W * BITMAP_SCALE;
          bmp.height = BASE_H * BITMAP_SCALE;
          const bctx = bmp.getContext('2d');
          if (!bctx) return;
          bctx.fillStyle = '#ead7b4';
          bctx.fillRect(0, 0, bmp.width, bmp.height);
          bctx.drawImage(img, 0, 0, bmp.width, bmp.height);
          offscreenBitmap = bmp;
          drawCanvasFrame();
          if (onReady) onReady();
        } catch (err) {
          // 降級保留原始 SVG 顯示
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
      };
      img.src = url;
    } catch (err) {
      // 降級保留原始 SVG 顯示
    }
  }

  // 繪製強化版 3D 立體古風城郭建築（護城河、石拱橋、城牆垛口、角樓、三層飛簷金脊、烽火台與飄揚大帥旗）
  function drawFortressIcon(parent, tier, color, isPlayer, isSelected, buildingCount = 0) {
    const fg = el('g', { filter: 'url(#cityShadow)' }, parent);

    // 選中雙層發光光環／我方金暈底座
    if (isSelected) {
      el('ellipse', { cx: 0, cy: 11, rx: 41, ry: 15, fill: 'rgba(218, 56, 36, 0.28)', stroke: '#ffd966', 'stroke-width': 2.4, 'stroke-dasharray': '6 3' }, fg);
      el('ellipse', { cx: 0, cy: 11, rx: 33, ry: 11.5, fill: 'none', stroke: '#fff3c4', 'stroke-width': 1.2, opacity: 0.9 }, fg);
    } else if (isPlayer) {
      el('ellipse', { cx: 0, cy: 11, rx: 35, ry: 12.5, fill: 'rgba(232, 188, 84, 0.34)', stroke: 'rgba(255, 224, 130, 0.65)', 'stroke-width': 1.1 }, fg);
    }

    const stoneL = '#aba088';   // 向光青石磚
    const stoneR = '#6d614e';   // 背光石磚
    const stoneTop = '#cdc0a6'; // 城頭石道
    const ink = '#21160b';
    const eaveDark = '#29323d'; // 黛青琉璃瓦
    const gold = '#f2c864';

    if (tier === '大城') {
      // 護城河碧水＋水波反光
      el('polygon', { points: '0,19 -36,7 0,-6 36,7', fill: '#3f6d82', stroke: '#8fc1d4', 'stroke-width': 1, opacity: 0.78 }, fg);
      el('path', { d: 'M -24,9 Q -14,13 -4,15 M 6,15 Q 16,12 24,9', fill: 'none', stroke: '#b8e0ec', 'stroke-width': 0.9, opacity: 0.7 }, fg);
      // 3D 雄偉石基（雙面磚牆＋石紋）
      el('polygon', { points: '-30,5 0,15 0,-1 -30,-10', fill: stoneL, stroke: ink, 'stroke-width': 1.2 }, fg);
      el('polygon', { points: '0,15 30,5 30,-10 0,-1', fill: stoneR, stroke: ink, 'stroke-width': 1.2 }, fg);
      el('line', { x1: -29, y1: -3, x2: 0, y2: 6, stroke: '#7b6f59', 'stroke-width': 0.9 }, fg);
      el('line', { x1: -29, y1: 1, x2: 0, y2: 10.5, stroke: '#847861', 'stroke-width': 0.7 }, fg);
      el('line', { x1: 0, y1: 6, x2: 29, y2: -3, stroke: '#4d4334', 'stroke-width': 0.9 }, fg);
      el('line', { x1: 0, y1: 10.5, x2: 29, y2: 1, stroke: '#554a39', 'stroke-width': 0.7 }, fg);
      // 城頂石平台
      el('polygon', { points: '0,-1 -30,-10 0,-19 30,-10', fill: stoneTop, stroke: ink, 'stroke-width': 1 }, fg);
      // 城頭齒狀垛口（左排＋右排）
      for (let i = 0; i < 4; i++) {
        const lx = -27 + i * 6.5;
        const ly = -12 + i * 2;
        el('rect', { x: lx, y: ly, width: 3.6, height: 3.2, fill: '#dfd3bc', stroke: ink, 'stroke-width': 0.6 }, fg);
        const rx = 23.4 - i * 6.5;
        const ry = -12 + i * 2;
        el('rect', { x: rx, y: ry, width: 3.6, height: 3.2, fill: '#8e816b', stroke: ink, 'stroke-width': 0.6 }, fg);
      }
      // 石拱橋＋朱紅銅釘皇城大門
      el('polygon', { points: '-8,18 -2,14 4,16 -2,20', fill: '#cbbba0', stroke: ink, 'stroke-width': 0.7 }, fg);
      el('path', { d: 'M -7,13 L -7,5 Q -3.5,1.5 0,4.5 L 0,15 Z', fill: '#6b1912', stroke: gold, 'stroke-width': 1.1 }, fg);
      el('circle', { cx: -4.5, cy: 8.5, r: 0.7, fill: gold }, fg);
      el('circle', { cx: -2, cy: 9.2, r: 0.7, fill: gold }, fg);

      // 左右雙層角樓（帶飛簷與燈火）
      el('rect', { x: -29, y: -19, width: 9, height: 10, fill: '#962920', stroke: ink, 'stroke-width': 0.9 }, fg);
      el('rect', { x: -26, y: -16, width: 3, height: 3.5, fill: '#ffe182' }, fg);
      el('path', { d: 'M -33,-18 Q -24.5,-24 -24.5,-26 Q -24.5,-24 -16,-18 L -19,-16.5 L -30,-16.5 Z', fill: color, stroke: '#ffe79e', 'stroke-width': 1 }, fg);

      el('rect', { x: 20, y: -19, width: 9, height: 10, fill: '#752019', stroke: ink, 'stroke-width': 0.9 }, fg);
      el('rect', { x: 23, y: -16, width: 3, height: 3.5, fill: '#ffe182' }, fg);
      el('path', { d: 'M 16,-18 Q 24.5,-24 24.5,-26 Q 24.5,-24 33,-18 L 30,-16.5 L 19,-16.5 Z', fill: color, stroke: '#ffe79e', 'stroke-width': 1 }, fg);

      // 中央主殿下層朱紅殿身＋三扇暖金大窗＋迴廊金欄
      el('rect', { x: -15, y: -23, width: 30, height: 13, fill: '#92231b', stroke: ink, 'stroke-width': 1.1 }, fg);
      el('rect', { x: -11, y: -20, width: 5, height: 6, rx: 0.8, fill: '#ffe07d', stroke: '#692014', 'stroke-width': 0.6 }, fg);
      el('rect', { x: -2.5, y: -20, width: 5, height: 6, rx: 0.8, fill: '#ffea99', stroke: '#692014', 'stroke-width': 0.6 }, fg);
      el('rect', { x: 6, y: -20, width: 5, height: 6, rx: 0.8, fill: '#ffe07d', stroke: '#692014', 'stroke-width': 0.6 }, fg);
      el('line', { x1: -15, y1: -11.5, x2: 15, y2: -11.5, stroke: gold, 'stroke-width': 1.2 }, fg);

      // 第一層黛青重簷（翹角飛簷＋金脊）
      el('path', { d: 'M -24,-21 Q -13,-24 -10,-28 L 10,-28 Q 13,-24 24,-21 L 19,-19 L -19,-19 Z', fill: eaveDark, stroke: gold, 'stroke-width': 1.2 }, fg);
      // 第二層皇殿＋窗光
      el('rect', { x: -10, y: -35, width: 20, height: 8, fill: '#ab2b21', stroke: ink, 'stroke-width': 1 }, fg);
      el('rect', { x: -6.5, y: -33, width: 4, height: 4, fill: '#ffe794' }, fg);
      el('rect', { x: 2.5, y: -33, width: 4, height: 4, fill: '#ffe794' }, fg);
      // 頂層勢力色大廡殿頂＋翹角飛簷＋金鴟吻寶頂
      el('path', { d: 'M -20,-33 Q -9,-40 0,-46 Q 9,-40 20,-33 L 14,-31 L -14,-31 Z', fill: color, stroke: '#ffebaa', 'stroke-width': 1.4 }, fg);
      el('line', { x1: -7, y1: -41, x2: 7, y2: -41, stroke: '#ffe799', 'stroke-width': 1.6 }, fg);
      el('circle', { cx: 0, cy: -47.5, r: 3, fill: '#ffdf6b', stroke: ink, 'stroke-width': 0.9 }, fg);
    } else if (tier === '中城') {
      // 淡青護城水溝
      el('polygon', { points: '0,17 -29,7 0,-4 29,7', fill: '#476f80', opacity: 0.58 }, fg);
      // 3D 立體郡城磚牆＋石紋
      el('polygon', { points: '-25,5 0,14 0,0 -25,-8', fill: stoneL, stroke: ink, 'stroke-width': 1.1 }, fg);
      el('polygon', { points: '0,14 25,5 25,-8 0,0', fill: stoneR, stroke: ink, 'stroke-width': 1.1 }, fg);
      el('line', { x1: -24, y1: -1.5, x2: 0, y2: 7, stroke: '#7b6f59', 'stroke-width': 0.8 }, fg);
      el('line', { x1: 0, y1: 7, x2: 24, y2: -1.5, stroke: '#4d4334', 'stroke-width': 0.8 }, fg);
      el('polygon', { points: '0,0 -25,-8 0,-16 25,-8', fill: stoneTop, stroke: ink, 'stroke-width': 1 }, fg);
      // 城頭垛口
      for (let i = 0; i < 3; i++) {
        el('rect', { x: -22 + i * 7, y: -10 + i * 2.2, width: 3.5, height: 3, fill: '#dfd3bc', stroke: ink, 'stroke-width': 0.55 }, fg);
        el('rect', { x: 18.5 - i * 7, y: -10 + i * 2.2, width: 3.5, height: 3, fill: '#8e816b', stroke: ink, 'stroke-width': 0.55 }, fg);
      }
      // 朱紅拱門
      el('path', { d: 'M -6,12 L -6,5 Q -3,2 0,4.5 L 0,14 Z', fill: '#631912', stroke: gold, 'stroke-width': 0.9 }, fg);
      // 兩側耳樓
      el('rect', { x: -22, y: -15, width: 6, height: 7, fill: '#99896f', stroke: ink, 'stroke-width': 0.8 }, fg);
      el('polygon', { points: '-25,-14 -19,-19 -13,-14', fill: eaveDark, stroke: gold, 'stroke-width': 0.8 }, fg);
      el('rect', { x: 16, y: -15, width: 6, height: 7, fill: '#756750', stroke: ink, 'stroke-width': 0.8 }, fg);
      el('polygon', { points: '13,-14 19,-19 25,-14', fill: eaveDark, stroke: gold, 'stroke-width': 0.8 }, fg);
      // 雙層箭樓主身＋暖黃燈火
      el('rect', { x: -12, y: -21, width: 24, height: 12, fill: '#85251c', stroke: ink, 'stroke-width': 1 }, fg);
      el('rect', { x: -8, y: -18, width: 4.5, height: 5, fill: '#ffe182' }, fg);
      el('rect', { x: 3.5, y: -18, width: 4.5, height: 5, fill: '#ffe182' }, fg);
      // 下簷＋上層飛簷主頂
      el('path', { d: 'M -18,-19 Q -9,-22 -7,-25 L 7,-25 Q 9,-22 18,-19 L 14,-17.5 L -14,-17.5 Z', fill: eaveDark, stroke: gold, 'stroke-width': 1 }, fg);
      el('rect', { x: -7, y: -30, width: 14, height: 6, fill: '#9c2c22', stroke: ink, 'stroke-width': 0.9 }, fg);
      el('path', { d: 'M -19,-28 Q -8,-35 0,-40 Q 8,-35 19,-28 L 13,-26.5 L -13,-26.5 Z', fill: color, stroke: '#ffebaa', 'stroke-width': 1.3 }, fg);
      el('circle', { cx: 0, cy: -41.2, r: 2.4, fill: '#ffdf6b', stroke: ink, 'stroke-width': 0.8 }, fg);
    } else {
      // 3D 雄關石堡＋垛口＋望樓＋燃燒烽火台
      el('polygon', { points: '-21,5 0,13 0,1 -21,-6', fill: stoneL, stroke: ink, 'stroke-width': 1.1 }, fg);
      el('polygon', { points: '0,13 21,5 21,-6 0,1', fill: stoneR, stroke: ink, 'stroke-width': 1.1 }, fg);
      el('polygon', { points: '0,1 -21,-6 0,-13 21,-6', fill: stoneTop, stroke: ink, 'stroke-width': 0.9 }, fg);
      // 城牆垛口
      for (let i = 0; i < 3; i++) {
        el('rect', { x: -18 + i * 5.8, y: -8 + i * 2, width: 3.2, height: 2.8, fill: '#dfd3bc', stroke: ink, 'stroke-width': 0.5 }, fg);
      }
      // 鐵門
      el('path', { d: 'M -4.5,11 L -4.5,5.5 Q -2.2,3.5 0,5.2 L 0,13 Z', fill: '#452414', stroke: gold, 'stroke-width': 0.8 }, fg);
      // 左側燃燒烽火台
      el('rect', { x: -19, y: -15, width: 5, height: 7, fill: '#7d6c55', stroke: ink, 'stroke-width': 0.8 }, fg);
      el('path', { d: 'M -19,-15 Q -16.5,-23 -14,-15 Z', fill: '#ff7b24' }, fg);
      el('path', { d: 'M -18,-15 Q -16.5,-20 -15,-15 Z', fill: '#ffe46b' }, fg);
      // 關城主望樓＋勢力色屋簷
      el('rect', { x: -9.5, y: -18, width: 19, height: 11, fill: '#755c42', stroke: ink, 'stroke-width': 1 }, fg);
      el('rect', { x: -4.5, y: -15, width: 9, height: 4.5, fill: '#ffd86b' }, fg);
      el('path', { d: 'M -16,-17 Q -7,-24 0,-29 Q 7,-24 16,-17 L 11,-15 L -11,-15 Z', fill: color, stroke: '#ffebaa', 'stroke-width': 1.2 }, fg);
      el('circle', { cx: 0, cy: -30.2, r: 2, fill: '#ffdf6b', stroke: ink, 'stroke-width': 0.7 }, fg);
    }

    // 若城池已興建特色設施，在屋簷上方點綴金色星徽（繁榮城郭感！）
    if (buildingCount > 0) {
      const starY = tier === '大城' ? -52 : tier === '中城' ? -46 : -35;
      const shown = Math.min(3, buildingCount);
      for (let i = 0; i < shown; i++) {
        const sx = (i - (shown - 1) / 2) * 8;
        el('circle', { cx: sx, cy: starY, r: 2.3, fill: '#ffe26a', stroke: '#6e3d05', 'stroke-width': 0.8 }, fg);
      }
    }

    // 城樓旁飄揚的大帥旗（更大、更鮮明、帶金穗邊）
    const flagX = tier === '大城' ? 25 : tier === '中城' ? 21 : 18;
    const flagTopY = tier === '大城' ? -48 : tier === '中城' ? -41 : -34;
    el('line', { x1: flagX, y1: 5, x2: flagX, y2: flagTopY, stroke: '#2c1b0e', 'stroke-width': 2.4 }, fg);
    el('circle', { cx: flagX, cy: flagTopY - 1, r: 2.2, fill: '#ffd966', stroke: ink, 'stroke-width': 0.7 }, fg);
    el('path', {
      d: `M ${flagX},${flagTopY} Q ${flagX + 11},${flagTopY - 1.5} ${flagX + 23},${flagTopY + 2} L ${flagX + 18.5},${flagTopY + 10.5} L ${flagX + 23},${flagTopY + 19} Q ${flagX + 11},${flagTopY + 16.5} ${flagX},${flagTopY + 17.5} Z`,
      fill: color, stroke: '#fff2c2', 'stroke-width': 1.4
    }, fg);
    return { flagX: flagX + 9.5, flagY: flagTopY + 13.2 };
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

    // 1. 底層高清點陣畫布（真正像素輸出，100% 免疫三星瀏覽器對 SVG 元素的強制深色反色！）
    const canvas = document.createElement('canvas');
    canvas.id = 'ancient-map-canvas';
    container.appendChild(canvas);
    currentCanvas = canvas;

    // 2. 上層透明互動＋動態特效 SVG（處理點擊、滑動、提示框、出征與城池爆光）
    const svg = el('svg', {
      viewBox: `${viewBox.x} ${viewBox.y} ${viewBox.w} ${viewBox.h}`,
      preserveAspectRatio: 'xMidYMid meet',
      id: 'ancient-map-svg'
    }, container);
    currentSvg = svg;

    // 3. 獨立組裝完整古風地圖＋20 座立體城池視覺 SVG（所有樣式內聯，離屏轉為 2× 高清點陣圖）
    const visualSvg = el('svg', {
      xmlns: SVG_NS,
      width: BASE_W,
      height: BASE_H,
      viewBox: `0 0 ${BASE_W} ${BASE_H}`
    });

    const defs = el('defs', {}, visualSvg);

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

    el('rect', { x: 0, y: 0, width: 1000, height: 680, fill: 'url(#parchmentGrad)' }, visualSvg);
    el('rect', { x: 0, y: 0, width: 1000, height: 680, fill: getSeasonTint(state.month) }, visualSvg);

    const grid = el('g', { stroke: '#8c6f4b', 'stroke-width': 0.5, opacity: 0.14 }, visualSvg);
    for (let x = 120; x < 900; x += 120) el('line', { x1: x, y1: 22, x2: x, y2: 658 }, grid);
    for (let y = 110; y < 650; y += 110) el('line', { x1: 22, y1: y, x2: 978, y2: y }, grid);

    el('path', {
      d: 'M 862,0 L 1000,0 L 1000,680 L 845,680 Q 892,600 942,540 Q 960,460 886,390 Q 860,320 886,250 Q 852,180 862,110 Q 842,50 862,0 Z',
      fill: 'url(#seaGrad)'
    }, visualSvg);

    const mtLayer = el('g', {}, visualSvg);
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
    el('path', { d: yellowRiver, fill: 'none', stroke: '#d6bc8a', 'stroke-width': 11, opacity: 0.55, 'stroke-linecap': 'round' }, visualSvg);
    el('path', { d: yellowRiver, fill: 'none', stroke: '#5d8396', 'stroke-width': 6, opacity: 0.68, 'stroke-linecap': 'round' }, visualSvg);

    const yangtzeRiver = 'M 130,565 Q 250,590 365,580 Q 470,555 565,520 Q 670,485 775,455 Q 860,430 945,425';
    el('path', { d: yangtzeRiver, fill: 'none', stroke: '#c9b38b', 'stroke-width': 13, opacity: 0.55, 'stroke-linecap': 'round' }, visualSvg);
    el('path', { d: yangtzeRiver, fill: 'none', stroke: '#4c778f', 'stroke-width': 7.5, opacity: 0.72, 'stroke-linecap': 'round' }, visualSvg);

    const serifFont = '"Noto Serif TC", "Noto Serif CJK TC", "DFKai-SB", "PMingLiU", serif';
    const sansFont = '"Noto Sans TC", "Noto Sans CJK TC", "Microsoft JhengHei", "PingFang TC", sans-serif';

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
        'font-family': serifFont,
        'font-weight': 700
      }, visualSvg);
      t.textContent = lb.text;
    });

    el('rect', { x: 12, y: 12, width: 976, height: 656, fill: 'none', stroke: '#7d5f3b', 'stroke-width': 2.6, opacity: 0.78 }, visualSvg);
    el('rect', { x: 18, y: 18, width: 964, height: 644, fill: 'none', stroke: '#b88b44', 'stroke-width': 1, 'stroke-dasharray': '5 4', opacity: 0.62 }, visualSvg);
    [[18, 18, 1, 1], [982, 18, -1, 1], [18, 662, 1, -1], [982, 662, -1, -1]].forEach(([cx, cy, sx, sy]) => {
      el('path', {
        d: `M ${cx},${cy + 20 * sy} L ${cx},${cy} L ${cx + 20 * sx},${cy}`,
        fill: 'none', stroke: '#9b2b22', 'stroke-width': 3, opacity: 0.72
      }, visualSvg);
    });

    const titleBox = el('g', { transform: 'translate(32, 30)' }, visualSvg);
    el('rect', { x: 0, y: 0, width: 152, height: 58, rx: 5, fill: 'rgba(250, 242, 224, 0.92)', stroke: '#8c6f4b', 'stroke-width': 1.4 }, titleBox);
    el('rect', { x: 8, y: 10, width: 26, height: 38, rx: 3, fill: '#a82820' }, titleBox);
    const sealT1 = el('text', { x: 21, y: 26, 'text-anchor': 'middle', fill: '#fff8eb', 'font-size': 12, 'font-family': serifFont, 'font-weight': 700 }, titleBox);
    sealT1.textContent = '天';
    const sealT2 = el('text', { x: 21, y: 42, 'text-anchor': 'middle', fill: '#fff8eb', 'font-size': 12, 'font-family': serifFont, 'font-weight': 700 }, titleBox);
    sealT2.textContent = '下';
    const t1 = el('text', { x: 92, y: 26, 'text-anchor': 'middle', fill: '#3b2917', 'font-size': 17, 'font-family': serifFont, 'font-weight': 700 }, titleBox);
    t1.textContent = '九州輿地圖';
    const t2 = el('text', { x: 92, y: 45, 'text-anchor': 'middle', fill: '#a82820', 'font-size': 12, 'font-family': sansFont, 'font-weight': 700 }, titleBox);
    t2.textContent = state.scenarioName;

    const compass = el('g', { transform: 'translate(925, 608)', opacity: 0.65 }, visualSvg);
    el('circle', { r: 26, fill: 'rgba(248, 240, 220, 0.58)', stroke: '#7a5c3a', 'stroke-width': 1.3 }, compass);
    el('polygon', { points: '0,-18 4,-3 0,-6 -4,-3', fill: '#a82820' }, compass);
    el('polygon', { points: '0,18 4,3 0,6 -4,3', fill: '#5a4632' }, compass);
    [['北', 0, -29], ['南', 0, 36], ['東', 32, 4], ['西', -32, 4]].forEach(([ch, x, y]) => {
      const ct = el('text', { x, y, 'text-anchor': 'middle', fill: '#4e3922', 'font-size': 11, 'font-family': serifFont, 'font-weight': 700 }, compass);
      ct.textContent = ch;
    });

    // 城際官道（直接寫死內聯屬性，確保轉點陣後樣式 100% 精準呈現）
    const roadLayer = el('g', { id: 'map-roads' }, visualSvg);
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
        const roadAttrs = isAdjToSelected
          ? { x1: c1.x, y1: c1.y, x2: c2.x, y2: c2.y, stroke: '#c9372c', 'stroke-width': 4, opacity: 0.95, 'stroke-linecap': 'round' }
          : { x1: c1.x, y1: c1.y, x2: c2.x, y2: c2.y, stroke: '#8c704c', 'stroke-width': 2.5, 'stroke-dasharray': '6 4', opacity: 0.72 };
        el('line', roadAttrs, roadLayer);
      });
    });

    // 20 座 3D 立體古風城郭＋高對比雙行清晰名牌（繪製於離屏點陣層）＋同步建立透明觸控感應層
    const cityLayer = el('g', { id: 'map-cities' }, visualSvg);
    const hitLayer = el('g', { id: 'map-hit-layer' }, svg);

    GameData.CITIES.forEach(meta => {
      const city = state.cities[meta.id];
      city.x = meta.x;
      city.y = meta.y;
      const faction = state.factions[city.owner];
      const color = faction ? faction.color : '#777';
      const isSelected = city.id === selectedCityId;
      const isPlayer = city.owner === state.playerFaction;

      const g = el('g', {
        'data-city': city.id,
        transform: `translate(${meta.x}, ${meta.y})`
      }, cityLayer);

      // 古風飛簷城樓＋帥旗
      const bCount = Array.isArray(city.buildings) ? city.buildings.length : 0;
      const flagPos = drawFortressIcon(g, city.tier, color, isPlayer, isSelected, bCount);
      const leaderChar = faction ? faction.name.slice(0, 1) : '空';
      const flagText = el('text', {
        x: flagPos.flagX, y: flagPos.flagY,
        'text-anchor': 'middle',
        fill: '#ffffff',
        'font-size': 12.5,
        'font-family': serifFont,
        'font-weight': 700
      }, g);
      flagText.textContent = leaderChar;

      // 委任方針小徽章（農／軍／衡）掛於城樓左上角
      if (isPlayer && (city.delegated || (city.policy && city.policy !== 'manual'))) {
        const pol = city.policy || 'balanced';
        const pColor = pol === 'domestic' ? '#2a7d4f' : pol === 'military' ? '#c94a1f' : '#2b6f8f';
        const pChar = pol === 'domestic' ? '農' : pol === 'military' ? '軍' : '衡';
        el('circle', { cx: -26, cy: -26, r: 9.5, fill: pColor, stroke: '#fff3cf', 'stroke-width': 1.6 }, g);
        const dt = el('text', { x: -26, y: -21.5, 'text-anchor': 'middle', fill: '#fff', 'font-size': 11, 'font-family': sansFont, 'font-weight': 700 }, g);
        dt.textContent = pChar;
      }

      // 強化雙層金框古風城名牌匾（深漆底＋銅釘角飾＋純白城名＋亮金兵力）
      const plaqueY = 14;
      el('rect', {
        x: -44, y: plaqueY, width: 88, height: 35, rx: 6,
        fill: isSelected ? '#9a1a12' : '#191109',
        stroke: isSelected ? '#ffe88c' : '#d9b260',
        'stroke-width': isSelected ? 2.2 : 1.5
      }, g);
      el('rect', {
        x: -41.5, y: plaqueY + 2.2, width: 83, height: 30.6, rx: 4.2,
        fill: 'none',
        stroke: isSelected ? 'rgba(255, 240, 175, 0.55)' : 'rgba(217, 178, 96, 0.35)',
        'stroke-width': 0.8
      }, g);

      // 左側勢力色識別條＋右上銅釘裝飾
      el('rect', {
        x: -43, y: plaqueY + 1, width: 6.5, height: 33, rx: 4,
        fill: color
      }, g);
      el('circle', { cx: 39, cy: plaqueY + 5, r: 1.3, fill: '#f2cf78' }, g);
      el('circle', { cx: 39, cy: plaqueY + 30, r: 1.3, fill: '#f2cf78' }, g);

      // 第一行：城名（純白無描邊，極致銳利）
      const nameTxt = el('text', {
        x: 3, y: plaqueY + 16,
        'text-anchor': 'middle',
        fill: '#ffffff',
        'font-size': 15,
        'font-family': sansFont,
        'font-weight': 700,
        'letter-spacing': '1px'
      }, g);
      nameTxt.textContent = city.name;

      // 第二行：兵力（亮金純淨字體，深淺模式皆清晰！）
      const troopTxt = el('text', {
        x: 3, y: plaqueY + 30.2,
        'text-anchor': 'middle',
        fill: '#ffde7d',
        'font-size': 11.8,
        'font-family': sansFont,
        'font-weight': 700
      }, g);
      troopTxt.textContent = `${(city.troops / 1000).toFixed(1)}k 兵`;

      // 上層透明觸控與懸停感應區（點擊精準對應每座城池）
      const hitG = el('g', {
        class: 'city-node',
        'data-city': city.id,
        transform: `translate(${meta.x}, ${meta.y})`
      }, hitLayer);
      el('rect', { x: -46, y: -44, width: 92, height: 94, fill: 'transparent' }, hitG);
      hitG.addEventListener('click', () => {
        if (svg._justDragged) return;
        if (onCitySelectCb) onCitySelectCb(city.id);
      });
      hitG.addEventListener('mouseenter', (ev) => showTooltip(ev, state, city));
      hitG.addEventListener('mousemove', (ev) => moveTooltip(ev));
      hitG.addEventListener('mouseleave', hideTooltip);
    });

    // 若已有上一張高清點陣圖，立即繪製避免切換閃爍；若為首次開啟則先暫顯降級圖層，轉圖完成（約 10ms）即切換為點陣畫布
    let fallbackNode = null;
    if (offscreenBitmap) {
      drawCanvasFrame();
    } else {
      fallbackNode = visualSvg.cloneNode(true);
      fallbackNode.setAttribute('pointer-events', 'none');
      svg.insertBefore(fallbackNode, hitLayer);
    }

    rasterizeVisualSvg(visualSvg, () => {
      if (fallbackNode && fallbackNode.parentNode) {
        fallbackNode.parentNode.removeChild(fallbackNode);
      }
    });

    // 監聽容器尺寸變化（展開「↕大圖」或旋轉手機時立即重繪高清畫布）
    if (resizeObserver) {
      resizeObserver.disconnect();
      resizeObserver = null;
    }
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => drawCanvasFrame());
      resizeObserver.observe(container);
    }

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
        // 兵臨城下撞擊光環！
        const ring = el('circle', {
          cx: toCity.x, cy: toCity.y, r: 22,
          fill: 'none', stroke: '#ffd86b', 'stroke-width': 5, opacity: 0.95,
          class: 'map-fx-ring'
        }, animLayer);
        void ring;
        setTimeout(finishOnce, 200);
      }
    }
    requestAnimationFrame(step);
    // 保底機制：避免手機省電模式下動畫暫停而卡住進不了戰場
    setTimeout(finishOnce, duration + 320);
  }

  // 在指定城池上播放即時動態特效（內政閃光、火計烈焰、內應暗紋、攻克城池煙火！）
  function playCityEffect(city, type = 'gold', labelText = '') {
    if (!city) return;
    const animLayer = document.getElementById('map-anim-layer');
    if (!animLayer) return;

    const palette = {
      gold:    { stroke: '#f5b82e', fill: '#ffe58f', badgeBg: '#7a4a06', icon: '✨' },
      fire:    { stroke: '#e8431a', fill: '#ff9642', badgeBg: '#8c1c11', icon: '🔥' },
      spy:     { stroke: '#8c45cc', fill: '#d6a8ff', badgeBg: '#4a1b7a', icon: '🚪' },
      capture: { stroke: '#e02820', fill: '#ffd75e', badgeBg: '#991810', icon: '🚩' }
    }[type] || { stroke: '#f5b82e', fill: '#ffe58f', badgeBg: '#7a4a06', icon: '✨' };

    const g = el('g', { transform: `translate(${city.x}, ${city.y})`, class: 'map-city-fx-group' }, animLayer);

    // 擴散衝擊光環（攻城勝利雙重光環！）
    el('circle', { r: 22, fill: 'none', stroke: palette.stroke, 'stroke-width': type === 'capture' ? 6 : 4, class: 'map-fx-ring' }, g);
    if (type === 'capture' || type === 'fire') {
      el('circle', { r: 16, fill: 'none', stroke: palette.fill, 'stroke-width': 3.5, class: 'map-fx-ring map-fx-ring-delay' }, g);
    }

    // 放射火花／星芒粒子（6～8 顆輕量圓點）
    const count = type === 'capture' ? 8 : 6;
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count;
      const dist = type === 'capture' ? 46 : 34;
      const tx = (Math.cos(ang) * dist).toFixed(1);
      const ty = (Math.sin(ang) * dist).toFixed(1);
      const dot = el('circle', { r: type === 'capture' ? 4.5 : 3.5, fill: i % 2 === 0 ? palette.fill : palette.stroke, class: 'map-fx-spark' }, g);
      dot.style.setProperty('--tx', `${tx}px`);
      dot.style.setProperty('--ty', `${ty}px`);
    }

    // 上浮文字標籤
    if (labelText) {
      const fg = el('g', { class: 'map-fx-float-label' }, g);
      const fullTxt = `${palette.icon} ${labelText}`;
      const w = Math.max(76, fullTxt.length * 12 + 16);
      el('rect', { x: -w / 2, y: -56, width: w, height: 24, rx: 12, fill: palette.badgeBg, stroke: palette.fill, 'stroke-width': 1.5 }, fg);
      const txt = el('text', { x: 0, y: -40, 'text-anchor': 'middle', fill: '#fffdf5', 'font-size': 13.5, 'font-weight': 800 }, fg);
      txt.textContent = fullTxt;
    }

    setTimeout(() => {
      if (g.parentNode) g.parentNode.removeChild(g);
    }, 1150);
  }

  return {
    render,
    animateMarch,
    playCityEffect,
    zoomBy,
    resetFit,
    focusCity(city) {
      if (!city) return;
      userHasPanned = false;
      focusOnPoint(city.x, city.y, isMobileViewport() ? 1.72 : 1.0);
    }
  };
})();
