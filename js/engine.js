/* ==========================================================================
   三國志：群雄霸業 — 核心遊戲引擎
   負責：開局初始化、內政委任、人事登庸、計謀外交、戰場對決、單挑、電腦 AI、存讀檔
   ========================================================================== */

window.GameEngine = (function () {
  const SAVE_AUTO_KEY = 'tk_autosave_v1';
  const SAVE_SLOT_PREFIX = 'tk_slot_v1_';
  const CUSTOM_KEY = 'tk_custom_officer_v1';

  const DIFF_CONFIG = {
    // attackMargin：電腦兵力需達目標幾倍才出兵（城防高再加 0.2）；playerMargin：攻打玩家城池時的倍率；graceTurns：開局幾個月內不攻打玩家
    // maxAttacks：每月最多出兵次數；coalition：是否會聯合抗衡玩家；aiPlotRate：電腦對玩家施計／挖角的頻率
    easy:   { label: '簡單', playerResMul: 1.35, aiResMul: 0.85, aiAggression: 0.30, playerDmgMul: 1.12, attackMargin: 1.30, playerMargin: 1.55, graceTurns: 6, maxAttacks: 1, coalition: false, aiPlotRate: 0.035 },
    normal: { label: '普通', playerResMul: 1.0,  aiResMul: 1.0,  aiAggression: 0.45, playerDmgMul: 1.0,  attackMargin: 1.20, playerMargin: 1.25, graceTurns: 3, maxAttacks: 1, coalition: true,  aiPlotRate: 0.09 },
    hard:   { label: '困難', playerResMul: 0.90, aiResMul: 1.22, aiAggression: 0.62, playerDmgMul: 0.95, attackMargin: 1.10, playerMargin: 1.12, graceTurns: 0, maxAttacks: 1, coalition: true,  aiPlotRate: 0.16 }
  };

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function getSeasonInfo(month) {
    if (month >= 3 && month <= 5)  return { name: '春', cls: 'season-spring' };
    if (month >= 6 && month <= 8)  return { name: '夏', cls: 'season-summer' };
    if (month >= 9 && month <= 11) return { name: '秋', cls: 'season-autumn' };
    return { name: '冬', cls: 'season-winter' };
  }

  // ==================== 自創武將讀寫 ====================
  function getSavedCustomOfficer() {
    try {
      const raw = localStorage.getItem(CUSTOM_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function saveCustomOfficer(cfg) {
    try {
      if (!cfg) localStorage.removeItem(CUSTOM_KEY);
      else localStorage.setItem(CUSTOM_KEY, JSON.stringify(cfg));
    } catch (e) {}
  }

  // ==================== 建立新遊戲狀態 ====================
  function createNewGame(scenarioId, playerFactionId, difficulty, customCfg, gameOpts = {}) {
    const scenario = GameData.SCENARIOS.find(s => s.id === scenarioId) || GameData.SCENARIOS[0];
    const diff = DIFF_CONFIG[difficulty] || DIFF_CONFIG.normal;

    const factions = {};
    scenario.factions.forEach(fid => {
      const meta = GameData.FACTIONS_META[fid];
      factions[fid] = {
        id: fid,
        name: meta.name,
        leaderId: meta.leaderId,
        color: meta.color,
        reputation: 55
      };
    });

    // 建立 20 座城池狀態
    const cities = {};
    GameData.CITIES.forEach(meta => {
      const owner = scenario.cityOwners[meta.id];
      const isPlayerOwner = owner === playerFactionId;
      const tierMul = meta.tier === '大城' ? 1.35 : meta.tier === '中城' ? 1.0 : 0.78;
      const baseTroops = Math.round(3800 * tierMul);
      const baseGold = Math.round(1100 * tierMul);
      const baseFood = Math.round(2800 * tierMul);
      cities[meta.id] = {
        ...meta,
        owner,
        gold: baseGold,
        food: baseFood,
        troops: baseTroops,
        morale: 78,
        agri: Math.round(62 * tierMul),
        comm: Math.round(60 * tierMul),
        defense: Math.round(58 * tierMul),
        delegated: false,
        governorId: null,
        policy: 'manual', // manual | domestic | military | balanced
        buildings: []
      };
    });

    // 建立 66 位名將狀態
    const officers = {};
    GameData.OFFICERS.forEach(o => {
      officers[o.id] = {
        ...o,
        factionId: null,
        cityId: null,
        loyalty: 88,
        acted: false,
        merit: 0
      };
    });

    Object.entries(scenario.officersAssign).forEach(([cityId, ids]) => {
      const owner = cities[cityId].owner;
      ids.forEach(oid => {
        if (officers[oid]) {
          officers[oid].factionId = owner;
          officers[oid].cityId = cityId;
          officers[oid].loyalty = factions[owner]?.leaderId === oid ? 100 : randInt(82, 96);
        }
      });
    });

    Object.entries(scenario.freeOfficers || {}).forEach(([cityId, ids]) => {
      ids.forEach(oid => {
        if (officers[oid] && !officers[oid].factionId) {
          officers[oid].factionId = null;
          officers[oid].cityId = cityId;
          officers[oid].loyalty = 75;
        }
      });
    });

    // 自動配置 120 位擴充三國名將到各劇本（依歷史歸屬與在野比例自然分布全九州！）
    function resolveScenarioFaction(factionsMap, homeFaction) {
      if (!homeFaction) return null;
      if (factionsMap[homeFaction]) return homeFaction;
      if (homeFaction === 'caocao' && factionsMap.caopi) return 'caopi';
      if (homeFaction === 'sunce' && factionsMap.sunquan) return 'sunquan';
      if (homeFaction === 'sunquan' && factionsMap.sunce) return 'sunce';
      return null;
    }

    const allCityIds = Object.keys(cities);
    let extraIdx = 0;
    Object.values(officers).forEach(off => {
      if (off.cityId) return;
      extraIdx++;
      const targetFaction = resolveScenarioFaction(factions, off.homeFaction);
      const preferredCity = off.homeCity && cities[off.homeCity] ? off.homeCity : allCityIds[extraIdx % allCityIds.length];

      // 若該勢力在本劇本存在，約 7 成歸入該勢力城池，3 成流落民間當在野名將（增添探索樂趣）
      if (targetFaction && (extraIdx % 10 < 7)) {
        const facCities = Object.values(cities).filter(c => c.owner === targetFaction);
        const homeOwned = cities[preferredCity] && cities[preferredCity].owner === targetFaction;
        const chosenCity = homeOwned ? preferredCity : (facCities.length > 0 ? facCities[extraIdx % facCities.length].id : preferredCity);
        off.factionId = targetFaction;
        off.cityId = chosenCity;
        off.loyalty = randInt(82, 95);
      } else {
        off.factionId = null;
        off.cityId = preferredCity;
        off.loyalty = 76;
      }
    });

    // 處理自創武將／自創勢力
    let finalPlayerFaction = playerFactionId;
    if (customCfg && customCfg.enabled) {
      const cOff = {
        id: 'custom_hero',
        name: customCfg.name || '無名豪傑',
        lea: customCfg.lea,
        war: customCfg.war,
        int: customCfg.int,
        pol: customCfg.pol,
        cha: customCfg.cha,
        troop: customCfg.troop || 'cavalry',
        skill: customCfg.skill || 'shenjiang',
        bio: '橫空出世的亂世奇傑，志在平定九州、一統天下！',
        factionId: null,
        cityId: null,
        loyalty: 100,
        acted: false,
        merit: 0
      };
      officers[cOff.id] = cOff;

      if (customCfg.mode === 'new_faction') {
        const fid = 'custom_faction';
        const startCityId = customCfg.startCityId && cities[customCfg.startCityId] ? customCfg.startCityId : 'shouchun';
        factions[fid] = {
          id: fid,
          name: customCfg.factionName || `${cOff.name}軍`,
          leaderId: cOff.id,
          color: customCfg.color || '#a82820',
          reputation: 65
        };
        // 把該城原有駐將安全轉移到原勢力的其他城池，避免原勢力空虛
        const oldOwner = cities[startCityId].owner;
        const fallbackCity = Object.values(cities).find(c => c.owner === oldOwner && c.id !== startCityId);
        Object.values(officers).forEach(o => {
          if (o.cityId === startCityId && o.factionId === oldOwner) {
            if (fallbackCity) o.cityId = fallbackCity.id;
            else o.factionId = null;
          }
        });
        cities[startCityId].owner = fid;
        cities[startCityId].troops = 5600;
        cities[startCityId].gold = 1800;
        cities[startCityId].food = 4200;
        cities[startCityId].morale = 86;

        cOff.factionId = fid;
        cOff.cityId = startCityId;

        // 貼心贈送兩名忠誠副手，開局即可順暢分派內政與出征
        officers.custom_aide1 = {
          id: 'custom_aide1', name: '凌風', lea: 78, war: 86, int: 56, pol: 52, cha: 74,
          troop: 'infantry', skill: 'huchi', bio: '忠心耿耿的猛將副手，願隨主公征戰天下。',
          factionId: fid, cityId: startCityId, loyalty: 100, acted: false, merit: 0
        };
        officers.custom_aide2 = {
          id: 'custom_aide2', name: '蘇墨', lea: 64, war: 45, int: 85, pol: 86, cha: 84,
          troop: 'archer', skill: 'renzheng', bio: '能言善道的開國幕僚，擅長內政與外交。',
          factionId: fid, cityId: startCityId, loyalty: 100, acted: false, merit: 0
        };

        finalPlayerFaction = fid;
      } else {
        // 加入所選現有勢力
        const cap = Object.values(cities).find(c => c.owner === playerFactionId);
        if (cap) {
          cOff.factionId = playerFactionId;
          cOff.cityId = cap.id;
        }
      }
    }

    // 套用難度資源倍率
    Object.values(cities).forEach(c => {
      const mul = c.owner === finalPlayerFaction ? diff.playerResMul : diff.aiResMul;
      c.gold = Math.round(c.gold * mul);
      c.food = Math.round(c.food * mul);
      c.troops = Math.round(c.troops * mul);
    });

    // 初始同盟
    const alliances = [];
    (scenario.alliances || []).forEach(([a, b, turns]) => {
      if (factions[a] && factions[b]) {
        alliances.push({ a, b, turns });
      }
    });

    const state = {
      scenarioId: scenario.id,
      scenarioName: scenario.name,
      difficulty,
      year: scenario.year,
      month: scenario.month,
      startYear: scenario.year,
      turn: 1,
      playerFaction: finalPlayerFaction,
      factions,
      cities,
      officers,
      activePacks: [],
      treasures: initTreasuresState(officers),
      bonds: JSON.parse(JSON.stringify(GameData.INITIAL_BONDS || [])),
      marketSeed: randInt(0, 100),
      alliances,
      triggeredEvents: [],
      chronicle: [
        { date: `${scenario.year}年${scenario.month}月`, text: `【群雄並起】${factions[finalPlayerFaction].name} 整軍經武，正式踏上統一天下之路！` }
      ],
      stats: {
        battlesWon: 0,
        battlesLost: 0,
        duelsWon: 0,
        citiesCaptured: 0
      },
      status: 'playing' // playing | victory | defeat
    };

    // 套用玩家勾選的「歷代・明清・民國名將包／單獨挑選名將」（不需啟用自創武將也可單獨啟用！）
    const selectedPackOffIds = getSelectedPackOfficerIds(customCfg);
    if (selectedPackOffIds.length > 0) {
      const deployMode = (customCfg && customCfg.packDeployMode) || 'free';
      applyPackOfficersToState(state, selectedPackOffIds, deployMode);
    }

    // 武將壽命（開局可關閉）
    if (gameOpts.lifespan === false) {
      state.lifespanOn = false;
    } else {
      initLifespanForNewGame(state);
    }
    // 民心（開局可關閉）
    state.supportOn = gameOpts.support !== false;
    ensureSupportState(state);
    ensureRecapState(state);

    return state;
  }

  // 取得全部名將包武將清單
  function getAllPackOfficers() {
    const out = [];
    (GameData.OFFICER_PACKS || []).forEach(pk => {
      pk.officers.forEach(o => out.push(o));
    });
    return out;
  }

  // 解析玩家設定中已勾選的名將包武將 ID 清單（同時向下相容舊版整包 enabledPacks 設定！）
  function getSelectedPackOfficerIds(customCfg) {
    if (!customCfg) return [];
    const validIds = new Set(getAllPackOfficers().map(o => o.id));
    if (Array.isArray(customCfg.selectedPackOfficers)) {
      const seen = new Set();
      return customCfg.selectedPackOfficers.filter(id => {
        if (!validIds.has(id) || seen.has(id)) return false;
        seen.add(id);
        return true;
      });
    }
    if (Array.isArray(customCfg.enabledPacks) && customCfg.enabledPacks.length > 0) {
      const ids = [];
      const seen = new Set();
      customCfg.enabledPacks.forEach(pid => {
        const pk = (GameData.OFFICER_PACKS || []).find(p => p.id === pid);
        if (!pk) return;
        pk.officers.forEach(o => {
          if (!seen.has(o.id)) {
            seen.add(o.id);
            ids.push(o.id);
          }
        });
      });
      return ids;
    }
    return [];
  }

  // 將指定的歷代／明清／民國名將（支援整包或單獨挑選多位武將！）加入遊戲中
  function applyPackOfficersToState(state, officerIds, deployMode = 'free', label = null) {
    if (!Array.isArray(officerIds) || officerIds.length === 0) {
      return { ok: false, msg: '請先勾選要加入的名將。', added: 0 };
    }
    if (!Array.isArray(state.activePacks)) state.activePacks = [];

    const allPackMap = {};
    (GameData.OFFICER_PACKS || []).forEach(pk => {
      pk.officers.forEach(o => { allPackMap[o.id] = o; });
    });

    const allCities = Object.values(state.cities);
    const playerCities = allCities.filter(c => c.owner === state.playerFaction);
    const aliveFactionIds = [...new Set(allCities.map(c => c.owner).filter(Boolean))];
    const addedOfficers = [];

    officerIds.forEach((oid, idx) => {
      const meta = allPackMap[oid];
      if (!meta || state.officers[meta.id]) return;

      let factionId = null;
      let cityId = allCities[idx % allCities.length]?.id || null;
      let loyalty = 82;

      if (deployMode === 'player' && playerCities.length > 0) {
        factionId = state.playerFaction;
        cityId = playerCities[idx % playerCities.length].id;
        loyalty = 95;
      } else if (deployMode === 'random' && aliveFactionIds.length > 0) {
        const fid = aliveFactionIds[(idx + randInt(0, aliveFactionIds.length - 1)) % aliveFactionIds.length];
        const fCities = allCities.filter(c => c.owner === fid);
        factionId = fid;
        cityId = fCities[idx % fCities.length]?.id || cityId;
        loyalty = randInt(84, 94);
      } else {
        // free：均勻分散到 20 座名城成為在野名將
        const shuffledIdx = (idx * 7 + randInt(0, allCities.length - 1)) % allCities.length;
        factionId = null;
        cityId = allCities[shuffledIdx]?.id || cityId;
        loyalty = 78;
      }

      state.officers[meta.id] = {
        ...meta,
        factionId,
        cityId,
        loyalty,
        acted: false,
        merit: 0
      };
      addedOfficers.push(meta);
    });

    // 若某名將包全部武將皆已入局，自動標記至 activePacks
    (GameData.OFFICER_PACKS || []).forEach(pk => {
      if (pk.officers.every(o => !!state.officers[o.id]) && !state.activePacks.includes(pk.id)) {
        state.activePacks.push(pk.id);
      }
    });

    const added = addedOfficers.length;
    if (added === 0) {
      return { ok: false, msg: '所選名將都已經在本局中了！', added: 0 };
    }

    // 同步對應的歷代專屬神兵名器（若尚未被他人持有，直接配給原主人！）
    const tr = ensureTreasures(state);
    (GameData.TREASURES || []).forEach(t => {
      if (t.initOwner && state.officers[t.initOwner] && tr[t.id] && !tr[t.id].holderId && !tr[t.id].ownerFaction) {
        tr[t.id].holderId = t.initOwner;
        tr[t.id].ownerFaction = state.officers[t.initOwner].factionId;
      }
    });

    const modeDesc = deployMode === 'player' ? '直接投效我方麾下' : deployMode === 'random' ? '隨機加入天下各方勢力' : '隱居九州各地待君招攬';
    const names = addedOfficers.slice(0, 4).map(o => o.name).join('、') + (added > 4 ? '等' : '');
    const eraTags = [...new Set(addedOfficers.map(o => o.eraTag).filter(Boolean))].join('・');
    const titleLabel = label || (eraTags ? `${eraTags}名將` : '歷代名將');
    addChronicle(state, `【名將降世】「${titleLabel}」${added} 位傳奇名將（${names}）${modeDesc}！`);
    return { ok: true, added, msg: `✨ 「${titleLabel}」${added} 位名將（${names}）已${modeDesc}！` };
  }

  // 將指定的歷代／明清／民國名將包整包加入遊戲中
  function applyOfficerPackToState(state, packId, deployMode = 'free') {
    const pack = (GameData.OFFICER_PACKS || []).find(p => p.id === packId);
    if (!pack) return { ok: false, msg: '找不到這個名將包。', added: 0 };
    const res = applyPackOfficersToState(state, pack.officers.map(o => o.id), deployMode, pack.name);
    if (!res.ok) return { ok: false, msg: `「${pack.name}」已經全部加入過本局了！`, added: 0 };
    return res;
  }

  // 讓舊存檔也能一鍵補齊 120 位新增的三國名將（總計 210 位正統三國武將！）
  function syncExpandedOfficersToState(state) {
    const allCities = Object.values(state.cities);
    if (allCities.length === 0) return { ok: false, msg: '找不到城池資料。', added: 0 };
    let added = 0;

    GameData.OFFICERS.forEach((meta, idx) => {
      if (state.officers[meta.id]) return;
      let targetFaction = null;
      if (meta.homeFaction) {
        if (state.factions[meta.homeFaction] && allCities.some(c => c.owner === meta.homeFaction)) targetFaction = meta.homeFaction;
        else if (meta.homeFaction === 'caocao' && state.factions.caopi && allCities.some(c => c.owner === 'caopi')) targetFaction = 'caopi';
        else if (meta.homeFaction === 'sunce' && state.factions.sunquan && allCities.some(c => c.owner === 'sunquan')) targetFaction = 'sunquan';
      }
      const prefCity = meta.homeCity && state.cities[meta.homeCity] ? meta.homeCity : allCities[idx % allCities.length].id;
      let factionId = null;
      let cityId = prefCity;
      if (targetFaction && (idx % 10 < 6)) {
        const fCities = allCities.filter(c => c.owner === targetFaction);
        factionId = targetFaction;
        cityId = (state.cities[prefCity]?.owner === targetFaction) ? prefCity : fCities[idx % fCities.length].id;
      }
      state.officers[meta.id] = {
        ...meta,
        factionId,
        cityId,
        loyalty: factionId ? randInt(82, 94) : 76,
        acted: false,
        merit: 0
      };
      added++;
    });

    if (added === 0) return { ok: false, msg: '本局已經包含全部 210 位三國名將了！', added: 0 };
    addChronicle(state, `【群賢畢至】九州新登場 ${added} 位三國名將，各方勢力與民間人才濟濟！`);
    return { ok: true, added, msg: `🎉 已為本局補齊 ${added} 位新增三國名將（全三國達 ${Object.keys(state.officers).length} 位）！` };
  }

  // ==================== 查詢工具函式 ====================
  function initTreasuresState(officers) {
    const map = {};
    (GameData.TREASURES || []).forEach(t => {
      const holder = t.initOwner && officers[t.initOwner] ? officers[t.initOwner] : null;
      map[t.id] = {
        id: t.id,
        holderId: holder ? holder.id : null,
        ownerFaction: holder ? holder.factionId : null
      };
    });
    return map;
  }

  function ensureTreasures(state) {
    if (!state.treasures) {
      state.treasures = initTreasuresState(state.officers);
    } else {
      // 補齊新版新增的歷代名器寶物（舊存檔也可直接尋獲或打造！）
      (GameData.TREASURES || []).forEach(t => {
        if (!state.treasures[t.id]) {
          const holder = t.initOwner && state.officers[t.initOwner] ? state.officers[t.initOwner] : null;
          state.treasures[t.id] = {
            id: t.id,
            holderId: holder ? holder.id : null,
            ownerFaction: holder ? holder.factionId : null
          };
        }
      });
    }
    return state.treasures;
  }

  function getOfficerTreasures(state, officerId) {
    const tr = ensureTreasures(state);
    return (GameData.TREASURES || []).filter(meta => tr[meta.id]?.holderId === officerId);
  }

  function getFactionTreasures(state, factionId) {
    const tr = ensureTreasures(state);
    return (GameData.TREASURES || []).map(meta => {
      const st = tr[meta.id];
      if (!st) return null;
      const holder = st.holderId ? state.officers[st.holderId] : null;
      const effOwner = holder ? holder.factionId : st.ownerFaction;
      if (effOwner !== factionId) return null;
      return { ...meta, holderId: holder ? holder.id : null, holderName: holder ? holder.name : null };
    }).filter(Boolean);
  }

  function getEffectiveStats(state, off) {
    if (!off) return { lea: 60, war: 60, int: 55, pol: 50, cha: 50, bonus: { lea: 0, war: 0, int: 0, pol: 0, cha: 0 }, items: [] };
    const items = state ? getOfficerTreasures(state, off.id) : [];
    const bonus = { lea: 0, war: 0, int: 0, pol: 0, cha: 0 };
    items.forEach(it => {
      Object.entries(it.bonuses || {}).forEach(([k, v]) => {
        if (k in bonus) bonus[k] += v;
      });
    });
    return {
      lea: Math.min(115, off.lea + bonus.lea),
      war: Math.min(115, off.war + bonus.war),
      int: Math.min(115, off.int + bonus.int),
      pol: Math.min(115, off.pol + bonus.pol),
      cha: Math.min(115, off.cha + bonus.cha),
      bonus,
      items
    };
  }

  function equipTreasure(state, treasureId, officerId) {
    const tr = ensureTreasures(state);
    const meta = (GameData.TREASURES || []).find(t => t.id === treasureId);
    const off = state.officers[officerId];
    if (!meta || !off || !tr[treasureId]) return { ok: false, msg: '找不到寶物或武將。' };

    // 同類別寶物若該武將已裝備，自動先卸下回國庫
    (GameData.TREASURES || []).forEach(other => {
      if (other.cat === meta.cat && tr[other.id]?.holderId === officerId) {
        tr[other.id].holderId = null;
        tr[other.id].ownerFaction = off.factionId;
      }
    });

    tr[treasureId].holderId = officerId;
    tr[treasureId].ownerFaction = off.factionId;
    off.loyalty = clamp(off.loyalty + 10, 0, 100);
    return { ok: true, msg: `已將【${meta.name}】賞賜並裝備予 ${off.name}（能力提升且忠誠 +10）！` };
  }

  function unequipTreasure(state, treasureId) {
    const tr = ensureTreasures(state);
    const meta = (GameData.TREASURES || []).find(t => t.id === treasureId);
    if (!meta || !tr[treasureId]) return { ok: false, msg: '找不到寶物。' };
    tr[treasureId].holderId = null;
    tr[treasureId].ownerFaction = state.playerFaction;
    return { ok: true, msg: `已將【${meta.name}】收回國庫寶庫中。` };
  }

  function formatTreasureBonusText(bonuses) {
    const map = { lea: '統', war: '武', int: '智', pol: '政', cha: '魅' };
    return Object.entries(bonuses || {}).map(([k, v]) => `${map[k]}+${v}`).join(' ');
  }

  // ==================== 城池建築設施、糧商貿易、官職冊封與結義聯姻 ====================
  function getCityBuildings(city) {
    if (!city) return [];
    if (!Array.isArray(city.buildings)) city.buildings = [];
    return city.buildings;
  }

  function getMaxBuildings(city) {
    if (!city) return 2;
    return city.tier === '大城' ? 4 : city.tier === '中城' ? 3 : 2;
  }

  function hasBuilding(city, bId) {
    return getCityBuildings(city).includes(bId);
  }

  function buildFacility(state, cityId, officerId, buildingId) {
    const city = state.cities[cityId];
    const off = state.officers[officerId];
    const bMeta = GameData.BUILDINGS[buildingId];
    if (!city || !off || !bMeta || off.acted) return { ok: false, msg: '武將無法行動或找不到設施。' };
    const list = getCityBuildings(city);
    if (list.includes(buildingId)) return { ok: false, msg: `${city.name} 已經建有【${bMeta.name}】了！` };
    if (list.length >= getMaxBuildings(city)) return { ok: false, msg: `${city.name}（${city.tier}）建築格已滿（最多 ${getMaxBuildings(city)} 座）。` };
    if (city.gold < bMeta.cost) return { ok: false, msg: `金錢不足（興建 ${bMeta.name} 需要 ${bMeta.cost} 金）。` };

    city.gold -= bMeta.cost;
    list.push(buildingId);
    off.acted = true;
    off.merit += 18;
    addChronicle(state, `【興建名構】${off.name} 在 ${city.name} 建成【${bMeta.icon}${bMeta.name}】！`);
    return { ok: true, msg: `落成大喜！${off.name} 在 ${city.name} 建成【${bMeta.icon}${bMeta.name}】（${bMeta.desc}）！` };
  }

  // 拆除特色設施：不耗武將行動，退回一半建造費，空出的格子可馬上改建
  function demolishFacility(state, cityId, buildingId) {
    const city = state.cities[cityId];
    const bMeta = GameData.BUILDINGS[buildingId];
    if (!city || !bMeta) return { ok: false, msg: '找不到這座設施。' };
    if (city.owner !== state.playerFaction) return { ok: false, msg: '只能拆除自己城池的設施。' };
    const list = getCityBuildings(city);
    const idx = list.indexOf(buildingId);
    if (idx < 0) return { ok: false, msg: `${city.name} 沒有【${bMeta.name}】。` };
    const refund = Math.floor(bMeta.cost / 2);
    list.splice(idx, 1);
    city.gold += refund;
    addChronicle(state, `【拆除設施】${city.name} 拆除了【${bMeta.icon}${bMeta.name}】，回收 ${refund} 金。`);
    return { ok: true, refund, msg: `已拆除 ${city.name} 的【${bMeta.icon}${bMeta.name}】，回收 ${refund} 金，空出一格可以改建其他設施。` };
  }

  // 動態糧商行情（依季節與月份波動，低買高賣！若有「大市場」享買更省、賣更賺優惠）
  function getGrainPrice(state, city) {
    const m = state.month || 1;
    let base = 52;
    let trend = '📊 本月行情平穩';
    if (m === 7 || m === 10) { base = 36; trend = '🌾 豐收低價！現在買糧最划算'; }
    else if (m === 8 || m === 11) { base = 44; trend = '🌾 糧價偏低，適合買進囤糧'; }
    else if (m === 12 || m <= 2) { base = 68; trend = '❄️ 冬天高價！現在賣糧最賺錢'; }
    else if (m === 3 || m === 4) { base = 60; trend = '🌱 春耕糧價偏高，適合賣糧換錢'; }
    const wave = (((state.turn || 1) * 7 + (state.marketSeed || 13)) % 9) - 4;
    let buyPrice = clamp(base + wave, 30, 78);       // 每 100 糧買價（金）
    let sellPrice = Math.max(24, Math.round(buyPrice * 0.88)); // 每 100 糧賣價（金）
    let hasMarketBonus = false;
    if (city && hasBuilding(city, 'market')) {
      hasMarketBonus = true;
      const buyDisc = Math.max(2, Math.round(buyPrice * 0.05));
      const sellBonus = Math.max(1, Math.round(sellPrice * 0.04));
      buyPrice = Math.max(26, buyPrice - buyDisc);
      sellPrice = Math.min(buyPrice - 1, sellPrice + sellBonus);
    }
    return { buyPrice, sellPrice, trend, hasMarketBonus };
  }

  function tradeGrain(state, cityId, action, foodAmount) {
    const city = state.cities[cityId];
    if (!city || city.owner !== state.playerFaction) return { ok: false, msg: '只能在自家城池買賣糧食。' };
    const { buyPrice, sellPrice } = getGrainPrice(state, city);
    const units = Math.floor((foodAmount || 0) / 100);
    if (units < 1) return { ok: false, msg: '每次最少需買賣 100 糧食。' };
    const exactFood = units * 100;

    if (action === 'buy') {
      const cost = units * buyPrice;
      if (city.gold < cost) return { ok: false, msg: `金錢不夠喔（買 ${exactFood.toLocaleString()} 糧需要 ${cost.toLocaleString()} 金）。` };
      city.gold -= cost;
      city.food += exactFood;
      if (!state.stats) state.stats = {};
      state.stats.grainTrades = (state.stats.grainTrades || 0) + 1;
      return { ok: true, msg: `買進成功！花了 ${cost.toLocaleString()} 金，買到 ${exactFood.toLocaleString()} 糧食！` };
    }
    if (action === 'sell') {
      if (city.food < exactFood) return { ok: false, msg: `糧食不夠喔（城裡目前只有 ${city.food.toLocaleString()} 糧）。` };
      const earn = units * sellPrice;
      city.food -= exactFood;
      city.gold += earn;
      if (!state.stats) state.stats = {};
      state.stats.grainTrades = (state.stats.grainTrades || 0) + 1;
      return { ok: true, msg: `賣出成功！賣掉 ${exactFood.toLocaleString()} 糧食，賺了 +${earn.toLocaleString()} 金！` };
    }
    return { ok: false, msg: '未知的買賣操作。' };
  }

  // ==================== 稱帝建國與改國號系統 ====================
  function canProclaimEmperor(state) {
    const pf = state.playerFaction;
    const myCities = getFactionCities(state, pf);
    const rep = state.factions[pf]?.reputation || 0;
    const reqCities = 8;
    const reqRep = 80;
    const already = !!state.imperial;
    return {
      already,
      eligible: !already && myCities.length >= reqCities && rep >= reqRep,
      cities: myCities.length,
      reqCities,
      rep,
      reqRep
    };
  }

  function proclaimEmperor(state, dynastyName, eraName) {
    const chk = canProclaimEmperor(state);
    if (chk.already) return { ok: false, msg: `你已經建立【${state.imperial.dynastyName}】登基稱帝了！` };
    if (!chk.eligible) {
      return { ok: false, msg: `稱帝條件尚未達成（需要擁有 ${chk.reqCities} 座城池且名聲達 ${chk.reqRep}；目前 ${chk.cities} 城、名聲 ${chk.rep}）。` };
    }
    const cleanDyn = (dynastyName || '').trim().slice(0, 4) || '大漢';
    const cleanEra = (eraName || '').trim().slice(0, 4) || '天統';
    const pf = state.playerFaction;
    const fac = state.factions[pf];
    const origName = fac.baseName || fac.name;
    fac.baseName = origName;
    fac.name = `${cleanDyn}（${origName}）`;
    fac.reputation = (fac.reputation || 50) + 30;

    state.imperial = {
      dynastyName: cleanDyn,
      eraName: cleanEra,
      startYear: state.year,
      startMonth: state.month,
      startTurn: state.turn
    };

    // 舉國歡騰：全體城池大賞與士氣大振！
    getFactionCities(state, pf).forEach(c => {
      c.gold += 400;
      c.food += 800;
      c.morale = Math.min(100, c.morale + 20);
    });

    addChronicle(state, `【登基稱帝】${origName} 順應天命築壇稱帝，建國號「${cleanDyn}」、改元「${cleanEra}」，四海歸心！`);
    checkEndState(state);
    return {
      ok: true,
      msg: `👑 萬歲萬歲萬萬歲！國號【${cleanDyn}】、年號【${cleanEra}】正式立國！全國稅糧收入永久 +15%、登庸外交成功率 +10%，全城獲賜 400 金與 800 糧！`
    };
  }

  // ==================== 君主目標任務與獎勵系統 ====================
  function getQuestsStatus(state) {
    const pf = state.playerFaction;
    const myCities = getFactionCities(state, pf);
    const myOffs = getFactionOfficers(state, pf);
    const claimed = new Set(state.claimedQuests || []);
    const tr = ensureTreasures(state);
    const stats = state.stats || {};

    const maxDev = myCities.reduce((m, c) => Math.max(m, c.agri || 0, c.comm || 0), 0);
    const builtTotal = myCities.reduce((s, c) => s + getCityBuildings(c).length, 0);
    const equippedCount = myOffs.reduce((s, o) => s + getOfficerTreasures(state, o.id).length, 0);

    const progressMap = {
      q_dev100:  maxDev,
      q_trade:   stats.grainTrades || 0,
      q_build:   builtTotal,
      q_battle1: stats.battlesWon || 0,
      q_duel1:   stats.duelsWon || 0,
      q_off20:   myOffs.length,
      q_equip2:  equippedCount,
      q_city5:   myCities.length,
      q_emperor: state.imperial ? 1 : 0,
      q_city10:  myCities.length
    };

    const list = (GameData.QUESTS || []).map(q => {
      const cur = Math.min(q.target, progressMap[q.id] || 0);
      const isClaimed = claimed.has(q.id);
      const canClaim = !isClaimed && cur >= q.target;
      return { ...q, cur, isClaimed, canClaim };
    });

    const readyCount = list.filter(x => x.canClaim).length;
    return { list, readyCount };
  }

  function claimQuestReward(state, questId) {
    const { list } = getQuestsStatus(state);
    const q = list.find(x => x.id === questId);
    if (!q) return { ok: false, msg: '找不到該目標任務。' };
    if (q.isClaimed) return { ok: false, msg: '這項獎勵已經領過囉！' };
    if (!q.canClaim) return { ok: false, msg: '目標還沒達成喔，繼續加油！' };

    if (!Array.isArray(state.claimedQuests)) state.claimedQuests = [];
    state.claimedQuests.push(questId);

    const pf = state.playerFaction;
    const cap = getCapital(state, pf);
    const rw = q.reward || {};
    const parts = [];

    if (cap && rw.gold) { cap.gold += rw.gold; parts.push(`+${rw.gold.toLocaleString()} 金`); }
    if (cap && rw.food) { cap.food += rw.food; parts.push(`+${rw.food.toLocaleString()} 糧`); }
    if (cap && rw.troops) { cap.troops += rw.troops; parts.push(`+${rw.troops.toLocaleString()} 精兵`); }
    if (rw.rep && state.factions[pf]) { state.factions[pf].reputation += rw.rep; parts.push(`名聲 +${rw.rep}`); }
    if (rw.moraleAll) {
      getFactionCities(state, pf).forEach(c => { c.morale = Math.min(100, c.morale + rw.moraleAll); });
      parts.push(`全城士氣 +${rw.moraleAll}`);
    }
    if (rw.treasure) {
      const tr = ensureTreasures(state);
      const pool = (GameData.TREASURES || []).filter(t => !tr[t.id]?.holderId && !tr[t.id]?.ownerFaction);
      if (pool.length > 0) {
        const picked = pool[Math.floor(Math.random() * pool.length)];
        tr[picked.id].ownerFaction = pf;
        parts.push(`獲得名器【${picked.icon}${picked.name}】入寶庫`);
      } else if (cap) {
        cap.gold += 800;
        parts.push('+800 金（寶庫折抵）');
      }
    }

    addChronicle(state, `【霸業目標】達成「${q.title}」，領取御賜獎賞：${parts.join('、')}！`);
    return { ok: true, msg: `🎁 領獎成功！【${q.title}】獲得：${parts.join('、')}！` };
  }

  // 官職冊封
  function getOfficerRank(off) {
    const rid = off?.rankId || 'none';
    return (GameData.RANKS || []).find(r => r.id === rid) || GameData.RANKS[0];
  }

  function grantRank(state, cityId, officerId, rankId) {
    const city = state.cities[cityId];
    const off = state.officers[officerId];
    const rank = (GameData.RANKS || []).find(r => r.id === rankId);
    if (!city || !off || !rank || off.factionId !== state.playerFaction) return { ok: false, msg: '無法冊封官職。' };
    if (off.rankId === rankId) return { ok: false, msg: `${off.name} 目前已擔任【${rank.name}】！` };
    if ((off.merit || 0) < rank.meritReq) return { ok: false, msg: `${off.name} 功勳不足（目前 ${off.merit || 0}，需要 ${rank.meritReq} 功勳；可多打仗或執行內政累積）。` };
    if (city.gold < rank.cost) return { ok: false, msg: `${city.name} 金錢不足（冊封需要 ${rank.cost} 金賞賜）。` };

    // 若為唯一官職（大將軍），先解除前任大將軍
    if (rank.unique) {
      getFactionOfficers(state, state.playerFaction).forEach(other => {
        if (other.rankId === rank.id) other.rankId = 'dudu';
      });
    }

    city.gold -= rank.cost;
    off.rankId = rank.id;
    off.loyalty = rank.id === 'dajiangjun' ? 100 : clamp(off.loyalty + 10, 0, 100);
    addChronicle(state, `【登壇拜將】${state.factions[state.playerFaction].name} 冊封【${off.name}】為「${rank.name}」，威望大增！`);
    return { ok: true, msg: `冊封大喜！【${off.name}】受封為「${rank.name}」（${rank.desc}）！` };
  }

  // 結拜義兄弟與聯姻系統
  function ensureBonds(state) {
    if (!Array.isArray(state.bonds)) {
      state.bonds = JSON.parse(JSON.stringify(GameData.INITIAL_BONDS || []));
    }
    return state.bonds;
  }

  function getOfficerBonds(state, officerId) {
    const bonds = ensureBonds(state);
    return bonds.filter(b => b.a === officerId || b.b === officerId).map(b => {
      const otherId = b.a === officerId ? b.b : b.a;
      const other = state.officers[otherId];
      return other ? { ...b, partnerId: otherId, partnerName: other.name } : null;
    }).filter(Boolean);
  }

  function findBondInArmy(state, officers) {
    const bonds = ensureBonds(state);
    const ids = new Set(officers.map(o => o.id));
    for (const b of bonds) {
      if (ids.has(b.a) && ids.has(b.b)) {
        const oa = state.officers[b.a];
        const ob = state.officers[b.b];
        if (oa && ob) return { a: oa, b: ob, label: b.label, type: b.type };
      }
    }
    return null;
  }

  function createBond(state, cityId, id1, id2, bondType) {
    const city = state.cities[cityId];
    const o1 = state.officers[id1];
    const o2 = state.officers[id2];
    if (!city || !o1 || !o2 || id1 === id2) return { ok: false, msg: '請挑選兩位不同的我方武將。' };
    const bonds = ensureBonds(state);
    if (bonds.some(b => (b.a === id1 && b.b === id2) || (b.a === id2 && b.b === id1))) {
      return { ok: false, msg: `${o1.name} 與 ${o2.name} 已經締結深厚羈絆了！` };
    }
    if (city.gold < 300) return { ok: false, msg: '舉行大典需要 300 金禮費。' };

    city.gold -= 300;
    const isMarry = bondType === 'marriage';
    const label = isMarry ? '賜婚聯姻' : '結義金蘭';
    bonds.push({ a: id1, b: id2, type: isMarry ? 'marriage' : 'sworn', label });
    o1.loyalty = clamp(o1.loyalty + 14, 0, 100);
    o2.loyalty = clamp(o2.loyalty + 14, 0, 100);
    addChronicle(state, `【${label}】${o1.name} 與 ${o2.name} 締結「${label}」之誓，同場出戰將觸發連攜合擊！`);
    return { ok: true, msg: `喜事臨門！${o1.name} 與 ${o2.name} 正式締結【${label}】（雙方忠誠 +14，同場作戰可發動 1.55 倍連攜合擊）！` };
  }

  // 天下英雄榜（勢力排名、武力十傑、智力十傑、戰功榜）
  function getRankings(state) {
    const factionRank = Object.values(state.factions).map(f => {
      const cs = getFactionCities(state, f.id);
      const offs = getFactionOfficers(state, f.id);
      const troops = cs.reduce((s, c) => s + c.troops, 0);
      const score = cs.length * 1500 + Math.round(troops / 10) + offs.length * 220 + (f.reputation || 0) * 15;
      return { ...f, cities: cs.length, officers: offs.length, troops, score };
    }).filter(f => f.cities > 0).sort((a, b) => b.score - a.score);

    const allOffs = Object.values(state.officers).filter(o => !isOfficerGone(o)).map(o => ({
      ...o,
      eff: getEffectiveStats(state, o),
      rank: getOfficerRank(o),
      factionName: o.factionId === '__prison__' ? '⛓️ 大牢收押' : (o.factionId ? (state.factions[o.factionId]?.name || '在野') : '在野')
    }));

    const topWar = [...allOffs].sort((a, b) => b.eff.war - a.eff.war).slice(0, 10);
    const topInt = [...allOffs].sort((a, b) => b.eff.int - a.eff.int).slice(0, 10);
    const topMerit = [...allOffs].sort((a, b) => (b.merit || 0) - (a.merit || 0)).slice(0, 10);

    return { factionRank, topWar, topInt, topMerit };
  }

  function getFactionCities(state, factionId) {
    return Object.values(state.cities).filter(c => c.owner === factionId);
  }

  function getCapital(state, factionId) {
    const list = getFactionCities(state, factionId);
    if (list.length === 0) return null;
    const leaderId = state.factions[factionId]?.leaderId;
    const leaderCity = leaderId && state.officers[leaderId]?.cityId;
    return list.find(c => c.id === leaderCity) || list[0];
  }

  function getCityOfficers(state, cityId) {
    const city = state.cities[cityId];
    if (!city) return [];
    return Object.values(state.officers).filter(o => o.cityId === cityId && o.factionId === city.owner);
  }

  function getReadyOfficers(state, cityId) {
    return getCityOfficers(state, cityId).filter(o => !o.acted);
  }

  function getFreeOfficersInCity(state, cityId) {
    return Object.values(state.officers).filter(o => o.cityId === cityId && o.factionId === null);
  }

  function getFactionOfficers(state, factionId) {
    return Object.values(state.officers).filter(o => o.factionId === factionId);
  }

  function getEnemyNeighborCities(state, factionId) {
    const own = getFactionCities(state, factionId);
    const ids = new Set();
    own.forEach(c => {
      c.adj.forEach(nid => {
        const nc = state.cities[nid];
        if (nc && nc.owner !== factionId && !isAllied(state, factionId, nc.owner)) {
          ids.add(nid);
        }
      });
    });
    return Array.from(ids).map(id => state.cities[id]);
  }

  function isAllied(state, f1, f2) {
    if (!f1 || !f2 || f1 === f2) return false;
    return state.alliances.some(al => (al.a === f1 && al.b === f2) || (al.a === f2 && al.b === f1));
  }

  function getAllianceTurns(state, f1, f2) {
    const al = state.alliances.find(x => (x.a === f1 && x.b === f2) || (x.a === f2 && x.b === f1));
    return al ? al.turns : 0;
  }

  function addChronicle(state, text) {
    state.chronicle.unshift({
      date: `${state.year}年${state.month}月`,
      text
    });
    if (state.chronicle.length > 80) state.chronicle.pop();
  }

  // ==================== 太守任命與治理方針 ====================
  const POLICIES = {
    manual:   { id: 'manual',   name: '手動管理', short: '',   icon: '✋', desc: '每回合由主公親自下達所有指令，不自動執行內政。' },
    domestic: { id: 'domestic', name: '重內政',   short: '農', icon: '🌾', desc: '優先開墾農田、發展商業與修築城防，把後方養得富足多糧。' },
    military: { id: 'military', name: '重軍事',   short: '軍', icon: '⚔️', desc: '優先訓練士氣、大量徵募士兵與加固城防，打造前線精銳大軍。' },
    balanced: { id: 'balanced', name: '均衡發展', short: '衡', icon: '⚖️', desc: '兼顧農商收益、城防與基本兵力士氣，穩健全面發展。' }
  };

  function getCityGovernor(state, cityId) {
    const city = state.cities[cityId];
    if (!city) return null;
    if (city.governorId) {
      const gov = state.officers[city.governorId];
      if (gov && gov.cityId === cityId && gov.factionId === city.owner) {
        return gov;
      }
      // 太守若已調走或戰敗離城，清除失效指派
      city.governorId = null;
    }
    return null;
  }

  function calcGovernorBonus(gov) {
    if (!gov) return { domMul: 1.0, milMul: 1.0, domPct: 0, milPct: 0 };
    const domExtra = Math.max(0, (gov.pol - 50) * 0.0065) + (gov.skill === 'renzheng' ? 0.15 : 0);
    const milExtra = Math.max(0, ((gov.lea + gov.cha) / 2 - 50) * 0.0065) + (gov.skill === 'tiebi' || gov.skill === 'bawang' ? 0.12 : 0);
    return {
      domMul: 1 + domExtra,
      milMul: 1 + milExtra,
      domPct: Math.round(domExtra * 100),
      milPct: Math.round(milExtra * 100)
    };
  }

  function setCityGovernance(state, cityId, governorId, policy) {
    const city = state.cities[cityId];
    if (!city || city.owner !== state.playerFaction) return { ok: false, msg: '無法設定非我方城池。' };
    const validPolicy = POLICIES[policy] ? policy : 'manual';
    city.policy = validPolicy;
    city.delegated = validPolicy !== 'manual';

    if (validPolicy === 'manual') {
      city.governorId = governorId || city.governorId || null;
      return { ok: true, msg: `${city.name} 已切換為「手動管理」。` };
    }

    const offs = getCityOfficers(state, cityId);
    let chosenGov = offs.find(o => o.id === governorId);
    if (!chosenGov && offs.length > 0) {
      chosenGov = [...offs].sort((a, b) => (b.pol + b.lea + b.cha) - (a.pol + a.lea + a.cha))[0];
    }
    city.governorId = chosenGov ? chosenGov.id : null;
    const polInfo = POLICIES[validPolicy];
    if (chosenGov) {
      const bonus = calcGovernorBonus(chosenGov);
      return {
        ok: true,
        msg: `已任命【${chosenGov.name}】出任 ${city.name} 太守，方針：【${polInfo.name}】（內政 +${bonus.domPct}%／軍事 +${bonus.milPct}%）！`
      };
    }
    return { ok: true, msg: `${city.name} 已設為「${polInfo.name}」（目前城中無駐將，調入武將後將自動執行）。` };
  }

  // ==================== 內政指令 ====================
  function doDomestic(state, cityId, officerId, type, govBonusOverride = null) {
    const city = state.cities[cityId];
    const off = state.officers[officerId];
    if (!city || !off || off.acted || city.owner !== off.factionId) {
      return { ok: false, msg: '該武將本回合已行動或無法執行指令。' };
    }
    const skillMul = off.skill === 'renzheng' ? 1.3 : 1.0;
    const gBonus = govBonusOverride || { domMul: 1.0, milMul: 1.0 };

    if (type === 'farm') {
      if (city.gold < 120) return { ok: false, msg: '城中金錢不足（需要 120 金）。' };
      city.gold -= 120;
      const gain = Math.round((8 + off.pol * 0.14) * skillMul * gBonus.domMul);
      city.agri = clamp(city.agri + gain, 0, 200);
      off.acted = true; off.merit += 10;
      return { ok: true, msg: `${off.name} 督導開墾，${city.name} 農業提升 +${gain}（目前 ${city.agri}）！` };
    }
    if (type === 'commerce') {
      if (city.gold < 120) return { ok: false, msg: '城中金錢不足（需要 120 金）。' };
      city.gold -= 120;
      const gain = Math.round((8 + off.pol * 0.14) * skillMul * gBonus.domMul);
      city.comm = clamp(city.comm + gain, 0, 200);
      off.acted = true; off.merit += 10;
      return { ok: true, msg: `${off.name} 振興商旅，${city.name} 商業提升 +${gain}（目前 ${city.comm}）！` };
    }
    if (type === 'defense') {
      if (city.gold < 150) return { ok: false, msg: '城中金錢不足（需要 150 金）。' };
      city.gold -= 150;
      const gain = Math.round((7 + (off.pol * 0.08 + off.lea * 0.07)) * (off.skill === 'tiebi' ? 1.35 : 1.0) * gBonus.domMul);
      city.defense = clamp(city.defense + gain, 0, 200);
      off.acted = true; off.merit += 10;
      return { ok: true, msg: `${off.name} 加固城牆，${city.name} 城防提升 +${gain}（目前 ${city.defense}）！` };
    }
    if (type === 'draft') {
      const cap = getCityTroopCap(city);
      if (city.troops >= cap) return { ok: false, msg: `${city.name} 駐兵已達上限（${cap.toLocaleString()} 人，蓋「大兵營」可再提高上限）！` };
      if (city.gold < 220 || city.food < 300) return { ok: false, msg: '資源不足（徵兵需要 220 金、300 糧）。' };
      city.gold -= 220;
      city.food -= 300;
      const barracksMul = hasBuilding(city, 'barracks') ? 1.35 : 1.0;
      const rawGain = Math.round((620 + off.cha * 8.5 + off.lea * 3.8) * skillMul * gBonus.milMul * barracksMul);
      const gain = Math.min(rawGain, cap - city.troops);
      city.troops += gain;
      city.morale = clamp(city.morale - 4, 25, 100);
      changeSupport(state, city, -2);
      off.acted = true; off.merit += 12;
      return { ok: true, msg: `${off.name} 廣募壯丁，${city.name} 新增士兵 +${gain.toLocaleString()} 人${barracksMul > 1 ? '（大兵營加成）' : ''}！` };
    }
    if (type === 'train') {
      if (city.food < 120) return { ok: false, msg: '糧草不足（訓練需要 120 糧）。' };
      city.food -= 120;
      const bonusMorale = hasBuilding(city, 'barracks') ? 5 : 0;
      const gain = Math.round((9 + off.lea * 0.12 + off.war * 0.06) * gBonus.milMul) + bonusMorale;
      city.morale = clamp(city.morale + gain, 0, 100);
      off.acted = true; off.merit += 10;
      return { ok: true, msg: `${off.name} 嚴格操練三軍，${city.name} 士氣提升 +${gain}（目前 ${city.morale}）！` };
    }
    if (type === 'relief') {
      if (!state.supportOn) return { ok: false, msg: '本局沒有開啟民心。' };
      if (city.gold < 200) return { ok: false, msg: '城中金錢不足（需要 200 金）。' };
      city.gold -= 200;
      const gain = Math.round((8 + off.pol * 0.1 + off.cha * 0.04) * skillMul * gBonus.domMul);
      changeSupport(state, city, gain);
      off.acted = true; off.merit += 10;
      return { ok: true, msg: `${off.name} 減免賦稅、撫慰百姓，${city.name} 民心 +${gain}（目前 ${city.support}）！` };
    }
    return { ok: false, msg: '未知的內政指令。' };
  }

  // 城池兵力上限（依城池規模與大兵營決定，防止後期單城暴兵斷糧失衡！）
  function getCityTroopCap(city) {
    const base = city.tier === '大城' ? 42000 : city.tier === '中城' ? 28000 : 18000;
    return base + (hasBuilding(city, 'barracks') ? 8000 : 0);
  }

  // 單城自動治理（依太守能力加成＋指定方針：重內政／重軍事／均衡發展，兼顧糧食安全不亂斷糧！）
  function autoDomesticCity(state, cityId, forcePolicy = null) {
    const city = state.cities[cityId];
    if (!city) return { count: 0, summary: '' };
    const ready = getReadyOfficers(state, cityId);
    if (ready.length === 0) return { count: 0, summary: `${city.name} 目前無可行動武將。` };

    const gov = getCityGovernor(state, cityId);
    const gBonus = calcGovernorBonus(gov);
    const policy = forcePolicy || (city.policy && city.policy !== 'manual' ? city.policy : 'balanced');
    const troopCap = getCityTroopCap(city);
    const maxAutoDrafts = policy === 'military' ? 3 : 2;
    let draftCount = 0;

    // 讓各武將依專長排序執行最適合的事務，並檢查糧草是否夠士兵吃，避免斷糧！
    let done = 0;
    const watchSupport = state.supportOn && city.owner === state.playerFaction;
    let reliefDone = false;
    ready.forEach(off => {
      const safeFood = Math.max(480, Math.round(city.troops * 0.045 * 3) + 300);
      const canDraft = draftCount < maxAutoDrafts && city.troops < troopCap && city.gold >= 220 && city.food >= safeFood && (!watchSupport || city.support >= 45);
      let chosen = null;
      if (watchSupport && !reliefDone && city.support < 50 && city.gold >= 200) {
        chosen = 'relief';
        reliefDone = true;
      } else if (policy === 'domestic') {
        if (city.agri < 175 && city.gold >= 120 && city.agri <= city.comm + 8) chosen = 'farm';
        else if (city.comm < 175 && city.gold >= 120) chosen = 'commerce';
        else if (city.defense < 155 && city.gold >= 150) chosen = 'defense';
        else if (city.troops < 3500 && canDraft) chosen = 'draft';
        else if (city.morale < 85 && city.food >= 240) chosen = 'train';
      } else if (policy === 'military') {
        if (city.morale < 88 && city.food >= 240) chosen = 'train';
        else if (canDraft) chosen = 'draft';
        else if (city.defense < 165 && city.gold >= 150) chosen = 'defense';
        else if (city.agri < 150 && city.gold >= 120) chosen = 'farm';
        else if (city.morale < 98 && city.food >= 240) chosen = 'train';
      } else {
        if (city.morale < 82 && city.food >= 240) chosen = 'train';
        else if (city.troops < 6500 && canDraft) chosen = 'draft';
        else if (city.agri < 140 && city.gold >= 130 && city.agri <= city.comm + 5) chosen = 'farm';
        else if (city.comm < 140 && city.gold >= 130) chosen = 'commerce';
        else if (city.defense < 130 && city.gold >= 160) chosen = 'defense';
        else if (canDraft) chosen = 'draft';
        else if (city.morale < 95 && city.food >= 240) chosen = 'train';
      }

      if (chosen) {
        const res = doDomestic(state, cityId, off.id, chosen, gBonus);
        if (res.ok) {
          done++;
          if (chosen === 'draft') draftCount++;
        }
      }
    });

    const pName = POLICIES[policy]?.name || '均衡發展';
    const govText = gov ? `太守${gov.name}` : '城中諸將';
    return {
      count: done,
      summary: done > 0 ? `${city.name}（${govText}・${pName}）完成 ${done} 項治理` : `${city.name} 資源暫不足或已達高峰`
    };
  }

  function autoDomesticAll(state, factionId) {
    const cities = getFactionCities(state, factionId);
    let total = 0;
    const details = [];
    cities.forEach(c => {
      const r = autoDomesticCity(state, c.id);
      total += r.count;
      if (r.count > 0) details.push(r.summary);
    });
    return { total, msg: total > 0 ? `一鍵內政完成：共執行 ${total} 項建設（${details.slice(0, 3).join('、')}${details.length > 3 ? '…' : ''}）` : '目前沒有閒置武將或資源可執行自動內政。' };
  }

  // ==================== 人事指令 ====================
  function doSearch(state, cityId, officerId) {
    const city = state.cities[cityId];
    const off = state.officers[officerId];
    if (!city || !off || off.acted) return { ok: false, msg: '武將無法行動。' };
    if (city.gold < 100) return { ok: false, msg: '探索需要 100 金作為盤纏。' };
    city.gold -= 100;
    off.acted = true;

    // 優先搜尋本城在野名將，其次搜尋鄰近在野名將
    const localFree = getFreeOfficersInCity(state, cityId);
    const anyFree = localFree.length > 0
      ? localFree
      : Object.values(state.officers).filter(o => o.factionId === null && city.adj.includes(o.cityId));

    const academyBonus = hasBuilding(city, 'academy') ? 0.35 : 0;
    const chance = clamp(0.35 + (off.cha + off.int) / 340 + academyBonus, 0.4, 0.95);
    if (anyFree.length > 0 && Math.random() < chance) {
      const found = anyFree[Math.floor(Math.random() * anyFree.length)];
      // 自動嘗試當場說服登庸
      const recruitChance = clamp(0.45 + (off.cha - 50) * 0.008 + (off.skill === 'renzheng' || off.skill === 'meiren' ? 0.25 : 0), 0.35, 0.95);
      if (Math.random() < recruitChance) {
        found.factionId = city.owner;
        found.cityId = cityId;
        found.loyalty = 90;
        off.merit += 25;
        addChronicle(state, `【延攬英才】${state.factions[city.owner].name} 麾下 ${off.name} 在 ${city.name} 尋獲並成功登庸名將【${found.name}】！`);
        return { ok: true, foundOfficer: found, recruited: true, msg: `大喜！${off.name} 尋獲隱居名將【${found.name}】（統${found.lea}/武${found.war}/智${found.int}），並成功請入麾下！` };
      } else {
        found.cityId = cityId; // 移至本城方便玩家再次登庸
        return { ok: true, foundOfficer: found, recruited: false, msg: `${off.name} 發現隱士【${found.name}】正居於 ${city.name} 城郊，但對方尚在觀望，下回合可派高魅力武將再行登庸！` };
      }
    }

    // 若未遇在野名將，有機會尋獲九州失落的稀世名寶！
    const tr = ensureTreasures(state);
    const hiddenTreasures = (GameData.TREASURES || []).filter(t => !tr[t.id].holderId && !tr[t.id].ownerFaction);
    const treasureChance = hasBuilding(city, 'academy') ? 0.62 : 0.36;
    if (hiddenTreasures.length > 0 && Math.random() < treasureChance) {
      const pickedT = hiddenTreasures[Math.floor(Math.random() * hiddenTreasures.length)];
      tr[pickedT.id].ownerFaction = city.owner;
      tr[pickedT.id].holderId = null;
      off.merit += 20;
      addChronicle(state, `【天降名器】${state.factions[city.owner].name} 麾下 ${off.name} 在 ${city.name} 尋獲稀世寶物【${pickedT.name}】！`);
      return { ok: true, foundTreasure: pickedT, msg: `大喜！${off.name} 尋獲稀世寶物【${pickedT.icon}${pickedT.name}】（${formatTreasureBonusText(pickedT.bonuses)}），已收入「💎 寶庫」可立即賞賜裝備！` };
    }

    // 沒找到人也沒找到寶就有機會發現民間捐獻金糧
    if (Math.random() < 0.65) {
      const bonusGold = randInt(160, 320);
      const bonusFood = randInt(250, 520);
      city.gold += bonusGold;
      city.food += bonusFood;
      return { ok: true, msg: `${off.name} 巡訪鄉里雖未逢在野名將，但鄉紳踴躍捐助 ${bonusGold} 金與 ${bonusFood} 糧草！` };
    }
    return { ok: true, msg: `${off.name} 走訪 ${city.name} 四郊，暫未發現隱居人才。` };
  }

  // ==================== 機率 % 與預期效果計算（介面顯示與實際判定完全一致） ====================
  function calcDomesticPreview(off, type) {
    const skillMul = off.skill === 'renzheng' ? 1.3 : 1.0;
    if (type === 'farm') return `農業 +${Math.round((8 + off.pol * 0.14) * skillMul)}`;
    if (type === 'commerce') return `商業 +${Math.round((8 + off.pol * 0.14) * skillMul)}`;
    if (type === 'defense') return `城防 +${Math.round((7 + (off.pol * 0.08 + off.lea * 0.07)) * (off.skill === 'tiebi' ? 1.35 : 1.0))}`;
    if (type === 'draft') return `士兵 +${Math.round((650 + off.cha * 9 + off.lea * 4) * skillMul).toLocaleString()}`;
    if (type === 'train') return `士氣 +${Math.round(9 + off.lea * 0.12 + off.war * 0.06)}`;
    if (type === 'relief') return `民心 +${Math.round((8 + off.pol * 0.1 + off.cha * 0.04) * skillMul)}`;
    return '';
  }

  function calcRecruitRate(state, officerId, targetOfficerId) {
    const off = state.officers[officerId];
    const target = state.officers[targetOfficerId];
    if (!off || !target) return { rate: 0, pct: 0, reasons: [] };

    const isFree = target.factionId === null;
    const reasons = [];
    let rate = 0;

    if (isFree) {
      rate = 0.58 + (off.cha - 60) * 0.009;
      reasons.push(`在野人才基礎 58%`);
      const chaBonus = Math.round((off.cha - 60) * 0.9);
      if (chaBonus !== 0) reasons.push(`使者魅力 ${chaBonus >= 0 ? '+' : ''}${chaBonus}%`);
    } else {
      rate = (100 - target.loyalty) * 0.016 + (off.cha - 65) * 0.006;
      reasons.push(`敵將忠誠 ${target.loyalty}（基礎 ${Math.round((100 - target.loyalty) * 1.6)}%）`);
      const chaBonus = Math.round((off.cha - 65) * 0.6);
      if (chaBonus !== 0) reasons.push(`使者魅力 ${chaBonus >= 0 ? '+' : ''}${chaBonus}%`);
    }

    if (off.skill === 'renzheng' || off.skill === 'meiren') {
      rate += 0.22;
      reasons.push(`特技【${GameData.SKILLS[off.skill].name}】+22%`);
    }
    if (state.imperial && off.factionId === state.playerFaction) {
      rate += 0.10;
      reasons.push(`👑 【${state.imperial.dynastyName}天命】+10%`);
    }
    rate = clamp(rate, 0.08, 0.95);
    return { rate, pct: Math.round(rate * 100), reasons };
  }

  function calcSchemeRate(state, officerId, targetCityId, schemeType) {
    const off = state.officers[officerId];
    const target = state.cities[targetCityId];
    if (!off || !target) return { rate: 0, pct: 0, reasons: [] };

    const enemyOfficers = getCityOfficers(state, targetCityId);
    const maxEnemyInt = enemyOfficers.length > 0 ? Math.max(...enemyOfficers.map(o => o.int)) : 50;
    const reasons = [`對比敵城最高智力 ${maxEnemyInt}`];

    let rate = 0.56 + (off.int - maxEnemyInt) * 0.011;
    if (off.skill === 'shensuan') {
      rate = 0.96;
      reasons.push('特技【神算】幾乎必中！');
    } else {
      if (off.skill === 'guimou' || off.skill === 'lianhuan') {
        rate += 0.22;
        reasons.push(`特技【${GameData.SKILLS[off.skill].name}】+22%`);
      }
      if ((schemeType === 'fire' || schemeType === 'burn_food') && off.skill === 'huoshen') {
        rate += 0.2;
        reasons.push('特技【火神】+20%');
      }
      if ((schemeType === 'discord' || schemeType === 'bribe_gate') && off.skill === 'meiren') {
        rate += 0.25;
        reasons.push('特技【傾城】+25%');
      }
      if (schemeType === 'bribe_gate') {
        rate -= 0.06;
        reasons.push('收買城門內應（難度稍高 -6%）');
      }
    }
    rate = clamp(rate, 0.18, 0.96);
    return { rate, pct: Math.round(rate * 100), reasons };
  }

  function calcAllianceRate(state, targetFactionId) {
    const pf = state.playerFaction;
    const myRep = state.factions[pf]?.reputation || 50;
    const imp = state.imperial ? 0.10 : 0;
    const rate = clamp(0.5 + (myRep - 50) * 0.008 + imp, 0.35, 0.95);
    return { rate, pct: Math.round(rate * 100) };
  }

  function calcSurrenderRate(state, targetFactionId) {
    const pf = state.playerFaction;
    const myCities = getFactionCities(state, pf);
    const enemyCities = getFactionCities(state, targetFactionId);
    const myTroops = myCities.reduce((s, c) => s + c.troops, 0);
    const enemyTroops = enemyCities.reduce((s, c) => s + c.troops, 0);

    if (enemyCities.length > 2) {
      return { eligible: false, rate: 0, pct: 0, reason: `對方尚有 ${enemyCities.length} 城（需先削弱至 2 城內）` };
    }
    if (myTroops < enemyTroops * 2.2) {
      return { eligible: false, rate: 0, pct: 0, reason: `需總兵力達對方 2.2 倍以上` };
    }
    const imp = state.imperial ? 0.10 : 0;
    const rate = clamp(0.45 + (state.factions[pf].reputation - 50) * 0.007 + (myTroops / Math.max(1, enemyTroops) - 2.2) * 0.15 + imp, 0.35, 0.95);
    return { eligible: true, rate, pct: Math.round(rate * 100), reason: '兵威壓境，可嘗試勸降！' };
  }

  function calcPrisonerRecruitRate(state, officerId) {
    const off = state.officers[officerId];
    if (!off) return { rate: 0, pct: 0 };
    if (off.factionId === null) return { rate: 1, pct: 100 };
    const pf = state.playerFaction;
    const rate = clamp(0.62 + ((state.factions[pf]?.reputation || 50) - 50) * 0.005, 0.45, 0.92);
    return { rate, pct: Math.round(rate * 100) };
  }

  function doRecruit(state, cityId, officerId, targetOfficerId) {
    const city = state.cities[cityId];
    const off = state.officers[officerId];
    const target = state.officers[targetOfficerId];
    if (!city || !off || !target || off.acted) return { ok: false, msg: '無法執行登庸。' };
    if (city.gold < 180) return { ok: false, msg: '登庸禮金不足（需要 180 金）。' };
    city.gold -= 180;
    off.acted = true;

    const { rate, pct } = calcRecruitRate(state, officerId, targetOfficerId);

    if (Math.random() < rate) {
      const oldFaction = target.factionId ? state.factions[target.factionId]?.name : '在野';
      target.factionId = city.owner;
      target.cityId = cityId;
      target.loyalty = 86;
      target.acted = true;
      off.merit += 25;
      addChronicle(state, `【良禽擇木】${off.name} 成功招攬原屬 ${oldFaction} 的名將【${target.name}】歸順！`);
      return { ok: true, success: true, msg: `大成功（成功率 ${pct}%）！【${target.name}】欣然答應歸順，已進駐 ${city.name}！` };
    }
    return { ok: true, success: false, msg: `可惜（本次成功率 ${pct}%），${target.name} 婉拒了 ${off.name} 的邀請（若為敵將，可先施展「離間計」降低其忠誠度再挖角）。` };
  }

  function doReward(state, cityId, targetOfficerId) {
    const city = state.cities[cityId];
    const target = state.officers[targetOfficerId];
    if (!city || !target || target.factionId !== city.owner) return { ok: false, msg: '無法賞賜。' };
    if (city.gold < 150) return { ok: false, msg: '金錢不足（賞賜需要 150 金）。' };
    if (target.loyalty >= 100) return { ok: false, msg: `${target.name} 已經忠心耿耿（忠誠度 100）！` };
    city.gold -= 150;
    const gain = randInt(12, 18);
    target.loyalty = clamp(target.loyalty + gain, 0, 100);
    return { ok: true, msg: `厚賜 150 金予 ${target.name}，其忠誠度大幅提升至 ${target.loyalty}！` };
  }

  function doTransfer(state, fromCityId, toCityId, officerIds, troops, gold, food) {
    const from = state.cities[fromCityId];
    const to = state.cities[toCityId];
    if (!from || !to || from.owner !== to.owner || !from.adj.includes(toCityId)) {
      return { ok: false, msg: '只能向相鄰的自家城池調動或輸送。' };
    }
    troops = clamp(Math.floor(troops || 0), 0, Math.max(0, from.troops - 300));
    gold = clamp(Math.floor(gold || 0), 0, from.gold);
    food = clamp(Math.floor(food || 0), 0, from.food);

    from.troops -= troops; to.troops += troops;
    from.gold -= gold;     to.gold += gold;
    from.food -= food;     to.food += food;

    let movedNames = [];
    (officerIds || []).forEach(oid => {
      const o = state.officers[oid];
      if (o && o.cityId === fromCityId && o.factionId === from.owner && !o.acted) {
        o.cityId = toCityId;
        o.acted = true;
        movedNames.push(o.name);
      }
    });

    if (movedNames.length === 0 && troops === 0 && gold === 0 && food === 0) {
      return { ok: false, msg: '請至少選擇調動一位武將或輸送兵糧物資。' };
    }
    const parts = [];
    if (movedNames.length > 0) parts.push(`武將 ${movedNames.join('、')}`);
    if (troops > 0) parts.push(`士兵 ${troops.toLocaleString()} 人`);
    if (gold > 0) parts.push(`${gold} 金`);
    if (food > 0) parts.push(`${food} 糧`);
    return { ok: true, msg: `已從 ${from.name} 調遣 ${parts.join('、')} 前往 ${to.name} 支援！` };
  }

  // ==================== 計謀與外交 ====================
  const SCHEME_COSTS = { fire: 200, discord: 200, rumor: 200, burn_food: 250, bribe_gate: 350 };

  function doScheme(state, fromCityId, targetCityId, officerId, schemeType) {
    const from = state.cities[fromCityId];
    const target = state.cities[targetCityId];
    const off = state.officers[officerId];
    if (!from || !target || !off || off.acted) return { ok: false, msg: '武將無法行動。' };
    if (!from.adj.includes(targetCityId) || target.owner === from.owner) {
      return { ok: false, msg: '只能對相鄰的敵方城池施展計謀。' };
    }
    const cost = SCHEME_COSTS[schemeType] || 200;
    if (from.gold < cost) return { ok: false, msg: `施展此計謀需要 ${cost} 金活動經費。` };
    from.gold -= cost;
    off.acted = true;

    const enemyOfficers = getCityOfficers(state, targetCityId);
    const { rate, pct } = calcSchemeRate(state, officerId, targetCityId, schemeType);

    if (Math.random() > rate) {
      return { ok: true, success: false, msg: `計謀遭識破（成功率 ${pct}%）！${target.name} 守軍早有防備，${off.name} 無功而返。` };
    }

    off.merit += 20;
    if (schemeType === 'fire') {
      const mult = off.skill === 'huoshen' ? 1.45 : off.skill === 'lianhuan' ? 1.25 : 1.0;
      const foodLost = Math.round(target.food * 0.28 * mult);
      const defLost = Math.round((14 + off.int * 0.12) * mult);
      const troopLost = Math.round(target.troops * 0.08 * mult);
      target.food = Math.max(0, target.food - foodLost);
      target.defense = Math.max(5, target.defense - defLost);
      target.troops = Math.max(200, target.troops - troopLost);
      addChronicle(state, `【火計建功】${off.name} 潛入敵城 ${target.name} 縱火，燒毀糧草 ${foodLost}、城防大損！`);
      return { ok: true, success: true, msg: `火計大成！${target.name} 陷入火海：糧草 -${foodLost}、城防 -${defLost}、敵軍損失 ${troopLost} 人！` };
    }
    if (schemeType === 'burn_food') {
      const ratio = off.skill === 'huoshen' || off.skill === 'shensuan' ? 0.68 : 0.55;
      const foodLost = Math.max(200, Math.round(target.food * ratio));
      const moraleDrop = randInt(10, 16);
      target.food = Math.max(0, target.food - foodLost);
      target.morale = clamp(target.morale - moraleDrop, 15, 100);
      addChronicle(state, `【火燒糧倉】${off.name} 夜襲焚毀 ${target.name} 軍糧 ${foodLost.toLocaleString()} 石，敵軍恐慌！`);
      return { ok: true, success: true, msg: `🔥 燒糧奇襲大捷！焚毀 ${target.name} 軍糧 ${foodLost.toLocaleString()}（敵糧剩 ${target.food.toLocaleString()}），敵軍士氣 -${moraleDrop}！` };
    }
    if (schemeType === 'bribe_gate') {
      target.sabotagedBy = from.owner;
      target.sabotageTurns = 3;
      addChronicle(state, `【暗布內應】${off.name} 重金買通 ${target.name} 守城兵將，3 回合內攻城將獲內應開門接應！`);
      return { ok: true, success: true, msg: `🚪 買通內應成功！接下來 3 回合內攻打【${target.name}】時，內應將暗中開門放火，使敵城防直接減半、開戰即重創敵軍！` };
    }
    if (schemeType === 'discord') {
      const mult = (off.skill === 'lianhuan' || off.skill === 'meiren') ? 1.5 : 1.0;
      const targets = enemyOfficers.filter(o => state.factions[target.owner]?.leaderId !== o.id);
      if (targets.length === 0) {
        target.morale = Math.max(20, target.morale - 12);
        return { ok: true, success: true, msg: `${target.name} 無副將可離間，改為動搖軍心，敵軍士氣 -12！` };
      }
      const drop = Math.round(randInt(14, 22) * mult);
      targets.forEach(o => { o.loyalty = clamp(o.loyalty - drop, 20, 100); });
      return { ok: true, success: true, msg: `離間計奏效！${target.name} 城中 ${targets.map(t => t.name).join('、')} 忠誠度大降 -${drop}，現在可趁機登庸挖角！` };
    }
    if (schemeType === 'rumor') {
      const drop = Math.round(16 + off.int * 0.14);
      target.morale = clamp(target.morale - drop, 15, 100);
      return { ok: true, success: true, msg: `流言四起！${target.name} 守軍人心惶惶，士氣暴跌 -${drop}（目前 ${target.morale}）！` };
    }
    return { ok: false, msg: '未知計謀。' };
  }

  function proposeAlliance(state, targetFactionId) {
    const pf = state.playerFaction;
    const cap = getCapital(state, pf);
    if (!cap) return { ok: false, msg: '沒有主城可支出外交禮金。' };
    if (isAllied(state, pf, targetFactionId)) return { ok: false, msg: '雙方已是同盟關係。' };
    if (cap.gold < 400) return { ok: false, msg: `主城 ${cap.name} 金錢不足（結盟需要 400 金禮品）。` };
    cap.gold -= 400;

    const myRep = state.factions[pf].reputation;
    const rate = clamp(0.5 + (myRep - 50) * 0.008, 0.35, 0.92);
    if (Math.random() < rate) {
      state.alliances.push({ a: pf, b: targetFactionId, turns: 6 });
      addChronicle(state, `【秦晉之好】${state.factions[pf].name} 與 ${state.factions[targetFactionId].name} 締結為期 6 個月的同盟協議！`);
      return { ok: true, success: true, msg: `結盟成功！與 ${state.factions[targetFactionId].name} 簽訂 6 回合同盟，期間互不侵犯！` };
    }
    return { ok: true, success: false, msg: `${state.factions[targetFactionId].name} 認為時機未到，婉拒了同盟提議。` };
  }

  function breakAlliance(state, targetFactionId) {
    const pf = state.playerFaction;
    const idx = state.alliances.findIndex(x => (x.a === pf && x.b === targetFactionId) || (x.a === targetFactionId && x.b === pf));
    if (idx === -1) return { ok: false, msg: '目前並非同盟。' };
    state.alliances.splice(idx, 1);
    state.factions[pf].reputation = Math.max(0, state.factions[pf].reputation - 10);
    addChronicle(state, `【撕毀盟約】${state.factions[pf].name} 宣告與 ${state.factions[targetFactionId].name} 斷絕同盟！`);
    return { ok: true, msg: `已正式解除與 ${state.factions[targetFactionId].name} 的同盟（名聲 -10），現在可隨時出兵攻打。` };
  }

  function demandSurrender(state, targetFactionId) {
    const pf = state.playerFaction;
    const myCities = getFactionCities(state, pf);
    const enemyCities = getFactionCities(state, targetFactionId);
    const myTroops = myCities.reduce((s, c) => s + c.troops, 0);
    const enemyTroops = enemyCities.reduce((s, c) => s + c.troops, 0);
    const cap = getCapital(state, pf);

    if (enemyCities.length > 2) {
      return { ok: false, msg: `${state.factions[targetFactionId].name} 仍坐擁 ${enemyCities.length} 座城池，氣盛不願投降（請先削弱至 2 城以內）。` };
    }
    if (myTroops < enemyTroops * 2.2) {
      return { ok: false, msg: `我軍總兵力需達對方 2.2 倍以上，對方才會畏威而降。` };
    }
    if (cap && cap.gold < 300) return { ok: false, msg: `主城 ${cap.name} 需準備 300 金作為勸降招安費用。` };
    if (cap) cap.gold -= 300;

    const rate = clamp(0.45 + (state.factions[pf].reputation - 50) * 0.007 + (myTroops / Math.max(1, enemyTroops) - 2.2) * 0.15, 0.35, 0.92);
    if (Math.random() < rate) {
      const targetName = state.factions[targetFactionId].name;
      enemyCities.forEach(c => { c.owner = pf; });
      getFactionOfficers(state, targetFactionId).forEach(o => {
        o.factionId = pf;
        o.loyalty = 82;
      });
      state.factions[pf].reputation += 12;
      state.stats.citiesCaptured += enemyCities.length;
      addChronicle(state, `【不戰而屈】${targetName} 懾於大義與軍威，舉全境 ${enemyCities.length} 城投降歸順 ${state.factions[pf].name}！`);
      checkEndState(state);
      return { ok: true, success: true, msg: `大捷！【${targetName}】決定歸降！我方不費一兵一卒接收全部 ${enemyCities.length} 座城池與麾下名將！` };
    }
    return { ok: true, success: false, msg: `${state.factions[targetFactionId].name} 寧死不屈，撕毀了勸降書！` };
  }

  // ==================== 戰場指令對決引擎 ====================
  function makeTempCaptain() {
    return { id: '_temp_cap', name: '守城都尉', lea: 62, war: 60, int: 54, pol: 50, cha: 50, troop: 'infantry', skill: 'tiebi', loyalty: 100 };
  }

  function hasSkill(officers, skillId) {
    return officers.some(o => o && o.skill === skillId);
  }

  function getArmyStats(state, officers) {
    const effs = officers.map(o => ({ o, s: getEffectiveStats(state, o) }));
    const main = effs[0] || { o: makeTempCaptain(), s: getEffectiveStats(null, makeTempCaptain()) };
    const subs = effs.slice(1);
    const lea = main.s.lea + subs.reduce((acc, x) => acc + Math.round(x.s.lea * 0.14), 0);
    const war = Math.max(main.s.war, ...subs.map(x => x.s.war));
    const intel = Math.max(main.s.int, ...subs.map(x => x.s.int));
    return { main: main.o, lea, war, intel };
  }

  function getTroopMultiplier(myType, enemyType) {
    if (GameData.TROOP_TYPES[myType]?.beats === enemyType) return { mul: 1.24, label: '兵種剋制 (+24%)' };
    if (GameData.TROOP_TYPES[enemyType]?.beats === myType) return { mul: 0.84, label: '遭敵剋制 (-16%)' };
    return { mul: 1.0, label: '兵種勢均力敵' };
  }

  function createBattle(state, opts) {
    // opts: { isPlayerAttacking, fromCityId, toCityId, attackerOfficerIds, attackerTroops, attackerTroopType, attackerFormation, foodCost, reinforcements }
    const fromCity = state.cities[opts.fromCityId];
    const toCity = state.cities[opts.toCityId];
    const attackerFaction = fromCity.owner;
    const defenderFaction = toCity.owner;

    const atkOfficers = (opts.attackerOfficerIds || []).map(id => state.officers[id]).filter(o => o && !isOfficerGone(o));
    if (atkOfficers.length === 0) atkOfficers.push(makeTempCaptain());

    const defOfficersAll = getCityOfficers(state, toCity.id).sort((a, b) => (b.lea + b.war) - (a.lea + a.war));
    const defOfficers = defOfficersAll.slice(0, 3);
    if (defOfficers.length === 0) defOfficers.push(makeTempCaptain());

    // 扣除出發城出兵兵力與糧草
    fromCity.troops = Math.max(0, fromCity.troops - opts.attackerTroops);
    fromCity.food = Math.max(0, fromCity.food - (opts.foodCost || 0));
    atkOfficers.forEach(o => { if (state.officers[o.id]) state.officers[o.id].acted = true; });

    // 多城聯合圍攻：扣除鄰近友城支援兵力與糧草，獲得夾擊加成！
    let totalAtkTroops = opts.attackerTroops;
    const allyLogs = [];
    const allyCityNames = [];
    let allyTroopSum = 0;
    (opts.reinforcements || []).forEach(rf => {
      const ac = state.cities[rf.cityId];
      if (!ac || ac.owner !== attackerFaction || ac.id === fromCity.id) return;
      const send = clamp(Math.floor(rf.troops || 0), 0, Math.max(0, ac.troops - 500));
      const fCost = Math.min(ac.food, Math.round(rf.foodCost || send * 0.22));
      if (send > 0) {
        ac.troops -= send;
        ac.food = Math.max(0, ac.food - fCost);
        totalAtkTroops += send;
        allyTroopSum += send;
        allyCityNames.push(ac.name);
      }
    });
    const flankBonus = allyCityNames.length >= 2 ? 1.16 : allyCityNames.length === 1 ? 1.10 : 1.0;

    const defTroopType = defOfficers[0].troop || 'infantry';
    const atkRank = getOfficerRank(atkOfficers[0]);
    const atkStartMorale = clamp(
      fromCity.morale + (hasSkill(atkOfficers, 'bawang') ? 12 : 0) + (atkRank.id === 'dajiangjun' ? 10 : 0) + Math.min(12, allyCityNames.length * 6),
      30, 100
    );
    let defStartMorale = clamp(toCity.morale, 30, 100);
    let defStartTroops = toCity.troops;
    let defStartDefense = toCity.defense;

    const playerSide = opts.isPlayerAttacking ? 'attacker' : 'defender';
    const atkForm = GameData.FORMATIONS[opts.attackerFormation] ? opts.attackerFormation : 'yulin';
    const defForm = toCity.defense >= 90 ? 'fangyuan' : 'heyi';

    const logs = [
      { cls: 'log-gold', text: `戰鼓擂響！${state.factions[attackerFaction].name} 大軍由【${atkOfficers[0].name}】布下「${GameData.FORMATIONS[atkForm].name}」率 ${totalAtkTroops.toLocaleString()} ${GameData.TROOP_TYPES[opts.attackerTroopType || 'cavalry'].name} 兵臨【${toCity.name}】城下！` }
    ];
    if (allyCityNames.length > 0) {
      logs.push({ cls: 'log-good', text: `🤝 多城聯合夾擊！鄰城【${allyCityNames.join('、')}】派來 ${allyTroopSum.toLocaleString()} 援軍兩面夾攻，我軍全軍傷害 +${Math.round((flankBonus - 1) * 100)}%！` });
    }
    if (toCity.sabotagedBy === attackerFaction && (toCity.sabotageTurns || 0) > 0) {
      const defDrop = Math.round(defStartDefense * 0.5);
      const spyTroopLoss = Math.round(defStartTroops * 0.12);
      defStartDefense = Math.max(5, defStartDefense - defDrop);
      defStartTroops = Math.max(100, defStartTroops - spyTroopLoss);
      defStartMorale = Math.max(20, defStartMorale - 15);
      toCity.defense = defStartDefense;
      toCity.troops = defStartTroops;
      toCity.sabotagedBy = null;
      toCity.sabotageTurns = 0;
      logs.push({ cls: 'log-gold', text: `🚪【內應開門】潛伏在【${toCity.name}】的內應暗中打開城門縱火接應！敵城城防瞬間減半（-${defDrop}）、守軍混亂折損 ${spyTroopLoss.toLocaleString()} 人、士氣暴跌 -15！` });
    }

    return {
      isPlayerAttacking: opts.isPlayerAttacking,
      playerSide,
      fromCityId: fromCity.id,
      toCityId: toCity.id,
      round: 1,
      maxRounds: 12,
      duelUsed: false,
      reinforceUsed: false,
      finished: false,
      winner: null, // 'attacker' | 'defender'
      retreated: false,
      capturedByDuel: [],
      lastUltimate: null,
      attacker: {
        factionId: attackerFaction,
        officers: atkOfficers,
        troopType: opts.attackerTroopType || atkOfficers[0].troop || 'cavalry',
        formation: atkForm,
        flankBonus,
        rage: 20,
        troops: totalAtkTroops,
        maxTroops: totalAtkTroops,
        morale: atkStartMorale,
        defense: 0
      },
      defender: {
        factionId: defenderFaction,
        officers: defOfficers,
        troopType: defTroopType,
        formation: defForm,
        flankBonus: 1.0,
        rage: 20,
        hasTower: hasBuilding(toCity, 'tower'),
        troops: defStartTroops,
        maxTroops: Math.max(1, defStartTroops),
        morale: defStartMorale,
        defense: defStartDefense
      },
      logs
    };
  }

  // 查詢守城戰時，附近自家城池能否派援軍馳援！
  function getDefenseReinforceInfo(state, battle) {
    if (!battle || battle.finished || battle.reinforceUsed || battle.playerSide !== 'defender') return null;
    const defCity = state.cities[battle.toCityId];
    if (!defCity) return null;
    const helpers = defCity.adj
      .map(id => state.cities[id])
      .filter(c => c && c.owner === state.playerFaction && c.troops >= 1600)
      .sort((a, b) => b.troops - a.troops);
    if (helpers.length === 0) return null;
    const best = helpers[0];
    const sendTroops = Math.min(4500, Math.max(600, Math.floor((best.troops - 800) * 0.45 / 100) * 100));
    return { city: best, sendTroops };
  }

  // 守城戰急召鄰城援軍馳援！
  function callDefenseReinforcement(state, battle) {
    const info = getDefenseReinforceInfo(state, battle);
    if (!info) return { ok: false, msg: '目前相鄰自家城池沒有足夠兵力可馳援（需至少 1,600 兵）。' };
    info.city.troops = Math.max(500, info.city.troops - info.sendTroops);
    battle.defender.troops += info.sendTroops;
    battle.defender.maxTroops = Math.max(battle.defender.maxTroops, battle.defender.troops);
    battle.defender.morale = clamp(battle.defender.morale + 15, 0, 100);
    battle.reinforceUsed = true;
    battle.logs.push({
      cls: 'log-gold',
      text: `📯 【火速馳援！】鄰城【${info.city.name}】派來 ${info.sendTroops.toLocaleString()} 精兵殺入戰場助陣，我軍士氣大振 +15！`
    });
    return { ok: true, msg: `📯 【${info.city.name}】火速派來 ${info.sendTroops.toLocaleString()} 援軍助陣，守軍士氣 +15！` };
  }

  function pickEnemyBattleCmd(state, enemySide, playerSide) {
    const st = getArmyStats(state, enemySide.officers);
    if ((enemySide.rage || 0) >= 100 && state.difficulty !== 'easy') return 'ultimate';
    if (enemySide.morale < 42) return 'rally';
    const r = Math.random();
    if (st.intel >= 82 && r < 0.34) return 'fire';
    if (enemySide.troopType === 'archer' && r < 0.48) return 'volley';
    if (enemySide.troopType === 'cavalry' && r < 0.55) return 'charge';
    if (r < 0.25) return 'defend';
    return r < 0.65 ? 'charge' : 'volley';
  }

  // 自動交戰智慧指令（幫玩家聰明選招：滿氣放大絕、低士氣鼓舞、高智放火攻、按兵種強攻！）
  function pickAutoPlayerCmd(state, battle) {
    const pSide = battle[battle.playerSide];
    const eSide = battle[battle.playerSide === 'attacker' ? 'defender' : 'attacker'];
    if ((pSide.rage || 0) >= 100) return 'ultimate';
    if (pSide.morale < 46) return 'rally';
    const pStats = getArmyStats(state, pSide.officers);
    if (pStats.intel >= 84 || (eSide.defense >= 100 && pStats.intel >= 72)) return 'fire';
    if (pSide.troopType === 'archer') return 'volley';
    if (pSide.troopType === 'cavalry') return 'charge';
    return Math.random() < 0.62 ? 'charge' : 'volley';
  }

  // 一鍵速戰：快速把整場戰鬥自動打完並回傳結果
  function autoResolveBattle(state, battle) {
    let safety = 20;
    while (!battle.finished && safety-- > 0) {
      const cmd = pickAutoPlayerCmd(state, battle);
      executeBattleCommand(state, battle, cmd);
    }
    return battle;
  }

  function executeBattleCommand(state, battle, playerCmd) {
    if (battle.finished) return battle;

    const pSide = battle[battle.playerSide];
    const eSide = battle[battle.playerSide === 'attacker' ? 'defender' : 'attacker'];
    const diff = DIFF_CONFIG[state.difficulty] || DIFF_CONFIG.normal;

    // 撤退處理
    if (playerCmd === 'retreat') {
      battle.finished = true;
      battle.retreated = true;
      battle.winner = battle.playerSide === 'attacker' ? 'defender' : 'attacker';
      battle.logs.push({ cls: 'log-gold', text: '我軍鳴金收兵，有序撤出戰場保全實力！' });
      return battle;
    }

    const eCmd = pickEnemyBattleCmd(state, eSide, pSide);
    const pStats = getArmyStats(state, pSide.officers);
    const eStats = getArmyStats(state, eSide.officers);
    const pMatch = getTroopMultiplier(pSide.troopType, eSide.troopType);
    const eMatch = getTroopMultiplier(eSide.troopType, pSide.troopType);

    function calcAttack(side, target, stats, targetStats, cmd, targetCmd, matchMul, isPlayer) {
      const form = GameData.FORMATIONS[side.formation] || GameData.FORMATIONS.yulin;
      const targetForm = GameData.FORMATIONS[target.formation] || GameData.FORMATIONS.yulin;
      const rank = getOfficerRank(stats.main);

      // 平衡化大小規模兵力傷害曲線（前期 3 千兵與後期 3 萬兵都能在 4～8 回合痛快分出勝負！）
      let base = Math.max(120, Math.sqrt(side.troops) * 14 + side.troops * 0.042)
        * (0.65 + stats.lea / 145)
        * (0.65 + side.morale / 150)
        * matchMul
        * form.atkMul
        * rank.powerMul
        * (side.flankBonus || 1.0);
      if (isPlayer) base *= diff.playerDmgMul;
      if (hasSkill(side.officers, 'shenjiang')) base *= 1.15;

      let defMitigation = 1.0 / (targetForm.defMul || 1.0);
      if (target.defense > 0) defMitigation -= Math.min(0.32, target.defense * 0.0022);
      if (targetCmd === 'defend') defMitigation *= hasSkill(target.officers, 'tiebi') ? 0.45 : 0.55;
      if (hasSkill(target.officers, 'tiebi') && target.defense > 0) defMitigation *= 0.85;
      defMitigation = Math.max(0.28, defMitigation);

      let dmg = 0;
      let defDmg = 0;
      let moraleDrop = 0;
      let text = '';

      if (cmd === 'ultimate') {
        const ult = (GameData.ULTIMATES || {})[stats.main.id] || {
          name: `${stats.main.name}・無雙破陣`,
          quote: `「三軍聽令，隨我破敵！」勢如雷霆貫穿敵陣！`,
          dmgMul: 2.15, moraleDrop: 22, defBreak: 20
        };
        side.rage = 0;
        const aiUltScale = isPlayer ? 1.0 : (state.difficulty === 'hard' ? 0.92 : 0.82);
        dmg = Math.round(base * ult.dmgMul * aiUltScale * (0.95 + Math.random() * 0.14));
        defDmg = target.defense > 0 ? ult.defBreak : 0;
        moraleDrop = Math.round(ult.moraleDrop * aiUltScale);
        if (isPlayer) {
          battle.lastUltimate = { heroName: stats.main.name, ultName: ult.name, quote: ult.quote, dmg };
        }
        text = `🐉 無雙大絕招【${ult.name}】！${ult.quote} 重創${isPlayer ? '敵軍' : '我軍'} ${dmg.toLocaleString()} 人、士氣 -${moraleDrop}！`;
      } else if (cmd === 'charge') {
        let m = 1.30 * (form.chargeMul || 1.0);
        if (side.troopType === 'cavalry') m += 0.15;
        if (hasSkill(side.officers, 'feijiang')) m += 0.24;
        if (hasSkill(side.officers, 'jixing')) m += 0.14;
        dmg = Math.round(base * m * defMitigation * (0.9 + Math.random() * 0.2));
        side.morale = clamp(side.morale - 4, 15, 100);
        moraleDrop = hasSkill(side.officers, 'bawang') ? 9 : 5;
        defDmg = target.defense > 0 ? randInt(5, 10) * (side.formation === 'fengshi' ? 2 : 1) : 0;
        text = `【${stats.main.name}】率部突擊衝鋒，殺傷敵軍 ${dmg.toLocaleString()} 人！`;
      } else if (cmd === 'volley') {
        let m = 1.08 * (form.rangedMul || 1.0);
        if (side.troopType === 'archer') m += 0.2;
        if (hasSkill(side.officers, 'baima')) m += 0.24;
        dmg = Math.round(base * m * (defMitigation + 0.08) * (0.92 + Math.random() * 0.18));
        moraleDrop = 4;
        defDmg = target.defense > 0 ? randInt(3, 6) : 0;
        text = `【${stats.main.name}】下令萬箭齊發，壓制敵軍折損 ${dmg.toLocaleString()} 人！`;
      } else if (cmd === 'fire') {
        let intelPower = (0.72 + (stats.intel / 96)) * (form.rangedMul || 1.0) * rank.intMul;
        if (hasSkill(side.officers, 'huoshen')) intelPower *= 1.40;
        if (hasSkill(side.officers, 'shensuan')) intelPower *= 1.30;
        if (hasSkill(side.officers, 'guimou')) intelPower *= 1.20;
        const resist = hasSkill(target.officers, 'dongcha') ? 0.55 : 1.0;
        dmg = Math.round(base * intelPower * resist * (0.88 + Math.random() * 0.22));
        defDmg = target.defense > 0 ? Math.round((12 + stats.intel * 0.14) * (hasSkill(side.officers, 'lianhuan') ? 1.5 : 1.0)) : 0;
        moraleDrop = hasSkill(target.officers, 'dongcha') ? 2 : Math.round(9 * (hasSkill(side.officers, 'huoshen') ? 1.35 : 1.0));
        text = `【${stats.main.name}】施展火攻奇策，烈焰吞噬敵陣造成 ${dmg.toLocaleString()} 傷亡${defDmg > 0 ? `並破城防 ${defDmg}` : ''}！`;
      } else if (cmd === 'rally') {
        const gain = randInt(16, 23);
        side.morale = clamp(side.morale + gain, 0, 100);
        let healed = 0;
        if (hasSkill(side.officers, 'yisheng')) {
          healed = Math.min(side.maxTroops - side.troops, Math.round(side.maxTroops * 0.08));
          side.troops += healed;
        }
        dmg = Math.round(base * 0.35 * defMitigation);
        text = `【${stats.main.name}】擊鼓振奮三軍，士氣回復 +${gain}${healed > 0 ? `、醫聖救治傷兵 +${healed}` : ''}，順勢擊傷敵軍 ${dmg} 人！`;
      } else if (cmd === 'defend') {
        dmg = Math.round(base * 0.65 * defMitigation);
        side.morale = clamp(side.morale + 4, 0, 100);
        text = `【${stats.main.name}】列陣穩固防守，伺機反擊造成敵軍 ${dmg.toLocaleString()} 傷亡！`;
      }

      // 羈絆連攜合擊（平衡調整：38% 機率觸發 +40% 額外暴擊）
      if (cmd !== 'ultimate' && cmd !== 'rally' && cmd !== 'defend') {
        const bond = findBondInArmy(state, side.officers);
        if (bond && Math.random() < 0.38) {
          const extra = Math.round(dmg * 0.40);
          dmg += extra;
          side.morale = clamp(side.morale + 5, 0, 100);
          text += ` ✨【${bond.label}連攜合擊！】${bond.a.name}與${bond.b.name}心意相通，額外暴擊 +${extra.toLocaleString()}！`;
        }
      }

      // 累積戰意（非絕招回合 +24～30，約 3～4 回合蓄滿施放大絕招，更有策略節奏！）
      if (cmd !== 'ultimate') {
        side.rage = clamp((side.rage || 0) + randInt(24, 30), 0, 100);
      }

      target.troops = Math.max(0, target.troops - dmg);
      target.defense = Math.max(0, target.defense - defDmg);
      target.morale = clamp(target.morale - moraleDrop, 0, 100);
      return { dmg, text };
    }

    battle.lastUltimate = null;
    // 我軍先行動
    const pRes = calcAttack(pSide, eSide, pStats, eStats, playerCmd, eCmd, pMatch.mul, true);
    battle.logs.push({ cls: playerCmd === 'ultimate' ? 'log-gold' : 'log-good', text: `第 ${battle.round} 回合（我軍）：${pRes.text}` });

    // 若敵軍尚未潰敗則還擊
    if (eSide.troops > 0 && eSide.morale > 0) {
      const eRes = calcAttack(eSide, pSide, eStats, pStats, eCmd, playerCmd, eMatch.mul, false);
      battle.logs.push({ cls: eCmd === 'ultimate' ? 'log-gold' : 'log-bad', text: `第 ${battle.round} 回合（敵軍）：${eRes.text}` });
    }

    // 守城箭樓每回合自動齊射攻城軍！
    if (battle.defender.hasTower && battle.defender.troops > 0 && battle.attacker.troops > 0) {
      const towerDmg = Math.max(120, Math.round(battle.attacker.troops * 0.065));
      battle.attacker.troops = Math.max(0, battle.attacker.troops - towerDmg);
      battle.logs.push({ cls: 'log-gold', text: `🏹 【守城箭樓】居高臨下萬箭齊發，自動射殺攻軍 ${towerDmg.toLocaleString()} 人！` });
    }

    // 勝負判定
    if (eSide.troops <= 0 || eSide.morale <= 0) {
      battle.finished = true;
      battle.winner = battle.playerSide;
      battle.logs.push({ cls: 'log-gold', text: eSide.troops <= 0 ? '敵軍全線覆滅，我軍大獲全勝！' : '敵軍士氣徹底崩潰、四散逃竄，我軍大勝！' });
    } else if (pSide.troops <= 0 || pSide.morale <= 0) {
      battle.finished = true;
      battle.winner = battle.playerSide === 'attacker' ? 'defender' : 'attacker';
      battle.logs.push({ cls: 'log-bad', text: '我軍力戰不支，被迫敗退！' });
    } else if (battle.round >= battle.maxRounds) {
      battle.finished = true;
      battle.winner = 'defender';
      battle.logs.push({ cls: 'log-gold', text: '鏖戰十二回合未克堅城，攻方糧盡退兵，守方成功守城！' });
    } else {
      battle.round++;
    }

    return battle;
  }

  // ==================== 武將單挑引擎 ====================
  function createDuel(battle, state = null) {
    const pSide = battle[battle.playerSide];
    const eSide = battle[battle.playerSide === 'attacker' ? 'defender' : 'attacker'];
    const pHeroRaw = [...pSide.officers].sort((a, b) => getEffectiveStats(state, b).war - getEffectiveStats(state, a).war)[0];
    const eHeroRaw = [...eSide.officers].sort((a, b) => getEffectiveStats(state, b).war - getEffectiveStats(state, a).war)[0];
    const pHero = { ...pHeroRaw, war: getEffectiveStats(state, pHeroRaw).war };
    const eHero = { ...eHeroRaw, war: getEffectiveStats(state, eHeroRaw).war };

    const pMaxHp = pHero.skill === 'huchi' ? 120 : 100;
    const eMaxHp = eHero.skill === 'huchi' ? 120 : 100;

    return {
      round: 1,
      finished: false,
      winner: null, // 'player' | 'enemy'
      pHero,
      eHero,
      pHp: pMaxHp, pMaxHp, pQi: pHero.skill === 'feijiang' ? 30 : 10,
      eHp: eMaxHp, eMaxHp, eQi: eHero.skill === 'feijiang' ? 30 : 10,
      logs: [`【${pHero.name}】（武力 ${pHero.war}）出陣叫陣，敵將【${eHero.name}】（武力 ${eHero.war}）拍馬迎戰！`]
    };
  }

  function executeDuelMove(duel, playerMove) {
    if (duel.finished) return duel;
    const moves = ['heavy', 'feint', 'guard'];
    let enemyMove = duel.eQi >= 100 ? 'ult' : moves[Math.floor(Math.random() * moves.length)];
    if (playerMove === 'ult' && duel.pQi < 100) playerMove = 'heavy';

    const moveLabel = { heavy: '猛力強攻', feint: '靈巧破招', guard: '沉穩反擊', ult: '無雙必殺' };
    const beats = { heavy: 'feint', feint: 'guard', guard: 'heavy' };

    const pBase = 14 + duel.pHero.war * 0.22 + (duel.pHero.skill === 'wushuang' || duel.pHero.skill === 'shenjiang' ? 4 : 0);
    const eBase = 14 + duel.eHero.war * 0.22 + (duel.eHero.skill === 'wushuang' || duel.eHero.skill === 'shenjiang' ? 4 : 0);

    let pDmg = 0, eDmg = 0, clashMsg = '';

    if (playerMove === 'ult' && enemyMove !== 'ult') {
      duel.pQi = 0;
      pDmg = Math.round(pBase * 1.95);
      eDmg = Math.round(eBase * 0.25);
      clashMsg = `${duel.pHero.name} 施展【無雙必殺】，勢如破竹重創對手！`;
    } else if (enemyMove === 'ult' && playerMove !== 'ult') {
      duel.eQi = 0;
      eDmg = Math.round(eBase * 1.95);
      pDmg = Math.round(pBase * 0.25);
      clashMsg = `${duel.eHero.name} 怒吼釋放【無雙必殺】，威力驚人！`;
    } else if (playerMove === 'ult' && enemyMove === 'ult') {
      duel.pQi = 0; duel.eQi = 0;
      pDmg = Math.round(pBase * 1.4);
      eDmg = Math.round(eBase * 1.4);
      clashMsg = `雙方同時釋放無雙必殺，天地震動、兩敗俱傷！`;
    } else if (beats[playerMove] === enemyMove) {
      pDmg = Math.round(pBase * (playerMove === 'heavy' ? 1.38 : 1.18));
      eDmg = Math.round(eBase * 0.35);
      duel.pQi = clamp(duel.pQi + (playerMove === 'feint' ? 45 : 34), 0, 100);
      duel.eQi = clamp(duel.eQi + 22, 0, 100);
      clashMsg = `見招拆招！我方「${moveLabel[playerMove]}」完美剋制敵方「${moveLabel[enemyMove]}」！`;
    } else if (beats[enemyMove] === playerMove) {
      eDmg = Math.round(eBase * (enemyMove === 'heavy' ? 1.38 : 1.18));
      pDmg = Math.round(pBase * 0.35);
      duel.eQi = clamp(duel.eQi + (enemyMove === 'feint' ? 45 : 34), 0, 100);
      duel.pQi = clamp(duel.pQi + 26, 0, 100);
      clashMsg = `不妙！敵方「${moveLabel[enemyMove]}」看穿我方招式！`;
    } else {
      pDmg = Math.round(pBase * (playerMove === 'guard' ? 0.45 : 0.85));
      eDmg = Math.round(eBase * (enemyMove === 'guard' ? 0.45 : 0.85));
      duel.pQi = clamp(duel.pQi + (playerMove === 'feint' ? 38 : 28), 0, 100);
      duel.eQi = clamp(duel.eQi + (enemyMove === 'feint' ? 38 : 28), 0, 100);
      clashMsg = `旗鼓相當！雙方同使「${moveLabel[playerMove]}」，火星四濺！`;
    }

    duel.eHp = Math.max(0, duel.eHp - pDmg);
    duel.pHp = Math.max(0, duel.pHp - eDmg);
    duel.logs.push(`第 ${duel.round} 合：${clashMsg}（敵損 ${pDmg} 體力／我損 ${eDmg} 體力）`);
    duel.lastClash = clashMsg;

    if (duel.eHp <= 0) {
      duel.finished = true;
      duel.winner = 'player';
      duel.logs.push(`【一騎討勝利】${duel.pHero.name} 一舉挑落 ${duel.eHero.name}，三軍歡聲雷動！`);
    } else if (duel.pHp <= 0) {
      duel.finished = true;
      duel.winner = 'enemy';
      duel.logs.push(`【一騎討落敗】${duel.pHero.name} 負傷勒馬退回本陣！`);
    } else {
      duel.round++;
    }
    return duel;
  }

  function applyDuelOutcome(state, battle, duel) {
    battle.duelUsed = true;
    const pSide = battle[battle.playerSide];
    const eSide = battle[battle.playerSide === 'attacker' ? 'defender' : 'attacker'];

    if (duel.winner === 'player') {
      state.stats.duelsWon++;
      if (state.officers[duel.pHero.id]) state.officers[duel.pHero.id].merit += 35;
      const moraleCrash = duel.pHero.skill === 'wushuang' ? 42 : 30;
      eSide.morale = clamp(eSide.morale - moraleCrash, 5, 100);
      pSide.morale = clamp(pSide.morale + 20, 0, 100);
      const shockDmg = Math.round(eSide.troops * 0.16);
      eSide.troops = Math.max(0, eSide.troops - shockDmg);
      battle.logs.push({
        cls: 'log-gold',
        text: `單挑大捷！【${duel.pHero.name}】大敗【${duel.eHero.name}】，敵軍驚潰損失 ${shockDmg.toLocaleString()} 人、士氣暴跌 -${moraleCrash}！`
      });
      if (state.officers[duel.eHero.id] && Math.random() < 0.65) {
        battle.capturedByDuel.push(duel.eHero.id);
      }
      if (eSide.troops <= 0 || eSide.morale <= 5) {
        battle.finished = true;
        battle.winner = battle.playerSide;
      }
    } else {
      pSide.morale = clamp(pSide.morale - 22, 10, 100);
      eSide.morale = clamp(eSide.morale + 15, 0, 100);
      battle.logs.push({
        cls: 'log-bad',
        text: `單挑失利！【${duel.pHero.name}】退回本陣，我軍士氣下降 -22！`
      });
    }
  }

  // ==================== 戰後結算（回傳俘虜清單） ====================
  function finalizeBattle(state, battle) {
    const fromCity = state.cities[battle.fromCityId];
    const toCity = state.cities[battle.toCityId];
    const atkFaction = battle.attacker.factionId;
    const defFaction = battle.defender.factionId;
    const playerWon = battle.winner === battle.playerSide;

    if (playerWon) state.stats.battlesWon++;
    else state.stats.battlesLost++;
    if (playerWon) {
      const mine = battle[battle.playerSide];
      const foe = battle[battle.playerSide === 'attacker' ? 'defender' : 'attacker'];
      if (mine.maxTroops * 2 <= foe.maxTroops) state.stats.underdogWins = (state.stats.underdogWins || 0) + 1;
      if (battle.playerSide === 'defender') state.stats.defenseWins = (state.stats.defenseWins || 0) + 1;
    }

    let prisoners = [];

    if (battle.winner === 'attacker') {
      // 攻城成功！
      const oldOwner = toCity.owner;
      toCity.owner = atkFaction;
      toCity.troops = Math.max(300, battle.attacker.troops);
      toCity.morale = clamp(battle.attacker.morale + 8, 50, 100);
      toCity.defense = Math.max(25, Math.round(battle.defender.defense * 0.7 + 15));
      toCity.delegated = false;

      // 攻方武將進駐新打下的城池
      battle.attacker.officers.forEach(o => {
        if (state.officers[o.id]) {
          state.officers[o.id].cityId = toCity.id;
          state.officers[o.id].merit += 30;
        }
      });

      // 處理原本守城武將：逃往友城或被俘虜
      const defRemainingCities = getFactionCities(state, oldOwner);
      const allDefOfficers = Object.values(state.officers).filter(o => o.cityId === toCity.id && o.factionId === oldOwner);

      allDefOfficers.forEach(o => {
        const isDuelCap = battle.capturedByDuel.includes(o.id);
        const capChance = defRemainingCities.length === 0 ? 0.8 : (isDuelCap ? 0.9 : 0.42);
        if (atkFaction === state.playerFaction && Math.random() < capChance) {
          prisoners.push(o.id);
        } else if (defRemainingCities.length > 0) {
          o.cityId = defRemainingCities[0].id;
        } else {
          o.factionId = null; // 勢力滅亡後流落民間
        }
      });

      if (atkFaction === state.playerFaction) {
        state.stats.citiesCaptured++;
        state.factions[atkFaction].reputation += 6;
        if (state.supportOn) toCity.support = CONQUERED_SUPPORT;
      }

      addChronicle(state, `【攻克名城】${state.factions[atkFaction].name} 大軍攻陷 ${state.factions[oldOwner].name} 的【${toCity.name}】！`);

      if (defRemainingCities.length === 0) {
        addChronicle(state, `【勢力滅亡】${state.factions[oldOwner].name} 失去最後一座城池，黯然退出中原舞台！`);
        if (atkFaction === state.playerFaction) state.stats.destroyedByMe = (state.stats.destroyedByMe || 0) + 1;
      }
    } else {
      // 守城成功！
      toCity.troops = Math.max(200, battle.defender.troops);
      toCity.morale = clamp(battle.defender.morale + 10, 45, 100);
      toCity.defense = Math.max(15, battle.defender.defense);

      // 攻方殘兵退回出發城
      const survivorTroops = battle.retreated ? Math.round(battle.attacker.troops * 0.85) : Math.round(battle.attacker.troops * 0.55);
      fromCity.troops += survivorTroops;

      // 若是玩家守城大勝，也有機會俘虜敵方攻將
      if (defFaction === state.playerFaction && !battle.retreated) {
        battle.attacker.officers.forEach(o => {
          if (state.officers[o.id] && (battle.capturedByDuel.includes(o.id) || Math.random() < 0.35)) {
            prisoners.push(o.id);
          }
        });
      }

      addChronicle(state, `【堅守城池】${state.factions[defFaction].name} 成功擊退 ${state.factions[atkFaction].name} 對【${toCity.name}】的進攻！`);
      if (defFaction === state.playerFaction) changeSupport(state, toCity, 2);
      if (atkFaction === state.playerFaction) changeSupport(state, fromCity, -3);
    }

    // 戰勝時有機會繳獲敵軍出戰武將身上的名器寶物！
    const lootedTreasures = [];
    if (playerWon) {
      const tr = ensureTreasures(state);
      const enemySide = battle[battle.playerSide === 'attacker' ? 'defender' : 'attacker'];
      enemySide.officers.forEach(eo => {
        getOfficerTreasures(state, eo.id).forEach(tMeta => {
          if (Math.random() < 0.5) {
            tr[tMeta.id].holderId = null;
            tr[tMeta.id].ownerFaction = state.playerFaction;
            lootedTreasures.push(tMeta);
            addChronicle(state, `【戰利名器】我軍擊敗 ${eo.name}，繳獲稀世寶物【${tMeta.name}】收入國庫！`);
          }
        });
      });
    }

    // 去除無效俘虜或玩家自己武將
    prisoners = prisoners.filter(id => state.officers[id] && state.officers[id].factionId !== state.playerFaction);

    checkEndState(state);
    return {
      winner: battle.winner,
      playerWon,
      prisoners,
      lootedTreasures,
      toCityName: toCity.name
    };
  }

  // ==================== ⛓️ 大牢系統（收押俘虜・勸降・贖金・釋放・處斬） ====================
  function ensurePrison(state) {
    if (!Array.isArray(state.prison)) state.prison = [];
    // 清理已被移除或已歸順的殘留項目
    state.prison = state.prison.filter(p => state.officers[p.officerId] && state.officers[p.officerId].factionId === '__prison__');
    return state.prison;
  }

  function syncOfficerTreasuresOwner(state, officerId, newFactionId) {
    const tr = ensureTreasures(state);
    Object.values(tr).forEach(entry => {
      if (entry.holderId === officerId) {
        entry.ownerFaction = newFactionId;
      }
    });
  }

  function imprisonOfficer(state, officerId) {
    const off = state.officers[officerId];
    if (!off) return { ok: false, msg: '找不到該名武將。' };
    const prison = ensurePrison(state);
    if (prison.some(p => p.officerId === officerId)) {
      return { ok: false, msg: `【${off.name}】已經收押在大牢中。` };
    }
    const origFactionId = (off.factionId && off.factionId !== '__prison__') ? off.factionId : null;
    off.factionId = '__prison__';
    off.cityId = null;
    off.acted = true;
    off.loyalty = clamp(off.loyalty || 75, 25, 95);
    prison.push({
      officerId,
      origFactionId,
      capturedTurn: state.turn || 1
    });
    addChronicle(state, `【收押大牢】生擒名將【${off.name}】押入大牢嚴加看管，待日後感化勸降或談判贖金！`);
    return { ok: true, msg: `⛓️ 已將【${off.name}】收押進大牢！每回合其忠誠度都會下降，可隨時進「⛓️ 大牢」派人勸降或勒索贖金！` };
  }

  function getPrisoners(state) {
    const prison = ensurePrison(state);
    return prison.map(p => {
      const off = state.officers[p.officerId];
      const origFaction = p.origFactionId ? state.factions[p.origFactionId] : null;
      const origAlive = p.origFactionId ? getFactionCities(state, p.origFactionId).length > 0 : false;
      return {
        ...p,
        officer: off,
        origFactionName: origFaction ? origFaction.name : '在野',
        origAlive,
        turnsHeld: Math.max(0, (state.turn || 1) - (p.capturedTurn || 1))
      };
    }).filter(p => !!p.officer);
  }

  function calcPrisonPersuadeRate(state, prisonerId, persuaderId) {
    const off = state.officers[prisonerId];
    const per = persuaderId ? state.officers[persuaderId] : null;
    const pf = state.playerFaction;
    if (!off) return { rate: 0, pct: 0, reasons: [] };
    const entry = ensurePrison(state).find(p => p.officerId === prisonerId);
    const origAlive = entry && entry.origFactionId ? getFactionCities(state, entry.origFactionId).length > 0 : false;
    const reasons = [];

    let rate = 0.28 + (95 - (off.loyalty || 75)) * 0.011;
    reasons.push(`俘虜目前忠誠 ${off.loyalty}`);
    if (!origAlive) {
      rate += 0.25;
      reasons.push('原勢力已滅亡 +25%');
    }
    if (per) {
      const effPer = getEffectiveStats(state, per);
      const chaBonus = (effPer.cha - 65) * 0.006;
      rate += chaBonus;
      reasons.push(`說客【${per.name}】魅力 ${effPer.cha}`);
      if (per.skill === 'rende' || per.skill === 'meiren') {
        rate += 0.16;
        reasons.push(`特技【${GameData.SKILLS[per.skill].name}】+16%`);
      }
    }
    const repBonus = ((state.factions[pf]?.reputation || 50) - 50) * 0.004;
    rate += repBonus;
    rate = clamp(rate, 0.12, 0.96);
    return { rate, pct: Math.round(rate * 100), reasons };
  }

  function persuadePrisoner(state, prisonerId, persuaderId, destCityId) {
    const prison = ensurePrison(state);
    const idx = prison.findIndex(p => p.officerId === prisonerId);
    const off = state.officers[prisonerId];
    const per = state.officers[persuaderId];
    const pf = state.playerFaction;
    if (idx === -1 || !off) return { ok: false, msg: '大牢中找不到這位俘虜。' };
    if (!per || per.factionId !== pf || per.acted) return { ok: false, msg: '請選擇一位本回合尚未行動的我方武將前往勸降。' };

    const dest = (destCityId && state.cities[destCityId] && state.cities[destCityId].owner === pf)
      ? state.cities[destCityId]
      : getCapital(state, pf);
    if (!dest) return { ok: false, msg: '找不到可安置的自家城池。' };

    per.acted = true;
    const { rate, pct } = calcPrisonPersuadeRate(state, prisonerId, persuaderId);
    if (Math.random() < rate) {
      prison.splice(idx, 1);
      off.factionId = pf;
      off.cityId = dest.id;
      off.loyalty = 84;
      off.acted = true;
      per.merit = (per.merit || 0) + 20;
      syncOfficerTreasuresOwner(state, prisonerId, pf);
      addChronicle(state, `【獄中歸降】${per.name} 曉以大義，成功勸降大牢中的名將【${off.name}】投入我軍！`);
      return { ok: true, success: true, msg: `🎉 勸降大成功（機率 ${pct}%）！【${off.name}】已宣誓效忠並進駐【${dest.name}】！` };
    } else {
      const drop = randInt(7, 12);
      off.loyalty = clamp(off.loyalty - drop, 15, 100);
      return { ok: true, success: false, msg: `【${off.name}】暫時仍不願屈服（機率 ${pct}%），但在 ${per.name} 苦口婆心勸說下心防動搖（忠誠 -${drop}，現為 ${off.loyalty}）！` };
    }
  }

  function calcPrisonRansom(state, prisonerId) {
    const off = state.officers[prisonerId];
    if (!off) return { gold: 0, food: 0 };
    const power = off.lea + off.war + off.int + off.pol + off.cha;
    const gold = Math.round(clamp(power * 2.2, 420, 1200) / 10) * 10;
    const food = Math.round(clamp(power * 2.0, 400, 1100) / 10) * 10;
    return { gold, food };
  }

  function ransomPrisoner(state, prisonerId) {
    const prison = ensurePrison(state);
    const idx = prison.findIndex(p => p.officerId === prisonerId);
    const off = state.officers[prisonerId];
    const pf = state.playerFaction;
    if (idx === -1 || !off) return { ok: false, msg: '大牢中找不到這位俘虜。' };
    const entry = prison[idx];
    const origCities = entry.origFactionId ? getFactionCities(state, entry.origFactionId) : [];
    if (origCities.length === 0) {
      return { ok: false, msg: `【${off.name}】的原勢力已滅亡無人贖回，建議直接勸降收服！` };
    }
    const { gold, food } = calcPrisonRansom(state, prisonerId);
    const cap = getCapital(state, pf);
    if (!cap) return { ok: false, msg: '沒有主城可接收贖金。' };

    const enemyCap = getCapital(state, entry.origFactionId) || origCities[0];
    enemyCap.gold = Math.max(0, enemyCap.gold - Math.round(gold * 0.6));
    cap.gold += gold;
    cap.food += food;

    prison.splice(idx, 1);
    off.factionId = entry.origFactionId;
    off.cityId = enemyCap.id;
    off.loyalty = clamp((off.loyalty || 70) + 10, 40, 95);
    syncOfficerTreasuresOwner(state, prisonerId, entry.origFactionId);

    const enemyName = state.factions[entry.origFactionId]?.name || '敵國';
    addChronicle(state, `【重金贖將】${enemyName} 獻上 ${gold} 金、${food} 糧草，將俘將【${off.name}】從我軍大牢贖回！`);
    return { ok: true, msg: `💰 贖金談判成交！${enemyName} 送來 ${gold} 金 ＋ ${food} 糧草至【${cap.name}】，贖回【${off.name}】！` };
  }

  function releasePrisoner(state, prisonerId) {
    const prison = ensurePrison(state);
    const idx = prison.findIndex(p => p.officerId === prisonerId);
    const off = state.officers[prisonerId];
    const pf = state.playerFaction;
    if (idx === -1 || !off) return { ok: false, msg: '大牢中找不到這位俘虜。' };
    const entry = prison[idx];
    prison.splice(idx, 1);
    const origCities = entry.origFactionId ? getFactionCities(state, entry.origFactionId) : [];
    if (origCities.length > 0) {
      off.factionId = entry.origFactionId;
      off.cityId = origCities[0].id;
      syncOfficerTreasuresOwner(state, prisonerId, entry.origFactionId);
    } else {
      off.factionId = null;
      off.cityId = getCapital(state, pf)?.id || Object.keys(state.cities)[0];
      syncOfficerTreasuresOwner(state, prisonerId, null);
    }
    state.factions[pf].reputation += 6;
    return { ok: true, msg: `🕊️ 主公仁慈釋放【${off.name}】，天下交口稱讚（名聲 +6）！` };
  }

  function executePrisoner(state, prisonerId) {
    const prison = ensurePrison(state);
    const idx = prison.findIndex(p => p.officerId === prisonerId);
    const off = state.officers[prisonerId];
    const pf = state.playerFaction;
    if (idx === -1 || !off) return { ok: false, msg: '大牢中找不到這位俘虜。' };
    prison.splice(idx, 1);
    // 沒收其隨身寶物進國庫
    const tr = ensureTreasures(state);
    Object.values(tr).forEach(entry => {
      if (entry.holderId === prisonerId) {
        entry.holderId = null;
        entry.ownerFaction = pf;
      }
    });
    delete state.officers[prisonerId];
    state.factions[pf].reputation = Math.max(0, state.factions[pf].reputation - 8);
    addChronicle(state, `【斬將立威】${state.factions[pf].name} 下令處斬大牢中的俘將【${off.name}】！`);
    return { ok: true, msg: `⚔️ 已處斬俘虜【${off.name}】（名聲 -8，其隨身寶物已充公入庫）。` };
  }

  function handlePrisoner(state, officerId, action, targetCityId) {
    const off = state.officers[officerId];
    if (!off) return '';
    const pf = state.playerFaction;
    const dest = state.cities[targetCityId] || getCapital(state, pf);

    if (action === 'imprison') {
      const r = imprisonOfficer(state, officerId);
      return r.msg;
    }
    if (action === 'recruit') {
      const rate = clamp(0.62 + (state.factions[pf].reputation - 50) * 0.005, 0.45, 0.92);
      if (Math.random() < rate || off.factionId === null) {
        off.factionId = pf;
        off.cityId = dest.id;
        off.loyalty = 82;
        off.acted = true;
        syncOfficerTreasuresOwner(state, officerId, pf);
        addChronicle(state, `【招降納叛】名將【${off.name}】感念主公器重，正式歸降 ${state.factions[pf].name}！`);
        return `招降成功！【${off.name}】已加入麾下並進駐 ${dest.name}！`;
      } else {
        // 當場寧死不降 → 自動收押進大牢，日後可繼續勸降或換贖金！
        imprisonOfficer(state, officerId);
        return `${off.name} 暫時不肯屈服，已先押入「⛓️ 大牢」看管，待其忠誠降低後可再派人勸降或勒索贖金！`;
      }
    }
    if (action === 'release') {
      const origCities = off.factionId ? getFactionCities(state, off.factionId) : [];
      if (origCities.length > 0) off.cityId = origCities[0].id;
      else off.factionId = null;
      state.factions[pf].reputation += 8;
      return `主公大度釋放【${off.name}】，仁義之名傳揚天下（名聲 +8）！`;
    }
    if (action === 'execute') {
      const tr = ensureTreasures(state);
      Object.values(tr).forEach(entry => {
        if (entry.holderId === officerId) {
          entry.holderId = null;
          entry.ownerFaction = pf;
        }
      });
      delete state.officers[officerId];
      state.factions[pf].reputation = Math.max(0, state.factions[pf].reputation - 8);
      addChronicle(state, `【斬將立威】${state.factions[pf].name} 下令斬首俘將【${off.name}】，震懾四方！`);
      return `已斬首【${off.name}】以儆效尤（名聲 -8）。`;
    }
    return '';
  }

  // ==================== 🔔 在野名將通知＋軍師情報雷達 ====================
  function getAdvisorReport(state) {
    const pf = state.playerFaction;
    const myCities = getFactionCities(state, pf);
    const freeOfficers = [];
    const lowFoodCities = [];

    myCities.forEach(c => {
      const freeLocal = getFreeOfficersInCity(state, c.id);
      freeLocal.forEach(o => {
        freeOfficers.push({ officer: o, city: c });
      });
      const minSafeFood = Math.max(450, Math.round(c.troops * 0.045 * 4));
      if (c.troops >= 500 && c.food < minSafeFood) {
        lowFoodCities.push({ city: c, minSafeFood });
      }
    });

    freeOfficers.sort((a, b) => (b.officer.lea + b.officer.war + b.officer.int) - (a.officer.lea + a.officer.war + a.officer.int));

    const prisoners = getPrisoners(state);
    const readyPrisoners = prisoners.filter(p => p.officer.loyalty <= 68 || !p.origAlive);
    const merchantActive = !!(state.merchant && state.merchant.items && state.merchant.items.some(it => !it.sold));

    const totalAlerts = freeOfficers.length + lowFoodCities.length + readyPrisoners.length + (merchantActive ? 1 : 0);
    return {
      freeOfficers,
      lowFoodCities,
      prisoners,
      readyPrisoners,
      merchantActive,
      totalAlerts
    };
  }

  // ==================== ⚔️ 全國比武大會（8 強單挑淘汰賽！） ====================
  function canHostTournament(state) {
    const pf = state.playerFaction;
    const cap = getCapital(state, pf);
    const last = state.lastTournamentTurn || -99;
    const cooldown = Math.max(0, 6 - ((state.turn || 1) - last));
    const myOffs = getFactionOfficers(state, pf);
    const cost = 500;
    const enoughGold = !!(cap && cap.gold >= cost);
    return {
      ok: cooldown === 0 && enoughGold && myOffs.length > 0,
      cooldown,
      cost,
      capitalName: cap ? cap.name : '',
      capitalGold: cap ? cap.gold : 0
    };
  }

  function runTournament(state, championId) {
    const check = canHostTournament(state);
    if (check.cooldown > 0) return { ok: false, msg: `比武大會剛結束不久，還需再等 ${check.cooldown} 個月才能再次舉辦！` };
    if (!check.ok) return { ok: false, msg: `主城【${check.capitalName}】金錢不足（舉辦比武大會需要 ${check.cost} 金）。` };

    const pf = state.playerFaction;
    const hero = state.officers[championId];
    if (!hero || hero.factionId !== pf) return { ok: false, msg: '請選擇一位我方麾下武將出戰！' };

    const cap = getCapital(state, pf);
    cap.gold -= check.cost;
    state.lastTournamentTurn = state.turn || 1;

    // 挑選天下最頂尖的 7 位猛將參戰（優先取各國與在野高武力名將！）
    const pool = Object.values(state.officers)
      .filter(o => o.id !== hero.id && o.factionId !== '__prison__' && !isOfficerGone(o))
      .map(o => ({ o, eff: getEffectiveStats(state, o) }))
      .sort((a, b) => b.eff.war - a.eff.war);

    const topPool = pool.slice(0, Math.min(20, pool.length));
    // 從前 20 猛將中隨機抽 7 位，讓每屆對戰組合都新鮮刺激！
    const shuffled = [...topPool].sort(() => Math.random() - 0.5);
    const rivals = shuffled.slice(0, 7).map(x => x.o);
    while (rivals.length < 7 && pool[rivals.length]) {
      if (!rivals.includes(pool[rivals.length].o)) rivals.push(pool[rivals.length].o);
    }

    const fighters = [hero, ...rivals].slice(0, 8);
    // 模擬單場擂台對決
    function simBout(a, b) {
      const ea = getEffectiveStats(state, a);
      const eb = getEffectiveStats(state, b);
      const skillBonus = (o) => (o.skill === 'wushuang' ? 8 : o.skill === 'feijiang' || o.skill === 'huchi' || o.skill === 'bawang' ? 5 : o.skill === 'shenjiang' ? 4 : 0);
      let scoreA = ea.war + ea.lea * 0.15 + skillBonus(a) + randInt(1, 14);
      let scoreB = eb.war + eb.lea * 0.15 + skillBonus(b) + randInt(1, 14);
      if (scoreA === scoreB) scoreA += Math.random() < 0.5 ? 2 : -2;
      const winner = scoreA > scoreB ? a : b;
      const loser = winner === a ? b : a;
      const diff = Math.abs(Math.round(scoreA - scoreB));
      const rounds = diff >= 14 ? randInt(8, 16) : diff >= 7 ? randInt(18, 32) : randInt(35, 58);
      const desc = diff >= 14
        ? `激戰僅 ${rounds} 合，【${winner.name}】神威無敵一招制勝擊倒【${loser.name}】！`
        : diff >= 7
          ? `大戰 ${rounds} 回合，【${winner.name}】技高一籌險勝【${loser.name}】！`
          : `苦戰 ${rounds} 回合難分高下，【${winner.name}】關鍵一擊險勝【${loser.name}】！`;
      return {
        a: { id: a.id, name: a.name, war: ea.war, fac: a.factionId ? (state.factions[a.factionId]?.name || '群雄') : '在野' },
        b: { id: b.id, name: b.name, war: eb.war, fac: b.factionId ? (state.factions[b.factionId]?.name || '群雄') : '在野' },
        winner,
        loser,
        desc
      };
    }

    const qf = [
      simBout(fighters[0], fighters[1]),
      simBout(fighters[2], fighters[3]),
      simBout(fighters[4], fighters[5]),
      simBout(fighters[6], fighters[7])
    ];
    const sf = [
      simBout(qf[0].winner, qf[1].winner),
      simBout(qf[2].winner, qf[3].winner)
    ];
    const finalMatch = simBout(sf[0].winner, sf[1].winner);
    const champ = finalMatch.winner;

    let playerRank = '八強';
    let rewardText = '';
    let rewardTreasure = null;

    if (champ.id === hero.id) {
      playerRank = '🏆 天下第一冠軍';
      cap.gold += 1200;
      state.factions[pf].reputation += 22;
      getFactionCities(state, pf).forEach(c => { c.morale = clamp(c.morale + 15, 0, 100); });
      hero.war = Math.min(100, hero.war + 2);
      hero.merit = (hero.merit || 0) + 60;
      const tr = ensureTreasures(state);
      const unowned = (GameData.TREASURES || []).filter(t => !tr[t.id].holderId && !tr[t.id].ownerFaction);
      if (unowned.length > 0) {
        rewardTreasure = unowned[Math.floor(Math.random() * unowned.length)];
        tr[rewardTreasure.id].ownerFaction = pf;
      }
      rewardText = `主城 +1,200 金、名聲 +22、全軍士氣 +15、${hero.name} 武力永久 +2！` + (rewardTreasure ? `並獲贈絕世名器【${rewardTreasure.icon}${rewardTreasure.name}】！` : '');
      addChronicle(state, `【天下第一】全國比武大會圓滿落幕！我軍猛將【${hero.name}】連克群雄勇奪冠軍，威震九州！`);
    } else if (finalMatch.loser.id === hero.id) {
      playerRank = '🥈 亞軍';
      cap.gold += 600;
      state.factions[pf].reputation += 12;
      getFactionCities(state, pf).forEach(c => { c.morale = clamp(c.morale + 8, 0, 100); });
      hero.war = Math.min(100, hero.war + 1);
      hero.merit = (hero.merit || 0) + 35;
      rewardText = `主城 +600 金、名聲 +12、全軍士氣 +8、${hero.name} 武力永久 +1！`;
      addChronicle(state, `【武道揚威】全國比武大會由【${champ.name}】奪冠，我軍【${hero.name}】力戰群雄勇奪亞軍！`);
    } else if (sf[0].loser.id === hero.id || sf[1].loser.id === hero.id) {
      playerRank = '🥉 四強';
      cap.gold += 350;
      state.factions[pf].reputation += 6;
      hero.merit = (hero.merit || 0) + 20;
      rewardText = `主城 +350 金、名聲 +6、${hero.name} 功勳 +20！`;
      addChronicle(state, `【比武大會】天下武道會由【${champ.name}】奪魁，我軍【${hero.name}】打進四強！`);
    } else {
      playerRank = '八強止步';
      cap.gold += 150;
      state.factions[pf].reputation += 3;
      hero.merit = (hero.merit || 0) + 10;
      rewardText = `主城 +150 金（門票回補）、名聲 +3、${hero.name} 功勳 +10！`;
      addChronicle(state, `【比武大會】天下武道會圓滿落幕，由【${champ.name}】力壓群雄奪得天下第一！`);
    }

    return {
      ok: true,
      hero,
      champ,
      playerRank,
      rewardText,
      rewardTreasure,
      qf,
      sf,
      finalMatch
    };
  }

  // ==================== 🔥 武將閉關修練＋拜師學藝（養成系統） ====================
  const STAT_LABELS = { lea: '統率', war: '武力', int: '智力', pol: '政治', cha: '魅力' };

  function getTrainingMentors(state, cityId, studentId, statKey) {
    const stu = state.officers[studentId];
    if (!stu) return [];
    const ready = getReadyOfficers(state, cityId).filter(o => o.id !== studentId);
    if (!statKey) {
      // 拜師學特技：導師任一能力 >= 85 且特技與徒弟不同
      return ready.filter(o => o.skill !== stu.skill && Math.max(o.lea, o.war, o.int, o.pol, o.cha) >= 85)
        .sort((a, b) => (b.lea + b.war + b.int) - (a.lea + a.war + a.int));
    }
    return ready
      .filter(o => (o[statKey] || 0) >= (stu[statKey] || 0) + 5)
      .sort((a, b) => (b[statKey] || 0) - (a[statKey] || 0));
  }

  function doTrainOfficer(state, cityId, officerId, statKey, mentorId = null) {
    const city = state.cities[cityId];
    const stu = state.officers[officerId];
    if (!city || !stu || stu.acted || stu.cityId !== cityId) {
      return { ok: false, msg: '該武將本回合無法進行修練。' };
    }
    if (!STAT_LABELS[statKey]) return { ok: false, msg: '無效的修練項目。' };
    if ((stu[statKey] || 0) >= 100) {
      return { ok: false, msg: `【${stu.name}】的${STAT_LABELS[statKey]}已經達到 100 滿級了！` };
    }

    let mentor = null;
    if (mentorId) {
      mentor = state.officers[mentorId];
      if (!mentor || mentor.acted || mentor.cityId !== cityId || mentor.id === stu.id) {
        return { ok: false, msg: '所選導師目前無法授課。' };
      }
      if ((mentor[statKey] || 0) < (stu[statKey] || 0) + 5) {
        return { ok: false, msg: `導師【${mentor.name}】的${STAT_LABELS[statKey]}需高出徒弟至少 5 點才能拜師指點。` };
      }
    }

    const cost = mentor ? 260 : 200;
    if (city.gold < cost) return { ok: false, msg: `${city.name} 金錢不足（需要 ${cost} 金）。` };
    city.gold -= cost;
    stu.acted = true;
    if (mentor) mentor.acted = true;

    const cur = stu[statKey] || 50;
    let gain;
    if (mentor) {
      const gap = (mentor[statKey] || 80) - cur;
      gain = gap >= 20 ? randInt(4, 6) : randInt(3, 5);
    } else {
      gain = cur < 75 ? randInt(2, 3) : cur < 90 ? randInt(1, 3) : randInt(1, 2);
    }
    const nextVal = Math.min(100, cur + gain);
    const actualGain = nextVal - cur;
    stu[statKey] = nextVal;
    stu.merit = (stu.merit || 0) + (mentor ? 12 : 8);

    const label = STAT_LABELS[statKey];
    if (mentor) {
      addChronicle(state, `【名師指點】${stu.name} 拜師【${mentor.name}】苦學，${label}永久提升 +${actualGain}（現為 ${nextVal}）！`);
      return { ok: true, gain: actualGain, nextVal, msg: `🎓 拜師學藝大進！【${stu.name}】獲【${mentor.name}】傾囊相授，${label}永久 +${actualGain}（升至 ${nextVal}）！` };
    }
    return { ok: true, gain: actualGain, nextVal, msg: `🔥 閉關修練有成！【${stu.name}】${label}永久 +${actualGain}（升至 ${nextVal}）！` };
  }

  function doLearnSkillFromMentor(state, cityId, studentId, mentorId) {
    const city = state.cities[cityId];
    const stu = state.officers[studentId];
    const mentor = state.officers[mentorId];
    if (!city || !stu || !mentor || stu.acted || mentor.acted || stu.cityId !== cityId || mentor.cityId !== cityId) {
      return { ok: false, msg: '師徒兩人必須都在本城且本回合尚未行動。' };
    }
    if (stu.skill === mentor.skill) {
      return { ok: false, msg: `【${stu.name}】已經擁有【${GameData.SKILLS[stu.skill].name}】特技了！` };
    }
    const cost = 450;
    if (city.gold < cost) return { ok: false, msg: `${city.name} 金錢不足（拜師傳授絕學需要 ${cost} 金）。` };
    city.gold -= cost;
    stu.acted = true;
    mentor.acted = true;
    const oldSk = GameData.SKILLS[stu.skill]?.name || '';
    const newSk = GameData.SKILLS[mentor.skill]?.name || '';
    stu.skill = mentor.skill;
    stu.merit = (stu.merit || 0) + 20;
    addChronicle(state, `【衣缽相傳】名師【${mentor.name}】親授絕學，【${stu.name}】成功領悟特技【${newSk}】！`);
    return { ok: true, msg: `✨ 絕學傳承成功！【${stu.name}】向【${mentor.name}】習得特技【${newSk}】（原為 ${oldSk}）！` };
  }

  // ==================== 🏮 雲遊黑市商人（不定時出現買神兵／名馬／兵糧／秘典） ====================
  function spawnMerchant(state, forceCityId = null) {
    const pf = state.playerFaction;
    const myCities = getFactionCities(state, pf);
    if (myCities.length === 0) return null;
    const city = (forceCityId && state.cities[forceCityId] && state.cities[forceCityId].owner === pf)
      ? state.cities[forceCityId]
      : myCities[Math.floor(Math.random() * myCities.length)];

    const tr = ensureTreasures(state);
    const unownedTreasures = (GameData.TREASURES || []).filter(t => !tr[t.id].holderId && !tr[t.id].ownerFaction);
    const shuffledTr = [...unownedTreasures].sort(() => Math.random() - 0.5);
    const items = [];

    // 1～2 件珍稀寶物
    const priceByRarity = { '珍品': 680, '名品': 900, '神品': 1250, '絕世': 1600 };
    shuffledTr.slice(0, Math.min(2, shuffledTr.length)).forEach((t, i) => {
      items.push({
        id: `tr_${t.id}_${state.turn}_${i}`,
        type: 'treasure',
        treasureId: t.id,
        icon: t.icon,
        name: `${t.name}（${t.rarity}）`,
        desc: `${formatTreasureBonusText(t.bonuses)}｜${t.desc}`,
        price: priceByRarity[t.rarity] || 950,
        sold: false
      });
    });

    // 特惠軍糧、異域精兵、秘傳兵法丹
    items.push({
      id: `food_${state.turn}`,
      type: 'food',
      icon: '🌾',
      name: '西域商隊特惠軍糧（+2,200 糧）',
      desc: '直接送入本城糧倉，比市價便宜一大截！',
      amount: 2200,
      price: 420,
      sold: false
    });
    items.push({
      id: `troops_${state.turn}`,
      type: 'troops',
      icon: '🛡️',
      name: '江湖義勇精銳（+1,600 兵・士氣+8）',
      desc: '即刻編入本城守軍，馬上就能派上戰場！',
      amount: 1600,
      price: 540,
      sold: false
    });
    const scrollStats = ['lea', 'war', 'int', 'pol', 'cha'];
    const pickStat = scrollStats[randInt(0, scrollStats.length - 1)];
    items.push({
      id: `scroll_${state.turn}`,
      type: 'stat_scroll',
      statKey: pickStat,
      icon: '📜',
      name: `古傳秘典：${STAT_LABELS[pickStat]}永久 +4`,
      desc: `讓任一位麾下武將研讀，永久提升${STAT_LABELS[pickStat]} +4 點（上限 100）！`,
      amount: 4,
      price: 480,
      sold: false
    });

    state.merchant = {
      cityId: city.id,
      arrivedTurn: state.turn || 1,
      expiresTurn: (state.turn || 1) + 2,
      items
    };
    addChronicle(state, `【黑市商人】雲遊西域商人來到我方【${city.name}】擺攤，帶來罕見神兵寶物與特惠軍糧！`);
    return state.merchant;
  }

  function summonMerchant(state, cityId) {
    const pf = state.playerFaction;
    const city = (cityId && state.cities[cityId] && state.cities[cityId].owner === pf) ? state.cities[cityId] : getCapital(state, pf);
    if (!city) return { ok: false, msg: '找不到自家城池。' };
    if (state.merchant && state.merchant.items && state.merchant.items.some(it => !it.sold)) {
      return { ok: false, msg: '雲遊黑市商人目前已經在城裡了！' };
    }
    const lastSummon = state.lastMerchantSummonTurn || -99;
    const cd = Math.max(0, 4 - ((state.turn || 1) - lastSummon));
    if (cd > 0) return { ok: false, msg: `商人剛走不久，再等 ${cd} 個月就能再次派人邀約（或等他自然路過）！` };
    if (city.gold < 180) return { ok: false, msg: `${city.name} 金錢不足（邀約商隊需要 180 金打聽費）。` };
    city.gold -= 180;
    state.lastMerchantSummonTurn = state.turn || 1;
    spawnMerchant(state, city.id);
    return { ok: true, msg: `🏮 雲遊黑市商人應邀來到【${city.name}】！快來挑神兵寶物吧！` };
  }

  function buyMerchantItem(state, itemId, payCityId, targetOfficerId = null) {
    const m = state.merchant;
    const pf = state.playerFaction;
    if (!m || !Array.isArray(m.items)) return { ok: false, msg: '黑市商人目前已經離開了。' };
    const item = m.items.find(it => it.id === itemId);
    if (!item || item.sold) return { ok: false, msg: '這件商品已經售罄了！' };

    const city = (payCityId && state.cities[payCityId] && state.cities[payCityId].owner === pf)
      ? state.cities[payCityId]
      : (state.cities[m.cityId] && state.cities[m.cityId].owner === pf ? state.cities[m.cityId] : getCapital(state, pf));
    if (!city) return { ok: false, msg: '找不到付款城池。' };
    if (city.gold < item.price) return { ok: false, msg: `【${city.name}】金錢不足（需要 ${item.price} 金，目前 ${city.gold} 金）。` };

    if (item.type === 'treasure') {
      const tr = ensureTreasures(state);
      if (!tr[item.treasureId] || tr[item.treasureId].ownerFaction || tr[item.treasureId].holderId) {
        item.sold = true;
        return { ok: false, msg: '這件寶物已被他人捷足先登！' };
      }
      city.gold -= item.price;
      tr[item.treasureId].ownerFaction = pf;
      item.sold = true;
      addChronicle(state, `【黑市奇遇】主公在黑市重金購得名器【${item.icon}${item.name}】收入國庫！`);
      return { ok: true, msg: `💎 購買成功！【${item.icon}${item.name}】已送入「💎 寶庫」，快去裝備給愛將吧！` };
    }
    if (item.type === 'food') {
      city.gold -= item.price;
      city.food += item.amount;
      item.sold = true;
      return { ok: true, msg: `🌾 購買成功！${item.amount.toLocaleString()} 石軍糧已運入【${city.name}】糧倉！` };
    }
    if (item.type === 'troops') {
      const cap = getCityTroopCap(city);
      if (city.troops >= cap) return { ok: false, msg: `【${city.name}】兵力已達上限（${cap.toLocaleString()}），請換別座城接收！` };
      city.gold -= item.price;
      const added = Math.min(item.amount, cap - city.troops);
      city.troops += added;
      city.morale = clamp(city.morale + 8, 0, 100);
      item.sold = true;
      return { ok: true, msg: `🛡️ 招募成功！+${added.toLocaleString()} 名精兵加入【${city.name}】，士氣 +8！` };
    }
    if (item.type === 'stat_scroll') {
      const off = state.officers[targetOfficerId];
      if (!off || off.factionId !== pf) return { ok: false, msg: '請先選擇要研讀秘典的我方武將！' };
      if ((off[item.statKey] || 0) >= 100) return { ok: false, msg: `【${off.name}】的${STAT_LABELS[item.statKey]}已經 100 滿級了，請換一位武將！` };
      city.gold -= item.price;
      const nextVal = Math.min(100, (off[item.statKey] || 50) + item.amount);
      off[item.statKey] = nextVal;
      item.sold = true;
      return { ok: true, msg: `📜 秘典生效！【${off.name}】的${STAT_LABELS[item.statKey]}永久提升至 ${nextVal}！` };
    }
    return { ok: false, msg: '未知商品。' };
  }

  // ==================== 結束回合、季節收成、委任與電腦 AI ====================
  // ==================== 武將壽命・世代交替（變老、病重、過世、繼位、成年登場、生兒育女） ====================
  const COMPOUND_SURNAMES = ['諸葛', '夏侯', '司馬', '公孫', '太史', '毌丘', '皇甫', '慕容', '歐陽', '上官', '長孫', '尉遲', '令狐', '宇文'];
  const CHILD_NAMES_MALE = ['興', '統', '平', '承', '恪', '抗', '績', '緒', '勇', '武', '信', '昭', '翊', '衡', '睿', '揚', '雄', '烈', '毅', '德', '謙', '琮', '岳', '淵', '廣', '遠', '靖', '禮', '誠', '朗', '峻', '彥', '璋', '霸', '肅', '曠'];
  const CHILD_NAMES_FEMALE = ['姬', '華', '鳳', '蓉', '婉', '瑤', '月', '霜', '鸞', '蕙', '琳', '嫣', '綺', '雪', '瑛', '蘭', '萱', '玥'];
  const ADULT_AGE = 16;           // 成年登場年齡
  const TEEN_AGE = 14;
  const CHILD_GROW_YEARS = 8;     // 遊戲中孩子長大所需年數（比現實快，才來得及在一場遊戲裡登場）

  function isOfficerGone(o) {
    return !o || o.factionId === '__dead__' || o.factionId === '__minor__';
  }

  function getOfficerAge(state, o) {
    if (!o || !state.lifespanOn || !o.birthYear) return null;
    return state.year - o.birthYear;
  }

  function getSurname(name) {
    const n = String(name || '');
    const comp = COMPOUND_SURNAMES.find(s => n.startsWith(s));
    return comp || n.slice(0, 1) || '無';
  }

  function isFemaleOfficer(o) {
    return !!o && (o.gender === 'f' || (GameData.FEMALE_OFFICER_IDS || []).includes(o.id));
  }

  // 依史書或隨機替一位武將設定出生年與壽終時間
  function assignOfficerLife(state, o, opts = {}) {
    const life = (GameData.OFFICER_LIFE || {})[o.id];
    if (life && !opts.randomAge) {
      o.birthYear = life[0];
      const natural = life[2] === 'n' && life[1] > 0;
      o.deathYear = natural ? life[1] + randInt(-1, 2) : life[0] + randInt(60, 75);
    } else {
      o.birthYear = state.year - randInt(opts.minAge || 22, opts.maxAge || 36);
      o.deathYear = o.birthYear + randInt(60, 75);
    }
    o.deathMonth = randInt(1, 12);
  }

  // 保證開局或讀檔時已在場上的武將至少還能活幾年，避免一開局就接連病逝
  function ensureMinRemainingLife(state, o) {
    // 歷史上此時已過世（或即將過世）的武將，把剩餘壽命分散到 4～18 年，避免開局後集中病逝
    if (o.deathYear < state.year + 4) o.deathYear = state.year + randInt(4, 18);
  }

  // 新開局：依劇本年份設定所有武將的年紀，未成年者暫不登場
  function initLifespanForNewGame(state) {
    state.lifespanOn = true;
    state.lifeSeq = state.lifeSeq || 0;
    const leaderIds = new Set(Object.values(state.factions).map(f => f.leaderId));
    Object.values(state.officers).forEach(o => {
      if (o.birthYear) return;
      const isPack = !!o.packId || !(GameData.OFFICER_LIFE || {})[o.id];
      assignOfficerLife(state, o, { randomAge: isPack });
      const age = state.year - o.birthYear;
      if (age < ADULT_AGE - 1 && !leaderIds.has(o.id)) {
        // 尚未成年：記下原本的城池與勢力，成年時再登場
        o.debutCityId = o.cityId;
        o.debutFactionId = o.factionId && o.factionId !== '__prison__' ? o.factionId : null;
        o.debutYear = o.birthYear + ADULT_AGE;
        o.factionId = '__minor__';
        o.cityId = null;
        Object.values(state.cities).forEach(c => { if (c.governorId === o.id) c.governorId = null; });
      } else {
        if (age < ADULT_AGE) o.birthYear = state.year - ADULT_AGE;
        ensureMinRemainingLife(state, o);
      }
    });
  }

  // 讀取舊存檔或中途加入的武將：補上年紀（不讓任何已在場上的人消失）
  function ensureLifespanState(state) {
    if (state.lifespanOn === undefined) state.lifespanOn = true;
    if (!state.lifespanOn) return;
    state.lifeSeq = state.lifeSeq || 0;
    Object.values(state.officers).forEach(o => {
      if (o.birthYear) return;
      const isPack = !!o.packId || !(GameData.OFFICER_LIFE || {})[o.id];
      assignOfficerLife(state, o, { randomAge: isPack });
      if (state.year - o.birthYear < ADULT_AGE) o.birthYear = state.year - ADULT_AGE;
      ensureMinRemainingLife(state, o);
    });
  }

  // 給畫面用的年紀與生死狀態文字
  function describeOfficerLife(state, o) {
    if (!o) return { tag: '', short: '', gone: false };
    if (o.factionId === '__dead__') return { tag: `已故（${o.diedYear || '?'} 年，享年 ${o.diedAge || '?'} 歲）`, short: '已故', gone: true };
    if (o.factionId === '__minor__') {
      const mAge = getOfficerAge(state, o);
      // 歷史名將 14 歲前不露面；遊戲中出生的子女一直看得到
      const hidden = !String(o.id).startsWith('kid_') && mAge !== null && mAge < TEEN_AGE;
      const tag = mAge !== null
        ? `少年（${mAge} 歲${o.debutYear ? `，約 ${o.debutYear} 年出仕` : ''}）`
        : (o.debutYear ? `年少（約 ${o.debutYear} 年成年登場）` : '年少');
      return { tag, short: '少年', gone: true, hidden, age: mAge };
    }
    const age = getOfficerAge(state, o);
    if (age === null) return { tag: '', short: '', gone: false };
    return { tag: `${age} 歲${o.ill ? '（🤒 病重）' : ''}`, short: `${age}歲${o.ill ? '🤒' : ''}`, age, ill: !!o.ill, gone: false };
  }

  function getOfficerChildren(state, parentId) {
    return Object.values(state.officers).filter(o => {
      if (o.id === parentId) return false;
      if (Array.isArray(o.parents) && o.parents.includes(parentId)) return true;
      return (GameData.OFFICER_PARENTS || {})[o.id] === parentId;
    });
  }

  function getOfficerParentIds(o) {
    if (Array.isArray(o.parents)) return o.parents;
    const p = (GameData.OFFICER_PARENTS || {})[o.id];
    return p ? [p] : [];
  }

  function makeChildName(state, surname, female) {
    const pool = female ? CHILD_NAMES_FEMALE : CHILD_NAMES_MALE;
    const used = new Set(Object.values(state.officers).map(o => o.name));
    for (let i = 0; i < 40; i++) {
      const nm = surname + pool[randInt(0, pool.length - 1)];
      if (!used.has(nm)) return nm;
    }
    return surname + pool[randInt(0, pool.length - 1)] + pool[randInt(0, pool.length - 1)];
  }

  // 產生一位新武將（子女或宗室），能力參考父母
  function createDescendant(state, parentA, parentB, opts = {}) {
    state.lifeSeq = (state.lifeSeq || 0) + 1;
    const id = `kid_${state.lifeSeq}_${Date.now() % 100000}`;
    const father = [parentA, parentB].find(p => p && !isFemaleOfficer(p)) || parentA;
    const female = opts.female !== undefined ? opts.female : Math.random() < 0.4;
    const surname = getSurname(father.name);
    const parents = [parentA, parentB].filter(Boolean);
    const avg = key => parents.reduce((s, p) => s + (p[key] || 60), 0) / parents.length;
    const stat = key => clamp(Math.round(avg(key) * 0.82 + randInt(-4, 14)), 30, 96);
    const skillSrc = parents[randInt(0, parents.length - 1)];
    const name = makeChildName(state, surname, female);
    const kid = {
      id,
      name,
      lea: stat('lea'), war: stat('war'), int: stat('int'), pol: stat('pol'), cha: stat('cha'),
      troop: father.troop || 'infantry',
      skill: skillSrc.skill || father.skill,
      bio: opts.bio || `${parents.map(p => p.name).join('與')}之${female ? '女' : '子'}，自幼耳濡目染，承繼家風。`,
      gender: female ? 'f' : 'm',
      parents: parents.map(p => p.id),
      loyalty: 90,
      acted: false,
      merit: 0,
      factionId: '__minor__',
      cityId: null
    };
    kid.birthYear = state.year;
    kid.debutYear = state.year + (opts.growYears !== undefined ? opts.growYears : CHILD_GROW_YEARS);
    kid.deathYear = kid.debutYear - ADULT_AGE + randInt(60, 75);
    kid.deathMonth = randInt(1, 12);
    kid.debutCityId = father.cityId || parentB?.cityId || null;
    kid.debutFactionId = (father.factionId && !String(father.factionId).startsWith('__')) ? father.factionId : null;
    state.officers[id] = kid;
    return kid;
  }

  // 成年登場：優先投靠父母所在勢力，否則回到原本的城池（勢力已不在則成為在野武將）
  function debutOfficer(state, o) {
    const pf = state.playerFaction;
    let fid = null;
    let cityId = null;
    const parent = getOfficerParentIds(o).map(id => state.officers[id]).find(p => p && !isOfficerGone(p) && p.factionId && !String(p.factionId).startsWith('__') && p.cityId);
    if (parent) {
      fid = parent.factionId;
      cityId = parent.cityId;
    } else if (o.debutFactionId && getFactionCities(state, o.debutFactionId).length > 0) {
      fid = o.debutFactionId;
      const c = state.cities[o.debutCityId];
      cityId = c && c.owner === fid ? c.id : getCapital(state, fid)?.id;
    }
    if (!cityId) {
      const keys = Object.keys(state.cities);
      cityId = (o.debutCityId && state.cities[o.debutCityId]) ? o.debutCityId : keys[randInt(0, keys.length - 1)];
      fid = null;
    }
    // 讓顯示的年紀剛好是成年
    o.birthYear = state.year - ADULT_AGE;
    if (o.deathYear < state.year + 20) o.deathYear = state.year + randInt(40, 55);
    o.factionId = fid;
    o.cityId = cityId;
    o.loyalty = fid ? 92 : 76;
    o.acted = false;
    delete o.debutYear;
    const facName = fid ? state.factions[fid]?.name : null;
    addChronicle(state, `【英才長成】${o.name} 已長大成人，${fid ? `投效 ${facName}` : `於【${state.cities[cityId]?.name}】隱居待仕`}！`);
    return { fid, cityId, mine: fid === pf, parent };
  }

  // 選出繼承人：子女 → 結義兄弟 → 官位最高、功勳最多的武將 → 宗室子弟
  function getDesignatedHeir(state, fid) {
    const fac = state.factions[fid];
    const h = fac && fac.heirId ? state.officers[fac.heirId] : null;
    if (!h || h.factionId !== fid || isOfficerGone(h) || h.id === fac.leaderId) return null;
    return h;
  }

  function setHeir(state, officerId) {
    const pf = state.playerFaction;
    const fac = state.factions[pf];
    const o = state.officers[officerId];
    if (!fac || !o || o.factionId !== pf || isOfficerGone(o)) return { ok: false, msg: '只能指定我方的武將。' };
    if (o.id === fac.leaderId) return { ok: false, msg: '主公本人不必指定。' };
    fac.heirId = o.id;
    addChronicle(state, `【冊立繼承人】${o.name} 被立為繼承人。`);
    return { ok: true, msg: `已立 ${o.name} 為繼承人！主公百年之後由他接掌大業。` };
  }

  function pickHeir(state, fid, deadId) {
    const designated = getDesignatedHeir(state, fid);
    if (designated && designated.id !== deadId) return designated;
    const cand = getFactionOfficers(state, fid).filter(o => o.id !== deadId && !isOfficerGone(o));
    const kids = getOfficerChildren(state, deadId).filter(o => o.factionId === fid);
    if (kids.length > 0) return kids.sort((a, b) => (a.birthYear || 0) - (b.birthYear || 0))[0];
    const sworn = ensureBonds(state)
      .filter(b => b.type === 'sworn' && (b.a === deadId || b.b === deadId))
      .map(b => state.officers[b.a === deadId ? b.b : b.a])
      .filter(o => o && o.factionId === fid && !isOfficerGone(o));
    if (sworn.length > 0) return sworn.sort((a, b) => (b.lea + b.int + b.cha) - (a.lea + a.int + a.cha))[0];
    if (cand.length > 0) {
      const rankIdx = o => (GameData.RANKS || []).findIndex(r => r.id === (o.rankId || 'none'));
      return cand.sort((a, b) => (rankIdx(b) - rankIdx(a)) || ((b.merit || 0) - (a.merit || 0)) || ((b.cha + b.lea) - (a.cha + a.lea)))[0];
    }
    return null;
  }

  function handleSuccession(state, fid, dead, reports) {
    const fac = state.factions[fid];
    if (!fac || getFactionCities(state, fid).length === 0) return;
    let heir = pickHeir(state, fid, dead.id);
    let isNewRelative = false;
    if (!heir) {
      // 無人可繼位：由宗室子弟出面接掌
      const cap = getCapital(state, fid);
      heir = createDescendant(state, dead, null, { growYears: 0, female: false, bio: `${dead.name}的宗室子弟，臨危受命接掌基業。` });
      heir.factionId = fid;
      heir.cityId = cap ? cap.id : null;
      heir.birthYear = state.year - randInt(20, 30);
      heir.deathYear = state.year + randInt(30, 45);
      delete heir.debutYear;
      isNewRelative = true;
    }
    fac.leaderId = heir.id;
    fac.heirId = null;
    heir.loyalty = 100;
    const facLabelBefore = fac.name;
    const oldName = fac.baseName || fac.name;
    if (oldName === dead.name) {
      if (fac.baseName) {
        const dyn = state.imperial && fid === state.playerFaction ? state.imperial.dynastyName : null;
        fac.baseName = heir.name;
        fac.name = dyn ? `${dyn}（${heir.name}）` : heir.name;
      } else {
        fac.name = heir.name;
      }
    }
    // 舊主過世，麾下武將人心浮動（繼承人魅力越高越穩）
    const drop = clamp(Math.round((80 - heir.cha) / 6), 0, 8);
    getFactionOfficers(state, fid).forEach(o => { if (o.id !== heir.id) o.loyalty = clamp(o.loyalty - drop, 30, 100); });
    addChronicle(state, `【新主繼位】${dead.name} 逝世，由 ${heir.name} 繼承大業！`);
    if (fid === state.playerFaction) {
      state.stats.successions = (state.stats.successions || 0) + 1;
      reports.push({ icon: '👑', type: 'bad', section: 'people', text: `主公 ${dead.name} 與世長辭！由 ${heir.name}${isNewRelative ? '（宗室子弟）' : ''} 繼承大位，帶領我方繼續爭霸天下。${drop > 0 ? `群臣人心稍有浮動（忠誠 -${drop}）。` : ''}` });
    } else {
      reports.push({ icon: '🕯️', type: 'info', section: 'people', text: `${facLabelBefore === dead.name ? '' : facLabelBefore + ' 的君主 '}${dead.name} 逝世，由 ${heir.name} 繼位。` });
    }
  }

  function processOfficerDeath(state, o, reports) {
    const fid = o.factionId;
    const pf = state.playerFaction;
    const wasLeader = fid && state.factions[fid] && state.factions[fid].leaderId === o.id;
    // 大牢中的俘虜
    if (fid === '__prison__') {
      state.prison = (state.prison || []).filter(p => p.officerId !== o.id);
    }
    // 寶物留在國庫
    const tr = ensureTreasures(state);
    Object.values(tr).forEach(entry => { if (entry.holderId === o.id) entry.holderId = null; });
    Object.values(state.cities).forEach(c => { if (c.governorId === o.id) c.governorId = null; });
    const age = state.year - (o.birthYear || state.year);
    o.diedFactionId = fid;
    o.factionId = '__dead__';
    o.cityId = null;
    o.diedYear = state.year;
    o.diedAge = age;
    if (fid === pf && !wasLeader) {
      reports.push({ icon: '🕯️', type: 'bad', section: 'people', text: `我軍 ${o.name} 病逝，享年 ${age} 歲。` });
    }
    addChronicle(state, `【將星殞落】${o.name} 病逝，享年 ${age} 歲。`);
    if (wasLeader) handleSuccession(state, fid, o, reports);
  }

  // 每月執行：成年登場、病重、過世；每年一月：年老武力下降、夫妻添丁
  function processLifespan(state) {
    const reports = [];
    if (!state.lifespanOn) return reports;
    ensureLifespanState(state);
    const pf = state.playerFaction;
    const nowIdx = state.year * 12 + state.month;

    Object.values(state.officers).forEach(o => {
      if (o.factionId === '__dead__') return;
      // 成年登場
      if (o.factionId === '__minor__') {
        const mAge = getOfficerAge(state, o);
        if (!o.teenNoticed && mAge === TEEN_AGE && !String(o.id).startsWith('kid_') && !(o.debutYear && state.year >= o.debutYear)) {
          o.teenNoticed = true;
          const parent = getOfficerParentIds(o).map(id => state.officers[id]).find(p => p && !isOfficerGone(p));
          const toMe = parent ? parent.factionId === pf : o.debutFactionId === pf;
          const dc = state.cities[o.debutCityId];
          if (toMe) {
            reports.push({ icon: '🌱', type: 'good', section: 'people', text: `少年 ${o.name}（${mAge} 歲）才名漸顯，大約 ${o.debutYear} 年長大後就會加入我軍！` });
          } else if (!parent && dc && dc.owner === pf && !(o.debutFactionId && getFactionCities(state, o.debutFactionId).length > 0)) {
            reports.push({ icon: '🌱', type: 'info', section: 'people', text: `我方【${dc.name}】有位少年 ${o.name}（${mAge} 歲）才名漸顯，大約 ${o.debutYear} 年就能前往登庸。` });
          }
        }
        if (o.debutYear && state.year >= o.debutYear) {
          const r = debutOfficer(state, o);
          if (r.mine) {
            reports.push({ icon: '🧑', type: 'good', section: 'people', text: `${o.name} 已長大成人${r.parent ? `，追隨 ${r.parent.name}` : ''}，加入我軍效力！（統${o.lea} 武${o.war} 智${o.int}）` });
          } else if (!r.fid && r.cityId && state.cities[r.cityId]?.owner === pf) {
            reports.push({ icon: '🧑', type: 'good', section: 'people', text: `${o.name} 已長大成人，正在我方【${state.cities[r.cityId].name}】隱居，可派人前往登庸！` });
          }
        }
        return;
      }
      if (!o.deathYear) return;
      const deathIdx = o.deathYear * 12 + (o.deathMonth || 1);
      // 過世前約一年病重
      if (!o.ill && nowIdx >= deathIdx - 12 && nowIdx < deathIdx) {
        o.ill = true;
        if (o.factionId === pf) {
          const isLeader = state.factions[pf]?.leaderId === o.id;
          reports.push({ icon: '🤒', type: 'bad', section: 'people', text: isLeader
            ? `主公 ${o.name}（${state.year - o.birthYear} 歲）身染重病，恐怕時日無多……${getDesignatedHeir(state, pf) ? `已立 ${getDesignatedHeir(state, pf).name} 為繼承人。` : '尚未指定繼承人！可在武將介紹按「👑 立為繼承人」，否則依序由子女、結義兄弟或高官武將接位。'}`
            : `${o.name}（${state.year - o.birthYear} 歲）身染重病，恐怕撐不過一年，請及早安排接班的武將。` });
        }
      }
      if (nowIdx >= deathIdx) processOfficerDeath(state, o, reports);
    });

    if (state.month === 1) {
      // 年老武力衰退（智力不受影響）
      Object.values(state.officers).forEach(o => {
        if (isOfficerGone(o) || !o.birthYear) return;
        const age = state.year - o.birthYear;
        if (age > 65) o.war = Math.max(15, o.war - 2);
        else if (age > 55) o.war = Math.max(15, o.war - 1);
      });
      // 夫妻添丁
      ensureBonds(state).filter(b => b.type === 'marriage').forEach(b => {
        const a = state.officers[b.a];
        const c = state.officers[b.b];
        if (!a || !c || isOfficerGone(a) || isOfficerGone(c) || !a.birthYear || !c.birthYear) return;
        const mother = isFemaleOfficer(c) ? c : isFemaleOfficer(a) ? a : (a.birthYear > c.birthYear ? a : c);
        if (state.year - mother.birthYear > 42) return;
        const kidsSoFar = getOfficerChildren(state, a.id).filter(k => (k.parents || []).includes(c.id)).length;
        if (kidsSoFar >= 3 || Math.random() >= 0.3) return;
        const kid = createDescendant(state, a, c);
        if (a.factionId === pf || c.factionId === pf) {
          state.stats.births = (state.stats.births || 0) + 1;
          reports.push({ icon: '🎉', type: 'good', section: 'people', text: `${a.name} 與 ${c.name} 喜獲${kid.gender === 'f' ? '千金' : '麟兒'}「${kid.name}」！大約 ${CHILD_GROW_YEARS} 年後長大成人，就能加入我軍。` });
        }
        addChronicle(state, `【弄璋弄瓦】${a.name} 與 ${c.name} 喜獲${kid.gender === 'f' ? '千金' : '麟兒'}「${kid.name}」！`);
      });
    }
    return reports;
  }

  // ==================== 電腦勢力戰略 AI（調兵前線・聯合出兵・聯合抗衡玩家・計謀外交） ====================
  const AI_SCHEME_NAMES = { fire: '火計', burn_food: '燒糧', rumor: '流言', discord: '離間' };

  // ==================== 🏅 成就與歷屆戰績（存在這支手機，匯出存檔時一起帶走） ====================
  const ACHIEVE_KEY = 'tk_achievements_v1';
  const SCEN_LABEL = { dongzhuo_190: '190 年《反董卓聯盟》', warlords_194: '194 年《群雄割據》', chibi_208: '208 年《赤壁前夜》', three_kingdoms_220: '220 年《三國鼎立》' };
  const hasAll = (state, ids) => ids.every(id => state.officers[id] && state.officers[id].factionId === state.playerFaction);
  const myCityCount = state => getFactionCities(state, state.playerFaction).length;
  const ACHIEVEMENTS = [
    { id: 'first_blood', icon: '⚔️', name: '初試啼聲', desc: '第一次攻下敵方城池', check: s => (s.stats.citiesCaptured || 0) >= 1 },
    { id: 'cities10', icon: '🏯', name: '雄踞一方', desc: '同時擁有 10 座城', check: s => myCityCount(s) >= 10 },
    { id: 'cities14', icon: '🗺️', name: '天下七分', desc: '同時擁有 14 座城', check: s => myCityCount(s) >= 14 },
    { id: 'unify', icon: '🏆', name: '一統天下', desc: '打下全部 20 座城', check: s => s.status === 'victory' && s.victoryType === 'unify' },
    { id: 'hegemony', icon: '👑', name: '霸業天成', desc: '達成「霸業勝利」（14 城＋稱帝）', check: s => s.status === 'victory' && s.victoryType === 'hegemony' },
    { id: 'submission', icon: '🕊️', name: '四海歸心', desc: '達成「天下歸心」勝利', check: s => s.status === 'victory' && s.victoryType === 'submission' },
    { id: 'emperor', icon: '🐉', name: '九五之尊', desc: '登基稱帝', check: s => !!s.imperial },
    { id: 'fast_win', icon: '⚡', name: '速戰速決', desc: '開局 10 年內獲勝', check: s => s.status === 'victory' && (s.year - (s.startYear || s.year)) < 10 },
    { id: 'hard_win', icon: '🔥', name: '天命所歸', desc: '在「困難」難度獲勝', check: s => s.status === 'victory' && s.difficulty === 'hard' },
    { id: 'destroy3', icon: '🏳️', name: '滅國三家', desc: '親手消滅 3 個勢力', check: s => (s.stats.destroyedByMe || 0) >= 3 },
    { id: 'win10', icon: '🎖️', name: '百戰之始', desc: '打贏 10 場戰役', check: s => (s.stats.battlesWon || 0) >= 10 },
    { id: 'win50', icon: '🏅', name: '常勝將軍', desc: '打贏 50 場戰役', check: s => (s.stats.battlesWon || 0) >= 50 },
    { id: 'duel5', icon: '🤺', name: '一騎當千', desc: '單挑贏 5 場', check: s => (s.stats.duelsWon || 0) >= 5 },
    { id: 'underdog', icon: '🐜', name: '以少勝多', desc: '兵力不到敵人一半還打贏', check: s => (s.stats.underdogWins || 0) >= 1 },
    { id: 'iron_wall', icon: '🧱', name: '固若金湯', desc: '守城成功 10 次', check: s => (s.stats.defenseWins || 0) >= 10 },
    { id: 'corps5', icon: '🚩', name: '運籌帷幄', desc: '軍團攻下 5 座城', check: s => (s.stats.corpsCaptures || 0) >= 5 },
    { id: 'recruit20', icon: '🤝', name: '招賢納士', desc: '一局之中招攬 20 位武將', check: s => { const r = s.stats.recap; return !!r && r.everMine.length - r.initialMine >= 20; } },
    { id: 'officers50', icon: '👥', name: '人才濟濟', desc: '麾下同時有 50 位武將', check: s => getFactionOfficers(s, s.playerFaction).length >= 50 },
    { id: 'five_tigers', icon: '🐯', name: '五虎上將', desc: '關羽、張飛、趙雲、馬超、黃忠同時在麾下（開局就湊齊的不算）', check: s => hasAll(s, ['guanyu', 'zhangfei', 'zhaoyun', 'machao', 'huangzhong']) },
    { id: 'taoyuan', icon: '🍑', name: '桃園兄弟', desc: '劉備、關羽、張飛同時在麾下（開局就湊齊的不算）', check: s => hasAll(s, ['liubei', 'guanyu', 'zhangfei']) },
    { id: 'wolong', icon: '🪶', name: '臥龍鳳雛', desc: '諸葛亮、龐統同時在麾下（開局就湊齊的不算）', check: s => hasAll(s, ['zhugeliang', 'pangtong']) },
    { id: 'lubu', icon: '🐎', name: '人中呂布', desc: '把呂布收為我方武將（玩呂布勢力不算）', check: s => hasAll(s, ['lubu']) },
    { id: 'treasure5', icon: '💎', name: '奇珍滿庫', desc: '擁有 5 件寶物', check: s => getFactionTreasures(s, s.playerFaction).length >= 5 },
    { id: 'third_gen', icon: '🏮', name: '萬世一系', desc: '君主傳承到第三代', check: s => (s.stats.successions || 0) >= 2 },
    { id: 'newborn', icon: '👶', name: '喜得麟兒', desc: '麾下夫妻生兒育女', check: s => (s.stats.births || 0) >= 1 },
    { id: 'long_life', icon: '🍵', name: '老當益壯', desc: '麾下有武將活到 80 歲', check: s => !!s.lifespanOn && getFactionOfficers(s, s.playerFaction).some(o => (getOfficerAge(s, o) || 0) >= 80) },
    { id: 'beloved', icon: '❤️', name: '民心所向', desc: '至少 5 座城，而且每座城民心都在 80 以上', check: s => { const cs = getFactionCities(s, s.playerFaction); return !!s.supportOn && cs.length >= 5 && cs.every(c => (c.support || 0) >= 80); } },
    { id: 'liubei10', icon: '🌱', name: '桃園之誓', desc: '用劉備勢力擁有 10 座城', check: s => s.playerFaction === 'liubei' && myCityCount(s) >= 10 },
    { id: 'jiangdong', icon: '⛵', name: '江東霸主', desc: '用孫家勢力拿下建業、吳郡、柴桑（開局就有的不算）', check: s => ['sunjian', 'sunce', 'sunquan'].includes(s.playerFaction) && ['jianye', 'wujun', 'chaisang'].every(id => s.cities[id]?.owner === s.playerFaction) },
    { id: 'win_190', icon: '📜', name: '討董功成', desc: `在 ${SCEN_LABEL.dongzhuo_190} 獲勝`, check: s => s.status === 'victory' && s.scenarioId === 'dongzhuo_190' },
    { id: 'win_194', icon: '📜', name: '群雄之首', desc: `在 ${SCEN_LABEL.warlords_194} 獲勝`, check: s => s.status === 'victory' && s.scenarioId === 'warlords_194' },
    { id: 'win_208', icon: '📜', name: '赤壁風雲', desc: `在 ${SCEN_LABEL.chibi_208} 獲勝`, check: s => s.status === 'victory' && s.scenarioId === 'chibi_208' },
    { id: 'win_220', icon: '📜', name: '三分歸一', desc: `在 ${SCEN_LABEL.three_kingdoms_220} 獲勝`, check: s => s.status === 'victory' && s.scenarioId === 'three_kingdoms_220' }
  ];

  function loadAchievementStore() {
    let st = null;
    try { st = JSON.parse(localStorage.getItem(ACHIEVE_KEY) || 'null'); } catch (e) { st = null; }
    if (!st || typeof st !== 'object') st = {};
    if (!st.unlocked || typeof st.unlocked !== 'object') st.unlocked = {};
    if (!Array.isArray(st.records)) st.records = [];
    return st;
  }

  function saveAchievementStore(st) {
    try { localStorage.setItem(ACHIEVE_KEY, JSON.stringify(st)); } catch (e) {}
  }

  function todayText() {
    const d = new Date();
    return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`;
  }

  // 檢查是否達成新成就，並在一局結束時寫入歷屆戰績；回傳本次新達成的成就
  function checkAchievements(state) {
    if (!state || !state.stats || !state.factions[state.playerFaction]) return [];
    if (!state.gameId) {
      state.gameId = `g${Date.now().toString(36)}${randInt(100, 999)}`;
      // 開局就已經符合的成就（例如劉備本來就有關張）這一局不算，要自己打拚才算
      state.achBaseline = (state.turn || 0) <= 1
        ? ACHIEVEMENTS.filter(a => { try { return !!a.check(state); } catch (e) { return false; } }).map(a => a.id)
        : [];
    }
    const baseline = state.achBaseline || [];
    const store = loadAchievementStore();
    const fresh = [];
    const facName = state.factions[state.playerFaction].name;
    ACHIEVEMENTS.forEach(a => {
      if (store.unlocked[a.id] || baseline.includes(a.id)) return;
      let ok = false;
      try { ok = !!a.check(state); } catch (e) { ok = false; }
      if (ok) {
        store.unlocked[a.id] = { date: todayText(), faction: facName, gameYear: `${state.year}年${state.month}月` };
        fresh.push(a);
      }
    });
    // 歷屆戰績：每局的勝利或戰敗各記一次（繼續遊戲後一統天下會更新同一筆）
    if (state.status === 'victory' || state.status === 'defeat') {
      const result = state.status === 'defeat' ? 'defeat' : (state.victoryType || 'unify');
      const rec = {
        gameId: state.gameId,
        date: todayText(),
        scenario: state.scenarioName || SCEN_LABEL[state.scenarioId] || '',
        faction: facName,
        difficulty: DIFF_CONFIG[state.difficulty]?.label || '普通',
        result,
        years: Math.max(0, state.year - (state.startYear || state.year)),
        cities: myCityCount(state)
      };
      const idx = store.records.findIndex(r => r.gameId === state.gameId);
      if (idx >= 0) {
        if (store.records[idx].result !== result) store.records[idx] = rec;
      } else {
        store.records.unshift(rec);
        if (store.records.length > 50) store.records.length = 50;
      }
    }
    saveAchievementStore(store);
    return fresh;
  }

  function getAchievementBoard() {
    const store = loadAchievementStore();
    return {
      list: ACHIEVEMENTS.map(a => ({ id: a.id, icon: a.icon, name: a.name, desc: a.desc, unlocked: store.unlocked[a.id] || null })),
      unlockedCount: ACHIEVEMENTS.filter(a => store.unlocked[a.id]).length,
      total: ACHIEVEMENTS.length,
      records: store.records.slice()
    };
  }

  // 匯入存檔時，把檔案裡帶來的成就與戰績合併進這支手機
  function mergeAchievementStore(incoming) {
    if (!incoming || typeof incoming !== 'object') return 0;
    const store = loadAchievementStore();
    let added = 0;
    Object.entries(incoming.unlocked || {}).forEach(([id, v]) => {
      if (!store.unlocked[id] && ACHIEVEMENTS.some(a => a.id === id)) { store.unlocked[id] = v; added++; }
    });
    (Array.isArray(incoming.records) ? incoming.records : []).forEach(r => {
      if (r && r.gameId && !store.records.some(x => x.gameId === r.gameId)) store.records.push(r);
    });
    store.records.sort((a, b) => String(b.date).localeCompare(String(a.date)));
    if (store.records.length > 50) store.records.length = 50;
    saveAchievementStore(store);
    return added;
  }

  // ==================== 🏮 民心與民變 ====================
  const CONQUERED_SUPPORT = 35;
  const SUPPORT_REVOLT_LINE = 20;

  function ensureSupportState(state) {
    if (state.supportOn === undefined) state.supportOn = true;
    Object.values(state.cities).forEach(c => {
      if (typeof c.support !== 'number' || !isFinite(c.support)) c.support = 60;
    });
  }

  function changeSupport(state, city, delta) {
    if (!state.supportOn || !city || !delta) return;
    if (typeof city.support !== 'number') city.support = 60;
    city.support = clamp(Math.round(city.support + delta), 0, 100);
  }

  // 民心 60 時收入不變；民心越高收入越多（最多 +20%），越低越少（最少 -30%）
  function getSupportIncomeMul(state, c) {
    if (!state.supportOn) return 1;
    const sp = typeof c.support === 'number' ? c.support : 60;
    return clamp(0.7 + sp * 0.005, 0.7, 1.2);
  }

  // 民心自然會慢慢回到「安定值」：太守政治越高、稱帝之後，安定值越高
  function getSupportTarget(state, c) {
    const gov = c.governorId ? state.officers[c.governorId] : null;
    let target = 55 + (gov ? clamp(Math.round((gov.pol - 60) / 2), -5, 15) : 0);
    if (state.imperial && c.owner === state.playerFaction) target += 5;
    return target;
  }

  function describeSupport(state, c) {
    if (!state.supportOn || !c) return null;
    const sp = typeof c.support === 'number' ? c.support : 60;
    const level = sp >= 70 ? 'high' : sp >= 45 ? 'mid' : sp >= SUPPORT_REVOLT_LINE ? 'low' : 'danger';
    const label = { high: '安居樂業', mid: '平穩', low: '民怨漸起', danger: '民變邊緣' }[level];
    return { value: sp, level, label, target: getSupportTarget(state, c), incomePct: Math.round((getSupportIncomeMul(state, c) - 1) * 100) };
  }

  function processSupport(state, isHarvest, reports) {
    if (!state.supportOn) return;
    ensureSupportState(state);
    const pf = state.playerFaction;
    const hard = state.difficulty === 'hard';
    getFactionCities(state, pf).forEach(c => {
      // 慢慢回到安定值（低於安定值每月回升最多 3 點，高於則每月回落最多 2 點）
      const target = getSupportTarget(state, c);
      const diffV = target - c.support;
      if (diffV > 0) c.support += Math.min(3, diffV);
      else if (diffV < 0) c.support -= Math.min(2, -diffV);
      if (isHarvest) changeSupport(state, c, 3);
      if (c.food === 0 && c.troops > 500) changeSupport(state, c, -5);
      // 低民心提醒（跌破 30 時提醒一次，回到 40 以上才會再提醒）
      if (c.support < 30 && !c.supportWarned) {
        c.supportWarned = true;
        reports.push({ icon: '😠', type: 'bad', text: `【${c.name}】民心只剩 ${c.support}，百姓怨聲載道！收入減少，低於 ${SUPPORT_REVOLT_LINE} 可能發生民變。可以讓武將執行「減稅安民」，或派政治高的武將當太守。` });
      } else if (c.support >= 40) {
        c.supportWarned = false;
      }
      // 民變
      if (c.support < SUPPORT_REVOLT_LINE && Math.random() < 0.3) {
        const lostT = Math.round(c.troops * 0.15);
        const lostG = Math.round(c.gold * 0.3);
        c.troops -= lostT;
        c.gold -= lostG;
        c.morale = Math.max(20, c.morale - 10);
        c.support = Math.min(100, c.support + 12);
        const severe = hard && c.support < SUPPORT_REVOLT_LINE + 5 && c.troops < 3000 && Math.random() < 0.5;
        if (severe && getFactionCities(state, pf).length > 1) {
          const takers = c.adj.map(n => state.cities[n]).filter(n => n && n.owner && n.owner !== pf && state.factions[n.owner])
            .map(n => n.owner);
          if (takers.length > 0) {
            const fid = takers[randInt(0, takers.length - 1)];
            const rest = getFactionCities(state, pf).filter(x => x.id !== c.id);
            const dest = rest.sort((a, b) => b.troops - a.troops)[0];
            getCityOfficers(state, c.id).forEach(o => { o.cityId = dest.id; });
            if (c.governorId) c.governorId = null;
            c.owner = fid;
            c.delegated = false;
            c.support = 50;
            addChronicle(state, `【民變失城】${c.name} 百姓揭竿而起，城中豪強開城投降 ${state.factions[fid].name}！`);
            reports.push({ icon: '🔥', type: 'bad', text: `【${c.name}】爆發大規模民變！城中豪強趁亂開城，投降了 ${state.factions[fid].name}。我方武將已撤往【${dest.name}】。` });
            return;
          }
        }
        addChronicle(state, `【民變】${c.name} 百姓不堪重負，揭竿而起！`);
        reports.push({ icon: '🔥', type: 'bad', text: `【${c.name}】發生民變！兵力 -${lostT.toLocaleString()}、金錢 -${lostG.toLocaleString()}、士氣 -10。${hard ? '（困難難度：民心太低、守軍太少時，城池可能被豪強獻給敵人！）' : ''}` });
      }
    });
  }

  // ==================== 📖 霸業回顧：記錄一局的大事與戰績 ====================
  const CITY_MILESTONES = [5, 10, 14, 20];

  function ensureRecapState(state) {
    if (!state.stats) state.stats = { battlesWon: 0, battlesLost: 0, duelsWon: 0, citiesCaptured: 0 };
    const st = state.stats;
    if (!st.recap) {
      const pf = state.playerFaction;
      const fresh = (state.turn || 1) <= 1;
      const n = getFactionCities(state, pf).length;
      st.recap = {
        fresh,
        startYear: state.year,
        startMonth: state.month,
        milestones: [],
        everMine: getFactionOfficers(state, pf).map(o => o.id),
        initialMine: getFactionOfficers(state, pf).length,
        peakCities: n,
        citySteps: CITY_MILESTONES.filter(k => n >= k),
        firstConquest: (st.citiesCaptured || 0) > 0,
        emperor: !!state.imperial,
        coalition: !!(state.coalition && state.coalition.active),
        aliveFactions: Object.keys(state.factions).filter(f => getFactionCities(state, f).length > 0),
        leaderId: state.factions[pf]?.leaderId || null,
        deadNoted: []
      };
      if (fresh) addMilestone(state, '🚩', `${state.factions[pf]?.name || '我方'} 起兵，踏上爭霸之路（${n} 座城）。`);
      else addMilestone(state, '📌', '從這個月開始記錄霸業回顧（之前的舊存檔沒有紀錄）。');
    }
    return st.recap;
  }

  function addMilestone(state, icon, text) {
    const r = state.stats.recap;
    r.milestones.push({ date: `${state.year}年${state.month}月`, icon, text });
    if (r.milestones.length > 80) r.milestones.splice(1, 1);
  }

  function trackMilestones(state) {
    const r = ensureRecapState(state);
    const pf = state.playerFaction;
    const fac = state.factions[pf];
    if (!fac) return;
    getFactionOfficers(state, pf).forEach(o => { if (!r.everMine.includes(o.id)) r.everMine.push(o.id); });
    const n = getFactionCities(state, pf).length;
    r.peakCities = Math.max(r.peakCities || 0, n);
    if (!r.firstConquest && (state.stats.citiesCaptured || 0) > 0) {
      r.firstConquest = true;
      addMilestone(state, '⚔️', '第一次攻下敵方城池！');
    }
    CITY_MILESTONES.forEach(k => {
      if (n >= k && !r.citySteps.includes(k)) {
        r.citySteps.push(k);
        addMilestone(state, '🏯', k >= GameData.CITIES.length ? `天下 ${k} 座城盡歸版圖！` : `版圖擴張到 ${k} 座城。`);
      }
    });
    if (!r.emperor && state.imperial) {
      r.emperor = true;
      addMilestone(state, '👑', `登基稱帝，國號「${state.imperial.dynastyName || ''}」。`);
    }
    const coOn = !!(state.coalition && state.coalition.active);
    if (coOn && !r.coalition) addMilestone(state, '⚔️', '天下諸侯結成抗衡聯盟，聯手對付我方。');
    r.coalition = coOn;
    const alive = Object.keys(state.factions).filter(f => getFactionCities(state, f).length > 0);
    r.aliveFactions.filter(f => f !== pf && !alive.includes(f)).forEach(f => addMilestone(state, '🏳️', `${state.factions[f]?.name || '某勢力'} 勢力滅亡。`));
    r.aliveFactions = alive;
    if (r.leaderId && fac.leaderId !== r.leaderId) {
      const dead = state.officers[r.leaderId];
      const heir = state.officers[fac.leaderId];
      addMilestone(state, '🕯️', `主公 ${dead ? dead.name : ''} 逝世，由 ${heir ? heir.name : ''} 繼位。`);
    }
    r.leaderId = fac.leaderId;
    r.everMine.forEach(id => {
      const o = state.officers[id];
      if (!o || o.factionId !== '__dead__' || o.diedFactionId !== pf || r.deadNoted.includes(id)) return;
      r.deadNoted.push(id);
      if (o.id === r.leaderId || (o.lea + o.war + o.int) < 240) return;
      addMilestone(state, '🕯️', `名將 ${o.name} 病逝，享年 ${o.diedAge || '?'} 歲。`);
    });
  }

  function getRecap(state) {
    trackMilestones(state);
    const r = state.stats.recap;
    const st = state.stats;
    const months = Math.max(0, (state.year * 12 + state.month) - (r.startYear * 12 + r.startMonth));
    const battles = (st.battlesWon || 0) + (st.battlesLost || 0);
    const top = r.everMine.map(id => state.officers[id]).filter(Boolean)
      .sort((a, b) => (b.merit || 0) - (a.merit || 0)).slice(0, 3)
      .map(o => ({ id: o.id, name: o.name, merit: o.merit || 0, status: o.factionId === state.playerFaction ? '' : o.factionId === '__dead__' ? '已故' : '已離開' }));
    return {
      fresh: r.fresh,
      milestones: r.milestones.slice(),
      years: Math.floor(months / 12),
      months: months % 12,
      battles,
      battlesWon: st.battlesWon || 0,
      winRate: battles > 0 ? Math.round((st.battlesWon || 0) * 100 / battles) : 0,
      duelsWon: st.duelsWon || 0,
      citiesCaptured: st.citiesCaptured || 0,
      peakCities: r.peakCities,
      recruits: Math.max(0, r.everMine.length - r.initialMine),
      top
    };
  }

  // ==================== 🚩 委任軍團 ====================
  const MAX_CORPS = 4;
  const CORPS_POLICIES = {
    defend: { name: '固守', icon: '🛡️', desc: '只防守，把兵力往邊境的城調' },
    attack: { name: '攻略', icon: '⚔️', desc: '遇到勝算高的敵城就自動出兵' },
    target: { name: '指定目標', icon: '🎯', desc: '朝指定的敵城一路打過去' }
  };

  function ensureCorps(state) {
    if (!Array.isArray(state.corps)) state.corps = [];
    const pf = state.playerFaction;
    const seen = new Set();
    state.corps.forEach(cp => {
      cp.cityIds = (cp.cityIds || []).filter(id => {
        if (!state.cities[id] || state.cities[id].owner !== pf || seen.has(id)) return false;
        seen.add(id);
        return true;
      });
    });
    return state.corps;
  }

  function getCityCorps(state, cityId) {
    return (state.corps || []).find(cp => cp.cityIds.includes(cityId)) || null;
  }

  function isCorpsHostile(state, owner) {
    const pf = state.playerFaction;
    return !!owner && owner !== pf && !!state.factions[owner] && !isAllied(state, pf, owner);
  }

  // 都督統率越高，軍團打仗越強（最多 +12%）
  function corpsMul(cmd) {
    if (!cmd) return 1;
    return 1 + clamp((cmd.lea - 50) / 350, 0, 0.12);
  }

  function getCorpsList(state) {
    ensureCorps(state);
    return state.corps.map(cp => ({
      ...cp,
      commander: state.officers[cp.commanderId] || null,
      cities: cp.cityIds.map(id => state.cities[id]),
      policyInfo: CORPS_POLICIES[cp.policy] || CORPS_POLICIES.defend,
      target: cp.targetCityId ? state.cities[cp.targetCityId] : null
    }));
  }

  function saveCorps(state, data) {
    ensureCorps(state);
    const pf = state.playerFaction;
    const cmd = state.officers[data.commanderId];
    if (!cmd || cmd.factionId !== pf || isOfficerGone(cmd)) return { ok: false, msg: '請選一位我方武將擔任都督。' };
    const cityIds = [...new Set(data.cityIds || [])].filter(id => state.cities[id] && state.cities[id].owner === pf);
    if (cityIds.length === 0) return { ok: false, msg: '請至少選一座城加入軍團。' };
    const policy = CORPS_POLICIES[data.policy] ? data.policy : 'defend';
    let targetCityId = null;
    if (policy === 'target') {
      const t = state.cities[data.targetCityId];
      if (!t || t.owner === pf) return { ok: false, msg: '請選一座敵方的城當作目標。' };
      targetCityId = t.id;
    }
    let cp = data.id ? state.corps.find(x => x.id === data.id) : null;
    if (!cp && state.corps.length >= MAX_CORPS) return { ok: false, msg: `軍團最多 ${MAX_CORPS} 個。` };
    // 同一位都督不能同時帶兩個軍團
    const other = state.corps.find(x => x !== cp && x.commanderId === cmd.id);
    if (other) return { ok: false, msg: `${cmd.name} 已經是 ${other.name} 的都督了。` };
    // 城池只能屬於一個軍團：從別的軍團移過來
    state.corps.forEach(x => { if (x !== cp) x.cityIds = x.cityIds.filter(id => !cityIds.includes(id)); });
    if (!cp) {
      state.corpsSeq = (state.corpsSeq || 0) + 1;
      cp = { id: `corps_${state.corpsSeq}` };
      state.corps.push(cp);
    }
    cp.commanderId = cmd.id;
    cp.name = `${cmd.name}軍團`;
    cp.cityIds = cityIds;
    cp.policy = policy;
    cp.targetCityId = targetCityId;
    // 都督移駐軍團的城
    let moved = '';
    if (!cityIds.includes(cmd.cityId)) {
      const dest = cityIds.map(id => state.cities[id]).sort((a, b) => b.troops - a.troops)[0];
      cmd.cityId = dest.id;
      Object.values(state.cities).forEach(c => { if (c.governorId === cmd.id) c.governorId = null; });
      moved = `都督 ${cmd.name} 已移駐【${dest.name}】。`;
    }
    state.corps = state.corps.filter(x => x.cityIds.length > 0);
    addChronicle(state, `【委任軍團】${cp.name}成立，統轄 ${cityIds.length} 城，方針：${CORPS_POLICIES[policy].name}。`);
    return { ok: true, msg: `${cp.name}已就位（${CORPS_POLICIES[policy].icon}${CORPS_POLICIES[policy].name}）。${moved}`, corps: cp };
  }

  function disbandCorps(state, corpsId) {
    ensureCorps(state);
    const cp = state.corps.find(x => x.id === corpsId);
    if (!cp) return { ok: false, msg: '找不到這個軍團。' };
    state.corps = state.corps.filter(x => x !== cp);
    addChronicle(state, `【軍團解散】${cp.name}解散，各城回歸主公親自統轄。`);
    return { ok: true, msg: `${cp.name}已解散，這些城改回由您親自管理。` };
  }

  // 從某城出發，計算到每座城要走幾步（不分敵我）
  function mapDistances(state, fromId) {
    const dist = { [fromId]: 0 };
    const q = [fromId];
    while (q.length) {
      const id = q.shift();
      (state.cities[id]?.adj || []).forEach(n => {
        if (state.cities[n] && dist[n] === undefined) { dist[n] = dist[id] + 1; q.push(n); }
      });
    }
    return dist;
  }

  // 指定目標時：挑出離目標最近、而且緊鄰軍團的敵城
  function corpsNextTargets(state, cp) {
    const goal = state.cities[cp.targetCityId];
    if (!goal) return null;
    const dist = mapDistances(state, goal.id);
    let best = Infinity;
    const list = [];
    cp.cityIds.forEach(id => state.cities[id].adj.forEach(n => {
      const t = state.cities[n];
      if (!t || !isCorpsHostile(state, t.owner)) return;
      const d = dist[n] === undefined ? 99 : dist[n];
      if (d < best) { best = d; list.length = 0; }
      if (d === best && !list.includes(n)) list.push(n);
    }));
    return new Set(list);
  }

  function corpsShiftTroops(state, cp, focusSet) {
    const pf = state.playerFaction;
    const cities = cp.cityIds.map(id => state.cities[id]);
    if (cities.length < 2) return;
    const isFront = c => c.adj.some(n => state.cities[n] && (focusSet && focusSet.size > 0 ? focusSet.has(n) : isCorpsHostile(state, state.cities[n].owner)));
    const dist = {};
    const queue = [];
    cities.forEach(c => { if (isFront(c)) { dist[c.id] = 0; queue.push(c.id); } });
    if (queue.length === 0) return;
    while (queue.length > 0) {
      const id = queue.shift();
      state.cities[id].adj.forEach(n => {
        if (cp.cityIds.includes(n) && dist[n] === undefined) { dist[n] = dist[id] + 1; queue.push(n); }
      });
    }
    const leaderId = state.factions[pf]?.leaderId;
    cities.forEach(c => {
      const d = dist[c.id];
      if (d === undefined || d === 0) return;
      const nextHop = c.adj.map(n => state.cities[n])
        .filter(nc => nc && cp.cityIds.includes(nc.id) && dist[nc.id] !== undefined && dist[nc.id] < d)
        .sort((a, b) => a.troops - b.troops)[0];
      if (!nextHop) return;
      const room = Math.max(0, getCityTroopCap(nextHop) - nextHop.troops);
      const move = Math.min(Math.round((c.troops - 2500) * 0.35), room);
      if (move >= 800) { c.troops -= move; nextHop.troops += move; }
      const foodMove = Math.max(0, Math.min(Math.round(c.food * 0.4), c.food - 1000));
      if (foodMove > 0) { c.food -= foodMove; nextHop.food += foodMove; }
      const frontOffs = getCityOfficers(state, nextHop.id);
      const myOffs = getCityOfficers(state, c.id).filter(o => o.id !== leaderId && o.id !== c.governorId);
      if (frontOffs.length < 3 && myOffs.length > 1) {
        const pick = myOffs.sort((a, b) => (b.lea + b.war) - (a.lea + a.war))[0];
        pick.cityId = nextHop.id;
      }
    });
    // 都督親赴前線
    const cmd = state.officers[cp.commanderId];
    if (cmd && cmd.id !== leaderId && dist[cmd.cityId] !== 0) {
      const front = cities.filter(c => dist[c.id] === 0).sort((a, b) => b.troops - a.troops)[0];
      if (front) {
        cmd.cityId = front.id;
        Object.values(state.cities).forEach(c => { if (c.governorId === cmd.id) c.governorId = null; });
      }
    }
  }

  function corpsAttack(state, cp, cmd, reports) {
    const pf = state.playerFaction;
    const leaderId = state.factions[pf]?.leaderId;
    let focus = null;
    if (cp.policy === 'target') {
      focus = corpsNextTargets(state, cp);
      if (!focus || focus.size === 0) return;
    }
    // 軍團不會每個月都出兵：剛打完仗要休整，平時約一半的月份會找機會進攻
    if ((cp.restUntil || 0) > (state.turn || 0)) return;
    if (Math.random() >= 0.5) return;
    const cities = cp.cityIds.map(id => state.cities[id]);
    const opts = [];
    cities.forEach(c => {
      if (c.troops < 4000 || c.food < 1200) return;
      const offs = getCityOfficers(state, c.id).filter(o => o.id !== leaderId);
      if (offs.length === 0) return;
      c.adj.forEach(nid => {
        const t = state.cities[nid];
        if (!t || !isCorpsHostile(state, t.owner)) return;
        if (focus && !focus.has(t.id)) return;
        const need = 1.45 + (t.defense >= 140 ? 0.2 : 0);
        const tTroops = Math.max(800, t.troops);
        const lead = { city: c, troops: Math.round(c.troops * 0.65) };
        const parts = [lead];
        let power = c.troops * corpsMul(cmd);
        if (power / tTroops < need) {
          cities.filter(h => h.id !== c.id && h.adj.includes(t.id) && h.troops >= 3000 && h.food >= 600)
            .sort((x, y) => y.troops - x.troops).slice(0, 2)
            .forEach(h => {
              if (power / tTroops >= need) return;
              parts.push({ city: h, troops: Math.round(h.troops * 0.5) });
              power += h.troops * 0.75;
            });
        }
        const ratio = power / tTroops;
        if (ratio >= need) opts.push({ target: t, lead, parts, ratio, offs });
      });
    });
    if (opts.length === 0) return;
    const opt = opts.sort((a, b) => b.ratio - a.ratio)[0];
    const t = opt.target;
    const atkOffs = opt.offs.sort((a, b) => (b.id === cp.commanderId) - (a.id === cp.commanderId) || (b.lea + b.war) - (a.lea + a.war)).slice(0, 2);
    const atkIds = atkOffs.map(o => o.id);
    const defName = state.factions[t.owner]?.name || '敵軍';
    const res = resolveAiVsAiBattle(state, opt.lead.city, t, atkIds, opt.lead.troops, Math.round(opt.lead.troops * 0.22), opt.parts.filter(p => p !== opt.lead), { atkMul: corpsMul(cmd) });
    const who = atkOffs.map(o => o.name).join('、');
    cp.restUntil = (state.turn || 0) + 2;
    if (res.won) {
      state.stats.battlesWon++;
      state.stats.citiesCaptured++;
      state.stats.corpsCaptures = (state.stats.corpsCaptures || 0) + 1;
      if (res.destroyed) state.stats.destroyedByMe = (state.stats.destroyedByMe || 0) + 1;
      state.factions[pf].reputation += 6;
      atkIds.forEach(id => { if (state.officers[id]) state.officers[id].merit = (state.officers[id].merit || 0) + 30; });
      cp.cityIds.push(t.id);
      if (state.supportOn) t.support = CONQUERED_SUPPORT;
      let tail = '';
      if (cp.policy === 'target' && t.id === cp.targetCityId) {
        cp.policy = 'defend';
        cp.targetCityId = null;
        tail = '已達成目標，軍團改為「固守」。';
      }
      reports.push({ icon: '🚩', type: 'good', section: 'corps', text: `${cp.name}（${who}）攻下 ${defName} 的【${t.name}】！${res.destroyed ? `${defName} 就此滅亡！` : ''}${tail}` });
    } else {
      state.stats.battlesLost++;
      changeSupport(state, opt.lead.city, -3);
      reports.push({ icon: '🚩', type: 'bad', section: 'corps', text: `${cp.name}（${who}）進攻 ${defName} 的【${t.name}】失利，殘兵退回【${opt.lead.city.name}】。` });
    }
  }

  // 敵軍攻打軍團的城：直接算出結果，不打斷玩家
  function corpsAutoDefend(state, cp, fid, lead, target, atkIds, extras, reports) {
    const cmd = state.officers[cp.commanderId];
    const defMul = corpsMul(cmd) * (cp.policy === 'defend' ? 1.1 : 1);
    const atkName = state.factions[fid]?.name || '敵軍';
    const res = resolveAiVsAiBattle(state, lead.city, target, atkIds, lead.troops, Math.round(lead.troops * 0.22), extras, { defMul });
    if (!reports) return;
    if (res.won) {
      state.stats.battlesLost++;
      cp.cityIds = cp.cityIds.filter(id => id !== target.id);
      reports.push({ icon: '🚩', type: 'bad', section: 'corps', text: `${atkName} 大軍來襲，${cp.name} 守城失利，【${target.name}】失守！` });
    } else {
      state.stats.battlesWon++;
      state.stats.defenseWins = (state.stats.defenseWins || 0) + 1;
      reports.push({ icon: '🚩', type: 'good', section: 'corps', text: `${atkName} 進攻【${target.name}】，被 ${cp.name} 擊退！` });
    }
  }

  function processCorps(state, reports) {
    const pf = state.playerFaction;
    const list = ensureCorps(state);
    const leaderId = state.factions[pf]?.leaderId;
    list.forEach(cp => {
      if (cp.cityIds.length === 0) return;
      let cmd = state.officers[cp.commanderId];
      if (!cmd || cmd.factionId !== pf || isOfficerGone(cmd)) {
        const lost = cmd ? cmd.name : '都督';
        const best = cp.cityIds.flatMap(id => getCityOfficers(state, id))
          .filter(o => o.id !== leaderId && !list.some(x => x !== cp && x.commanderId === o.id))
          .sort((a, b) => (b.lea + b.int) - (a.lea + a.int))[0];
        if (!best) return;
        cp.commanderId = best.id;
        cp.name = `${best.name}軍團`;
        cmd = best;
        reports.push({ icon: '🚩', type: 'info', section: 'corps', text: `${lost} 不在了，由 ${best.name} 接任都督，軍團改名為「${cp.name}」。` });
      }
      if (cp.policy === 'target') {
        const goal = state.cities[cp.targetCityId];
        if (!goal || goal.owner === pf) {
          cp.policy = 'defend';
          cp.targetCityId = null;
          reports.push({ icon: '🚩', type: 'good', section: 'corps', text: `${cp.name} 的目標城池已經是我方的了，軍團改為「固守」。` });
        }
      }
      const domPolicy = cp.policy === 'defend' ? 'balanced' : 'military';
      cp.cityIds.forEach(id => {
        autoDomesticCity(state, id, domPolicy);
        aiBuyFood(state, state.cities[id]);
      });
      const focus = cp.policy === 'target' ? corpsNextTargets(state, cp) : null;
      corpsShiftTroops(state, cp, focus);
      if (cp.policy === 'attack' || cp.policy === 'target') corpsAttack(state, cp, cmd, reports);
    });
    const before = list.length;
    state.corps = list.filter(cp => cp.cityIds.length > 0);
    if (state.corps.length < before) {
      reports.push({ icon: '🚩', type: 'bad', section: 'corps', text: '有軍團失去了所有城池，已經解散。' });
    }
  }

  function aiAtkPower(troops, morale) {
    return troops * (0.7 + (morale || 70) / 150);
  }

  function aiDefPower(city) {
    return city.troops * (0.75 + (city.morale || 70) / 145 + (city.defense || 0) * 0.004);
  }

  function ensureCoalition(state) {
    if (!state.coalition) state.coalition = { active: false, since: 0 };
    return state.coalition;
  }

  // 電腦眼中「可以開戰」的對象（同盟與抗衡聯盟期間的電腦彼此不打）
  function isHostileForAi(state, fid, targetOwner) {
    if (!targetOwner || targetOwner === fid) return false;
    if (isAllied(state, fid, targetOwner)) return false;
    const co = state.coalition;
    if (co && co.active && targetOwner !== state.playerFaction) return false;
    return true;
  }

  // 電腦用閒置金錢補足約 5 個月軍糧，避免大軍斷糧不敢出兵
  function aiBuyFood(state, c) {
    const want = Math.round(c.troops * 0.045) * 5 + 600;
    if (c.food >= want) return;
    const reserve = 1200;
    if (c.gold <= reserve + 100) return;
    const gp = getGrainPrice(state, c);
    const units = Math.min(Math.ceil((want - c.food) / 100), Math.floor((c.gold - reserve) / gp.buyPrice));
    if (units >= 1) {
      c.gold -= units * gp.buyPrice;
      c.food += units * 100;
    }
  }

  // 後方城池把多餘兵力、糧食與武將往前線輸送
  function aiShiftTroops(state, fid) {
    const cities = getFactionCities(state, fid);
    if (cities.length < 2) return;
    const dist = {};
    const queue = [];
    cities.forEach(c => {
      if (c.adj.some(n => state.cities[n] && isHostileForAi(state, fid, state.cities[n].owner))) {
        dist[c.id] = 0;
        queue.push(c.id);
      }
    });
    if (queue.length === 0) return;
    while (queue.length > 0) {
      const id = queue.shift();
      state.cities[id].adj.forEach(n => {
        const nc = state.cities[n];
        if (nc && nc.owner === fid && dist[n] === undefined) {
          dist[n] = dist[id] + 1;
          queue.push(n);
        }
      });
    }
    const leaderId = state.factions[fid]?.leaderId;
    cities.forEach(c => {
      const d = dist[c.id];
      if (d === undefined || d === 0) return;
      const nextHop = c.adj
        .map(n => state.cities[n])
        .filter(nc => nc && nc.owner === fid && dist[nc.id] !== undefined && dist[nc.id] < d)
        .sort((a, b) => a.troops - b.troops)[0];
      if (!nextHop) return;
      const keep = 2500;
      const room = Math.max(0, getCityTroopCap(nextHop) - nextHop.troops);
      const move = Math.min(Math.round((c.troops - keep) * 0.35), room);
      if (move >= 800) {
        c.troops -= move;
        nextHop.troops += move;
      }
      const foodMove = Math.max(0, Math.min(Math.round(c.food * 0.4), c.food - 800));
      if (foodMove > 0) { c.food -= foodMove; nextHop.food += foodMove; }
      const goldMove = Math.max(0, Math.round((c.gold - 1500) * 0.5));
      if (goldMove > 0) { c.gold -= goldMove; nextHop.gold += goldMove; }
      const frontOffs = getCityOfficers(state, nextHop.id);
      const myOffs = getCityOfficers(state, c.id).filter(o => o.id !== leaderId);
      if (frontOffs.length < 3 && myOffs.length > 1) {
        const pick = myOffs.sort((a, b) => (b.lea + b.war) - (a.lea + a.war))[0];
        pick.cityId = nextHop.id;
        if (c.governorId === pick.id) c.governorId = null;
      }
    });
  }

  // 評估所有可攻打的目標：以兵力比判斷，兵力不足時可邀鄰近自家城池助攻
  function aiFindAttacks(state, fid, diff) {
    const cities = getFactionCities(state, fid);
    const co = state.coalition;
    const options = [];
    const graceOver = (state.turn || 1) > (diff.graceTurns || 0);
    cities.forEach(c => {
      if (c.troops < 3400 || c.food < 950) return;
      if (getCityOfficers(state, c.id).length === 0) return;
      c.adj.forEach(nid => {
        const t = state.cities[nid];
        if (!t || !isHostileForAi(state, fid, t.owner)) return;
        const isPlayer = t.owner === state.playerFaction;
        if (isPlayer && !graceOver) return;
        let need = (isPlayer ? diff.playerMargin : diff.attackMargin) + (t.defense >= 140 ? 0.2 : 0);
        if (isPlayer && co && co.active) need -= 0.1;
        const tTroops = Math.max(800, t.troops);
        const lead = { city: c, troops: Math.round(c.troops * 0.65) };
        const parts = [lead];
        let power = c.troops;
        if (power / tTroops < need) {
          // 邀請同樣鄰接目標的自家城池助攻（最多兩城）
          cities
            .filter(h => h.id !== c.id && h.adj.includes(t.id) && h.troops >= 3000 && h.food >= 600)
            .sort((x, y) => y.troops - x.troops)
            .slice(0, 2)
            .forEach(h => {
              if (power / tTroops >= need) return;
              parts.push({ city: h, troops: Math.round(h.troops * 0.5) });
              power += h.troops * 0.75;
            });
        }
        const ratio = power / tTroops;
        if (ratio < need) return;
        let score = ratio;
        if (!isPlayer && getFactionCities(state, t.owner).length <= 2) score *= 1.15; // 優先吞併弱小
        if (isPlayer && co && co.active) score *= 1.3;                                 // 聯合抗衡：集中打玩家
        options.push({ target: t, parts, lead, ratio, score, isPlayer });
      });
    });
    return options.sort((x, y) => y.score - x.score);
  }

  // 執行攻擊：打電腦直接模擬；打玩家則回傳守城戰資料
  function aiExecuteAttack(state, fid, opt, pendingDefense, reports) {
    const { target, parts, lead } = opt;
    const offs = getCityOfficers(state, lead.city.id).sort((a, b) => (b.lea + b.war) - (a.lea + a.war));
    const atkIds = offs.slice(0, 2).map(o => o.id);
    const extras = parts.filter(p => p !== lead);
    const defCorps = opt.isPlayer ? getCityCorps(state, target.id) : null;
    if (defCorps) {
      corpsAutoDefend(state, defCorps, fid, lead, target, atkIds, extras, reports);
      return null;
    }
    if (opt.isPlayer) {
      if (pendingDefense) return null;
      return {
        isPlayerAttacking: false,
        fromCityId: lead.city.id,
        toCityId: target.id,
        attackerOfficerIds: atkIds,
        attackerTroops: lead.troops,
        attackerTroopType: offs[0]?.troop || 'cavalry',
        foodCost: Math.round(lead.troops * 0.22),
        reinforcements: extras.map(p => ({ cityId: p.city.id, troops: p.troops, foodCost: Math.round(p.troops * 0.22) }))
      };
    }
    resolveAiVsAiBattle(state, lead.city, target, atkIds, lead.troops, Math.round(lead.troops * 0.22), extras);
    return null;
  }

  // 玩家坐擁天下過半城池時，電腦諸侯聯合抗衡（普通／困難難度）
  function updateCoalition(state, diff, aiFactions, reports) {
    const co = ensureCoalition(state);
    const total = Object.keys(state.cities).length;
    const mine = getFactionCities(state, state.playerFaction).length;
    const threshold = Math.ceil(total / 2);
    const pname = state.factions[state.playerFaction]?.name || '我方';
    if (!diff.coalition) {
      co.active = false;
      return;
    }
    if (!co.active && mine >= threshold && aiFactions.length >= 2) {
      co.active = true;
      co.since = state.turn;
      // 電腦之間的舊盟約不受影響；與玩家的盟約有一半機率被撕毀
      const betrayed = [];
      aiFactions.forEach(fid => {
        if (isAllied(state, fid, state.playerFaction) && Math.random() < 0.5) {
          const idx = state.alliances.findIndex(x => (x.a === fid && x.b === state.playerFaction) || (x.b === fid && x.a === state.playerFaction));
          if (idx >= 0) state.alliances.splice(idx, 1);
          betrayed.push(state.factions[fid].name);
        }
      });
      addChronicle(state, `【群雄合縱】天下諸侯畏懼 ${pname} 坐擁 ${mine} 城，暫棄前嫌結成抗衡聯盟！`);
      reports.push({ icon: '⚔️', type: 'bad', text: `天下諸侯畏懼我方勢大（已佔 ${mine} 城），暫時停止彼此征戰，結成「抗衡聯盟」共同對付我方！${betrayed.length > 0 ? `其中 ${betrayed.join('、')} 撕毀了與我方的盟約。` : ''}（我方城池少於 ${threshold - 2} 座時聯盟才會瓦解）` });
    } else if (co.active && (mine < threshold - 2 || aiFactions.length < 2)) {
      co.active = false;
      addChronicle(state, `【聯盟瓦解】抗衡 ${pname} 的諸侯聯盟各懷鬼胎，宣告解散！`);
      reports.push({ icon: '🕊️', type: 'good', text: '諸侯的「抗衡聯盟」已經瓦解，各勢力重新開始互相征戰。' });
    }
  }

  // 電腦對玩家施展計謀或挖角
  function aiPlotAgainstPlayer(state, fid, diff, reports) {
    const pf = state.playerFaction;
    if (isAllied(state, fid, pf)) return;
    const co = state.coalition;
    const chance = diff.aiPlotRate * (co && co.active ? 1.5 : 1);
    if (Math.random() >= chance) return;
    const fac = state.factions[fid];
    const pairs = [];
    getFactionCities(state, fid).forEach(c => c.adj.forEach(n => {
      const t = state.cities[n];
      if (t && t.owner === pf) pairs.push({ src: c, tgt: t });
    }));
    if (pairs.length === 0) return;
    const { src, tgt } = pairs[randInt(0, pairs.length - 1)];
    const agents = getReadyOfficers(state, src.id);
    if (agents.length === 0) return;

    // 挖角：鎖定忠誠度偏低的武將
    const leaderId = state.factions[pf]?.leaderId;
    const poachable = getCityOfficers(state, tgt.id).filter(o => o.id !== leaderId && (o.loyalty || 75) < 72);
    if (poachable.length > 0 && Math.random() < 0.45) {
      const victim = poachable.sort((a, b) => a.loyalty - b.loyalty)[0];
      const agent = agents.sort((a, b) => b.cha - a.cha)[0];
      const rate = clamp((75 - victim.loyalty) * 0.025 + (agent.cha - 70) * 0.005, 0.05, 0.6);
      agent.acted = true;
      const oldLoyalty = victim.loyalty;
      if (Math.random() < rate) {
        victim.factionId = fid;
        victim.cityId = src.id;
        victim.loyalty = 72;
        victim.acted = true;
        if (tgt.governorId === victim.id) tgt.governorId = null;
        syncOfficerTreasuresOwner(state, victim.id, fid);
        addChronicle(state, `【良禽擇木】${fac.name} 的 ${agent.name} 說動 ${victim.name} 離開我方，投奔【${src.name}】！`);
        reports.push({ icon: '🏃', type: 'bad', text: `${fac.name} 的 ${agent.name} 暗中招攬，【${tgt.name}】的 ${victim.name}（原忠誠 ${oldLoyalty}）投奔敵營！小提醒：常賞賜、封官可提高武將忠誠，避免被挖角。` });
      } else {
        victim.loyalty = clamp(victim.loyalty + 3, 0, 100);
        reports.push({ icon: '🛡️', type: 'good', text: `${fac.name} 派 ${agent.name} 暗中招攬【${tgt.name}】的 ${victim.name}，被嚴詞拒絕！` });
      }
      return;
    }

    // 計謀：火計、燒糧、流言、離間
    if (src.gold < 400) return;
    const types = ['fire', 'burn_food', 'rumor', 'discord'];
    const type = types[randInt(0, types.length - 1)];
    const agent = agents.sort((a, b) => b.int - a.int)[0];
    const before = { food: tgt.food, troops: tgt.troops, defense: tgt.defense, morale: tgt.morale };
    const res = doScheme(state, src.id, tgt.id, agent.id, type);
    if (!res.ok) return;
    const sName = AI_SCHEME_NAMES[type];
    if (!res.success) {
      reports.push({ icon: '🛡️', type: 'good', text: `${fac.name} 的 ${agent.name} 企圖對【${tgt.name}】施展「${sName}」，被我軍識破！` });
      return;
    }
    const bits = [];
    if (before.food > tgt.food) bits.push(`糧草 -${(before.food - tgt.food).toLocaleString()}`);
    if (before.troops > tgt.troops) bits.push(`兵力 -${(before.troops - tgt.troops).toLocaleString()}`);
    if (before.defense > tgt.defense) bits.push(`城防 -${before.defense - tgt.defense}`);
    if (before.morale > tgt.morale) bits.push(`士氣 -${before.morale - tgt.morale}`);
    if (type === 'discord') bits.push('城中武將忠誠度下降，小心被挖角');
    addChronicle(state, `【敵軍${sName}】${fac.name} 的 ${agent.name} 對我方【${tgt.name}】施展${sName}得手！`);
    reports.push({ icon: type === 'discord' || type === 'rumor' ? '🗣️' : '🔥', type: 'bad', text: `${fac.name} 的 ${agent.name} 對【${tgt.name}】施展「${sName}」得手：${bits.join('、') || '我軍受到騷擾'}。` });
  }

  // 電腦之間結盟、向玩家求盟、背棄盟約
  function aiDiplomacy(state, aiFactions, diff, reports) {
    const pf = state.playerFaction;
    const co = state.coalition;
    const troopsOf = fid => getFactionCities(state, fid).reduce((s, c) => s + c.troops, 0);
    const neighborsOf = fid => {
      const set = new Set();
      getFactionCities(state, fid).forEach(c => c.adj.forEach(n => {
        const o = state.cities[n]?.owner;
        if (o && o !== fid) set.add(o);
      }));
      return [...set];
    };
    let offer = null;

    aiFactions.forEach(fid => {
      const fac = state.factions[fid];
      const myTroops = troopsOf(fid);
      const nbs = neighborsOf(fid);

      // 背棄與玩家的盟約
      if (isAllied(state, fid, pf)) {
        const breakChance = co && co.active ? 0.15 : diff.aiPlotRate * 0.25;
        if (Math.random() < breakChance) {
          const idx = state.alliances.findIndex(x => (x.a === fid && x.b === pf) || (x.b === fid && x.a === pf));
          if (idx >= 0) {
            state.alliances.splice(idx, 1);
            addChronicle(state, `【背信棄義】${fac.name} 撕毀與我方的盟約！`);
            reports.push({ icon: '💔', type: 'bad', text: `${fac.name} 背棄盟約，與我方斷交！邊境要多加防備。` });
          }
        }
        return;
      }
      if (co && co.active) return;

      // 遇到強敵時，與同樣受威脅的其他電腦勢力結盟
      const strong = nbs.find(o => o !== pf && troopsOf(o) > myTroops * 1.3);
      const strongPlayer = nbs.includes(pf) && troopsOf(pf) > myTroops * 1.3;
      const hugeThreat = nbs.some(o => troopsOf(o) > myTroops * 1.8);
      if ((strong || strongPlayer) && Math.random() < (hugeThreat ? 0.12 : 0.05)) {
        const enemy = strong || pf;
        const partner = aiFactions.find(o => o !== fid && o !== enemy && !isAllied(state, fid, o) && neighborsOf(o).includes(enemy));
        if (partner) {
          state.alliances.push({ a: fid, b: partner, turns: 6 });
          addChronicle(state, `【合縱連橫】${fac.name} 與 ${state.factions[partner].name} 結為同盟，共抗 ${state.factions[enemy].name}！`);
          if (enemy === pf) {
            reports.push({ icon: '🤝', type: 'bad', text: `${fac.name} 與 ${state.factions[partner].name} 結為同盟，聯手對抗我方！` });
          }
          return;
        }
      }

      // 弱小鄰國主動向玩家求盟（每月最多一件）
      if (!offer && nbs.includes(pf) && troopsOf(pf) > myTroops * 1.2 && Math.random() < 0.05) {
        offer = { factionId: fid, factionName: fac.name };
      }
    });
    return offer;
  }

  function acceptAllianceOffer(state, factionId) {
    const pf = state.playerFaction;
    if (!state.factions[factionId] || getFactionCities(state, factionId).length === 0) return { ok: false, msg: '對方勢力已不存在。' };
    if (isAllied(state, pf, factionId)) return { ok: false, msg: '雙方已是同盟。' };
    state.alliances.push({ a: pf, b: factionId, turns: 6 });
    state.factions[pf].reputation = (state.factions[pf].reputation || 50) + 3;
    addChronicle(state, `【秦晉之好】${state.factions[factionId].name} 主動求盟，與 ${state.factions[pf].name} 締結 6 個月同盟！`);
    return { ok: true, msg: `已與 ${state.factions[factionId].name} 締結 6 個月同盟，期間互不侵犯（名聲 +3）！` };
  }

  function advanceTurn(state) {
    const aiReports = [];
    ensureRecapState(state);
    // 1. 先執行玩家設定「委任太守」的城池自動內政（軍團的城由軍團處理）
    ensureCorps(state);
    getFactionCities(state, state.playerFaction).forEach(c => {
      if (getCityCorps(state, c.id)) return;
      if (c.delegated || (c.policy && c.policy !== 'manual')) {
        autoDomesticCity(state, c.id);
      }
    });
    // 委任軍團：自動內政、調兵與出征
    processCorps(state, aiReports);

    // 2. 電腦勢力執行內政與征戰（可能產生攻打玩家的守城戰！）
    let pendingDefense = null;
    const diff = DIFF_CONFIG[state.difficulty] || DIFF_CONFIG.normal;
    const aiFactions = Object.keys(state.factions).filter(fid => fid !== state.playerFaction && getFactionCities(state, fid).length > 0);

    updateCoalition(state, diff, aiFactions, aiReports);

    for (const fid of aiFactions) {
      if (getFactionCities(state, fid).length === 0) continue;
      // 先施展計謀／挖角（武將尚未被內政佔用）
      aiPlotAgainstPlayer(state, fid, diff, aiReports);

      const cities = getFactionCities(state, fid);
      // 電腦內政、補足軍糧與尋才
      cities.forEach(c => {
        aiBuyFood(state, c);
        autoDomesticCity(state, c.id);
        const freeLocal = getFreeOfficersInCity(state, c.id);
        if (freeLocal.length > 0 && Math.random() < 0.22) {
          const picked = freeLocal[0];
          picked.factionId = fid;
          picked.cityId = c.id;
          picked.loyalty = 86;
          addChronicle(state, `【人才投效】在野名將【${picked.name}】投靠了 ${state.factions[fid].name}！`);
        }
      });

      // 後方兵糧與武將往前線集結
      aiShiftTroops(state, fid);

      // 評估出兵（以實際戰力估算勝算，可多城聯合出兵，不會盲目送頭）
      const sizePenalty = clamp(1.2 - getFactionCities(state, fid).length * 0.06, 0.4, 1.1); // 版圖越大越難兼顧，避免一家獨大太快
      if (Math.random() < diff.aiAggression * sizePenalty) {
        const options = aiFindAttacks(state, fid, diff);
        const usedCities = new Set();
        const usedTargets = new Set();
        let launched = 0;
        for (const opt of options) {
          if (launched >= diff.maxAttacks) break;
          if (usedTargets.has(opt.target.id) || opt.parts.some(p => usedCities.has(p.city.id))) continue;
          if (opt.target.owner === fid) continue;
          if (opt.isPlayer && pendingDefense && !getCityCorps(state, opt.target.id)) continue;
          const pd = aiExecuteAttack(state, fid, opt, pendingDefense, aiReports);
          if (pd) pendingDefense = pd;
          opt.parts.forEach(p => usedCities.add(p.city.id));
          usedTargets.add(opt.target.id);
          launched++;
        }
      }
    }

    const allianceOffer = aiDiplomacy(state, aiFactions.filter(fid => getFactionCities(state, fid).length > 0), diff, aiReports);

    // 3. 推進月份、年份、同盟剩餘回合與季節收成
    state.turn++;
    state.month++;
    if (state.month > 12) {
      state.month = 1;
      state.year++;
    }

    // 同盟倒數
    for (let i = state.alliances.length - 1; i >= 0; i--) {
      state.alliances[i].turns--;
      if (state.alliances[i].turns <= 0) {
        const al = state.alliances[i];
        addChronicle(state, `【盟約期滿】${state.factions[al.a]?.name} 與 ${state.factions[al.b]?.name} 的同盟關係已到期結束。`);
        state.alliances.splice(i, 1);
      }
    }

    // 城門內應倒數
    Object.values(state.cities).forEach(c => {
      if ((c.sabotageTurns || 0) > 0) {
        c.sabotageTurns--;
        if (c.sabotageTurns <= 0) {
          c.sabotagedBy = null;
          c.sabotageTurns = 0;
        }
      }
    });

    // 大牢俘虜每回合忠誠下降＋極低機率越獄
    const prison = ensurePrison(state);
    const prisonEscapes = [];
    for (let i = prison.length - 1; i >= 0; i--) {
      const p = prison[i];
      const off = state.officers[p.officerId];
      if (!off) { prison.splice(i, 1); continue; }
      off.loyalty = clamp((off.loyalty || 75) - randInt(4, 7), 15, 100);
      const held = (state.turn || 1) - (p.capturedTurn || 1);
      if (held >= 4 && off.loyalty >= 65 && Math.random() < 0.06) {
        prison.splice(i, 1);
        const origCities = p.origFactionId ? getFactionCities(state, p.origFactionId) : [];
        if (origCities.length > 0) {
          off.factionId = p.origFactionId;
          off.cityId = origCities[0].id;
          syncOfficerTreasuresOwner(state, p.officerId, p.origFactionId);
        } else {
          off.factionId = null;
          off.cityId = Object.keys(state.cities)[randInt(0, Object.keys(state.cities).length - 1)];
          syncOfficerTreasuresOwner(state, p.officerId, null);
        }
        prisonEscapes.push(off.name);
        addChronicle(state, `【大牢越獄】俘將【${off.name}】趁夜色逃出我軍大牢！`);
      }
    }

    // 雲遊黑市商人來訪與離去
    let merchantArrived = null;
    if (state.merchant) {
      const mCity = state.cities[state.merchant.cityId];
      if (state.turn > state.merchant.expiresTurn || !mCity || mCity.owner !== state.playerFaction) {
        state.merchant = null;
      }
    }
    if (!state.merchant && state.turn >= 2 && Math.random() < 0.34) {
      merchantArrived = spawnMerchant(state);
    }

    // 每月稅收、兵糧維護與豐收季（平衡維護費 0.045，稱帝後稅糧再 +15%！）
    const isHarvest = state.month === 7 || state.month === 10;
    const isTaxSeason = state.month === 1 || state.month === 4 || state.month === 7 || state.month === 10;
    let playerGoldInc = 0, playerFoodInc = 0;

    Object.values(state.cities).forEach(c => {
      const isPlayerCity = c.owner === state.playerFaction;
      const mul = isPlayerCity ? diff.playerResMul : diff.aiResMul;
      const impMul = (isPlayerCity && state.imperial) ? 1.15 : 1.0;
      const mktMul = hasBuilding(c, 'market') ? 1.45 : 1.0;
      const grnMul = hasBuilding(c, 'granary') ? 1.45 : 1.0;
      const supMul = isPlayerCity ? getSupportIncomeMul(state, c) : 1;
      const goldGain = Math.round((105 + c.comm * 4.4) * (isTaxSeason ? 1.5 : 0.78) * mul * impMul * mktMul * supMul);
      const foodGain = Math.round((isHarvest ? (460 + c.agri * 12.5) : (165 + c.agri * 3.8)) * mul * impMul * grnMul * supMul);
      const upkeep = Math.round(c.troops * 0.045);
      c.gold += goldGain;
      c.food = Math.max(0, c.food + foodGain - upkeep);
      if (c.food === 0 && c.troops > 500) {
        c.morale = Math.max(25, c.morale - 6);
      }
      if (isPlayerCity) {
        playerGoldInc += goldGain;
        playerFoodInc += (foodGain - upkeep);

        // 神兵鍛造坊：每年 4 月與 10 月高機率鍛造神兵入庫！
        if (hasBuilding(c, 'forge') && (state.month === 4 || state.month === 10) && Math.random() < 0.75) {
          const tr = ensureTreasures(state);
          const unowned = (GameData.TREASURES || []).filter(t => !tr[t.id].holderId && !tr[t.id].ownerFaction);
          if (unowned.length > 0) {
            const forged = unowned[Math.floor(Math.random() * unowned.length)];
            tr[forged.id].ownerFaction = state.playerFaction;
            addChronicle(state, `【神兵出世】${c.name}「神兵鍛造坊」成功鑄成名器【${forged.icon}${forged.name}】收入國庫！`);
          } else {
            c.gold += 350;
            addChronicle(state, `【名坊進貢】${c.name}「神兵鍛造坊」售出精良軍械，進帳 +350 金！`);
          }
        }
      }
    });

    // 民心：每月變化與民變
    processSupport(state, isHarvest, aiReports);

    // 武將壽命：成年登場、病重、過世與繼位、添丁
    processLifespan(state).forEach(r => aiReports.push(r));

    // 重置所有武將行動狀態
    Object.values(state.officers).forEach(o => { o.acted = false; });

    // 檢查歷史事件；沒有歷史事件時，平均約每 3 個月發生一件「天下奇聞」
    let triggeredEvent = null;
    if (!pendingDefense && getFactionCities(state, state.playerFaction).length > 0) {
      const api = makeEventApi(state);
      for (const ev of GameData.HISTORICAL_EVENTS) {
        if (state.triggeredEvents.includes(ev.id)) continue;
        let ok = false;
        try { ok = state.turn >= ev.minTurn && ev.condition(state, api); } catch (e) { ok = false; }
        if (ok && Math.random() < 0.52) {
          state.triggeredEvents.push(ev.id);
          triggeredEvent = ev;
          break;
        }
      }
      if (!triggeredEvent) triggeredEvent = rollRandomEvent(state, api);
      if (triggeredEvent) state.lastEventTurn = state.turn;
    }

    trackMilestones(state);
    checkEndState(state);
    autoSave(state);

    return {
      isHarvest,
      playerGoldInc,
      playerFoodInc,
      pendingDefense,
      triggeredEvent,
      prisonEscapes,
      merchantArrived,
      aiReports,
      allianceOffer,
      advisorReport: getAdvisorReport(state)
    };
  }

  function resolveAiVsAiBattle(state, fromCity, toCity, atkIds, sendTroops, foodCost, extraParts = [], mods = {}) {
    fromCity.troops = Math.max(200, fromCity.troops - sendTroops);
    fromCity.food = Math.max(0, fromCity.food - foodCost);

    let atkPower = aiAtkPower(sendTroops, fromCity.morale);
    (extraParts || []).forEach(p => {
      const send = Math.min(p.troops, Math.max(0, p.city.troops - 500));
      p.city.troops -= send;
      p.city.food = Math.max(0, p.city.food - Math.round(send * 0.22));
      sendTroops += send;
      atkPower += aiAtkPower(send, p.city.morale);
    });
    if ((extraParts || []).length > 0) atkPower *= 1.08;
    atkPower *= (0.9 + Math.random() * 0.25) * (mods.atkMul || 1);
    const defPower = aiDefPower(toCity) * (0.9 + Math.random() * 0.25) * (mods.defMul || 1);

    const atkName = state.factions[fromCity.owner].name;
    const defName = state.factions[toCity.owner].name;

    if (atkPower > defPower) {
      const oldOwner = toCity.owner;
      const survivors = Math.max(800, Math.round(sendTroops * (1 - defPower / (atkPower * 1.45))));
      toCity.owner = fromCity.owner;
      toCity.troops = survivors;
      toCity.morale = 75;
      toCity.defense = Math.max(25, Math.round(toCity.defense * 0.7));

      atkIds.forEach(id => {
        if (state.officers[id]) state.officers[id].cityId = toCity.id;
      });

      const rest = getFactionCities(state, oldOwner);
      Object.values(state.officers).forEach(o => {
        if (o.cityId === toCity.id && o.factionId === oldOwner) {
          if (rest.length > 0) o.cityId = rest[0].id;
          else if (Math.random() < 0.5) { o.factionId = fromCity.owner; o.loyalty = 78; }
          else o.factionId = null;
        }
      });

      addChronicle(state, `【天下易幟】${atkName} 揮軍攻下 ${defName} 的【${toCity.name}】！`);
      if (rest.length === 0) {
        addChronicle(state, `【諸侯覆滅】${defName} 勢力已被 ${atkName} 徹底消滅！`);
      }
      return { won: true, oldOwner, destroyed: rest.length === 0 };
    } else {
      toCity.troops = Math.max(500, Math.round(toCity.troops * 0.65));
      toCity.defense = Math.max(25, Math.round(toCity.defense * 0.9));
      fromCity.troops += Math.round(sendTroops * 0.35);
      addChronicle(state, `【僵持不下】${atkName} 進攻【${toCity.name}】遭 ${defName} 頑強擊退！`);
      return { won: false, oldOwner: toCity.owner, destroyed: false };
    }
  }

  // 勝敗判定：一統天下（全部城池）、霸業勝利（七成城池＋稱帝）、天下歸心（其餘勢力全數投降或覆滅）
  function getVictoryRules() {
    const total = GameData.CITIES.length;
    return { total, hegemonyCities: Math.ceil(total * 0.7) };
  }

  function checkEndState(state) {
    if (state.status !== 'playing') return state.status;
    const pf = state.playerFaction;
    const ownCount = getFactionCities(state, pf).length;
    const { total, hegemonyCities } = getVictoryRules();
    if (ownCount === 0) {
      state.status = 'defeat';
      return state.status;
    }
    if (ownCount >= total) {
      state.status = 'victory';
      state.victoryType = 'unify';
      return state.status;
    }
    if (!state.continuedAfterVictory) {
      const rivals = Object.keys(state.factions).filter(fid => fid !== pf && getFactionCities(state, fid).length > 0);
      if (rivals.length === 0) {
        state.status = 'victory';
        state.victoryType = 'submission';
      } else if (state.imperial && ownCount >= hegemonyCities) {
        state.status = 'victory';
        state.victoryType = 'hegemony';
      }
    }
    return state.status;
  }

  // 霸業勝利／天下歸心後選擇繼續遊戲，直到一統天下
  function continueAfterVictory(state) {
    if (state.status !== 'victory' || state.victoryType === 'unify') return false;
    state.continuedAfterVictory = true;
    state.status = 'playing';
    addChronicle(state, '【再續霸業】主公決意揮師再進，誓要廿城盡歸版圖！');
    autoSave(state);
    return true;
  }

  // 事件可用的小工具
  function makeEventApi(state) {
    const pf = state.playerFaction;
    const enemyNeighbors = () => {
      const list = [];
      getFactionCities(state, pf).forEach(c => c.adj.forEach(n => {
        const t = state.cities[n];
        if (t && t.owner && t.owner !== pf && !isAllied(state, pf, t.owner) && !list.includes(t)) list.push(t);
      }));
      return list;
    };
    return {
      getCapital: (fid) => getCapital(state, fid),
      getCityOfficers: (cid) => getCityOfficers(state, cid),
      getFactionCities: (fid) => getFactionCities(state, fid),
      getFactionOfficers: (fid) => getFactionOfficers(state, fid),
      getEnemyNeighborCities: (fid) => getEnemyNeighborCities(state, fid),
      factionAlive: (fid) => !!state.factions[fid] && getFactionCities(state, fid).length > 0,
      isMine: (oid) => !!state.officers[oid] && state.officers[oid].factionId === pf,
      isGone: (o) => isOfficerGone(o),
      ownsCity: (cid) => state.cities[cid]?.owner === pf,
      isFrontier: (c) => c.adj.some(n => state.cities[n] && state.cities[n].owner !== pf),
      hasEnemyNeighbor: () => enemyNeighbors().length > 0,
      randomEnemyNeighbor: () => { const l = enemyNeighbors(); return l.length > 0 ? l[randInt(0, l.length - 1)] : null; },
      // 武將軼事用
      myOfficers: () => getFactionOfficers(state, pf),
      leaderId: () => state.factions[pf]?.leaderId,
      hasBond: (a, b) => ensureBonds(state).some(x => (x.a === a && x.b === b) || (x.a === b && x.b === a)),
      addBond: (a, b, type, label) => { ensureBonds(state).push({ a, b, type, label }); },
      age: (o) => getOfficerAge(state, o),
      freeOfficers: () => Object.values(state.officers).filter(o => o.factionId === null && !isOfficerGone(o) && o.cityId),
      pick: (arr) => arr[randInt(0, arr.length - 1)],
      randInt: (a, b) => randInt(a, b)
    };
  }

  // 天下奇聞：好事與壞事約各半，同一件事至少間隔一年才會再發生
  function rollRandomEvent(state, api) {
    const pool = GameData.RANDOM_EVENTS || [];
    if (pool.length === 0) return null;
    if ((state.turn || 0) < 3) return null;
    if ((state.turn - (state.lastEventTurn || 0)) < 2) return null;
    if (Math.random() >= 0.45) return null;
    const cities = getFactionCities(state, state.playerFaction);
    if (cities.length === 0) return null;
    const recent = state.recentRandomEvents || {};
    // 約三分之一改為「武將軼事」（總次數不變）
    if (Math.random() < 0.34) {
      const opool = (GameData.OFFICER_EVENTS || []).filter(ev => (state.turn - (recent[ev.id] || -99)) >= 12);
      for (let i = opool.length - 1; i > 0; i--) { const j = randInt(0, i); [opool[i], opool[j]] = [opool[j], opool[i]]; }
      for (const def of opool) {
        let built = null;
        try { built = def.build(state, api); } catch (e) { built = null; }
        if (!built) continue;
        state.recentRandomEvents = { ...recent, [def.id]: state.turn };
        const cid = built.cityId && state.cities[built.cityId]?.owner === state.playerFaction ? built.cityId : cities[0].id;
        return { id: def.id, kind: 'officer', mood: def.mood, ...built, cityId: cid };
      }
    }
    const wantMood = Math.random() < 0.5 ? 'good' : 'bad';
    const usable = pool.filter(ev => (!ev.months || ev.months.includes(state.month)) && (state.turn - (recent[ev.id] || -99)) >= 12);
    let picks = usable.filter(ev => ev.mood === wantMood || ev.mood === 'mixed');
    if (picks.length === 0) picks = usable;
    if (picks.length === 0) return null;
    const def = picks[randInt(0, picks.length - 1)];
    const city = cities[randInt(0, cities.length - 1)];
    const built = def.build(state, api, city);
    if (state.supportOn) addSupportToChoices(def, built);
    state.recentRandomEvents = { ...recent, [def.id]: state.turn };
    return { id: def.id, kind: 'random', mood: def.mood, cityId: city.id, ...built };
  }

  // 天下奇聞對民心的影響：壞事不處理民心大跌，處理了民心小升
  function addSupportToChoices(def, built) {
    (built.choices || []).forEach(ch => {
      let d = 0;
      const lb = ch.label || '';
      if (def.mood === 'bad') d = /不處理|置之不理/.test(lb) ? -8 : 3;
      else if (/減免賦稅/.test(lb)) d = 8;
      else if (/歸鄉/.test(lb)) d = 4;
      else if (/收容/.test(lb)) d = 5;
      else if (/拒於城外/.test(lb)) d = -5;
      if (!d) return;
      ch.supportDelta = d;
      ch.desc = `${ch.desc}、民心 ${d > 0 ? '+' : ''}${d}`;
    });
  }

  function applyEventChoice(state, eventObj, choiceIdx) {
    const choice = eventObj.choices[choiceIdx];
    if (!choice) return '';
    let msg = choice.effect(state, makeEventApi(state)) || '';
    if (choice.supportDelta && eventObj.cityId && state.cities[eventObj.cityId]?.owner === state.playerFaction) {
      changeSupport(state, state.cities[eventObj.cityId], choice.supportDelta);
      msg += `（${state.cities[eventObj.cityId].name} 民心 ${choice.supportDelta > 0 ? '+' : ''}${choice.supportDelta}）`;
    }
    addChronicle(state, `【${eventObj.title}】${msg}`);
    autoSave(state);
    return msg;
  }

  // ==================== 自動與手動存讀檔 ====================
  function makeSavePayload(state) {
    const ownCities = getFactionCities(state, state.playerFaction).length;
    return {
      savedAt: new Date().toLocaleString('zh-TW', { hour12: false }),
      meta: {
        scenarioName: state.scenarioName,
        factionName: state.factions[state.playerFaction]?.name || '未知勢力',
        year: state.year,
        month: state.month,
        cities: ownCities,
        difficulty: DIFF_CONFIG[state.difficulty]?.label || '普通'
      },
      state
    };
  }

  function autoSave(state) {
    try {
      localStorage.setItem(SAVE_AUTO_KEY, JSON.stringify(makeSavePayload(state)));
      return true;
    } catch (e) {
      return false;
    }
  }

  function getAutoSaveMeta() {
    try {
      const raw = localStorage.getItem(SAVE_AUTO_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return { savedAt: parsed.savedAt, ...parsed.meta };
    } catch (e) {
      return null;
    }
  }

  function loadAutoSave() {
    try {
      const raw = localStorage.getItem(SAVE_AUTO_KEY);
      return raw ? JSON.parse(raw).state : null;
    } catch (e) {
      return null;
    }
  }

  function saveSlot(slotNum, state) {
    try {
      localStorage.setItem(SAVE_SLOT_PREFIX + slotNum, JSON.stringify(makeSavePayload(state)));
      return true;
    } catch (e) {
      return false;
    }
  }

  function getSlotMeta(slotNum) {
    try {
      const raw = localStorage.getItem(SAVE_SLOT_PREFIX + slotNum);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return { savedAt: parsed.savedAt, ...parsed.meta };
    } catch (e) {
      return null;
    }
  }

  function loadSlot(slotNum) {
    try {
      const raw = localStorage.getItem(SAVE_SLOT_PREFIX + slotNum);
      return raw ? JSON.parse(raw).state : null;
    } catch (e) {
      return null;
    }
  }

  // ==================== 存檔備份：匯出成檔案、在別的裝置匯入 ====================
  const EXPORT_MARK = 'sanguo-qunxiong-save';

  function exportSaveText(state) {
    const payload = makeSavePayload(state);
    return JSON.stringify({ format: EXPORT_MARK, version: 1, ...payload, achievements: loadAchievementStore() });
  }

  function getExportFileName(state) {
    // 用英數檔名，避免部分手機或瀏覽器把中文檔名改成「download」而遺失副檔名
    const mm = String(state.month).padStart(2, '0');
    return `sanguo-save-${state.year}-${mm}.json`;
  }

  function importSaveText(text) {
    let parsed;
    try {
      parsed = JSON.parse(String(text || '').replace(/^\uFEFF/, ''));
    } catch (e) {
      return { ok: false, msg: '這個檔案不是遊戲存檔（無法讀取內容）。' };
    }
    const st = parsed && (parsed.format === EXPORT_MARK || parsed.meta) ? parsed.state : null;
    if (!st || !st.cities || !st.factions || !st.officers || !st.playerFaction) {
      return { ok: false, msg: '這個檔案不是本遊戲的存檔，請確認選對了檔案。' };
    }
    const achAdded = parsed.achievements ? mergeAchievementStore(parsed.achievements) : 0;
    return { ok: true, state: st, meta: parsed.meta || null, achAdded };
  }

  function deleteSlot(slotNum) {
    try {
      localStorage.removeItem(SAVE_SLOT_PREFIX + slotNum);
    } catch (e) {}
  }

  return {
    DIFF_CONFIG,
    POLICIES,
    ensureTreasures,
    getOfficerTreasures,
    getFactionTreasures,
    getEffectiveStats,
    equipTreasure,
    unequipTreasure,
    formatTreasureBonusText,
    getCityBuildings,
    getMaxBuildings,
    hasBuilding,
    buildFacility,
    demolishFacility,
    getGrainPrice,
    tradeGrain,
    canProclaimEmperor,
    proclaimEmperor,
    getQuestsStatus,
    claimQuestReward,
    getCityTroopCap,
    getOfficerRank,
    grantRank,
    ensureBonds,
    getOfficerBonds,
    findBondInArmy,
    createBond,
    getRankings,
    getCityGovernor,
    calcGovernorBonus,
    setCityGovernance,
    getSeasonInfo,
    getSavedCustomOfficer,
    saveCustomOfficer,
    createNewGame,
    getSelectedPackOfficerIds,
    applyPackOfficersToState,
    applyOfficerPackToState,
    syncExpandedOfficersToState,
    getFactionCities,
    getCapital,
    getCityOfficers,
    getReadyOfficers,
    getFreeOfficersInCity,
    getFactionOfficers,
    getEnemyNeighborCities,
    isAllied,
    getAllianceTurns,
    addChronicle,
    doDomestic,
    autoDomesticCity,
    autoDomesticAll,
    calcDomesticPreview,
    calcRecruitRate,
    calcSchemeRate,
    calcAllianceRate,
    calcSurrenderRate,
    calcPrisonerRecruitRate,
    doSearch,
    doRecruit,
    doReward,
    doTransfer,
    SCHEME_COSTS,
    STAT_LABELS,
    doScheme,
    proposeAlliance,
    breakAlliance,
    demandSurrender,
    getTroopMultiplier,
    createBattle,
    getDefenseReinforceInfo,
    callDefenseReinforcement,
    pickAutoPlayerCmd,
    autoResolveBattle,
    executeBattleCommand,
    createDuel,
    executeDuelMove,
    applyDuelOutcome,
    finalizeBattle,
    handlePrisoner,
    ensurePrison,
    imprisonOfficer,
    getPrisoners,
    calcPrisonPersuadeRate,
    persuadePrisoner,
    calcPrisonRansom,
    ransomPrisoner,
    releasePrisoner,
    executePrisoner,
    getAdvisorReport,
    canHostTournament,
    runTournament,
    getTrainingMentors,
    doTrainOfficer,
    doLearnSkillFromMentor,
    spawnMerchant,
    summonMerchant,
    buyMerchantItem,
    advanceTurn,
    applyEventChoice,
    checkEndState,
    ensureLifespanState,
    describeOfficerLife,
    getOfficerAge,
    isOfficerGone,
    getOfficerChildren,
    setHeir,
    getDesignatedHeir,
    getCorpsList,
    getCityCorps,
    saveCorps,
    disbandCorps,
    CORPS_POLICIES,
    MAX_CORPS,
    getRecap,
    describeSupport,
    checkAchievements,
    getAchievementBoard,
    ensureSupportState,
    exportSaveText,
    importSaveText,
    getExportFileName,
    continueAfterVictory,
    getVictoryRules,
    acceptAllianceOffer,
    autoSave,
    getAutoSaveMeta,
    loadAutoSave,
    saveSlot,
    getSlotMeta,
    loadSlot,
    deleteSlot
  };
})();
