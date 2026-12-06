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
    ['zuoci',    '左慈', 68, 42, 98, 74, 86, 'archer',   'shensuan',  '深不可測的亂世奇人，精通遁甲仙術。'],

    // ==================== 擴充三國名將 120 位（總計 210 位正統三國武將！） ====================
    // 格式：[id, name, lea, war, int, pol, cha, troop, skill, bio, homeFaction, homeCity]
    // 魏系擴充（30位）
    ['caohong',    '曹洪', 82, 84, 62, 58, 72, 'cavalry',  'tiebi',     '捨命獻馬救曹操的曹氏宿將，驍勇善戰。', 'caocao', 'xuchang'],
    ['caochun',    '曹純', 87, 84, 70, 62, 76, 'cavalry',  'feijiang',  '虎豹騎統帥，率精騎千里奔襲破敵無數。', 'caocao', 'xuchang'],
    ['caozhen',    '曹真', 88, 82, 76, 74, 82, 'cavalry',  'shenjiang', '曹魏大司馬，屢次成功抵禦諸葛亮北伐。', 'caocao', 'changan'],
    ['caoxiu',     '曹休', 80, 81, 68, 64, 74, 'cavalry',  'jixing',    '曹操讚為千里駒的曹氏猛將。', 'caocao', 'shouchun'],
    ['caozhang',   '曹彰', 85, 93, 56, 46, 74, 'cavalry',  'wushuang',  '黃鬚兒曹彰，力能搏猛虎、平定北方烏桓。', 'caocao', 'ye'],
    ['xiahoushang','夏侯尚', 83, 76, 78, 72, 76, 'cavalry', 'jixing',   '曹魏征南大將軍，智勇兼備的夏侯名將。', 'caocao', 'wancheng'],
    ['xiahouba',   '夏侯霸', 82, 86, 66, 58, 74, 'cavalry', 'bawang',   '夏侯淵之子，勇猛剛烈的關中名將。', 'caocao', 'tianshui'],
    ['xiahouwei',  '夏侯威', 78, 80, 68, 66, 74, 'infantry','tiebi',    '夏侯氏重將，鎮守邊疆治軍嚴謹。', 'caocao', 'changan'],
    ['simashi',    '司馬師', 89, 74, 90, 90, 84, 'cavalry', 'guimou',   '司馬懿長子，深沉果決的曹魏權臣。', 'caocao', 'luoyang'],
    ['simazhao',   '司馬昭', 86, 68, 89, 91, 82, 'infantry','guimou',   '司馬懿次子，運籌滅蜀奠定晉朝基業。', 'caocao', 'luoyang'],
    ['wenyang',    '文鴦', 86, 96, 62, 48, 76, 'cavalry',  'wushuang',  '七進七出司馬師大營的三國後期第一猛將！', null, 'shouchun'],
    ['haozhao',    '郝昭', 91, 82, 84, 72, 80, 'archer',   'tiebi',     '陳倉千人死守諸葛亮數萬大軍的守城神將！', 'caocao', 'changan'],
    ['manchong',   '滿寵', 86, 66, 86, 88, 78, 'archer',   'tiebi',     '固守樊城與合肥新城的名臣名將。', 'caocao', 'xuchang'],
    ['guohuai',    '郭淮', 88, 78, 84, 78, 80, 'archer',   'dongcha',   '長駐隴右多次識破蜀軍奇襲的魏國名將。', 'caocao', 'tianshui'],
    ['wangshuang', '王雙', 78, 90, 42, 34, 58, 'cavalry',  'huchi',     '手舞六十斤大刀與流星錘的曹魏猛漢。', 'caocao', 'changan'],
    ['xuzhi',      '徐質', 79, 86, 54, 46, 62, 'cavalry',  'bawang',    '開山大斧威力驚人的曹魏先鋒悍將。', 'caocao', 'tianshui'],
    ['chentai',    '陳泰', 87, 78, 86, 84, 84, 'cavalry',  'dongcha',   '智勇雙全的雍州刺史，屢破姜維北伐。', 'caocao', 'tianshui'],
    ['wangji',     '王基', 86, 76, 85, 84, 80, 'infantry', 'dongcha',   '文武兼資的曹魏名將，料敵極準。', 'caocao', 'shouchun'],
    ['guanqiujian','毌丘儉', 85, 82, 76, 72, 78, 'cavalry', 'jixing',   '遠征遼東與高句麗刻石紀功的魏國虎將。', 'caocao', 'beiping'],
    ['zhugedan',   '諸葛誕', 82, 76, 78, 78, 80, 'infantry','tiebi',    '淮南重鎮名將，素有威名。', 'caocao', 'shouchun'],
    ['yanghu',     '羊祜', 92, 72, 88, 92, 95, 'infantry', 'renzheng',  '輕裘緩帶鎮守襄陽、以德服人的儒將典範。', null, 'xiangyang'],
    ['duyu',       '杜預', 93, 74, 92, 94, 88, 'infantry', 'shensuan',  '破竹之勢平定江南的文武全才「杜武庫」。', null, 'luoyang'],
    ['zhongyao',   '鐘繇', 64, 34, 86, 94, 88, 'archer',   'renzheng',  '楷書鼻祖兼曹魏太傅，治政理財極精。', 'caocao', 'changan'],
    ['huaxin',     '華歆', 56, 30, 82, 90, 80, 'archer',   'renzheng',  '曹魏重臣，擅長內政與外交安撫。', 'caocao', 'xuchang'],
    ['wanglang',   '王朗', 54, 28, 80, 88, 78, 'archer',   'renzheng',  '博學名士，曾任曹魏司徒掌理朝政。', 'caocao', 'luoyang'],
    ['chenqun',    '陳群', 60, 26, 86, 96, 88, 'archer',   'renzheng',  '創立九品中正制的曹魏治國奇才。', 'caocao', 'xuchang'],
    ['xinpi',      '辛毗', 62, 36, 84, 88, 82, 'archer',   'dongcha',   '直言敢諫的剛正名臣，常隨軍參贊軍機。', 'caocao', 'ye'],
    ['yangxiu',    '楊修', 44, 22, 91, 80, 72, 'archer',   'guimou',    '才思敏捷過人的名門才子，擅解暗語奇謀。', 'caocao', 'changan'],
    ['liuye',      '劉曄', 72, 42, 92, 84, 78, 'archer',   'huoshen',   '發明霹靂車攻城的曹魏奇謀軍師。', 'caocao', 'shouchun'],
    ['xunyou',     '荀攸', 78, 36, 96, 88, 82, 'archer',   'shensuan',  '曹操軍師「謀主」，十二奇策料敵如神！', 'caocao', 'xuchang'],

    // 蜀系擴充（28位）
    ['wangping',   '王平', 89, 82, 78, 68, 78, 'infantry', 'tiebi',     '統領無當飛軍、力保街亭與漢中的蜀漢鐵壁名將。', 'liubei', 'hanzhong'],
    ['masu',       '馬謖', 72, 62, 88, 76, 76, 'archer',   'guimou',    '才器過人、深通攻心之策的蜀漢參軍。', 'liubei', 'xiangyang'],
    ['feiyi',      '費禕', 76, 40, 88, 94, 90, 'archer',   'renzheng',  '蜀漢四大名相之一，從容應變治國有方。', 'liubei', 'chengdu'],
    ['dongyun',    '董允', 64, 34, 84, 91, 88, 'infantry', 'renzheng',  '剛正不阿的蜀漢賢臣，深得諸葛亮信賴。', 'liubei', 'chengdu'],
    ['zhangyi_s',  '張翼', 84, 82, 72, 70, 76, 'infantry', 'tiebi',     '蜀漢後期重將，隨姜維多次北伐建功。', 'liubei', 'chengdu'],
    ['zhangni',    '張嶷', 86, 84, 80, 76, 82, 'cavalry',  'shenjiang', '平定南中、忠勇雙全的蜀漢悍將。', 'liubei', 'jiangzhou'],
    ['liaohua',    '廖化', 80, 81, 66, 60, 78, 'infantry', 'tiebi',     '歷經三國全程的忠義老將，老當益壯。', 'liubei', 'xiangyang'],
    ['zhoucang',   '周倉', 76, 86, 52, 46, 74, 'infantry', 'huchi',     '為關羽扛青龍偃月刀的忠勇大漢，飛毛腿善水戰。', 'liubei', 'xuzhou'],
    ['guansuo',    '關索', 82, 89, 68, 56, 84, 'cavalry',  'wushuang',  '關羽英俊三子，武藝高強、深受將士愛戴。', null, 'jiangling'],
    ['baosanniang','鮑三娘', 78, 86, 68, 60, 88, 'cavalry', 'meiren',   '武藝超群的巾幗女俠，與關索並肩殺敵。', null, 'jiangling'],
    ['zhangxingcai','張星彩', 80, 85, 72, 70, 90, 'infantry','tiebi',   '張飛之女，剛柔並濟、持槍盾守護蜀漢。', 'liubei', 'chengdu'],
    ['xiahou_lady','夏侯氏', 52, 36, 74, 78, 88, 'archer',  'meiren',   '張飛賢妻，出身名門、賢淑通達。', 'liubei', 'xuzhou'],
    ['mizhu',      '糜竺', 56, 30, 76, 90, 90, 'archer',   'renzheng',  '傾盡家財資助劉備起兵的徐州富商名臣。', 'liubei', 'xuzhou'],
    ['mifang',     '糜芳', 68, 70, 56, 64, 62, 'infantry', 'tiebi',     '糜竺之弟，早年追隨劉備轉戰四方。', 'liubei', 'xuzhou'],
    ['sunqian',    '孫乾', 54, 30, 80, 86, 90, 'archer',   'renzheng',  '劉備麾下首席外交使節，口才出眾。', 'liubei', 'xuzhou'],
    ['jianyong',   '簡雍', 58, 38, 82, 85, 86, 'archer',   'renzheng',  '劉備同鄉摯友，風趣機敏、擅長勸降。', 'liubei', 'xuzhou'],
    ['yiji',       '伊籍', 56, 28, 84, 88, 88, 'archer',   'renzheng',  '機警明敏的荊州名士，曾暗中救劉備脫險。', 'liubei', 'xiangyang'],
    ['dengzhi',    '鄧芝', 76, 60, 86, 88, 92, 'archer',   'dongcha',   '出使東吳重修吳蜀同盟的鐵骨外交家。', 'liubei', 'chengdu'],
    ['donghe',     '董和', 62, 34, 82, 92, 86, 'infantry', 'renzheng',  '清廉勤政的巴蜀良吏，諸葛亮極為敬重。', 'liubei', 'chengdu'],
    ['liuba',      '劉巴', 52, 24, 88, 94, 76, 'archer',   'renzheng',  '發行直百錢穩定蜀漢財政的理財奇才。', null, 'changsha'],
    ['liyan',      '李嚴', 86, 84, 78, 80, 72, 'infantry', 'tiebi',     '與諸葛亮同受託孤的蜀漢重將，統兵穩健。', 'liuzhang', 'jiangzhou'],
    ['wuyi',       '吳懿', 83, 78, 72, 74, 78, 'cavalry',  'shenjiang', '蜀漢車騎將軍，鎮守漢中的資深名將。', 'liuzhang', 'chengdu'],
    ['wuban',      '吳班', 80, 82, 66, 60, 74, 'cavalry',  'jixing',    '豪俠仗義、衝鋒在前的蜀漢勇將。', 'liubei', 'jiangzhou'],
    ['chendao',    '陳到', 88, 88, 70, 62, 80, 'infantry', 'tiebi',     '統領「白毦兵」的劉備貼身禁衛名將，威名僅次趙雲！', 'liubei', 'xuzhou'],
    ['shamoke',    '沙摩柯', 78, 88, 42, 32, 68, 'infantry','huchi',    '五溪蠻王，揮舞鐵蒺藜骨朵勇冠三軍。', null, 'jiangling'],
    ['huojun',     '霍峻', 88, 78, 80, 72, 80, 'archer',   'tiebi',     '率數百兵死守葭萌關一年的守城奇將。', 'liubei', 'hanzhong'],
    ['goufu',      '句扶', 82, 85, 64, 56, 76, 'infantry', 'wushuang',  '與王平齊名的蜀漢忠勇大將。', 'liubei', 'hanzhong'],
    ['liufeng',    '劉封', 82, 85, 64, 56, 70, 'cavalry',  'bawang',    '劉備義子，武藝出眾、擅長急襲作戰。', 'liubei', 'xiangyang'],

    // 吳系擴充（26位）
    ['zhuran',     '朱然', 88, 80, 82, 74, 78, 'archer',   'tiebi',     '江陵苦守半年擊退魏軍的東吳鐵壁名將。', 'sunce', 'wujun'],
    ['zhuhuan',    '朱桓', 87, 85, 78, 68, 76, 'infantry', 'shenjiang', '濡須口以少勝多大破曹仁的江東猛將。', 'sunce', 'jianye'],
    ['panzhang',   '潘璋', 82, 84, 68, 56, 64, 'cavalry',  'jixing',    '擅長奇襲追擊的東吳悍將。', 'sunce', 'wujun'],
    ['jiangqin',   '蔣欽', 83, 84, 70, 66, 78, 'archer',   'baima',     '江東十二虎臣之一，折節讀書成大器。', 'sunce', 'jianye'],
    ['dongxi',     '董襲', 82, 87, 58, 52, 74, 'infantry', 'huchi',     '身長八尺、力斬黃祖水軍大將的江東壯士。', 'sunce', 'chaisang'],
    ['chenwu',     '陳武', 82, 88, 56, 48, 76, 'infantry', 'wushuang',  '廬江精銳統帥，捨身護主血戰沙場。', 'sunce', 'jianye'],
    ['lingcao',    '凌操', 82, 86, 60, 52, 76, 'cavalry',  'jixing',    '凌統之父，每戰身先士卒的江東先鋒。', 'sunce', 'wujun'],
    ['heqi',       '賀齊', 87, 84, 78, 76, 80, 'infantry', 'bawang',    '裝備華麗精良、平定山越百戰百勝的吳將。', 'sunce', 'wujun'],
    ['quancong',   '全琮', 82, 78, 76, 78, 84, 'infantry', 'renzheng',  '散財濟民、深受江東士民愛戴的吳國大司馬。', 'sunce', 'wujun'],
    ['lukang',     '陸抗', 94, 76, 92, 88, 90, 'archer',   'shensuan',  '陸遜之子，三國最後一位頂尖名將，鎮守荊州！', 'sunce', 'jianye'],
    ['zhugeke',    '諸葛恪', 82, 56, 90, 78, 76, 'archer',  'guimou',   '才思機敏、東興大捷破魏的東吳奇才。', 'sunce', 'jianye'],
    ['zhugejin',   '諸葛瑾', 72, 42, 84, 88, 92, 'archer',  'renzheng', '諸葛亮之兄，忠厚寬和的東吳重臣。', 'sunce', 'jianye'],
    ['buzhi',      '步騭', 78, 52, 86, 90, 88, 'archer',   'renzheng',  '平定交州、清雅有度的東吳丞相。', 'sunce', 'chaisang'],
    ['guyong',     '顧雍', 62, 28, 85, 94, 88, 'archer',   'renzheng',  '沉默寡言卻治國十九載穩若磐石的東吳丞相。', 'sunce', 'wujun'],
    ['kanze',      '闞澤', 54, 28, 88, 86, 82, 'archer',   'lianhuan',  '赤壁獻詐降書瞞過曹操的江東智士。', 'sunce', 'chaisang'],
    ['zhanghong',  '張紘', 60, 26, 88, 94, 88, 'archer',   'renzheng',  '與張昭並稱「江東二張」的頂級治政謀臣。', 'sunce', 'jianye'],
    ['yufan',      '虞翻', 62, 46, 87, 82, 72, 'archer',   'dongcha',   '精通易經醫術、直言敢諫的會稽名士。', 'sunce', 'wujun'],
    ['yanjun',     '嚴畯', 54, 26, 82, 88, 86, 'archer',   'renzheng',  '謙遜純儒，深諳典籍與地方治理。', 'sunce', 'jianye'],
    ['sunjian',    '孫堅', 93, 93, 76, 72, 90, 'cavalry',  'bawang',    '江東猛虎！破黃巾、斬華雄的孫氏開基霸主！', null, 'changsha'],
    ['sunjing',    '孫靜', 78, 70, 78, 80, 82, 'infantry', 'tiebi',     '孫堅之弟，獻計助孫策奇襲取江東。', 'sunce', 'wujun'],
    ['sunhuan',    '孫桓', 84, 82, 74, 68, 78, 'infantry', 'tiebi',     '夷陵死守夷道立下大功的江東少將。', 'sunce', 'chaisang'],
    ['sunshao',    '孫韶', 84, 82, 74, 72, 80, 'cavalry',  'jixing',    '久鎮廣陵、善用間諜奇襲的東吳宗室名將。', 'sunce', 'jianye'],
    ['liuzan',     '留贊', 84, 88, 62, 54, 78, 'infantry', 'wushuang',  '出戰必高歌鼓氣、百戰勇猛的東吳奇將。', 'sunce', 'wujun'],
    ['zhuju',      '朱據', 78, 78, 74, 78, 84, 'infantry', 'renzheng',  '文武雙全、忠直愛民的江東名臣。', 'sunce', 'jianye'],
    ['zhangcheng', '張承', 80, 74, 80, 80, 84, 'archer',   'dongcha',   '張昭長子，能識拔人才的江東名將。', 'sunce', 'jianye'],
    ['zhuzhi',     '朱治', 80, 74, 76, 82, 84, 'infantry', 'renzheng',  '追隨孫堅父子三代的江東開國元老。', 'sunce', 'wujun'],

    // 袁紹／河北／公孫瓚／黑山軍擴充（12位）
    ['shenpei',    '審配', 84, 70, 85, 86, 74, 'archer',   'tiebi',     '誓死固守鄴城不降的河北鐵血忠臣。', 'yuanshao', 'ye'],
    ['guotu',      '郭圖', 58, 36, 82, 76, 62, 'archer',   'guimou',    '長於權謀獻策的袁紹帳下謀士。', 'yuanshao', 'ye'],
    ['fengji',     '逢紀', 64, 40, 84, 80, 68, 'archer',   'lianhuan',  '智計多端、助袁紹奪取冀州的謀士。', 'yuanshao', 'ye'],
    ['xuyou',      '許攸', 56, 30, 89, 74, 58, 'archer',   'guimou',    '獻計奇襲烏巢一舉改寫官渡戰局的奇謀士。', 'yuanshao', 'ye'],
    ['chunyuqiong','淳于瓊', 74, 78, 56, 52, 64, 'infantry','huchi',    '曾任西園八校尉的河北宿將。', 'yuanshao', 'ye'],
    ['gaolan',     '高覽', 83, 86, 64, 54, 70, 'cavalry',  'shenjiang', '河北四庭柱之一，武藝剛猛穩重。', 'yuanshao', 'ye'],
    ['yuantan',    '袁譚', 78, 78, 66, 64, 74, 'cavalry',  'bawang',    '袁紹長子，駐守青州好武尚勇。', 'yuanshao', 'ye'],
    ['yuanxi',     '袁熙', 72, 64, 70, 72, 76, 'archer',   'renzheng',  '袁紹次子，幽州刺史、性情溫雅。', 'yuanshao', 'beiping'],
    ['yuanshang',  '袁尚', 76, 78, 68, 66, 80, 'cavalry',  'bawang',    '袁紹幼子，相貌俊美、頗有勇力。', 'yuanshao', 'ye'],
    ['quyi',       '麴義', 88, 86, 70, 52, 64, 'archer',   'baima',     '統率八百先登死士大破白馬義從的河北名將！', 'yuanshao', 'ye'],
    ['yangang',    '嚴綱', 78, 80, 60, 54, 70, 'cavalry',  'baima',     '公孫瓚帳下先鋒，率白馬精騎征戰幽州。', 'yuanshao', 'beiping'],
    ['zhangyan',   '張燕', 84, 86, 68, 58, 78, 'infantry', 'jixing',    '飛燕張燕！統率黑山百萬義軍的輕捷猛將。', null, 'beiping'],

    // 董卓／呂布／張繡／袁術／荊益漢中南蠻在野（24位）
    ['liru',       '李儒', 70, 32, 94, 84, 54, 'archer',   'guimou',    '董卓首席毒士，深諳權謀與奇計。', 'dongzhuo', 'changan'],
    ['lijue',      '李傕', 76, 80, 56, 40, 48, 'cavalry',  'huchi',     '西涼飛熊軍頭領，兇悍善戰。', 'dongzhuo', 'changan'],
    ['guosi',      '郭氾', 74, 81, 52, 38, 46, 'cavalry',  'huchi',     '西涼悍將，與李傕並稱關中惡狼。', 'dongzhuo', 'changan'],
    ['zhangji',    '張濟', 78, 76, 66, 62, 68, 'cavalry',  'jixing',    '西涼老將，治軍頗有章法。', 'dongzhuo', 'wancheng'],
    ['zhangxiu',   '張繡', 87, 88, 76, 66, 78, 'cavalry',  'feijiang',  '北地槍王！宛城一戰令曹操險些喪命。', null, 'wancheng'],
    ['hucheer',    '胡車兒', 74, 88, 48, 36, 58, 'infantry','jixing',   '力能負五百斤、日行七百里的西涼奇俠。', null, 'wancheng'],
    ['zangba',     '臧霸', 85, 86, 72, 68, 78, 'infantry', 'shenjiang', '泰山群雄之首，驍勇有謀的青徐猛將。', 'lubu', 'xiapi'],
    ['haomeng',    '郝萌', 74, 80, 48, 42, 58, 'cavalry',  'huchi',     '呂布帳下八健將之一，衝鋒悍勇。', 'lubu', 'xiapi'],
    ['caoxing',    '曹性', 74, 80, 56, 46, 60, 'archer',   'baima',     '箭術超群、曾一箭射中夏侯惇的呂布神射手。', 'lubu', 'xiapi'],
    ['jiling',     '紀靈', 82, 86, 60, 52, 70, 'cavalry',  'wushuang',  '手持五十斤三尖兩刃刀的袁術第一大將。', 'lubu', 'shouchun'],
    ['zhangxun',   '張勳', 76, 76, 60, 56, 66, 'infantry', 'tiebi',     '淮南大將，統兵穩重。', 'lubu', 'shouchun'],
    ['qiaorui',    '橋蕤', 76, 78, 58, 54, 66, 'infantry', 'bawang',    '淮南猛將，曾為先鋒屢戰沙場。', 'lubu', 'shouchun'],
    ['zhanglu',    '張魯', 78, 58, 82, 86, 86, 'archer',   'renzheng',  '五斗米道師君，割據漢中三十年政通人和。', null, 'hanzhong'],
    ['yanpu',      '閻圃', 64, 38, 86, 86, 80, 'archer',   'dongcha',   '張魯首席謀士，識時務善謀斷。', null, 'hanzhong'],
    ['pangxi',     '龐羲', 74, 62, 78, 82, 80, 'archer',   'renzheng',  '巴西太守，老練沉穩的益州名臣。', 'liuzhang', 'jiangzhou'],
    ['huangquan',  '黃權', 84, 66, 89, 88, 84, 'archer',   'dongcha',   '文武兼備、眼光極遠的巴蜀名臣名將。', 'liuzhang', 'chengdu'],
    ['wanglei',    '王累', 54, 34, 82, 86, 84, 'infantry', 'renzheng',  '倒懸城門死諫劉璋的益州忠烈名士。', 'liuzhang', 'chengdu'],
    ['wulan',      '吳蘭', 78, 83, 56, 48, 66, 'cavalry',  'jixing',    '悍勇剛烈的巴蜀先鋒猛將。', 'liuzhang', 'hanzhong'],
    ['leitong',    '雷銅', 78, 84, 54, 46, 66, 'cavalry',  'wushuang',  '力大勇猛的蜀中虎將。', 'liuzhang', 'chengdu'],
    ['kuailiang',  '蒯良', 66, 30, 90, 90, 86, 'archer',   'renzheng',  '助劉表單騎定荊州的儒雅大謀士。', 'liubiao', 'xiangyang'],
    ['kuaiyue',    '蒯越', 70, 38, 91, 86, 78, 'archer',   'guimou',    '奇謀百出、平定荊州群盜的智囊。', 'liubiao', 'xiangyang'],
    ['caifuren',   '蔡夫人', 50, 26, 78, 76, 86, 'archer', 'meiren',    '荊州名門女傑，擅長宮廷縱橫之術。', 'liubiao', 'xiangyang'],
    ['muludawang', '木鹿大王', 82, 84, 72, 40, 74, 'cavalry','huoshen', '八納洞主，擅驅猛獸與奇法助陣的南蠻奇將。', null, 'chengdu'],
    ['wutugu',     '兀突骨', 84, 94, 36, 28, 68, 'infantry', 'tiebi',   '烏戈國主，率刀槍不入藤甲兵的十二尺巨人！', null, 'chengdu']
  ];

  const OFFICERS = OFFICERS_RAW.map(r => ({
    id: r[0], name: r[1],
    lea: r[2], war: r[3], int: r[4], pol: r[5], cha: r[6],
    troop: r[7], skill: r[8], bio: r[9],
    homeFaction: r[10] !== undefined ? r[10] : undefined,
    homeCity: r[11] !== undefined ? r[11] : undefined
  }));

  // ==================== 4 大可選歷代與明清名將武將包（共 60 位！全數開啟可達 270 位名將！） ====================
  const OFFICER_PACKS = [
    {
      id: 'pack_qinhan',
      name: '春秋戰國・秦漢名將包',
      eraTag: '秦漢',
      icon: '⚔️',
      desc: '白起、王翦、孫武、項羽、韓信、張良、霍去病、衛青、虞姬等 15 位千古軍神與謀聖！',
      officers: [
        ['qh_baiqi',     '白起',   99, 92, 92, 64, 74, 'infantry', 'shenjiang', '戰國四大名將之首「人屠」，長平之戰百戰無敗！'],
        ['qh_wangjian',  '王翦',   96, 84, 90, 82, 84, 'infantry', 'tiebi',     '滅趙吞楚一統六國的秦國老將，用兵沉穩老辣。'],
        ['qh_lianpo',    '廉頗',   93, 91, 78, 68, 86, 'infantry', 'tiebi',     '趙國鐵壁名將，老當益壯、負荊請罪傳為佳話。'],
        ['qh_limu',      '李牧',   97, 89, 93, 82, 90, 'cavalry',  'dongcha',   '大破匈奴、死守趙國的戰國絕代軍神！'],
        ['qh_sunwu',     '孫武',   98, 74, 100, 92, 92,'archer',   'shensuan',  '兵聖孫子！著《孫子兵法》，知己知彼百戰不殆！'],
        ['qh_wuqi',      '吳起',   96, 86, 95, 94, 84, 'infantry', 'shenjiang', '治軍練兵天下第一的戰國兵家亞聖。'],
        ['qh_xiangyu',   '項羽',   95, 100, 74, 48, 92,'cavalry',  'wushuang',  '西楚霸王！力拔山兮氣蓋世，破釜沉舟無人能敵！'],
        ['qh_hanxin',    '韓信',   100, 82, 98, 72, 82,'cavalry',  'shensuan',  '兵仙韓信！明修棧道、背水一戰、十面埋伏用兵如神！'],
        ['qh_zhangliang','張良',   78, 42, 100, 95, 94,'archer',   'shensuan',  '謀聖張良！運籌帷幄之中，決勝千里之外！'],
        ['qh_xiaohe',    '蕭何',   72, 34, 92, 100, 94,'infantry', 'renzheng',  '漢初第一名相，鎮撫關中糧餉源源不絕！'],
        ['qh_weiqing',   '衛青',   96, 88, 86, 82, 92, 'cavalry',  'shenjiang', '七出漠北大破匈奴的大漢帝國雙璧之一！'],
        ['qh_huoqubing', '霍去病', 97, 96, 86, 66, 90, 'cavalry',  'feijiang',  '封狼居胥冠軍侯！八百輕騎橫掃大漠的戰神！'],
        ['qh_liguang',   '李廣',   86, 95, 76, 62, 90, 'archer',   'baima',     '漢之飛將軍！箭射沒羽、威震匈奴數十年。'],
        ['qh_chenping',  '陳平',   72, 46, 96, 88, 86, 'archer',   'guimou',    '六出奇計定天下的漢初奇謀大將！'],
        ['qh_yuji',      '虞姬',   62, 52, 82, 78, 99, 'archer',   'meiren',    '傾國傾城的霸王紅顏，深情剛烈千古流芳。']
      ]
    },
    {
      id: 'pack_tangsong',
      name: '隋唐・宋元名將包',
      eraTag: '唐宋',
      icon: '🐉',
      desc: '李世民、李靖、秦瓊、薛仁貴、花木蘭、岳飛、韓世忠、成吉思汗等 15 位盛世戰神！',
      officers: [
        ['ts_lishimin',  '李世民', 99, 90, 94, 98, 99, 'cavalry',  'bawang',    '天可汗唐太宗！親率玄甲鐵騎橫掃群雄開創貞觀盛世！'],
        ['ts_lijing',    '李靖',   98, 86, 96, 88, 88, 'cavalry',  'shensuan',  '大唐軍神衛國公！雪夜奔襲滅東突厥！'],
        ['ts_qinqiong',  '秦瓊',   88, 95, 74, 68, 90, 'cavalry',  'shenjiang', '雙鐧萬人敵的凌煙閣名將，忠義仁勇傳奇門神。'],
        ['ts_yuchigong', '尉遲恭', 86, 96, 64, 56, 80, 'cavalry',  'huchi',     '單鞭奪槊救太宗的大唐第一猛將！'],
        ['ts_chengyaojin','程咬金', 82, 89, 68, 66, 88,'cavalry',  'bawang',    '三板斧威震瓦崗的福將混世魔王！'],
        ['ts_xuerengui', '薛仁貴', 93, 96, 82, 68, 88, 'archer',   'baima',     '白袍小將三箭定天山，弓馬武藝冠絕盛唐！'],
        ['ts_guoziyi',   '郭子儀', 96, 84, 90, 92, 96, 'cavalry',  'renzheng',  '再造大唐社稷的汾陽王，單騎退回紇！'],
        ['ts_huamulan',  '花木蘭', 88, 92, 82, 74, 94, 'cavalry',  'jixing',    '代父從軍十二載、朔氣傳金柝的千古巾幗戰神！'],
        ['ts_yuefei',    '岳飛',   100, 96, 92, 82, 98,'cavalry',  'shenjiang', '精忠報國岳武穆！背嵬軍撼山易、撼岳家軍難！'],
        ['ts_hanshizhong','韓世忠', 93, 92, 84, 74, 88,'infantry', 'tiebi',     '黃天蕩力阻金軍十萬的中興名將！'],
        ['ts_diqing',    '狄青',   91, 93, 84, 70, 86, 'cavalry',  'feijiang',  '戴銅面具夜襲崑崙關的大宋面涅戰將！'],
        ['ts_yangye',    '楊業',   90, 92, 78, 66, 92, 'cavalry',  'wushuang',  '楊無敵！威震雁門關的楊家將開山鐵血名將！'],
        ['ts_xinqiji',   '辛棄疾', 86, 88, 90, 84, 92, 'cavalry',  'jixing',    '五十騎直闖五萬敵營生擒叛徒的豪放詞聖猛將！'],
        ['ts_temujin',   '成吉思汗',100,92, 94, 90, 96,'cavalry',  'feijiang',  '一代天驕！彎弓射大雕、鐵騎橫掃歐亞大陸！'],
        ['ts_subutai',   '速不台', 98, 90, 94, 74, 82, 'cavalry',  'jixing',    '蒙古四犬之首，千里奔襲滅國無數的閃擊戰神！']
      ]
    },
    {
      id: 'pack_ming',
      name: '大明名將包',
      eraTag: '大明',
      icon: '🏮',
      desc: '朱元璋、徐達、常遇春、劉伯溫、戚繼光、袁崇煥、鄭成功、秦良玉等 15 位大明豪傑！',
      officers: [
        ['mg_zhuyuanzhang','朱元璋',95, 84, 94, 96, 92, 'infantry', 'bawang',   '大明太祖！布衣起兵驅逐蒙元、重整華夏山河！'],
        ['mg_xuda',       '徐達',   98, 90, 90, 86, 92, 'cavalry',  'shenjiang','大明開國第一名將中山王，北伐克大都百戰無敵！'],
        ['mg_changyuchun','常遇春', 92, 97, 74, 58, 84, 'cavalry',  'wushuang', '常十萬！自稱率十萬兵橫行天下的大明第一先鋒！'],
        ['mg_lanyu',      '藍玉',   93, 94, 78, 52, 74, 'cavalry',  'feijiang', '捕魚兒海千里突襲大破北元的猛虎名將！'],
        ['mg_liubowen',   '劉伯溫', 78, 42, 99, 96, 88, 'archer',   'shensuan', '三分天下諸葛亮，一統江山劉伯溫！大明神算謀聖！'],
        ['mg_qijiguang',  '戚繼光', 98, 91, 93, 86, 94, 'infantry', 'tiebi',    '創立鴛鴦陣與戚家軍、蕩平東南倭寇的一代兵學大家！'],
        ['mg_yudayou',    '俞大猷', 93, 92, 86, 78, 90, 'infantry', 'shenjiang','俞龍戚虎！棍法通神、水陸兼精的儒雅抗倭名將。'],
        ['mg_yuanchonghuan','袁崇煥',92, 82, 88, 86, 90,'archer',   'tiebi',    '寧遠、寧錦紅夷大砲連破後金鐵騎的鐵血督師！'],
        ['mg_zhengchenggong','鄭成功',95, 88, 88, 86, 96,'infantry','bawang',   '國姓爺延平郡王！驅荷復台、威震東南的海上霸主！'],
        ['mg_yuqian',     '于謙',   90, 62, 92, 96, 96, 'infantry', 'tiebi',    '北京保衛戰力挽狂瀾、粉骨碎身渾不怕的救時宰相！'],
        ['mg_lirusong',   '李如松', 91, 90, 82, 66, 80, 'cavalry',  'jixing',   '平壤大捷痛擊日軍、統領遼東鐵騎的大明猛將！'],
        ['mg_qinliangyu', '秦良玉', 91, 91, 84, 80, 94, 'infantry', 'shenjiang','白桿兵女帥！唯一載入正史將相列傳的大明巾幗英雄！'],
        ['mg_huzongxian', '胡宗憲', 84, 58, 92, 90, 82, 'archer',   'guimou',   '運籌東南抗倭大局、善用奇謀間計的大明名督。'],
        ['mg_muying',     '沐英',   91, 88, 84, 88, 90, 'cavalry',  'renzheng', '平定雲南、鎮守西南邊疆數百年的大明忠良名將！'],
        ['mg_luxiangsheng','盧象昇',92, 91, 84, 82, 92, 'cavalry',  'wushuang', '天雄軍鐵血統帥，巨鹿死戰名留青史的忠義名將！']
      ]
    },
    {
      id: 'pack_qing',
      name: '大清名將包',
      eraTag: '大清',
      icon: '🐎',
      desc: '努爾哈赤、皇太極、多爾袞、康熙、施琅、左宗棠、曾國藩、劉銘傳等 15 位清代名將重臣！',
      officers: [
        ['qg_nurhaci',    '努爾哈赤',96, 92, 88, 86, 90, 'cavalry', 'bawang',   '十三副遺甲起兵、薩爾滸大捷建立八旗的滿洲雄主！'],
        ['qg_huangtaiji', '皇太極',  95, 84, 94, 94, 90, 'cavalry', 'guimou',   '松錦大戰定鼎遼東、文武兼備的大清太宗！'],
        ['qg_dorgon',     '多爾袞',  95, 88, 92, 90, 86, 'cavalry', 'feijiang', '率八旗鐵騎入關定鼎中原的睿親王！'],
        ['qg_kangxi',     '康熙',    94, 80, 96, 99, 98, 'cavalry', 'renzheng', '千古一帝！平三藩、收台灣、親征葛爾丹開創盛世！'],
        ['qg_niangengyao','年羹堯',  91, 84, 86, 74, 72, 'cavalry', 'jixing',   '平定青海叛亂、雷厲風行的西北大將軍！'],
        ['qg_yuezhongqi', '岳鍾琪',  92, 88, 86, 78, 86, 'cavalry', 'shenjiang','岳飛後裔！平藏定疆、三朝威震西陲的大清名將！'],
        ['qg_shilang',    '施琅',    92, 86, 86, 76, 78, 'archer',  'baima',    '澎湖海戰大捷、精通水師風潮的清初海軍名將。'],
        ['qg_zuozongtang','左宗棠',  95, 76, 93, 94, 94, 'infantry','shenjiang','抬棺出征收復新疆、力保西北疆土的晚清鐵血名臣！'],
        ['qg_zengguofan', '曾國藩',  89, 54, 92, 96, 94, 'infantry','tiebi',    '創立湘軍、結硬寨打呆仗的晚清理學名帥！'],
        ['qg_hulinyi',    '胡林翼',  88, 60, 93, 95, 92, 'archer',  'renzheng', '籌餉練兵、識拔群才的湘軍核心智囊名撫。'],
        ['qg_lihongzhang','李鴻章',  84, 52, 91, 93, 84, 'archer',  'guimou',   '創辦淮軍與洋務新軍、縱橫晚清政局的重臣。'],
        ['qg_fengzicai',  '馮子材',  90, 90, 80, 68, 92, 'infantry','wushuang', '年近七旬赤膊衝鋒、鎮南關大捷痛擊法軍的老英雄！'],
        ['qg_liumingchuan','劉銘傳', 91, 86, 88, 90, 90, 'archer',  'tiebi',    '抗法保台名將暨台灣首任巡撫，建鐵路興現代化！'],
        ['qg_senggerinchen','僧格林沁',88,91, 68, 56, 80,'cavalry', 'feijiang', '統領蒙古鐵騎縱橫南北的晚清驃騎親王。'],
        ['qg_agui',       '阿桂',    93, 82, 88, 88, 86, 'infantry','dongcha',  '平定大小金川與新疆、乾隆朝第一常勝名帥！']
      ]
    },
    {
      id: 'pack_minguo',
      name: '民國名將包',
      eraTag: '民國',
      icon: '🎖️',
      desc: '孫立人、張自忠、薛岳、白崇禧、李宗仁、張靈甫、杜聿明、戴安瀾、蔡鍔、蔣百里、謝晉元等 15 位民國鐵血名將！',
      officers: [
        ['rc_sunliren',    '孫立人', 97, 88, 91, 82, 92, 'infantry', 'shenjiang', '東方隆美爾！仁安羌大捷與緬北反攻名揚世界的新一軍戰神！'],
        ['rc_zhangzizhong','張自忠', 93, 93, 80, 74, 96, 'infantry', 'wushuang',  '棗宜會戰以身殉國的鐵血抗戰名將，忠烈浩氣震懾千秋！'],
        ['rc_xueyue',      '薛岳',   98, 88, 94, 78, 90, 'infantry', 'shensuan',  '抗戰戰神！三次長沙大捷以「天爐戰法」殲敵無數！'],
        ['rc_baichongxi',  '白崇禧', 95, 76, 97, 88, 88, 'archer',   'shensuan',  '小諸葛！北伐與抗戰時期智謀冠絕天下的桂系兵學名帥！'],
        ['rc_lizongren',   '李宗仁', 93, 82, 88, 84, 92, 'infantry', 'bawang',    '台兒莊大捷親臨督戰大破強敵的桂系統帥！'],
        ['rc_zhanglingfu', '張靈甫', 90, 92, 78, 66, 84, 'cavalry',  'jixing',    '抗戰虎將，萬家嶺大捷奇襲張古山立下赫赫奇功！'],
        ['rc_duyuming',    '杜聿明', 92, 84, 86, 76, 84, 'cavalry',  'shenjiang', '崑崙關大捷統帥第五軍勇克天險的裝甲名將！'],
        ['rc_daianlan',    '戴安瀾', 91, 89, 84, 72, 92, 'infantry', 'tiebi',     '海鷗將軍！遠征軍同古保衛戰力抗強敵、鐵骨錚錚！'],
        ['rc_weilihuang',  '衛立煌', 92, 84, 86, 78, 86, 'infantry', 'dongcha',   '衛虎將軍！忻口會戰與滇西反攻克松山騰衝的名帥！'],
        ['rc_fuzuoyi',     '傅作義', 93, 82, 86, 84, 88, 'archer',   'tiebi',     '涿州守城與綏遠百靈廟大捷威震塞外的守城奇將！'],
        ['rc_caie',        '蔡鍔',   95, 84, 94, 90, 96, 'cavalry',  'jixing',    '護國軍神！雲南起義護國討袁、一代青年兵學泰斗！'],
        ['rc_jiangbaili',  '蔣百里', 86, 48, 98, 92, 92, 'archer',   'shensuan',  '民國第一兵學泰斗！著《國防論》預見持久戰大勢的戰略大師！'],
        ['rc_songzheyuan', '宋哲元', 88, 90, 74, 70, 86, 'infantry', 'huchi',     '喜峰口大刀隊夜襲破敵的西北軍鐵血悍將！'],
        ['rc_jihongchang', '吉鴻昌', 88, 92, 72, 66, 90, 'cavalry',  'wushuang',  '察哈爾收復多倫的鐵血猛將，恨不抗日死、豪氣干雲！'],
        ['rc_xiejinyuan',  '謝晉元', 90, 86, 82, 74, 96, 'infantry', 'tiebi',     '八百壯士死守四行倉庫、名震中外的鐵壁英雄！']
      ]
    }
  ].map(pack => ({
    ...pack,
    officers: pack.officers.map(r => ({
      id: r[0], name: r[1],
      lea: r[2], war: r[3], int: r[4], pol: r[5], cha: r[6],
      troop: r[7], skill: r[8], bio: r[9],
      packId: pack.id, eraTag: pack.eraTag
    }))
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
    { id: 'heshibi_jade',  name: '和氏璧',     cat: 'relic',  icon: '💎', rarity: '神品', bonuses: { cha: 10, pol: 8 }, initOwner: null,         desc: '價值連城的無瑕美玉，佩之則賢才紛紛來投。' },

    // ==================== 歷代與明清名器寶物（+16 件，共 40 件名器！） ====================
    // 歷代神兵
    { id: 'bawang_qiang',  name: '霸王槍',     cat: 'weapon', icon: '⚔️', rarity: '絕世', bonuses: { war: 12, lea: 3 }, initOwner: 'qh_xiangyu',       desc: '西楚霸王精鋼長槍，千軍萬馬中無人可擋一合！' },
    { id: 'zhanlu_jian',   name: '湛盧神劍',   cat: 'weapon', icon: '⚔️', rarity: '神品', bonuses: { war: 9, cha: 5 },  initOwner: null,               desc: '歐冶子所鑄仁道第一名劍，鋒利無雙且彰顯王氣。' },
    { id: 'liquan_qiang',  name: '瀝泉神槍',   cat: 'weapon', icon: '⚔️', rarity: '神品', bonuses: { war: 10, lea: 5 }, initOwner: 'ts_yuefei',        desc: '岳武穆隨身神槍，精忠報國威震中原！' },
    { id: 'qijia_dao',     name: '戚家倭刀',   cat: 'weapon', icon: '⚔️', rarity: '神品', bonuses: { war: 9, lea: 4 },  initOwner: 'mg_qijiguang',     desc: '戚繼光改良精鑄長刀，配鴛鴦陣所向披靡。' },
    { id: 'zhentian_gong', name: '震天寶弓',   cat: 'weapon', icon: '🏹', rarity: '神品', bonuses: { war: 10, lea: 3 }, initOwner: 'ts_xuerengui',     desc: '三箭定天山之神弓，百步穿楊震懾敵軍。' },
    { id: 'taie_jian',     name: '泰阿寶劍',   cat: 'weapon', icon: '⚔️', rarity: '名品', bonuses: { war: 7, lea: 5 },  initOwner: null,               desc: '秦王佩劍，出鞘之時威嚴如山河壓陣。' },
    // 歷代名馬
    { id: 'wuzhui_ma',     name: '烏騅寶馬',   cat: 'horse',  icon: '🐎', rarity: '絕世', bonuses: { lea: 8, war: 6 },  initOwner: 'qh_xiangyu',       desc: '通體烏黑四蹄踏雪的霸王神駒，日行千里！' },
    { id: 'zhaoyebai_ma',  name: '照夜白',     cat: 'horse',  icon: '🐎', rarity: '神品', bonuses: { lea: 8, cha: 5 },  initOwner: 'ts_lishimin',      desc: '盛唐名馬，昂首嘶風助帝王橫掃九州。' },
    { id: 'longque_ma',    name: '大宛汗血馬', cat: 'horse',  icon: '🐎', rarity: '神品', bonuses: { lea: 9, war: 4 },  initOwner: 'qh_huoqubing',     desc: '西域極品汗血寶馬，千里奔襲如天兵降臨！' },
    { id: 'bailong_ju',    name: '關外白龍駒', cat: 'horse',  icon: '🐎', rarity: '名品', bonuses: { lea: 7, war: 3 },  initOwner: null,               desc: '關外良駒，耐力驚人、雪原山地皆如履平地。' },
    // 歷代兵書與火器奇圖
    { id: 'wuzi_bingfa',   name: '吳子兵法',   cat: 'book',   icon: '📖', rarity: '神品', bonuses: { lea: 9, int: 7 },  initOwner: 'qh_wuqi',          desc: '戰國兵家經典，治軍練兵與攻守法度皆備。' },
    { id: 'jixiao_book',   name: '紀效新書',   cat: 'book',   icon: '📖', rarity: '神品', bonuses: { lea: 8, pol: 6, int: 5 }, initOwner: 'mg_qijiguang', desc: '戚繼光實戰兵學寶典，紀律嚴明戰無不勝。' },
    { id: 'hongyi_cannon', name: '紅夷巨砲圖', cat: 'book',   icon: '💥', rarity: '神品', bonuses: { int: 10, lea: 6 }, initOwner: 'mg_yuanchonghuan', desc: '明清重砲鑄造與轟城秘錄，攻城破防威力驚人！' },
    { id: 'shaobing_book', name: '青田奇門卷', cat: 'book',   icon: '📖', rarity: '神品', bonuses: { int: 12, pol: 5 }, initOwner: 'mg_liubowen',      desc: '相傳劉伯溫所藏天文兵法奇卷，料敵先機！' },
    // 歷代珍寶
    { id: 'xuanjia_armor', name: '玄甲龍鱗袍', cat: 'relic',  icon: '🛡️', rarity: '神品', bonuses: { lea: 8, war: 5 },  initOwner: 'ts_lishimin',      desc: '大唐玄甲軍鎮軍名甲，刀箭難傷、氣勢如虹。' },
    { id: 'guoxing_seal',  name: '延平王金印', cat: 'relic',  icon: '👑', rarity: '神品', bonuses: { cha: 11, lea: 6 }, initOwner: 'mg_zhengchenggong',desc: '威鎮海疆的國姓爺金印，極大鼓舞將士忠誠與名聲！' },
    // ==================== 大清名將專屬名器寶物（+4 件！） ====================
    { id: 'baqi_longdao',    name: '八旗龍紋寶刀', cat: 'weapon', icon: '⚔️', rarity: '神品', bonuses: { war: 10, lea: 4 }, initOwner: 'qg_nurhaci',     desc: '清太祖薩爾滸建旗征戰之鎮軍寶刀，銳不可當！' },
    { id: 'kangxi_baojian',  name: '康熙天子佩劍', cat: 'weapon', icon: '👑', rarity: '神品', bonuses: { lea: 8, cha: 6 },  initOwner: 'qg_kangxi',      desc: '聖祖御駕親征葛爾丹之天子御劍，威懾四海！' },
    { id: 'xiangjun_binglu', name: '曾文正治軍書', cat: 'book',   icon: '📖', rarity: '神品', bonuses: { pol: 9, int: 8 },  initOwner: 'qg_zengguofan',  desc: '曾國藩治軍理政心法，結硬寨打呆仗穩若磐石！' },
    { id: 'xiyu_kanyu',      name: '收復新疆輿圖', cat: 'relic',  icon: '🗺️', rarity: '神品', bonuses: { lea: 9, int: 6 },  initOwner: 'qg_zuozongtang', desc: '左宗棠抬棺出征平定西域的軍機輿圖，決勝千里！' },
    // ==================== 民國名將專屬名器寶物（+4 件，共 48 件名器！） ====================
    { id: 'zhongzheng_jian', name: '中正佩劍',   cat: 'weapon', icon: '⚔️', rarity: '神品', bonuses: { war: 8, lea: 6 },  initOwner: 'rc_sunliren',      desc: '民國名將獲頒之榮譽佩劍，鼓舞三軍士氣、所向披靡！' },
    { id: 'dadao_blade',     name: '喜峰口大刀', cat: 'weapon', icon: '⚔️', rarity: '名品', bonuses: { war: 10, cha: 3 }, initOwner: 'rc_songzheyuan',   desc: '西北軍大刀隊夜襲破敵的鐵血重刀，近戰衝鋒銳不可當！' },
    { id: 'guofang_book',    name: '國防論兵書', cat: 'book',   icon: '📖', rarity: '神品', bonuses: { int: 11, pol: 6 }, initOwner: 'rc_jiangbaili',    desc: '蔣百里嘔心瀝血之現代戰略巨著，洞悉戰局決勝千里！' },
    { id: 'tianlu_map',      name: '天爐戰法圖', cat: 'book',   icon: '📖', rarity: '神品', bonuses: { lea: 10, int: 7 }, initOwner: 'rc_xueyue',        desc: '三次長沙大捷奇陣兵圖，誘敵深入、四面合圍殲敵無數！' }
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
    diaochan:          { name: '閉月連環迷陣',     quote: '纖手輕揚，敵軍陣腳大亂、士氣崩盤！', dmgMul: 1.95, moraleDrop: 38, defBreak: 15 },
    zhangjiao:         { name: '蒼天已死雷火咒',   quote: '「黃天當立！」狂雷烈火從天而降！', dmgMul: 2.35, moraleDrop: 30, defBreak: 25 },
    qh_xiangyu:        { name: '力拔山兮霸王破',   quote: '「力拔山兮氣蓋世！」西楚霸王一擊崩裂敵陣！', dmgMul: 2.65, moraleDrop: 35, defBreak: 26 },
    qh_hanxin:         { name: '十面埋伏兵仙陣',   quote: '「多多益善！」四面楚歌奇陣困死敵軍！', dmgMul: 2.45, moraleDrop: 34, defBreak: 28 },
    qh_baiqi:          { name: '長平殺神殲滅陣',   quote: '戰國殺神威震四野，敵軍聞風喪膽！', dmgMul: 2.50, moraleDrop: 32, defBreak: 24 },
    qh_huoqubing:      { name: '封狼居胥冠軍騎',   quote: '「匈奴未滅，何以家為！」輕騎破陣勢不可擋！', dmgMul: 2.45, moraleDrop: 28, defBreak: 22 },
    qh_sunwu:          { name: '風林火山兵聖陣',   quote: '「其疾如風，侵略如火！」兵法絕陣完美克敵！', dmgMul: 2.40, moraleDrop: 30, defBreak: 30 },
    ts_lishimin:       { name: '玄甲鐵騎破陣樂',   quote: '天可汗親率玄甲精騎，橫掃天下所向披靡！', dmgMul: 2.45, moraleDrop: 32, defBreak: 24 },
    ts_yuefei:         { name: '滿江紅・背嵬突擊', quote: '「還我河山！」岳家軍背嵬鐵騎銳不可當！', dmgMul: 2.55, moraleDrop: 34, defBreak: 26 },
    ts_huamulan:       { name: '朔氣金柝巾幗破',   quote: '「誰說女子不如男！」凌厲奇襲貫穿敵營！', dmgMul: 2.30, moraleDrop: 28, defBreak: 20 },
    ts_temujin:        { name: '天狼鐵騎掃千軍',   quote: '蒼狼白鹿之威席捲天下，鐵騎踏平敵城！', dmgMul: 2.55, moraleDrop: 34, defBreak: 26 },
    mg_zhuyuanzhang:   { name: '洪武開天震山河',   quote: '「驅除胡虜，恢復中華！」大明雄師排山倒海！', dmgMul: 2.40, moraleDrop: 32, defBreak: 26 },
    mg_qijiguang:      { name: '鴛鴦陣・盪寇神威', quote: '「封侯非我意，但願海波平！」戚家軍無懈可擊！', dmgMul: 2.45, moraleDrop: 30, defBreak: 28 },
    mg_zhengchenggong: { name: '國姓爺破浪鐵軍',   quote: '延平郡王鐵甲軍威震海疆，破城如破竹！', dmgMul: 2.40, moraleDrop: 30, defBreak: 26 },
    mg_yuanchonghuan:  { name: '寧遠紅夷巨砲轟',   quote: '紅夷大砲齊鳴撼天動地，敵軍城牆瞬間瓦解！', dmgMul: 2.35, moraleDrop: 28, defBreak: 38 },
    mg_qinliangyu:     { name: '白桿神兵破敵陣',   quote: '白桿女帥衝鋒在前，敵軍節節敗退！', dmgMul: 2.30, moraleDrop: 28, defBreak: 22 },
    qg_nurhaci:        { name: '八旗鐵騎薩爾滸',   quote: '「任爾幾路來，我只一路去！」八旗鐵騎洪流吞沒敵陣！', dmgMul: 2.45, moraleDrop: 32, defBreak: 24 },
    qg_huangtaiji:     { name: '松錦合圍大清威',   quote: '「兵貴神速，斷其糧道！」八旗精銳合圍殲敵！', dmgMul: 2.38, moraleDrop: 32, defBreak: 26 },
    qg_dorgon:         { name: '山海關白旗突襲',   quote: '睿親王親率精騎直搗中軍，勢如破竹！', dmgMul: 2.42, moraleDrop: 30, defBreak: 24 },
    qg_kangxi:         { name: '聖祖御駕定乾坤',   quote: '天威赫赫震懾四海，敵軍士氣瞬間瓦解！', dmgMul: 2.35, moraleDrop: 34, defBreak: 24 },
    qg_zuozongtang:    { name: '抬棺出征平西策',   quote: '「我之疆索，尺寸不可讓人！」鐵血雄師步步進逼！', dmgMul: 2.40, moraleDrop: 32, defBreak: 28 },
    qg_zengguofan:     { name: '結硬寨打呆仗陣',   quote: '「紮硬營、打死仗！」湘軍鐵壁推進無懈可擊！', dmgMul: 2.25, moraleDrop: 28, defBreak: 28 },
    qg_shilang:        { name: '澎湖怒濤水師砲',   quote: '水師戰艦齊射如雷霆萬鈞，敵陣頓時崩潰！', dmgMul: 2.32, moraleDrop: 30, defBreak: 30 },
    qg_fengzicai:      { name: '鎮南關赤膊斬將',   quote: '「老夫年近七旬，誓與強敵決死！」老將衝鋒震破敵膽！', dmgMul: 2.42, moraleDrop: 36, defBreak: 22 },
    qg_liumingchuan:   { name: '滬尾保台鐵砲陣',   quote: '守台名將佈陣精妙、砲火齊鳴擊潰來敵！', dmgMul: 2.32, moraleDrop: 30, defBreak: 32 },
    rc_xueyue:         { name: '天爐戰法殲滅陣',   quote: '「長沙不失，敵必葬身天爐！」四面合圍殲敵無數！', dmgMul: 2.48, moraleDrop: 34, defBreak: 30 },
    rc_sunliren:       { name: '新一軍雷霆閃擊',   quote: '「狹路相逢勇者勝！」仁安羌鐵師破竹長驅！', dmgMul: 2.45, moraleDrop: 32, defBreak: 28 },
    rc_baichongxi:     { name: '小諸葛奇謀決策',   quote: '「兵貴神速，以奇制勝！」料敵機先粉碎敵軍！', dmgMul: 2.35, moraleDrop: 34, defBreak: 30 },
    rc_lizongren:      { name: '台兒莊浴血大捷',   quote: '「死守台兒莊，寸土不讓！」桂軍猛烈反攻大破強敵！', dmgMul: 2.40, moraleDrop: 34, defBreak: 26 },
    rc_zhangzizhong:   { name: '鐵血忠烈萬里斬',   quote: '「為國家民族死之決心，海不清，石不爛！」全軍死戰震天！', dmgMul: 2.45, moraleDrop: 36, defBreak: 24 },
    rc_zhanglingfu:    { name: '張古山夜襲奇兵',   quote: '精銳尖刀直插敵軍心臟，一戰奪關震天下！', dmgMul: 2.40, moraleDrop: 30, defBreak: 26 },
    rc_duyuming:       { name: '崑崙關鐵甲突穿',   quote: '第五軍鋼鐵雄師正面突破天險，銳不可當！', dmgMul: 2.38, moraleDrop: 30, defBreak: 34 },
    rc_daianlan:       { name: '同古鐵軍死戰陣',   quote: '遠征名將浴血奮戰，反擊威勢令敵膽寒！', dmgMul: 2.35, moraleDrop: 32, defBreak: 24 },
    rc_fuzuoyi:        { name: '百靈廟塞外奇襲',   quote: '塞外鐵壁奇兵出擊，雪夜破營一舉建功！', dmgMul: 2.34, moraleDrop: 30, defBreak: 28 },
    rc_caie:           { name: '護國軍神破敵陣',   quote: '「為四萬萬人爭人格！」護國鐵騎橫掃千軍！', dmgMul: 2.38, moraleDrop: 32, defBreak: 26 },
    rc_songzheyuan:    { name: '喜峰口大刀夜襲',   quote: '「寧為戰死鬼，不作亡國奴！」大刀隊夜襲斬敵無數！', dmgMul: 2.40, moraleDrop: 35, defBreak: 22 },
    rc_xiejinyuan:     { name: '八百壯士鐵壁陣',   quote: '「中國不會亡！」寸土不讓、反擊雷霆萬鈞！', dmgMul: 2.30, moraleDrop: 32, defBreak: 24 }
  };

  // 歷史初始羈絆（三國結義聯姻 ＋ 秦漢／唐宋／大明／大清／民國經典名將搭檔！）
  const INITIAL_BONDS = [
    { a: 'liubei', b: 'guanyu', type: 'sworn', label: '桃園結義' },
    { a: 'liubei', b: 'zhangfei', type: 'sworn', label: '桃園結義' },
    { a: 'guanyu', b: 'zhangfei', type: 'sworn', label: '桃園結義' },
    { a: 'sunce', b: 'zhouyu', type: 'sworn', label: '總角之好' },
    { a: 'zhouyu', b: 'xiaoqiao', type: 'marriage', label: '琴瑟和鳴' },
    { a: 'sunce', b: 'daqiao', type: 'marriage', label: '江東佳偶' },
    { a: 'lubu', b: 'diaochan', type: 'marriage', label: '英雄美人' },
    { a: 'zhugeliang', b: 'huangyueying', type: 'marriage', label: '才子佳人' },
    { a: 'menghuo', b: 'zhurong', type: 'marriage', label: '南蠻王偶' },
    { a: 'guansuo', b: 'baosanniang', type: 'marriage', label: '神俠佳偶' },
    // 秦漢羈絆
    { a: 'qh_xiangyu', b: 'qh_yuji', type: 'marriage', label: '霸王別姬' },
    { a: 'qh_weiqing', b: 'qh_huoqubing', type: 'sworn', label: '大漢雙璧' },
    { a: 'qh_hanxin', b: 'qh_zhangliang', type: 'sworn', label: '漢初三傑' },
    // 唐宋羈絆
    { a: 'ts_lishimin', b: 'ts_lijing', type: 'sworn', label: '貞觀君臣' },
    { a: 'ts_qinqiong', b: 'ts_yuchigong', type: 'sworn', label: '凌煙雙神' },
    { a: 'ts_yuefei', b: 'ts_hanshizhong', type: 'sworn', label: '中興雙帥' },
    { a: 'ts_temujin', b: 'ts_subutai', type: 'sworn', label: '草原天狼' },
    // 大明羈絆
    { a: 'mg_xuda', b: 'mg_changyuchun', type: 'sworn', label: '開國雙璧' },
    { a: 'mg_qijiguang', b: 'mg_yudayou', type: 'sworn', label: '俞龍戚虎' },
    // 大清羈絆
    { a: 'qg_nurhaci', b: 'qg_huangtaiji', type: 'sworn', label: '八旗雄主' },
    { a: 'qg_zengguofan', b: 'qg_zuozongtang', type: 'sworn', label: '晚清中興' },
    { a: 'qg_zengguofan', b: 'qg_hulinyi', type: 'sworn', label: '湘軍雙擘' },
    // 民國羈絆
    { a: 'rc_lizongren', b: 'rc_baichongxi', type: 'sworn', label: '李白雙帥' },
    { a: 'rc_sunliren', b: 'rc_daianlan', type: 'sworn', label: '遠征雙傑' },
    { a: 'rc_xueyue', b: 'rc_zhangzizhong', type: 'sworn', label: '抗戰鐵血' }
  ];

  // 10 大君主霸業目標任務（達成即領豐厚資源、兵力與名器寶物！）
  const QUESTS = [
    { id: 'q_dev100',   icon: '🌾', title: '富國強兵', desc: '任一座自家城池的「農業」或「商業」達到 100', target: 100, rewardText: '主城 +600 金、+1,200 糧', reward: { gold: 600, food: 1200 } },
    { id: 'q_trade',    icon: '⚖️', title: '糧商奇才', desc: '完成 1 次買糧或賣糧交易', target: 1, rewardText: '主城 +450 金、+900 糧', reward: { gold: 450, food: 900 } },
    { id: 'q_build',    icon: '🏗️', title: '築城興邦', desc: '在自家城池興建 1 座特色設施（大市場／大兵營等）', target: 1, rewardText: '主城 +500 金、名聲 +8', reward: { gold: 500, rep: 8 } },
    { id: 'q_battle1',  icon: '⚔️', title: '首戰告捷', desc: '贏得第 1 場戰場勝利', target: 1, rewardText: '主城 +800 金、+1,500 精兵', reward: { gold: 800, troops: 1500 } },
    { id: 'q_duel1',    icon: '⚡', title: '一騎當千', desc: '贏得第 1 場武將單挑勝利', target: 1, rewardText: '全國城池士氣 +15、名聲 +12', reward: { moraleAll: 15, rep: 12 } },
    { id: 'q_off20',    icon: '🤝', title: '廣納賢才', desc: '麾下武將總數達到 20 位', target: 20, rewardText: '主城 +700 金、隨機名器寶物 1 件！', reward: { gold: 700, treasure: true } },
    { id: 'q_equip2',   icon: '💎', title: '神兵護主', desc: '為麾下武將裝備至少 2 件名器寶物', target: 2, rewardText: '主城 +600 金、+1,500 糧', reward: { gold: 600, food: 1500 } },
    { id: 'q_city5',    icon: '🏯', title: '問鼎中原', desc: '擁有至少 5 座城池', target: 5, rewardText: '主城 +1,200 金、+2,500 糧、名聲 +15', reward: { gold: 1200, food: 2500, rep: 15 } },
    { id: 'q_emperor',  icon: '👑', title: '登基稱帝', desc: '完成「稱帝建國」大典，建立自己的王朝！', target: 1, rewardText: '主城 +2,000 金、+4,000 糧、隨機絕世寶物 1 件！', reward: { gold: 2000, food: 4000, treasure: true } },
    { id: 'q_city10',   icon: '🐉', title: '半壁江山', desc: '擁有至少 10 座城池', target: 10, rewardText: '主城 +2,500 金、+4,000 精兵、名聲 +25', reward: { gold: 2500, troops: 4000, rep: 25 } }
  ];

  // 稱帝建國經典國號與年號參考
  const DYNASTY_PRESETS = [
    { name: '大漢', era: '興漢' },
    { name: '大魏', era: '黃初' },
    { name: '大吳', era: '黃武' },
    { name: '大秦', era: '始元' },
    { name: '大唐', era: '貞觀' },
    { name: '大宋', era: '建隆' },
    { name: '大明', era: '洪武' },
    { name: '大清', era: '康熙' },
    { name: '大華', era: '天統' }
  ];

  return {
    SKILLS,
    TROOP_TYPES,
    CITIES,
    OFFICERS,
    OFFICER_PACKS,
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
    INITIAL_BONDS,
    QUESTS,
    DYNASTY_PRESETS
  };
})();
