/* ==========================================================================
   三國志：群雄霸業 — 全體 90 位武將水墨彩繪立繪系統 2.0
   15 位核心名將採用專屬手繪立繪；其餘 75 位名將與自創角色採用高精細水墨彩繪肖像
   （支援：君主冕冠／猛將鐵盔／儒將銀盔／軍師羽扇／道士黃巾／南蠻戰紋／名媛鳳釵／兵刃背景）
   ========================================================================== */

window.PortraitKit = (function () {
  const PAINTED_IDS = new Set([
    'caocao', 'xiahoudun', 'xiahouyuan', 'zhangliao', 'xuchu', 'dianwei', 'guojia', 'xunyu', 'simayi', 'jiaxu',
    'xuhuang', 'zhanghe', 'pangde', 'caoren', 'chengyu', 'yujin', 'liubei', 'guanyu', 'zhangfei', 'zhugeliang',
    'zhaoyun', 'huangzhong', 'machao', 'weiyan', 'pangtong', 'fazheng', 'jiangwei', 'xushu', 'huangyueying', 'guanping',
    'sunce', 'sunquan', 'zhouyu', 'taishici', 'ganning', 'lumeng', 'luxun', 'huanggai', 'chengpu', 'lusu',
    'zhangzhao', 'sunshangxiang', 'zhoutai', 'lingtong', 'daqiao', 'xiaoqiao', 'lubu', 'diaochan', 'chengong', 'gaoshun',
    'yuanshao', 'yanliang', 'wenchou', 'tianfeng', 'jushou', 'liubiao', 'wenpin', 'huangzu', 'caimao', 'liuzhang',
    'zhangren', 'yanyan', 'mateng', 'hansui', 'madai', 'huatuo', 'caopi', 'caozhi', 'dengai', 'zhonghui',
    'zhenji', 'yuejin', 'lidian', 'guanxing', 'zhangbao', 'guanyinping', 'maliang', 'jiangwan', 'bulianshi', 'xusheng',
    'dingfeng', 'handang', 'gongsunzan', 'zhangjiao', 'dongzhuo', 'huaxiong', 'yuanshu', 'menghuo', 'zhurong', 'zuoci'
  ]);

  const LADY_IDS = new Set(['diaochan', 'daqiao', 'xiaoqiao', 'sunshangxiang', 'huangyueying', 'zhenji', 'guanyinping', 'bulianshi', 'zhurong']);
  const WARRIOR_LADY_IDS = new Set(['sunshangxiang', 'guanyinping', 'zhurong']);
  const ELDER_IDS = new Set(['huangzhong', 'huanggai', 'chengpu', 'yanyan', 'huangzu', 'zhangzhao', 'huatuo', 'liubiao', 'mateng', 'hansui', 'jiaxu', 'zuoci', 'dongzhuo']);
  const LORD_IDS = new Set(['caocao', 'liubei', 'sunce', 'sunquan', 'yuanshao', 'liubiao', 'liuzhang', 'mateng', 'caopi', 'yuanshu', 'dongzhuo']);
  const FIERCE_IDS = new Set(['zhangfei', 'lubu', 'xuchu', 'dianwei', 'yanliang', 'wenchou', 'weiyan', 'pangde', 'ganning', 'zhoutai', 'huaxiong', 'menghuo', 'zhangbao', 'dongzhuo', 'custom_aide1']);
  const MYSTIC_IDS = new Set(['zhangjiao', 'zuoci', 'huatuo', 'pangtong']);
  const NANMAN_IDS = new Set(['menghuo', 'zhurong']);

  const FACTION_PALETTE = {
    caocao:   { bg1: '#dfd1b4', bg2: '#7a6850', robe: '#26467a', robe2: '#182e52', trim: '#e2bd68', cloak: '#8c221b' },
    liubei:   { bg1: '#dfd3b5', bg2: '#6b7556', robe: '#266944', robe2: '#17422a', trim: '#e6c572', cloak: '#b58d35' },
    sunce:    { bg1: '#e6d3b3', bg2: '#8a5d4b', robe: '#9c2b23', robe2: '#631914', trim: '#f0c76e', cloak: '#d49a3a' },
    sunquan:  { bg1: '#e6d3b3', bg2: '#8a5d4b', robe: '#9c2b23', robe2: '#631914', trim: '#f0c76e', cloak: '#d49a3a' },
    lubu:     { bg1: '#dfd0ba', bg2: '#735a78', robe: '#5f2978', robe2: '#39164a', trim: '#f0c86d', cloak: '#a82820' },
    yuanshao: { bg1: '#e8d9b5', bg2: '#8c7648', robe: '#9e7218', robe2: '#63460b', trim: '#f7df99', cloak: '#7a251c' },
    liubiao:  { bg1: '#d9d8c3', bg2: '#5a7370', robe: '#256c73', robe2: '#154247', trim: '#e4c77b', cloak: '#455966' },
    liuzhang: { bg1: '#ded7ba', bg2: '#6f7351', robe: '#556926', robe2: '#334015', trim: '#e6ca7a', cloak: '#8c6930' },
    mateng:   { bg1: '#e3d1b3', bg2: '#856549', robe: '#7d4924', robe2: '#4d2b13', trim: '#e8c474', cloak: '#9c2d22' },
    free:     { bg1: '#e4d5b7', bg2: '#7a6953', robe: '#594a3a', robe2: '#382e23', trim: '#dfbf74', cloak: '#7d3a24' }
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
    if (officer.factionId && FACTION_PALETTE[officer.factionId]) return FACTION_PALETTE[officer.factionId];
    const keys = Object.keys(FACTION_PALETTE);
    return FACTION_PALETTE[keys[hashStr(officer.id || officer.name || 'x') % keys.length]];
  }

  // 高精細水墨彩繪風格人物肖像（暖羊皮紙墨雲底，與 15 張 AI 彩繪立繪色調完全融合！）
  function buildSvgDataUrl(officer) {
    const o = officer || { id: 'cap', name: '將', lea: 65, war: 65, int: 60, pol: 55, cha: 60, troop: 'infantry' };
    const id = o.id || 'hero';
    const pal = getPalette(o);
    const h = hashStr(id + o.name);

    const isLady = LADY_IDS.has(id);
    const isWarriorLady = WARRIOR_LADY_IDS.has(id);
    const isElder = ELDER_IDS.has(id);
    const isLord = LORD_IDS.has(id);
    const isMystic = MYSTIC_IDS.has(id);
    const isNanman = NANMAN_IDS.has(id);
    const isStrategist = !isLady && !isLord && !isMystic && ((o.int >= 80 || o.pol >= 80) && o.war < 76);
    const isFierce = !isLady && (FIERCE_IDS.has(id) || (o.war >= 86 && o.int < 68));

    const skinTop = isLady ? '#fae4d0' : isNanman ? '#d89b72' : isFierce ? '#e0ab82' : '#efd0b0';
    const skinMid = isLady ? '#ecc7aa' : isNanman ? '#ba7950' : isFierce ? '#c2865d' : '#d5aa82';
    const hair = isElder ? '#e0ddd5' : '#211a16';
    const hairHi = isElder ? '#ffffff' : '#4a3d35';
    const browSlope = isFierce ? 5.5 : isLady ? -2.2 : isStrategist || isMystic ? -1.2 : 2.6;
    const hasBeard = !isLady && (isElder || isFierce || isLord || isMystic || (h % 3 !== 0));
    const longBeard = hasBeard && (isElder || isFierce || isMystic || (h % 4 === 0));

    // 身後武器／法器剪影（提升辨識度與史詩感）
    let backProp = '';
    if (isMystic) {
      backProp = `<circle cx="60" cy="56" r="44" fill="none" stroke="${pal.trim}" stroke-width="1.2" stroke-dasharray="4 3" opacity="0.5"/>
                  <path d="M98,118 L108,24" stroke="#8c6839" stroke-width="3"/>
                  <path d="M108,24 Q118,36 112,52 Q104,42 108,24 Z" fill="#f5efe0" opacity="0.9"/>`;
    } else if (!isLady && !isStrategist && !isLord) {
      if (o.troop === 'archer') {
        backProp = `<path d="M94,20 Q114,62 94,108" fill="none" stroke="#6e4722" stroke-width="3.2"/>
                    <line x1="94" y1="20" x2="94" y2="108" stroke="#d9c6a0" stroke-width="1"/>`;
      } else {
        backProp = `<line x1="96" y1="118" x2="106" y2="14" stroke="#52371e" stroke-width="3"/>
                    <polygon points="106,8 112,26 104,24" fill="#d9dfe6" stroke="#444" stroke-width="0.8"/>
                    <path d="M105,24 Q115,32 108,40" fill="none" stroke="#c9372c" stroke-width="3"/>`;
      }
    } else if (isStrategist) {
      backProp = `<path d="M90,94 Q108,74 102,52 Q88,62 84,88 Z" fill="#faf5e8" stroke="#ccb790" stroke-width="1.2" opacity="0.92"/>`;
    }

    // 頭冠／髮飾
    let headgear = '';
    if (isLady) {
      headgear = `
        <path d="M35,52 Q34,20 60,18 Q86,20 85,52 Q80,34 60,32 Q40,34 35,52 Z" fill="${hair}"/>
        <ellipse cx="60" cy="20" rx="14" ry="9" fill="${hair}"/>
        <path d="M40,29 Q60,14 80,29" fill="none" stroke="${pal.trim}" stroke-width="2.6"/>
        <polygon points="60,10 65,20 60,24 55,20" fill="${pal.trim}" stroke="#946212" stroke-width="0.8"/>
        <circle cx="60" cy="18" r="3" fill="${isWarriorLady ? '#d42c24' : '#e85d75'}"/>
        <line x1="34" y1="24" x2="86" y2="24" stroke="${pal.trim}" stroke-width="2" stroke-linecap="round"/>
        <circle cx="33" cy="27" r="2.4" fill="#e85d75"/>
        <circle cx="87" cy="27" r="2.4" fill="#e85d75"/>
        ${isWarriorLady ? `<path d="M84,22 Q98,32 95,48" fill="none" stroke="#c9372c" stroke-width="4" stroke-linecap="round"/>` : ''}
      `;
    } else if (isNanman) {
      headgear = `
        <path d="M36,42 Q37,18 60,17 Q83,18 84,42 Q76,30 60,29 Q44,30 36,42 Z" fill="${hair}"/>
        <path d="M37,35 Q60,28 83,35" fill="none" stroke="${pal.trim}" stroke-width="4"/>
        <polygon points="44,24 38,8 49,21" fill="#c9372c"/>
        <polygon points="76,24 82,8 71,21" fill="#c9372c"/>
        <circle cx="60" cy="31" r="4" fill="#f0c86d" stroke="#5c3610" stroke-width="1"/>
      `;
    } else if (isMystic) {
      // 黃巾／道冠
      const bandColor = id === 'zhangjiao' ? '#d9a426' : '#3a4a5e';
      headgear = `
        <path d="M36,42 Q38,16 60,14 Q82,16 84,42 Z" fill="${bandColor}" stroke="${pal.trim}" stroke-width="1.5"/>
        <rect x="49" y="10" width="22" height="12" rx="3" fill="#2b241d" stroke="${pal.trim}" stroke-width="1.4"/>
        <circle cx="60" cy="16" r="3" fill="${pal.trim}"/>
      `;
    } else if (isLord) {
      // 帝王諸侯冕冠
      headgear = `
        <path d="M36,41 Q40,22 60,21 Q80,22 84,41 Z" fill="${hair}"/>
        <path d="M44,24 L46,10 L74,10 L76,24 Z" fill="url(#goldGrad)" stroke="#7a5110" stroke-width="1.3"/>
        <rect x="38" y="23" width="44" height="5" rx="2" fill="url(#goldGrad)" stroke="#7a5110" stroke-width="1"/>
        <circle cx="60" cy="17" r="3.2" fill="#c9372c"/>
      `;
    } else if (isStrategist) {
      // 進賢冠／文士綸巾
      headgear = `
        <path d="M37,40 Q40,18 60,15 Q80,18 83,40 Z" fill="#26201b" stroke="${pal.trim}" stroke-width="1.2"/>
        <path d="M46,12 L74,12 L71,27 L49,27 Z" fill="${pal.robe}" stroke="${pal.trim}" stroke-width="1.3"/>
        <line x1="60" y1="12" x2="60" y2="27" stroke="${pal.trim}" stroke-width="1.4"/>
        <circle cx="60" cy="20" r="2.8" fill="${pal.trim}"/>
      `;
    } else {
      // 威武戰盔＋紅纓＋金額飾
      headgear = `
        <path d="M55,4 Q60,-2 65,4 L64,16 L56,16 Z" fill="#c9372c"/>
        <path d="M34,43 Q35,14 60,12 Q85,14 86,43 Z" fill="url(#steelGrad)" stroke="${pal.trim}" stroke-width="1.8"/>
        <path d="M34,39 Q60,30 86,39" fill="none" stroke="url(#goldGrad)" stroke-width="4"/>
        <polygon points="60,15 66,27 60,33 54,27" fill="url(#goldGrad)" stroke="#6e4b12" stroke-width="0.9"/>
      `;
    }

    // 鬍鬚
    let beardSvg = '';
    if (hasBeard) {
      if (longBeard) {
        beardSvg = `
          <path d="M44,67 Q60,74 76,67 Q74,94 60,101 Q46,94 44,67 Z" fill="${hair}" opacity="0.94"/>
          <path d="M49,64 Q60,59 71,64" fill="none" stroke="${hair}" stroke-width="3.2" stroke-linecap="round"/>
          <path d="M54,78 Q60,92 66,78" fill="none" stroke="${hairHi}" stroke-width="1.2" opacity="0.45"/>
        `;
      } else {
        beardSvg = `
          <path d="M49,64 Q60,60 71,64" fill="none" stroke="${hair}" stroke-width="2.5" stroke-linecap="round"/>
          <path d="M52,73 Q60,84 68,73 Q60,78 52,73 Z" fill="${hair}"/>
        `;
      }
    }

    // 服飾鎧甲（多層次漸層陰影）
    let outfitSvg = '';
    if (isLady && !isWarriorLady) {
      outfitSvg = `
        <path d="M12,120 Q22,82 47,78 L60,94 L73,78 Q98,82 108,120 Z" fill="url(#robeGrad)"/>
        <path d="M43,78 L60,102 L77,78" fill="none" stroke="#fff7ea" stroke-width="5.5"/>
        <path d="M43,78 L60,102 L77,78" fill="none" stroke="${pal.trim}" stroke-width="1.8"/>
        <path d="M26,95 Q60,114 94,95" fill="none" stroke="${pal.trim}" stroke-width="1.4" opacity="0.65"/>
      `;
    } else if (isStrategist || isMystic) {
      outfitSvg = `
        <path d="M10,120 Q20,80 46,77 L60,95 L74,77 Q100,80 110,120 Z" fill="url(#robeGrad)"/>
        <path d="M42,77 L60,108 L78,77" fill="none" stroke="#f7eed9" stroke-width="6"/>
        <path d="M42,77 L60,108 L78,77" fill="none" stroke="${pal.trim}" stroke-width="1.8"/>
        <line x1="60" y1="104" x2="60" y2="120" stroke="${pal.trim}" stroke-width="2"/>
      `;
    } else {
      // 披風＋龍鱗肩甲＋護心鏡
      outfitSvg = `
        <path d="M6,120 Q16,78 44,75 L76,75 Q104,78 114,120 Z" fill="${pal.cloak}"/>
        <path d="M18,120 Q24,84 46,78 L74,78 Q96,84 102,120 Z" fill="url(#robeGrad)"/>
        <ellipse cx="27" cy="92" rx="15" ry="12" fill="url(#steelGrad)" stroke="${pal.trim}" stroke-width="2"/>
        <ellipse cx="93" cy="92" rx="15" ry="12" fill="url(#steelGrad)" stroke="${pal.trim}" stroke-width="2"/>
        <path d="M40,80 L60,96 L80,80 L84,120 L36,120 Z" fill="url(#steelGrad)" stroke="${pal.trim}" stroke-width="1.8"/>
        <circle cx="60" cy="100" r="9.5" fill="url(#goldGrad)" stroke="#6e4b12" stroke-width="1.5"/>
        <circle cx="60" cy="100" r="4.5" fill="${pal.robe}" stroke="#fff1cc" stroke-width="0.9"/>
      `;
    }

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <defs>
        <radialGradient id="bg" cx="50%" cy="38%" r="72%">
          <stop offset="0%" stop-color="#f8edd2"/>
          <stop offset="58%" stop-color="${pal.bg1}"/>
          <stop offset="100%" stop-color="${pal.bg2}"/>
        </radialGradient>
        <linearGradient id="skinGrad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="${skinTop}"/>
          <stop offset="100%" stop-color="${skinMid}"/>
        </linearGradient>
        <linearGradient id="robeGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="${pal.robe}"/>
          <stop offset="100%" stop-color="${pal.robe2}"/>
        </linearGradient>
        <linearGradient id="steelGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#757f8a"/>
          <stop offset="50%" stop-color="#484f57"/>
          <stop offset="100%" stop-color="#2b3036"/>
        </linearGradient>
        <linearGradient id="goldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#ffe79e"/>
          <stop offset="55%" stop-color="#d49f3a"/>
          <stop offset="100%" stop-color="#8c5f14"/>
        </linearGradient>
      </defs>
      <!-- 水墨暖羊皮紙背景＋遠山墨雲 -->
      <rect width="120" height="120" fill="url(#bg)"/>
      <path d="M0,92 Q28,68 58,86 Q88,64 120,88 L120,120 L0,120 Z" fill="${pal.bg2}" opacity="0.28"/>
      <circle cx="60" cy="48" r="38" fill="#fff7e2" opacity="0.32"/>
      ${backProp}
      ${outfitSvg}
      <!-- 頸部與陰影 -->
      <rect x="51" y="68" width="18" height="16" rx="6" fill="${skinMid}"/>
      <ellipse cx="38" cy="53" rx="4.5" ry="7" fill="${skinMid}"/>
      <ellipse cx="82" cy="53" rx="4.5" ry="7" fill="${skinMid}"/>
      <!-- 臉龐輪廓與腮部光澤 -->
      <path d="M39,40 Q39,74 60,77 Q81,74 81,40 Q81,24 60,24 Q39,24 39,40 Z" fill="url(#skinGrad)" stroke="#9e7452" stroke-width="0.7"/>
      ${isLady ? `<ellipse cx="47" cy="58" rx="4.8" ry="2.6" fill="#e67e80" opacity="0.32"/><ellipse cx="73" cy="58" rx="4.8" ry="2.6" fill="#e67e80" opacity="0.32"/>` : ''}
      ${isNanman ? `<path d="M42,57 L48,59 M78,57 L72,59" stroke="#a82820" stroke-width="2" opacity="0.75"/>` : ''}
      ${headgear}
      <!-- 劍眉／柳眉 -->
      <path d="M44,${45 - browSlope} Q50,${41.5 - browSlope} 56.5,${45.5 + browSlope * 0.35}" fill="none" stroke="${hair}" stroke-width="${isFierce ? 3.2 : isLady ? 1.6 : 2.3}" stroke-linecap="round"/>
      <path d="M63.5,${45.5 + browSlope * 0.35} Q70,${41.5 - browSlope} 76,${45 - browSlope}" fill="none" stroke="${hair}" stroke-width="${isFierce ? 3.2 : isLady ? 1.6 : 2.3}" stroke-linecap="round"/>
      <!-- 眼神 -->
      <ellipse cx="50.5" cy="50.5" rx="${isFierce ? 3.6 : 3.2}" ry="${isLady ? 2.6 : 2.3}" fill="#1a120d"/>
      <ellipse cx="69.5" cy="50.5" rx="${isFierce ? 3.6 : 3.2}" ry="${isLady ? 2.6 : 2.3}" fill="#1a120d"/>
      <circle cx="51.4" cy="49.7" r="1" fill="#fff"/>
      <circle cx="70.4" cy="49.7" r="1" fill="#fff"/>
      <!-- 鼻樑與嘴唇 -->
      <path d="M60,50 L58.5,58.5 L62,59.5" fill="none" stroke="#9e7452" stroke-width="1.5" stroke-linecap="round"/>
      <path d="M54,65.5 Q60,${isFierce ? 63 : isLady ? 68.5 : 67} 66,65.5" fill="none" stroke="${isLady ? '#c73e47' : '#854633'}" stroke-width="${isLady ? 2.4 : 1.7}" stroke-linecap="round"/>
      ${beardSvg}
      <!-- 典藏金框 -->
      <rect x="2" y="2" width="116" height="116" rx="6" fill="none" stroke="url(#goldGrad)" stroke-width="2.2" opacity="0.82"/>
    </svg>`;

    return 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg);
  }

  const POOL_WARRIOR_LADY = ['sunshangxiang', 'guanyinping', 'zhurong'];
  const POOL_BEAUTY       = ['diaochan', 'daqiao', 'xiaoqiao', 'zhenji', 'bulianshi', 'huangyueying'];
  const POOL_EMPEROR      = ['caocao', 'liubei', 'sunquan', 'caopi', 'yuanshao', 'sunce', 'liubiao', 'yuanshu'];
  const POOL_ELDER        = ['huangzhong', 'huanggai', 'chengpu', 'yanyan', 'chengyu', 'jiaxu', 'dengai', 'mateng', 'hansui', 'zhangzhao'];
  const POOL_FIERCE       = ['lubu', 'zhangfei', 'xuchu', 'dianwei', 'xiahoudun', 'pangde', 'ganning', 'weiyan', 'yanliang', 'wenchou', 'huaxiong', 'zhangbao', 'zhoutai', 'menghuo'];
  const POOL_STRATEGIST   = ['zhugeliang', 'guojia', 'xunyu', 'simayi', 'jiaxu', 'chengyu', 'lusu', 'zhangzhao', 'xushu', 'fazheng', 'maliang', 'jiangwan', 'tianfeng', 'jushou', 'chengong', 'pangtong', 'caozhi'];
  const POOL_GENERAL      = ['zhaoyun', 'guanyu', 'machao', 'zhangliao', 'zhouyu', 'luxun', 'lumeng', 'taishici', 'jiangwei', 'xiahouyuan', 'xuhuang', 'zhanghe', 'caoren', 'yujin', 'yuejin', 'lidian', 'zhonghui', 'guanping', 'guanxing', 'lingtong', 'xusheng', 'dingfeng', 'handang', 'wenpin', 'zhangren', 'madai', 'gongsunzan', 'gaoshun'];

  const EXTRA_WARRIOR_LADIES = new Set(['baosanniang', 'zhangxingcai', 'ts_huamulan', 'mg_qinliangyu']);
  const EXTRA_BEAUTIES       = new Set(['xiahou_lady', 'caifuren', 'qh_yuji']);
  const EXTRA_EMPERORS       = new Set(['sunjian', 'ts_lishimin', 'ts_temujin', 'mg_zhuyuanzhang', 'qg_nurhaci', 'qg_huangtaiji', 'qg_dorgon', 'qg_kangxi', 'zhanglu', 'simashi', 'simazhao', 'yuantan', 'yuanshang']);
  const EXTRA_ELDERS         = new Set(['qh_wangjian', 'qh_lianpo', 'ts_guoziyi', 'ts_yangye', 'mg_yudayou', 'mg_yuqian', 'qg_zuozongtang', 'qg_zengguofan', 'qg_fengzicai', 'liaohua', 'huangquan', 'pangxi', 'zhuzhi', 'zhongyao', 'wanglang', 'huaxin']);

  function pickFromPool(pool, key) {
    return pool[hashStr(key || 'hero') % pool.length];
  }

  const CURATED_PORTRAITS = {
    rc_sunliren:    'zhaoyun',
    rc_zhangzizhong:'guanyu',
    rc_xueyue:      'zhouyu',
    rc_baichongxi:  'luxun',
    rc_lizongren:   'sunquan',
    rc_zhanglingfu: 'machao',
    rc_duyuming:    'zhangliao',
    rc_daianlan:    'taishici',
    rc_weilihuang:  'lumeng',
    rc_fuzuoyi:     'caoren',
    rc_caie:        'jiangwei',
    rc_jiangbaili:  'guojia',
    rc_songzheyuan: 'xiahoudun',
    rc_jihongchang: 'ganning',
    rc_xiejinyuan:  'xusheng'
  };

  function getPortraitSrc(officer) {
    if (!officer) return 'assets/portraits/custom_default.jpg';
    const id = officer.id || '';
    if (PAINTED_IDS.has(id)) {
      return `assets/portraits/${id}.jpg`;
    }
    if (CURATED_PORTRAITS[id]) {
      return `assets/portraits/${CURATED_PORTRAITS[id]}.jpg`;
    }
    if (id === 'custom_aide1') return 'assets/portraits/yuejin.jpg';
    if (id === 'custom_aide2') return 'assets/portraits/caozhi.jpg';
    if (id === 'custom_hero')  return 'assets/portraits/custom_default.jpg';

    let chosen = 'custom_default';
    if (EXTRA_WARRIOR_LADIES.has(id)) chosen = pickFromPool(POOL_WARRIOR_LADY, id);
    else if (EXTRA_BEAUTIES.has(id))  chosen = pickFromPool(POOL_BEAUTY, id);
    else if (EXTRA_EMPERORS.has(id))  chosen = pickFromPool(POOL_EMPEROR, id);
    else if (EXTRA_ELDERS.has(id))    chosen = pickFromPool(POOL_ELDER, id);
    else if ((officer.int >= 80 || officer.pol >= 84) && (officer.war || 0) < 76) chosen = pickFromPool(POOL_STRATEGIST, id);
    else if ((officer.war || 0) >= 88 && (officer.int || 0) < 78) chosen = pickFromPool(POOL_FIERCE, id);
    else chosen = pickFromPool(POOL_GENERAL, id);

    return `assets/portraits/${chosen}.jpg`;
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
