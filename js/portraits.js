/* ==========================================================================
   三國志：群雄霸業 — 全體武將肖像立繪系統
   核心名將採用專屬古風水墨彩繪立繪，其餘名將與自創武將依造型繪製專屬古風肖像
   ========================================================================== */

window.PortraitKit = (function () {
  // 擁有專屬彩繪立繪（.jpg）的核心名將名單
  const PAINTED_IDS = new Set([
    'caocao', 'liubei', 'guanyu', 'zhangfei', 'zhugeliang', 'zhaoyun',
    'zhouyu', 'lubu', 'diaochan', 'sunquan', 'sunce', 'simayi',
    'zhangliao', 'xiahoudun', 'sunshangxiang'
  ]);

  const LADY_IDS = new Set(['diaochan', 'daqiao', 'xiaoqiao', 'sunshangxiang', 'huangyueying']);
  const ELDER_IDS = new Set(['huangzhong', 'huanggai', 'chengpu', 'yanyan', 'huangzu', 'zhangzhao', 'huatuo', 'liubiao', 'mateng', 'hansui', 'jiaxu']);
  const LORD_IDS = new Set(['caocao', 'liubei', 'sunce', 'sunquan', 'yuanshao', 'liubiao', 'liuzhang', 'mateng']);
  const FIERCE_IDS = new Set(['zhangfei', 'lubu', 'xuchu', 'dianwei', 'yanliang', 'wenchou', 'weiyan', 'pangde', 'ganning', 'zhoutai', 'custom_aide1']);

  const FACTION_PALETTE = {
    caocao:   { bg1: '#233b63', bg2: '#132038', robe: '#274d8c', trim: '#e2bc68' },
    liubei:   { bg1: '#1e5236', bg2: '#102c1d', robe: '#266e46', trim: '#e6c572' },
    sunce:    { bg1: '#75231d', bg2: '#3f110e', robe: '#a82e26', trim: '#f0c76e' },
    sunquan:  { bg1: '#75231d', bg2: '#3f110e', robe: '#a82e26', trim: '#f0c76e' },
    lubu:     { bg1: '#4d2261', bg2: '#291036', robe: '#6d308a', trim: '#f0c86d' },
    yuanshao: { bg1: '#6e5013', bg2: '#3b2908', robe: '#a37618', trim: '#f5dc93' },
    liubiao:  { bg1: '#1b555c', bg2: '#0e2f33', robe: '#26727a', trim: '#e4c77b' },
    liuzhang: { bg1: '#42521d', bg2: '#232c0e', robe: '#5c7029', trim: '#e6ca7a' },
    mateng:   { bg1: '#5c361c', bg2: '#331c0d', robe: '#854e28', trim: '#e8c474' },
    free:     { bg1: '#4d4133', bg2: '#292119', robe: '#695845', trim: '#dfbf74' }
  };

  function hashStr(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return Math.abs(h);
  }

  function getPalette(officer) {
    if (!officer) return FACTION_PALETTE.free;
    if (officer.factionId && FACTION_PALETTE[officer.factionId]) {
      return FACTION_PALETTE[officer.factionId];
    }
    // 依武將預設背景色系推估
    const h = hashStr(officer.id || officer.name || 'hero');
    const keys = Object.keys(FACTION_PALETTE);
    return FACTION_PALETTE[keys[h % keys.length]];
  }

  // 為其餘武將與自創角色繪製精細古風肖像（立體盔甲／儒袍／鳳釵／鬍鬚／水墨光環）
  function buildSvgDataUrl(officer) {
    const o = officer || { id: 'cap', name: '將', lea: 65, war: 65, int: 60, pol: 55, cha: 60 };
    const id = o.id || 'hero';
    const pal = getPalette(o);
    const h = hashStr(id + o.name);

    const isLady = LADY_IDS.has(id);
    const isElder = ELDER_IDS.has(id);
    const isLord = LORD_IDS.has(id);
    const isStrategist = !isLady && !isLord && (o.int >= 82 || o.pol >= 82) && o.war < 76;
    const isFierce = !isLady && (FIERCE_IDS.has(id) || (o.war >= 88 && o.int < 65));

    const skin = isLady ? '#f7dec8' : isFierce ? '#dfa980' : '#ecc39d';
    const skinShade = isLady ? '#e6c2a5' : isFierce ? '#c2885f' : '#d2a47c';
    const hair = isElder ? '#dcd9d2' : '#231d19';
    const browAngle = isFierce ? 5 : isLady ? -2 : isStrategist ? -1 : 2;
    const hasBeard = !isLady && (isElder || isFierce || isLord || (h % 3 !== 0));
    const longBeard = hasBeard && (isElder || isFierce || (h % 4 === 0));

    let headgear = '';
    if (isLady) {
      // 古風雲髻＋金步搖鳳釵
      headgear = `
        <ellipse cx="60" cy="30" rx="22" ry="13" fill="${hair}"/>
        <circle cx="60" cy="19" r="9" fill="${hair}"/>
        <path d="M40,26 Q60,12 80,26" fill="none" stroke="${pal.trim}" stroke-width="2.5"/>
        <circle cx="60" cy="17" r="3.5" fill="#d93829" stroke="${pal.trim}" stroke-width="1.2"/>
        <line x1="36" y1="22" x2="84" y2="22" stroke="${pal.trim}" stroke-width="2" stroke-linecap="round"/>
        <circle cx="35" cy="24" r="2.2" fill="${pal.trim}"/>
        <circle cx="85" cy="24" r="2.2" fill="${pal.trim}"/>
      `;
    } else if (isLord) {
      // 君主金冠
      headgear = `
        <path d="M36,36 Q60,22 84,36 L80,24 Q60,15 40,24 Z" fill="${hair}"/>
        <rect x="46" y="13" width="28" height="12" rx="3" fill="${pal.trim}" stroke="#7a5414" stroke-width="1.2"/>
        <circle cx="60" cy="19" r="3" fill="#c9372c"/>
        <path d="M36,36 Q60,30 84,36" fill="none" stroke="${pal.trim}" stroke-width="3"/>
      `;
    } else if (isStrategist) {
      // 軍師／文臣進賢冠或綸巾
      headgear = `
        <path d="M37,37 Q60,26 83,37 L81,22 Q60,10 39,22 Z" fill="#2c241d" stroke="${pal.trim}" stroke-width="1.3"/>
        <path d="M46,16 L74,16 L71,28 L49,28 Z" fill="${pal.robe}" stroke="${pal.trim}" stroke-width="1.2"/>
        <circle cx="60" cy="22" r="2.6" fill="${pal.trim}"/>
      `;
    } else {
      // 武將戰盔＋朱紅帽纓
      headgear = `
        <path d="M56,6 Q60,0 64,6 L63,16 L57,16 Z" fill="#c9372c"/>
        <path d="M34,40 Q36,15 60,13 Q84,15 86,40 Z" fill="#525a63" stroke="${pal.trim}" stroke-width="1.8"/>
        <path d="M34,38 Q60,30 86,38" fill="none" stroke="${pal.trim}" stroke-width="3.2"/>
        <polygon points="60,18 65,28 60,32 55,28" fill="${pal.trim}"/>
      `;
    }

    let beardSvg = '';
    if (hasBeard) {
      if (longBeard) {
        beardSvg = `
          <path d="M45,67 Q60,73 75,67 Q73,88 60,94 Q47,88 45,67 Z" fill="${hair}" opacity="0.92"/>
          <path d="M49,64 Q60,60 71,64" fill="none" stroke="${hair}" stroke-width="3" stroke-linecap="round"/>
        `;
      } else {
        beardSvg = `
          <path d="M49,64 Q60,60 71,64" fill="none" stroke="${hair}" stroke-width="2.4" stroke-linecap="round"/>
          <path d="M53,73 Q60,82 67,73 Q60,77 53,73 Z" fill="${hair}"/>
        `;
      }
    }

    let outfitSvg = '';
    if (isLady) {
      outfitSvg = `
        <path d="M16,120 Q24,84 48,80 L60,92 L72,80 Q96,84 104,120 Z" fill="${pal.robe}"/>
        <path d="M45,80 L60,98 L75,80" fill="none" stroke="#fff5e4" stroke-width="4.5"/>
        <path d="M45,80 L60,98 L75,80" fill="none" stroke="${pal.trim}" stroke-width="1.6"/>
      `;
    } else if (isStrategist) {
      outfitSvg = `
        <path d="M14,120 Q22,82 46,78 L60,94 L74,78 Q98,82 106,120 Z" fill="${pal.robe}"/>
        <path d="M44,78 L60,104 L76,78" fill="none" stroke="#f5ebd6" stroke-width="5"/>
        <path d="M44,78 L60,104 L76,78" fill="none" stroke="${pal.trim}" stroke-width="1.5"/>
      `;
    } else {
      // 鎧甲＋披風＋肩甲
      outfitSvg = `
        <path d="M10,120 Q18,80 44,77 L76,77 Q102,80 110,120 Z" fill="${pal.robe}"/>
        <ellipse cx="28" cy="92" rx="14" ry="11" fill="#4f565e" stroke="${pal.trim}" stroke-width="1.8"/>
        <ellipse cx="92" cy="92" rx="14" ry="11" fill="#4f565e" stroke="${pal.trim}" stroke-width="1.8"/>
        <path d="M42,80 L60,96 L78,80 L82,120 L38,120 Z" fill="#3a4047" stroke="${pal.trim}" stroke-width="1.6"/>
        <circle cx="60" cy="100" r="8" fill="${pal.trim}" stroke="#6e4b12" stroke-width="1.4"/>
      `;
    }

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <defs>
        <radialGradient id="g" cx="50%" cy="40%" r="65%">
          <stop offset="0%" stop-color="#f3e2bc" stop-opacity="0.35"/>
          <stop offset="55%" stop-color="${pal.bg1}"/>
          <stop offset="100%" stop-color="${pal.bg2}"/>
        </radialGradient>
      </defs>
      <rect width="120" height="120" fill="url(#g)"/>
      <circle cx="60" cy="52" r="42" fill="#f7e7c1" opacity="0.13"/>
      ${outfitSvg}
      <!-- 頸部與臉龐 -->
      <rect x="52" y="68" width="16" height="16" rx="5" fill="${skinShade}"/>
      <ellipse cx="38" cy="52" rx="4.5" ry="7" fill="${skinShade}"/>
      <ellipse cx="82" cy="52" rx="4.5" ry="7" fill="${skinShade}"/>
      <path d="M39,40 Q39,74 60,76 Q81,74 81,40 Q81,25 60,25 Q39,25 39,40 Z" fill="${skin}"/>
      <!-- 髮際與頭飾 -->
      ${headgear}
      <!-- 眉毛 -->
      <path d="M45,${45 - browAngle} Q51,${42 - browAngle} 56,${45 + browAngle * 0.4}" fill="none" stroke="${hair}" stroke-width="${isFierce ? 3 : isLady ? 1.6 : 2.3}" stroke-linecap="round"/>
      <path d="M64,${45 + browAngle * 0.4} Q69,${42 - browAngle} 75,${45 - browAngle}" fill="none" stroke="${hair}" stroke-width="${isFierce ? 3 : isLady ? 1.6 : 2.3}" stroke-linecap="round"/>
      <!-- 雙眼 -->
      <ellipse cx="50.5" cy="50.5" rx="${isFierce ? 3.5 : 3}" ry="${isLady ? 2.5 : 2.3}" fill="#1f1712"/>
      <ellipse cx="69.5" cy="50.5" rx="${isFierce ? 3.5 : 3}" ry="${isLady ? 2.5 : 2.3}" fill="#1f1712"/>
      <circle cx="51.4" cy="49.7" r="0.9" fill="#fff"/>
      <circle cx="70.4" cy="49.7" r="0.9" fill="#fff"/>
      <!-- 鼻與口 -->
      <path d="M60,51 L58.5,58 L62,59" fill="none" stroke="${skinShade}" stroke-width="1.6" stroke-linecap="round"/>
      <path d="M54,65 Q60,${isFierce ? 63 : isLady ? 68 : 66.5} 66,65" fill="none" stroke="${isLady ? '#c74343' : '#8c4c38'}" stroke-width="${isLady ? 2.2 : 1.7}" stroke-linecap="round"/>
      ${beardSvg}
      <!-- 古風細金邊框 -->
      <rect x="2" y="2" width="116" height="116" rx="6" fill="none" stroke="${pal.trim}" stroke-width="2" opacity="0.65"/>
    </svg>`;

    return 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg);
  }

  function getPortraitSrc(officer) {
    if (officer && PAINTED_IDS.has(officer.id)) {
      return `assets/portraits/${officer.id}.jpg`;
    }
    return buildSvgDataUrl(officer);
  }

  function renderPortraitHtml(officer, sizeClass = 'sm', extraClass = '') {
    const src = getPortraitSrc(officer);
    const fallback = buildSvgDataUrl(officer);
    const name = officer ? officer.name : '將領';
    return `<div class="portrait-frame portrait-${sizeClass} ${extraClass}">
      <img src="${src}" alt="${name}" loading="lazy" onerror="this.onerror=null;this.src='${fallback}';" />
    </div>`;
  }

  return {
    PAINTED_IDS,
    getPortraitSrc,
    renderPortraitHtml
  };
})();
