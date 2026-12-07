// 離線遊玩小幫手（由 tools/build-sw.js 自動產生，請勿直接修改 sw.js）
// 第一次打開遊戲時，把遊戲檔案與武將頭像存進手機；之後沒有網路也能玩。
// 有網路時一律先抓最新的程式，所以遊戲更新後，玩家下次打開就是新版。
const CORE_CACHE = 'sanguo-core-2c378e1c8e';
const PORTRAIT_CACHE = 'sanguo-portraits-1affcf2351';
const CORE_FILES = [
  "./",
  "index.html",
  "manifest.json",
  "css/style.css",
  "js/data.js",
  "js/engine.js",
  "js/map.js",
  "js/portraits.js",
  "js/sound.js",
  "js/ui.js",
  "assets/icons/apple-touch-icon.png",
  "assets/icons/favicon-64.png",
  "assets/icons/icon-192.png",
  "assets/icons/icon-512.png",
  "assets/icons/icon-maskable-192.png",
  "assets/icons/icon-maskable-512.png"
];
const PORTRAIT_FILES = ["assets/portraits/baosanniang.jpg","assets/portraits/bulianshi.jpg","assets/portraits/buzhi.jpg","assets/portraits/caifuren.jpg","assets/portraits/caimao.jpg","assets/portraits/caocao.jpg","assets/portraits/caochun.jpg","assets/portraits/caohong.jpg","assets/portraits/caopi.jpg","assets/portraits/caoren.jpg","assets/portraits/caoxing.jpg","assets/portraits/caoxiu.jpg","assets/portraits/caozhang.jpg","assets/portraits/caozhen.jpg","assets/portraits/caozhi.jpg","assets/portraits/chendao.jpg","assets/portraits/chengong.jpg","assets/portraits/chengpu.jpg","assets/portraits/chengyu.jpg","assets/portraits/chenqun.jpg","assets/portraits/chentai.jpg","assets/portraits/chenwu.jpg","assets/portraits/chunyuqiong.jpg","assets/portraits/custom_aide1.jpg","assets/portraits/custom_aide2.jpg","assets/portraits/custom_default.jpg","assets/portraits/daqiao.jpg","assets/portraits/dengai.jpg","assets/portraits/dengzhi.jpg","assets/portraits/dianwei.jpg","assets/portraits/diaochan.jpg","assets/portraits/dingfeng.jpg","assets/portraits/donghe.jpg","assets/portraits/dongxi.jpg","assets/portraits/dongyun.jpg","assets/portraits/dongzhuo.jpg","assets/portraits/duyu.jpg","assets/portraits/fazheng.jpg","assets/portraits/feiyi.jpg","assets/portraits/fengji.jpg","assets/portraits/ganning.jpg","assets/portraits/gaolan.jpg","assets/portraits/gaoshun.jpg","assets/portraits/gongsunzan.jpg","assets/portraits/goufu.jpg","assets/portraits/guanping.jpg","assets/portraits/guanqiujian.jpg","assets/portraits/guansuo.jpg","assets/portraits/guanxing.jpg","assets/portraits/guanyinping.jpg","assets/portraits/guanyu.jpg","assets/portraits/guohuai.jpg","assets/portraits/guojia.jpg","assets/portraits/guosi.jpg","assets/portraits/guotu.jpg","assets/portraits/guyong.jpg","assets/portraits/handang.jpg","assets/portraits/hansui.jpg","assets/portraits/haomeng.jpg","assets/portraits/haozhao.jpg","assets/portraits/heqi.jpg","assets/portraits/huanggai.jpg","assets/portraits/huangquan.jpg","assets/portraits/huangyueying.jpg","assets/portraits/huangzhong.jpg","assets/portraits/huangzu.jpg","assets/portraits/huatuo.jpg","assets/portraits/huaxin.jpg","assets/portraits/huaxiong.jpg","assets/portraits/hucheer.jpg","assets/portraits/huojun.jpg","assets/portraits/jiangqin.jpg","assets/portraits/jiangwan.jpg","assets/portraits/jiangwei.jpg","assets/portraits/jianyong.jpg","assets/portraits/jiaxu.jpg","assets/portraits/jiling.jpg","assets/portraits/jushou.jpg","assets/portraits/kanze.jpg","assets/portraits/kuailiang.jpg","assets/portraits/kuaiyue.jpg","assets/portraits/leitong.jpg","assets/portraits/liaohua.jpg","assets/portraits/lidian.jpg","assets/portraits/lijue.jpg","assets/portraits/lingcao.jpg","assets/portraits/lingtong.jpg","assets/portraits/liru.jpg","assets/portraits/liuba.jpg","assets/portraits/liubei.jpg","assets/portraits/liubiao.jpg","assets/portraits/liufeng.jpg","assets/portraits/liuye.jpg","assets/portraits/liuzan.jpg","assets/portraits/liuzhang.jpg","assets/portraits/liyan.jpg","assets/portraits/lubu.jpg","assets/portraits/lukang.jpg","assets/portraits/lumeng.jpg","assets/portraits/lusu.jpg","assets/portraits/luxun.jpg","assets/portraits/machao.jpg","assets/portraits/madai.jpg","assets/portraits/maliang.jpg","assets/portraits/manchong.jpg","assets/portraits/masu.jpg","assets/portraits/mateng.jpg","assets/portraits/menghuo.jpg","assets/portraits/mg_changyuchun.jpg","assets/portraits/mg_huzongxian.jpg","assets/portraits/mg_lanyu.jpg","assets/portraits/mg_lirusong.jpg","assets/portraits/mg_liubowen.jpg","assets/portraits/mg_luxiangsheng.jpg","assets/portraits/mg_muying.jpg","assets/portraits/mg_qijiguang.jpg","assets/portraits/mg_qinliangyu.jpg","assets/portraits/mg_xuda.jpg","assets/portraits/mg_yuanchonghuan.jpg","assets/portraits/mg_yudayou.jpg","assets/portraits/mg_yuqian.jpg","assets/portraits/mg_zhengchenggong.jpg","assets/portraits/mg_zhuyuanzhang.jpg","assets/portraits/mifang.jpg","assets/portraits/mizhu.jpg","assets/portraits/muludawang.jpg","assets/portraits/pangde.jpg","assets/portraits/pangtong.jpg","assets/portraits/pangxi.jpg","assets/portraits/panzhang.jpg","assets/portraits/qg_agui.jpg","assets/portraits/qg_dorgon.jpg","assets/portraits/qg_fengzicai.jpg","assets/portraits/qg_huangtaiji.jpg","assets/portraits/qg_hulinyi.jpg","assets/portraits/qg_kangxi.jpg","assets/portraits/qg_lihongzhang.jpg","assets/portraits/qg_liumingchuan.jpg","assets/portraits/qg_niangengyao.jpg","assets/portraits/qg_nurhaci.jpg","assets/portraits/qg_senggerinchen.jpg","assets/portraits/qg_shilang.jpg","assets/portraits/qg_yuezhongqi.jpg","assets/portraits/qg_zengguofan.jpg","assets/portraits/qg_zuozongtang.jpg","assets/portraits/qh_baiqi.jpg","assets/portraits/qh_chenping.jpg","assets/portraits/qh_hanxin.jpg","assets/portraits/qh_huoqubing.jpg","assets/portraits/qh_lianpo.jpg","assets/portraits/qh_liguang.jpg","assets/portraits/qh_limu.jpg","assets/portraits/qh_sunwu.jpg","assets/portraits/qh_wangjian.jpg","assets/portraits/qh_weiqing.jpg","assets/portraits/qh_wuqi.jpg","assets/portraits/qh_xiangyu.jpg","assets/portraits/qh_xiaohe.jpg","assets/portraits/qh_yuji.jpg","assets/portraits/qh_zhangliang.jpg","assets/portraits/qiaorui.jpg","assets/portraits/quancong.jpg","assets/portraits/quyi.jpg","assets/portraits/rc_baichongxi.jpg","assets/portraits/rc_caie.jpg","assets/portraits/rc_daianlan.jpg","assets/portraits/rc_duyuming.jpg","assets/portraits/rc_fuzuoyi.jpg","assets/portraits/rc_jiangbaili.jpg","assets/portraits/rc_jiangzhongzheng.jpg","assets/portraits/rc_jihongchang.jpg","assets/portraits/rc_lizongren.jpg","assets/portraits/rc_maozedong.jpg","assets/portraits/rc_songzheyuan.jpg","assets/portraits/rc_sunliren.jpg","assets/portraits/rc_sunzhongshan.jpg","assets/portraits/rc_weilihuang.jpg","assets/portraits/rc_xiejinyuan.jpg","assets/portraits/rc_xueyue.jpg","assets/portraits/rc_zhanglingfu.jpg","assets/portraits/rc_zhangzizhong.jpg","assets/portraits/shamoke.jpg","assets/portraits/shenpei.jpg","assets/portraits/simashi.jpg","assets/portraits/simayi.jpg","assets/portraits/simazhao.jpg","assets/portraits/sunce.jpg","assets/portraits/sunhuan.jpg","assets/portraits/sunjian.jpg","assets/portraits/sunjing.jpg","assets/portraits/sunqian.jpg","assets/portraits/sunquan.jpg","assets/portraits/sunshangxiang.jpg","assets/portraits/sunshao.jpg","assets/portraits/taishici.jpg","assets/portraits/tianfeng.jpg","assets/portraits/ts_chengyaojin.jpg","assets/portraits/ts_diqing.jpg","assets/portraits/ts_guoziyi.jpg","assets/portraits/ts_hanshizhong.jpg","assets/portraits/ts_huamulan.jpg","assets/portraits/ts_lijing.jpg","assets/portraits/ts_lishimin.jpg","assets/portraits/ts_qinqiong.jpg","assets/portraits/ts_subutai.jpg","assets/portraits/ts_temujin.jpg","assets/portraits/ts_xinqiji.jpg","assets/portraits/ts_xuerengui.jpg","assets/portraits/ts_yangye.jpg","assets/portraits/ts_yuchigong.jpg","assets/portraits/ts_yuefei.jpg","assets/portraits/wangji.jpg","assets/portraits/wanglang.jpg","assets/portraits/wanglei.jpg","assets/portraits/wangping.jpg","assets/portraits/wangshuang.jpg","assets/portraits/weiyan.jpg","assets/portraits/wenchou.jpg","assets/portraits/wenpin.jpg","assets/portraits/wenyang.jpg","assets/portraits/wuban.jpg","assets/portraits/wulan.jpg","assets/portraits/wutugu.jpg","assets/portraits/wuyi.jpg","assets/portraits/xiahou_lady.jpg","assets/portraits/xiahouba.jpg","assets/portraits/xiahoudun.jpg","assets/portraits/xiahoushang.jpg","assets/portraits/xiahouwei.jpg","assets/portraits/xiahouyuan.jpg","assets/portraits/xiaoqiao.jpg","assets/portraits/xinpi.jpg","assets/portraits/xuchu.jpg","assets/portraits/xuhuang.jpg","assets/portraits/xunyou.jpg","assets/portraits/xunyu.jpg","assets/portraits/xusheng.jpg","assets/portraits/xushu.jpg","assets/portraits/xuyou.jpg","assets/portraits/xuzhi.jpg","assets/portraits/yangang.jpg","assets/portraits/yanghu.jpg","assets/portraits/yangxiu.jpg","assets/portraits/yanjun.jpg","assets/portraits/yanliang.jpg","assets/portraits/yanpu.jpg","assets/portraits/yanyan.jpg","assets/portraits/yiji.jpg","assets/portraits/yuanshang.jpg","assets/portraits/yuanshao.jpg","assets/portraits/yuanshu.jpg","assets/portraits/yuantan.jpg","assets/portraits/yuanxi.jpg","assets/portraits/yuejin.jpg","assets/portraits/yufan.jpg","assets/portraits/yujin.jpg","assets/portraits/zangba.jpg","assets/portraits/zhangbao.jpg","assets/portraits/zhangcheng.jpg","assets/portraits/zhangfei.jpg","assets/portraits/zhanghe.jpg","assets/portraits/zhanghong.jpg","assets/portraits/zhangji.jpg","assets/portraits/zhangjiao.jpg","assets/portraits/zhangliao.jpg","assets/portraits/zhanglu.jpg","assets/portraits/zhangni.jpg","assets/portraits/zhangren.jpg","assets/portraits/zhangxingcai.jpg","assets/portraits/zhangxiu.jpg","assets/portraits/zhangxun.jpg","assets/portraits/zhangyan.jpg","assets/portraits/zhangyi_s.jpg","assets/portraits/zhangzhao.jpg","assets/portraits/zhaoyun.jpg","assets/portraits/zhenji.jpg","assets/portraits/zhonghui.jpg","assets/portraits/zhongyao.jpg","assets/portraits/zhoucang.jpg","assets/portraits/zhoutai.jpg","assets/portraits/zhouyu.jpg","assets/portraits/zhugedan.jpg","assets/portraits/zhugejin.jpg","assets/portraits/zhugeke.jpg","assets/portraits/zhugeliang.jpg","assets/portraits/zhuhuan.jpg","assets/portraits/zhuju.jpg","assets/portraits/zhuran.jpg","assets/portraits/zhurong.jpg","assets/portraits/zhuzhi.jpg","assets/portraits/zuoci.jpg"];
const NETWORK_TIMEOUT_MS = 5000;

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const core = await caches.open(CORE_CACHE);
    await core.addAll(CORE_FILES.map(u => new Request(u, { cache: 'reload' })));
    // 頭像盡量先存；個別失敗不影響安裝，之後看到時會再補存
    const pc = await caches.open(PORTRAIT_CACHE);
    await Promise.allSettled(PORTRAIT_FILES.map(async (u) => {
      if (await pc.match(u)) return;
      const res = await fetch(u);
      if (res.ok) await pc.put(u, res);
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keep = [CORE_CACHE, PORTRAIT_CACHE];
    const names = await caches.keys();
    await Promise.all(names.filter(n => n.startsWith('sanguo-') && !keep.includes(n)).map(n => caches.delete(n)));
    await self.clients.claim();
  })());
});

function isCodeRequest(req, url) {
  return req.mode === 'navigate' || /\.(html|js|css|json)$/.test(url.pathname) || url.pathname.endsWith('/');
}

function withTimeout(promise, ms) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('timeout')), ms);
    promise.then(v => { clearTimeout(t); resolve(v); }, e => { clearTimeout(t); reject(e); });
  });
}

async function networkFirst(req) {
  const cache = await caches.open(CORE_CACHE);
  try {
    const res = await withTimeout(fetch(req), NETWORK_TIMEOUT_MS);
    if (res.ok) cache.put(req, res.clone());
    return res;
  } catch (e) {
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    if (req.mode === 'navigate') {
      const page = await cache.match('index.html');
      if (page) return page;
    }
    throw e;
  }
}

async function cacheFirst(req, url) {
  const hit = await caches.match(req, { ignoreSearch: true });
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) {
    const name = url.pathname.includes('/assets/portraits/') ? PORTRAIT_CACHE : CORE_CACHE;
    const cache = await caches.open(name);
    cache.put(req, res.clone());
  }
  return res;
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  event.respondWith(isCodeRequest(req, url) ? networkFirst(req) : cacheFirst(req, url));
});
