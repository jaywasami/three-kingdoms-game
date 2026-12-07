/* ==========================================================================
   三國志：群雄霸業 — 互動介面與視窗控制器
   ========================================================================== */

(function () {
  let state = null;
  let selectedCityId = null;
  let currentTab = 'domestic';
  let setupScenarioId = GameData.SCENARIOS[0].id;
  let setupFactionId = GameData.SCENARIOS[0].factions[0];
  let setupDifficulty = 'easy';
  let setupLifespan = true;
  let setupSupport = true;
  let customOfficerCfg = GameEngine.getSavedCustomOfficer();

  let activeBattle = null;
  let activeDuel = null;
  let toastTimer = null;
  let autoBattleTimer = null;
  let autoBattleOn = false;

  // ==================== 畫面切換與提示 ====================
  function showScreen(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    document.getElementById(id).classList.add('active');
  }

  function showToast(msg, duration = 3200) {
    const el = document.getElementById('map-banner-toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), duration);
    const ticker = document.getElementById('latest-news');
    if (ticker) ticker.textContent = msg;
  }

  // ==================== 🏅 成就達成提示 ====================
  const achQueue = [];
  let achShowing = false;
  function checkAchievementsNow() {
    if (!state) return;
    let fresh = [];
    try { fresh = GameEngine.checkAchievements(state) || []; } catch (e) { fresh = []; }
    fresh.forEach(a => achQueue.push(a));
    if (!achShowing) showNextAchievement();
  }
  function showNextAchievement() {
    const a = achQueue.shift();
    if (!a) { achShowing = false; return; }
    achShowing = true;
    let el = document.getElementById('ach-toast');
    if (!el) { el = document.createElement('div'); el.id = 'ach-toast'; document.body.appendChild(el); }
    el.innerHTML = `<span class="ach-toast-icon">${a.icon}</span><span><small>🏅 達成成就</small><strong>${a.name}</strong><em>${a.desc}</em></span>`;
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
    try { SoundFX.recruit(); } catch (e) {}
    setTimeout(() => { el.classList.remove('show'); setTimeout(showNextAchievement, 400); }, 3600);
  }

  // ==================== ✨ 全遊戲流暢動畫系統（戰場特效・單挑火花・季節飄落・換月卷軸・慶祝煙火） ====================
  const AnimFX = (function () {
    let lastWeatherSeason = null;
    let turnBannerTimer = null;

    // 1. 大地圖四季飄落特效（春櫻・夏螢・秋楓・冬雪，完全不阻擋點擊！）
    function updateSeasonWeather(month) {
      const layer = document.getElementById('map-weather-layer');
      if (!layer) return;
      const season = month >= 3 && month <= 5 ? 'spring'
        : month >= 6 && month <= 8 ? 'summer'
        : month >= 9 && month <= 11 ? 'autumn' : 'winter';
      if (season === lastWeatherSeason && layer.childElementCount > 0) return;
      lastWeatherSeason = season;
      layer.innerHTML = '';

      const cfg = {
        spring: { cls: 'wp-spring', chars: ['🌸', '❀'], count: 10 },
        summer: { cls: 'wp-summer', chars: ['✦', '•'],   count: 11 },
        autumn: { cls: 'wp-autumn', chars: ['🍁', '🍂'], count: 10 },
        winter: { cls: 'wp-winter', chars: ['❄', '•'],   count: 14 }
      }[season];

      for (let i = 0; i < cfg.count; i++) {
        const p = document.createElement('span');
        p.className = `weather-particle ${cfg.cls}`;
        p.textContent = cfg.chars[i % cfg.chars.length];
        p.style.left = `${(i * 9.3 + (i % 3) * 3) % 98}%`;
        p.style.animationDuration = `${6.5 + (i % 5) * 1.4}s`;
        p.style.animationDelay = `${-(i * 0.85)}s`;
        p.style.fontSize = season === 'winter' ? `${10 + (i % 3) * 4}px` : `${12 + (i % 3) * 3}px`;
        layer.appendChild(p);
      }
    }

    // 2. 戰場攻防特效（刀光劍影・箭雨・烈焰・無雙衝擊・鼓舞光環＋飄浮傷害數字！）
    function spawnBattleVfx(targetEl, type, floatText, isHeal = false) {
      if (!targetEl) return;
      if (floatText) {
        const pop = document.createElement('div');
        pop.className = `dmg-float ${isHeal ? 'dmg-heal' : type === 'ultimate' ? 'dmg-ult' : 'dmg-hit'}`;
        pop.textContent = floatText;
        targetEl.appendChild(pop);
        setTimeout(() => pop.remove(), 1100);
      }

      if (type === 'charge' || type === 'ultimate') {
        const slash = document.createElement('div');
        slash.className = type === 'ultimate' ? 'vfx-slash vfx-slash-ult' : 'vfx-slash';
        targetEl.appendChild(slash);
        setTimeout(() => slash.remove(), 620);
      } else if (type === 'volley') {
        for (let i = 0; i < 6; i++) {
          const arr = document.createElement('div');
          arr.className = 'vfx-arrow';
          arr.style.top = `${16 + i * 13}%`;
          arr.style.animationDelay = `${i * 55}ms`;
          targetEl.appendChild(arr);
          setTimeout(() => arr.remove(), 750);
        }
      } else if (type === 'fire') {
        for (let i = 0; i < 5; i++) {
          const fl = document.createElement('div');
          fl.className = 'vfx-flame';
          fl.textContent = '🔥';
          fl.style.left = `${14 + i * 18}%`;
          fl.style.animationDelay = `${i * 70}ms`;
          targetEl.appendChild(fl);
          setTimeout(() => fl.remove(), 900);
        }
      } else if (type === 'rally' || type === 'defend') {
        const aura = document.createElement('div');
        aura.className = 'vfx-aura';
        targetEl.appendChild(aura);
        setTimeout(() => aura.remove(), 760);
      }
    }

    // 3. 武將單挑衝撞＋劍氣火花＋飄浮扣血！
    function playDuelClash(pLoss, eLoss, isUlt = false) {
      const pCard = document.getElementById('duel-p-card');
      const eCard = document.getElementById('duel-e-card');
      const vsEl = document.getElementById('duel-vs-badge');

      [pCard, eCard].forEach(c => {
        if (!c) return;
        c.classList.remove('duel-lunge-p', 'duel-lunge-e', 'shake-hit');
        void c.offsetWidth;
      });
      if (pCard) pCard.classList.add('duel-lunge-p');
      if (eCard) eCard.classList.add('duel-lunge-e');

      if (vsEl) {
        vsEl.classList.remove('duel-vs-boom');
        void vsEl.offsetWidth;
        vsEl.classList.add('duel-vs-boom');
      }

      if (eLoss > 0 && eCard) {
        spawnBattleVfx(eCard, isUlt ? 'ultimate' : 'charge', `${isUlt ? '⚡ 必殺 ' : ''}-${eLoss} 體力!`);
      }
      if (pLoss > 0 && pCard) {
        spawnBattleVfx(pCard, 'charge', `-${pLoss} 體力!`);
      }
    }

    // 4. 換月與季節轉換古風卷軸橫幅
    function showTurnBanner(titleText, subText = '') {
      const el = document.getElementById('turn-banner');
      if (!el) return;
      el.innerHTML = `<div class="tb-main">${titleText}</div>${subText ? `<div class="tb-sub">${subText}</div>` : ''}`;
      el.classList.remove('hidden', 'tb-anim');
      void el.offsetWidth;
      el.classList.add('tb-anim');
      clearTimeout(turnBannerTimer);
      turnBannerTimer = setTimeout(() => {
        el.classList.add('hidden');
        el.classList.remove('tb-anim');
      }, 1450);
    }

    // 5. 勝利・登庸・稱帝・比武奪冠慶祝煙火彩紙！
    function burstCelebration(theme = 'gold') {
      const layer = document.getElementById('fx-overlay-layer');
      if (!layer) return;
      const colors = theme === 'victory'
        ? ['#ffd54f', '#e53935', '#ff9800', '#fff59d', '#43a047']
        : ['#ffd54f', '#ffb300', '#e65100', '#fff8e1', '#d81b60'];
      const count = 24;
      for (let i = 0; i < count; i++) {
        const piece = document.createElement('span');
        piece.className = 'fx-confetti';
        piece.style.left = `${8 + Math.random() * 84}%`;
        piece.style.background = colors[i % colors.length];
        piece.style.setProperty('--drift', `${(Math.random() - 0.5) * 140}px`);
        piece.style.setProperty('--rot', `${Math.round((Math.random() - 0.5) * 720)}deg`);
        piece.style.animationDelay = `${Math.random() * 240}ms`;
        piece.style.animationDuration = `${1100 + Math.random() * 550}ms`;
        layer.appendChild(piece);
        setTimeout(() => piece.remove(), 1900);
      }
    }

    return {
      updateSeasonWeather,
      spawnBattleVfx,
      playDuelClash,
      showTurnBanner,
      burstCelebration
    };
  })();

  function openModal(title, bodyHtml, footerButtons, opts = {}) {
    const overlay = document.getElementById('modal-overlay');
    const box = document.getElementById('modal-box');
    const closeBtn = document.getElementById('modal-close');
    box.classList.toggle('wide', !!opts.wide);
    document.getElementById('modal-title').textContent = title;
    document.getElementById('modal-body').innerHTML = bodyHtml;

    const footer = document.getElementById('modal-footer');
    footer.innerHTML = '';
    (footerButtons || [{ text: '關閉', cls: 'btn-secondary', onClick: closeModal }]).forEach(btn => {
      const b = document.createElement('button');
      b.className = btn.cls || 'btn-secondary';
      b.textContent = btn.text;
      b.disabled = !!btn.disabled;
      if (btn.id) b.id = btn.id;
      b.addEventListener('click', () => {
        SoundFX.click();
        if (btn.onClick) btn.onClick();
      });
      footer.appendChild(b);
    });

    closeBtn.classList.toggle('hidden', !!opts.lockClose);
    overlay.classList.remove('hidden');
  }

  function closeModal() {
    document.getElementById('modal-overlay').classList.add('hidden');
  }

  // ==================== 主標題畫面 ====================
  function refreshTitleScreen() {
    const autoMeta = GameEngine.getAutoSaveMeta();
    const contBtn = document.getElementById('btn-continue-auto');
    if (autoMeta) {
      contBtn.classList.remove('hidden');
      contBtn.textContent = `繼續上次進度（${autoMeta.factionName}・${autoMeta.year}年${autoMeta.month}月）`;
    } else {
      contBtn.classList.add('hidden');
    }

    const badge = document.getElementById('title-custom-badge');
    const selectedPackOffIds = GameEngine.getSelectedPackOfficerIds(customOfficerCfg);
    const parts = [];
    if (customOfficerCfg && customOfficerCfg.enabled) {
      const modeText = customOfficerCfg.mode === 'new_faction'
        ? `自立勢力「${customOfficerCfg.factionName}」`
        : '加入所選勢力';
      parts.push(`自創武將：${customOfficerCfg.name}（${modeText}）`);
    }
    if (selectedPackOffIds.length > 0) {
      const selSet = new Set(selectedPackOffIds);
      const tags = (GameData.OFFICER_PACKS || [])
        .filter(pk => pk.officers.some(o => selSet.has(o.id)))
        .map(pk => pk.eraTag)
        .join('・');
      parts.push(`已選名將包：${tags}（+${selectedPackOffIds.length} 位）`);
    }
    if (parts.length > 0) {
      badge.textContent = parts.join(' ｜ ');
      badge.classList.remove('hidden');
    } else {
      badge.classList.add('hidden');
    }
  }

  // ==================== 劇本與勢力選擇畫面 ====================
  function renderSetupScreen() {
    const scList = document.getElementById('scenario-list');
    scList.innerHTML = GameData.SCENARIOS.map(sc => `
      <button class="scenario-card ${sc.id === setupScenarioId ? 'active' : ''}" data-sc="${sc.id}">
        <div class="sc-title">${sc.name}</div>
        <div class="sc-desc">${sc.desc}</div>
      </button>
    `).join('');

    scList.querySelectorAll('.scenario-card').forEach(btn => {
      btn.addEventListener('click', () => {
        SoundFX.click();
        setupScenarioId = btn.dataset.sc;
        const sc = GameData.SCENARIOS.find(s => s.id === setupScenarioId);
        if (!sc.factions.includes(setupFactionId)) {
          setupFactionId = sc.factions[0];
        }
        renderSetupScreen();
      });
    });

    document.querySelectorAll('#lifespan-list .diff-btn').forEach(btn => {
      btn.classList.toggle('active', (btn.dataset.life === 'on') === setupLifespan);
    });
    document.querySelectorAll('#support-list .diff-btn').forEach(btn => {
      btn.classList.toggle('active', (btn.dataset.support === 'on') === setupSupport);
    });
    document.querySelectorAll('#difficulty-list .diff-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.diff === setupDifficulty);
    });

    const sc = GameData.SCENARIOS.find(s => s.id === setupScenarioId);
    const fList = document.getElementById('faction-list');
    const customNewMode = customOfficerCfg && customOfficerCfg.enabled && customOfficerCfg.mode === 'new_faction';

    let factionHtml = sc.factions.map(fid => {
      const meta = GameData.FACTIONS_META[fid];
      const leaderObj = GameData.OFFICERS.find(o => o.id === meta.leaderId);
      const cityCount = Object.values(sc.cityOwners).filter(owner => owner === fid).length;
      const isSelected = !customNewMode && setupFactionId === fid;
      return `
        <button class="faction-choice ${isSelected ? 'active' : ''}" data-fid="${fid}">
          ${PortraitKit.renderPortraitHtml(leaderObj ? { ...leaderObj, factionId: fid } : null, 'xs')}
          <div class="fc-info">
            <div class="fc-name">
              <span><span class="flag-dot" style="background:${meta.color};vertical-align:middle;margin-right:4px;"></span>${meta.name}</span>
              <span style="font-size:11px;color:#8c6f4b;">${cityCount} 城</span>
            </div>
            <div class="fc-meta">${meta.star}</div>
          </div>
        </button>
      `;
    }).join('');

    if (customNewMode) {
      const startCity = GameData.CITIES.find(c => c.id === customOfficerCfg.startCityId)?.name || '壽春';
      factionHtml = `
        <button class="faction-choice active" data-fid="custom_faction" style="grid-column: 1 / -1;">
          <span class="flag-dot large" style="background:${customOfficerCfg.color}"></span>
          <div class="fc-info">
            <div class="fc-name">
              <span>⭐ ${customOfficerCfg.factionName}（你的自創勢力）</span>
              <span style="font-size:12px;color:#a82820;">起家於 ${startCity}</span>
            </div>
            <div class="fc-meta">主公：${customOfficerCfg.name}（統${customOfficerCfg.lea} 武${customOfficerCfg.war} 智${customOfficerCfg.int} 政${customOfficerCfg.pol} 魅${customOfficerCfg.cha}）</div>
          </div>
        </button>
      ` + factionHtml;
    }

    fList.innerHTML = factionHtml;
    fList.querySelectorAll('.faction-choice').forEach(btn => {
      btn.addEventListener('click', () => {
        SoundFX.click();
        if (btn.dataset.fid !== 'custom_faction') {
          if (customNewMode) {
            // 若點選既有勢力，自動把自創武將切換為「加入現有勢力」模式方便體驗
            customOfficerCfg.mode = 'join_faction';
            GameEngine.saveCustomOfficer(customOfficerCfg);
          }
          setupFactionId = btn.dataset.fid;
          renderSetupScreen();
        }
      });
    });

    // 勢力預覽
    const preview = document.getElementById('faction-preview');
    if (customNewMode) {
      const startCity = GameData.CITIES.find(c => c.id === customOfficerCfg.startCityId)?.name || '壽春';
      const sk = GameData.SKILLS[customOfficerCfg.skill];
      preview.innerHTML = `
        <h4><span class="flag-dot" style="background:${customOfficerCfg.color}"></span>${customOfficerCfg.factionName}（自創勢力）</h4>
        <div><strong>起家名城：</strong>${startCity}（附贈兩名忠誠副手：猛將周倉、幕僚簡雍）</div>
        <div><strong>專屬特技：</strong>【${sk.name}】${sk.desc}</div>
        <div>以自己之名號令天下，從一座重鎮開始改寫三國歷史！</div>
      `;
    } else {
      const meta = GameData.FACTIONS_META[setupFactionId];
      const ownCities = Object.entries(sc.cityOwners).filter(([, ow]) => ow === setupFactionId).map(([cid]) => GameData.CITIES.find(c => c.id === cid).name);
      const ownOffs = [];
      Object.entries(sc.officersAssign).forEach(([cid, ids]) => {
        if (sc.cityOwners[cid] === setupFactionId) {
          ids.forEach(oid => {
            const o = GameData.OFFICERS.find(x => x.id === oid);
            if (o) ownOffs.push(o.name);
          });
        }
      });
      preview.innerHTML = `
        <h4><span class="flag-dot" style="background:${meta.color}"></span>${meta.name}勢力　<small style="color:#8c6f4b;">${meta.star}</small></h4>
        <div><strong>勢力特色：</strong>${meta.desc}</div>
        <div><strong>初始城池：</strong>${ownCities.join('、')}</div>
        <div><strong>麾下名將：</strong>${ownOffs.slice(0, 10).join('、')}${ownOffs.length > 10 ? ` 等共 ${ownOffs.length} 位` : ''}</div>
      `;
    }

    const note = document.getElementById('setup-custom-note');
    const selectedPackOffIds = GameEngine.getSelectedPackOfficerIds(customOfficerCfg);
    const noteParts = [];
    if (customOfficerCfg && customOfficerCfg.enabled) {
      noteParts.push(customOfficerCfg.mode === 'new_faction'
        ? `✓ 自創勢力【${customOfficerCfg.factionName}】`
        : `✓ 自創武將【${customOfficerCfg.name}】加入【${GameData.FACTIONS_META[setupFactionId].name}】`);
    }
    if (selectedPackOffIds.length > 0) {
      const selSet = new Set(selectedPackOffIds);
      const pTags = (GameData.OFFICER_PACKS || [])
        .filter(pk => pk.officers.some(o => selSet.has(o.id)))
        .map(pk => pk.eraTag)
        .join('・');
      noteParts.push(`🌟 名將包：${pTags} +${selectedPackOffIds.length} 位（共 ${GameData.OFFICERS.length + selectedPackOffIds.length} 位武將）`);
    }
    note.textContent = noteParts.length > 0
      ? noteParts.join(' ｜ ')
      : `本局將有 ${GameData.OFFICERS.length} 位三國名將登場！點右上角可加選「秦漢／唐宋／明清／民國」名將包，也能點進去單獨挑將！`;
  }

  // ==================== 自創武將與歷代名將包設定彈窗（支援整包開關＋進去單獨挑將！） ====================
  function openCustomOfficerModal(onSaved) {
    const cfg = customOfficerCfg ? {
      enabled: false,
      name: '龍吟',
      factionName: '龍吟軍',
      mode: 'new_faction',
      startCityId: 'shouchun',
      color: GameData.CUSTOM_COLORS[0],
      lea: 85, war: 88, int: 78, pol: 74, cha: 85,
      troop: 'cavalry',
      skill: 'shenjiang',
      enabledPacks: [],
      packDeployMode: 'free',
      ...customOfficerCfg
    } : {
      enabled: false,
      name: '龍吟',
      factionName: '龍吟軍',
      mode: 'new_faction',
      startCityId: 'shouchun',
      color: GameData.CUSTOM_COLORS[0],
      lea: 85, war: 88, int: 78, pol: 74, cha: 85,
      troop: 'cavalry',
      skill: 'shenjiang',
      enabledPacks: [],
      packDeployMode: 'free'
    };

    const BUDGET = 410;
    const startCities = ['shouchun', 'wancheng', 'hanzhong', 'changsha'];
    const packs = GameData.OFFICER_PACKS || [];
    const totalPackCount = packs.reduce((s, pk) => s + pk.officers.length, 0);
    const selectedOffSet = new Set(GameEngine.getSelectedPackOfficerIds(cfg));

    const bodyHtml = `
      <div id="co-main-view">
        <div class="pack-section">
          <div class="pack-section-head">
            <h4>🌟 一、歷代・明清・民國名將包（可整包勾選，也可點進去單獨挑將！）</h4>
            <div class="pack-quick-btns">
              <button type="button" class="mp-btn mp-btn-accent" id="co-packs-all">✨ 全選 ${packs.length} 大包（+${totalPackCount}位）</button>
              <button type="button" class="mp-btn" id="co-packs-none">全部不加</button>
            </div>
          </div>
          <div id="co-pack-total" class="pack-total-banner"></div>
          <div class="pack-card-grid">
            ${packs.map(pk => `
              <div class="pack-toggle-card" data-pack-id="${pk.id}">
                <div class="pack-toggle-head" data-toggle-pack="${pk.id}">
                  <span class="mp-check"></span>
                  <div class="pack-card-body">
                    <div class="pack-card-title">
                      ${pk.icon} ${pk.name}
                      <span class="era-tag era-${pk.eraTag}">${pk.eraTag}</span>
                      <span class="pack-count-pill" data-pack-pill="${pk.id}">0/${pk.officers.length}</span>
                    </div>
                    <div class="pack-card-desc">${pk.desc}</div>
                  </div>
                </div>
                <button type="button" class="pack-enter-btn" data-enter-pack="${pk.id}">
                  🔍 進去單獨挑將（已選 <span data-enter-count="${pk.id}">0</span>/${pk.officers.length} 位）
                </button>
              </div>
            `).join('')}
          </div>
          <div class="form-group" style="margin:10px 0 0;">
            <label>名將包登場方式（有勾選上方名將才生效）</label>
            <select id="co-pack-deploy" class="form-select">
              <option value="free" ${cfg.packDeployMode === 'free' ? 'selected' : ''}>🌿 分散各城當在野名將（自己探索招攬最有趣！）</option>
              <option value="player" ${cfg.packDeployMode === 'player' ? 'selected' : ''}>👑 全部直接加入我方麾下（開局組全明星夢幻隊！）</option>
              <option value="random" ${cfg.packDeployMode === 'random' ? 'selected' : ''}>🔥 隨機分散到天下各勢力（歷代群雄大亂鬥！）</option>
            </select>
          </div>
        </div>

        <div class="custom-hero-section">
          <h4 style="color:#8f2318;margin:0 0 8px;">⚔️ 二、自創武將／自創勢力（選填）</h4>
          <div class="form-group">
            <label style="display:flex;align-items:center;gap:8px;font-size:16px;cursor:pointer;">
              <input type="checkbox" id="co-enabled" style="width:20px;height:20px;accent-color:#a82820;" ${cfg.enabled ? 'checked' : ''} />
              <span>啟用自創武將（不勾也可單獨使用上面的名將包！）</span>
            </label>
          </div>
          <div id="co-hero-fields">
            <div class="stat-slider-grid" style="margin-bottom:12px;">
              <div class="form-group" style="margin:0;">
                <label>武將姓名</label>
                <input type="text" id="co-name" class="form-input" maxlength="6" value="${cfg.name}" placeholder="請輸入名字" />
              </div>
              <div class="form-group" style="margin:0;">
                <label>登場方式</label>
                <select id="co-mode" class="form-select">
                  <option value="new_faction" ${cfg.mode === 'new_faction' ? 'selected' : ''}>自立為王（創立全新勢力）</option>
                  <option value="join_faction" ${cfg.mode === 'join_faction' ? 'selected' : ''}>加入所選勢力（當大將／軍師）</option>
                </select>
              </div>
            </div>

            <div id="co-new-faction-box" class="stat-slider-grid" style="margin-bottom:12px;">
              <div class="form-group" style="margin:0;">
                <label>自創勢力名稱</label>
                <input type="text" id="co-faction-name" class="form-input" maxlength="8" value="${cfg.factionName || (cfg.name + '軍')}" />
              </div>
              <div class="form-group" style="margin:0;">
                <label>起家城池</label>
                <select id="co-start-city" class="form-select">
                  ${startCities.map(cid => {
                    const c = GameData.CITIES.find(x => x.id === cid);
                    return `<option value="${cid}" ${cfg.startCityId === cid ? 'selected' : ''}>${c.name}（${c.region}・${c.tier}）</option>`;
                  }).join('')}
                </select>
              </div>
            </div>

            <div class="form-group">
              <label>選擇旗幟顏色</label>
              <div class="color-picker-row" id="co-colors">
                ${GameData.CUSTOM_COLORS.map(col => `
                  <button type="button" class="color-swatch ${col === cfg.color ? 'selected' : ''}" data-color="${col}" style="background:${col}"></button>
                `).join('')}
              </div>
            </div>

            <div class="form-group">
              <label>五項能力分配（剩餘點數：<strong id="co-remain" style="color:#a82820;">0</strong> 點，總上限 ${BUDGET} 點）</label>
              <div class="stat-slider-grid">
                ${[
                  ['lea', '統率（帶兵攻防）'],
                  ['war', '武力（單挑衝鋒）'],
                  ['int', '智力（火攻計謀）'],
                  ['pol', '政治（種田經商）'],
                  ['cha', '魅力（徵兵登庸）']
                ].map(([key, label]) => `
                  <div class="stat-slider-item">
                    <div class="stat-slider-head"><span>${label}</span><strong id="co-val-${key}">${cfg[key]}</strong></div>
                    <input type="range" id="co-rng-${key}" min="30" max="100" value="${cfg[key]}" style="width:100%;accent-color:#a82820;" />
                  </div>
                `).join('')}
              </div>
            </div>

            <div class="stat-slider-grid">
              <div class="form-group" style="margin:0;">
                <label>擅長兵種</label>
                <select id="co-troop" class="form-select">
                  <option value="cavalry" ${cfg.troop === 'cavalry' ? 'selected' : ''}>🐎 騎兵（衝鋒最強）</option>
                  <option value="infantry" ${cfg.troop === 'infantry' ? 'selected' : ''}>🛡️ 步兵（攻守穩健）</option>
                  <option value="archer" ${cfg.troop === 'archer' ? 'selected' : ''}>🏹 弓兵（遠距壓制）</option>
                </select>
              </div>
              <div class="form-group" style="margin:0;">
                <label>專屬特技</label>
                <select id="co-skill" class="form-select">
                  ${Object.values(GameData.SKILLS).map(sk => `
                    <option value="${sk.id}" ${cfg.skill === sk.id ? 'selected' : ''}>【${sk.name}】${sk.desc.slice(0, 18)}…</option>
                  `).join('')}
                </select>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div id="co-pack-detail-view" class="hidden"></div>
    `;

    openModal('🌟 自創武將／歷代・明清・民國名將包', bodyHtml, [
      {
        text: '重設全部',
        cls: 'btn-ghost',
        onClick: () => {
          customOfficerCfg = null;
          GameEngine.saveCustomOfficer(null);
          closeModal();
          refreshTitleScreen();
          if (onSaved) onSaved();
        }
      },
      { text: '取消', cls: 'btn-outline', onClick: closeModal },
      {
        text: '儲存設定',
        cls: 'btn-primary',
        onClick: () => {
          const name = (document.getElementById('co-name').value || '').trim() || '無名豪傑';
          const fName = (document.getElementById('co-faction-name').value || '').trim() || `${name}軍`;
          const fullPackIds = packs
            .filter(pk => pk.officers.every(o => selectedOffSet.has(o.id)))
            .map(pk => pk.id);
          const newCfg = {
            enabled: document.getElementById('co-enabled').checked,
            name,
            factionName: fName,
            mode: document.getElementById('co-mode').value,
            startCityId: document.getElementById('co-start-city').value,
            color: document.querySelector('#co-colors .color-swatch.selected')?.dataset.color || GameData.CUSTOM_COLORS[0],
            lea: parseInt(document.getElementById('co-rng-lea').value, 10),
            war: parseInt(document.getElementById('co-rng-war').value, 10),
            int: parseInt(document.getElementById('co-rng-int').value, 10),
            pol: parseInt(document.getElementById('co-rng-pol').value, 10),
            cha: parseInt(document.getElementById('co-rng-cha').value, 10),
            troop: document.getElementById('co-troop').value,
            skill: document.getElementById('co-skill').value,
            enabledPacks: fullPackIds,
            selectedPackOfficers: Array.from(selectedOffSet),
            packDeployMode: document.getElementById('co-pack-deploy').value
          };
          customOfficerCfg = newCfg;
          GameEngine.saveCustomOfficer(newCfg);
          SoundFX.recruit();
          closeModal();
          refreshTitleScreen();
          if (onSaved) onSaved();
        }
      }
    ], { wide: true });

    const mainView = document.getElementById('co-main-view');
    const detailView = document.getElementById('co-pack-detail-view');
    const modalBodyEl = document.getElementById('modal-body');

    // 名將包勾選與計數同步
    function syncPackUI() {
      packs.forEach(pk => {
        const card = document.querySelector(`.pack-toggle-card[data-pack-id="${pk.id}"]`);
        if (!card) return;
        const cnt = pk.officers.filter(o => selectedOffSet.has(o.id)).length;
        const full = cnt === pk.officers.length;
        const partial = cnt > 0 && !full;
        card.classList.toggle('selected', full);
        card.classList.toggle('partial', partial);
        const chk = card.querySelector('.mp-check');
        if (chk) chk.textContent = full ? '✓' : (partial ? '●' : '');
        const pill = card.querySelector(`[data-pack-pill="${pk.id}"]`);
        if (pill) pill.textContent = full ? `已全選 ${cnt}/${pk.officers.length}` : (partial ? `已挑 ${cnt}/${pk.officers.length}` : `未選 0/${pk.officers.length}`);
        const ec = card.querySelector(`[data-enter-count="${pk.id}"]`);
        if (ec) ec.textContent = cnt;
      });
      const extraCount = selectedOffSet.size;
      const totalEl = document.getElementById('co-pack-total');
      if (totalEl) {
        totalEl.innerHTML = `開局總武將數：<strong>${GameData.OFFICERS.length}</strong> 位三國名將 ＋ <strong>${extraCount}</strong> 位自選歷代名將 ＝ <strong style="color:#a82820;font-size:18px;">${GameData.OFFICERS.length + extraCount} 位</strong>！`;
      }
    }

    // 打開單一武將包的「進去單獨挑將」子畫面
    function openPackDetailView(packId) {
      const pk = packs.find(p => p.id === packId);
      if (!pk) return;
      mainView.classList.add('hidden');
      detailView.classList.remove('hidden');

      const renderDetail = () => {
        const cnt = pk.officers.filter(o => selectedOffSet.has(o.id)).length;
        detailView.innerHTML = `
          <div class="pack-detail-topbar">
            <button type="button" class="btn-outline pack-back-btn" id="co-detail-back">← 返回總覽</button>
            <div class="pack-detail-title">
              <strong>${pk.icon} ${pk.name}</strong>
              <span class="era-tag era-${pk.eraTag}">已挑 ${cnt}/${pk.officers.length} 位</span>
            </div>
          </div>
          <div class="pack-detail-actions">
            <button type="button" class="mp-btn mp-btn-accent" id="co-detail-all">✅ 本包全選（${pk.officers.length}位）</button>
            <button type="button" class="mp-btn" id="co-detail-none">❌ 本包全取消</button>
          </div>
          <div class="pack-off-list">
            ${pk.officers.map(o => {
              const on = selectedOffSet.has(o.id);
              const sk = GameData.SKILLS[o.skill];
              const tr = GameData.TROOP_TYPES[o.troop];
              return `
                <button type="button" class="pack-off-item ${on ? 'selected' : ''}" data-pick-oid="${o.id}">
                  <span class="mp-check">${on ? '✓' : ''}</span>
                  ${PortraitKit.renderPortraitHtml(o, 'sm')}
                  <div class="pack-off-info">
                    <div class="pack-off-head">
                      <strong>${o.name}</strong>
                      <span class="skill-pill">${sk ? sk.name : ''}</span>
                      <span class="pack-off-troop">${tr ? tr.icon + tr.name : ''}</span>
                    </div>
                    <div class="pack-off-stats">統<b>${o.lea}</b> 武<b>${o.war}</b> 智<b>${o.int}</b> 政<b>${o.pol}</b> 魅<b>${o.cha}</b></div>
                    <div class="pack-off-bio">${o.bio}</div>
                  </div>
                </button>
              `;
            }).join('')}
          </div>
          <div class="pack-detail-footer">
            <button type="button" class="btn-primary btn-large" id="co-detail-done" style="width:100%;">✓ 選好了（已挑 ${cnt} 位），返回設定總覽</button>
          </div>
        `;

        const backToMain = () => {
          SoundFX.click();
          detailView.classList.add('hidden');
          mainView.classList.remove('hidden');
          syncPackUI();
          if (modalBodyEl) modalBodyEl.scrollTop = 0;
        };

        document.getElementById('co-detail-back').addEventListener('click', backToMain);
        document.getElementById('co-detail-done').addEventListener('click', backToMain);
        document.getElementById('co-detail-all').addEventListener('click', () => {
          SoundFX.click();
          pk.officers.forEach(o => selectedOffSet.add(o.id));
          renderDetail();
        });
        document.getElementById('co-detail-none').addEventListener('click', () => {
          SoundFX.click();
          pk.officers.forEach(o => selectedOffSet.delete(o.id));
          renderDetail();
        });
        detailView.querySelectorAll('[data-pick-oid]').forEach(btn => {
          btn.addEventListener('click', () => {
            SoundFX.click();
            const oid = btn.dataset.pickOid;
            if (selectedOffSet.has(oid)) selectedOffSet.delete(oid);
            else selectedOffSet.add(oid);
            renderDetail();
          });
        });
      };

      renderDetail();
      if (modalBodyEl) modalBodyEl.scrollTop = 0;
    }

    // 點擊卡片上半部：整包全選／整包取消
    document.querySelectorAll('[data-toggle-pack]').forEach(head => {
      head.addEventListener('click', () => {
        SoundFX.click();
        const pk = packs.find(p => p.id === head.dataset.togglePack);
        if (!pk) return;
        const allOn = pk.officers.every(o => selectedOffSet.has(o.id));
        if (allOn) pk.officers.forEach(o => selectedOffSet.delete(o.id));
        else pk.officers.forEach(o => selectedOffSet.add(o.id));
        syncPackUI();
      });
    });

    // 點擊「🔍 進去單獨挑將」按鈕
    document.querySelectorAll('[data-enter-pack]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        SoundFX.click();
        openPackDetailView(btn.dataset.enterPack);
      });
    });

    document.getElementById('co-packs-all').addEventListener('click', () => {
      SoundFX.click();
      packs.forEach(pk => pk.officers.forEach(o => selectedOffSet.add(o.id)));
      syncPackUI();
    });

    document.getElementById('co-packs-none').addEventListener('click', () => {
      SoundFX.click();
      selectedOffSet.clear();
      syncPackUI();
    });
    syncPackUI();

    // 自創武將區域折疊顯示（未勾選時淡化但仍可隨時勾起）
    const enChk = document.getElementById('co-enabled');
    const heroFields = document.getElementById('co-hero-fields');
    const syncHeroFields = () => {
      heroFields.style.opacity = enChk.checked ? '1' : '0.52';
    };
    enChk.addEventListener('change', syncHeroFields);
    syncHeroFields();

    // 綁定能力拉桿互動
    const statKeys = ['lea', 'war', 'int', 'pol', 'cha'];
    function updateBudget(changedKey) {
      let sum = statKeys.reduce((s, k) => s + parseInt(document.getElementById('co-rng-' + k).value, 10), 0);
      if (sum > BUDGET && changedKey) {
        const inp = document.getElementById('co-rng-' + changedKey);
        inp.value = Math.max(30, parseInt(inp.value, 10) - (sum - BUDGET));
        sum = BUDGET;
      }
      statKeys.forEach(k => {
        document.getElementById('co-val-' + k).textContent = document.getElementById('co-rng-' + k).value;
      });
      document.getElementById('co-remain').textContent = Math.max(0, BUDGET - sum);
    }
    statKeys.forEach(k => {
      document.getElementById('co-rng-' + k).addEventListener('input', () => updateBudget(k));
    });
    updateBudget();

    const modeSel = document.getElementById('co-mode');
    const nfBox = document.getElementById('co-new-faction-box');
    const toggleNf = () => nfBox.classList.toggle('hidden', modeSel.value !== 'new_faction');
    modeSel.addEventListener('change', toggleNf);
    toggleNf();

    document.querySelectorAll('#co-colors .color-swatch').forEach(sw => {
      sw.addEventListener('click', () => {
        document.querySelectorAll('#co-colors .color-swatch').forEach(x => x.classList.remove('selected'));
        sw.classList.add('selected');
      });
    });
  }

  // ==================== 啟動遊戲與主畫面渲染 ====================
  function startGame(newState, isFirstLaunch = false) {
    state = newState;
    GameEngine.ensureLifespanState(state);
    GameEngine.ensureSupportState(state);
    const cap = GameEngine.getCapital(state, state.playerFaction);
    selectedCityId = cap ? cap.id : GameData.CITIES[0].id;
    currentTab = 'domestic';
    showScreen('game-screen');
    updateMuteButton();
    renderAll();

    if (isFirstLaunch) {
      const seenGuide = localStorage.getItem('tk_guide_seen') === '1';
      if (!seenGuide) {
        openOnboardingGuide(0);
      }
    }
  }

  function renderAll() {
    if (!state) return;
    renderTopBar();
    AnimFX.updateSeasonWeather(state.month);
    MapView.render(state, selectedCityId, {
      onCitySelect: (cid) => {
        SoundFX.click();
        selectedCityId = cid;
        renderAll();
      }
    });
    renderSidePanel();
    if (state.chronicle.length > 0) {
      document.getElementById('latest-news').textContent = `${state.chronicle[0].date} ${state.chronicle[0].text}`;
    }
    checkAchievementsNow();
  }

  function renderTopBar() {
    const season = GameEngine.getSeasonInfo(state.month);
    const eraPrefix = state.imperial ? `${state.imperial.eraName}・` : '';
    document.getElementById('hud-year-month').textContent = `${eraPrefix}${state.year}年 ${state.month}月`;
    const sEl = document.getElementById('hud-season');
    sEl.textContent = season.name;
    sEl.className = `season-tag ${season.cls}`;

    const pf = state.factions[state.playerFaction];
    document.getElementById('hud-faction-flag').style.background = pf.color;
    document.getElementById('hud-faction-name').textContent = state.imperial ? `👑 ${pf.name}` : pf.name;
    document.getElementById('hud-difficulty-tag').textContent = GameEngine.DIFF_CONFIG[state.difficulty]?.label || '普通';

    const myCities = GameEngine.getFactionCities(state, state.playerFaction);
    const myOffs = GameEngine.getFactionOfficers(state, state.playerFaction);
    const myTroops = myCities.reduce((s, c) => s + c.troops, 0);

    document.getElementById('hud-cities').textContent = myCities.length;
    document.getElementById('hud-officers').textContent = myOffs.length;
    document.getElementById('hud-troops').textContent = myTroops.toLocaleString();
    document.getElementById('hud-reputation').textContent = pf.reputation;

    // 🔔 情報雷達（在野名將、糧食預警、可勸降俘虜、黑市來訪）紅點提示
    const advReport = GameEngine.getAdvisorReport(state);
    const advBadge = document.getElementById('advisor-badge');
    const advBtn = document.getElementById('btn-advisor');
    if (advBadge) {
      advBadge.textContent = advReport.totalAlerts;
      advBadge.classList.toggle('hidden', advReport.totalAlerts <= 0);
    }
    if (advBtn) {
      advBtn.classList.toggle('advisor-alert', advReport.freeOfficers.length > 0 || advReport.lowFoodCities.length > 0);
    }

    // ⛓️ 大牢俘虜人數徽章
    const prisBadge = document.getElementById('prison-badge');
    if (prisBadge) {
      prisBadge.textContent = advReport.prisoners.length;
      prisBadge.classList.toggle('hidden', advReport.prisoners.length <= 0);
    }

    // 🏮 雲遊黑市商人來訪發光提示
    const merBadge = document.getElementById('merchant-badge');
    const merBtn = document.getElementById('btn-merchant');
    if (merBadge) merBadge.classList.toggle('hidden', !advReport.merchantActive);
    if (merBtn) merBtn.classList.toggle('merchant-live', advReport.merchantActive);

    // 任務可領獎紅點提示
    const qStatus = GameEngine.getQuestsStatus(state);
    const qBadge = document.getElementById('quest-badge');
    if (qBadge) {
      qBadge.textContent = qStatus.readyCount;
      qBadge.classList.toggle('hidden', qStatus.readyCount <= 0);
    }

    // 稱帝按鈕狀態（達標時金光閃耀提醒登基！）
    const empBtn = document.getElementById('btn-emperor');
    if (empBtn) {
      const emp = GameEngine.canProclaimEmperor(state);
      empBtn.classList.toggle('emperor-ready', emp.eligible);
      const empLabel = emp.already ? state.imperial.dynastyName : emp.eligible ? '立即稱帝！' : '稱帝';
      empBtn.innerHTML = `<span class="more-icon">👑</span><span>${empLabel}</span>`;
    }

    // ☰ 更多：收在選單裡的功能有新動態時亮起提示
    const moreBadge = document.getElementById('more-badge');
    const moreBtn = document.getElementById('btn-more-menu');
    const empReady = !!(empBtn && empBtn.classList.contains('emperor-ready'));
    const moreAlert = advReport.prisoners.length > 0 || advReport.merchantActive || empReady;
    if (moreBadge) moreBadge.classList.toggle('hidden', !moreAlert);
    if (moreBtn) moreBtn.classList.toggle('more-alert', advReport.merchantActive || empReady);
  }

  function openMoreMenu() {
    document.getElementById('more-menu-panel').classList.remove('hidden');
  }

  function closeMoreMenu() {
    document.getElementById('more-menu-panel').classList.add('hidden');
  }

  function renderSidePanel() {
    const city = state.cities[selectedCityId];
    if (!city) return;
    const owner = state.factions[city.owner];
    const isPlayerCity = city.owner === state.playerFaction;
    const isAlly = GameEngine.isAllied(state, state.playerFaction, city.owner);
    const offs = GameEngine.getCityOfficers(state, city.id);
    const readyOffs = offs.filter(o => !o.acted);

    document.getElementById('panel-city-flag').style.background = owner ? owner.color : '#888';
    document.getElementById('panel-city-name').textContent = `${city.name}（${city.region}）`;
    const sup = isPlayerCity ? GameEngine.describeSupport(state, city) : null;
    document.getElementById('panel-city-owner').innerHTML = isPlayerCity
      ? `${owner.name}・可行動 ${readyOffs.length}/${offs.length} 位${sup ? `<span class="support-pill support-${sup.level}" title="${sup.label}：收入 ${sup.incomePct >= 0 ? '+' : ''}${sup.incomePct}%">民心 ${sup.value}</span>` : ''}`
      : `${owner.name}領地${isAlly ? '【同盟】' : ''}`;
    document.getElementById('panel-city-tier').textContent = city.tier;

    const govRow = document.getElementById('panel-governor-row');
    govRow.classList.toggle('hidden', !isPlayerCity);
    if (isPlayerCity) {
      const gov = GameEngine.getCityGovernor(state, city.id);
      const polId = city.policy || (city.delegated ? 'balanced' : 'manual');
      const pol = GameEngine.POLICIES[polId] || GameEngine.POLICIES.manual;
      const bonus = GameEngine.calcGovernorBonus(gov);
      const cityCorps = GameEngine.getCityCorps(state, city.id);
      const polBadge = cityCorps
        ? `<span class="policy-badge corps-badge">🚩${cityCorps.name}</span>`
        : `<span class="policy-badge pol-${pol.id}">${pol.icon}${pol.name}</span>`;
      document.getElementById('gov-summary').innerHTML = gov
        ? `${PortraitKit.renderPortraitHtml(gov, 'xs')}
           <div style="min-width:0;line-height:1.25;">
             <div style="white-space:nowrap;"><strong>太守：${gov.name}</strong> ${polBadge}</div>
             <div style="font-size:11.5px;color:#6c5740;white-space:nowrap;">內政+${bonus.domPct}% 軍事+${bonus.milPct}%</div>
           </div>`
        : `<div style="line-height:1.25;white-space:nowrap;">
             <strong>未任太守</strong> ${polBadge}
           </div>`;
    }

    document.getElementById('m-gold').textContent = city.gold.toLocaleString();
    document.getElementById('m-food').textContent = city.food.toLocaleString();
    const foodBox = document.getElementById('metric-food-box');
    if (foodBox) foodBox.classList.toggle('metric-clickable', isPlayerCity);
    document.getElementById('m-troops').textContent = city.troops.toLocaleString();
    document.getElementById('m-morale').textContent = city.morale;
    document.getElementById('m-agri').textContent = city.agri;
    document.getElementById('m-comm').textContent = city.comm;
    document.getElementById('m-def').textContent = city.defense;
    document.getElementById('m-offcount').textContent = offs.length;

    const setBar = (id, pct) => {
      const el = document.getElementById(id);
      if (el) el.style.width = `${Math.max(4, Math.min(100, pct))}%`;
    };
    setBar('mb-morale', city.morale);
    setBar('mb-agri', city.agri / 2);
    setBar('mb-comm', city.comm / 2);
    setBar('mb-def', city.defense / 2);

    document.querySelectorAll('.panel-tabs .tab-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.tab === currentTab);
    });

    const content = document.getElementById('panel-tab-content');
    if (currentTab === 'officers') {
      renderOfficersTab(content, city, offs, isPlayerCity);
    } else if (!isPlayerCity) {
      renderEnemyCityHint(content, city, isAlly);
    } else if (currentTab === 'domestic') {
      renderDomesticTab(content, city, readyOffs);
    } else if (currentTab === 'personnel') {
      renderPersonnelTab(content, city, offs, readyOffs);
    } else if (currentTab === 'scheme') {
      renderSchemeTab(content, city, readyOffs);
    } else if (currentTab === 'military') {
      renderMilitaryTab(content, city, readyOffs);
    }
  }

  function renderEnemyCityHint(container, city, isAlly) {
    const freeLocal = GameEngine.getFreeOfficersInCity(state, city.id);
    const adjMine = city.adj.map(id => state.cities[id]).filter(c => c && c.owner === state.playerFaction);
    container.innerHTML = `
      <div class="info-notice">
        <strong>📍 ${city.name}</strong> 目前由 <strong>${state.factions[city.owner].name}</strong> 掌控。<br/>
        ${city.desc}
        ${isAlly ? '<br/><span style="color:#1f603c;font-weight:700;">🤝 目前雙方為同盟，互不侵犯。</span>' : ''}
        ${freeLocal.length > 0 ? `<br/>💡 傳聞此地有在野隱士出沒（${freeLocal.length} 名）。` : ''}
      </div>
      ${adjMine.length > 0 && !isAlly ? `
        <button class="action-card" data-act="quick-attack">
          <div>
            <div class="ac-title">⚔️ 從鄰城【${adjMine[0].name}】出兵攻打此城</div>
            <div class="ac-desc">快速切換至 ${adjMine[0].name} 並開啟出征配置</div>
          </div>
          <span class="ac-cost">立即出征 →</span>
        </button>
      ` : `
        <div class="info-notice">請點選地圖上掛著你家旗幟的城池，即可執行內政、招募、計謀或派兵出征！</div>
      `}
    `;
    const qBtn = container.querySelector('[data-act="quick-attack"]');
    if (qBtn) {
      qBtn.addEventListener('click', () => {
        SoundFX.click();
        selectedCityId = adjMine[0].id;
        currentTab = 'military';
        renderAll();
        openMarchModal(adjMine[0].id, city.id);
      });
    }
  }

  function renderDomesticTab(container, city, readyOffs) {
    const items = [
      { id: 'farm',     icon: '🌾', title: '開墾農田', desc: '提升農業值，夏秋豐收糧草大增（看政治）', cost: '120 金', sortKey: 'pol' },
      { id: 'commerce', icon: '🏮', title: '發展商業', desc: '提升商業值，每季稅收金錢增加（看政治）', cost: '120 金', sortKey: 'pol' },
      { id: 'defense',  icon: '🧱', title: '修築城防', desc: '加固城牆耐久，大幅減少守城損失（看政／統）', cost: '150 金', sortKey: 'pol' },
      { id: 'draft',    icon: '🛡️', title: '徵募士兵', desc: '招募新兵壯大軍勢，會略降士氣（看魅力）', cost: '220金 300糧', sortKey: 'cha' },
      { id: 'train',    icon: '🔥', title: '訓練部隊', desc: '嚴格操練大幅提高士氣與戰力（看統率）', cost: '120 糧', sortKey: 'lea' }
    ];
    const sup = GameEngine.describeSupport(state, city);
    if (sup) {
      items.find(it => it.id === 'draft').desc = '招募新兵壯大軍勢，會略降士氣與民心（看魅力）';
      items.push({ id: 'relief', icon: '🏮', title: '減稅安民', desc: `減免賦稅、撫慰百姓，提高民心（目前 ${sup.value}・${sup.label}；看政治）`, cost: '200 金', sortKey: 'pol' });
    }

    const built = GameEngine.getCityBuildings(city);
    const maxB = GameEngine.getMaxBuildings(city);
    const grain = GameEngine.getGrainPrice(state, city);
    const builtTags = built.length > 0
      ? `<div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:4px;">${built.map(bid => `<span class="bldg-pill">${GameData.BUILDINGS[bid].icon}${GameData.BUILDINGS[bid].name}</span>`).join('')}</div>`
      : '';

    container.innerHTML = (readyOffs.length === 0 ? `<div class="info-notice">本城武將皆已完成本回合行動。可切換其他城池、買賣糧食，或按「結束回合」進入下個月！</div>` : '') + `
      <button class="action-card action-card-grain" data-act="grain-trade">
        <div>
          <div class="ac-title" style="color:#8f4d06;">⚖️ 買賣糧食（糧商市場）</div>
          <div class="ac-desc">${grain.trend}｜每 100 糧 買 ${grain.buyPrice} 金／賣 ${grain.sellPrice} 金（不耗武將次數）</div>
        </div>
        <span class="ac-cost">馬上買賣 →</span>
      </button>
    ` +
      items.map(it => `
        <button class="action-card" data-dom="${it.id}" ${readyOffs.length === 0 ? 'disabled' : ''}>
          <div>
            <div class="ac-title">${it.icon} ${it.title}</div>
            <div class="ac-desc">${it.desc}</div>
          </div>
          <span class="ac-cost">${it.cost}</span>
        </button>
      `).join('') + `
      <button class="action-card" data-act="build-facility" style="border-color:#2e6b4f;background:#f4fbf7;">
        <div>
          <div class="ac-title" style="color:#1e5c3e;">🏗️ 興建城池特色設施（已建 ${built.length}/${maxB}）</div>
          <div class="ac-desc">蓋大兵營、大市場、大糧倉、守城箭樓、神兵鍛造坊或求賢館</div>
          ${builtTags}
        </div>
        <span class="ac-cost">規劃建設 →</span>
      </button>
    `;

    container.querySelector('[data-act="build-facility"]').addEventListener('click', () => {
      SoundFX.click();
      openBuildingModal(city, readyOffs);
    });

    container.querySelector('[data-act="grain-trade"]').addEventListener('click', () => {
      SoundFX.click();
      openGrainTradeModal(city);
    });

    const domCosts = {
      farm:     { gold: 120, food: 0,   statKey: 'agri',    statLabel: '農業' },
      commerce: { gold: 120, food: 0,   statKey: 'comm',    statLabel: '商業' },
      defense:  { gold: 150, food: 0,   statKey: 'defense', statLabel: '城防' },
      draft:    { gold: 220, food: 300, statKey: 'troops',  statLabel: '兵力' },
      train:    { gold: 0,   food: 120, statKey: 'morale',  statLabel: '士氣' },
      relief:   { gold: 200, food: 0,   statKey: 'support', statLabel: '民心' }
    };

    container.querySelectorAll('[data-dom]').forEach(btn => {
      btn.addEventListener('click', () => {
        SoundFX.click();
        const item = items.find(x => x.id === btn.dataset.dom);
        const cfg = domCosts[item.id];
        openOfficerPickerModal(
          `指派武將執行：${item.title}（可複選）`,
          readyOffs,
          item.sortKey,
          (pickedIds) => {
            const ids = Array.isArray(pickedIds) ? pickedIds : [pickedIds];
            const cNow = state.cities[city.id];
            const beforeVal = cNow[cfg.statKey];
            let doneCount = 0;
            let lastMsg = '';
            ids.forEach(oid => {
              const res = GameEngine.doDomestic(state, city.id, oid, item.id);
              if (res.ok) doneCount++;
              lastMsg = res.msg;
            });
            const afterVal = cNow[cfg.statKey];
            const diff = afterVal - beforeVal;
            if (doneCount > 0) {
              SoundFX.domestic();
              if (doneCount === 1) {
                showToast(lastMsg, 3800);
              } else {
                showToast(`✅ 一次派出 ${doneCount} 位武將「${item.title}」！${cNow.name} ${cfg.statLabel} +${diff.toLocaleString()}（目前 ${afterVal.toLocaleString()}）`, 4200);
              }
            } else {
              showToast(lastMsg || '資源不足，無法執行。', 3600);
            }
            renderAll();
            if (doneCount > 0 && diff > 0) {
              MapView.playCityEffect(cNow, 'gold', `${cfg.statLabel} +${diff.toLocaleString()}`);
            }
          },
          item.id,
          { multi: true, city, goldPer: cfg.gold, foodPer: cfg.food }
        );
      });
    });
  }

  function renderPersonnelTab(container, city, allOffs, readyOffs) {
    const freeLocal = GameEngine.getFreeOfficersInCity(state, city.id);
    const friendAdj = city.adj.map(id => state.cities[id]).filter(c => c && c.owner === state.playerFaction);

    const freeAlertHtml = freeLocal.length > 0 ? `
      <button type="button" class="free-alert-banner" data-act="open-advisor-free">
        <div>
          <strong>🌟 本城藏有 ${freeLocal.length} 位在野名將！</strong>
          <div style="font-size:13.5px;color:#5b3812;">${freeLocal.slice(0, 4).map(o => o.name).join('、')}${freeLocal.length > 4 ? '等' : ''}正在城中隱居，點此立刻招攬！</div>
        </div>
        <span class="ac-cost" style="background:#b82c22;color:#fff;padding:5px 10px;border-radius:6px;">馬上招攬 →</span>
      </button>
    ` : '';

    container.innerHTML = freeAlertHtml + `
      <button class="action-card" data-act="search" ${readyOffs.length === 0 ? 'disabled' : ''}>
        <div>
          <div class="ac-title">🔍 探索人才與尋寶</div>
          <div class="ac-desc">巡訪城郊尋找在野名將與失落神兵${freeLocal.length > 0 ? `（此地傳聞有 ${freeLocal.length} 位隱士！）` : ''}</div>
        </div>
        <span class="ac-cost">100 金</span>
      </button>
      <button class="action-card" data-act="recruit" ${readyOffs.length === 0 ? 'disabled' : ''}>
        <div>
          <div class="ac-title">🤝 登庸／挖角名將</div>
          <div class="ac-desc">邀請在野賢才，或挖角相鄰敵城忠誠偏低的敵將（附成功率 %）</div>
        </div>
        <span class="ac-cost">180 金</span>
      </button>
      <button class="action-card" data-act="train" ${readyOffs.length === 0 ? 'disabled' : ''} style="border-color:#c68627;background:#fff8eb;">
        <div>
          <div class="ac-title" style="color:#8f4a06;">🔥 武將閉關修練／拜師學藝</div>
          <div class="ac-desc">永久提升武將五項能力，還能向同城名師拜師學絕學特技！</div>
        </div>
        <span class="ac-cost">200～450 金</span>
      </button>
      <button class="action-card" data-act="reward" ${allOffs.length === 0 ? 'disabled' : ''}>
        <div>
          <div class="ac-title">🎁 賞賜金錢</div>
          <div class="ac-desc">提升部下忠誠度，避免遭到敵國離間挖角</div>
        </div>
        <span class="ac-cost">150 金</span>
      </button>
      <button class="action-card" data-act="treasury">
        <div>
          <div class="ac-title">💎 寶物賞賜與裝備</div>
          <div class="ac-desc">把神兵、名馬、兵書與玉璽賞賜給武將，直接加能力＋忠誠！</div>
        </div>
        <span class="ac-cost">開啟寶庫 →</span>
      </button>
      <button class="action-card" data-act="court" style="border-color:#a82820;background:#fff7f0;">
        <div>
          <div class="ac-title" style="color:#a82820;">🏮 官職冊封與結拜聯姻</div>
          <div class="ac-desc">冊封大將軍／大都督大幅強化戰力，或締結結義／夫妻連攜合擊！</div>
        </div>
        <span class="ac-cost">封官結義 →</span>
      </button>
      <button class="action-card" data-act="transfer" ${friendAdj.length === 0 ? 'disabled' : ''}>
        <div>
          <div class="ac-title">🚚 調動武將與輸送兵糧</div>
          <div class="ac-desc">${friendAdj.length > 0 ? `支援相鄰友城（${friendAdj.map(c => c.name).join('、')}）` : '目前尚無相鄰的自家城池可輸送'}</div>
        </div>
        <span class="ac-cost">免費</span>
      </button>
    `;

    const freeBanner = container.querySelector('[data-act="open-advisor-free"]');
    if (freeBanner) {
      freeBanner.addEventListener('click', () => {
        SoundFX.click();
        openAdvisorModal();
      });
    }

    container.querySelector('[data-act="search"]').addEventListener('click', () => {
      SoundFX.click();
      openOfficerPickerModal('指派武將執行：探索人才（建議高魅力／智力）', readyOffs, 'cha', (oid) => {
        const res = GameEngine.doSearch(state, city.id, oid);
        if (res.recruited || res.foundTreasure) SoundFX.recruit();
        else if (res.ok) SoundFX.domestic();
        showToast(res.msg, 4500);
        renderAll();
      });
    });

    container.querySelector('[data-act="recruit"]').addEventListener('click', () => {
      SoundFX.click();
      openRecruitModal(city, readyOffs);
    });

    container.querySelector('[data-act="train"]').addEventListener('click', () => {
      SoundFX.click();
      openTrainOfficerModal(city.id, null);
    });

    container.querySelector('[data-act="reward"]').addEventListener('click', () => {
      SoundFX.click();
      openRewardModal(city, allOffs);
    });

    container.querySelector('[data-act="treasury"]').addEventListener('click', () => {
      SoundFX.click();
      openTreasuryModal();
    });

    container.querySelector('[data-act="court"]').addEventListener('click', () => {
      SoundFX.click();
      openCourtModal(city);
    });

    container.querySelector('[data-act="transfer"]').addEventListener('click', () => {
      SoundFX.click();
      openTransferModal(city, friendAdj, readyOffs);
    });
  }

  function renderSchemeTab(container, city, readyOffs) {
    const enemyAdj = city.adj.map(id => state.cities[id]).filter(c => c && c.owner !== state.playerFaction);
    const disabled = readyOffs.length === 0 || enemyAdj.length === 0;
    const spied = enemyAdj.filter(c => c.sabotagedBy === state.playerFaction && (c.sabotageTurns || 0) > 0);

    container.innerHTML =
      (enemyAdj.length === 0 ? `<div class="info-notice">本城四周皆為自家領地，請選擇前線與敵城接壤的城池施展計謀！</div>` : '') +
      (spied.length > 0 ? `<div class="info-notice" style="background:#fff4db;border-color:#c68627;margin-bottom:8px;">🚪 <strong>內應已就位：</strong>${spied.map(c => `${c.name}（剩 ${c.sabotageTurns} 回合）`).join('、')} — 現在出兵攻城，城防直接減半！</div>` : '') + `
      <button class="action-card" data-scheme="burn_food" ${disabled ? 'disabled' : ''} style="border-color:#b82c22;background:#fff6ed;">
        <div>
          <div class="ac-title" style="color:#a82820;">🌾🔥 潛入燒糧（新陰招！）</div>
          <div class="ac-desc">專燒敵城 55%～68% 軍糧並大幅重創士氣，讓敵軍未戰先斷糧！</div>
        </div>
        <span class="ac-cost">250 金</span>
      </button>
      <button class="action-card" data-scheme="bribe_gate" ${disabled ? 'disabled' : ''} style="border-color:#8a4a06;background:#fff9eb;">
        <div>
          <div class="ac-title" style="color:#8a4a06;">🚪🗝️ 買通城門內應（新陰招！）</div>
          <div class="ac-desc">收買敵城守軍（持續 3 回合），下次攻城直接城防減半、開戰重擊！</div>
        </div>
        <span class="ac-cost">350 金</span>
      </button>
      <button class="action-card" data-scheme="fire" ${disabled ? 'disabled' : ''}>
        <div>
          <div class="ac-title">🔥 潛入火計</div>
          <div class="ac-desc">焚毀相鄰敵城糧草、破壞城防並折損守軍</div>
        </div>
        <span class="ac-cost">200 金</span>
      </button>
      <button class="action-card" data-scheme="discord" ${disabled ? 'disabled' : ''}>
        <div>
          <div class="ac-title">🗣️ 離間計</div>
          <div class="ac-desc">挑撥敵城駐將忠誠度大降，方便下一步直接挖角！</div>
        </div>
        <span class="ac-cost">200 金</span>
      </button>
      <button class="action-card" data-scheme="rumor" ${disabled ? 'disabled' : ''}>
        <div>
          <div class="ac-title">📜 流言動搖</div>
          <div class="ac-desc">瓦解敵城軍心，大幅降低敵方守軍士氣</div>
        </div>
        <span class="ac-cost">200 金</span>
      </button>
    `;

    container.querySelectorAll('[data-scheme]').forEach(btn => {
      btn.addEventListener('click', () => {
        SoundFX.click();
        openSchemeModal(city, enemyAdj, readyOffs, btn.dataset.scheme);
      });
    });
  }

  function renderMilitaryTab(container, city, readyOffs) {
    const enemyAdj = city.adj.map(id => state.cities[id]).filter(c => c && c.owner !== state.playerFaction);
    const canMarch = readyOffs.length > 0 && city.troops >= 800 && enemyAdj.length > 0;

    let reasonText = '點將統軍、挑選兵種，向相鄰敵城發起進攻！';
    if (enemyAdj.length === 0) reasonText = '四周皆為自家城池，請切換前線城池出征';
    else if (city.troops < 800) reasonText = '至少需有 800 名以上士兵才能出征（請先徵兵）';
    else if (readyOffs.length === 0) reasonText = '本城武將本回合都已行動，請按「結束回合 ▶」下個月即可出兵！';

    container.innerHTML = `
      <button class="action-card" data-act="march" ${!canMarch ? 'disabled' : ''} style="border-color:#a82820;background:#fff4e2;">
        <div>
          <div class="ac-title" style="color:#a82820;">⚔️ 派兵出征攻城</div>
          <div class="ac-desc">${reasonText}</div>
        </div>
        <span class="ac-cost">大軍出擊 →</span>
      </button>
      <button class="action-card" data-act="tournament" style="border-color:#c68627;background:#fffaf0;">
        <div>
          <div class="ac-title" style="color:#8a4a06;">🏟️ 全國比武大會（8強擂台賽）</div>
          <div class="ac-desc">派出我方猛將與天下名將單挑爭霸，奪冠贏重金、名聲與絕世寶物！</div>
        </div>
        <span class="ac-cost">500 金 →</span>
      </button>
      <div class="info-notice">
        <strong>兵種相剋口訣：</strong><br/>
        🐎 <strong>騎兵</strong> 剋 🏹 <strong>弓兵</strong><br/>
        🏹 <strong>弓兵</strong> 剋 🛡️ <strong>步兵</strong><br/>
        🛡️ <strong>步兵</strong> 剋 🐎 <strong>騎兵</strong><br/>
        <span style="font-size:12px;color:#7b6650;">冬季（12～2月）出征糧草消耗會多出三成，請留意糧倉存量。</span>
      </div>
    `;

    container.querySelector('[data-act="march"]').addEventListener('click', () => {
      SoundFX.click();
      openMarchModal(city.id, null);
    });
    container.querySelector('[data-act="tournament"]').addEventListener('click', () => {
      SoundFX.click();
      openTournamentModal();
    });
  }

  function renderOfficersTab(container, city, offs, isPlayerCity) {
    if (offs.length === 0) {
      container.innerHTML = `<div class="info-notice">此城目前沒有駐守武將。</div>`;
      return;
    }
    container.innerHTML = offs.sort((a, b) => (b.lea + b.war + b.int) - (a.lea + a.war + a.int)).map(o => {
      const sk = GameData.SKILLS[o.skill];
      const tr = GameData.TROOP_TYPES[o.troop];
      const eff = GameEngine.getEffectiveStats(state, o);
      const rk = GameEngine.getOfficerRank(o);
      const bonds = GameEngine.getOfficerBonds(state, o.id);
      const tHtml = (eff.items.length > 0 || bonds.length > 0)
        ? `<div class="treasure-row">
            ${eff.items.map(it => `<span class="treasure-pill">${it.icon}${it.name}</span>`).join('')}
            ${bonds.slice(0, 2).map(b => `<span class="bond-pill">${b.type === 'marriage' ? '💞' : '🤝'}${b.label}:${b.partnerName}</span>`).join('')}
          </div>`
        : '';
      return `
        <div class="officer-row clickable ${isPlayerCity && o.acted ? 'acted' : ''}" data-bio-oid="${o.id}">
          ${PortraitKit.renderPortraitHtml(o, 'sm')}
          <div class="officer-info">
            <div class="officer-name-line">
              ${rk.id !== 'none' ? `<span class="rank-pill">${rk.name}</span>` : ''}
              <span>${o.name}</span>
              ${(() => { const lf = GameEngine.describeOfficerLife(state, o); return lf.short ? `<span class="age-pill ${lf.ill ? 'age-ill' : ''}">${lf.short}</span>` : ''; })()}
              <span class="skill-pill" title="${sk.desc}">${sk.name}</span>
              <span style="font-size:11px;color:#7b6650;">${tr.icon}${tr.name}</span>
              ${isPlayerCity ? `<span class="status-pill ${o.acted ? 'status-done' : 'status-ready'}">${o.acted ? '已行動' : '待命'}</span>` : ''}
            </div>
            <div class="officer-stats-line">
              <span>統<strong>${eff.lea}</strong>${eff.bonus.lea ? `<span class="stat-bonus-plus">+${eff.bonus.lea}</span>` : ''}</span>
              <span>武<strong>${eff.war}</strong>${eff.bonus.war ? `<span class="stat-bonus-plus">+${eff.bonus.war}</span>` : ''}</span>
              <span>智<strong>${eff.int}</strong>${eff.bonus.int ? `<span class="stat-bonus-plus">+${eff.bonus.int}</span>` : ''}</span>
              <span>政<strong>${eff.pol}</strong>${eff.bonus.pol ? `<span class="stat-bonus-plus">+${eff.bonus.pol}</span>` : ''}</span>
              <span>魅<strong>${eff.cha}</strong>${eff.bonus.cha ? `<span class="stat-bonus-plus">+${eff.bonus.cha}</span>` : ''}</span>
              <span>忠<strong style="color:${o.loyalty < 75 ? '#c9372c' : '#2b6b45'}">${o.loyalty}</strong></span>
            </div>
            ${tHtml}
          </div>
        </div>
      `;
    }).join('');

    container.querySelectorAll('[data-bio-oid]').forEach(row => {
      row.addEventListener('click', () => {
        SoundFX.click();
        openOfficerBioModal(row.dataset.bioOid);
      });
    });
  }

  function openOfficerBioModal(oid) {
    const o = state.officers[oid];
    if (!o) return;
    const sk = GameData.SKILLS[o.skill];
    const tr = GameData.TROOP_TYPES[o.troop];
    const eff = GameEngine.getEffectiveStats(state, o);
    const isPrison = o.factionId === '__prison__';
    const life = GameEngine.describeOfficerLife(state, o);
    const facName = life.gone ? life.tag : isPrison ? '⛓️ 大牢收押中' : (o.factionId ? (state.factions[o.factionId]?.name || '在野未仕') : '在野未仕');
    const cityName = life.gone ? '—' : isPrison ? '大牢' : (o.cityId ? state.cities[o.cityId]?.name : '未知');
    const isMine = o.factionId === state.playerFaction;

    const fmtStat = (val, bon) => bon ? `${val}<small style="font-size:11px;color:#1f7a44;">(+${bon})</small>` : `${val}`;

    const html = `
      <div style="text-align:center;">
        ${PortraitKit.renderPortraitHtml(o, 'xl')}
        <h2 style="font-size:24px;margin-bottom:4px;">${o.name}${(() => { const h = GameEngine.getDesignatedHeir(state, state.playerFaction); return h && h.id === o.id ? ' <span class="age-pill" style="background:#fff3c4;border-color:#c6963c;">👑 繼承人</span>' : ''; })()}</h2>
        <div style="font-size:13px;color:#7b6650;margin-bottom:8px;">
          所屬：<strong>${facName}</strong> ｜ 所在：<strong>${cityName}</strong> ｜ 擅長兵種：<strong>${tr.icon} ${tr.name}</strong>${!life.gone && life.tag ? ` ｜ 年齡：<strong>${life.tag}</strong>` : ''}
        </div>
        <p style="color:#4a3725;background:#fffaf0;padding:10px 12px;border-radius:7px;border:1px solid rgba(138,111,77,0.35);">${o.bio}</p>
        <div class="bio-stat-grid">
          <div class="bio-stat-item"><span>統率</span><strong>${fmtStat(eff.lea, eff.bonus.lea)}</strong></div>
          <div class="bio-stat-item"><span>武力</span><strong>${fmtStat(eff.war, eff.bonus.war)}</strong></div>
          <div class="bio-stat-item"><span>智力</span><strong>${fmtStat(eff.int, eff.bonus.int)}</strong></div>
          <div class="bio-stat-item"><span>政治</span><strong>${fmtStat(eff.pol, eff.bonus.pol)}</strong></div>
          <div class="bio-stat-item"><span>魅力</span><strong>${fmtStat(eff.cha, eff.bonus.cha)}</strong></div>
        </div>
        <div class="info-notice" style="text-align:left;margin-bottom:10px;">
          <span class="skill-pill">專屬特技：${sk.name}</span> ${sk.desc}
          ${o.factionId ? `<div style="margin-top:6px;">忠誠度：<strong>${o.loyalty}</strong> ｜ 累計功勳：<strong>${o.merit || 0}</strong></div>` : ''}
        </div>
        <div class="info-notice" style="text-align:left;background:#fff8e6;border-color:#c6963c;">
          <strong>💎 已裝備名器寶物（${eff.items.length} 件）：</strong>
          ${eff.items.length > 0
            ? `<div class="treasure-row" style="margin-top:6px;">${eff.items.map(it => `<span class="treasure-pill">${it.icon}${it.name}（${GameEngine.formatTreasureBonusText(it.bonuses)}）</span>`).join('')}</div>`
            : `<span style="color:#7b6650;">目前未裝備寶物（可透過探索尋寶或寶庫賞賜裝備）</span>`
          }
        </div>
      </div>
    `;
    const btns = [];
    if (isMine && !o.acted && o.cityId) {
      btns.push({
        text: '🔥 閉關修練／拜師',
        cls: 'btn-outline',
        onClick: () => openTrainOfficerModal(o.cityId, o.id)
      });
    }
    if (isMine) {
      btns.push({
        text: '💎 為他裝備／更換寶物',
        cls: 'btn-primary',
        onClick: () => openTreasuryModal(o.id)
      });
    }
    const lifeOn = state.lifespanOn !== false;
    const isLeader = state.factions[state.playerFaction]?.leaderId === o.id;
    const curHeir = GameEngine.getDesignatedHeir(state, state.playerFaction);
    if (lifeOn && isMine && !isLeader && (!curHeir || curHeir.id !== o.id)) {
      btns.push({
        text: '👑 立為繼承人',
        cls: 'btn-outline',
        onClick: () => {
          const r = GameEngine.setHeir(state, o.id);
          SoundFX.click();
          showToast(r.ok ? `👑 ${r.msg}` : `⚠️ ${r.msg}`, 3500);
          if (r.ok) { GameEngine.autoSave(state); openOfficerBioModal(o.id); }
        }
      });
    }
    if (isPrison) {
      btns.push({
        text: '⛓️ 前往大牢勸降／贖金',
        cls: 'btn-primary',
        onClick: () => openPrisonModal()
      });
    }
    btns.push({ text: '關閉', cls: 'btn-secondary', onClick: closeModal });
    openModal(`名將列傳：${o.name}`, html, btns);
  }

  // ==================== 💎 國庫寶物系統彈窗 ====================
  function openTreasuryModal(preselectOfficerId = null) {
    const pf = state.playerFaction;
    const myTreasures = GameEngine.getFactionTreasures(state, pf);
    const myOfficers = GameEngine.getFactionOfficers(state, pf).sort((a, b) => (b.war + b.lea + b.int) - (a.war + a.lea + a.int));
    const hiddenCount = (GameData.TREASURES || []).filter(t => {
      const st = GameEngine.ensureTreasures(state)[t.id];
      return !st.holderId && !st.ownerFaction;
    }).length;

    let targetOffId = preselectOfficerId && myOfficers.some(o => o.id === preselectOfficerId)
      ? preselectOfficerId
      : (myOfficers[0]?.id || null);

    const html = `
      <div class="info-notice" style="margin-bottom:12px;">
        每位武將可同時裝備 <strong>神兵・名馬・兵書・珍寶</strong> 各 1 件，賞賜裝備立刻加能力且<strong>忠誠 +10</strong>！<br/>
        💡 九州各地目前還有 <strong>${hiddenCount} 件</strong> 失落神寶等待「探索人才」發掘，攻敗敵將也有機會繳獲敵方寶物！
      </div>
      <div class="form-group">
        <label>選擇要賞賜裝備寶物的武將：</label>
        <select id="tr-target-off" class="form-select">
          ${myOfficers.map(o => {
            const eff = GameEngine.getEffectiveStats(state, o);
            return `<option value="${o.id}" ${o.id === targetOffId ? 'selected' : ''}>${o.name}（統${eff.lea} 武${eff.war} 智${eff.int} 政${eff.pol} 魅${eff.cha}・已帶${eff.items.length}寶）</option>`;
          }).join('')}
        </select>
      </div>
      <div id="treasury-list" style="max-height:360px;overflow-y:auto;">
        ${myTreasures.length === 0
          ? '<div class="info-notice">目前國庫中尚無寶物。快派武將去「人事 → 探索人才」挖寶，或出兵攻打持有神兵的名將吧！</div>'
          : myTreasures.map(t => `
            <div class="treasure-card">
              <div style="display:flex;align-items:center;gap:10px;min-width:0;flex:1;">
                <div class="treasure-icon-box">${t.icon}</div>
                <div style="min-width:0;">
                  <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                    <strong style="font-size:15px;">${t.name}</strong>
                    <span class="rarity-tag rarity-${t.rarity}">${t.rarity}</span>
                    <span style="font-size:12px;color:#7b6650;">${GameData.TREASURE_CATS[t.cat]}</span>
                  </div>
                  <div style="font-size:13px;font-weight:700;color:#1f6e3d;margin-top:2px;">
                    加成：${GameEngine.formatTreasureBonusText(t.bonuses)}
                  </div>
                  <div style="font-size:12px;color:#6c5740;">
                    ${t.holderName ? `目前持有：<strong>${t.holderName}</strong>` : '目前存放於國庫（未裝備）'}
                  </div>
                </div>
              </div>
              <div style="display:flex;flex-direction:column;gap:5px;flex-shrink:0;">
                <button class="btn-primary btn-mini" data-equip-tid="${t.id}">賞賜裝備</button>
                ${t.holderId ? `<button class="btn-outline btn-mini" data-unequip-tid="${t.id}">收回國庫</button>` : ''}
              </div>
            </div>
          `).join('')
        }
      </div>
    `;

    openModal(`💎 國庫寶庫（我方共 ${myTreasures.length} 件名器）`, html, [
      { text: '關閉', cls: 'btn-secondary', onClick: closeModal }
    ], { wide: true });

    document.querySelectorAll('[data-equip-tid]').forEach(btn => {
      btn.addEventListener('click', () => {
        const oid = document.getElementById('tr-target-off').value;
        const res = GameEngine.equipTreasure(state, btn.dataset.equipTid, oid);
        if (res.ok) SoundFX.recruit();
        showToast(res.msg, 3800);
        renderAll();
        openTreasuryModal(oid);
      });
    });

    document.querySelectorAll('[data-unequip-tid]').forEach(btn => {
      btn.addEventListener('click', () => {
        const oid = document.getElementById('tr-target-off').value;
        const res = GameEngine.unequipTreasure(state, btn.dataset.unequipTid);
        if (res.ok) SoundFX.click();
        showToast(res.msg);
        renderAll();
        openTreasuryModal(oid);
      });
    });
  }

  function rateClass(pct) {
    return pct >= 70 ? 'rate-high' : pct >= 40 ? 'rate-mid' : 'rate-low';
  }

  // ==================== 各項互動彈窗 ====================
  function openOfficerPickerModal(title, officers, sortKey, onPick, domesticType = null, opts = {}) {
    const sorted = [...officers].sort((a, b) => b[sortKey] - a[sortKey]);
    const isMulti = !!opts.multi;
    const city = opts.city || null;
    const goldPer = opts.goldPer || 0;
    const foodPer = opts.foodPer || 0;

    let maxAffordable = sorted.length;
    if (isMulti && city) {
      if (goldPer > 0) maxAffordable = Math.min(maxAffordable, Math.floor(city.gold / goldPer));
      if (foodPer > 0) maxAffordable = Math.min(maxAffordable, Math.floor(city.food / foodPer));
    }

    const pickedSet = new Set();
    if (sorted[0] && (!isMulti || maxAffordable > 0)) {
      pickedSet.add(sorted[0].id);
    }

    const multiBarHtml = isMulti ? `
      <div class="multi-pick-bar">
        <div class="multi-pick-summary" id="mp-summary"></div>
        <div class="multi-pick-btns">
          <button type="button" class="mp-btn mp-btn-accent" id="mp-pick-max" ${maxAffordable <= 0 ? 'disabled' : ''}>⚡ 全選可派（${maxAffordable}位）</button>
          ${sorted.length >= 3 ? `<button type="button" class="mp-btn" id="mp-pick-3" ${maxAffordable < 3 ? 'disabled' : ''}>選前 3 位</button>` : ''}
          <button type="button" class="mp-btn" id="mp-clear">全部取消</button>
        </div>
      </div>
    ` : `<p style="margin-bottom:10px;color:#5a4632;">已自動將最適合此任務的武將排在最前面，請點選一位執行：</p>`;

    const html = `
      ${multiBarHtml}
      <div class="selectable-list">
        ${sorted.map((o) => {
          const sk = GameData.SKILLS[o.skill];
          const preview = domesticType ? GameEngine.calcDomesticPreview(o, domesticType) : '';
          const isChecked = pickedSet.has(o.id);
          return `
            <div class="selectable-item ${isChecked ? 'selected' : ''}" data-oid="${o.id}">
              ${isMulti ? `<span class="mp-check">${isChecked ? '✓' : ''}</span>` : ''}
              ${PortraitKit.renderPortraitHtml(o, 'sm')}
              <div class="officer-info">
                <div class="officer-name-line">
                  <span>${o.name}</span>
                  <span class="skill-pill">${sk.name}</span>
                  ${preview ? `<span class="gain-pill">預計 ${preview}</span>` : ''}
                </div>
                <div class="officer-stats-line">
                  <span>統 ${o.lea}</span><span>武 ${o.war}</span><span>智 ${o.int}</span><span>政 ${o.pol}</span><span>魅 ${o.cha}</span>
                </div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;

    openModal(title, html, [
      { text: '取消', cls: 'btn-outline', onClick: closeModal },
      {
        text: '確認指派',
        cls: 'btn-primary',
        id: 'btn-picker-confirm',
        onClick: () => {
          const list = sorted.filter(o => pickedSet.has(o.id)).map(o => o.id);
          if (list.length === 0) return;
          closeModal();
          onPick(isMulti ? list : list[0]);
        }
      }
    ]);

    const confirmBtn = document.getElementById('btn-picker-confirm');

    function syncPickerUI() {
      document.querySelectorAll('#modal-body .selectable-item').forEach(el => {
        const on = pickedSet.has(el.dataset.oid);
        el.classList.toggle('selected', on);
        const chk = el.querySelector('.mp-check');
        if (chk) chk.textContent = on ? '✓' : '';
      });

      if (!isMulti) {
        if (confirmBtn) confirmBtn.disabled = pickedSet.size === 0;
        return;
      }

      const cnt = pickedSet.size;
      const totalGold = cnt * goldPer;
      const totalFood = cnt * foodPer;
      const costParts = [];
      if (totalGold > 0) costParts.push(`💰 ${totalGold.toLocaleString()} 金`);
      if (totalFood > 0) costParts.push(`🌾 ${totalFood.toLocaleString()} 糧`);
      const costText = costParts.length > 0 ? costParts.join('、') : '免費';

      const overBudget = city && ((totalGold > city.gold) || (totalFood > city.food));
      const sumEl = document.getElementById('mp-summary');
      if (sumEl) {
        if (maxAffordable <= 0) {
          sumEl.innerHTML = `<span style="color:#a82820;font-weight:800;">⚠️ 城裡資源不夠，無法執行（現有 💰${city.gold.toLocaleString()} 金 ｜ 🌾${city.food.toLocaleString()} 糧）</span>`;
        } else if (overBudget) {
          sumEl.innerHTML = `<span style="color:#a82820;font-weight:800;">⚠️ 已選 ${cnt} 位（需 ${costText}），超過城內資源！最多可選 ${maxAffordable} 位</span>`;
        } else {
          sumEl.innerHTML = `已選 <strong>${cnt}</strong> 位（可複選，點頭像即可勾選）｜總花費：<strong>${costText}</strong>`;
        }
      }

      if (confirmBtn) {
        confirmBtn.disabled = cnt === 0 || overBudget;
        if (cnt === 0) confirmBtn.textContent = '請至少勾選 1 位';
        else if (overBudget) confirmBtn.textContent = `資源不夠（最多 ${maxAffordable} 位）`;
        else confirmBtn.textContent = `確認派 ${cnt} 位（${costText}）`;
      }
    }

    document.querySelectorAll('#modal-body .selectable-item').forEach(item => {
      item.addEventListener('click', () => {
        SoundFX.click();
        const oid = item.dataset.oid;
        if (isMulti) {
          if (pickedSet.has(oid)) pickedSet.delete(oid);
          else pickedSet.add(oid);
        } else {
          pickedSet.clear();
          pickedSet.add(oid);
        }
        syncPickerUI();
      });
    });

    if (isMulti) {
      const btnMax = document.getElementById('mp-pick-max');
      if (btnMax) {
        btnMax.addEventListener('click', () => {
          SoundFX.click();
          pickedSet.clear();
          sorted.slice(0, maxAffordable).forEach(o => pickedSet.add(o.id));
          syncPickerUI();
        });
      }
      const btn3 = document.getElementById('mp-pick-3');
      if (btn3) {
        btn3.addEventListener('click', () => {
          SoundFX.click();
          pickedSet.clear();
          sorted.slice(0, Math.min(3, maxAffordable)).forEach(o => pickedSet.add(o.id));
          syncPickerUI();
        });
      }
      const btnClear = document.getElementById('mp-clear');
      if (btnClear) {
        btnClear.addEventListener('click', () => {
          SoundFX.click();
          pickedSet.clear();
          syncPickerUI();
        });
      }
    }

    syncPickerUI();
  }

  function openRecruitModal(city, readyOffs) {
    // 收集可登庸名單：本城／鄰城在野名將 + 相鄰敵城非君主武將
    const candidates = [];
    Object.values(state.officers).forEach(o => {
      if (o.factionId === null && (o.cityId === city.id || city.adj.includes(o.cityId))) {
        candidates.push({ officer: o, tag: `在野（${state.cities[o.cityId]?.name || '民間'}）`, priority: 1 });
      } else if (o.factionId && o.factionId !== state.playerFaction && city.adj.includes(o.cityId)) {
        if (state.factions[o.factionId]?.leaderId !== o.id) {
          candidates.push({ officer: o, tag: `${state.factions[o.factionId].name}軍・忠誠 ${o.loyalty}`, priority: 2 });
        }
      }
    });
    candidates.sort((a, b) => a.priority - b.priority || a.officer.loyalty - b.officer.loyalty);

    if (candidates.length === 0) {
      openModal('登庸／挖角名將', '<div class="info-notice">目前周邊沒有發現可登庸的在野名將或敵將。建議先執行「探索人才」，或對敵城施放「離間計」！</div>');
      return;
    }

    const sortedExec = [...readyOffs].sort((a, b) => b.cha - a.cha);
    let selectedTarget = candidates[0].officer.id;

    const html = `
      <div class="form-group">
        <label>一、選擇前去說服的使者（切換使者會即時重新計算成功率 %）</label>
        <select id="rec-exec" class="form-select">
          ${sortedExec.map(o => `<option value="${o.id}">${o.name}（魅力 ${o.cha}・特技：${GameData.SKILLS[o.skill].name}）</option>`).join('')}
        </select>
      </div>
      <div id="rec-rate-summary" class="rate-preview-box"></div>
      <div class="form-group">
        <label>二、選擇想延攬或挖角的對象（花費 180 金）</label>
        <div class="selectable-list" id="rec-cand-list">
          ${candidates.map((c, idx) => {
            const o = c.officer;
            return `
              <div class="selectable-item ${idx === 0 ? 'selected' : ''}" data-tid="${o.id}">
                ${PortraitKit.renderPortraitHtml(o, 'sm')}
                <div class="officer-info">
                  <div class="officer-name-line">
                    <span>${o.name}</span>
                    <span class="skill-pill">${GameData.SKILLS[o.skill].name}</span>
                    <span class="rate-badge" data-rec-badge="${o.id}" style="margin-left:auto;">--%</span>
                  </div>
                  <div class="officer-stats-line">
                    <span>統 ${o.lea}</span><span>武 ${o.war}</span><span>智 ${o.int}</span><span>政 ${o.pol}</span><span>魅 ${o.cha}</span>
                    <span style="margin-left:auto;color:#7b6650;">${c.tag}</span>
                  </div>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;

    openModal('登庸／挖角名將', html, [
      { text: '取消', cls: 'btn-outline', onClick: closeModal },
      {
        text: '派人招攬（180 金）',
        cls: 'btn-primary',
        id: 'btn-confirm-recruit',
        onClick: () => {
          const execId = document.getElementById('rec-exec').value;
          const res = GameEngine.doRecruit(state, city.id, execId, selectedTarget);
          closeModal();
          if (res.success) SoundFX.recruit();
          showToast(res.msg, 4200);
          renderAll();
        }
      }
    ], { wide: true });

    function refreshRecruitRates() {
      const execId = document.getElementById('rec-exec').value;
      candidates.forEach(c => {
        const info = GameEngine.calcRecruitRate(state, execId, c.officer.id);
        const badge = document.querySelector(`[data-rec-badge="${c.officer.id}"]`);
        if (badge) {
          badge.textContent = `成功率 ${info.pct}%`;
          badge.className = `rate-badge ${rateClass(info.pct)}`;
        }
      });
      const selInfo = GameEngine.calcRecruitRate(state, execId, selectedTarget);
      const tObj = state.officers[selectedTarget];
      const box = document.getElementById('rec-rate-summary');
      if (box && tObj) {
        box.innerHTML = `
          <div>
            <strong>目標：【${tObj.name}】預估招攬成功率</strong>
            <div class="rate-reasons">${selInfo.reasons.join(' ｜ ')}</div>
          </div>
          <div class="rate-big-num ${rateClass(selInfo.pct)}">${selInfo.pct}%</div>
        `;
      }
    }

    document.getElementById('rec-exec').addEventListener('change', refreshRecruitRates);
    document.querySelectorAll('#rec-cand-list .selectable-item').forEach(el => {
      el.addEventListener('click', () => {
        document.querySelectorAll('#rec-cand-list .selectable-item').forEach(x => x.classList.remove('selected'));
        el.classList.add('selected');
        selectedTarget = el.dataset.tid;
        refreshRecruitRates();
      });
    });
    refreshRecruitRates();
  }

  function openRewardModal(city, offs) {
    const sorted = [...offs].sort((a, b) => a.loyalty - b.loyalty);
    let targetId = sorted[0]?.id;
    const html = `
      <p style="margin-bottom:10px;">花費 150 金賞賜一位武將，可大幅提升其忠誠度（免消耗武將行動次數）：</p>
      <div class="selectable-list">
        ${sorted.map((o, idx) => `
          <div class="selectable-item ${idx === 0 ? 'selected' : ''}" data-tid="${o.id}">
            ${PortraitKit.renderPortraitHtml(o, 'sm')}
            <div class="officer-info">
              <div class="officer-name-line">
                <span>${o.name}</span>
                <span style="margin-left:auto;font-weight:700;color:${o.loyalty < 80 ? '#c9372c' : '#2e6b4f'}">目前忠誠：${o.loyalty}</span>
              </div>
            </div>
          </div>
        `).join('')}
      </div>
    `;
    openModal('賞賜武將忠誠', html, [
      { text: '取消', cls: 'btn-outline', onClick: closeModal },
      {
        text: '厚賜 150 金',
        cls: 'btn-primary',
        onClick: () => {
          const res = GameEngine.doReward(state, city.id, targetId);
          closeModal();
          if (res.ok) SoundFX.domestic();
          showToast(res.msg);
          renderAll();
        }
      }
    ]);

    document.querySelectorAll('#modal-body .selectable-item').forEach(el => {
      el.addEventListener('click', () => {
        document.querySelectorAll('#modal-body .selectable-item').forEach(x => x.classList.remove('selected'));
        el.classList.add('selected');
        targetId = el.dataset.tid;
      });
    });
  }

  function openTransferModal(city, friendAdj, readyOffs) {
    const maxTroops = Math.max(0, city.troops - 300);
    const html = `
      <div class="form-group">
        <label>一、選擇輸送目的地（相鄰自家城池）</label>
        <select id="tr-dest" class="form-select">
          ${friendAdj.map(c => `<option value="${c.id}">${c.name}（現有兵力 ${c.troops.toLocaleString()}・金 ${c.gold}・糧 ${c.food}）</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label>二、輸送兵力：<strong id="tr-troops-val">0</strong>（本城保留至少 300 守兵）</label>
        <div class="range-row">
          <input type="range" id="tr-troops" min="0" max="${maxTroops}" step="100" value="0" />
        </div>
      </div>
      <div class="stat-slider-grid" style="margin-bottom:12px;">
        <div class="form-group" style="margin:0;">
          <label>輸送金錢：<strong id="tr-gold-val">0</strong></label>
          <input type="range" id="tr-gold" min="0" max="${city.gold}" step="50" value="0" style="width:100%;accent-color:#a82820;" />
        </div>
        <div class="form-group" style="margin:0;">
          <label>輸送糧草：<strong id="tr-food-val">0</strong></label>
          <input type="range" id="tr-food" min="0" max="${city.food}" step="100" value="0" style="width:100%;accent-color:#a82820;" />
        </div>
      </div>
      <div class="form-group">
        <label>三、勾選隨行調動的武將（可多選）</label>
        <div class="selectable-list" style="max-height:190px;">
          ${readyOffs.length === 0 ? '<div class="info-notice">本城目前無待命武將可調動（仍可輸送兵糧）</div>' : readyOffs.map(o => `
            <label class="selectable-item">
              <input type="checkbox" class="tr-off-chk" value="${o.id}" />
              ${PortraitKit.renderPortraitHtml(o, 'xs')}
              <strong>${o.name}</strong>
              <span style="font-size:13px;color:#5a4632;">統${o.lea} 武${o.war} 智${o.int} 政${o.pol}</span>
            </label>
          `).join('')}
        </div>
      </div>
    `;
    openModal(`從【${city.name}】調動與輸送`, html, [
      { text: '取消', cls: 'btn-outline', onClick: closeModal },
      {
        text: '確認輸送',
        cls: 'btn-primary',
        onClick: () => {
          const destId = document.getElementById('tr-dest').value;
          const troops = parseInt(document.getElementById('tr-troops').value, 10);
          const gold = parseInt(document.getElementById('tr-gold').value, 10);
          const food = parseInt(document.getElementById('tr-food').value, 10);
          const oids = Array.from(document.querySelectorAll('.tr-off-chk:checked')).map(x => x.value);
          const res = GameEngine.doTransfer(state, city.id, destId, oids, troops, gold, food);
          closeModal();
          if (res.ok) SoundFX.domestic();
          showToast(res.msg);
          renderAll();
        }
      }
    ]);

    ['troops', 'gold', 'food'].forEach(k => {
      const inp = document.getElementById('tr-' + k);
      inp.addEventListener('input', () => {
        document.getElementById(`tr-${k}-val`).textContent = parseInt(inp.value, 10).toLocaleString();
      });
    });
  }

  function openSchemeModal(city, enemyAdj, readyOffs, schemeType) {
    const names = {
      fire: '🔥 潛入火計',
      discord: '🗣️ 離間計',
      rumor: '📜 流言動搖',
      burn_food: '🌾🔥 潛入燒糧',
      bribe_gate: '🚪🗝️ 買通城門內應'
    };
    const cost = (GameEngine.SCHEME_COSTS && GameEngine.SCHEME_COSTS[schemeType]) || 200;
    const sorted = [...readyOffs].sort((a, b) => b.int - a.int);

    const html = `
      <div class="form-group">
        <label>一、選擇目標敵城</label>
        <select id="sc-target" class="form-select">
          ${enemyAdj.map(c => `<option value="${c.id}">${c.name}（${state.factions[c.owner].name}軍・兵力 ${c.troops.toLocaleString()}・糧 ${c.food.toLocaleString()}・城防 ${c.defense}${c.sabotagedBy === state.playerFaction && (c.sabotageTurns || 0) > 0 ? '・🗝️已有內應' : ''}）</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label>二、選擇執行計謀的軍師（智力與特技決定成功率 %）</label>
        <select id="sc-officer" class="form-select">
          ${sorted.map(o => `<option value="${o.id}">${o.name}（智力 ${o.int}・特技：${GameData.SKILLS[o.skill].name}）</option>`).join('')}
        </select>
      </div>
      <div id="sc-rate-box" class="rate-preview-box"></div>
      <div class="info-notice">施展此計將花費 <strong>${cost} 金</strong>，擁有「神算、鬼謀、火神、連環、傾城」特技的軍師成功率與效果會大幅提高！</div>
    `;

    openModal(names[schemeType] || '施展計謀', html, [
      { text: '取消', cls: 'btn-outline', onClick: closeModal },
      {
        text: `發動計謀（${cost} 金）`,
        cls: 'btn-primary',
        onClick: () => {
          const targetId = document.getElementById('sc-target').value;
          const oid = document.getElementById('sc-officer').value;
          const res = GameEngine.doScheme(state, city.id, targetId, oid, schemeType);
          closeModal();
          if (res.success) {
            if (schemeType === 'fire' || schemeType === 'burn_food') SoundFX.fire();
            else SoundFX.domestic();
          }
          showToast(res.msg, 4800);
          renderAll();
          if (res.success && state.cities[targetId]) {
            const fxType = schemeType === 'bribe_gate' ? 'spy' : (schemeType === 'fire' || schemeType === 'burn_food') ? 'fire' : 'gold';
            const fxText = schemeType === 'bribe_gate' ? '內應潛入!' : schemeType === 'burn_food' ? '糧倉起火!' : schemeType === 'fire' ? '火計成功!' : '計謀得逞!';
            MapView.playCityEffect(state.cities[targetId], fxType, fxText);
          }
        }
      }
    ]);

    function refreshSchemeRate() {
      const tid = document.getElementById('sc-target').value;
      const oid = document.getElementById('sc-officer').value;
      const info = GameEngine.calcSchemeRate(state, oid, tid, schemeType);
      const box = document.getElementById('sc-rate-box');
      if (box) {
        box.innerHTML = `
          <div>
            <strong>預估計謀成功率</strong>
            <div class="rate-reasons">${info.reasons.join(' ｜ ')}</div>
          </div>
          <div class="rate-big-num ${rateClass(info.pct)}">${info.pct}%</div>
        `;
      }
    }
    document.getElementById('sc-target').addEventListener('change', refreshSchemeRate);
    document.getElementById('sc-officer').addEventListener('change', refreshSchemeRate);
    refreshSchemeRate();
  }

  // ==================== 出征配置與行軍 ====================
  function openMarchModal(fromCityId, preselectedTargetId) {
    const fromCity = state.cities[fromCityId];
    const readyOffs = GameEngine.getReadyOfficers(state, fromCityId).sort((a, b) => (b.lea + b.war) - (a.lea + a.war));
    const enemyAdj = fromCity.adj.map(id => state.cities[id]).filter(c => c && c.owner !== state.playerFaction);

    if (readyOffs.length === 0 || enemyAdj.length === 0 || fromCity.troops < 800) {
      showToast('目前無法出征（需有待命武將、至少 800 兵力且有相鄰敵城）。');
      return;
    }

    const defaultTarget = (preselectedTargetId && enemyAdj.some(c => c.id === preselectedTargetId))
      ? preselectedTargetId
      : enemyAdj[0].id;
    const maxSend = Math.max(500, fromCity.troops - 300);
    const defaultSend = Math.min(maxSend, Math.max(500, Math.round(maxSend * 0.8 / 100) * 100));
    let selectedTroopType = readyOffs[0].troop || 'cavalry';
    let selectedFormation = 'yulin';
    const isWinter = state.month === 12 || state.month <= 2;

    const html = `
      <div class="form-group">
        <label>一、選擇進攻目標城池</label>
        <select id="march-target" class="form-select">
          ${enemyAdj.map(c => {
            const ally = GameEngine.isAllied(state, state.playerFaction, c.owner);
            const hasSpy = c.sabotagedBy === state.playerFaction && (c.sabotageTurns || 0) > 0;
            return `<option value="${c.id}" ${c.id === defaultTarget ? 'selected' : ''}>${c.name}（${state.factions[c.owner].name}軍・守兵 ${c.troops.toLocaleString()}・城防 ${c.defense}${hasSpy ? '・🚪內應就位!' : ''}${ally ? '・⚠同盟中' : ''}）</option>`;
          }).join('')}
        </select>
      </div>

      <div class="form-group">
        <label>二、挑選領軍武將（第一位為主將，最多共選 3 位）</label>
        <div id="march-bond-hint" class="hidden" style="margin-bottom:6px;padding:6px 10px;border-radius:6px;background:#fde8ef;border:1px solid #e69cb5;color:#991f4b;font-size:13px;font-weight:700;"></div>
        <div class="selectable-list" style="max-height:145px;">
          ${readyOffs.map((o, idx) => `
            <label class="selectable-item">
              <input type="checkbox" class="march-off-chk" value="${o.id}" ${idx < Math.min(2, readyOffs.length) ? 'checked' : ''} />
              ${PortraitKit.renderPortraitHtml(o, 'xs')}
              <strong>${o.name}</strong>
              <span class="skill-pill">${GameData.SKILLS[o.skill].name}</span>
              <span style="font-size:12px;color:#5a4632;">統${o.lea} 武${o.war} 智${o.int}・擅長${GameData.TROOP_TYPES[o.troop].name}</span>
            </label>
          `).join('')}
        </div>
      </div>

      <div class="form-group">
        <label>三、選擇出戰兵種（騎剋弓・弓剋步・步剋騎）</label>
        <div class="troop-radio-group" id="march-troop-group">
          ${Object.values(GameData.TROOP_TYPES).map(t => `
            <button type="button" class="troop-option ${t.id === selectedTroopType ? 'selected' : ''}" data-tt="${t.id}">
              <strong>${t.icon} ${t.name}</strong>
              <span>${t.desc}</span>
            </button>
          `).join('')}
        </div>
      </div>

      <div class="form-group">
        <label>四、選擇古代兵法陣型</label>
        <div class="form-grid-2" id="march-form-group">
          ${Object.values(GameData.FORMATIONS).map(f => `
            <button type="button" class="troop-option ${f.id === selectedFormation ? 'selected' : ''}" data-fm="${f.id}">
              <strong>${f.icon} ${f.name}</strong>
              <span>${f.desc}</span>
            </button>
          `).join('')}
        </div>
      </div>

      <div class="form-group">
        <label>
          五、出征兵力：<strong id="march-troops-val">${defaultSend.toLocaleString()}</strong> 人　
          ｜ 預計耗糧：<strong id="march-food-val" style="color:#a82820;">0</strong>（城中現有 ${fromCity.food.toLocaleString()} 糧${isWinter ? '・冬季多耗30%' : ''}）
        </label>
        <div class="range-row">
          <input type="range" id="march-troops" min="500" max="${maxSend}" step="100" value="${defaultSend}" />
        </div>
      </div>

      <div id="march-ally-box" class="form-group hidden">
        <label>六、🤝 鄰城聯軍夾擊（勾選可由相鄰友城派援軍，獲 +10%～+16% 夾擊加成！）</label>
        <div id="march-ally-list" class="ally-reinforce-list"></div>
      </div>
    `;

    openModal(`點將出征（出發城：${fromCity.name}）`, html, [
      { text: '取消', cls: 'btn-outline', onClick: closeModal },
      { text: '⚖️ 先去買糧', cls: 'btn-secondary', onClick: () => openGrainTradeModal(fromCity, { mode: 'buy' }) },
      {
        text: '擂鼓出兵！',
        cls: 'btn-primary',
        id: 'btn-confirm-march',
        onClick: () => {
          const targetId = document.getElementById('march-target').value;
          const targetCity = state.cities[targetId];
          if (GameEngine.isAllied(state, state.playerFaction, targetCity.owner)) {
            showToast(`目前與 ${state.factions[targetCity.owner].name} 為同盟！若要攻打請先到「外交」解除同盟。`);
            return;
          }
          const pickedIds = Array.from(document.querySelectorAll('.march-off-chk:checked')).map(x => x.value).slice(0, 3);
          if (pickedIds.length === 0) {
            showToast('請至少勾選一位領軍武將！');
            return;
          }
          const sendTroops = parseInt(document.getElementById('march-troops').value, 10);
          const foodCost = calcFoodCost(sendTroops, pickedIds);
          if (fromCity.food < foodCost) {
            showToast(`糧食不夠！出征需要 ${foodCost.toLocaleString()} 糧，請調低兵力或按下方「先去買糧」。`);
            return;
          }

          const reinforcements = Array.from(document.querySelectorAll('.march-ally-chk:checked')).map(chk => ({
            cityId: chk.value,
            troops: parseInt(chk.dataset.troops, 10) || 0,
            foodCost: parseInt(chk.dataset.food, 10) || 0
          })).filter(r => r.troops > 0);
          const allyTroopsSum = reinforcements.reduce((s, r) => s + r.troops, 0);

          closeModal();
          SoundFX.drum();
          const mainName = state.officers[pickedIds[0]]?.name || '大軍';
          const totalOut = sendTroops + allyTroopsSum;
          showToast(`${mainName} 布下「${GameData.FORMATIONS[selectedFormation].name}」率 ${totalOut.toLocaleString()} 大軍${reinforcements.length > 0 ? '（含鄰城聯軍！）' : ''}開赴 ${targetCity.name}！`, 2600);

          MapView.animateMarch(fromCity, targetCity, state.factions[state.playerFaction].color, `${mainName}軍`, () => {
            const battle = GameEngine.createBattle(state, {
              isPlayerAttacking: true,
              fromCityId,
              toCityId: targetId,
              attackerOfficerIds: pickedIds,
              attackerTroops: sendTroops,
              attackerTroopType: selectedTroopType,
              attackerFormation: selectedFormation,
              foodCost,
              reinforcements
            });
            openBattleScreen(battle);
          });
        }
      }
    ], { wide: true });

    function calcFoodCost(troops, ids) {
      const winterMul = isWinter ? 1.3 : 1.0;
      const hasJixing = ids.some(id => state.officers[id]?.skill === 'jixing');
      return Math.round(troops * 0.25 * winterMul * (hasJixing ? 0.75 : 1.0));
    }

    function refreshAllies() {
      const targetId = document.getElementById('march-target').value;
      const targetCity = state.cities[targetId];
      const box = document.getElementById('march-ally-box');
      const listEl = document.getElementById('march-ally-list');
      if (!targetCity || !box || !listEl) return;

      const allyCities = targetCity.adj
        .map(id => state.cities[id])
        .filter(c => c && c.id !== fromCityId && c.owner === state.playerFaction && c.troops >= 1200 && c.food >= 200);

      if (allyCities.length === 0) {
        box.classList.add('hidden');
        listEl.innerHTML = '';
        return;
      }

      box.classList.remove('hidden');
      listEl.innerHTML = allyCities.map(ac => {
        const sendT = Math.min(4500, Math.max(500, Math.floor((ac.troops - 600) * 0.45 / 100) * 100));
        const sendF = Math.min(ac.food, Math.round(sendT * 0.22));
        return `
          <label class="ally-reinforce-item">
            <input type="checkbox" class="march-ally-chk" value="${ac.id}" data-troops="${sendT}" data-food="${sendF}" checked />
            <div>
              <strong>🏯 ${ac.name} 派援軍 +${sendT.toLocaleString()} 兵</strong>
              <span>（耗 ${ac.name} ${sendF.toLocaleString()} 糧・夾擊傷害加成！）</span>
            </div>
          </label>
        `;
      }).join('');
    }

    function refreshFoodDisplay() {
      const troops = parseInt(document.getElementById('march-troops').value, 10);
      const ids = Array.from(document.querySelectorAll('.march-off-chk:checked')).map(x => x.value);
      document.getElementById('march-troops-val').textContent = troops.toLocaleString();
      document.getElementById('march-food-val').textContent = calcFoodCost(troops, ids).toLocaleString();
      const pickedObjs = ids.map(id => state.officers[id]).filter(Boolean);
      const bond = GameEngine.findBondInArmy(state, pickedObjs);
      const bh = document.getElementById('march-bond-hint');
      if (bh) {
        if (bond) {
          bh.textContent = `✨ 羈絆發動！【${bond.a.name}】與【${bond.b.name}】（${bond.label}）同場作戰，將觸發連攜合擊暴擊！`;
          bh.classList.remove('hidden');
        } else {
          bh.classList.add('hidden');
        }
      }
    }

    document.getElementById('march-target').addEventListener('change', refreshAllies);
    document.getElementById('march-troops').addEventListener('input', refreshFoodDisplay);
    document.querySelectorAll('.march-off-chk').forEach(chk => {
      chk.addEventListener('change', () => {
        const checked = document.querySelectorAll('.march-off-chk:checked');
        if (checked.length > 3) chk.checked = false;
        refreshFoodDisplay();
      });
    });
    document.querySelectorAll('#march-troop-group .troop-option').forEach(b => {
      b.addEventListener('click', () => {
        document.querySelectorAll('#march-troop-group .troop-option').forEach(x => x.classList.remove('selected'));
        b.classList.add('selected');
        selectedTroopType = b.dataset.tt;
      });
    });
    document.querySelectorAll('#march-form-group .troop-option').forEach(b => {
      b.addEventListener('click', () => {
        document.querySelectorAll('#march-form-group .troop-option').forEach(x => x.classList.remove('selected'));
        b.classList.add('selected');
        selectedFormation = b.dataset.fm;
      });
    });
    refreshAllies();
    refreshFoodDisplay();
  }

  // ==================== 戰場指令對決介面 ====================
  function stopAutoBattle() {
    autoBattleOn = false;
    if (autoBattleTimer) {
      clearTimeout(autoBattleTimer);
      autoBattleTimer = null;
    }
    const ab = document.getElementById('btn-battle-auto');
    if (ab) {
      ab.textContent = '🤖 自動交戰：關';
      ab.classList.remove('active');
    }
  }

  function scheduleNextAutoStep() {
    if (!autoBattleOn || !activeBattle || activeBattle.finished) {
      stopAutoBattle();
      return;
    }
    autoBattleTimer = setTimeout(() => {
      if (!autoBattleOn || !activeBattle || activeBattle.finished) {
        stopAutoBattle();
        return;
      }
      const nextCmd = GameEngine.pickAutoPlayerCmd(state, activeBattle);
      handleBattleCommand(nextCmd, true);
    }, 620);
  }

  function toggleAutoBattle() {
    if (!activeBattle || activeBattle.finished) return;
    SoundFX.click();
    if (autoBattleOn) {
      stopAutoBattle();
    } else {
      autoBattleOn = true;
      const ab = document.getElementById('btn-battle-auto');
      if (ab) {
        ab.textContent = '⏸️ 暫停自動交戰';
        ab.classList.add('active');
      }
      scheduleNextAutoStep();
    }
  }

  function handleQuickResolveBattle() {
    if (!activeBattle || activeBattle.finished) return;
    stopAutoBattle();
    SoundFX.drum();
    document.getElementById('battle-fx').textContent = '⚡ 全軍急速決戰！！';
    GameEngine.autoResolveBattle(state, activeBattle);
    renderBattleUI();
    setTimeout(finishBattleFlow, 420);
  }

  function handleDefenseReinforce() {
    if (!activeBattle || activeBattle.finished) return;
    const res = GameEngine.callDefenseReinforcement(state, activeBattle);
    if (res.ok) {
      SoundFX.drum();
      document.getElementById('battle-fx').textContent = '📯 鄰城援軍火速殺到！！';
      showToast(res.msg, 3500);
      renderBattleUI();
      renderAll();
    } else {
      SoundFX.click();
      showToast(res.msg);
    }
  }

  function openBattleScreen(battle) {
    stopAutoBattle();
    activeBattle = battle;
    SoundFX.setBgmMode('battle');
    document.getElementById('battle-overlay').classList.remove('hidden');
    renderBattleUI();
  }

  function renderBattleUI() {
    if (!activeBattle) return;
    const b = activeBattle;
    const toCity = state.cities[b.toCityId];
    const pSide = b[b.playerSide];
    const eSide = b[b.playerSide === 'attacker' ? 'defender' : 'attacker'];
    const match = GameEngine.getTroopMultiplier(pSide.troopType, eSide.troopType);

    document.getElementById('battle-mode-badge').textContent = b.isPlayerAttacking ? '我軍攻城' : '緊急守城';
    document.getElementById('battle-title').textContent = b.isPlayerAttacking
      ? `攻打 ${toCity.name}`
      : `保衛 ${toCity.name}（敵軍來襲！）`;
    document.getElementById('battle-round').textContent = b.round;
    const flankText = (pSide.flankBonus || 1) > 1 ? `・聯軍夾擊 +${Math.round((pSide.flankBonus - 1) * 100)}%` : '';
    document.getElementById('battle-advantage').textContent = match.label + flankText;

    // 左邊永遠顯示「我軍」、右邊顯示「敵軍」，讓非技術玩家一眼秒懂！
    const pFaction = state.factions[pSide.factionId];
    const eFaction = state.factions[eSide.factionId];

    const pForm = GameData.FORMATIONS[pSide.formation] || GameData.FORMATIONS.yulin;
    const eForm = GameData.FORMATIONS[eSide.formation] || GameData.FORMATIONS.yulin;

    document.getElementById('bl-portrait').innerHTML = PortraitKit.renderPortraitHtml(pSide.officers[0], 'md');
    document.getElementById('bl-flag').style.background = pFaction.color;
    document.getElementById('bl-faction-name').textContent = `${pFaction.name}（我軍）`;
    document.getElementById('bl-generals').textContent = `領軍：${pSide.officers.map(o => o.name).join('、')}`;
    document.getElementById('bl-troop-type').textContent = `${GameData.TROOP_TYPES[pSide.troopType].icon}${GameData.TROOP_TYPES[pSide.troopType].name}・${pForm.name}`;
    document.getElementById('bl-skills').innerHTML = pSide.officers.map(o => `<span class="skill-pill">${o.name}:${GameData.SKILLS[o.skill].name}</span>`).join('');
    document.getElementById('bl-troops-text').textContent = `${pSide.troops.toLocaleString()} / ${pSide.maxTroops.toLocaleString()}`;
    document.getElementById('bl-troops-bar').style.width = `${Math.max(0, Math.min(100, (pSide.troops / pSide.maxTroops) * 100))}%`;
    document.getElementById('bl-morale-text').textContent = pSide.morale;
    document.getElementById('bl-morale-bar').style.width = `${pSide.morale}%`;
    const rageVal = pSide.rage || 0;
    document.getElementById('bl-rage-text').textContent = `${rageVal}/100`;
    document.getElementById('bl-rage-bar').style.width = `${rageVal}%`;
    document.getElementById('bl-def-group').classList.toggle('hidden', b.isPlayerAttacking);
    document.getElementById('bl-def-text').textContent = pSide.defense;
    document.getElementById('bl-def-bar').style.width = `${Math.min(100, pSide.defense / 2)}%`;

    document.getElementById('br-portrait').innerHTML = PortraitKit.renderPortraitHtml(eSide.officers[0], 'md', 'enemy-border');
    document.getElementById('br-flag').style.background = eFaction.color;
    document.getElementById('br-faction-name').textContent = `${eFaction.name}（敵軍）`;
    document.getElementById('br-generals').textContent = `領軍：${eSide.officers.map(o => o.name).join('、')}`;
    document.getElementById('br-troop-type').textContent = `${GameData.TROOP_TYPES[eSide.troopType].icon}${GameData.TROOP_TYPES[eSide.troopType].name}・${eForm.name}`;
    document.getElementById('br-skills').innerHTML = eSide.officers.map(o => `<span class="skill-pill">${o.name}:${GameData.SKILLS[o.skill].name}</span>`).join('');
    document.getElementById('br-troops-text').textContent = `${eSide.troops.toLocaleString()} / ${eSide.maxTroops.toLocaleString()}`;
    document.getElementById('br-troops-bar').style.width = `${Math.max(0, Math.min(100, (eSide.troops / eSide.maxTroops) * 100))}%`;
    document.getElementById('br-morale-text').textContent = eSide.morale;
    document.getElementById('br-morale-bar').style.width = `${eSide.morale}%`;
    document.getElementById('br-def-group').classList.toggle('hidden', !b.isPlayerAttacking);
    document.getElementById('br-def-text').textContent = eSide.defense;
    document.getElementById('br-def-bar').style.width = `${Math.min(100, eSide.defense / 2)}%`;

    const logBox = document.getElementById('battle-log');
    logBox.innerHTML = b.logs.map(l => `<p class="${l.cls || ''}">${l.text}</p>`).join('');
    logBox.scrollTop = logBox.scrollHeight;

    document.getElementById('btn-battle-duel').disabled = b.duelUsed || b.finished;
    document.getElementById('btn-battle-ult').disabled = rageVal < 100 || b.finished;
    const mainHero = pSide.officers[0];
    const ultMeta = (GameData.ULTIMATES || {})[mainHero?.id];
    document.querySelector('#btn-battle-ult strong').textContent = ultMeta ? `🐉 ${ultMeta.name}` : '🐉 無雙大絕招';
    document.getElementById('btn-battle-retreat').disabled = !b.isPlayerAttacking || b.finished;
    document.getElementById('battle-status-hint').textContent = rageVal >= 100 ? '🔥 戰意已滿！快點「無雙大絕招」秒殺敵陣！' : b.duelUsed ? '本場已完成單挑' : '可隨時叫陣單挑逆轉士氣！';

    // 更新自動交戰／一鍵速戰／守城急召援軍按鈕狀態
    const autoBtn = document.getElementById('btn-battle-auto');
    const fastBtn = document.getElementById('btn-battle-fast');
    const rfBtn = document.getElementById('btn-battle-reinforce');
    if (autoBtn) autoBtn.disabled = b.finished;
    if (fastBtn) fastBtn.disabled = b.finished;
    if (rfBtn) {
      const rfInfo = GameEngine.getDefenseReinforceInfo(state, b);
      if (rfInfo) {
        rfBtn.classList.remove('hidden');
        rfBtn.disabled = false;
        rfBtn.textContent = `📯 急召【${rfInfo.city.name}】+${rfInfo.sendTroops.toLocaleString()}兵`;
      } else {
        rfBtn.classList.add('hidden');
      }
    }
  }

  function handleBattleCommand(cmd, fromAuto = false) {
    if (!activeBattle || activeBattle.finished) return;
    if (!fromAuto && autoBattleOn) stopAutoBattle();

    if (cmd === 'duel') {
      stopAutoBattle();
      SoundFX.clash();
      activeDuel = GameEngine.createDuel(activeBattle, state);
      document.getElementById('duel-overlay').classList.remove('hidden');
      renderDuelUI();
      return;
    }

    if (cmd === 'ultimate') SoundFX.ult();
    else if (cmd === 'charge') SoundFX.clash();
    else if (cmd === 'volley') SoundFX.arrow();
    else if (cmd === 'fire') SoundFX.fire();
    else if (cmd === 'rally' || cmd === 'defend') SoundFX.drum();
    else if (cmd === 'retreat') SoundFX.defeat();

    const fxLabel = {
      ultimate: '🐉 無雙大絕招爆發！！',
      charge: '⚔️ 全軍突擊！',
      volley: '🏹 萬箭齊發！',
      fire: '🔥 烈焰火攻！',
      rally: '🥁 鼓舞三軍！',
      defend: '🛡️ 穩陣堅守！',
      retreat: '🏳️ 鳴金撤兵'
    };
    document.getElementById('battle-fx').textContent = fxLabel[cmd] || '';

    const pSideBefore = activeBattle.playerSide === 'attacker' ? activeBattle.attacker : activeBattle.defender;
    const eSideBefore = activeBattle.playerSide === 'attacker' ? activeBattle.defender : activeBattle.attacker;
    const prevPTroops = pSideBefore.troops;
    const prevETroops = eSideBefore.troops;
    const prevPMorale = pSideBefore.morale;

    GameEngine.executeBattleCommand(state, activeBattle, cmd);
    renderBattleUI();

    const pSideAfter = activeBattle.playerSide === 'attacker' ? activeBattle.attacker : activeBattle.defender;
    const eSideAfter = activeBattle.playerSide === 'attacker' ? activeBattle.defender : activeBattle.attacker;
    const eLoss = Math.max(0, prevETroops - eSideAfter.troops);
    const pLoss = Math.max(0, prevPTroops - pSideAfter.troops);
    const pMoraleGain = Math.max(0, pSideAfter.morale - prevPMorale);

    const rightCard = document.getElementById('battle-right-card');
    const leftCard = document.getElementById('battle-left-card');

    if (cmd === 'ultimate' && activeBattle.lastUltimate) {
      const u = activeBattle.lastUltimate;
      const ub = document.getElementById('ult-banner');
      const heroObj = pSideAfter.officers[0];
      const portEl = document.getElementById('ult-banner-portrait');
      if (portEl && heroObj) portEl.innerHTML = PortraitKit.renderPortraitHtml(heroObj, 'lg');
      document.getElementById('ult-banner-hero').textContent = `${u.heroName}・無雙發動`;
      document.getElementById('ult-banner-name').textContent = `${u.ultName}！`;
      document.getElementById('ult-banner-quote').textContent = `${u.quote}（敵軍重創 -${u.dmg.toLocaleString()} 兵！）`;
      ub.classList.remove('hidden');
      setTimeout(() => ub.classList.add('hidden'), 1550);
    }

    if (cmd === 'ultimate' || cmd === 'charge' || cmd === 'volley' || cmd === 'fire') {
      AnimFX.spawnBattleVfx(rightCard, cmd, eLoss > 0 ? `${cmd === 'ultimate' ? '🐉 ' : ''}-${eLoss.toLocaleString()} 兵!` : '💥 命中!');
      if (pLoss > 0) {
        setTimeout(() => AnimFX.spawnBattleVfx(leftCard, 'charge', `-${pLoss.toLocaleString()} 兵`), 140);
      }
      [rightCard, leftCard].forEach(c => {
        if (!c) return;
        c.classList.remove('shake-hit');
        void c.offsetWidth;
        c.classList.add('shake-hit');
      });
    } else if (cmd === 'rally' || cmd === 'defend') {
      AnimFX.spawnBattleVfx(leftCard, cmd, pMoraleGain > 0 ? `士氣 +${pMoraleGain}!` : '🛡️ 鐵壁防禦!', true);
      if (pLoss > 0) {
        setTimeout(() => AnimFX.spawnBattleVfx(leftCard, 'charge', `-${pLoss.toLocaleString()} 兵`), 220);
      }
    }

    if (activeBattle.finished) {
      stopAutoBattle();
      setTimeout(finishBattleFlow, 520);
    } else if (autoBattleOn) {
      scheduleNextAutoStep();
    }
  }

  function finishBattleFlow() {
    if (!activeBattle) return;
    const targetCityId = activeBattle.toCityId;
    const result = GameEngine.finalizeBattle(state, activeBattle);
    document.getElementById('battle-overlay').classList.add('hidden');
    const wasWinning = result.playerWon;
    activeBattle = null;
    SoundFX.setBgmMode('map');

    if (wasWinning) SoundFX.victory();
    else SoundFX.defeat();

    renderAll();

    if (wasWinning) {
      AnimFX.burstCelebration('victory');
      if (state.cities[targetCityId]) {
        MapView.playCityEffect(state.cities[targetCityId], 'capture', '攻克名城！');
      }
    }

    if (state.status === 'victory' || state.status === 'defeat') {
      openEndingModal();
      return;
    }

    const lootMsg = (result.lootedTreasures && result.lootedTreasures.length > 0)
      ? ` 並繳獲寶物【${result.lootedTreasures.map(t => t.icon + t.name).join('、')}】！`
      : '';

    if (result.prisoners.length > 0) {
      if (lootMsg) showToast(`🎉 戰役大捷！${lootMsg}`, 4500);
      openPrisonerModal(result.prisoners, result.toCityName);
    } else {
      showToast(wasWinning ? `🎉 大獲全勝！${result.toCityName} 戰役告捷！${lootMsg}` : `戰事失利，整頓兵馬再圖東山再起！`, 4500);
    }
  }

  // ==================== 武將單挑介面 ====================
  function renderDuelUI() {
    if (!activeDuel) return;
    const d = activeDuel;
    document.getElementById('duel-round-text').textContent = `第 ${d.round} 合`;
    document.getElementById('duel-p-avatar').innerHTML = PortraitKit.renderPortraitHtml(d.pHero, 'lg');
    document.getElementById('duel-p-name').textContent = d.pHero.name;
    document.getElementById('duel-p-war').textContent = d.pHero.war;
    document.getElementById('duel-p-hp-text').textContent = `${d.pHp}/${d.pMaxHp}`;
    document.getElementById('duel-p-hp-bar').style.width = `${(d.pHp / d.pMaxHp) * 100}%`;
    document.getElementById('duel-p-qi-text').textContent = `${d.pQi}/100`;
    document.getElementById('duel-p-qi-bar').style.width = `${d.pQi}%`;

    document.getElementById('duel-e-avatar').innerHTML = PortraitKit.renderPortraitHtml(d.eHero, 'lg', 'enemy-border');
    document.getElementById('duel-e-name').textContent = d.eHero.name;
    document.getElementById('duel-e-war').textContent = d.eHero.war;
    document.getElementById('duel-e-hp-text').textContent = `${d.eHp}/${d.eMaxHp}`;
    document.getElementById('duel-e-hp-bar').style.width = `${(d.eHp / d.eMaxHp) * 100}%`;
    document.getElementById('duel-e-qi-text').textContent = `${d.eQi}/100`;
    document.getElementById('duel-e-qi-bar').style.width = `${d.eQi}%`;

    if (d.lastClash) document.getElementById('duel-clash-text').textContent = d.lastClash;
    const log = document.getElementById('duel-log');
    log.innerHTML = d.logs.map(t => `<p>${t}</p>`).join('');
    log.scrollTop = log.scrollHeight;

    document.getElementById('btn-duel-ult').disabled = d.pQi < 100 || d.finished;
  }

  function handleDuelMove(move) {
    if (!activeDuel || activeDuel.finished) return;
    if (move === 'ult') SoundFX.ult();
    else SoundFX.clash();

    const prevPHp = activeDuel.pHp;
    const prevEHp = activeDuel.eHp;
    GameEngine.executeDuelMove(activeDuel, move);
    renderDuelUI();
    AnimFX.playDuelClash(Math.max(0, prevPHp - activeDuel.pHp), Math.max(0, prevEHp - activeDuel.eHp), move === 'ult');

    if (activeDuel.finished) {
      setTimeout(() => {
        const duelResult = activeDuel;
        document.getElementById('duel-overlay').classList.add('hidden');
        activeDuel = null;
        if (duelResult.winner === 'player') {
          SoundFX.victory();
          AnimFX.burstCelebration('gold');
        } else {
          SoundFX.defeat();
        }

        GameEngine.applyDuelOutcome(state, activeBattle, duelResult);
        renderBattleUI();
        if (activeBattle.finished) {
          setTimeout(finishBattleFlow, 600);
        }
      }, 950);
    }
  }

  // ==================== 戰後俘虜處置視窗（新增收押進大牢！） ====================
  function openPrisonerModal(prisonerIds, cityName) {
    const queue = [...prisonerIds];
    function nextPrisoner() {
      if (queue.length === 0) {
        renderAll();
        return;
      }
      const pid = queue.shift();
      const o = state.officers[pid];
      if (!o) { nextPrisoner(); return; }

      const html = `
        <div style="text-align:center;margin-bottom:14px;">
          ${PortraitKit.renderPortraitHtml(o, 'lg', 'enemy-border')}
          <h3 style="font-size:22px;">生擒敵將【${o.name}】！</h3>
          <p style="color:#5a4632;margin-top:4px;">${o.bio}</p>
          <div style="margin-top:8px;font-weight:700;">
            統率 ${o.lea} ｜ 武力 ${o.war} ｜ 智力 ${o.int} ｜ 政治 ${o.pol} ｜ 魅力 ${o.cha}
          </div>
          <div style="margin-top:6px;"><span class="skill-pill">專屬特技：${GameData.SKILLS[o.skill].name}</span> ${GameData.SKILLS[o.skill].desc}</div>
        </div>
        <p style="text-align:center;font-size:15px;">請問主公要如何處置這位俘虜？（若當場招降失敗，也會自動押進大牢！）</p>
      `;

      openModal(`${cityName} 戰後處置俘虜`, html, [
        {
          text: '⚔️ 斬首（名聲 -8）',
          cls: 'btn-outline',
          onClick: () => {
            const msg = GameEngine.handlePrisoner(state, pid, 'execute', selectedCityId);
            closeModal();
            showToast(msg);
            nextPrisoner();
          }
        },
        {
          text: '🕊️ 釋放（名聲 +8）',
          cls: 'btn-outline',
          onClick: () => {
            const msg = GameEngine.handlePrisoner(state, pid, 'release', selectedCityId);
            closeModal();
            showToast(msg);
            nextPrisoner();
          }
        },
        {
          text: '⛓️ 押進大牢',
          cls: 'btn-secondary',
          onClick: () => {
            const msg = GameEngine.handlePrisoner(state, pid, 'imprison', selectedCityId);
            SoundFX.click();
            closeModal();
            showToast(msg, 4500);
            nextPrisoner();
          }
        },
        {
          text: `🤝 當場招降（${GameEngine.calcPrisonerRecruitRate(state, pid).pct}%）`,
          cls: 'btn-primary',
          onClick: () => {
            const msg = GameEngine.handlePrisoner(state, pid, 'recruit', selectedCityId);
            SoundFX.recruit();
            if (msg.includes('招降成功')) AnimFX.burstCelebration('gold');
            closeModal();
            showToast(msg, 4500);
            nextPrisoner();
          }
        }
      ], { lockClose: true });
    }
    nextPrisoner();
  }

  // ==================== 結束回合流程（整合換月卷軸・在野名將通知・黑市來訪・大牢快報） ====================
  function handleEndTurn() {
    if (!state || state.status !== 'playing') return;
    SoundFX.turn();
    const res = GameEngine.advanceTurn(state);
    renderAll();

    const season = GameEngine.getSeasonInfo(state.month);
    const eraPrefix = state.imperial ? `${state.imperial.eraName}・` : '';
    const seasonIcon = season.name === '春' ? '🌸' : season.name === '夏' ? '☀️' : season.name === '秋' ? '🍁' : '❄️';
    const seasonNote = res.isHarvest ? '🌾 豐收之月！' : '';
    const incSign = res.playerFoodInc >= 0 ? `+${res.playerFoodInc}` : `${res.playerFoodInc}`;
    AnimFX.showTurnBanner(
      `${seasonIcon} ${eraPrefix}${state.year}年 ${state.month}月・${season.name}`,
      `${seasonNote ? seasonNote + ' ' : ''}金 +${res.playerGoldInc.toLocaleString()} ｜ 糧 ${incSign}`
    );

    const alertBits = [];
    if (res.merchantArrived) {
      const mc = state.cities[res.merchantArrived.cityId];
      alertBits.push(`🏮 黑市商人來到【${mc ? mc.name : '我城'}】！`);
      if (mc) MapView.playCityEffect(mc, 'gold', '黑市商隊來訪!');
    }
    if (res.prisonEscapes && res.prisonEscapes.length > 0) {
      alertBits.push(`⛓️ ${res.prisonEscapes.join('、')} 越獄逃走！`);
    }
    if (res.advisorReport && res.advisorReport.freeOfficers.length > 0) {
      const fList = res.advisorReport.freeOfficers;
      const topNames = fList.slice(0, 2).map(x => `${x.officer.name}(${x.city.name})`).join('、');
      alertBits.push(`🔔 發現 ${fList.length} 位在野名將：${topNames}${fList.length > 2 ? '等' : ''}，點「🔔 情報」一鍵招攬！`);
    }
    const extraNotice = alertBits.length > 0 ? ' ｜ ' + alertBits.join(' ') : '';
    showToast(`${state.year}年${state.month}月到來！${seasonNote}金 +${res.playerGoldInc}、糧 ${incSign}${extraNotice}`, alertBits.length > 0 ? 6000 : 3800);

    const proceed = () => {
      if (state.status === 'victory' || state.status === 'defeat') {
        openEndingModal();
        return;
      }

      if (res.pendingDefense) {
        const def = res.pendingDefense;
        const fromC = state.cities[def.fromCityId];
        const toC = state.cities[def.toCityId];
        const atkName = state.factions[fromC.owner].name;
        SoundFX.drum();
        const rfTroops = (def.reinforcements || []).reduce((sum, rf) => sum + (rf.troops || 0), 0);
        const jointNote = rfTroops > 0 ? `（${def.reinforcements.length + 1} 城聯合出兵）` : '';
        showToast(`🚨 急報！${atkName} 派兵 ${(def.attackerTroops + rfTroops).toLocaleString()}${jointNote} 進犯我方【${toC.name}】！`, 3500);
        MapView.animateMarch(fromC, toC, state.factions[fromC.owner].color, `${atkName}來襲`, () => {
          const battle = GameEngine.createBattle(state, def);
          openBattleScreen(battle);
        });
        return;
      }

      if (res.allianceOffer) {
        openAllianceOfferModal(res.allianceOffer, () => {
          if (res.triggeredEvent) openHistoricalEventModal(res.triggeredEvent);
        });
        return;
      }

      if (res.triggeredEvent) {
        openHistoricalEventModal(res.triggeredEvent);
      }
    };

    if (res.aiReports && res.aiReports.length > 0) {
      openAiReportModal(res.aiReports, proceed);
    } else {
      proceed();
    }
  }

  // ==================== 📜 戰情急報（電腦對我方的計謀、挖角、外交動向） ====================
  function openAiReportModal(reports, onDone) {
    const hasBad = reports.some(r => r.type === 'bad');
    if (hasBad) SoundFX.drum();
    const world = reports.filter(r => r.section !== 'people' && r.section !== 'corps');
    const people = reports.filter(r => r.section === 'people');
    const corps = reports.filter(r => r.section === 'corps');
    const renderList = list => `<ul class="ai-report-list">${list.map(r => `<li class="ai-report-item ${r.type === 'bad' ? 'is-bad' : r.type === 'good' ? 'is-good' : 'is-info'}"><span class="ai-report-icon">${r.icon}</span><span>${r.text}</span></li>`).join('')}</ul>`;
    const html = `
      ${world.length > 0 ? `<div class="ai-report-intro">⚔️ 各方勢力對我方的動向：</div>${renderList(world)}` : ''}
      ${corps.length > 0 ? `<div class="ai-report-intro" style="${world.length > 0 ? 'margin-top:14px;' : ''}">🚩 軍團戰報：</div>${renderList(corps)}` : ''}
      ${people.length > 0 ? `<div class="ai-report-intro" style="${world.length + corps.length > 0 ? 'margin-top:14px;' : ''}">👥 人物消息：</div>${renderList(people)}` : ''}
    `;
    openModal('📜 本月快報', html, [
      { text: '知道了', cls: 'btn-primary', onClick: () => { closeModal(); if (onDone) onDone(); } }
    ], { lockClose: true });
  }

  function openAllianceOfferModal(offer, onDone) {
    const html = `
      <div class="ai-report-intro">🤝 <strong>${offer.factionName}</strong> 派遣使者前來，帶著厚禮希望與我方締結 <strong>6 個月同盟</strong>。</div>
      <p style="margin-top:8px;">結盟期間雙方互不侵犯，邊境可以暫時安穩；但同盟期間我方也不能攻打對方。</p>
    `;
    openModal('🤝 遣使求盟', html, [
      { text: '婉拒', cls: 'btn-secondary', onClick: () => { closeModal(); showToast(`已婉拒 ${offer.factionName} 的結盟提議。`); if (onDone) onDone(); } },
      {
        text: '接受結盟',
        cls: 'btn-primary',
        onClick: () => {
          const r = GameEngine.acceptAllianceOffer(state, offer.factionId);
          closeModal();
          if (r.ok) SoundFX.recruit();
          showToast(r.msg, 4200);
          renderAll();
          if (onDone) onDone();
        }
      }
    ], { lockClose: true });
  }

  // ==================== 🚩 委任軍團 ====================
  function openCorpsModal() {
    const list = GameEngine.getCorpsList(state);
    const max = GameEngine.MAX_CORPS;
    const cards = list.map(cp => `
      <div class="corps-card">
        <div class="corps-head">
          ${cp.commander ? PortraitKit.renderPortraitHtml(cp.commander, 'xs') : ''}
          <div style="min-width:0;">
            <strong>🚩 ${cp.name}</strong>
            <div class="corps-sub">${cp.policyInfo.icon} ${cp.policyInfo.name}${cp.target ? `：目標【${cp.target.name}】` : ''}・${cp.cities.length} 座城</div>
          </div>
        </div>
        <div class="corps-cities">${cp.cities.map(c => `<span class="corps-city-pill">${c.name} ${(c.troops / 1000).toFixed(1)}k 兵</span>`).join('')}</div>
        <div class="corps-actions">
          <button type="button" class="btn-outline" data-corps-edit="${cp.id}">調整</button>
          <button type="button" class="btn-ghost" data-corps-disband="${cp.id}">解散</button>
        </div>
      </div>`).join('');
    const html = `
      <div class="info-notice" style="margin-bottom:12px;">
        把幾座城交給一位<strong>都督</strong>。每次結束回合時，軍團會自動處理內政、把兵往前線調，並照方針自動出兵。
        打仗的結果會寫在「📜 本月快報」，<strong>不會跳出戰鬥畫面</strong>。敵人來攻打軍團的城，也會直接算出結果。
      </div>
      ${list.length > 0 ? cards : '<div class="empty-hint" style="padding:14px;text-align:center;color:#7b6650;">目前還沒有軍團。</div>'}
      <div style="margin-top:10px;font-size:13px;color:#7b6650;">最多 ${max} 個軍團。不屬於軍團的城，照舊由您自己管理。</div>
    `;
    openModal('🚩 委任軍團', html, [
      { text: list.length >= max ? `已滿 ${max} 個軍團` : '＋ 新建軍團', cls: 'btn-primary', disabled: list.length >= max, onClick: () => openCorpsEditModal(null) },
      { text: '關閉', cls: 'btn-secondary', onClick: closeModal }
    ]);
    document.querySelectorAll('[data-corps-edit]').forEach(b => b.addEventListener('click', () => { SoundFX.click(); openCorpsEditModal(b.dataset.corpsEdit); }));
    document.querySelectorAll('[data-corps-disband]').forEach(b => b.addEventListener('click', () => {
      SoundFX.click();
      const r = GameEngine.disbandCorps(state, b.dataset.corpsDisband);
      showToast(r.msg, 3500);
      GameEngine.autoSave(state);
      renderAll();
      openCorpsModal();
    }));
  }

  function openCorpsEditModal(corpsId) {
    const pf = state.playerFaction;
    const list = GameEngine.getCorpsList(state);
    const cp = list.find(x => x.id === corpsId) || null;
    const leaderId = state.factions[pf].leaderId;
    const myCities = GameEngine.getFactionCities(state, pf);
    const offs = GameEngine.getFactionOfficers(state, pf).sort((a, b) => b.lea - a.lea);
    const picked = new Set(cp ? cp.cityIds : (myCities.some(c => c.id === selectedCityId) && !GameEngine.getCityCorps(state, selectedCityId) ? [selectedCityId] : []));
    let policy = cp ? cp.policy : 'defend';
    const enemyCities = Object.values(state.cities).filter(c => c.owner !== pf).sort((a, b) => a.name.localeCompare(b.name, 'zh-Hant'));
    const defaultCmd = cp ? cp.commanderId : (offs.find(o => o.id !== leaderId && !list.some(x => x.commanderId === o.id)) || offs[0])?.id;
    const pols = GameEngine.CORPS_POLICIES;
    const html = `
      <div class="corps-form">
        <label class="corps-label">一、都督（統率越高，軍團打仗越強）</label>
        <select id="corps-cmd" class="form-select" style="width:100%;">
          ${offs.map(o => {
            const busy = list.find(x => x.id !== corpsId && x.commanderId === o.id);
            return `<option value="${o.id}" ${o.id === defaultCmd ? 'selected' : ''} ${busy ? 'disabled' : ''}>${o.name}（統${o.lea} 武${o.war}）${o.id === leaderId ? '・主公' : ''}${busy ? `・已是${busy.name}都督` : ''}</option>`;
          }).join('')}
        </select>
        <label class="corps-label">二、交給軍團的城（點一下選取或取消）</label>
        <div class="corps-city-grid">
          ${myCities.map(c => {
            const other = list.find(x => x.id !== corpsId && x.cityIds.includes(c.id));
            return `<button type="button" class="corps-city-chip ${picked.has(c.id) ? 'is-on' : ''}" data-corps-city="${c.id}">
              <strong>${c.name}</strong><span>${(c.troops / 1000).toFixed(1)}k 兵${other ? `・目前屬於${other.name}` : ''}</span>
            </button>`;
          }).join('')}
        </div>
        <label class="corps-label">三、方針</label>
        <div class="difficulty-list corps-policy-list">
          ${Object.entries(pols).map(([id, p]) => `<button type="button" class="diff-btn ${id === policy ? 'active' : ''}" data-corps-policy="${id}"><strong>${p.icon} ${p.name}</strong><span>${p.desc}</span></button>`).join('')}
        </div>
        <div id="corps-target-row" class="${policy === 'target' ? '' : 'hidden'}">
          <label class="corps-label">目標城池</label>
          <select id="corps-target" class="form-select" style="width:100%;">
            ${enemyCities.map(c => `<option value="${c.id}" ${cp && cp.targetCityId === c.id ? 'selected' : ''}>${c.name}（${state.factions[c.owner]?.name || '無主'}・${(c.troops / 1000).toFixed(1)}k 兵）</option>`).join('')}
          </select>
        </div>
      </div>
    `;
    openModal(cp ? `🚩 調整 ${cp.name}` : '🚩 新建軍團', html, [
      { text: '返回', cls: 'btn-secondary', onClick: openCorpsModal },
      {
        text: '確定',
        cls: 'btn-primary',
        onClick: () => {
          const r = GameEngine.saveCorps(state, {
            id: cp ? cp.id : null,
            commanderId: document.getElementById('corps-cmd').value,
            cityIds: [...picked],
            policy,
            targetCityId: document.getElementById('corps-target')?.value
          });
          showToast(r.ok ? `🚩 ${r.msg}` : `⚠️ ${r.msg}`, 4000);
          if (!r.ok) return;
          GameEngine.autoSave(state);
          renderAll();
          openCorpsModal();
        }
      }
    ]);
    document.querySelectorAll('[data-corps-city]').forEach(b => b.addEventListener('click', () => {
      SoundFX.click();
      const id = b.dataset.corpsCity;
      if (picked.has(id)) picked.delete(id); else picked.add(id);
      b.classList.toggle('is-on', picked.has(id));
    }));
    document.querySelectorAll('[data-corps-policy]').forEach(b => b.addEventListener('click', () => {
      SoundFX.click();
      policy = b.dataset.corpsPolicy;
      document.querySelectorAll('[data-corps-policy]').forEach(x => x.classList.toggle('active', x === b));
      document.getElementById('corps-target-row').classList.toggle('hidden', policy !== 'target');
    }));
  }

  // ==================== 🏅 成就與歷屆戰績 ====================
  function openAchievementsModal() {
    const bd = GameEngine.getAchievementBoard();
    const pct = Math.round(bd.unlockedCount / bd.total * 100);
    const RESULT = { unify: '🏆 一統天下', hegemony: '👑 霸業勝利', submission: '🕊️ 天下歸心', defeat: '💀 兵敗' };
    const cards = bd.list.map(a => `
      <div class="ach-card ${a.unlocked ? 'is-on' : 'is-off'}">
        <div class="ach-icon">${a.unlocked ? a.icon : '🔒'}</div>
        <div class="ach-info">
          <strong>${a.name}</strong>
          <span>${a.desc}</span>
          ${a.unlocked ? `<em>${a.unlocked.date}・${a.unlocked.faction}${a.unlocked.gameYear ? `（${a.unlocked.gameYear}）` : ''}</em>` : ''}
        </div>
      </div>`).join('');
    const recs = bd.records.length === 0
      ? '<div class="ach-empty">還沒有完成過任何一局。打贏（或打輸）一局之後，戰績就會記在這裡。</div>'
      : `<div class="ach-records">${bd.records.map(r => `
          <div class="ach-rec ${r.result === 'defeat' ? 'is-lose' : 'is-win'}">
            <div class="ach-rec-top"><strong>${r.faction}</strong><span>${RESULT[r.result] || r.result}</span></div>
            <div class="ach-rec-sub">${r.scenario}・${r.difficulty}・歷時 ${r.years} 年・${r.cities} 城・${r.date}</div>
          </div>`).join('')}</div>`;
    const html = `
      <div class="ach-box">
        <div class="ach-progress">
          <div class="ach-progress-text">已達成 <strong>${bd.unlockedCount}</strong> / ${bd.total}</div>
          <div class="ach-bar"><div style="width:${pct}%"></div></div>
          <div class="ach-hint">成就記在這支手機（或這台電腦）裡，換新遊戲也不會消失。用「匯出存檔」帶到別台裝置時會一起帶過去。</div>
        </div>
        <div class="ach-tabs">
          <button type="button" class="ach-tab active" data-ach-tab="list">🏅 成就</button>
          <button type="button" class="ach-tab" data-ach-tab="records">📜 歷屆戰績（${bd.records.length}）</button>
        </div>
        <div class="ach-pane" data-ach-pane="list"><div class="ach-grid">${cards}</div></div>
        <div class="ach-pane hidden" data-ach-pane="records">${recs}</div>
      </div>`;
    openModal('🏅 成就與歷屆戰績', html, [{ text: '關閉', cls: 'btn-primary', onClick: closeModal }]);
    document.querySelectorAll('[data-ach-tab]').forEach(b => b.addEventListener('click', () => {
      SoundFX.click();
      document.querySelectorAll('[data-ach-tab]').forEach(x => x.classList.toggle('active', x === b));
      document.querySelectorAll('[data-ach-pane]').forEach(x => x.classList.toggle('hidden', x.dataset.achPane !== b.dataset.achTab));
    }));
  }

  // ==================== 📖 霸業回顧 ====================
  function openRecapModal(onBack) {
    const r = GameEngine.getRecap(state);
    const pf = state.factions[state.playerFaction];
    const html = `
      <div class="recap-box">
        <div class="recap-head">
          <div class="recap-title">📖 ${pf.name}・霸業回顧</div>
          <div class="recap-sub">${state.scenarioName || ''}・${state.year}年${state.month}月</div>
        </div>
        <div class="recap-stats">
          <div><span>歷時</span><strong>${r.years} 年 ${r.months} 個月</strong></div>
          <div><span>大小戰役</span><strong>${r.battles} 場</strong></div>
          <div><span>勝率</span><strong>${r.winRate}%</strong></div>
          <div><span>攻下城池</span><strong>${r.citiesCaptured} 座</strong></div>
          <div><span>最多擁有</span><strong>${r.peakCities} 座城</strong></div>
          <div><span>招攬武將</span><strong>${r.recruits} 位</strong></div>
        </div>
        <div class="recap-section">🏅 戰功最高的三位武將</div>
        <div class="recap-top">
          ${r.top.map((t, i) => `<div class="recap-top-item"><span class="recap-rank">${['🥇', '🥈', '🥉'][i]}</span>${PortraitKit.renderPortraitHtml(state.officers[t.id], 'xs')}<strong>${t.name}</strong><span>功勳 ${t.merit}${t.status ? `・${t.status}` : ''}</span></div>`).join('') || '<div style="color:#7b6650;">尚無紀錄</div>'}
        </div>
        <div class="recap-section">📜 大事年表</div>
        <ul class="recap-timeline">
          ${r.milestones.map(m => `<li><span class="recap-date">${m.date}</span><span class="recap-icon">${m.icon}</span><span>${m.text}</span></li>`).join('')}
        </ul>
      </div>
    `;
    openModal('📖 霸業回顧', html, [
      { text: '返回', cls: 'btn-primary', onClick: () => { if (onBack) onBack(); else closeModal(); } }
    ], { lockClose: !!onBack });
  }

  // ==================== 🔔 在野名將通知＋軍師情報雷達 ====================
  function openAdvisorModal() {
    const rep = GameEngine.getAdvisorReport(state);
    const pf = state.playerFaction;

    const freeHtml = rep.freeOfficers.length === 0
      ? `<div class="info-notice">目前自家城池內暫時沒有在野名將（多派武將「探索人才」或開啟歷代名將包會發現更多名將！）。</div>`
      : rep.freeOfficers.map(({ officer: o, city }) => {
          const sk = GameData.SKILLS[o.skill];
          const readyInCity = GameEngine.getReadyOfficers(state, city.id).sort((a, b) => b.cha - a.cha);
          const bestExec = readyInCity[0] || null;
          const rateInfo = bestExec ? GameEngine.calcRecruitRate(state, bestExec.id, o.id) : null;
          const canRecruit = !!(bestExec && city.gold >= 180);
          const eraBadge = o.eraTag ? `<span class="era-tag era-${o.eraTag}">${o.eraTag}</span>` : '';
          return `
            <div class="advisor-card">
              <div class="advisor-card-top">
                ${PortraitKit.renderPortraitHtml(o, 'sm')}
                <div class="advisor-card-info">
                  <div class="advisor-card-head">
                    <strong>${o.name}</strong>
                    ${eraBadge}
                    <span class="skill-pill">${sk ? sk.name : ''}</span>
                    <span class="advisor-city-pill">📍 ${city.name}</span>
                  </div>
                  <div class="pack-off-stats">統<b>${o.lea}</b> 武<b>${o.war}</b> 智<b>${o.int}</b> 政<b>${o.pol}</b> 魅<b>${o.cha}</b></div>
                  <div class="pack-off-bio">${o.bio}</div>
                </div>
              </div>
              <div class="advisor-card-actions">
                ${canRecruit
                  ? `<button type="button" class="btn-primary advisor-act-btn" data-quick-recruit="${o.id}" data-city-id="${city.id}" data-exec-id="${bestExec.id}">🤝 派 ${bestExec.name} 一鍵登庸（${rateInfo.pct}%・180金）</button>`
                  : `<button type="button" class="btn-outline advisor-act-btn" data-jump-city="${city.id}">${!bestExec ? `⚠️ ${city.name} 本回合無待命武將（跳轉城池）` : `⚠️ ${city.name} 金錢不足 180（跳轉城池）`}</button>`
                }
              </div>
            </div>
          `;
        }).join('');

    const html = `
      <div class="advisor-summary-bar">
        <span>🌟 在野名將 <strong>${rep.freeOfficers.length}</strong> 位</span>
        <span>⛓️ 可勸降俘虜 <strong>${rep.readyPrisoners.length}</strong> 位</span>
        <span>🌾 缺糧預警 <strong>${rep.lowFoodCities.length}</strong> 城</span>
        <span>🏮 黑市商人 <strong>${rep.merchantActive ? '來訪中！' : '未到'}</strong></span>
      </div>

      ${rep.merchantActive ? `
        <div class="advisor-alert-strip advisor-merchant-strip">
          <div>
            <strong>🏮 雲遊黑市商人正在【${state.cities[state.merchant.cityId]?.name || '我城'}】擺攤！</strong>
            <div style="font-size:13.5px;color:#5b3812;">快去搶購罕見神兵寶物、超值軍糧與永久屬性秘典！</div>
          </div>
          <button type="button" id="adv-go-merchant" class="btn-primary">逛黑市 →</button>
        </div>
      ` : ''}

      ${rep.readyPrisoners.length > 0 ? `
        <div class="advisor-alert-strip advisor-prison-strip">
          <div>
            <strong>⛓️ 大牢中有 ${rep.readyPrisoners.length} 位俘虜心防動搖，現在超好勸降！</strong>
            <div style="font-size:13.5px;color:#5a4632;">${rep.readyPrisoners.map(p => `${p.officer.name}(忠${p.officer.loyalty})`).join('、')}</div>
          </div>
          <button type="button" id="adv-go-prison" class="btn-primary">進大牢勸降 →</button>
        </div>
      ` : ''}

      ${rep.lowFoodCities.length > 0 ? `
        <div class="advisor-alert-strip advisor-food-strip">
          <div>
            <strong>🌾 糧食偏低預警（${rep.lowFoodCities.length} 座城）：</strong>
            <div style="font-size:13.5px;color:#7a1f16;">${rep.lowFoodCities.map(x => `${x.city.name}（現糧 ${x.city.food.toLocaleString()}）`).join('、')}</div>
          </div>
          <button type="button" id="adv-go-grain" class="btn-primary" data-food-city="${rep.lowFoodCities[0].city.id}">去買糧 →</button>
        </div>
      ` : ''}

      <h4 class="advisor-section-title">🌟 自家城池在野名將一覽（共 ${rep.freeOfficers.length} 位，點按鈕直接招攬！）</h4>
      <div class="advisor-list">${freeHtml}</div>
    `;

    openModal('🔔 軍師情報雷達・在野名將通知', html, [
      { text: '關閉', cls: 'btn-secondary', onClick: closeModal }
    ], { wide: true });

    const goMer = document.getElementById('adv-go-merchant');
    if (goMer) goMer.addEventListener('click', () => { SoundFX.click(); openMerchantModal(); });
    const goPri = document.getElementById('adv-go-prison');
    if (goPri) goPri.addEventListener('click', () => { SoundFX.click(); openPrisonModal(); });
    const goGrn = document.getElementById('adv-go-grain');
    if (goGrn) goGrn.addEventListener('click', () => { SoundFX.click(); openGrainTradeModal(state.cities[goGrn.dataset.foodCity]); });

    document.querySelectorAll('[data-quick-recruit]').forEach(btn => {
      btn.addEventListener('click', () => {
        const res = GameEngine.doRecruit(state, btn.dataset.cityId, btn.dataset.execId, btn.dataset.quickRecruit);
        if (res.success) { SoundFX.recruit(); AnimFX.burstCelebration('gold'); }
        else SoundFX.click();
        showToast(res.msg, 4200);
        renderAll();
        openAdvisorModal();
      });
    });

    document.querySelectorAll('[data-jump-city]').forEach(btn => {
      btn.addEventListener('click', () => {
        SoundFX.click();
        selectedCityId = btn.dataset.jumpCity;
        closeModal();
        renderAll();
      });
    });
  }

  // ==================== ⛓️ 大牢管理視窗（勸降・勒索贖金・釋放・處斬） ====================
  function openPrisonModal() {
    const prisoners = GameEngine.getPrisoners(state);
    const pf = state.playerFaction;
    const readyAll = GameEngine.getFactionOfficers(state, pf)
      .filter(o => !o.acted)
      .sort((a, b) => b.cha - a.cha);
    const defaultPersuaderId = readyAll[0]?.id || '';

    if (prisoners.length === 0) {
      openModal('⛓️ 國家大牢', `
        <div class="info-notice" style="text-align:center;padding:24px 16px;">
          <div style="font-size:38px;margin-bottom:8px;">⛓️</div>
          <strong style="font-size:18px;">大牢目前空無一人</strong>
          <p style="margin-top:8px;color:#5a4632;">出兵打贏攻城戰或單挑生擒敵將時，選擇「⛓️ 押進大牢」（或當場招降失敗自動收押），就能把敵國名將關進來慢慢勸降，或跟敵國勒索大筆贖金與軍糧！</p>
        </div>
      `, [{ text: '關閉', cls: 'btn-secondary', onClick: closeModal }]);
      return;
    }

    const html = `
      <div class="info-notice" style="margin-bottom:10px;">
        關在大牢裡的俘虜，每過 1 個月忠誠度都會下降 4～7 點！派高魅力名將勸降（免費，消耗該武將本回合行動），或直接向敵國勒索重金軍糧換贖金！
      </div>
      <div class="form-group" style="margin-bottom:12px;">
        <label>選擇負責進去勸降的我方說客（本回合待命武將，依魅力排序）：</label>
        <select id="prison-persuader" class="form-select">
          ${readyAll.length === 0
            ? `<option value="">（本回合已無待命武將，下回合即可繼續勸降）</option>`
            : readyAll.map(o => {
                const eff = GameEngine.getEffectiveStats(state, o);
                const sk = GameData.SKILLS[o.skill];
                return `<option value="${o.id}">${o.name}（魅力 ${eff.cha}・特技：${sk.name}・駐守 ${state.cities[o.cityId]?.name || ''}）</option>`;
              }).join('')
          }
        </select>
      </div>
      <div id="prison-list" class="prison-list"></div>
    `;

    openModal(`⛓️ 國家大牢（收押中 ${prisoners.length} 位俘虜）`, html, [
      { text: '關閉', cls: 'btn-secondary', onClick: closeModal }
    ], { wide: true });

    function renderPrisonList() {
      const perId = document.getElementById('prison-persuader')?.value || '';
      const listEl = document.getElementById('prison-list');
      if (!listEl) return;
      listEl.innerHTML = prisoners.map(p => {
        const o = p.officer;
        const sk = GameData.SKILLS[o.skill];
        const rateInfo = GameEngine.calcPrisonPersuadeRate(state, o.id, perId);
        const ransom = GameEngine.calcPrisonRansom(state, o.id);
        const loyColor = o.loyalty <= 55 ? '#1f7a44' : o.loyalty <= 75 ? '#c68627' : '#b82c22';
        return `
          <div class="prison-card">
            <div class="advisor-card-top">
              ${PortraitKit.renderPortraitHtml(o, 'sm', 'enemy-border')}
              <div class="advisor-card-info">
                <div class="advisor-card-head">
                  <strong>${o.name}</strong>
                  <span class="skill-pill">${sk ? sk.name : ''}</span>
                  <span class="prison-orig-tag">原屬：${p.origFactionName}${p.origAlive ? '' : '（已滅亡）'}</span>
                  <span class="prison-turns-tag">已關 ${p.turnsHeld} 月</span>
                </div>
                <div class="pack-off-stats">統<b>${o.lea}</b> 武<b>${o.war}</b> 智<b>${o.int}</b> 政<b>${o.pol}</b> 魅<b>${o.cha}</b></div>
                <div class="prison-loyalty-row">
                  <span>忠誠心防：<strong style="color:${loyColor};">${o.loyalty}</strong></span>
                  <div class="prison-loy-bar"><div style="width:${o.loyalty}%;background:${loyColor};"></div></div>
                  <span class="prison-rate-tag">勸降機率 <strong>${rateInfo.pct}%</strong></span>
                </div>
              </div>
            </div>
            <div class="prison-actions-grid">
              <button type="button" class="btn-primary prison-btn" data-pr-act="persuade" data-pr-id="${o.id}" ${!perId ? 'disabled' : ''}>
                🤝 派將勸降（${rateInfo.pct}%）
              </button>
              <button type="button" class="btn-secondary prison-btn" data-pr-act="ransom" data-pr-id="${o.id}" ${!p.origAlive ? 'disabled' : ''}>
                💰 要贖金（+${ransom.gold}金/+${ransom.food}糧）
              </button>
              <button type="button" class="btn-outline prison-btn" data-pr-act="release" data-pr-id="${o.id}">
                🕊️ 釋放（名聲+6）
              </button>
              <button type="button" class="btn-outline prison-btn prison-btn-danger" data-pr-act="execute" data-pr-id="${o.id}">
                ⚔️ 處斬（名聲-8）
              </button>
            </div>
          </div>
        `;
      }).join('');

      listEl.querySelectorAll('[data-pr-act]').forEach(btn => {
        btn.addEventListener('click', () => {
          const act = btn.dataset.prAct;
          const oid = btn.dataset.prId;
          let res;
          if (act === 'persuade') {
            res = GameEngine.persuadePrisoner(state, oid, perId, selectedCityId);
            if (res.success) { SoundFX.recruit(); AnimFX.burstCelebration('gold'); }
            else SoundFX.click();
          } else if (act === 'ransom') {
            res = GameEngine.ransomPrisoner(state, oid);
            if (res.ok) SoundFX.domestic();
          } else if (act === 'release') {
            res = GameEngine.releasePrisoner(state, oid);
            SoundFX.click();
          } else if (act === 'execute') {
            res = GameEngine.executePrisoner(state, oid);
            SoundFX.click();
          }
          showToast(res.msg, 4500);
          renderAll();
          openPrisonModal();
        });
      });
    }

    const selEl = document.getElementById('prison-persuader');
    if (selEl) selEl.addEventListener('change', renderPrisonList);
    renderPrisonList();
  }

  // ==================== 🏟️ 全國比武大會（8 強單挑淘汰賽！） ====================
  function openTournamentModal() {
    const check = GameEngine.canHostTournament(state);
    const pf = state.playerFaction;
    const myOffs = GameEngine.getFactionOfficers(state, pf)
      .map(o => ({ o, eff: GameEngine.getEffectiveStats(state, o) }))
      .sort((a, b) => b.eff.war - a.eff.war);

    const html = `
      <div class="info-notice" style="margin-bottom:12px;">
        <strong>🏟️ 天下第一武道會（8 強單挑淘汰賽）</strong><br/>
        花費主城【${check.capitalName}】<strong>500 金</strong>舉辦盛大比武大會（目前主城金錢：${check.capitalGold.toLocaleString()} 金），系統將邀請全天下最頂尖的 7 位猛將與你派出的愛將一決勝負！<br/>
        🏆 <strong>冠軍獎勵</strong>：+1,200 金、名聲 +22、全軍士氣 +15、愛將武力永久 +2，再送 <strong>1 件隨機失落名器寶物</strong>！
      </div>
      ${check.cooldown > 0 ? `<div class="info-notice" style="background:#fde8e6;border-color:#c9372c;color:#8f1d14;">⏳ 比武大會冷卻中，再等 <strong>${check.cooldown} 個月</strong> 即可再次舉辦！</div>` : ''}
      <div class="form-group">
        <label>挑選代表我軍出戰的猛將（武力＋神兵寶物＋特技越高越猛！）：</label>
        <div class="tourney-pick-list">
          ${myOffs.slice(0, 24).map(({ o, eff }, idx) => {
            const sk = GameData.SKILLS[o.skill];
            return `
              <label class="tourney-pick-card ${idx === 0 ? 'selected' : ''}">
                <input type="radio" name="tourney-champ" value="${o.id}" ${idx === 0 ? 'checked' : ''} />
                ${PortraitKit.renderPortraitHtml(o, 'sm')}
                <div style="min-width:0;flex:1;">
                  <div style="font-weight:800;font-size:16px;">${o.name} <span class="skill-pill">${sk.name}</span></div>
                  <div style="font-size:14px;color:#8f2318;font-weight:800;">武力 ${eff.war}${eff.bonus.war ? `（含寶+${eff.bonus.war}）` : ''} ｜ 統率 ${eff.lea}</div>
                </div>
              </label>
            `;
          }).join('')}
        </div>
      </div>
    `;

    openModal('🏟️ 全國比武大會', html, [
      { text: '取消', cls: 'btn-outline', onClick: closeModal },
      {
        text: check.cooldown > 0 ? `冷卻中（剩 ${check.cooldown} 月）` : '⚔️ 敲響戰鼓，立即開賽！（500 金）',
        cls: 'btn-primary',
        onClick: () => {
          if (!check.ok) {
            showToast(check.cooldown > 0 ? `還需再等 ${check.cooldown} 個月！` : `主城金錢不足 500 金！`);
            return;
          }
          const picked = document.querySelector('input[name="tourney-champ"]:checked')?.value;
          const res = GameEngine.runTournament(state, picked);
          if (!res.ok) {
            showToast(res.msg);
            return;
          }
          SoundFX.drum();
          renderAll();
          openTournamentResultModal(res);
        }
      }
    ], { wide: true });

    document.querySelectorAll('.tourney-pick-card').forEach(lbl => {
      lbl.addEventListener('click', () => {
        document.querySelectorAll('.tourney-pick-card').forEach(x => x.classList.remove('selected'));
        lbl.classList.add('selected');
      });
    });
  }

  function openTournamentResultModal(res) {
    const renderBout = (m, label) => {
      const aWin = m.winner.id === m.a.id;
      const bWin = m.winner.id === m.b.id;
      const oa = state.officers[m.a.id] || m.a;
      const ob = state.officers[m.b.id] || m.b;
      return `
        <div class="tourney-bout">
          <div class="tourney-bout-label">${label}</div>
          <div class="tourney-bout-vs">
            <div class="tourney-fighter ${aWin ? 'winner' : 'loser'}">
              ${PortraitKit.renderPortraitHtml(oa, 'xs')}
              <div><strong>${m.a.name}</strong><small>武${m.a.war}・${m.a.fac}</small></div>
            </div>
            <span class="tourney-vs-badge">VS</span>
            <div class="tourney-fighter ${bWin ? 'winner' : 'loser'}">
              ${PortraitKit.renderPortraitHtml(ob, 'xs')}
              <div><strong>${m.b.name}</strong><small>武${m.b.war}・${m.b.fac}</small></div>
            </div>
          </div>
          <div class="tourney-bout-desc">${m.desc}</div>
        </div>
      `;
    };

    const isChamp = res.champ.id === res.hero.id;
    const html = `
      <div class="tourney-banner ${isChamp ? 'champ' : ''}">
        <div style="font-size:15px;font-weight:800;color:#8f2318;">我軍代表【${res.hero.name}】最終成績</div>
        <div style="font-size:26px;font-weight:900;margin:4px 0;">${res.playerRank}</div>
        <div style="font-size:14.5px;color:#3c2a18;">本屆天下第一武將：<strong>🏆 ${res.champ.name}</strong></div>
        <div class="tourney-reward-pill">🎁 ${res.rewardText}</div>
      </div>

      <h4 class="advisor-section-title">⚔️ 八強戰果</h4>
      <div class="tourney-round-grid">
        ${res.qf.map((m, i) => renderBout(m, `八強第 ${i + 1} 場`)).join('')}
      </div>
      <h4 class="advisor-section-title">🔥 四強準決賽</h4>
      <div class="tourney-round-grid">
        ${res.sf.map((m, i) => renderBout(m, `準決賽第 ${i + 1} 場`)).join('')}
      </div>
      <h4 class="advisor-section-title">🏆 天下第一總決賽</h4>
      <div class="tourney-round-grid" style="grid-template-columns:1fr;">
        ${renderBout(res.finalMatch, '巔峰總決賽')}
      </div>
    `;
    if (isChamp) { SoundFX.victory(); AnimFX.burstCelebration('victory'); }
    openModal('🏟️ 全國比武大會・戰果榜', html, [
      { text: '太精采了！', cls: 'btn-primary', onClick: closeModal }
    ], { wide: true });
  }

  // ==================== 🔥 武將閉關修練＋拜師學藝視窗 ====================
  function openTrainOfficerModal(cityId, preselectOfficerId = null) {
    const city = state.cities[cityId];
    if (!city || city.owner !== state.playerFaction) return;
    const readyOffs = GameEngine.getReadyOfficers(state, cityId).sort((a, b) => (b.lea + b.war + b.int) - (a.lea + a.war + a.int));
    if (readyOffs.length === 0) {
      showToast(`${city.name} 本回合已無待命武將可修練！`);
      return;
    }

    let selStuId = (preselectOfficerId && readyOffs.some(o => o.id === preselectOfficerId)) ? preselectOfficerId : readyOffs[0].id;
    let mode = 'stat'; // 'stat' | 'skill'
    let selStat = 'war';

    const html = `
      <div class="info-notice" style="margin-bottom:10px;">
        📍 修練城池：<strong>${city.name}</strong>（目前金錢 <strong>${city.gold.toLocaleString()} 金</strong>）<br/>
        💡 <strong>閉關修練（200金）</strong>：自己苦練，該能力永久 +1～3。<br/>
        💡 <strong>拜師學藝（260金）</strong>：請同城該項能力高出 5 點以上的待命名師指點，一次永久 <strong>+3～6</strong>！<br/>
        💡 <strong>傳授絕學（450金）</strong>：拜同城滿懷絕技的名師為師，直接學會他的專屬特技！
      </div>
      <div class="train-mode-tabs">
        <button type="button" class="mp-btn mp-btn-accent" id="tr-tab-stat">🔥 提升五項能力</button>
        <button type="button" class="mp-btn" id="tr-tab-skill">✨ 拜師學專屬特技</button>
      </div>
      <div class="form-group">
        <label>一、選擇要修練／拜師的武將：</label>
        <select id="tr-student" class="form-select">
          ${readyOffs.map(o => `<option value="${o.id}" ${o.id === selStuId ? 'selected' : ''}>${o.name}（統${o.lea} 武${o.war} 智${o.int} 政${o.pol} 魅${o.cha}・特技：${GameData.SKILLS[o.skill].name}）</option>`).join('')}
        </select>
      </div>
      <div id="tr-dynamic-area"></div>
    `;

    openModal(`🔥 武將修練與拜師學藝（${city.name}）`, html, [
      { text: '取消', cls: 'btn-outline', onClick: closeModal },
      {
        text: '🔥 開始修練',
        cls: 'btn-primary',
        onClick: () => {
          const stuId = document.getElementById('tr-student').value;
          const mentorId = document.getElementById('tr-mentor')?.value || '';
          let res;
          if (mode === 'skill') {
            if (!mentorId) { showToast('請先選擇一位可傳授絕學的同城名師！'); return; }
            res = GameEngine.doLearnSkillFromMentor(state, cityId, stuId, mentorId);
          } else {
            res = GameEngine.doTrainOfficer(state, cityId, stuId, selStat, mentorId || null);
          }
          if (res.ok) SoundFX.recruit();
          showToast(res.msg, 4500);
          closeModal();
          renderAll();
        }
      }
    ], { wide: true });

    const submitBtn = document.querySelector('#modal-footer .btn-primary');
    function renderDynamic() {
      selStuId = document.getElementById('tr-student').value;
      const stu = state.officers[selStuId];
      const area = document.getElementById('tr-dynamic-area');
      if (!stu || !area) return;

      document.getElementById('tr-tab-stat').classList.toggle('mp-btn-accent', mode === 'stat');
      document.getElementById('tr-tab-skill').classList.toggle('mp-btn-accent', mode === 'skill');

      if (mode === 'stat') {
        const mentors = GameEngine.getTrainingMentors(state, cityId, stu.id, selStat);
        area.innerHTML = `
          <div class="form-group">
            <label>二、選擇要永久提升的能力（上限 100）：</label>
            <div class="train-stat-btns">
              ${Object.entries(GameEngine.STAT_LABELS).map(([k, lbl]) => `
                <button type="button" class="train-stat-btn ${selStat === k ? 'active' : ''}" data-tr-stat="${k}">
                  <span>${lbl}</span>
                  <strong>${stu[k]}</strong>
                </button>
              `).join('')}
            </div>
          </div>
          <div class="form-group">
            <label>三、選擇修練方式（同城若有高手可拜師，成長翻倍！）：</label>
            <select id="tr-mentor" class="form-select">
              <option value="">🧘 自己閉關苦練（200 金・永久 +1～3）</option>
              ${mentors.map(m => `<option value="${m.id}">🎓 拜師【${m.name}】（${GameEngine.STAT_LABELS[selStat]} ${m[selStat]}・260 金・永久 +3～6）</option>`).join('')}
            </select>
          </div>
        `;
        area.querySelectorAll('[data-tr-stat]').forEach(btn => {
          btn.addEventListener('click', () => {
            SoundFX.click();
            selStat = btn.dataset.trStat;
            renderDynamic();
          });
        });
        const updateBtnText = () => {
          const hasM = !!document.getElementById('tr-mentor')?.value;
          if (submitBtn) submitBtn.textContent = hasM ? '🎓 拜師修練（260 金）' : '🔥 閉關修練（200 金）';
        };
        document.getElementById('tr-mentor').addEventListener('change', updateBtnText);
        updateBtnText();
      } else {
        const mentors = GameEngine.getTrainingMentors(state, cityId, stu.id, null);
        area.innerHTML = `
          <div class="form-group">
            <label>二、選擇傳授專屬絕學的同城名師（需有任一能力 ≧ 85 且本回合待命）：</label>
            ${mentors.length === 0
              ? `<div class="info-notice">目前本城沒有其他待命的頂尖名師（能力 ≧ 85）可傳授不同特技。可以把諸葛亮、呂布、孫立人等名師調來同城再拜師！</div>`
              : `<select id="tr-mentor" class="form-select">
                  ${mentors.map(m => `<option value="${m.id}">🎓 拜師【${m.name}】學習特技【${GameData.SKILLS[m.skill].name}】— ${GameData.SKILLS[m.skill].desc}</option>`).join('')}
                </select>`
            }
          </div>
        `;
        if (submitBtn) submitBtn.textContent = '✨ 拜師傳授絕學（450 金）';
      }
    }

    document.getElementById('tr-tab-stat').addEventListener('click', () => { SoundFX.click(); mode = 'stat'; renderDynamic(); });
    document.getElementById('tr-tab-skill').addEventListener('click', () => { SoundFX.click(); mode = 'skill'; renderDynamic(); });
    document.getElementById('tr-student').addEventListener('change', renderDynamic);
    renderDynamic();
  }

  // ==================== 🏮 雲遊黑市商人視窗 ====================
  function openMerchantModal() {
    const pf = state.playerFaction;
    const m = state.merchant;
    const myCities = GameEngine.getFactionCities(state, pf);
    const myOffs = GameEngine.getFactionOfficers(state, pf).sort((a, b) => (b.lea + b.war + b.int) - (a.lea + a.war + a.int));

    if (!m || !m.items || !m.items.some(it => !it.sold)) {
      const cap = state.cities[selectedCityId]?.owner === pf ? state.cities[selectedCityId] : GameEngine.getCapital(state, pf);
      const lastSummon = state.lastMerchantSummonTurn || -99;
      const cd = Math.max(0, 4 - ((state.turn || 1) - lastSummon));
      openModal('🏮 雲遊黑市商人', `
        <div class="info-notice" style="text-align:center;padding:20px 14px;">
          <div style="font-size:40px;margin-bottom:8px;">🏮</div>
          <strong style="font-size:18px;">黑市商人目前正在雲遊四海</strong>
          <p style="margin-top:8px;color:#5a4632;">每隔幾個月商隊會自動來到你的城池擺攤（上方「🏮 黑市」會亮起紅燈通知），你也可以花 <strong>180 金</strong> 派探馬立刻請他來【${cap ? cap.name : '主城'}】開張！</p>
        </div>
      `, [
        { text: '關閉', cls: 'btn-outline', onClick: closeModal },
        {
          text: cd > 0 ? `邀約冷卻中（剩 ${cd} 月）` : `🐎 派人立刻邀約黑市商隊（180 金）`,
          cls: 'btn-primary',
          onClick: () => {
            const res = GameEngine.summonMerchant(state, cap?.id);
            if (res.ok) {
              SoundFX.recruit();
              showToast(res.msg, 4200);
              renderAll();
              openMerchantModal();
            } else {
              showToast(res.msg);
            }
          }
        }
      ]);
      return;
    }

    const stayLeft = Math.max(1, (m.expiresTurn || state.turn) - state.turn + 1);
    const defaultPayCity = (state.cities[m.cityId] && state.cities[m.cityId].owner === pf) ? m.cityId : (myCities[0]?.id || '');

    const html = `
      <div class="info-notice" style="margin-bottom:10px;background:#fff5df;border-color:#c68627;">
        🏮 <strong>神秘西域商隊現正駐留【${state.cities[m.cityId]?.name || '我城'}】！</strong>（再停留 <strong>${stayLeft} 回合</strong> 後離去）<br/>
        每件珍稀貨品限量 1 份，買完就沒囉！
      </div>
      <div class="stat-slider-grid" style="margin-bottom:10px;">
        <div class="form-group" style="margin:0;">
          <label>付款／收貨城池：</label>
          <select id="mer-pay-city" class="form-select">
            ${myCities.map(c => `<option value="${c.id}" ${c.id === defaultPayCity ? 'selected' : ''}>${c.name}（💰 ${c.gold.toLocaleString()} 金・🛡️ ${c.troops.toLocaleString()} 兵）</option>`).join('')}
          </select>
        </div>
        <div class="form-group" style="margin:0;">
          <label>若買「古傳秘典」要給哪位武將研讀：</label>
          <select id="mer-scroll-off" class="form-select">
            ${myOffs.map(o => `<option value="${o.id}">${o.name}（統${o.lea} 武${o.war} 智${o.int} 政${o.pol} 魅${o.cha}）</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="merchant-grid">
        ${m.items.map(it => `
          <div class="merchant-item-card ${it.sold ? 'sold' : ''}">
            <div class="merchant-item-icon">${it.icon}</div>
            <div class="merchant-item-body">
              <div class="merchant-item-title">${it.name}</div>
              <div class="merchant-item-desc">${it.desc}</div>
            </div>
            <button type="button" class="${it.sold ? 'btn-outline' : 'btn-primary'} merchant-buy-btn" data-mer-buy="${it.id}" ${it.sold ? 'disabled' : ''}>
              ${it.sold ? '✓ 已售罄' : `💰 ${it.price} 金搶購`}
            </button>
          </div>
        `).join('')}
      </div>
    `;

    openModal('🏮 雲遊黑市商人・限量珍寶攤', html, [
      { text: '去寶庫裝備', cls: 'btn-outline', onClick: () => openTreasuryModal() },
      { text: '離開黑市', cls: 'btn-secondary', onClick: closeModal }
    ], { wide: true });

    document.querySelectorAll('[data-mer-buy]').forEach(btn => {
      btn.addEventListener('click', () => {
        const payCityId = document.getElementById('mer-pay-city')?.value;
        const scrollOffId = document.getElementById('mer-scroll-off')?.value;
        const res = GameEngine.buyMerchantItem(state, btn.dataset.merBuy, payCityId, scrollOffId);
        if (res.ok) SoundFX.recruit();
        else SoundFX.click();
        showToast(res.msg, 4500);
        renderAll();
        openMerchantModal();
      });
    });
  }

  // ==================== 歷史事件、外交、名將錄、戰報、存讀檔、導覽 ====================
  function openHistoricalEventModal(ev) {
    SoundFX.event();
    const html = `
      <div class="event-banner">${ev.text}</div>
      <div class="event-choices">
        ${ev.choices.map((ch, idx) => `
          <button class="event-choice-btn" data-cidx="${idx}">
            <strong>${ch.label}</strong>
            <span>${ch.desc}</span>
          </button>
        `).join('')}
      </div>
    `;
    const evHead = ev.kind === 'random'
      ? (ev.mood === 'bad' ? '⚠️ 地方急報' : ev.mood === 'good' ? '🎊 天下奇聞' : '📣 地方消息')
      : ev.kind === 'officer' ? '👤 武將軼事' : '📜 歷史事件';
    openModal(`${evHead}：${ev.title}`, html, [], { lockClose: true });

    document.querySelectorAll('.event-choice-btn').forEach(b => {
      b.addEventListener('click', () => {
        SoundFX.recruit();
        const idx = parseInt(b.dataset.cidx, 10);
        const resultMsg = GameEngine.applyEventChoice(state, ev, idx);
        closeModal();
        showToast(resultMsg, 4800);
        renderAll();
      });
    });
  }

  function openDiplomacyModal() {
    const pf = state.playerFaction;
    const others = Object.values(state.factions).filter(f => f.id !== pf && GameEngine.getFactionCities(state, f.id).length > 0);
    if (others.length === 0) {
      openModal('天下外交', '<div class="info-notice">四海之內已無其他割據諸侯！</div>');
      return;
    }

    const coalitionNote = (state.coalition && state.coalition.active)
      ? `<div class="ai-report-item is-bad" style="margin-bottom:10px;"><span class="ai-report-icon">⚔️</span><span>天下諸侯已結成「抗衡聯盟」共同對付我方，彼此暫停征戰。我方城池減少到 ${Math.ceil(Object.keys(state.cities).length / 2) - 3} 座以下時聯盟才會瓦解。</span></div>`
      : '';
    const html = `
      ${coalitionNote}
      <p style="margin-bottom:10px;color:#5a4632;">
        與他國<strong>結盟（400 金）</strong>可在 6 回合內互不侵犯；當對方僅剩 1～2 城且我軍兵力遙遙領先時，可嘗試<strong>勸降（300 金）</strong>直接接收全境！
      </p>
      ${others.map(f => {
        const cs = GameEngine.getFactionCities(state, f.id);
        const troops = cs.reduce((s, c) => s + c.troops, 0);
        const allyTurns = GameEngine.getAllianceTurns(state, pf, f.id);
        const allyRate = GameEngine.calcAllianceRate(state, f.id);
        const surRate = GameEngine.calcSurrenderRate(state, f.id);
        const leaderObj = state.officers[f.leaderId];
        return `
          <div class="diplo-card">
            <div style="display:flex;align-items:center;gap:10px;">
              ${PortraitKit.renderPortraitHtml(leaderObj, 'xs')}
              <div>
                <strong><span class="flag-dot" style="background:${f.color};vertical-align:middle;margin-right:4px;"></span>${f.name}</strong>
                ${allyTurns > 0 ? `<span class="ally-badge">同盟（剩 ${allyTurns} 回合）</span>` : ''}
                <div style="font-size:12px;color:#6c5740;">城池：${cs.length} 座 ｜ 總兵力：${troops.toLocaleString()}</div>
                <div style="font-size:11.5px;color:#8c6f4b;">${surRate.eligible ? `勸降機率：${surRate.pct}%` : `勸降未達條件：${surRate.reason}`}</div>
              </div>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              ${allyTurns > 0
                ? `<button class="btn-outline btn-mini" data-dact="break" data-fid="${f.id}">撕毀同盟</button>`
                : `<button class="btn-secondary btn-mini" data-dact="ally" data-fid="${f.id}">結盟 ${allyRate.pct}% (400金)</button>`
              }
              <button class="btn-primary btn-mini" data-dact="surrender" data-fid="${f.id}" ${!surRate.eligible ? 'title="' + surRate.reason + '"' : ''}>勸降 ${surRate.eligible ? surRate.pct + '%' : '(未達標)'}</button>
            </div>
          </div>
        `;
      }).join('')}
    `;

    openModal('🤝 諸侯外交', html, [{ text: '關閉', cls: 'btn-secondary', onClick: closeModal }], { wide: true });

    document.querySelectorAll('[data-dact]').forEach(b => {
      b.addEventListener('click', () => {
        SoundFX.click();
        const act = b.dataset.dact;
        const fid = b.dataset.fid;
        let res;
        if (act === 'ally') res = GameEngine.proposeAlliance(state, fid);
        else if (act === 'break') res = GameEngine.breakAlliance(state, fid);
        else res = GameEngine.demandSurrender(state, fid);

        if (res.success) SoundFX.recruit();
        showToast(res.msg, 4500);
        renderAll();
        if (state.status === 'victory') {
          closeModal();
          openEndingModal();
        } else {
          openDiplomacyModal();
        }
      });
    });
  }

  function openInGamePacksModal(defaultDeployMode = 'free') {
    const packs = GameData.OFFICER_PACKS || [];
    const missingTK = GameData.OFFICERS.filter(o => !state.officers[o.id]).length;

    const html = `
      <div class="info-notice" style="margin-bottom:10px;">
        不用重開新局！你可以在這局遊戲中隨時加入「秦漢、唐宋、大明、大清、民國」名將包，也能點「🔍 進去單獨挑將」只召喚想玩的幾位名將！
      </div>
      ${missingTK > 0 ? `
        <div class="pack-sync-box">
          <div>
            <strong>🎉 偵測到本存檔為舊版武將名單</strong>
            <div style="font-size:13.5px;color:#5a4632;">可一鍵補齊新增的 <strong>${missingTK} 位</strong>三國名將（全三國達 ${GameData.OFFICERS.length} 位）！</div>
          </div>
          <button type="button" id="btn-sync-tk-offs" class="btn-primary" style="flex-shrink:0;">✨ 立即補齊</button>
        </div>
      ` : ''}
      <div class="form-group" style="margin-bottom:10px;">
        <label>選擇召喚進來的方式：</label>
        <select id="ig-pack-deploy" class="form-select">
          <option value="free" ${defaultDeployMode === 'free' ? 'selected' : ''}>🌿 分散各城當在野名將（去各城探索招攬）</option>
          <option value="player" ${defaultDeployMode === 'player' ? 'selected' : ''}>👑 直接加入我方麾下（立刻就能派上陣！）</option>
          <option value="random" ${defaultDeployMode === 'random' ? 'selected' : ''}>🔥 隨機分散到天下各勢力（歷代大亂鬥！）</option>
        </select>
      </div>
      <div class="pack-card-grid">
        ${packs.map(pk => {
          const joinedCount = pk.officers.filter(o => !!state.officers[o.id]).length;
          const total = pk.officers.length;
          const remain = total - joinedCount;
          const allJoined = remain === 0;
          return `
            <div class="pack-summon-card ${allJoined ? 'joined' : (joinedCount > 0 ? 'partial' : '')}">
              <div class="pack-card-body">
                <div class="pack-card-title">
                  ${pk.icon} ${pk.name}
                  <span class="era-tag era-${pk.eraTag}">${pk.eraTag}</span>
                  <span class="pack-count-pill">已入局 ${joinedCount}/${total}</span>
                </div>
                <div class="pack-card-desc">${pk.desc}</div>
              </div>
              <div class="pack-summon-actions">
                <button type="button" class="btn-outline pack-summon-btn" data-pick-pack="${pk.id}">
                  🔍 ${allJoined ? '查看名單' : '單獨挑將'}
                </button>
                <button type="button" class="${allJoined ? 'btn-outline' : 'btn-primary'} pack-summon-btn" data-summon-pack="${pk.id}" ${allJoined ? 'disabled' : ''}>
                  ${allJoined ? '✓ 全員已入局' : (joinedCount > 0 ? `⚡ 補齊剩餘 ${remain} 位` : '⚡ 整包加入')}
                </button>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;

    openModal('🌟 召喚歷代・明清・民國名將包', html, [
      { text: '回名將錄', cls: 'btn-outline', onClick: openEncyclopediaModal },
      { text: '關閉', cls: 'btn-secondary', onClick: closeModal }
    ], { wide: true });

    const syncBtn = document.getElementById('btn-sync-tk-offs');
    if (syncBtn) {
      syncBtn.addEventListener('click', () => {
        const res = GameEngine.syncExpandedOfficersToState(state);
        if (res.ok) SoundFX.recruit();
        showToast(res.msg, 4200);
        renderAll();
        openInGamePacksModal(document.getElementById('ig-pack-deploy')?.value || defaultDeployMode);
      });
    }

    document.querySelectorAll('[data-pick-pack]').forEach(btn => {
      btn.addEventListener('click', () => {
        SoundFX.click();
        const deployMode = document.getElementById('ig-pack-deploy').value;
        openInGamePackDetailModal(btn.dataset.pickPack, deployMode);
      });
    });

    document.querySelectorAll('[data-summon-pack]').forEach(btn => {
      btn.addEventListener('click', () => {
        const deployMode = document.getElementById('ig-pack-deploy').value;
        const res = GameEngine.applyOfficerPackToState(state, btn.dataset.summonPack, deployMode);
        if (res.ok) SoundFX.recruit();
        showToast(res.msg, 4500);
        renderAll();
        openInGamePacksModal(deployMode);
      });
    });
  }

  function openInGamePackDetailModal(packId, initialDeployMode = 'free') {
    const pk = (GameData.OFFICER_PACKS || []).find(p => p.id === packId);
    if (!pk) { openInGamePacksModal(initialDeployMode); return; }

    const availableIds = pk.officers.filter(o => !state.officers[o.id]).map(o => o.id);
    const pickSet = new Set();

    const html = `
      <div class="form-group" style="margin-bottom:10px;">
        <label>選擇召喚進來的方式：</label>
        <select id="ig-detail-deploy" class="form-select">
          <option value="free" ${initialDeployMode === 'free' ? 'selected' : ''}>🌿 分散各城當在野名將（去各城探索招攬）</option>
          <option value="player" ${initialDeployMode === 'player' ? 'selected' : ''}>👑 直接加入我方麾下（立刻就能派上陣！）</option>
          <option value="random" ${initialDeployMode === 'random' ? 'selected' : ''}>🔥 隨機分散到天下各勢力（歷代大亂鬥！）</option>
        </select>
      </div>
      <div class="pack-detail-actions">
        <button type="button" class="mp-btn mp-btn-accent" id="ig-detail-all" ${availableIds.length === 0 ? 'disabled' : ''}>✅ 全選未加入（${availableIds.length}位）</button>
        <button type="button" class="mp-btn" id="ig-detail-none">❌ 全取消</button>
        <span id="ig-detail-count" class="pack-detail-count">已勾選 0 位</span>
      </div>
      <div class="pack-off-list">
        ${pk.officers.map(o => {
          const existing = state.officers[o.id];
          const sk = GameData.SKILLS[o.skill];
          const tr = GameData.TROOP_TYPES[o.troop];
          const facLabel = existing
            ? (existing.factionId ? `${state.factions[existing.factionId]?.name || '他國'}・${state.cities[existing.cityId]?.name || ''}` : `在野・${state.cities[existing.cityId]?.name || ''}`)
            : '';
          return `
            <button type="button" class="pack-off-item ${existing ? 'already-in' : ''}" data-ig-oid="${o.id}" ${existing ? 'disabled' : ''}>
              <span class="mp-check">${existing ? '✓' : ''}</span>
              ${PortraitKit.renderPortraitHtml(o, 'sm')}
              <div class="pack-off-info">
                <div class="pack-off-head">
                  <strong>${o.name}</strong>
                  <span class="skill-pill">${sk ? sk.name : ''}</span>
                  <span class="pack-off-troop">${tr ? tr.icon + tr.name : ''}</span>
                  ${existing ? `<span class="pack-in-badge">✓ 已在本局（${facLabel}）</span>` : ''}
                </div>
                <div class="pack-off-stats">統<b>${o.lea}</b> 武<b>${o.war}</b> 智<b>${o.int}</b> 政<b>${o.pol}</b> 魅<b>${o.cha}</b></div>
                <div class="pack-off-bio">${o.bio}</div>
              </div>
            </button>
          `;
        }).join('')}
      </div>
    `;

    openModal(`${pk.icon} ${pk.name} — 單獨挑將召喚`, html, [
      {
        text: '← 返回名將包列表',
        cls: 'btn-outline',
        onClick: () => openInGamePacksModal(document.getElementById('ig-detail-deploy')?.value || initialDeployMode)
      },
      {
        text: '➕ 召喚已勾選名將',
        cls: 'btn-primary',
        onClick: () => {
          const ids = Array.from(pickSet);
          if (ids.length === 0) {
            showToast('請先點選至少 1 位還沒加入的名將！');
            return;
          }
          const deployMode = document.getElementById('ig-detail-deploy').value;
          const res = GameEngine.applyPackOfficersToState(state, ids, deployMode, pk.name);
          if (res.ok) SoundFX.recruit();
          showToast(res.msg, 4500);
          renderAll();
          openInGamePackDetailModal(packId, deployMode);
        }
      }
    ], { wide: true });

    const footerPrimaryBtn = document.querySelector('#modal-footer .btn-primary');
    const syncDetail = () => {
      document.querySelectorAll('[data-ig-oid]').forEach(btn => {
        if (btn.disabled) return;
        const on = pickSet.has(btn.dataset.igOid);
        btn.classList.toggle('selected', on);
        const chk = btn.querySelector('.mp-check');
        if (chk) chk.textContent = on ? '✓' : '';
      });
      const cntEl = document.getElementById('ig-detail-count');
      if (cntEl) cntEl.textContent = `已勾選 ${pickSet.size} 位`;
      if (footerPrimaryBtn) {
        footerPrimaryBtn.textContent = pickSet.size > 0 ? `➕ 召喚已勾選的 ${pickSet.size} 位名將` : '➕ 召喚已勾選名將';
        footerPrimaryBtn.disabled = pickSet.size === 0;
      }
    };

    document.querySelectorAll('[data-ig-oid]').forEach(btn => {
      if (btn.disabled) return;
      btn.addEventListener('click', () => {
        SoundFX.click();
        const oid = btn.dataset.igOid;
        if (pickSet.has(oid)) pickSet.delete(oid);
        else pickSet.add(oid);
        syncDetail();
      });
    });

    document.getElementById('ig-detail-all').addEventListener('click', () => {
      SoundFX.click();
      availableIds.forEach(id => pickSet.add(id));
      syncDetail();
    });
    document.getElementById('ig-detail-none').addEventListener('click', () => {
      SoundFX.click();
      pickSet.clear();
      syncDetail();
    });
    syncDetail();
  }

  function openEncyclopediaModal() {
    const all = Object.values(state.officers).filter(o => !GameEngine.describeOfficerLife(state, o).hidden).sort((a, b) => (b.lea + b.war + b.int) - (a.lea + a.war + a.int));
    const missingTK = GameData.OFFICERS.filter(o => !state.officers[o.id]).length;
    const html = `
      <div class="ency-pack-banner">
        <div>
          <strong>本局共 ${all.length} 位名將</strong>
          <div style="font-size:13px;color:#5a4632;">${missingTK > 0 ? `可補齊 +${missingTK} 位三國名將，` : ''}可隨時整包或單獨挑選「秦漢・唐宋・大明・大清・民國」名將！</div>
        </div>
        <button type="button" id="btn-open-ig-packs" class="btn-primary" style="flex-shrink:0;">🌟 召喚名將包</button>
      </div>
      <div class="ency-filter">
        <input type="text" id="ency-search" class="form-input" placeholder="搜尋武將姓名、朝代或特技（例如：諸葛亮、戚繼光、孫立人、民國）…" />
        <select id="ency-faction" class="form-select" style="width:190px;">
          <option value="all">全部武將（${all.length}位）</option>
          <option value="mine">我方麾下</option>
          <option value="free">在野未仕</option>
          <option value="packs">🌟 歷代・明清・民國名將</option>
          <option value="gone">🕯️ 已故／年少未出仕</option>
          ${Object.values(state.factions).map(f => `<option value="${f.id}">${f.name}勢力</option>`).join('')}
        </select>
      </div>
      <div id="ency-grid" class="ency-grid"></div>
    `;

    openModal(`📜 名將錄（共 ${all.length} 位）`, html, [{ text: '關閉', cls: 'btn-secondary', onClick: closeModal }], { wide: true });

    document.getElementById('btn-open-ig-packs').addEventListener('click', () => {
      SoundFX.click();
      openInGamePacksModal();
    });

    function drawList() {
      const kw = (document.getElementById('ency-search').value || '').trim();
      const ff = document.getElementById('ency-faction').value;
      const filtered = all.filter(o => {
        if (ff === 'mine' && o.factionId !== state.playerFaction) return false;
        if (ff === 'free' && o.factionId !== null) return false;
        if (ff === 'gone' && !GameEngine.isOfficerGone(o)) return false;
        if (ff === 'packs' && !o.packId) return false;
        if (ff !== 'all' && ff !== 'mine' && ff !== 'free' && ff !== 'packs' && ff !== 'gone' && o.factionId !== ff) return false;
        if (kw) {
          const skName = GameData.SKILLS[o.skill]?.name || '';
          const era = o.eraTag || '三國';
          return o.name.includes(kw) || skName.includes(kw) || era.includes(kw) || o.bio.includes(kw);
        }
        return true;
      });
      document.getElementById('ency-grid').innerHTML = filtered.map(o => {
        const sk = GameData.SKILLS[o.skill];
        const eff = GameEngine.getEffectiveStats(state, o);
        const isPris = o.factionId === '__prison__';
        const life = GameEngine.describeOfficerLife(state, o);
        const facName = life.gone ? life.short : isPris ? '⛓️ 大牢收押' : (o.factionId ? (state.factions[o.factionId]?.name || '在野') : '在野');
        const cityName = life.gone ? (o.factionId === '__minor__' && o.debutYear ? `${o.debutYear}年登場` : `${o.diedYear || ''}年`) : isPris ? '大牢' : (o.cityId ? state.cities[o.cityId]?.name : '未知');
        const eraBadge = o.eraTag ? `<span class="era-tag era-${o.eraTag}">${o.eraTag}</span>` : '';
        const tRow = eff.items.length > 0
          ? `<div class="treasure-row">${eff.items.map(it => `<span class="treasure-pill">${it.icon}${it.name}</span>`).join('')}</div>`
          : '';
        return `
          <div class="officer-row clickable" data-ency-oid="${o.id}">
            ${PortraitKit.renderPortraitHtml(o, 'sm')}
            <div class="officer-info">
              <div class="officer-name-line">
                <span>${o.name}</span>
                ${eraBadge}
                ${!life.gone && life.short ? `<span class="age-pill ${life.ill ? 'age-ill' : ''}">${life.short}</span>` : ''}
                <span class="skill-pill">${sk.name}</span>
                <span style="margin-left:auto;font-size:11px;color:#7b6650;">${facName}・${cityName}</span>
              </div>
              <div class="officer-stats-line">
                <span>統<strong>${eff.lea}</strong></span><span>武<strong>${eff.war}</strong></span><span>智<strong>${eff.int}</strong></span><span>政<strong>${eff.pol}</strong></span><span>魅<strong>${eff.cha}</strong></span>
              </div>
              ${tRow}
              <div style="font-size:11.5px;color:#7b6650;margin-top:2px;">${sk.desc}</div>
            </div>
          </div>
        `;
      }).join('') || '<div class="info-notice">找不到符合條件的武將。</div>';

      document.querySelectorAll('#ency-grid [data-ency-oid]').forEach(row => {
        row.addEventListener('click', () => {
          SoundFX.click();
          openOfficerBioModal(row.dataset.encyOid);
        });
      });
    }

    document.getElementById('ency-search').addEventListener('input', drawList);
    document.getElementById('ency-faction').addEventListener('change', drawList);
    drawList();
  }

  function openChronicleModal() {
    const html = `
      <div class="chronicle-list">
        ${state.chronicle.map(item => `
          <div class="chronicle-item">
            <span class="chronicle-date">${item.date}</span>${item.text}
          </div>
        `).join('')}
      </div>
    `;
    openModal('📰 天下戰報與大事記', html, [
      { text: '📖 霸業回顧', cls: 'btn-outline', onClick: () => openRecapModal(openChronicleModal) },
      { text: '關閉', cls: 'btn-secondary', onClick: closeModal }
    ]);
  }

  function openSaveLoadModal(isFromTitle = false) {
    const autoMeta = GameEngine.getAutoSaveMeta();
    let html = '';

    html += `
      <div class="save-slot-card save-backup-card">
        <div>
          <strong>📤 備份存檔／換手機接著玩</strong>
          <div class="save-slot-meta">「匯出存檔」會把目前進度存成一個小檔案，可以傳到 LINE 或寄到信箱保存。在別支手機按「匯入存檔」選這個檔案，就能接著玩。</div>
        </div>
        <div class="save-slot-actions">
          ${!isFromTitle ? `<button class="btn-primary btn-mini" id="btn-export-save">📤 匯出存檔</button>` : ''}
          <button class="btn-secondary btn-mini" id="btn-import-save">📥 匯入存檔</button>
          <input type="file" id="input-import-save" class="hidden">
        </div>
      </div>
    `;


    if (autoMeta) {
      html += `
        <div class="save-slot-card" style="background:#f7ebd0;border-color:#c6963c;">
          <div>
            <strong>⚡ 自動存檔（最近一次結束回合）</strong>
            <div class="save-slot-meta">${autoMeta.scenarioName}｜${autoMeta.factionName}（${autoMeta.difficulty}）｜${autoMeta.year}年${autoMeta.month}月｜${autoMeta.cities}/20城</div>
            <div class="save-slot-meta">儲存時間：${autoMeta.savedAt}</div>
          </div>
          <div class="save-slot-actions">
            <button class="btn-primary btn-mini" id="btn-load-auto-slot">讀取</button>
          </div>
        </div>
      `;
    }

    for (let i = 1; i <= 3; i++) {
      const m = GameEngine.getSlotMeta(i);
      html += `
        <div class="save-slot-card">
          <div>
            <strong>💾 手動存檔格 ${i}</strong>
            ${m
              ? `<div class="save-slot-meta">${m.scenarioName}｜${m.factionName}（${m.difficulty}）｜${m.year}年${m.month}月｜${m.cities}/20城</div>
                 <div class="save-slot-meta">儲存時間：${m.savedAt}</div>`
              : `<div class="save-slot-meta">（尚無存檔紀錄）</div>`
            }
          </div>
          <div class="save-slot-actions">
            ${!isFromTitle ? `<button class="btn-primary btn-mini" data-save-slot="${i}">存到此格</button>` : ''}
            ${m ? `<button class="btn-secondary btn-mini" data-load-slot="${i}">讀取</button>` : ''}
            ${m ? `<button class="btn-outline btn-mini" data-del-slot="${i}">刪除</button>` : ''}
          </div>
        </div>
      `;
    }

    openModal(isFromTitle ? '讀取存檔' : '存檔與讀取進度', html);

    const exportBtn = document.getElementById('btn-export-save');
    if (exportBtn) {
      exportBtn.addEventListener('click', () => {
        SoundFX.click();
        exportSaveFile();
      });
    }
    const importBtn = document.getElementById('btn-import-save');
    const importInput = document.getElementById('input-import-save');
    if (importBtn && importInput) {
      importBtn.addEventListener('click', () => {
        SoundFX.click();
        importInput.value = '';
        importInput.click();
      });
      importInput.addEventListener('change', () => {
        const file = importInput.files && importInput.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          const res = GameEngine.importSaveText(reader.result);
          if (!res.ok) {
            SoundFX.click();
            showToast(`⚠️ ${res.msg}`, 4500);
            return;
          }
          SoundFX.recruit();
          closeModal();
          startGame(res.state, false);
          GameEngine.autoSave(state);
          const m = res.meta;
          const achTxt = res.achAdded ? `（另外帶入 ${res.achAdded} 個成就）` : '';
          showToast(m ? `📥 匯入成功！${m.factionName}・${m.year}年${m.month}月，接著玩吧！${achTxt}` : `📥 匯入存檔成功，接著玩吧！${achTxt}`, 4500);
        };
        reader.onerror = () => showToast('⚠️ 檔案讀取失敗，請再試一次。', 4000);
        reader.readAsText(file);
      });
    }

    const autoBtn = document.getElementById('btn-load-auto-slot');
    if (autoBtn) {
      autoBtn.addEventListener('click', () => {
        const loaded = GameEngine.loadAutoSave();
        if (loaded) {
          SoundFX.recruit();
          closeModal();
          startGame(loaded, false);
          showToast('已成功讀取自動存檔！');
        }
      });
    }

    document.querySelectorAll('[data-save-slot]').forEach(b => {
      b.addEventListener('click', () => {
        const slot = parseInt(b.dataset.saveSlot, 10);
        GameEngine.saveSlot(slot, state);
        SoundFX.domestic();
        showToast(`已成功儲存至「手動存檔格 ${slot}」！`);
        openSaveLoadModal(false);
      });
    });

    document.querySelectorAll('[data-load-slot]').forEach(b => {
      b.addEventListener('click', () => {
        const slot = parseInt(b.dataset.loadSlot, 10);
        const loaded = GameEngine.loadSlot(slot);
        if (loaded) {
          SoundFX.recruit();
          closeModal();
          startGame(loaded, false);
          showToast(`已載入「手動存檔格 ${slot}」！`);
        }
      });
    });

    document.querySelectorAll('[data-del-slot]').forEach(b => {
      b.addEventListener('click', () => {
        const slot = parseInt(b.dataset.delSlot, 10);
        GameEngine.deleteSlot(slot);
        SoundFX.click();
        openSaveLoadModal(isFromTitle);
      });
    });
  }

  // 匯出存檔：手機上優先用「分享」直接傳到 LINE／信箱，不支援時改為下載檔案
  function exportSaveFile() {
    if (!state) return;
    const text = GameEngine.exportSaveText(state);
    const fileName = GameEngine.getExportFileName(state);
    const blob = new Blob([text], { type: 'application/json' });
    const download = () => {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 1500);
      showToast(`📤 已匯出存檔「${fileName}」，可在手機的「下載」或「檔案」裡找到。`, 6000);
    };
    try {
      const file = new File([blob], fileName, { type: 'application/json' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        navigator.share({ files: [file], title: '三國志存檔' })
          .then(() => showToast('📤 存檔已分享出去，記得妥善保存！', 4500))
          .catch(err => { if (!err || err.name !== 'AbortError') download(); });
        return;
      }
    } catch (e) { /* 不支援分享檔案時改用下載 */ }
    download();
  }

  // ==================== 新手導覽 ====================
  function openOnboardingGuide(stepIdx = 0) {
    const steps = [
      {
        title: '認識地圖與城池',
        html: `
          <p>歡迎成為一方諸侯！你的目標是<strong>攻下地圖上全部 20 座名城，統一天下</strong>。</p>
          <p>也可以提早獲勝：<strong>擁有 14 座城並稱帝（霸業勝利）</strong>，或讓<strong>其他勢力全部投降或滅亡（天下歸心）</strong>。</p>
          <ul style="margin:10px 0 0 20px;line-height:1.9;">
            <li>點選地圖上任何一座城池，右側就會顯示該城的金錢、糧草、兵力與駐守武將。</li>
            <li>畫著<strong>紅色連線</strong>的城池代表相鄰，你可以直接出兵攻打、施放計謀或輸送兵糧。</li>
          </ul>
        `
      },
      {
        title: '內政、徵兵與懶人一鍵委任',
        html: `
          <p>每個月（一回合），城裡的每位武將都可以執行 1 次任務：</p>
          <ul style="margin:10px 0 0 20px;line-height:1.9;">
            <li><strong>內政</strong>：開墾增糧、商業增錢、徵兵壯大軍隊、訓練拉高士氣。</li>
            <li><strong>探索／登庸</strong>：去城郊尋找諸葛亮、趙雲等在野名將收歸麾下！</li>
            <li><strong>怕點太累？</strong>直接按上方 <strong>⚡ 一鍵內政</strong> 或勾選「委任太守」，系統會自動幫你建設！</li>
            <li><strong>城池一多</strong>，可以到「☰ 更多 → 🚩 軍團」把幾座城交給一位都督，自動內政、調兵和出征。</li>
            <li>打下第一座城、單挑獲勝、一統天下……都會解鎖 <strong>🏅 成就</strong>，在「☰ 更多 → 🏅 成就」查看，也能看到歷屆戰績。</li>
            <li><strong>民心</strong>（城名下方的數字）：徵兵、剛打下的城、斷糧都會讓民心下降。民心太低收入會減少，低於 20 還可能發生民變。可以用「🏮 減稅安民」或派政治高的武將當太守來提高。（開局時可以把民心關掉。）</li>
          </ul>
        `
      },
      {
        title: '出征、單挑與存檔',
        html: `
          <ul style="margin:6px 0 0 20px;line-height:1.9;">
            <li>點選右側「<strong>軍事 → 派兵出征</strong>」，挑好武將與兵種（騎剋弓、弓剋步、步剋騎）即可發動攻城戰！</li>
            <li>戰場上可隨時點選「<strong>⚡ 發起單挑</strong>」，讓猛將一對一擊潰敵軍士氣！</li>
            <li>按右上角「<strong>結束回合 ▶</strong>」會推進月份並<strong>自動存檔</strong>，打大仗前也歡迎善用「💾 存讀檔」。</li>
          </ul>
        `
      },
      {
        title: '武將會變老，記得安排接班人',
        html: `
          <p>武將的名字旁邊會顯示<strong>年紀</strong>，年紀隨著遊戲時間增加。（開局時可以把「武將壽命」關掉。）</p>
          <ul style="margin:10px 0 0 20px;line-height:1.9;">
            <li>過了 55 歲，<strong>武力</strong>會慢慢下降；智力不會下降。</li>
            <li>武將過世前大約一年，結束回合時會跳出「🤒 <strong>身染重病</strong>」的提醒。</li>
            <li>君主過世後由繼承人接位，遊戲繼續。點武將頭像打開介紹，按「👑 <strong>立為繼承人</strong>」就能自己指定。</li>
            <li>年紀小的名將（例如 190 年的諸葛亮）會在 14 歲時先出現在名將錄，16 歲才正式登場。</li>
            <li>賜婚聯姻的夫妻會生兒育女，孩子大約 8 年後長大，成為新武將。</li>
          </ul>
        `
      },
      {
        title: '天下奇聞：好事壞事都會發生',
        html: `
          <p>平均大約<strong>每 3 個月</strong>，你的某座城會發生一件事：</p>
          <ul style="margin:10px 0 0 20px;line-height:1.9;">
            <li>🎊 <strong>天下奇聞</strong>：豐收、商隊、名士來訪等好事。</li>
            <li>⚠️ <strong>地方急報</strong>：旱災、瘟疫、山賊等壞事。可以選擇花錢處理來減少損失，或是不處理省下錢。</li>
            <li>📜 <strong>歷史事件</strong>：官渡之戰、草船借箭等，只有符合歷史情境時才會發生。</li>
            <li>👤 <strong>武將軼事</strong>：部將吵架、請賞、想結拜、想辭官……你的決定會影響他們的忠誠。</li>
          </ul>
        `
      }
    ];
    steps.forEach((st, i) => { st.title = `新手導覽（${i + 1}/${steps.length}）：${st.title}`; });

    const s = steps[stepIdx];
    const buttons = [];
    if (stepIdx < steps.length - 1) {
      buttons.push({
        text: '略過導覽',
        cls: 'btn-ghost',
        onClick: () => {
          localStorage.setItem('tk_guide_seen', '1');
          closeModal();
        }
      });
      buttons.push({
        text: '下一步 →',
        cls: 'btn-primary',
        onClick: () => openOnboardingGuide(stepIdx + 1)
      });
    } else {
      buttons.push({
        text: '了解了，開始征戰天下！',
        cls: 'btn-primary',
        onClick: () => {
          localStorage.setItem('tk_guide_seen', '1');
          closeModal();
        }
      });
    }

    openModal(s.title, s.html, buttons);
  }

  // ==================== 統一／戰敗結局畫面 ====================
  function openEndingModal() {
    checkAchievementsNow();
    const isWin = state.status === 'victory';
    const vType = state.victoryType || 'unify';
    const pf = state.factions[state.playerFaction];
    const yearsTaken = Math.max(1, state.year - state.startYear + 1);
    const myOffs = GameEngine.getFactionOfficers(state, state.playerFaction).sort((a, b) => b.merit - a.merit);
    const mvp = myOffs[0] ? `${myOffs[0].name}（功勳 ${myOffs[0].merit}）` : pf.name;
    const rank = yearsTaken <= 3 ? '千古一帝（神級）' : yearsTaken <= 6 ? '開國聖主（上等）' : '亂世霸主（優良）';
    const myCityCount = GameEngine.getFactionCities(state, state.playerFaction).length;
    const totalCities = Object.keys(state.cities).length;

    const winText = {
      unify: { seal: '一統', title: '海內昇平・統一天下！', desc: `恭賀主公【${pf.name}】掃平群雄，${totalCities} 座名城盡歸版圖，開創千秋萬代之基業！`, head: '🏆 統一天下結算', timeLabel: '統一天下耗時' },
      hegemony: { seal: '霸業', title: '帝業已成・霸業勝利！', desc: `主公【${pf.name}】登基稱帝，坐擁天下 ${myCityCount} 座名城，群雄已無力回天，霸業已然成就！`, head: '👑 霸業勝利結算', timeLabel: '成就霸業耗時' },
      submission: { seal: '歸心', title: '四海賓服・天下歸心！', desc: `天下諸侯或降或滅，再無人能與【${pf.name}】爭鋒，四海之內盡皆歸心！`, head: '🕊️ 天下歸心結算', timeLabel: '天下歸心耗時' }
    }[vType] || null;

    const canContinue = isWin && vType !== 'unify' && myCityCount < totalCities;

    const html = isWin
      ? `
        <div class="ending-box">
          <div class="imperial-seal">${winText.seal}</div>
          <h2 style="font-size:28px;color:#a82820;margin-bottom:6px;">${winText.title}</h2>
          <p>${winText.desc}</p>
          <div class="ending-stats">
            <div class="ending-stat-card"><span>${winText.timeLabel}</span><strong>${yearsTaken} 年（${state.turn} 回合）</strong></div>
            <div class="ending-stat-card"><span>帝王評級</span><strong>${rank}</strong></div>
            <div class="ending-stat-card"><span>戰役勝場／單挑勝場</span><strong>${state.stats.battlesWon} 勝 ／ ${state.stats.duelsWon} 勝</strong></div>
            <div class="ending-stat-card"><span>開國第一功臣</span><strong>${mvp}</strong></div>
          </div>
          ${canContinue ? `<p style="margin-top:12px;color:#5a4632;">還有 ${totalCities - myCityCount} 座城池不在版圖內。您可以選擇「繼續遊戲」，把剩下的城池也打下來，完成一統天下！</p>` : ''}
        </div>
      `
      : `
        <div class="ending-box">
          <div class="imperial-seal">惜敗</div>
          <h2 style="font-size:26px;color:#5a4632;margin-bottom:6px;">江山易主・英雄氣短</h2>
          <p>【${pf.name}】最後一座城池已然淪陷，然勝敗乃兵家常事，主公可讀取存檔逆轉乾坤，或重新開局再戰中原！</p>
        </div>
      `;

    const buttons = [];
    if (canContinue) {
      buttons.push({
        text: '⚔️ 繼續遊戲，一統天下',
        cls: 'btn-primary',
        onClick: () => {
          GameEngine.continueAfterVictory(state);
          closeModal();
          renderAll();
          showToast('霸業已成，繼續揮師一統天下！之後只要打下全部城池就會迎來最終結局。', 5000);
        }
      });
    }
    buttons.push({ text: '📖 霸業回顧', cls: 'btn-outline', onClick: () => openRecapModal(openEndingModal) });
    if (!isWin) {
      buttons.push({ text: '讀取存檔逆轉', cls: 'btn-secondary', onClick: () => openSaveLoadModal(true) });
    }
    buttons.push({
      text: '返回主畫面開新局',
      cls: canContinue ? 'btn-secondary' : 'btn-primary',
      onClick: () => {
        closeModal();
        refreshTitleScreen();
        showScreen('title-screen');
      }
    });

    openModal(isWin ? winText.head : '江山易主', html, buttons, { lockClose: true });
  }

  function updateMuteButton() {
    const btn = document.getElementById('btn-mute');
    if (btn) btn.textContent = SoundFX.isMuted() ? '🔇 聲音關' : '🔊 聲音開';
    const bgmBtn = document.getElementById('btn-bgm');
    if (bgmBtn) bgmBtn.textContent = SoundFX.isBgmOn() ? '🎵 音樂開' : '🎵 音樂關';
  }

  function openCategorySheet(tabName) {
    const city = state.cities[selectedCityId];
    if (!city) return;
    const isPlayerCity = city.owner === state.playerFaction;
    const isAlly = GameEngine.isAllied(state, state.playerFaction, city.owner);
    const offs = GameEngine.getCityOfficers(state, city.id);
    const readyOffs = offs.filter(o => !o.acted);
    const titles = {
      domestic: `🌾 ${city.name}・內政建設`,
      personnel: `🤝 ${city.name}・人事與調動`,
      scheme: `🔥 ${city.name}・計謀暗算`,
      military: `⚔️ ${city.name}・軍事出征`,
      officers: `🎖️ ${city.name}・駐守武將（${offs.length} 位）`
    };

    openModal(titles[tabName] || city.name, `<div id="sheet-action-container" style="display:flex;flex-direction:column;gap:9px;"></div>`, [
      { text: '關閉返回地圖', cls: 'btn-secondary', onClick: closeModal }
    ]);

    const box = document.getElementById('sheet-action-container');
    if (tabName === 'officers') {
      renderOfficersTab(box, city, offs, isPlayerCity);
    } else if (!isPlayerCity) {
      renderEnemyCityHint(box, city, isAlly);
    } else if (tabName === 'domestic') {
      renderDomesticTab(box, city, readyOffs);
    } else if (tabName === 'personnel') {
      renderPersonnelTab(box, city, offs, readyOffs);
    } else if (tabName === 'scheme') {
      renderSchemeTab(box, city, readyOffs);
    } else if (tabName === 'military') {
      renderMilitaryTab(box, city, readyOffs);
    }
  }

  function openGovernorModal(cityId) {
    const city = state.cities[cityId];
    if (!city || city.owner !== state.playerFaction) return;
    const offs = GameEngine.getCityOfficers(state, cityId);
    let pickedPolicy = city.policy || (city.delegated ? 'balanced' : 'manual');
    const currentGov = GameEngine.getCityGovernor(state, cityId);
    let pickedGovId = currentGov ? currentGov.id : (offs[0]?.id || null);

    const html = `
      <div class="form-group">
        <label>一、選擇【${city.name}】的治理方針</label>
        <div class="policy-grid" id="gov-policy-grid">
          ${Object.values(GameEngine.POLICIES).map(p => `
            <button type="button" class="policy-card ${p.id === pickedPolicy ? 'selected' : ''}" data-pol="${p.id}">
              <strong>${p.icon} ${p.name}</strong>
              <span>${p.desc}</span>
            </button>
          `).join('')}
        </div>
      </div>

      <div class="form-group" id="gov-officer-section">
        <label>二、任命哪位武將擔任太守？（依太守能力提供全城治理加成！）</label>
        <div id="gov-officer-list" class="selectable-list"></div>
      </div>
    `;

    openModal(`👑 ${city.name}・任命太守與治理方針`, html, [
      { text: '取消', cls: 'btn-outline', onClick: closeModal },
      {
        text: '儲存並立即治理本回合',
        cls: 'btn-secondary',
        onClick: () => {
          const res = GameEngine.setCityGovernance(state, cityId, pickedGovId, pickedPolicy);
          if (pickedPolicy !== 'manual') {
            const autoRes = GameEngine.autoDomesticCity(state, cityId, pickedPolicy);
            closeModal();
            SoundFX.domestic();
            showToast(`${res.msg}（${autoRes.summary}）`, 4500);
          } else {
            closeModal();
            showToast(res.msg);
          }
          renderAll();
        }
      },
      {
        text: '確認任命與方針',
        cls: 'btn-primary',
        onClick: () => {
          const res = GameEngine.setCityGovernance(state, cityId, pickedGovId, pickedPolicy);
          closeModal();
          SoundFX.recruit();
          showToast(res.msg, 4200);
          renderAll();
        }
      }
    ], { wide: true });

    function renderGovList() {
      const sec = document.getElementById('gov-officer-section');
      const list = document.getElementById('gov-officer-list');
      if (pickedPolicy === 'manual') {
        sec.style.opacity = '0.55';
      } else {
        sec.style.opacity = '1';
      }
      if (offs.length === 0) {
        list.innerHTML = '<div class="info-notice">本城目前沒有駐守武將，請先從其他城池調動武將過來。</div>';
        return;
      }
      const sorted = [...offs].sort((a, b) => {
        if (pickedPolicy === 'domestic') return (b.pol + (b.skill === 'renzheng' ? 20 : 0)) - (a.pol + (a.skill === 'renzheng' ? 20 : 0));
        if (pickedPolicy === 'military') return (b.lea + b.cha) - (a.lea + a.cha);
        return (b.pol + b.lea + b.cha) - (a.pol + a.lea + a.cha);
      });
      if (!pickedGovId || !offs.some(o => o.id === pickedGovId)) {
        pickedGovId = sorted[0].id;
      }
      list.innerHTML = sorted.map(o => {
        const b = GameEngine.calcGovernorBonus(o);
        const sk = GameData.SKILLS[o.skill];
        return `
          <div class="selectable-item ${o.id === pickedGovId ? 'selected' : ''}" data-goid="${o.id}">
            ${PortraitKit.renderPortraitHtml(o, 'sm')}
            <div class="officer-info">
              <div class="officer-name-line">
                <span>${o.name}</span>
                <span class="skill-pill">${sk.name}</span>
                <span class="gain-pill">內政+${b.domPct}% 軍+${b.milPct}%</span>
              </div>
              <div class="officer-stats-line">
                <span>政<strong>${o.pol}</strong></span>
                <span>統<strong>${o.lea}</strong></span>
                <span>魅<strong>${o.cha}</strong></span>
                <span>武${o.war}</span>
                <span>智${o.int}</span>
              </div>
            </div>
          </div>
        `;
      }).join('');

      list.querySelectorAll('[data-goid]').forEach(el => {
        el.addEventListener('click', () => {
          list.querySelectorAll('[data-goid]').forEach(x => x.classList.remove('selected'));
          el.classList.add('selected');
          pickedGovId = el.dataset.goid;
        });
      });
    }

    document.querySelectorAll('#gov-policy-grid .policy-card').forEach(card => {
      card.addEventListener('click', () => {
        SoundFX.click();
        document.querySelectorAll('#gov-policy-grid .policy-card').forEach(x => x.classList.remove('selected'));
        card.classList.add('selected');
        pickedPolicy = card.dataset.pol;
        renderGovList();
      });
    });

    renderGovList();
  }

  // ==================== 3.0 四大全新視窗：城池建築、糧商貿易、封官結義、英雄榜 ====================
  function openBuildingModal(city, readyOffs) {
    const built = GameEngine.getCityBuildings(city);
    const maxB = GameEngine.getMaxBuildings(city);
    const sortedOffs = [...readyOffs].sort((a, b) => b.pol - a.pol);

    const html = `
      <div class="info-notice" style="margin-bottom:10px;">
        <strong>${city.name}（${city.tier}）</strong>最多可建 <strong>${maxB} 座</strong> 特色建築（目前已建 ${built.length}/${maxB}，金錢 ${city.gold.toLocaleString()}）。
        <div style="font-size:12.5px;margin-top:4px;">想換別的設施？可以先「拆除」已建好的（不用派武將，退回一半建造費），空出格子就能改建。</div>
      </div>
      ${sortedOffs.length > 0 ? `
        <div class="form-group">
          <label>指派督造武將（花費 1 次武將行動並獲 +18 功勳）：</label>
          <select id="bldg-exec" class="form-select">
            ${sortedOffs.map(o => `<option value="${o.id}">${o.name}（政治 ${o.pol}・功勳 ${o.merit || 0}）</option>`).join('')}
          </select>
        </div>
      ` : '<div class="info-notice" style="color:#a82820;margin-bottom:10px;">本城目前無待命武將，下回合即可動工興建！</div>'}
      <div style="display:flex;flex-direction:column;gap:8px;">
        ${Object.values(GameData.BUILDINGS).map(b => {
          const isBuilt = built.includes(b.id);
          const disabled = isBuilt || built.length >= maxB || sortedOffs.length === 0 || city.gold < b.cost;
          return `
            <div class="treasure-card" style="${isBuilt ? 'background:#eaf7ef;border-color:#2e6b4f;' : ''}">
              <div style="display:flex;align-items:center;gap:10px;flex:1;">
                <div class="treasure-icon-box">${b.icon}</div>
                <div>
                  <strong style="font-size:15px;">${b.name}</strong>
                  ${isBuilt ? '<span class="ally-badge">已建成</span>' : `<span style="font-size:12.5px;color:#a82820;font-weight:700;margin-left:6px;">${b.cost} 金</span>`}
                  <div style="font-size:12.5px;color:#5a4632;margin-top:2px;">${b.desc}</div>
                </div>
              </div>
              ${isBuilt
                ? `<button class="btn-outline btn-mini" data-demolish-id="${b.id}" style="flex:none;line-height:1.25;">拆除<br><small style="font-weight:400;">退 ${Math.floor(b.cost / 2)} 金</small></button>`
                : `<button class="btn-primary btn-mini" data-build-id="${b.id}" ${disabled ? 'disabled' : ''}>動工</button>`}
            </div>
          `;
        }).join('')}
      </div>
    `;

    openModal(`🏗️ ${city.name}・城池特色設施`, html, [{ text: '關閉', cls: 'btn-secondary', onClick: closeModal }], { wide: true });

    document.querySelectorAll('[data-build-id]').forEach(btn => {
      btn.addEventListener('click', () => {
        const oid = document.getElementById('bldg-exec')?.value;
        const res = GameEngine.buildFacility(state, city.id, oid, btn.dataset.buildId);
        if (res.ok) SoundFX.domestic();
        showToast(res.msg, 4200);
        renderAll();
        openBuildingModal(state.cities[city.id], GameEngine.getReadyOfficers(state, city.id));
      });
    });
    document.querySelectorAll('[data-demolish-id]').forEach(btn => {
      btn.addEventListener('click', () => {
        SoundFX.click();
        const b = GameData.BUILDINGS[btn.dataset.demolishId];
        const back = () => openBuildingModal(state.cities[city.id], GameEngine.getReadyOfficers(state, city.id));
        openModal('🏚️ 確定要拆除嗎？', `
          <div class="info-notice">
            確定要拆除 <strong>${city.name}</strong> 的 <strong>${b.icon}${b.name}</strong> 嗎？<br>
            拆除後會退回 <strong>${Math.floor(b.cost / 2)} 金</strong>（建造費的一半），這座設施的效果也會跟著消失。<br>
            想再蓋回來，要重新付全額建造費。
          </div>`, [
          { text: '取消', cls: 'btn-secondary', onClick: back },
          { text: '確定拆除', cls: 'btn-primary', onClick: () => {
            const res = GameEngine.demolishFacility(state, city.id, b.id);
            showToast(res.msg, 4200);
            renderAll();
            back();
          } }
        ]);
      });
    });
  }

  function openGrainTradeModal(city, opts = {}) {
    const myCities = GameEngine.getFactionCities(state, state.playerFaction);
    if (!city || city.owner !== state.playerFaction) {
      city = myCities[0];
    }
    if (!city) {
      showToast('目前沒有自家城池可以買賣糧食喔！');
      return;
    }

    const p = GameEngine.getGrainPrice(state, city);
    const upkeep = Math.round(city.troops * 0.065);
    const curIdx = myCities.findIndex(c => c.id === city.id);
    let mode = opts.mode === 'sell' ? 'sell' : 'buy';
    let amount = 0;

    const getMaxAmt = (m) => m === 'buy'
      ? Math.floor(city.gold / p.buyPrice) * 100
      : Math.floor(city.food / 100) * 100;

    const getDefaultAmt = (m) => {
      const mx = getMaxAmt(m);
      if (mx < 100) return 0;
      return mx >= 500 ? 500 : mx;
    };

    amount = getDefaultAmt(mode);

    const citySwitcherHtml = myCities.length > 1 ? `
      <div class="grain-city-switcher">
        <button type="button" id="grain-prev-city" class="grain-city-btn">◀ 上一城</button>
        <div class="grain-city-title">🏯 ${city.name} <span>(${curIdx + 1}/${myCities.length})</span></div>
        <button type="button" id="grain-next-city" class="grain-city-btn">下一城 ▶</button>
      </div>
    ` : '';

    const feedbackHtml = opts.lastMsg ? `
      <div class="grain-feedback ${opts.lastOk ? 'ok' : 'err'}">
        ${opts.lastOk ? '✅' : '⚠️'} ${opts.lastMsg}
      </div>
    ` : '';

    const html = `
      ${citySwitcherHtml}
      ${feedbackHtml}

      <div class="grain-res-row">
        <div class="grain-res-card">
          <span class="grain-res-label">💰 城內金錢</span>
          <strong class="grain-res-val">${city.gold.toLocaleString()}</strong>
        </div>
        <div class="grain-res-card">
          <span class="grain-res-label">🌾 城內糧食</span>
          <strong class="grain-res-val">${city.food.toLocaleString()}</strong>
        </div>
      </div>
      ${city.troops > 0 ? `<div class="grain-upkeep-line">🛡️ 城內駐軍 ${city.troops.toLocaleString()} 人，每月約吃掉 <strong>${upkeep.toLocaleString()} 糧</strong></div>` : ''}

      <div class="grain-price-card">
        <div class="grain-price-trend">${p.trend}</div>
        <div class="grain-price-pair">
          <div class="grain-price-pill buy">買進：<strong>${p.buyPrice} 金</strong> / 100糧</div>
          <div class="grain-price-pill sell">賣出：<strong>${p.sellPrice} 金</strong> / 100糧</div>
        </div>
        ${p.hasMarketBonus ? `<div class="grain-market-bonus">🏮 本城有「大市場」，買糧更便宜、賣糧賺更多！</div>` : ''}
        <div class="grain-price-tip">💡 7月、10月豐收買最便宜；12～2月冬天賣最賺錢！隨時可交易，不扣武將行動次數。</div>
      </div>

      <div class="grain-mode-tabs">
        <button type="button" class="grain-mode-btn ${mode === 'buy' ? 'active-buy' : ''}" data-gmode="buy">📥 我要買糧</button>
        <button type="button" class="grain-mode-btn ${mode === 'sell' ? 'active-sell' : ''}" data-gmode="sell">📤 我要賣糧</button>
      </div>

      <div class="grain-qty-panel">
        <div class="grain-stepper">
          <button type="button" id="grain-minus" class="grain-step-btn" aria-label="減少 100 糧">－</button>
          <div class="grain-qty-display">
            <strong id="grain-qty-num">0 糧</strong>
            <span id="grain-gold-calc">花費 0 金</span>
          </div>
          <button type="button" id="grain-plus" class="grain-step-btn" aria-label="增加 100 糧">＋</button>
        </div>

        <input type="range" id="grain-slider" class="grain-slider" min="0" max="100" step="100" value="0" />

        <div class="grain-presets" id="grain-presets">
          <button type="button" class="grain-preset-btn" data-preset="100">100 糧</button>
          <button type="button" class="grain-preset-btn" data-preset="500">500 糧</button>
          <button type="button" class="grain-preset-btn" data-preset="1000">1,000 糧</button>
          <button type="button" class="grain-preset-btn" data-preset="half">一半</button>
          <button type="button" class="grain-preset-btn" data-preset="all">全部</button>
        </div>

        <div id="grain-after-preview" class="grain-after-preview"></div>
        <div id="grain-warn-box" class="grain-warn-box hidden"></div>

        <button type="button" id="grain-confirm-btn" class="grain-confirm-btn">確認交易</button>
      </div>
    `;

    openModal(`⚖️ ${city.name}・買賣糧食`, html, [
      { text: '離開市場', cls: 'btn-secondary', onClick: closeModal }
    ]);

    const sliderEl = document.getElementById('grain-slider');
    const qtyNumEl = document.getElementById('grain-qty-num');
    const goldCalcEl = document.getElementById('grain-gold-calc');
    const afterEl = document.getElementById('grain-after-preview');
    const warnEl = document.getElementById('grain-warn-box');
    const confirmBtn = document.getElementById('grain-confirm-btn');
    const minusBtn = document.getElementById('grain-minus');
    const plusBtn = document.getElementById('grain-plus');

    function syncTradeUI() {
      const mx = getMaxAmt(mode);
      if (mx < 100) {
        amount = 0;
      } else {
        amount = Math.max(100, Math.min(mx, Math.floor(amount / 100) * 100));
      }

      document.querySelectorAll('[data-gmode]').forEach(b => {
        b.classList.toggle('active-buy', b.dataset.gmode === 'buy' && mode === 'buy');
        b.classList.toggle('active-sell', b.dataset.gmode === 'sell' && mode === 'sell');
      });

      sliderEl.min = mx >= 100 ? 100 : 0;
      sliderEl.max = Math.max(100, mx);
      sliderEl.value = amount;
      sliderEl.disabled = mx < 100;

      minusBtn.disabled = mx < 100 || amount <= 100;
      plusBtn.disabled = mx < 100 || amount >= mx;

      const units = Math.floor(amount / 100);
      const money = units * (mode === 'buy' ? p.buyPrice : p.sellPrice);

      qtyNumEl.textContent = `${amount.toLocaleString()} 糧`;
      if (mode === 'buy') {
        goldCalcEl.innerHTML = `需花費 <strong style="color:#a82820;">${money.toLocaleString()} 金</strong>`;
        const afterGold = city.gold - money;
        const afterFood = city.food + amount;
        afterEl.innerHTML = mx >= 100
          ? `買完後：💰 <strong>${afterGold.toLocaleString()} 金</strong>　｜　🌾 <strong>${afterFood.toLocaleString()} 糧</strong>`
          : `目前最多可買：0 糧（買 100 糧需要 ${p.buyPrice} 金）`;
        warnEl.classList.add('hidden');
      } else {
        goldCalcEl.innerHTML = `可賺進 <strong style="color:#1b6d3f;">+${money.toLocaleString()} 金</strong>`;
        const afterGold = city.gold + money;
        const afterFood = city.food - amount;
        afterEl.innerHTML = mx >= 100
          ? `賣完後：💰 <strong>${afterGold.toLocaleString()} 金</strong>　｜　🌾 <strong>${afterFood.toLocaleString()} 糧</strong>`
          : `目前城內糧食不到 100 糧，無法賣出。`;
        if (mx >= 100 && city.troops > 500 && afterFood < upkeep * 2) {
          warnEl.textContent = `⚠️ 提醒：賣完只剩 ${afterFood.toLocaleString()} 糧，可能不夠士兵吃兩個月（每月吃約 ${upkeep.toLocaleString()} 糧），小心斷糧掉士氣喔！`;
          warnEl.classList.remove('hidden');
        } else {
          warnEl.classList.add('hidden');
        }
      }

      document.querySelectorAll('.grain-preset-btn').forEach(btn => {
        const key = btn.dataset.preset;
        let targetVal = 0;
        if (key === 'half') targetVal = Math.floor((mx / 2) / 100) * 100;
        else if (key === 'all') targetVal = mx;
        else targetVal = parseInt(key, 10);
        const disabled = mx < 100 || targetVal < 100 || targetVal > mx;
        btn.disabled = disabled;
        btn.classList.toggle('active', !disabled && amount === targetVal);
      });

      confirmBtn.classList.toggle('is-sell', mode === 'sell');
      if (mx < 100) {
        confirmBtn.disabled = true;
        confirmBtn.textContent = mode === 'buy'
          ? `💰 金錢不夠（至少需 ${p.buyPrice} 金）`
          : `🌾 糧食不足 100 糧，無法賣出`;
      } else {
        confirmBtn.disabled = false;
        confirmBtn.textContent = mode === 'buy'
          ? `📥 確認買進 ${amount.toLocaleString()} 糧（花 ${money.toLocaleString()} 金）`
          : `📤 確認賣出 ${amount.toLocaleString()} 糧（賺 ${money.toLocaleString()} 金）`;
      }
    }

    document.querySelectorAll('[data-gmode]').forEach(btn => {
      btn.addEventListener('click', () => {
        SoundFX.click();
        mode = btn.dataset.gmode;
        amount = getDefaultAmt(mode);
        syncTradeUI();
      });
    });

    sliderEl.addEventListener('input', () => {
      amount = parseInt(sliderEl.value, 10) || 0;
      syncTradeUI();
    });

    minusBtn.addEventListener('click', () => {
      SoundFX.click();
      amount = Math.max(100, amount - 100);
      syncTradeUI();
    });

    plusBtn.addEventListener('click', () => {
      SoundFX.click();
      const mx = getMaxAmt(mode);
      amount = Math.min(mx, amount + 100);
      syncTradeUI();
    });

    document.querySelectorAll('.grain-preset-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        SoundFX.click();
        const mx = getMaxAmt(mode);
        const key = btn.dataset.preset;
        if (key === 'half') amount = Math.max(100, Math.floor((mx / 2) / 100) * 100);
        else if (key === 'all') amount = mx;
        else amount = Math.min(mx, parseInt(key, 10));
        syncTradeUI();
      });
    });

    confirmBtn.addEventListener('click', () => {
      if (amount < 100) return;
      const res = GameEngine.tradeGrain(state, city.id, mode, amount);
      if (res.ok) SoundFX.domestic();
      else SoundFX.click();
      showToast(res.msg);
      renderAll();
      openGrainTradeModal(state.cities[city.id], { mode, lastMsg: res.msg, lastOk: res.ok });
    });

    if (myCities.length > 1) {
      const switchCity = (delta) => {
        SoundFX.click();
        const nextCity = myCities[(curIdx + delta + myCities.length) % myCities.length];
        selectedCityId = nextCity.id;
        MapView.focusCity(nextCity);
        renderAll();
        openGrainTradeModal(nextCity, { mode });
      };
      document.getElementById('grain-prev-city').addEventListener('click', () => switchCity(-1));
      document.getElementById('grain-next-city').addEventListener('click', () => switchCity(1));
    }

    syncTradeUI();
  }

  function openCourtModal(city) {
    const myOffs = GameEngine.getFactionOfficers(state, state.playerFaction).sort((a, b) => (b.merit || 0) - (a.merit || 0));
    const bonds = GameEngine.ensureBonds(state).filter(b => state.officers[b.a]?.factionId === state.playerFaction && state.officers[b.b]?.factionId === state.playerFaction);

    const html = `
      <h4 style="color:#a82820;margin-bottom:8px;">一、官職冊封（功勳達標即可封官，大幅提高帶兵與計策威力！）</h4>
      <div class="form-group">
        <label>選擇受封武將：</label>
        <select id="court-off" class="form-select">
          ${myOffs.map(o => `<option value="${o.id}">${o.name}（現任：${GameEngine.getOfficerRank(o).name}・功勳 ${o.merit || 0}）</option>`).join('')}
        </select>
      </div>
      <div style="display:flex;flex-direction:column;gap:6px;margin-bottom:16px;">
        ${GameData.RANKS.slice(1).map(r => `
          <div class="treasure-card" style="margin:0;padding:8px 11px;">
            <div>
              <strong>${r.name}</strong>${r.unique ? ' <span class="rarity-tag rarity-神品">唯一</span>' : ''}
              <span style="font-size:12px;color:#7b6650;margin-left:6px;">需功勳 ${r.meritReq}・${r.cost} 金</span>
              <div style="font-size:12px;color:#5a4632;">${r.desc}</div>
            </div>
            <button class="btn-primary btn-mini" data-grant-rank="${r.id}">冊封</button>
          </div>
        `).join('')}
      </div>

      <h4 style="color:#a82820;margin-bottom:8px;">二、結拜義兄弟／賜婚聯姻（花 300 金，同場作戰觸發 1.55 倍連攜合擊！）</h4>
      <div class="stat-slider-grid" style="margin-bottom:8px;">
        <select id="bond-o1" class="form-select">${myOffs.map(o => `<option value="${o.id}">${o.name}</option>`).join('')}</select>
        <select id="bond-o2" class="form-select">${myOffs.map((o, i) => `<option value="${o.id}" ${i === 1 ? 'selected' : ''}>${o.name}</option>`).join('')}</select>
      </div>
      <div style="display:flex;gap:8px;margin-bottom:10px;">
        <button class="btn-secondary" style="flex:1;" id="btn-do-sworn">🤝 舉行桃園結義（300 金）</button>
        <button class="btn-primary" style="flex:1;" id="btn-do-marry">💞 舉行賜婚聯姻（300 金）</button>
      </div>
      <div class="info-notice">
        <strong>我方目前羈絆（${bonds.length} 組）：</strong>
        ${bonds.length > 0 ? bonds.map(b => `<span class="bond-pill" style="margin:2px;">${b.type === 'marriage' ? '💞' : '🤝'}${state.officers[b.a].name}＆${state.officers[b.b].name}（${b.label}）</span>`).join('') : '尚未締結羈絆'}
      </div>
    `;

    openModal(`🏮 朝廷封官與結義大典（${city.name} 金 ${city.gold.toLocaleString()}）`, html, [{ text: '關閉', cls: 'btn-secondary', onClick: closeModal }], { wide: true });

    document.querySelectorAll('[data-grant-rank]').forEach(btn => {
      btn.addEventListener('click', () => {
        const oid = document.getElementById('court-off').value;
        const res = GameEngine.grantRank(state, city.id, oid, btn.dataset.grantRank);
        if (res.ok) SoundFX.victory();
        showToast(res.msg, 4200);
        renderAll();
        openCourtModal(state.cities[city.id]);
      });
    });

    document.getElementById('btn-do-sworn').addEventListener('click', () => {
      const res = GameEngine.createBond(state, city.id, document.getElementById('bond-o1').value, document.getElementById('bond-o2').value, 'sworn');
      if (res.ok) SoundFX.recruit();
      showToast(res.msg, 4200);
      renderAll();
      openCourtModal(state.cities[city.id]);
    });

    document.getElementById('btn-do-marry').addEventListener('click', () => {
      const res = GameEngine.createBond(state, city.id, document.getElementById('bond-o1').value, document.getElementById('bond-o2').value, 'marriage');
      if (res.ok) SoundFX.recruit();
      showToast(res.msg, 4200);
      renderAll();
      openCourtModal(state.cities[city.id]);
    });
  }

  function openRankingsModal(activeSub = 'factions') {
    const rk = GameEngine.getRankings(state);
    const html = `
      <div class="rank-tabs">
        <button class="rank-tab-btn ${activeSub === 'factions' ? 'active' : ''}" data-rsub="factions">勢力排名</button>
        <button class="rank-tab-btn ${activeSub === 'war' ? 'active' : ''}" data-rsub="war">武力十傑</button>
        <button class="rank-tab-btn ${activeSub === 'int' ? 'active' : ''}" data-rsub="int">智力十傑</button>
        <button class="rank-tab-btn ${activeSub === 'merit' ? 'active' : ''}" data-rsub="merit">戰功英雄</button>
      </div>
      <div id="rankings-body" style="max-height:420px;overflow-y:auto;display:flex;flex-direction:column;gap:8px;"></div>
    `;

    openModal('🏆 天下大勢與英雄排行榜', html, [{ text: '關閉', cls: 'btn-secondary', onClick: closeModal }], { wide: true });

    const body = document.getElementById('rankings-body');
    if (activeSub === 'factions') {
      const maxScore = Math.max(1, rk.factionRank[0]?.score || 1);
      body.innerHTML = rk.factionRank.map((f, idx) => {
        const leader = state.officers[f.leaderId];
        return `
          <div class="officer-row">
            <div class="rank-num ${idx === 0 ? 'top1' : idx === 1 ? 'top2' : idx === 2 ? 'top3' : ''}">${idx + 1}</div>
            ${PortraitKit.renderPortraitHtml(leader, 'xs')}
            <div class="officer-info">
              <div class="officer-name-line">
                <span class="flag-dot" style="background:${f.color}"></span>
                <strong>${f.name}${f.id === state.playerFaction ? '（你）' : ''}</strong>
                <span style="margin-left:auto;font-size:12.5px;color:#a82820;font-weight:700;">國力 ${f.score.toLocaleString()}</span>
              </div>
              <div class="officer-stats-line">
                <span>🏯 ${f.cities} 城</span><span>⚔️ ${f.officers} 將</span><span>🛡️ ${f.troops.toLocaleString()} 兵</span><span>👑 名聲 ${f.reputation}</span>
              </div>
              <div class="metric-mini-bar"><div class="mm-fill mm-comm" style="width:${Math.round((f.score / maxScore) * 100)}%"></div></div>
            </div>
          </div>
        `;
      }).join('');
    } else {
      const list = activeSub === 'war' ? rk.topWar : activeSub === 'int' ? rk.topInt : rk.topMerit;
      const metricLabel = activeSub === 'war' ? '武力' : activeSub === 'int' ? '智力' : '戰功';
      body.innerHTML = list.map((o, idx) => {
        const val = activeSub === 'war' ? o.eff.war : activeSub === 'int' ? o.eff.int : (o.merit || 0);
        return `
          <div class="officer-row clickable" data-rk-oid="${o.id}">
            <div class="rank-num ${idx === 0 ? 'top1' : idx === 1 ? 'top2' : idx === 2 ? 'top3' : ''}">${idx + 1}</div>
            ${PortraitKit.renderPortraitHtml(o, 'xs')}
            <div class="officer-info">
              <div class="officer-name-line">
                ${o.rank.id !== 'none' ? `<span class="rank-pill">${o.rank.name}</span>` : ''}
                <strong>${o.name}</strong>
                <span class="skill-pill">${GameData.SKILLS[o.skill].name}</span>
                <span style="margin-left:auto;font-size:14px;color:#a82820;font-weight:700;">${metricLabel} ${val}</span>
              </div>
              <div class="officer-stats-line">
                <span>所屬：${o.factionName}</span>
                <span>統${o.eff.lea} 武${o.eff.war} 智${o.eff.int}</span>
              </div>
            </div>
          </div>
        `;
      }).join('');

      body.querySelectorAll('[data-rk-oid]').forEach(el => {
        el.addEventListener('click', () => {
          SoundFX.click();
          openOfficerBioModal(el.dataset.rkOid);
        });
      });
    }

    document.querySelectorAll('[data-rsub]').forEach(btn => {
      btn.addEventListener('click', () => {
        SoundFX.click();
        openRankingsModal(btn.dataset.rsub);
      });
    });
  }

  // ==================== 綁定全畫面事件 ====================
  // ==================== 君主目標任務與獎勵視窗 ====================
  function openQuestsModal() {
    const { list, readyCount } = GameEngine.getQuestsStatus(state);
    const claimedCnt = list.filter(x => x.isClaimed).length;
    const html = `
      <div class="info-notice" style="margin-bottom:10px;">
        完成君主霸業目標就能免費領取大量金錢、糧草、精兵與名器寶物！
        （已完成 <strong>${claimedCnt} / ${list.length}</strong> 項${readyCount > 0 ? `・<strong style="color:#a82820;">目前有 ${readyCount} 項可領獎！</strong>` : ''}）
      </div>
      <div class="quest-list">
        ${list.map(q => {
          const pct = Math.min(100, Math.round((q.cur / Math.max(1, q.target)) * 100));
          return `
            <div class="quest-card ${q.canClaim ? 'ready' : q.isClaimed ? 'done' : ''}">
              <div class="quest-card-info">
                <div class="quest-card-title">${q.icon} ${q.title} <span class="quest-prog-text">${q.cur} / ${q.target}</span></div>
                <div class="quest-card-desc">${q.desc}</div>
                <div class="quest-reward-line">🎁 獎勵：<strong>${q.rewardText}</strong></div>
                <div class="quest-bar-track"><div class="quest-bar-fill" style="width:${pct}%"></div></div>
              </div>
              <button type="button" class="${q.canClaim ? 'btn-primary quest-claim-btn' : 'btn-outline quest-claim-btn'}" data-claim-q="${q.id}" ${q.canClaim ? '' : 'disabled'}>
                ${q.isClaimed ? '✓ 已領取' : q.canClaim ? '🎁 領取獎勵' : '進行中'}
              </button>
            </div>
          `;
        }).join('')}
      </div>
    `;
    openModal('🎯 君主霸業目標', html, [{ text: '關閉', cls: 'btn-secondary', onClick: closeModal }], { wide: true });

    document.querySelectorAll('[data-claim-q]').forEach(btn => {
      btn.addEventListener('click', () => {
        const res = GameEngine.claimQuestReward(state, btn.dataset.claimQ);
        if (res.ok) SoundFX.recruit();
        showToast(res.msg, 4500);
        renderAll();
        openQuestsModal();
      });
    });
  }

  // ==================== 稱帝建國與自訂國號視窗 ====================
  function openEmperorModal() {
    const chk = GameEngine.canProclaimEmperor(state);
    if (chk.already) {
      const imp = state.imperial;
      const html = `
        <div class="emperor-crowned-box">
          <div style="font-size:38px;margin-bottom:6px;">👑</div>
          <h3 style="color:#8a4a06;margin:0 0 6px;">大業已成・【${imp.dynastyName}】帝國</h3>
          <p style="margin:0 0 10px;color:#5a4632;">年號：<strong>${imp.eraName}</strong>（於 ${imp.startYear}年${imp.startMonth}月 登基稱帝）</p>
          <div class="info-notice" style="text-align:left;">
            <strong>✨ 皇帝天命永久加成生效中：</strong><br/>
            ・全國所有城池每月稅金與糧食收成 <strong>+15%</strong><br/>
            ・登庸招攬名將、外交結盟與勸降成功率 <strong>+10%</strong>
          </div>
        </div>
      `;
      openModal(`👑 ${imp.dynastyName}皇朝`, html, [{ text: '威儀天下！', cls: 'btn-primary', onClick: closeModal }]);
      return;
    }

    const presets = GameData.DYNASTY_PRESETS || [];
    const html = `
      <div class="emperor-banner">
        <div style="font-size:32px;">👑</div>
        <div>
          <strong>築壇祭天・登基稱帝建國！</strong>
          <div style="font-size:14px;color:#5a4632;margin-top:2px;">
            擁有 <strong>${chk.reqCities} 座城池</strong>（目前 ${chk.cities}/${chk.reqCities}）且名聲達 <strong>${chk.reqRep}</strong>（目前 ${chk.rep}/${chk.reqRep}）即可稱帝改國號！
          </div>
        </div>
      </div>

      <div class="info-notice" style="margin-bottom:12px;">
        <strong>✨ 稱帝建國豪華加成：</strong><br/>
        1. 立刻自訂專屬<strong>國號</strong>與<strong>年號</strong>，名留青史！<br/>
        2. 舉國歡騰：每座自家城池立刻獲賜 <strong>+400 金、+800 糧、士氣 +20</strong>，名聲 +30！<br/>
        3. 永久天命：全國稅糧收入永久 <strong>+15%</strong>、招攬與外交成功率 <strong>+10%</strong>！
      </div>

      <div class="form-group">
        <label>快速挑選經典國號：</label>
        <div class="dynasty-preset-grid">
          ${presets.map(p => `
            <button type="button" class="dynasty-pill" data-dyn="${p.name}" data-era="${p.era}">${p.name}（${p.era}）</button>
          `).join('')}
        </div>
      </div>

      <div class="stat-slider-grid">
        <div class="form-group" style="margin:0;">
          <label>自訂國號（最多 4 字）</label>
          <input type="text" id="emp-dynasty" class="form-input" maxlength="4" value="大漢" placeholder="例如：大明、大唐" />
        </div>
        <div class="form-group" style="margin:0;">
          <label>自訂年號（最多 4 字）</label>
          <input type="text" id="emp-era" class="form-input" maxlength="4" value="興漢" placeholder="例如：洪武、貞觀" />
        </div>
      </div>
    `;

    openModal('👑 稱帝建國大典', html, [
      { text: '再等等', cls: 'btn-outline', onClick: closeModal },
      {
        text: chk.eligible ? '👑 築壇登基稱帝！' : `尚未達標（需 ${chk.reqCities}城 / 名聲${chk.reqRep}）`,
        cls: 'btn-primary',
        disabled: !chk.eligible,
        onClick: () => {
          const dyn = document.getElementById('emp-dynasty').value;
          const era = document.getElementById('emp-era').value;
          const res = GameEngine.proclaimEmperor(state, dyn, era);
          if (res.ok) SoundFX.victory();
          showToast(res.msg, 5500);
          closeModal();
          renderAll();
          if (state.status === 'victory') openEndingModal();
        }
      }
    ]);

    document.querySelectorAll('.dynasty-pill').forEach(btn => {
      btn.addEventListener('click', () => {
        SoundFX.click();
        document.getElementById('emp-dynasty').value = btn.dataset.dyn;
        document.getElementById('emp-era').value = btn.dataset.era;
        document.querySelectorAll('.dynasty-pill').forEach(x => x.classList.remove('selected'));
        btn.classList.add('selected');
      });
    });
  }

  function bindEvents() {
    document.getElementById('btn-new-game').addEventListener('click', () => {
      SoundFX.click();
      renderSetupScreen();
      showScreen('setup-screen');
    });

    document.getElementById('btn-continue-auto').addEventListener('click', () => {
      const loaded = GameEngine.loadAutoSave();
      if (loaded) {
        SoundFX.recruit();
        startGame(loaded, false);
        showToast('歡迎回來！已載入上次自動存檔。');
      }
    });

    document.getElementById('btn-open-load-title').addEventListener('click', () => {
      SoundFX.click();
      openSaveLoadModal(true);
    });

    document.getElementById('btn-open-custom-title').addEventListener('click', () => {
      SoundFX.click();
      openCustomOfficerModal();
    });

    document.getElementById('btn-setup-back').addEventListener('click', () => {
      SoundFX.click();
      refreshTitleScreen();
      showScreen('title-screen');
    });

    document.getElementById('btn-setup-custom').addEventListener('click', () => {
      SoundFX.click();
      openCustomOfficerModal(renderSetupScreen);
    });

    document.querySelectorAll('#difficulty-list .diff-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        SoundFX.click();
        setupDifficulty = btn.dataset.diff;
        renderSetupScreen();
      });
    });

    document.querySelectorAll('#lifespan-list .diff-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        SoundFX.click();
        setupLifespan = btn.dataset.life === 'on';
        renderSetupScreen();
      });
    });
    document.querySelectorAll('#support-list .diff-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        SoundFX.click();
        setupSupport = btn.dataset.support === 'on';
        renderSetupScreen();
      });
    });

    document.getElementById('btn-launch-game').addEventListener('click', () => {
      SoundFX.drum();
      const newState = GameEngine.createNewGame(setupScenarioId, setupFactionId, setupDifficulty, customOfficerCfg, { lifespan: setupLifespan, support: setupSupport });
      GameEngine.autoSave(newState);
      startGame(newState, true);
    });

    // 主畫面頂部按鈕
    document.getElementById('btn-auto-domestic-all').addEventListener('click', () => {
      const res = GameEngine.autoDomesticAll(state, state.playerFaction);
      if (res.total > 0) SoundFX.domestic();
      else SoundFX.click();
      showToast(res.msg, 3800);
      renderAll();
    });

    document.getElementById('btn-more-menu').addEventListener('click', () => { SoundFX.click(); openMoreMenu(); });
    document.getElementById('btn-more-close').addEventListener('click', () => { SoundFX.click(); closeMoreMenu(); });
    document.getElementById('more-menu-panel').addEventListener('click', (e) => {
      if (e.target.id === 'more-menu-panel') closeMoreMenu();
    });
    document.querySelectorAll('#more-menu-panel .more-item').forEach(btn => {
      if (!btn.classList.contains('more-keep-open')) btn.addEventListener('click', closeMoreMenu);
    });

    document.getElementById('btn-top-grain-trade').addEventListener('click', () => {
      SoundFX.click();
      openGrainTradeModal(state.cities[selectedCityId]);
    });
    document.getElementById('btn-advisor').addEventListener('click', () => { SoundFX.click(); openAdvisorModal(); });
    document.getElementById('btn-prison').addEventListener('click', () => { SoundFX.click(); openPrisonModal(); });
    document.getElementById('btn-merchant').addEventListener('click', () => { SoundFX.click(); openMerchantModal(); });
    document.getElementById('btn-tournament').addEventListener('click', () => { SoundFX.click(); openTournamentModal(); });
    document.getElementById('btn-quests').addEventListener('click', () => { SoundFX.click(); openQuestsModal(); });
    document.getElementById('btn-emperor').addEventListener('click', () => { SoundFX.click(); openEmperorModal(); });

    document.getElementById('btn-treasury').addEventListener('click', () => { SoundFX.click(); openTreasuryModal(); });
    document.getElementById('btn-rankings').addEventListener('click', () => { SoundFX.click(); openRankingsModal('factions'); });
    document.getElementById('btn-diplomacy').addEventListener('click', () => { SoundFX.click(); openDiplomacyModal(); });
    document.getElementById('btn-corps').addEventListener('click', () => { SoundFX.click(); openCorpsModal(); });
    document.getElementById('btn-achievements').addEventListener('click', () => { SoundFX.click(); openAchievementsModal(); });
    document.getElementById('btn-achievements-title').addEventListener('click', () => { SoundFX.click(); openAchievementsModal(); });
    document.getElementById('btn-encyclopedia').addEventListener('click', () => { SoundFX.click(); openEncyclopediaModal(); });
    document.getElementById('btn-chronicle').addEventListener('click', () => { SoundFX.click(); openChronicleModal(); });
    document.getElementById('btn-save-load').addEventListener('click', () => { SoundFX.click(); openSaveLoadModal(false); });
    document.getElementById('btn-help').addEventListener('click', () => { SoundFX.click(); openOnboardingGuide(0); });

    document.getElementById('btn-bgm').addEventListener('click', () => {
      const on = SoundFX.toggleBgm();
      updateMuteButton();
      showToast(on ? '🎵 已開啟古風背景配樂！' : '🎵 已關閉背景配樂（保留點擊與戰鬥音效）。');
    });

    document.getElementById('btn-mute').addEventListener('click', () => {
      SoundFX.toggleMute();
      updateMuteButton();
    });

    document.getElementById('btn-return-title').addEventListener('click', () => {
      SoundFX.click();
      GameEngine.autoSave(state);
      refreshTitleScreen();
      showScreen('title-screen');
    });

    document.getElementById('btn-end-turn').addEventListener('click', handleEndTurn);

    // 城池面板分頁與委任（手機版直接跳出寬敞操作大視窗！）
    document.querySelectorAll('.panel-tabs .tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        SoundFX.click();
        currentTab = btn.dataset.tab;
        renderSidePanel();
        if (window.innerWidth <= 860) {
          openCategorySheet(currentTab);
        }
      });
    });

    document.getElementById('btn-city-grain-trade').addEventListener('click', () => {
      SoundFX.click();
      openGrainTradeModal(state.cities[selectedCityId]);
    });

    document.getElementById('metric-food-box').addEventListener('click', () => {
      const c = state && state.cities[selectedCityId];
      if (!c || c.owner !== state.playerFaction) return;
      SoundFX.click();
      openGrainTradeModal(c);
    });

    document.getElementById('btn-open-governor').addEventListener('click', () => {
      SoundFX.click();
      openGovernorModal(selectedCityId);
    });

    document.getElementById('btn-city-auto-domestic').addEventListener('click', () => {
      const res = GameEngine.autoDomesticCity(state, selectedCityId);
      if (res.count > 0) SoundFX.domestic();
      else SoundFX.click();
      showToast(res.summary);
      renderAll();
    });

    // 地圖縮放、全覽、展開大圖與自家城池快速切換
    document.getElementById('btn-map-zoom-in').addEventListener('click', () => {
      SoundFX.click();
      MapView.zoomBy(1.28);
    });
    document.getElementById('btn-map-zoom-out').addEventListener('click', () => {
      SoundFX.click();
      MapView.zoomBy(0.78);
    });
    document.getElementById('btn-map-fit').addEventListener('click', () => {
      SoundFX.click();
      MapView.resetFit();
    });
    document.getElementById('btn-map-expand').addEventListener('click', () => {
      SoundFX.click();
      const gm = document.getElementById('game-main');
      const expanded = gm.classList.toggle('map-expanded');
      document.getElementById('btn-map-expand').textContent = expanded ? '↕收起' : '↕大圖';
    });

    function cycleMyCity(delta) {
      const mine = GameEngine.getFactionCities(state, state.playerFaction);
      if (mine.length === 0) return;
      const idx = mine.findIndex(c => c.id === selectedCityId);
      const next = mine[(idx + delta + mine.length) % mine.length];
      SoundFX.click();
      selectedCityId = next.id;
      MapView.focusCity(next);
      renderAll();
    }
    document.getElementById('btn-prev-city').addEventListener('click', () => cycleMyCity(-1));
    document.getElementById('btn-next-city').addEventListener('click', () => cycleMyCity(1));

    // 通用彈窗關閉
    document.getElementById('modal-close').addEventListener('click', () => {
      SoundFX.click();
      closeModal();
    });

    // 戰場指令與單挑招式按鈕
    document.getElementById('btn-battle-auto').addEventListener('click', toggleAutoBattle);
    document.getElementById('btn-battle-fast').addEventListener('click', handleQuickResolveBattle);
    document.getElementById('btn-battle-reinforce').addEventListener('click', handleDefenseReinforce);
    document.querySelectorAll('#battle-commands .cmd-btn').forEach(btn => {
      btn.addEventListener('click', () => handleBattleCommand(btn.dataset.cmd));
    });
    document.querySelectorAll('#duel-moves .duel-btn').forEach(btn => {
      btn.addEventListener('click', () => handleDuelMove(btn.dataset.move));
    });
  }

  // 初始化
  document.addEventListener('DOMContentLoaded', () => {
    bindEvents();
    refreshTitleScreen();
    updateMuteButton();
  });
})();
