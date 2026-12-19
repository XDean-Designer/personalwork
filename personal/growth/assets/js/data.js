window.DX = (function () {
  var staff = [
    { id: 's1', name: '周宁', role: '咨询顾问', load: 7, overdue: 2, photo: 'assets/img/avatars/s1.jpg' },
    { id: 's2', name: '陈可', role: '咨询顾问', load: 4, overdue: 0, photo: 'assets/img/avatars/s2.jpg' },
    { id: 's3', name: '梁夏', role: '客服回访', load: 5, overdue: 1, photo: 'assets/img/avatars/liangxia.jpg' }
  ];

  var customers = [
    {
      id: 'c1', name: '林晚', stage: '待跟进', channel: '小红书', intent: '超声炮全面部',
      amount: 20800, staffId: 's1', hot: true, tag: '高意向', alert: 'urgent', alertNote: '超时 18h', photo: 'assets/img/avatars/c1.jpg',
      last: '昨晚 14:06 问恢复期，之后未回复',
      timeline: [
        { t: '昨天 11:20', e: '小红书笔记进线，留下企微', brand: '小红书' },
        { t: '昨天 11:26', e: '已加企业微信，意向超声炮', brand: '企业微信' },
        { t: '昨天 14:06', e: '询问恢复期与档期' },
        { t: '今天 08:00', e: '超时 18 小时未跟进' }
      ]
    },
    {
      id: 'c2', name: '苏晚晴', stage: '待到院', channel: '大众点评', intent: '超声炮体验',
      amount: 6800, staffId: 's2', hot: false, tag: '今日到院', alert: 'warm', alertNote: '14:30 到院', photo: 'assets/img/avatars/c2.jpg',
      last: '预约今天 14:30，接待尚未确认',
      timeline: [
        { t: '3 天前', e: '大众点评预约到院', brand: '大众点评' },
        { t: '昨天 19:10', e: '顾问确认项目意向' },
        { t: '今天 08:00', e: '待确认 14:30 接待' }
      ]
    },
    {
      id: 'c3', name: '顾清禾', stage: '回访中', channel: '企业微信', intent: '热玛吉术后',
      amount: 32800, staffId: 's3', hot: false, tag: '回访', photo: 'assets/img/avatars/c3.jpg',
      last: '术后第 3 天，进入标准回访窗口',
      timeline: [
        { t: '3 天前', e: '完成热玛吉治疗并收款', brand: '微信支付' },
        { t: '昨天', e: '术后第 2 天关怀已发送', brand: '企业微信' },
        { t: '今天', e: '进入第 3 天回访窗口' }
      ]
    },
    {
      id: 'c4', name: '江澄', stage: '新线索', channel: '抖音', intent: '光子嫩肤套组',
      amount: 4980, staffId: '', hot: true, tag: '待分配', alert: 'urgent', alertNote: '刚进线', photo: 'assets/img/avatars/c4.jpg',
      last: '直播间留下手机号，尚未分配',
      timeline: [
        { t: '今天 07:42', e: '抖音直播间提交咨询', brand: '抖音' },
        { t: '今天 07:43', e: '线索进入公海，待分配' }
      ]
    },
    {
      id: 'c5', name: '沈南星', stage: '已成交', channel: '美团', intent: '嗨体熊猫针',
      amount: 5600, staffId: 's2', hot: false, tag: '复购观察', photo: 'assets/img/avatars/c5.jpg',
      last: '上周成交，建议 21 天后唤醒',
      timeline: [
        { t: '上周', e: '美团到店并完成治疗', brand: '美团' },
        { t: '昨天', e: '满意度回访完成', brand: '企业微信' }
      ]
    },
    {
      id: 'c6', name: '韩予安', stage: '沉默', channel: '小红书', intent: '眼周抗衰',
      amount: 0, staffId: 's1', hot: false, tag: '沉默', photo: 'assets/img/avatars/c6.jpg',
      last: '12 天未互动',
      timeline: [
        { t: '12 天前', e: '小红书咨询后未再回复', brand: '小红书' }
      ]
    }
  ];

  var deals = [
    { id: 'd1', customerId: 'c1', title: '超声炮全面部', stage: '待收款', total: 20800, paid: 8000, due: 12800, pay: '微信支付', staffId: 's1', plan: '今天',
      payments: [{ k: '定金', amt: 8000, t: '12/17 10:24', pay: '微信支付' }] },
    { id: 'd2', customerId: 'c2', title: '超声炮体验', stage: '已报价', total: 6800, paid: 0, due: 6800, pay: '待定', staffId: 's2', plan: '12/21',
      payments: [] },
    { id: 'd3', customerId: 'c3', title: '热玛吉全面部', stage: '已成交', total: 32800, paid: 32800, due: 0, pay: '微信支付', staffId: 's1',
      payments: [{ k: '全款', amt: 32800, t: '12/16 15:40', pay: '微信支付' }] },
    { id: 'd4', customerId: 'c5', title: '嗨体熊猫针', stage: '已成交', total: 5600, paid: 5600, due: 0, pay: '支付宝', staffId: 's2',
      payments: [{ k: '全款', amt: 5600, t: '12/12 11:05', pay: '支付宝' }] }
  ];

  var todoPool = [
    { id: 't1', type: 'urge', channel: '小红书', short: '催办', title: '林晚超时未跟进', reason: '高意向 · 超时 18 小时', customerId: 'c1', action: '催办顾问' },
    { id: 't2', type: 'assign', channel: '抖音', short: '分配', title: '直播线索待分配', reason: '江澄刚进线 · 尚未指定咨询师', customerId: 'c4', action: '分配咨询师' },
    { id: 't3', type: 'arrive', channel: '大众点评', short: '到院', title: '今日到院待确认', reason: '苏晚晴 14:30 预约超声炮', customerId: 'c2', action: '确认接待' },
    { id: 't4', type: 'pay', channel: '微信支付', short: '尾款', title: '尾款今日到期', reason: '林晚 · 超声炮尾款 ¥12,800', customerId: 'c1', dealId: 'd1', action: '确认收款' },
    { id: 't5', type: 'follow', channel: '企业微信', short: '术后', title: '术后回访窗口', reason: '顾清禾 · 热玛吉术后第 3 天', customerId: 'c3', action: '安排回访' },
    { id: 't7', type: 'review', channel: '美团', short: '评价', title: '3 星评价待回复', reason: '沈南星 · 2 小时前', customerId: 'c5', action: '回复评价', judge: '3 星评价，提到等候时间长', suggest: '致歉并赠送下次护理' },
    { id: 't8', type: 'wake', channel: '小红书', short: '唤醒', title: '沉默客户唤醒', reason: '韩予安 · 12 天未互动', customerId: 'c6', action: '安排唤醒', judge: '12 天未互动，曾咨询眼周抗衰', suggest: '周宁发送眼周案例' },
    { id: 't9', type: 'quote', channel: '大众点评', short: '报价', title: '报价待跟进', reason: '苏晚晴 · 超声炮体验 ¥6,800', customerId: 'c2', action: '跟进报价', judge: '报价 2 天未回复', suggest: '到院时当面确认' },
    { id: 't10', type: 'rebook', channel: '企业微信', short: '改约', title: '到院改约申请', reason: '顾清禾 · 申请改约周六', customerId: 'c3', action: '确认改约', judge: '周六 10:00 有空档', suggest: '改约至周六 10:00' },
    { id: 't11', type: 'repeat', channel: '企业微信', short: '复购', title: '复购窗口到期', reason: '沈南星 · 熊猫针第 21 天', customerId: 'c5', action: '安排唤醒', judge: '熊猫针第 21 天', suggest: '陈可推送复购权益' },
    { id: 't12', type: 'recon', channel: '支付宝', short: '对账', title: '到账待核对', reason: '¥5,600 · 嗨体熊猫针', action: '确认对账', judge: '支付宝到账 ¥5,600', suggest: '核对后入账' },
    { id: 't13', type: 'lead', channel: '美团', short: '线索', title: '团购咨询待回复', reason: '美团 2 条咨询 · 10 分钟前', action: '分配客服', judge: '2 条团购咨询未回复', suggest: '分配梁夏统一回复' }
  ];
  var todos = todoPool.slice(0, 5).map(function (t) { return Object.assign({ done: false }, t); });

  var notices = [
    { id: 'n1', ch: '抖音', title: '江澄 · 新线索', sub: '直播间提交咨询', time: '07:42', unread: true, go: ['profile', 'c4'], todoId: 't2' },
    { id: 'n2', ch: '大众点评', title: '苏晚晴 · 今日到院', sub: '14:30 超声炮体验', time: '07:30', unread: true, go: ['profile', 'c2'], todoId: 't3' },
    { id: 'n3', ch: '微信支付', title: '定金到账 ¥8,000', sub: '林晚 · 超声炮全面部', time: '07:05', unread: true, go: ['deal', 'd1'], todoId: 't4' },
    { id: 'n6', ch: '美团', title: '美团授权已过期', sub: '线索同步已暂停', time: '06:00', unread: true, go: ['channels'] },
    { id: 'n4', ch: '企业微信', title: '顾清禾 · 已读关怀消息', sub: '术后第 2 天', time: '昨天', unread: false, old: true, go: ['profile', 'c3'] },
    { id: 'n5', ch: '美团', title: '沈南星 · 完成评价', sub: '嗨体熊猫针', time: '昨天', unread: false, old: true, go: ['profile', 'c5'] }
  ];

  var channels = [
    { name: '小红书', kind: 'lead', leads: 3, conv: 18, on: true },
    { name: '抖音', kind: 'lead', leads: 6, conv: 9, on: true },
    { name: '美团', kind: 'lead', leads: 1, conv: 22, on: false, expired: true },
    { name: '大众点评', kind: 'lead', leads: 2, conv: 25, on: true },
    { name: '企业微信', kind: 'lead', leads: 12, conv: 31, on: true },
    { name: '微信支付', kind: 'pay', amt: 58600, on: true },
    { name: '支付宝', kind: 'pay', amt: 27800, on: true }
  ];

  return {
    clinic: 'DeanX医美',
    branch: '静安院',
    boss: '薛鼎',
    bossPhoto: 'assets/img/avatars/xueding.jpg',
    staff: staff,
    customers: customers,
    deals: deals,
    todos: todos,
    todoPool: todoPool,
    notices: notices,
    channels: channels,
    pulse: { leads: 8, arrive: 5, deal: 86400, due: 12800 },
    month: { base: 298000, target: 600000 },
    week: [4.2, 6.8, 3.1, 9.6, 5.4, 7.2]
  };
})();
