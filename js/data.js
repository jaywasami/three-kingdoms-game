/* ==========================================================================
   三國志：群雄霸業 — 遊戲完整資料庫
   包含：20 座名城、66 位三國名將、16 種專屬特技、2 大劇本、10 個歷史事件
   ========================================================================== */

window.GameData = (function () {
  const SKILLS = {
    feijiang:  { id: 'feijiang',  name: '飛將', desc: '騎兵與突擊傷害大幅提升 +25%，單挑開局自帶 25 氣力' },
    shensuan:  { id: 'shensuan',  name: '神算', desc: '計謀必中且戰場火攻／計策威力 +35%' },
    huoshen:   { id: 'huoshen',   name: '火神', desc: '火計與戰場火攻威力 +45%，並額外削弱敵軍士氣' },
    shenjiang: { id: 'shenjiang', name: '神將', desc: '全兵種攻防均獲得 +15% 加成，武將單挑威力強勁' },
    dongcha:   { id: 'dongcha',   name: '洞察', desc: '免疫敵方火攻與計謀的額外士氣打擊，攻守穩健' },
    huchi:     { id: 'huchi',     name: '虎癡', desc: '單挑時體力上限提升至 120，猛攻傷害額外提高' },
    bawang:    { id: 'bawang',    name: '霸王', desc: '出征部隊初始士氣 +12，突擊額外降低敵軍士氣' },
    guimou:    { id: 'guimou',    name: '鬼謀', desc: '計謀成功率大幅提升，戰場火攻消耗更低且更痛' },
    renzheng:  { id: 'renzheng',  name: '仁政', desc: '執行內政開墾／商業／徵兵效果 +30%，登庸更容易成功' },
    tiebi:     { id: 'tiebi',     name: '鐵壁', desc: '守城與防禦指令減傷再額外提高 20%' },
    baima:     { id: 'baima',     name: '白馬', desc: '弓兵與齊射指令傷害 +25%，遠距壓制極強' },
    wushuang:  { id: 'wushuang',  name: '無雙', desc: '單挑傷害 +20%，擊敗敵將後敵軍士氣額外暴跌' },
    lianhuan:  { id: 'lianhuan',  name: '連環', desc: '計謀與離間效果加倍，戰場火攻額外破城防' },
    jixing:    { id: 'jixing',    name: '疾行', desc: '出征攜帶糧草消耗減少 25%，突擊威力 +15%' },
    yisheng:   { id: 'yisheng',   name: '醫聖', desc: '戰場鼓舞時可額外救治並回復少量傷兵' },
    meiren:    { id: 'meiren',    name: '傾城', desc: '離間計與登庸敵將成功率大幅提高 +25%' }
  };

  const TROOP_TYPES = {
    infantry: { id: 'infantry', name: '步兵', icon: '🛡️', beats: 'cavalry', desc: '剋制騎兵・守城穩健' },
    cavalry:  { id: 'cavalry',  name: '騎兵', icon: '🐎', beats: 'archer',  desc: '剋制弓兵・衝鋒極痛' },
    archer:   { id: 'archer',   name: '弓兵', icon: '🏹', beats: 'infantry', desc: '剋制步兵・齊射壓制' }
  };

  const CITIES = [
    { id: 'beiping',   name: '北平', region: '河北', tier: '中城', x: 775, y: 105, adj: ['ye'], desc: '幽州重鎮，盛產邊塞精騎' },
    { id: 'ye',        name: '鄴城', region: '河北', tier: '大城', x: 670, y: 190, adj: ['beiping', 'luoyang', 'xuchang', 'xiapi'], desc: '河北核心大都，糧豐兵足' },
    { id: 'wuwei',     name: '武威', region: '涼州', tier: '小城', x: 165, y: 170, adj: ['tianshui', 'changan'], desc: '西涼要衝，羌胡鐵騎匯聚' },
    { id: 'tianshui',  name: '天水', region: '涼州', tier: '中城', x: 250, y: 275, adj: ['wuwei', 'changan', 'hanzhong'], desc: '隴右門戶，進可攻關中、南可入漢中' },
    { id: 'changan',   name: '長安', region: '中原', tier: '大城', x: 385, y: 275, adj: ['wuwei', 'tianshui', 'hanzhong', 'luoyang', 'wancheng'], desc: '漢朝故都，關中險要之地' },
    { id: 'luoyang',   name: '洛陽', region: '中原', tier: '大城', x: 535, y: 265, adj: ['changan', 'ye', 'xuchang', 'wancheng'], desc: '天下之中，九朝古都，兵家必爭' },
    { id: 'xuchang',   name: '許昌', region: '中原', tier: '大城', x: 625, y: 315, adj: ['ye', 'luoyang', 'wancheng', 'shouchun', 'xiapi', 'xuzhou'], desc: '中原腹心，四通八達' },
    { id: 'xiapi',     name: '下邳', region: '徐州', tier: '中城', x: 805, y: 268, adj: ['ye', 'xuchang', 'xuzhou'], desc: '徐州北部堅城，水陸要道' },
    { id: 'xuzhou',    name: '徐州', region: '徐州', tier: '中城', x: 775, y: 348, adj: ['xiapi', 'xuchang', 'shouchun', 'jianye'], desc: '富庶重鎮，連接中原與江東' },
    { id: 'wancheng',  name: '宛城', region: '荊北', tier: '中城', x: 525, y: 365, adj: ['changan', 'luoyang', 'xuchang', 'xiangyang', 'shouchun'], desc: '南陽大郡，北窺洛陽、南下荊州' },
    { id: 'shouchun',  name: '壽春', region: '淮南', tier: '大城', x: 678, y: 422, adj: ['xuchang', 'xuzhou', 'wancheng', 'jianye', 'chaisang'], desc: '淮南巨鎮，江淮攻防樞紐' },
    { id: 'jianye',    name: '建業', region: '江東', tier: '大城', x: 830, y: 440, adj: ['xuzhou', 'shouchun', 'wujun', 'chaisang'], desc: '龍蟠虎踞，江東王氣所鍾' },
    { id: 'wujun',     name: '吳郡', region: '江東', tier: '中城', x: 895, y: 505, adj: ['jianye', 'chaisang'], desc: '江南魚米之鄉，財賦甲天下' },
    { id: 'xiangyang', name: '襄陽', region: '荊州', tier: '大城', x: 525, y: 455, adj: ['wancheng', 'hanzhong', 'jiangling', 'chaisang'], desc: '荊州治所，城堅水深，戰略極要' },
    { id: 'chaisang',  name: '柴桑', region: '江東', tier: '中城', x: 725, y: 515, adj: ['shouchun', 'jianye', 'wujun', 'xiangyang', 'jiangling', 'changsha'], desc: '長江水軍大營，赤壁前線' },
    { id: 'jiangling', name: '江陵', region: '荊州', tier: '大城', x: 540, y: 540, adj: ['xiangyang', 'chaisang', 'changsha', 'jiangzhou'], desc: '荊楚要津，東下吳會、西入巴蜀' },
    { id: 'changsha',  name: '長沙', region: '荊南', tier: '中城', x: 655, y: 600, adj: ['chaisang', 'jiangling'], desc: '荊南重鎮，沃野千里' },
    { id: 'hanzhong',  name: '漢中', region: '西蜀', tier: '中城', x: 340, y: 385, adj: ['tianshui', 'changan', 'xiangyang', 'chengdu'], desc: '益州咽喉，進退關中必經之路' },
    { id: 'chengdu',   name: '成都', region: '西蜀', tier: '大城', x: 245, y: 505, adj: ['hanzhong', 'jiangzhou'], desc: '天府之國，易守難攻的帝王之基' },
    { id: 'jiangzhou', name: '江州', region: '西蜀', tier: '中城', x: 385, y: 555, adj: ['chengdu', 'jiangling'], desc: '巴郡門戶，扼守三峽水路' }
  ];

  // 66 位經典三國名將
  // [id, name, lea(統), war(武), int(智), pol(政), cha(魅), troop, skill, bio]
  const OFFICERS_RAW = [
    // 魏系
    ['caocao',   '曹操', 96, 76, 92, 94, 96, 'cavalry',  'guimou',    '治世之能臣，亂世之奸雄，文武兼備。'],
    ['xiahoudun','夏侯惇', 89, 90, 62, 70, 82, 'cavalry',  'bawang',    '拔矢啖睛的曹魏開國猛將。'],
    ['xiahouyuan','夏侯淵', 88, 91, 58, 62, 74, 'archer',   'jixing',    '擅長千里奔襲的神速名將。'],
    ['zhangliao','張遼', 93, 92, 78, 65, 80, 'cavalry',  'shenjiang', '威震逍遙津，五子良將之首。'],
    ['xuchu',    '許褚', 76, 96, 38, 30, 62, 'infantry', 'huchi',     '力大無窮的虎癡，曹操貼身護衛。'],
    ['dianwei',  '典韋', 72, 97, 35, 28, 60, 'infantry', 'wushuang',  '古之惡來，雙鐵戟威震沙場。'],
    ['guojia',   '郭嘉', 74, 32, 98, 86, 84, 'archer',   'guimou',    '鬼才軍師，料敵機先從無失算。'],
    ['xunyu',    '荀彧', 68, 28, 95, 98, 92, 'infantry', 'renzheng',  '王佐之才，為曹操穩固中原大後方。'],
    ['simayi',   '司馬懿', 94, 65, 97, 93, 82, 'infantry', 'shensuan',  '老謀深算的冢虎，用兵沉穩老辣。'],
    ['jiaxu',    '賈詡', 80, 46, 97, 84, 58, 'archer',   'lianhuan',  '毒士謀臣，計無遺策、善保自身。'],
    ['xuhuang',  '徐晃', 88, 90, 72, 60, 75, 'infantry', 'tiebi',     '治軍嚴整，被曹操讚為周亞夫之風。'],
    ['zhanghe',  '張郃', 89, 89, 71, 62, 74, 'archer',   'jixing',    '巧變善戰，連諸葛亮亦深忌三分。'],
    ['pangde',   '龐德', 84, 93, 62, 48, 70, 'cavalry',  'wushuang',  '抬棺決戰的西涼白馬猛將。'],
    ['caoren',   '曹仁', 90, 86, 68, 64, 78, 'infantry', 'tiebi',     '曹魏第一守城大將，固若金湯。'],
    ['chengyu',  '程昱', 76, 48, 90, 82, 65, 'infantry', 'guimou',    '膽識過人的謀士，善用奇計。'],
    ['yujin',    '于禁', 84, 79, 68, 62, 64, 'infantry', 'tiebi',     '軍紀嚴明的曹魏大將。'],

    // 蜀系
    ['liubei',   '劉備', 82, 74, 78, 84, 99, 'infantry', 'renzheng',  '弘毅寬厚，以仁德折服天下豪傑。'],
    ['guanyu',   '關羽', 95, 97, 76, 64, 93, 'cavalry',  'shenjiang', '威震華夏的武聖，青龍偃月刀所向披靡。'],
    ['zhangfei', '張飛', 88, 98, 42, 35, 68, 'cavalry',  'wushuang',  '萬人敵猛將，長坂坡一喝退百萬雄師。'],
    ['zhugeliang','諸葛亮', 93, 42, 100, 97, 94, 'archer', 'shensuan', '臥龍先生，鞠躬盡瘁、神機妙算。'],
    ['zhaoyun',  '趙雲', 92, 96, 79, 70, 88, 'cavalry',  'dongcha',   '常山趙子龍，一身是膽、七進七出。'],
    ['huangzhong','黃忠', 86, 93, 65, 56, 76, 'archer',   'baima',     '老當益壯的神射手，定軍山斬夏侯淵。'],
    ['machao',   '馬超', 89, 97, 56, 44, 82, 'cavalry',  'feijiang',  '錦馬超，西涼神威天將軍。'],
    ['weiyan',   '魏延', 87, 92, 70, 52, 62, 'infantry', 'bawang',    '勇猛善戰的蜀漢前線奇將。'],
    ['pangtong', '龐統', 82, 38, 97, 86, 74, 'archer',   'lianhuan',  '鳳雛先生，與臥龍齊名的奇謀大師。'],
    ['fazheng',  '法正', 84, 48, 94, 80, 62, 'archer',   'guimou',    '奇計百出，助劉備奪取漢中的頭號功臣。'],
    ['jiangwei', '姜維', 90, 89, 90, 74, 80, 'cavalry',  'jixing',    '承繼諸葛亮遺志的智勇雙全大將。'],
    ['xushu',    '徐庶', 83, 68, 93, 82, 82, 'infantry', 'dongcha',   '擊劍任俠出身的奇才軍師。'],
    ['huangyueying','黃月英', 74, 36, 92, 88, 78, 'archer','lianhuan','才智絕倫的發明奇女，深通機關兵法。'],
    ['guanping', '關平', 81, 84, 72, 64, 78, 'infantry', 'dongcha',   '關羽義子，穩重驍勇。'],

    // 吳系
    ['sunce',    '孫策', 92, 93, 72, 74, 92, 'cavalry',  'bawang',    '江東小霸王，數年間平定江東六郡。'],
    ['sunquan',  '孫權', 84, 68, 82, 89, 94, 'archer',   'renzheng',  '坐斷東南、善用賢才的江東之主。'],
    ['zhouyu',   '周瑜', 96, 74, 96, 86, 94, 'archer',   'huoshen',   '美周郎，赤壁一把火燒出三分天下。'],
    ['taishici', '太史慈', 85, 93, 68, 58, 80, 'archer',  'baima',     '箭無虛發、重信守義的江東猛將。'],
    ['ganning',  '甘寧', 87, 94, 74, 48, 72, 'cavalry',  'jixing',    '錦帆賊出身，百騎劫魏營威震江淮。'],
    ['lumeng',   '呂蒙', 91, 82, 89, 78, 82, 'infantry', 'dongcha',   '士別三日刮目相看，白衣渡江奪荊州。'],
    ['luxun',    '陸遜', 95, 70, 95, 88, 86, 'archer',   'huoshen',   '儒將典範，夷陵火燒連營七百里。'],
    ['huanggai', '黃蓋', 84, 84, 68, 66, 78, 'infantry', 'huoshen',   '江東老臣，苦肉計助赤壁大捷。'],
    ['chengpu',  '程普', 86, 82, 76, 72, 80, 'infantry', 'tiebi',     '東吳三代宿將，沉著老練。'],
    ['lusu',     '魯肅', 80, 56, 92, 90, 91, 'archer',   'renzheng',  '胸懷大略的江東外交家與謀主。'],
    ['zhangzhao','張昭', 58, 24, 86, 96, 82, 'infantry', 'renzheng',  '內事不決問張昭，治國理政名臣。'],
    ['sunshangxiang','孫尚香', 78, 87, 70, 64, 86, 'archer','baima',  '弓腰姬，巾幗不讓鬚眉的江東郡主。'],
    ['zhoutai',  '周泰', 82, 91, 52, 42, 68, 'infantry', 'huchi',     '身被十餘創仍死保孫權的忠勇衛士。'],
    ['lingtong', '凌統', 82, 88, 64, 56, 76, 'cavalry',  'jixing',    '少年英雄，江東勇將。'],
    ['daqiao',   '大喬', 50, 26, 78, 82, 94, 'archer',   'meiren',    '江東國色，溫婉賢淑、人望極高。'],
    ['xiaoqiao', '小喬', 52, 28, 80, 78, 95, 'archer',   'meiren',    '周瑜夫人，聰慧靈動、善安軍心。'],

    // 呂布與群雄
    ['lubu',     '呂布', 90, 100, 32, 22, 52, 'cavalry', 'feijiang',  '人中呂布、馬中赤兔，三國第一猛將！'],
    ['diaochan', '貂蟬', 48, 30, 84, 76, 98, 'archer',   'meiren',    '閉月佳人，以連環計巧破亂世奸雄。'],
    ['chengong', '陳宮', 78, 52, 90, 82, 72, 'archer',   'guimou',    '剛直足智，呂布麾下核心謀士。'],
    ['gaoshun',  '高順', 88, 86, 62, 54, 72, 'infantry', 'tiebi',     '統率陷陣營，所向無前、忠烈不二。'],
    ['yuanshao', '袁紹', 82, 70, 72, 78, 88, 'cavalry',  'bawang',    '四世三公，雄據河北的北方盟主。'],
    ['yanliang', '顏良', 83, 94, 46, 38, 62, 'cavalry',  'wushuang',  '河北雙雄之首，勇冠三軍。'],
    ['wenchou',  '文醜', 82, 93, 44, 36, 60, 'cavalry',  'bawang',    '與顏良齊名的袁軍頭號猛將。'],
    ['tianfeng', '田豐', 74, 36, 93, 88, 72, 'infantry', 'shensuan',  '剛正遠見的河北第一謀士。'],
    ['jushou',   '沮授', 82, 42, 92, 86, 76, 'archer',   'dongcha',   '深諳戰略大局的河北監軍。'],
    ['liubiao',  '劉表', 72, 50, 76, 84, 86, 'infantry', 'renzheng',  '荊州之主，文士景仰，偏安一隅。'],
    ['wenpin',   '文聘', 85, 84, 68, 64, 78, 'infantry', 'tiebi',     '鎮守江夏的名將，極善防禦。'],
    ['huangzu',  '黃祖', 74, 72, 58, 56, 60, 'archer',   'tiebi',     '駐守江夏多年的荊州老將。'],
    ['caimao',   '蔡瑁', 78, 68, 72, 70, 66, 'archer',   'jixing',    '荊州豪族，精熟水軍。'],
    ['liuzhang', '劉璋', 56, 34, 60, 72, 74, 'infantry', 'renzheng',  '暗弱仁厚的益州牧，坐擁天府之國。'],
    ['zhangren', '張任', 86, 87, 78, 64, 78, 'archer',   'baima',     '西蜀第一名將，落鳳坡設伏擊敗敵軍。'],
    ['yanyan',   '嚴顏', 83, 85, 70, 66, 80, 'infantry', 'tiebi',     '巴郡老將，「只有斷頭將軍，無降將軍」。'],
    ['mateng',   '馬騰', 84, 84, 62, 64, 84, 'cavalry',  'jixing',    '西涼雄豪，漢室伏波將軍之後。'],
    ['hansui',   '韓遂', 81, 74, 82, 72, 74, 'cavalry',  'guimou',    '西涼老辣軍閥，深諳縱橫之術。'],
    ['madai',    '馬岱', 80, 85, 66, 58, 74, 'cavalry',  'jixing',    '馬超從弟，穩健精銳的西涼騎將。'],
    ['huatuo',   '華佗', 52, 34, 88, 84, 94, 'infantry', 'yisheng',   '懸壺濟世的神醫，能大幅減少將士折損。'],

    // 新增 24 位超高人氣三國名將（總計 90 位！）
    ['caopi',    '曹丕', 84, 72, 85, 90, 88, 'cavalry',  'renzheng',  '魏文帝，文采飛揚、繼承曹操大業。'],
    ['caozhi',   '曹植', 54, 42, 84, 78, 92, 'archer',   'meiren',    '七步成詩的建安才子，天下文才獨占八斗。'],
    ['dengai',   '鄧艾', 94, 87, 90, 82, 74, 'cavalry',  'jixing',    '偷渡陰平奇襲成都的滅蜀奇將。'],
    ['zhonghui', '鍾會', 86, 58, 92, 84, 72, 'archer',   'guimou',    '年少成名的曹魏智將，才華橫溢。'],
    ['zhenji',   '甄姬', 56, 32, 82, 84, 97, 'archer',   'meiren',    '洛神賦原型，傾國傾城的河北第一美人。'],
    ['yuejin',   '樂進', 84, 86, 58, 52, 68, 'infantry', 'bawang',    '每戰必先登城牆的五子良將先鋒。'],
    ['lidian',   '李典', 82, 78, 79, 72, 76, 'infantry', 'dongcha',   '深明大義、沉著冷靜的曹魏儒將。'],
    ['guanxing', '關興', 83, 88, 70, 62, 80, 'cavalry',  'shenjiang', '關羽之子，繼承青龍刀威名的小武聖。'],
    ['zhangbao', '張苞', 81, 90, 52, 44, 72, 'cavalry',  'wushuang',  '張飛之子，丈八蛇矛勇猛不遜其父。'],
    ['guanyinping','關銀屏', 78, 86, 68, 60, 88, 'cavalry','wushuang','關羽之女，天生神力、巾幗英姿。'],
    ['maliang',  '馬良', 66, 36, 90, 91, 88, 'archer',   'renzheng',  '馬氏五常白眉最良，治政外交皆精。'],
    ['jiangwan', '蔣琬', 76, 44, 86, 94, 86, 'infantry', 'renzheng',  '諸葛亮託付國政的社稷重臣。'],
    ['bulianshi','步練師', 52, 28, 78, 84, 96, 'archer', 'meiren',    '孫權摯愛的賢淑皇后，溫潤大度。'],
    ['xusheng',  '徐盛', 88, 84, 80, 66, 76, 'archer',   'tiebi',     '築疑城嚇退曹丕大軍的江東名將。'],
    ['dingfeng', '丁奉', 85, 86, 74, 60, 74, 'infantry', 'jixing',    '雪中奮短兵大破魏軍的東吳悍將。'],
    ['handang',  '韓當', 82, 84, 62, 56, 74, 'archer',   'baima',     '追隨孫氏三代的宿將，擅長弓馬水戰。'],
    ['gongsunzan','公孫瓚', 85, 86, 64, 58, 78, 'cavalry','baima',    '統率白馬義從的北方悍將，威震胡虜。'],
    ['zhangjiao','張角', 84, 48, 92, 76, 94, 'archer',   'huoshen',   '太平道大賢良師，呼風喚雨、號令蒼生。'],
    ['dongzhuo', '董卓', 82, 86, 64, 42, 48, 'cavalry',  'bawang',    '雄踞西涼的亂世梟雄，力大悍勇。'],
    ['huaxiong', '華雄', 80, 91, 46, 34, 54, 'cavalry',  'huchi',     '汜水關連斬諸侯大將的西涼猛虎。'],
    ['yuanshu',  '袁術', 70, 56, 66, 62, 70, 'infantry', 'bawang',    '坐擁淮南富庶之地的仲家帝王。'],
    ['menghuo',  '孟獲', 82, 89, 44, 38, 82, 'infantry', 'huchi',     '七擒七縱的南蠻之王，豪爽英勇。'],
    ['zhurong',  '祝融', 80, 88, 60, 48, 84, 'cavalry',  'huoshen',   '火神後裔南蠻女王，飛刀百發百中。'],
    ['zuoci',    '左慈', 68, 42, 98, 74, 86, 'archer',   'shensuan',  '深不可測的亂世奇人，精通遁甲仙術。']
  ];

  const OFFICERS = OFFICERS_RAW.map(r => ({
    id: r[0], name: r[1],
    lea: r[2], war: r[3], int: r[4], pol: r[5], cha: r[6],
    troop: r[7], skill: r[8], bio: r[9]
  }));

  const FACTIONS_META = {
    caocao:   { id: 'caocao',   name: '曹操', leaderId: 'caocao',   color: '#2c5ca8', desc: '雄據中原、謀臣猛將如雲，最容易展開四方征伐。', star: '★★☆（好上手）' },
    liubei:   { id: 'liubei',   name: '劉備', leaderId: 'liubei',   color: '#2b824f', desc: '雖起步城少，但關羽張飛無敵於天下，仁德魅力極易收服名將。', star: '★★★（熱血逆襲）' },
    sunce:    { id: 'sunce',    name: '孫策', leaderId: 'sunce',    color: '#c4362d', desc: '盤踞富庶江東，與周瑜並肩作戰，可穩紮穩打圖謀天下。', star: '★★☆（穩健富庶）' },
    sunquan:  { id: 'sunquan',  name: '孫權', leaderId: 'sunquan',  color: '#c4362d', desc: '繼承父兄基業，坐鎮江東水師，與劉備合力抵禦曹操南下。', star: '★★★（赤壁鏖戰）' },
    lubu:     { id: 'lubu',     name: '呂布', leaderId: 'lubu',     color: '#7a3b96', desc: '擁有全三國第一猛將呂布與貂蟬，武力無雙但四面強敵環伺！', star: '★★★★（高難度刺激）' },
    yuanshao: { id: 'yuanshao', name: '袁紹', leaderId: 'yuanshao', color: '#c48f1f', desc: '雄據河北廣土眾民，顏良文醜田豐在列，開局實力最雄厚。', star: '★☆☆（新手首選）' },
    liubiao:  { id: 'liubiao',  name: '劉表', leaderId: 'liubiao',  color: '#2e838c', desc: '坐擁荊州豐饒大城，進可北伐中原、西取巴蜀，深具潛力。', star: '★★☆（居中策應）' },
    liuzhang: { id: 'liuzhang', name: '劉璋', leaderId: 'liuzhang', color: '#6b7d31', desc: '身處天府之國西蜀，地形易守難攻，適合慢慢種田養兵出關。', star: '★★☆（種田安穩）' },
    mateng:   { id: 'mateng',   name: '馬騰', leaderId: 'mateng',   color: '#8c532c', desc: '統領西涼精銳鐵騎，攜子馬超殺入長安，一路橫掃中原！', star: '★★★（西涼鐵騎）' },
    dongzhuo: { id: 'dongzhuo', name: '董卓', leaderId: 'dongzhuo', color: '#5c2635', desc: '挾天子以令諸侯，手握呂布、華雄、賈詡雄踞洛陽長安，霸氣逼人！', star: '★★☆（虎牢稱霸）' },
    caopi:    { id: 'caopi',    name: '曹丕', leaderId: 'caopi',    color: '#2c5ca8', desc: '繼承曹操基業建立曹魏帝國，坐擁司馬懿、張遼、鄧艾等半壁江山！', star: '★☆☆（北方巨無霸）' }
  };

  // 四大經典劇本（190 反董卓、194 群雄割據、208 赤壁前夜、220 三國鼎立）
  const SCENARIOS = [
    {
      id: 'dongzhuo_190',
      name: '190年・反董卓聯盟',
      year: 190,
      month: 2,
      desc: '董卓亂政、呂布華雄把守虎牢關！曹操、袁紹、劉備、孫策組建討董聯軍圍攻洛陽，你可以扮演聯軍討伐國賊，或化身董卓反殺天下諸侯！',
      factions: ['caocao', 'liubei', 'sunce', 'yuanshao', 'dongzhuo', 'liubiao', 'liuzhang'],
      cityOwners: {
        beiping: 'yuanshao', ye: 'yuanshao',
        wuwei: 'dongzhuo', tianshui: 'dongzhuo', changan: 'dongzhuo', luoyang: 'dongzhuo', wancheng: 'dongzhuo',
        xuchang: 'caocao', shouchun: 'caocao',
        xiapi: 'liubei', xuzhou: 'liubei',
        jianye: 'sunce', wujun: 'sunce', chaisang: 'sunce',
        xiangyang: 'liubiao', jiangling: 'liubiao', changsha: 'liubiao',
        hanzhong: 'liuzhang', chengdu: 'liuzhang', jiangzhou: 'liuzhang'
      },
      officersAssign: {
        beiping: ['gongsunzan', 'zhaoyun', 'jushou'],
        ye: ['yuanshao', 'yanliang', 'wenchou', 'tianfeng', 'zhanghe', 'zhenji'],
        wuwei: ['mateng', 'hansui', 'machao', 'madai'],
        tianshui: ['pangde'],
        changan: ['dongzhuo', 'jiaxu', 'diaochan'],
        luoyang: ['lubu', 'huaxiong', 'zhangliao', 'gaoshun'],
        wancheng: ['chengong'],
        xuchang: ['caocao', 'xiahoudun', 'xiahouyuan', 'xunyu', 'guojia', 'caoren', 'dianwei', 'yuejin', 'lidian'],
        shouchun: ['xuchu', 'xuhuang', 'yuanshu'],
        xiapi: ['guanping', 'guanyinping'],
        xuzhou: ['liubei', 'guanyu', 'zhangfei'],
        jianye: ['sunce', 'zhouyu', 'zhangzhao', 'chengpu', 'handang', 'daqiao'],
        wujun: ['sunquan', 'huanggai', 'xiaoqiao', 'sunshangxiang', 'bulianshi'],
        chaisang: ['taishici', 'lusu', 'zhoutai', 'xusheng'],
        xiangyang: ['liubiao', 'wenpin', 'caimao', 'maliang'],
        jiangling: ['huangzu', 'ganning'],
        changsha: ['huangzhong'],
        hanzhong: ['zhangren'],
        chengdu: ['liuzhang', 'fazheng', 'menghuo', 'zhurong'],
        jiangzhou: ['yanyan']
      },
      freeOfficers: {
        xiangyang: ['zhugeliang', 'xushu', 'pangtong', 'huangyueying', 'jiangwan'],
        xuchang: ['simayi', 'huatuo', 'chengyu', 'yujin', 'caopi', 'caozhi', 'dengai', 'zhonghui'],
        wujun: ['luxun', 'lumeng', 'lingtong', 'dingfeng'],
        tianshui: ['jiangwei'],
        jiangling: ['weiyan', 'guanxing', 'zhangbao'],
        beiping: ['zhangjiao'],
        luoyang: ['zuoci']
      },
      alliances: [
        ['caocao', 'yuanshao', 8],
        ['caocao', 'liubei', 8],
        ['liubei', 'sunce', 6]
      ]
    },
    {
      id: 'warlords_194',
      name: '194年・群雄割據',
      year: 194,
      month: 1,
      desc: '董卓伏誅後群雄並起！曹操、劉備、孫策、呂布、袁紹、劉表、劉璋、馬騰八大諸侯逐鹿中原，諸葛亮與趙雲正隱居待時。',
      factions: ['caocao', 'liubei', 'sunce', 'lubu', 'yuanshao', 'liubiao', 'liuzhang', 'mateng'],
      cityOwners: {
        beiping: 'yuanshao', ye: 'yuanshao',
        wuwei: 'mateng', tianshui: 'mateng', changan: 'mateng',
        luoyang: 'caocao', xuchang: 'caocao', wancheng: 'caocao',
        xiapi: 'lubu', shouchun: 'lubu',
        xuzhou: 'liubei',
        jianye: 'sunce', wujun: 'sunce', chaisang: 'sunce',
        xiangyang: 'liubiao', jiangling: 'liubiao', changsha: 'liubiao',
        hanzhong: 'liuzhang', chengdu: 'liuzhang', jiangzhou: 'liuzhang'
      },
      officersAssign: {
        beiping: ['wenchou', 'jushou', 'gongsunzan'],
        ye: ['yuanshao', 'yanliang', 'tianfeng', 'zhanghe', 'zhenji'],
        wuwei: ['mateng', 'hansui', 'dongzhuo'],
        tianshui: ['machao', 'madai', 'huaxiong'],
        changan: ['pangde'],
        luoyang: ['xiahoudun', 'dianwei', 'caoren', 'xuhuang', 'yuejin'],
        xuchang: ['caocao', 'guojia', 'xunyu', 'xuchu', 'xiahouyuan', 'chengyu', 'caopi', 'lidian'],
        wancheng: ['yujin', 'jiaxu'],
        xiapi: ['lubu', 'diaochan', 'zhangliao', 'gaoshun'],
        shouchun: ['chengong', 'yuanshu'],
        xuzhou: ['liubei', 'guanyu', 'zhangfei', 'guanping', 'guanyinping'],
        jianye: ['sunce', 'zhouyu', 'zhangzhao', 'daqiao', 'handang'],
        wujun: ['sunquan', 'chengpu', 'xiaoqiao', 'sunshangxiang', 'bulianshi'],
        chaisang: ['huanggai', 'taishici', 'lusu', 'zhoutai', 'xusheng'],
        xiangyang: ['liubiao', 'wenpin', 'caimao', 'maliang'],
        jiangling: ['huangzu', 'ganning'],
        changsha: ['huangzhong'],
        hanzhong: ['zhangren'],
        chengdu: ['liuzhang', 'fazheng', 'menghuo', 'zhurong'],
        jiangzhou: ['yanyan']
      },
      // 在野名將所在城池（探索可尋獲）
      freeOfficers: {
        xiangyang: ['zhugeliang', 'xushu', 'pangtong', 'huangyueying', 'jiangwan'],
        beiping: ['zhaoyun', 'zhangjiao'],
        xuchang: ['simayi', 'huatuo', 'caozhi', 'dengai', 'zhonghui'],
        wujun: ['luxun', 'lumeng', 'lingtong', 'dingfeng'],
        tianshui: ['jiangwei'],
        jiangling: ['weiyan', 'guanxing', 'zhangbao'],
        luoyang: ['zuoci']
      },
      alliances: [
        ['liubei', 'sunce', 6]
      ]
    },
    {
      id: 'chibi_208',
      name: '208年・赤壁前夜',
      year: 208,
      month: 9,
      desc: '曹操平定北方揮師南下，雄據半壁江山！孫權與劉備結盟共抗曹軍，你可以助曹操一統天下，或率孫劉上演赤壁大逆轉！',
      factions: ['caocao', 'sunquan', 'liubei', 'liuzhang', 'mateng'],
      cityOwners: {
        beiping: 'caocao', ye: 'caocao', luoyang: 'caocao', changan: 'caocao',
        xuchang: 'caocao', xiapi: 'caocao', xuzhou: 'caocao', wancheng: 'caocao',
        shouchun: 'caocao', xiangyang: 'caocao',
        jianye: 'sunquan', wujun: 'sunquan', chaisang: 'sunquan',
        jiangling: 'liubei', changsha: 'liubei',
        hanzhong: 'liuzhang', chengdu: 'liuzhang', jiangzhou: 'liuzhang',
        wuwei: 'mateng', tianshui: 'mateng'
      },
      officersAssign: {
        beiping: ['yujin', 'gongsunzan'],
        ye: ['zhanghe', 'tianfeng', 'jushou', 'zhenji'],
        changan: ['xiahouyuan', 'jiaxu', 'dengai'],
        luoyang: ['xunyu', 'xuhuang', 'yuejin', 'zhonghui'],
        xuchang: ['caocao', 'simayi', 'xuchu', 'chengyu', 'guojia', 'caopi', 'caozhi'],
        xiapi: ['lubu', 'gaoshun', 'lidian'],
        xuzhou: ['xiahoudun', 'dianwei'],
        wancheng: ['caoren', 'wenpin'],
        shouchun: ['zhangliao', 'chengong', 'yuanshu'],
        xiangyang: ['caimao', 'huangzu'],
        jianye: ['sunquan', 'zhangzhao', 'lusu', 'sunshangxiang', 'daqiao', 'bulianshi', 'handang'],
        wujun: ['luxun', 'lumeng', 'chengpu', 'lingtong', 'dingfeng'],
        chaisang: ['zhouyu', 'huanggai', 'ganning', 'taishici', 'zhoutai', 'xiaoqiao', 'xusheng'],
        jiangling: ['liubei', 'zhugeliang', 'guanyu', 'zhangfei', 'zhaoyun', 'guanping', 'huangyueying', 'guanxing', 'zhangbao', 'guanyinping'],
        changsha: ['huangzhong', 'weiyan', 'pangtong', 'maliang', 'jiangwan'],
        hanzhong: ['zhangren'],
        chengdu: ['liuzhang', 'fazheng', 'menghuo', 'zhurong'],
        jiangzhou: ['yanyan'],
        wuwei: ['mateng', 'hansui', 'dongzhuo'],
        tianshui: ['machao', 'pangde', 'madai', 'huaxiong']
      },
      freeOfficers: {
        xuchang: ['huatuo', 'xushu', 'zuoci'],
        tianshui: ['jiangwei'],
        xiapi: ['diaochan'],
        ye: ['yanliang', 'wenchou', 'zhangjiao'],
        jiangling: ['liubiao']
      },
      alliances: [
        ['liubei', 'sunquan', 10]
      ]
    },
    {
      id: 'three_kingdoms_220',
      name: '220年・三國鼎立',
      year: 220,
      month: 10,
      desc: '魏蜀吳三強正式鼎立！曹丕稱帝坐擁北方十城，劉備據西蜀五城攜五虎將與臥龍北伐，孫權固守江東荊楚五城，終極三強霸權總決戰！',
      factions: ['caopi', 'liubei', 'sunquan'],
      cityOwners: {
        beiping: 'caopi', ye: 'caopi', wuwei: 'caopi', tianshui: 'caopi',
        changan: 'caopi', luoyang: 'caopi', xuchang: 'caopi', wancheng: 'caopi',
        xiapi: 'caopi', xuzhou: 'caopi', shouchun: 'caopi',
        hanzhong: 'liubei', chengdu: 'liubei', jiangzhou: 'liubei', changsha: 'liubei',
        jianye: 'sunquan', wujun: 'sunquan', chaisang: 'sunquan', xiangyang: 'sunquan', jiangling: 'sunquan'
      },
      officersAssign: {
        beiping: ['gongsunzan', 'yujin'],
        ye: ['zhanghe', 'zhenji', 'tianfeng', 'jushou'],
        wuwei: ['pangde', 'hansui'],
        tianshui: ['xiahouyuan', 'dengai', 'jiangwei'],
        changan: ['simayi', 'jiaxu', 'zhonghui'],
        luoyang: ['caopi', 'caozhi', 'xunyu', 'xuhuang'],
        xuchang: ['caocao', 'guojia', 'xuchu', 'chengyu', 'caoren'],
        wancheng: ['xiahoudun', 'wenpin', 'lidian'],
        xiapi: ['lubu', 'gaoshun'],
        xuzhou: ['dianwei', 'yuejin'],
        shouchun: ['zhangliao', 'chengong'],
        hanzhong: ['weiyan', 'machao', 'madai', 'huangzhong', 'zhangren'],
        chengdu: ['liubei', 'zhugeliang', 'zhaoyun', 'fazheng', 'jiangwan', 'maliang', 'huangyueying'],
        jiangzhou: ['guanyu', 'zhangfei', 'guanping', 'guanxing', 'zhangbao', 'guanyinping', 'yanyan'],
        changsha: ['pangtong', 'menghuo', 'zhurong'],
        jianye: ['sunquan', 'sunce', 'zhangzhao', 'lusu', 'sunshangxiang', 'bulianshi', 'daqiao'],
        wujun: ['luxun', 'dingfeng', 'handang', 'lingtong'],
        chaisang: ['zhouyu', 'huanggai', 'xusheng', 'xiaoqiao'],
        xiangyang: ['lumeng', 'taishici', 'chengpu'],
        jiangling: ['ganning', 'zhoutai', 'caimao']
      },
      freeOfficers: {
        xuchang: ['huatuo', 'xushu'],
        luoyang: ['zuoci', 'diaochan'],
        ye: ['zhangjiao', 'yanliang', 'wenchou'],
        wuwei: ['dongzhuo', 'huaxiong']
      },
      alliances: []
    }
  ];

  // 10 個經典歷史事件
  const HISTORICAL_EVENTS = [
    {
      id: 'ev_sangu',
      title: '三顧茅廬・臥龍出山',
      minTurn: 2,
      condition: (state) => {
        const zgl = state.officers.zhugeliang;
        return zgl && zgl.factionId === null && (state.playerFaction === 'liubei' || state.turn >= 5);
      },
      text: '探馬回報：隆中有一奇士「諸葛亮」，自比管仲樂毅，胸藏治國安邦之略！若主公親往草廬誠心禮聘，必得絕世軍師相助。',
      choices: [
        {
          label: '親赴隆中，三顧禮聘（花費 300 金）',
          desc: '諸葛亮立即加入麾下，且全軍名聲 +15！',
          effect: (state, api) => {
            const cap = api.getCapital(state.playerFaction);
            if (!cap) return '未能成行。';
            cap.gold = Math.max(0, cap.gold - 300);
            const zgl = state.officers.zhugeliang;
            zgl.factionId = state.playerFaction;
            zgl.cityId = cap.id;
            zgl.loyalty = 100;
            state.factions[state.playerFaction].reputation += 15;
            return `諸葛亮深受感動，毅然出山輔佐主公，進駐 ${cap.name}！`;
          }
        },
        {
          label: '厚贈禮帛結緣，暫以內政為先',
          desc: '獲得名聲 +8，主城商業與農業各 +15。',
          effect: (state, api) => {
            const cap = api.getCapital(state.playerFaction);
            if (cap) { cap.agri += 15; cap.comm += 15; }
            state.factions[state.playerFaction].reputation += 8;
            return '雖未請出臥龍，然愛才之名已傳遍鄉里，百姓紛紛歸附！';
          }
        }
      ]
    },
    {
      id: 'ev_chitu',
      title: '名馬赤兔現世',
      minTurn: 3,
      condition: () => true,
      text: '西涼馬商獻上一匹日行千里、渡水登山如履平地的神駒「赤兔馬」，全軍將士見之無不嘆服！',
      choices: [
        {
          label: '重金購下賞賜全軍主將（花費 250 金）',
          desc: '主城所有武將忠誠度 +12，士兵士氣 +15！',
          effect: (state, api) => {
            const cap = api.getCapital(state.playerFaction);
            if (!cap) return '無主城可賞賜。';
            cap.gold = Math.max(0, cap.gold - 250);
            cap.morale = Math.min(100, cap.morale + 15);
            api.getCityOfficers(cap.id).forEach(o => { o.loyalty = Math.min(100, o.loyalty + 12); });
            return `三軍得名駒鼓舞，${cap.name}士氣大振、眾將忠心更堅！`;
          }
        },
        {
          label: '轉賣商旅充作軍費',
          desc: '立刻獲得軍費 500 金與 800 糧草。',
          effect: (state, api) => {
            const cap = api.getCapital(state.playerFaction);
            if (cap) { cap.gold += 500; cap.food += 800; }
            return '寶馬換得滿滿軍餉與糧草，足以支應數月大戰！';
          }
        }
      ]
    },
    {
      id: 'ev_taoyuan',
      title: '義士雲集・響應大義',
      minTurn: 4,
      condition: () => true,
      text: '天下大亂，民間俠客與壯丁聽聞主公治軍有方，數千名熱血青年相約前來投軍效力！',
      choices: [
        {
          label: '大開城門編入精銳',
          desc: '主城立刻增加 1800 名士兵，且士氣 +8！',
          effect: (state, api) => {
            const cap = api.getCapital(state.playerFaction);
            if (cap) { cap.troops += 1800; cap.morale = Math.min(100, cap.morale + 8); }
            return `1800 名熱血壯士加入 ${cap.name} 軍營，軍容煥然一新！`;
          }
        },
        {
          label: '分發田地安頓屯墾',
          desc: '主城農業 +25、糧草 +1500，名聲 +10。',
          effect: (state, api) => {
            const cap = api.getCapital(state.playerFaction);
            if (cap) { cap.agri += 25; cap.food += 1500; }
            state.factions[state.playerFaction].reputation += 10;
            return `${cap.name} 郊外良田萬頃，來年糧倉必將爆滿！`;
          }
        }
      ]
    },
    {
      id: 'ev_chibi_wind',
      title: '東南風起・火攻天時',
      minTurn: 5,
      condition: (state) => state.scenarioId === 'chibi_208' || state.turn >= 7,
      text: '江面霧氣散盡，竟反常吹起猛烈東南風！帳下軍師喜道：「此乃天賜火攻之機，若善加利用，必能震懾四方！」',
      choices: [
        {
          label: '趁勢大練火攻水陸精兵',
          desc: '所有自家城池士氣 +12，主城兵力 +1200！',
          effect: (state, api) => {
            api.getFactionCities(state.playerFaction).forEach(c => {
              c.morale = Math.min(100, c.morale + 12);
            });
            const cap = api.getCapital(state.playerFaction);
            if (cap) cap.troops += 1200;
            return '全軍熟練火攻戰法，士氣高昂、戰意沸騰！';
          }
        },
        {
          label: '暗遣細作趁風焚毀鄰近敵城糧倉',
          desc: '隨機一座相鄰敵城糧草減半、城防 -20！',
          effect: (state, api) => {
            const neighbors = api.getEnemyNeighborCities(state.playerFaction);
            if (neighbors.length === 0) return '周邊暫無敵城，細作帶回敵情地圖，名聲 +10。';
            const target = neighbors[Math.floor(Math.random() * neighbors.length)];
            target.food = Math.floor(target.food * 0.55);
            target.defense = Math.max(10, target.defense - 20);
            return `大火借東南風勢席捲敵城【${target.name}】，糧草燒毀近半、城防重創！`;
          }
        }
      ]
    },
    {
      id: 'ev_huatuo',
      title: '神醫華佗遊方過境',
      minTurn: 6,
      condition: () => true,
      text: '一代神醫「華佗」行醫途經主公轄境，正值換季軍中偶有疫病，將士盼能請神醫駐留診治。',
      choices: [
        {
          label: '禮請華佗入府效力',
          desc: '若華佗尚未出仕則直接加入麾下；否則全城回復傷兵並增士氣！',
          effect: (state, api) => {
            const cap = api.getCapital(state.playerFaction);
            const ht = state.officers.huatuo;
            if (ht && ht.factionId === null && cap) {
              ht.factionId = state.playerFaction;
              ht.cityId = cap.id;
              ht.loyalty = 95;
              return `神醫華佗感念主公愛民之心，正式加入麾下進駐 ${cap.name}！`;
            }
            api.getFactionCities(state.playerFaction).forEach(c => {
              c.troops += 600;
              c.morale = Math.min(100, c.morale + 10);
            });
            return '華佗留下麻沸散與養生奇方，各城傷兵康復、士氣大增！';
          }
        },
        {
          label: '贈藥濟民，廣積仁德',
          desc: '名聲 +18，所有城池商業與農業 +10。',
          effect: (state, api) => {
            state.factions[state.playerFaction].reputation += 18;
            api.getFactionCities(state.playerFaction).forEach(c => {
              c.agri += 10; c.comm += 10;
            });
            return '百姓口耳相傳主公仁德，四境繁榮興盛！';
          }
        }
      ]
    },
    {
      id: 'ev_lianhuan',
      title: '連環妙計・暗潮洶湧',
      minTurn: 8,
      condition: () => true,
      text: '帳下謀士密報：某鄰國大將與其君主素有嫌隙，若趁機施以重金離間，便可令其軍心渙散！',
      choices: [
        {
          label: '密撥 200 金行離間之計',
          desc: '所有鄰近敵城駐將忠誠度大幅降低，更易挖角！',
          effect: (state, api) => {
            const cap = api.getCapital(state.playerFaction);
            if (cap) cap.gold = Math.max(0, cap.gold - 200);
            const neighbors = api.getEnemyNeighborCities(state.playerFaction);
            let count = 0;
            neighbors.forEach(c => {
              api.getCityOfficers(c.id).forEach(o => {
                if (state.factions[c.owner]?.leaderId !== o.id) {
                  o.loyalty = Math.max(30, o.loyalty - 18);
                  count++;
                }
              });
            });
            return count > 0
              ? `離間密信奏效！鄰近敵城共有 ${count} 名武將忠誠大降，正是挖角良機！`
              : '敵國暫無破綻，但已成功摸清周邊部署。';
          }
        },
        {
          label: '堂堂正正以實力決勝',
          desc: '名聲 +12，全軍麾下武將忠誠 +8。',
          effect: (state, api) => {
            state.factions[state.playerFaction].reputation += 12;
            Object.values(state.officers).forEach(o => {
              if (o.factionId === state.playerFaction) o.loyalty = Math.min(100, o.loyalty + 8);
            });
            return '主公光明磊落之風令眾將欽服，全軍上下團結一心！';
          }
        }
      ]
    },
    {
      id: 'ev_harvest',
      title: '風調雨順・天下大豐收',
      minTurn: 9,
      condition: () => true,
      text: '今年風調雨順、稻浪翻金，各郡縣倉庫皆已堆滿新穀，商旅絡繹不絕！',
      choices: [
        {
          label: '充實軍倉，準備大舉北伐／南征',
          desc: '每一座自家城池獲得 600 金與 1200 糧草！',
          effect: (state, api) => {
            api.getFactionCities(state.playerFaction).forEach(c => {
              c.gold += 600;
              c.food += 1200;
            });
            return '各城府庫充盈、糧草堆積如山，隨時可以揮師天下！';
          }
        },
        {
          label: '減免一半賦稅與民同樂',
          desc: '各城獲 300 金，名聲 +20，全城城防 +15！',
          effect: (state, api) => {
            state.factions[state.playerFaction].reputation += 20;
            api.getFactionCities(state.playerFaction).forEach(c => {
              c.gold += 300;
              c.defense = Math.min(200, c.defense + 15);
            });
            return '百姓感恩戴德，自發協助修築堅城，城防更形穩固！';
          }
        }
      ]
    },
    {
      id: 'ev_imperial_edict',
      title: '密詔天下・奉旨討逆',
      minTurn: 11,
      condition: (state, api) => api.getFactionCities(state.playerFaction).length >= 3,
      text: '暗使深夜送來密詔，讚許主公威名日盛，敕封「大將軍」之職，准許號令諸侯共安社稷！',
      choices: [
        {
          label: '宣讀敕詔，大犒三軍！',
          desc: '名聲 +25，主城新增 2500 精兵，全軍士氣拉滿！',
          effect: (state, api) => {
            state.factions[state.playerFaction].reputation += 25;
            const cap = api.getCapital(state.playerFaction);
            if (cap) cap.troops += 2500;
            api.getFactionCities(state.playerFaction).forEach(c => { c.morale = 100; });
            return '大將軍威名震懾九州，四方豪傑聞風來投！';
          }
        },
        {
          label: '低調納詔，廣築城防積蓄實力',
          desc: '全城金錢 +500、城防 +20，低調穩健擴張。',
          effect: (state, api) => {
            api.getFactionCities(state.playerFaction).forEach(c => {
              c.gold += 500;
              c.defense = Math.min(200, c.defense + 20);
            });
            return '各城暗中儲備金銀並加固城牆，根基穩如泰山！';
          }
        }
      ]
    }
  ];

  // 自創勢力可選顏色
  const CUSTOM_COLORS = [
    '#a82820', '#235fa4', '#2b824f', '#803999', '#c48619', '#1e7e85', '#b5466c', '#544335'
  ];

  // 24 件三國經典名器寶物（神兵、名馬、兵書、珍寶）
  const TREASURES = [
    // 神兵（武器）
    { id: 'qinglong_dao',  name: '青龍偃月刀', cat: 'weapon', icon: '⚔️', rarity: '神品', bonuses: { war: 10, lea: 3 }, initOwner: 'guanyu', desc: '重八十二斤的冷豔鋸，武聖關羽隨身神兵。' },
    { id: 'fangtian_ji',   name: '方天畫戟',   cat: 'weapon', icon: '⚔️', rarity: '神品', bonuses: { war: 12 },        initOwner: 'lubu',   desc: '天下無雙呂布所持神戟，橫掃千軍無人能擋。' },
    { id: 'zhangba_mao',   name: '丈八蛇矛',   cat: 'weapon', icon: '⚔️', rarity: '名品', bonuses: { war: 9 },         initOwner: 'zhangfei', desc: '矛尖如遊蛇吐信，張飛長坂坡威震百萬敵軍之兵。' },
    { id: 'yitian_jian',   name: '倚天劍',     cat: 'weapon', icon: '⚔️', rarity: '神品', bonuses: { war: 8, lea: 4 }, initOwner: 'caocao', desc: '曹操佩劍，鎮威四海、削鐵如泥。' },
    { id: 'shuanggu_jian', name: '雌雄雙股劍', cat: 'weapon', icon: '⚔️', rarity: '名品', bonuses: { war: 6, cha: 6 }, initOwner: 'liubei', desc: '劉備隨身雙劍，仁德與英氣並存。' },
    { id: 'qinggang_jian', name: '青釭劍',     cat: 'weapon', icon: '⚔️', rarity: '神品', bonuses: { war: 9, lea: 2 }, initOwner: null,     desc: '削鐵如泥的絕世寶劍，常山趙雲曾奪之斬將奪旗。' },
    { id: 'guding_dao',    name: '古錠刀',     cat: 'weapon', icon: '⚔️', rarity: '名品', bonuses: { war: 8, lea: 2 }, initOwner: 'sunce',  desc: '江東孫氏傳家寶刀，所向披靡。' },
    { id: 'longdan_qiang', name: '龍膽亮銀槍', cat: 'weapon', icon: '⚔️', rarity: '神品', bonuses: { war: 9, lea: 3 }, initOwner: 'zhaoyun', desc: '通體亮銀如龍鱗，助武將七進七出無所畏懼。' },
    { id: 'qixing_dao',    name: '七星寶刀',   cat: 'weapon', icon: '⚔️', rarity: '珍品', bonuses: { war: 6, int: 4 }, initOwner: null,     desc: '鑲嵌七寶的稀世短刀，刺客與智將皆愛不釋手。' },
    { id: 'tieshuo_ji',    name: '雙鐵戟',     cat: 'weapon', icon: '⚔️', rarity: '名品', bonuses: { war: 8 },         initOwner: 'dianwei', desc: '重八十斤的雙鐵重戟，力大無窮者方能揮舞。' },

    // 名馬（坐騎）
    { id: 'chitu_ma',      name: '赤兔馬',     cat: 'horse',  icon: '🐎', rarity: '神品', bonuses: { lea: 8, war: 5 }, initOwner: 'lubu',   desc: '日行千里、渡水登山如履平地的天下第一神駒。' },
    { id: 'jueying_ma',    name: '絕影馬',     cat: 'horse',  icon: '🐎', rarity: '名品', bonuses: { lea: 7, war: 3 }, initOwner: 'caocao', desc: '奔馳如風、連影子也追不上的名駿。' },
    { id: 'dilu_ma',       name: '的盧馬',     cat: 'horse',  icon: '🐎', rarity: '名品', bonuses: { lea: 6, cha: 5 }, initOwner: null,     desc: '一躍檀溪救主的傳奇良駒，危難時總能逢凶化吉。' },
    { id: 'zhuahuang_ma',  name: '爪黃飛電',   cat: 'horse',  icon: '🐎', rarity: '名品', bonuses: { lea: 6, cha: 6 }, initOwner: null,     desc: '通體雪白、四蹄金黃的帝王儀仗神駒。' },
    { id: 'bailong_ma',    name: '照夜玉獅子', cat: 'horse',  icon: '🐎', rarity: '珍品', bonuses: { lea: 5, war: 4 }, initOwner: null,     desc: '銀鬃飛雪的西涼神馬，衝鋒突擊勢不可擋。' },

    // 兵書（典籍）
    { id: 'sunzi_bingfa',  name: '孫子兵法',   cat: 'book',   icon: '📖', rarity: '神品', bonuses: { int: 10, lea: 6 }, initOwner: 'sunquan', desc: '兵學聖典，知己知彼、百戰不殆。' },
    { id: 'dunjia_book',   name: '遁甲天書',   cat: 'book',   icon: '📖', rarity: '神品', bonuses: { int: 12 },         initOwner: null,      desc: '傳說記載呼風喚雨奇門陣法的絕世奇書。' },
    { id: 'mengde_book',   name: '孟德新書',   cat: 'book',   icon: '📖', rarity: '名品', bonuses: { int: 8, pol: 6 },  initOwner: null,      desc: '匯集多年征戰與治國精髓的兵法十三篇。' },
    { id: 'taiping_book',  name: '太平要術',   cat: 'book',   icon: '📖', rarity: '名品', bonuses: { int: 9, cha: 5 },  initOwner: null,      desc: '深藏治世與收攬人心秘術的奇卷。' },
    { id: 'qingnang_book', name: '青囊書',     cat: 'book',   icon: '📖', rarity: '名品', bonuses: { pol: 8, int: 6 },  initOwner: 'huatuo',  desc: '神醫華佗畢生心血所著醫經，濟世安民。' },

    // 玉璽名物（珍寶）
    { id: 'imperial_seal', name: '傳國玉璽',   cat: 'relic',  icon: '👑', rarity: '絕世', bonuses: { cha: 12, pol: 10, lea: 6 }, initOwner: null, desc: '受命於天、既壽永昌！天下諸侯夢寐以求的至高神器！' },
    { id: 'yushan_fan',    name: '白羽扇',     cat: 'relic',  icon: '🪶', rarity: '神品', bonuses: { int: 8, cha: 5 },  initOwner: 'zhugeliang', desc: '臥龍先生羽扇綸巾，輕搖之間決勝千里。' },
    { id: 'jiaowei_qin',   name: '焦尾古琴',   cat: 'relic',  icon: '🎵', rarity: '名品', bonuses: { int: 6, cha: 8 },  initOwner: 'zhouyu',     desc: '曲有誤、周郎顧，音色清越的天下名琴。' },
    { id: 'heshibi_jade',  name: '和氏璧',     cat: 'relic',  icon: '💎', rarity: '神品', bonuses: { cha: 10, pol: 8 }, initOwner: null,         desc: '價值連城的無瑕美玉，佩之則賢才紛紛來投。' }
  ];

  const TREASURE_CATS = {
    weapon: '神兵',
    horse:  '名馬',
    book:   '兵書',
    relic:  '珍寶'
  };

  // 6 種城池特色建築設施（每座城可依規模興建 2～4 座！）
  const BUILDINGS = {
    barracks: { id: 'barracks', name: '大兵營', icon: '⚔️', cost: 450, desc: '本城徵兵人數 +40%，每次訓練士氣額外 +5' },
    market:   { id: 'market',   name: '大市場', icon: '🏮', cost: 450, desc: '本城每月與每季稅收金錢大幅提升 +45%' },
    granary:  { id: 'granary',  name: '大糧倉', icon: '🌾', cost: 450, desc: '本城每月與夏秋豐收糧草產量提升 +45%' },
    tower:    { id: 'tower',    name: '守城箭樓', icon: '🏹', cost: 500, desc: '守城戰每回合自動萬箭齊發，免費射殺攻城敵軍！' },
    forge:    { id: 'forge',    name: '神兵鍛造坊', icon: '🔨', cost: 650, desc: '每逢四月與十月有高機率打造出名器寶物入庫！' },
    academy:  { id: 'academy',  name: '求賢館', icon: '🏛️', cost: 500, desc: '本城探索找到在野名將與失落神寶的機率 +35%！' }
  };

  // 4 大古代兵法陣型
  const FORMATIONS = {
    yulin:    { id: 'yulin',    name: '魚鱗陣', icon: '🐟', atkMul: 1.18, defMul: 0.92, chargeMul: 1.0,  rangedMul: 1.0,  desc: '攻勢銳利：全軍傷害 +18%，微降防禦' },
    fangyuan: { id: 'fangyuan', name: '方圓陣', icon: '🛡️', atkMul: 0.94, defMul: 1.24, chargeMul: 1.0,  rangedMul: 1.0,  desc: '鐵壁固守：承受傷害大幅減少 22%' },
    fengshi:  { id: 'fengshi',  name: '鋒矢陣', icon: '⚡', atkMul: 1.05, defMul: 0.95, chargeMul: 1.30, rangedMul: 0.92, desc: '尖刀突穿：突擊衝鋒傷害 +30% 且破城防加倍' },
    heyi:     { id: 'heyi',     name: '鶴翼陣', icon: '🦅', atkMul: 1.02, defMul: 1.0,  chargeMul: 0.95, rangedMul: 1.26, desc: '兩翼包抄：弓箭齊射與火攻威力 +26%' }
  };

  // 5 階官職冊封系統
  const RANKS = [
    { id: 'none',      name: '校尉',     meritReq: 0,   cost: 0,   powerMul: 1.00, intMul: 1.00, unique: false, desc: '基礎軍職，無額外加成' },
    { id: 'zhenjun',   name: '鎮軍將軍', meritReq: 25,  cost: 200, powerMul: 1.08, intMul: 1.05, unique: false, desc: '帶兵攻防 +8%、計策 +5%、忠誠 +5' },
    { id: 'cheqi',     name: '車騎將軍', meritReq: 60,  cost: 350, powerMul: 1.15, intMul: 1.10, unique: false, desc: '帶兵攻防 +15%、計策 +10%、忠誠 +8' },
    { id: 'dudu',      name: '大都督',   meritReq: 100, cost: 500, powerMul: 1.20, intMul: 1.22, unique: false, desc: '帶兵攻防 +20%、火攻計策 +22%、忠誠 +10' },
    { id: 'dajiangjun',name: '大將軍',   meritReq: 140, cost: 700, powerMul: 1.28, intMul: 1.20, unique: true,  desc: '全軍唯一最高武職！攻防 +28%、忠誠直衝 100！' }
  ];

  // 名將專屬無雙大絕招名稱與效果台詞
  const ULTIMATES = {
    guanyu:      { name: '青龍偃月斬',     quote: '「看爾乃插標賣首爾！」青龍刀芒劈開千軍！', dmgMul: 2.35, moraleDrop: 24, defBreak: 22 },
    zhangfei:    { name: '長坂坡驚雷喝',   quote: '「燕人張翼德在此！」怒喝震懾敵軍肝膽俱裂！', dmgMul: 2.15, moraleDrop: 34, defBreak: 16 },
    zhugeliang:  { name: '借東風・八陣圖', quote: '「萬事俱備，只欠東風！」漫天火雨與奇陣吞沒敵營！', dmgMul: 2.40, moraleDrop: 28, defBreak: 32 },
    zhaoyun:     { name: '七進七出龍膽槍', quote: '「常山趙子龍在此！」銀槍化龍貫穿敵軍本陣！', dmgMul: 2.30, moraleDrop: 22, defBreak: 18 },
    lubu:        { name: '鬼神無雙亂舞',   quote: '「誰敢與我一戰！」方天畫戟橫掃千軍如卷席！', dmgMul: 2.60, moraleDrop: 32, defBreak: 24 },
    zhouyu:      { name: '赤壁連天火海',   quote: '「火起江東，燒盡曹賊！」烈焰衝天蔽日！', dmgMul: 2.45, moraleDrop: 30, defBreak: 30 },
    caocao:      { name: '魏武天下歸心',   quote: '「寧教我負天下人！」虎豹騎全軍突襲勢不可擋！', dmgMul: 2.25, moraleDrop: 26, defBreak: 22 },
    sunce:       { name: '小霸王破陣怒濤', quote: '「江東健兒，隨我衝殺！」霸王之威撼動沙場！', dmgMul: 2.30, moraleDrop: 28, defBreak: 20 },
    simayi:      { name: '冢虎天罰奇謀',   quote: '「善敗者終勝！」深謀陷阱令敵軍自相踐踏！', dmgMul: 2.25, moraleDrop: 30, defBreak: 26 },
    machao:      { name: '西涼錦騎天降',   quote: '「西涼鐵騎，踏平敵陣！」神威天將軍橫衝直撞！', dmgMul: 2.35, moraleDrop: 24, defBreak: 20 },
    zhangliao:   { name: '逍遙津突襲破敵', quote: '「張文遠在此！」八百精騎殺得敵軍魂飛魄散！', dmgMul: 2.30, moraleDrop: 30, defBreak: 18 },
    diaochan:    { name: '閉月連環迷陣',   quote: '纖手輕揚，敵軍陣腳大亂、士氣崩盤！', dmgMul: 1.95, moraleDrop: 38, defBreak: 15 },
    zhangjiao:   { name: '蒼天已死雷火咒', quote: '「黃天當立！」狂雷烈火從天而降！', dmgMul: 2.35, moraleDrop: 30, defBreak: 25 }
  };

  // 歷史初始羈絆（桃園結義、江東雙璧、夫妻聯姻）
  const INITIAL_BONDS = [
    { a: 'liubei', b: 'guanyu', type: 'sworn', label: '桃園結義' },
    { a: 'liubei', b: 'zhangfei', type: 'sworn', label: '桃園結義' },
    { a: 'guanyu', b: 'zhangfei', type: 'sworn', label: '桃園結義' },
    { a: 'sunce', b: 'zhouyu', type: 'sworn', label: '總角之好' },
    { a: 'zhouyu', b: 'xiaoqiao', type: 'marriage', label: '琴瑟和鳴' },
    { a: 'sunce', b: 'daqiao', type: 'marriage', label: '江東佳偶' },
    { a: 'lubu', b: 'diaochan', type: 'marriage', label: '英雄美人' },
    { a: 'zhugeliang', b: 'huangyueying', type: 'marriage', label: '才子佳人' },
    { a: 'menghuo', b: 'zhurong', type: 'marriage', label: '南蠻王偶' }
  ];

  return {
    SKILLS,
    TROOP_TYPES,
    CITIES,
    OFFICERS,
    FACTIONS_META,
    SCENARIOS,
    HISTORICAL_EVENTS,
    CUSTOM_COLORS,
    TREASURES,
    TREASURE_CATS,
    BUILDINGS,
    FORMATIONS,
    RANKS,
    ULTIMATES,
    INITIAL_BONDS
  };
})();
