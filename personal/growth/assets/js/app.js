(function () {
  'use strict';

  var D = window.DX;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  var state = {
    tab: 'today',
    stack: [],
    filter: '全部',
    dealStage: '待收款',
    rot: 0,
    active: 0,
    sheet: null,
    pickStaff: 's2',
    platterReady: false,
    intro: false,
    bootTimer: 0
  };

  var BRAND = {
    '小红书': 'xiaohongshu.png',
    '抖音': 'douyin.png',
    '美团': 'meituan.png',
    '大众点评': 'dianping.png',
    '点评': 'dianping.png',
    '企业微信': 'wecom.png',
    '企微': 'wecom.png',
    '微信支付': 'wechatpay.svg',
    '微信': 'wechatpay.png',
    '支付宝': 'alipay.png',
    '待定': ''
  };

  var TYPE_SHORT = {
    urge: '催办', assign: '分配', arrive: '到院', pay: '尾款', follow: '回访', review: '评价', wake: '唤醒',
    quote: '报价', rebook: '改约', repeat: '复购', recon: '对账', lead: '线索'
  };
  var STAGE_COLORS = { '咨询中': 'var(--d-mist)', '已报价': 'var(--d-lav)', '待收款': 'var(--d-sand)', '已成交': 'var(--d-graph)' };

  function money(n) {
    return '¥' + Number(n).toLocaleString('zh-CN');
  }
  function staffOf(id) {
    return D.staff.filter(function (s) { return s.id === id; })[0];
  }
  function customerOf(id) {
    return D.customers.filter(function (c) { return c.id === id; })[0];
  }
  function dealOf(id) {
    return D.deals.filter(function (d) { return d.id === id; })[0];
  }
  function openTodos() {
    return D.todos.filter(function (t) { return !t.done; });
  }
  function nextOpenIndex(from) {
    var n = D.todos.length;
    for (var k = 1; k <= n; k++) {
      var i = (from + k) % n;
      if (!D.todos[i].done) return i;
    }
    return -1;
  }
  function ms(name, extra) {
    return '<span class="ms' + (extra ? ' ' + extra : '') + '">' + name + '</span>';
  }
  function aiIco() {
    return '<svg class="ai-ico" viewBox="0 0 24 24" aria-hidden="true">' +
      '<circle cx="12" cy="12" r="7.2" fill="none" stroke="currentColor" stroke-width="1.6"/>' +
      '<circle cx="12" cy="12" r="2.1" fill="currentColor"/>' +
      '<path d="M16.6 7.6a7.2 7.2 0 0 1 2.3 4.1" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>' +
      '</svg>';
  }
  function logoSrc(name) {
    var file = BRAND[name];
    return file ? 'assets/img/logos/' + file : '';
  }
  function logo(name, cls) {
    var src = logoSrc(name);
    if (!src) return '';
    return '<img class="brand' + (cls ? ' ' + cls : '') + '" src="' + src + '" alt="" />';
  }
  function photo(src, hot, extra) {
    return '<img class="avatar' + (hot ? ' hot' : '') + (extra ? ' ' + extra : '') + '" src="' + src + '?v=9" alt="" />';
  }
  function toast(msg) {
    var el = $('#toast');
    el.textContent = msg;
    el.classList.add('on');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { el.classList.remove('on'); }, 1800);
  }
  var ANNO = {
    today: [
      ['瓷盘即待办', '院长每天只需要回答一个问题：现在先处理哪件事。12 点方向即当前待办，转盘或按中心即可推进。'],
      ['AI 只出现在待办', '数据区不放 AI 标识，AI 只为“该做什么”给出判断，避免信任被稀释。'],
      ['数量自适应', '1–8 件按圆周均分；超过 8 件折叠为“+N”，瓷盘永远不拥挤。']
    ],
    todo: [
      ['判断 → 理由 → 动作', 'AI 先说结论，再给出可核实的理由，按钮只承载动作本身，院长不用读两遍。'],
      ['可撤销', '每次处理都留有撤销入口，降低“点错”的心理成本，敢于快速清单。']
    ],
    clients: [
      ['状态先于信息', '超时、今日到院用色块前置，名字之后才是来源与项目。'],
      ['即时搜索', '按姓名、项目、来源、标签实时过滤，结果为空时给出可恢复的出口。']
    ],
    profile: [
      ['操作前置', '企微、电话、预约放在档案顶部，看完客户即可行动，不必回到列表。'],
      ['时间线分日', '按今天、昨天、更早分组，最新在上；超时与收款节点用状态色标出。']
    ],
    deals: [
      ['本月口径', '院长关心的是月度目标完成度，今日数据作为增量呈现。'],
      ['阶段即筛选', '漏斗卡片本身就是筛选器，省去一排重复的分段按钮。']
    ],
    deal: [
      ['付款留痕', '每一笔定金、尾款都带时间与通道，状态在金额旁一眼可见。']
    ],
    me: [
      ['负荷按状态着色', '颜色只表达“是否超时”，不再按人随意配色；数字直接标出在跟人数。']
    ],
    channels: [
      ['获客与收款分组', '获客看线索与转化，收款看到账金额，两类指标不再混排。'],
      ['异常态', '授权过期时暂停同步并给出重新授权入口，恢复过程用骨架屏过渡。']
    ]
  };
  var ANNO_FIXED = [
    ['色彩语义', '<span class="sw" style="--c:var(--rose)"></span>紧急 <span class="sw" style="--c:var(--gold)"></span>关注 <span class="sw" style="--c:var(--ok)"></span>完成<br>数据图表使用独立的低饱和色系，不与状态色混用。'],
    ['关于本作品', '虚构作品。品牌、客户与经营数据均为演示生成，用于展示精品医美机构的增长闭环。']
  ];

  function annotate(key) {
    $$('#siteNav [data-go]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-go') === key); });
    var col = $('#annoCol');
    if (!col || col.getAttribute('data-key') === key) return;
    col.setAttribute('data-key', key);
    col.innerHTML = (ANNO[key] || []).map(function (a) {
      return '<div class="anno on"><b>' + a[0] + '</b>' + a[1] + '</div>';
    }).join('') + ANNO_FIXED.map(function (a) {
      return '<div class="anno on fixed"><b>' + a[0] + '</b>' + a[1] + '</div>';
    }).join('');
  }
  function pillBar(pct, color, extra) {
    return '<div class="' + (extra || '') + ' groove"><i class="pill3d" style="--c:' + color + ';width:' + pct + '%"></i></div>';
  }

  function tabs() {
    $('#tabbar').innerHTML = [
      ['today', 'donut_large', '今日'],
      ['clients', 'group', '客户'],
      ['deals', 'handshake', '成交'],
      ['me', 'person', '我的']
    ].map(function (t) {
      var on = state.tab === t[0] && !state.stack.length;
      return '<button class="tab' + (on ? ' on' : '') + '" data-tab="' + t[0] + '">' + ms(t[1], on ? 'fill' : '') + t[2] + '</button>';
    }).join('');
  }

  function demoNav() {
    var items = [
      ['boot', '开屏'],
      ['today', '今日瓷盘'],
      ['todo', '待办处理'],
      ['clients', '客户'],
      ['profile', '客户档案'],
      ['deals', '成交'],
      ['deal', '商机详情'],
      ['me', '我的'],
      ['channels', '渠道连接']
    ];
    $('#siteNav').innerHTML = items.map(function (it) {
      return '<button data-go="' + it[0] + '">' + it[1] + '</button>';
    }).join('') +
      '<div class="demo-group"><div class="demo-label">待办数量</div><div class="demo-seg">' +
      [0, 1, 3, 5, 8, 12].map(function (k) {
        return '<button data-demo-count="' + k + '" class="' + (k === 5 ? 'on' : '') + '">' + k + '</button>';
      }).join('') + '</div></div>';
  }

  var MAX_SLOTS = 8;
  function slotCount() {
    var n = D.todos.length;
    return n > MAX_SLOTS ? MAX_SLOTS : n;
  }
  function hasOverflow() { return D.todos.length > MAX_SLOTS; }
  function slotOfTodo(i) {
    return hasOverflow() ? Math.min(i, MAX_SLOTS - 1) : i;
  }
  function todoOfSlot(s) {
    if (!hasOverflow() || s < MAX_SLOTS - 1) return s;
    if (state.active >= MAX_SLOTS - 1) return state.active;
    for (var i = MAX_SLOTS - 1; i < D.todos.length; i++) if (!D.todos[i].done) return i;
    return MAX_SLOTS - 1;
  }
  function slotStep() { return 360 / Math.max(1, slotCount()); }

  function tilePos(i, n, rot, radius) {
    var ang = (-90 + rot + i * (360 / Math.max(1, n))) * Math.PI / 180;
    var r = radius == null ? 114 : radius;
    return { x: Math.round(Math.cos(ang) * r * 10) / 10, y: Math.round(Math.sin(ang) * r * 10) / 10, ang: ang };
  }
  function tileTf(s, rot, radius) {
    var p = tilePos(s, slotCount(), rot, radius);
    return 'translate(' + p.x + 'px,' + p.y + 'px)' + (s === slotOfTodo(state.active) ? ' scale(1.08)' : '');
  }

  function placeTiles(rot, radius) {
    $$('#ring .tile').forEach(function (tile, s) {
      tile.style.transform = tileTf(s, rot, radius);
    });
  }

  var CHECK_SVG = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.2 8.3l2.5 2.4 5-5.2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  function unseenNotices() {
    return D.notices.filter(function (x) { return x.unread && !x.seen; }).length;
  }

  function ringChart(pct, color) {
    var c = 2 * Math.PI * 8;
    var len = Math.max(0, Math.min(1, pct / 100)) * c;
    return '<svg class="ringmini" viewBox="0 0 22 22" aria-hidden="true">' +
      '<circle cx="11" cy="11" r="8" class="rt"/>' +
      '<circle cx="11" cy="11" r="8" class="rp" style="stroke:' + color + '" stroke-dasharray="' + len.toFixed(2) + ' ' + c.toFixed(2) + '" transform="rotate(-90 11 11)"/></svg>';
  }

  function spark(cls, vals) {
    return '<div class="spark ' + cls + '">' + vals.map(function (v) {
      return '<i style="height:' + v + 'px"></i>';
    }).join('') + '</div>';
  }

  function renderToday() {
    var todos = D.todos;
    var open = openTodos();
    var cur = todos[state.active] || todos[0];
    if (cur && cur.done && open.length && !state.peekDone) {
      state.active = todos.indexOf(open[0]);
      cur = todos[state.active];
    }
    var n = todos.length;
    if (state.active >= n) state.active = 0;
    var S = slotCount();
    var activeSlot = slotOfTodo(state.active);
    state.rot = -activeSlot * slotStep();
    var doneCount = n - open.length;

    var sockets = '';
    var tiles = '';
    for (var s = 0; s < S; s++) {
      var sp = tilePos(s, S, 0);
      sockets += '<i style="transform:translate(' + sp.x + 'px,' + sp.y + 'px)"></i>';
      var idx = todoOfSlot(s);
      var t = todos[idx];
      var more = hasOverflow() && s === MAX_SLOTS - 1;
      var on = s === activeSlot;
      var cls = 'tile' + (on ? ' on' : '') + (t.done ? ' done' : '') + (more ? ' more' : '') +
        (!t.done && (t.type === 'urge' || t.type === 'assign') ? ' hot' : '');
      var face;
      if (more && !on) {
        face = '<b class="more-n num">+' + (n - MAX_SLOTS + 1) + '</b><span class="nm">更多</span>';
      } else {
        face = '<img class="tile-logo" src="' + logoSrc(t.channel) + '" alt="" />' +
          '<span class="nm">' + (t.done ? '已处理' : (t.short || TYPE_SHORT[t.type] || '待办')) + '</span>' +
          (t.done ? '<i class="chk">' + CHECK_SVG + '</i>' : '') +
          (more ? '<i class="more-tag num">+' + (n - MAX_SLOTS) + '</i>' : '');
      }
      tiles += '<button class="' + cls + '" data-tile="' + idx + '"' + (more ? ' data-more="1"' : '') + ' data-id="' + t.id + '" style="transform:' + tileTf(s, state.rot) + '">' +
        '<span class="face" style="animation-delay:' + (s * 70) + 'ms">' + face + '</span></button>';
    }

    var C = 2 * Math.PI * 60;
    var prog = n ? doneCount / n : 0;
    var kprog = '<svg class="kprog" viewBox="0 0 128 128" aria-hidden="true"><circle cx="64" cy="64" r="60" class="kt"/>' +
      '<circle cx="64" cy="64" r="60" class="kp' + (prog ? '' : ' zero') + '" stroke-dasharray="' + (prog * C).toFixed(1) + ' ' + C.toFixed(1) + '" transform="rotate(-90 64 64)"/></svg>';
    var knobInner = open.length
      ? '<b class="num">' + open.length + '</b><span>待处理</span>'
      : '<i class="kchk">' + CHECK_SVG + '</i><span>' + (n ? '已清空' : '无待办') + '</span>';

    var focus = '';
    var head = function (label) { return '<div class="k">' + aiIco() + label + '</div>'; };
    if (!n) {
      focus = '<div class="focus is-empty">' + head('今日待办') + '<h2>今日暂无待办</h2><p>渠道实时同步中</p></div>';
    } else if (cur) {
      var brand = '<div class="brandline">' + logo(cur.channel) + '<span style="color:var(--ink-2);font-size:12px">' + cur.channel + '</span></div>';
      if (!open.length && !state.peekDone) {
        focus = '<div class="focus is-clear">' + head('今日待办') + '<h2>今日待办已清空</h2><p>已处理 ' + n + ' 件</p>' +
          '<div class="row"><button class="ghost" data-act="todoList">查看记录</button></div></div>';
      } else if (cur.done) {
        focus = '<div class="focus is-done">' + head('今日待办 · ' + (state.active + 1) + '/' + n) + brand +
          '<h2>' + cur.title + '</h2>' +
          '<p class="done-line"><i class="chk">' + CHECK_SVG + '</i><b>已处理 · ' + (cur.doneAt || '08:12') + '</b>' + (cur.doneNote ? '<span>' + cur.doneNote + '</span>' : '') + '</p>' +
          '<div class="row"><button class="ghost" data-act="todoLog">查看记录</button><button class="ghost" data-act="undoTodo">撤销</button></div></div>';
      } else {
        focus = '<div class="focus">' + head('今日待办 · ' + (state.active + 1) + '/' + n) + brand +
          '<h2>' + cur.title + '</h2><p>' + cur.reason + '</p>' +
          '<div class="row"><button class="gold" data-act="openTodo">' + cur.action + '</button>' +
          (open.length > 1 ? '<button class="ghost" data-act="nextTodo">下一件</button>' : '') + '</div></div>';
      }
    }

    var unseen = unseenNotices();
    var arrivePct = Math.round(D.pulse.arrive / 8 * 100);
    return '<section class="page' + (state.tab === 'today' && !state.stack.length ? ' on' : '') + '" id="page-today">' +
      '<div class="hd"><div><h1>早上好，院长</h1><p>' + D.clinic + ' · ' + D.branch + ' · 12月19日</p></div>' +
      '<button class="icon-btn bell' + (unseen ? ' has' : '') + '" id="bellBtn" data-act="bell" aria-label="通知' + (unseen ? '，' + unseen + ' 条未读' : '') + '">' + ms('notifications') +
      (unseen ? '<i class="nbadge num">' + unseen + '</i>' : '') + '</button></div>' +
      '<div class="platter-wrap"><div class="platter' + (n ? '' : ' empty') + '" id="platter">' +
      '<div class="dish"></div><div class="track"></div><div class="sockets">' + sockets + '</div><div class="hub"></div><div class="well"></div>' + kprog +
      '<div class="ring" id="ring">' + tiles + '</div>' +
      '<button class="knob' + (open.length ? '' : ' clear') + '" id="knob" aria-label="处理当前待办">' + knobInner + '</button>' +
      '</div></div>' + focus +
      '<div class="pulse">' +
      '<div class="stat"><span>新线索</span><b class="num" data-count="' + D.pulse.leads + '">0</b>' + spark('mist', [8, 12, 7, 14, 10]) + '</div>' +
      '<div class="stat"><span>待到院</span><b class="num" data-count="' + D.pulse.arrive + '">0</b>' + ringChart(arrivePct, 'var(--d-lav)') + '</div>' +
      '<div class="stat"><span>成交</span><b class="num" data-count="' + D.pulse.deal + '" data-fmt="wan">' + fmtCount(D.pulse.deal, 'wan') + '</b>' + spark('graph', [6, 9, 11, 8, 15]) + '</div>' +
      '<div class="stat"><span>待回款</span><b class="num" data-count="' + D.pulse.due + '" data-fmt="wan">' + fmtCount(D.pulse.due, 'wan') + '</b>' + spark('sand', [14, 11, 8, 6, 4]) + '</div>' +
      '</div></section>';
  }

  function renderClients() {
    var filters = ['全部', '高意向', '待跟进', '待回访', '沉默'];
    var list = D.customers.filter(function (c) {
      if (state.filter === '全部') return true;
      if (state.filter === '高意向') return c.hot;
      if (state.filter === '待跟进') return c.stage === '待跟进' || c.stage === '新线索';
      if (state.filter === '待回访') return c.stage === '回访中';
      if (state.filter === '沉默') return c.stage === '沉默';
      return true;
    });
    return '<section class="page' + (state.tab === 'clients' && !state.stack.length ? ' on' : '') + '" id="page-clients">' +
      '<div class="hd"><div><h1>客户</h1><p id="clientCount">' + list.length + ' 位客户</p></div></div>' +
      '<label class="search' + (state.query ? ' has' : '') + '">' + ms('search', 'md') +
      '<input id="clientSearch" type="search" autocomplete="off" placeholder="搜索客户 / 项目 / 来源" value="' + (state.query || '').replace(/"/g, '&quot;') + '" />' +
      '<button type="button" class="sclear" data-act="clearSearch" aria-label="清除">' + ms('close', 'sm') + '</button></label>' +
      '<div class="chips">' + filters.map(function (f) {
        return '<button class="chip' + (state.filter === f ? ' on' : '') + '" data-filter="' + f + '">' + f + '</button>';
      }).join('') + '</div>' +
      list.map(function (c) {
        var st = staffOf(c.staffId);
        var alertCls = c.alert ? ' alert ' + c.alert : '';
        var right;
        if (c.alert) {
          right = '<span class="tagcol"><span class="atag">' + c.tag + '</span>' +
            (c.alertNote ? '<span class="atime">' + c.alertNote + '</span>' : '') + '</span>';
        } else {
          right = '<span class="tag">' + c.tag + '</span>';
        }
        var hay = [c.name, c.intent, c.channel, c.tag, st ? st.name : ''].join(' ').toLowerCase();
        return '<button class="card' + alertCls + '" data-customer="' + c.id + '" data-search="' + hay + '">' +
          '<span class="av-wrap">' + photo(c.photo, c.hot) + '</span>' +
          '<div class="body"><h3>' + c.name + '</h3><div class="subline">' + logo(c.channel) +
          '<span class="txt">' + c.channel + ' · ' + c.intent + (st ? ' · ' + st.name : '') + '</span></div></div>' +
          right + '</button>';
      }).join('') +
      '<div class="search-empty" id="searchEmpty">' + ms('person_search') + '<b>没有找到「<span id="searchQ"></span>」</b><button class="text-act" data-act="clearSearch">清除搜索</button></div>' +
      '</section>';
  }

  function stageCount(stage) {
    return D.deals.filter(function (d) {
      if (stage === '咨询中') return d.stage === '已报价' || d.stage === '咨询中';
      return d.stage === stage;
    }).length;
  }

  function renderDeals() {
    var stages = ['咨询中', '已报价', '待收款', '已成交'];
    var list = D.deals.filter(function (d) {
      if (state.dealStage === '咨询中') return d.stage === '已报价' || d.stage === '咨询中';
      return d.stage === state.dealStage;
    });
    var maxC = Math.max.apply(null, stages.map(stageCount).concat([1]));
    var monthAmt = D.month.base + D.pulse.deal;
    var month = Math.round(monthAmt / D.month.target * 100);
    var week = D.week.concat([D.pulse.deal / 10000]);
    var maxW = Math.max.apply(null, week);
    var days = ['13', '14', '15', '16', '17', '18', '今天'];
    var plan = D.deals.filter(function (d) { return d.due || d.paidToday; });
    return '<section class="page' + (state.tab === 'deals' && !state.stack.length ? ' on' : '') + '" id="page-deals">' +
      '<div class="hd"><div><h1>成交</h1><p>待回款 ' + money(D.pulse.due) + '</p></div></div>' +
      '<div class="money-hero"><span>本月成交</span><b class="num" data-count="' + monthAmt + '" data-fmt="money">' + money(monthAmt) + '</b>' +
      '<div class="bar groove"><i id="monthBar" class="pill3d" style="--c:var(--d-sand);width:' + month + '%"></i></div>' +
      '<p class="hero-sub">目标 ' + money(D.month.target) + ' · 已完成 ' + month + '% · 今日 +' + money(D.pulse.deal) + '</p></div>' +
      '<div class="block"><h3>近 7 日成交<small>单位：万元</small></h3><div class="wbars">' + week.map(function (v, i) {
        var today = i === week.length - 1;
        return '<div class="wb' + (today ? ' today' : '') + '"><em class="num">' + v.toFixed(1) + '</em><div class="colslot"><i class="pill3d" style="--c:' + (today ? 'var(--d-graph)' : 'var(--d-sand)') + ';height:' + Math.round(8 + v / maxW * 52) + 'px"></i></div><span>' + days[i] + '</span></div>';
      }).join('') + '</div></div>' +
      '<div class="block"><h3>回款计划</h3><div class="plan">' + plan.map(function (d) {
        var c = customerOf(d.customerId);
        var done = !d.due;
        return '<button class="prow' + (done ? ' done' : '') + '" data-deal="' + d.id + '"><span class="pdate">' + (done ? '已收' : d.plan) + '</span>' +
          '<span class="pmain"><b>' + c.name + ' · ' + (d.paid ? '尾款' : '首付') + '</b><small>' + d.title + '</small></span>' +
          (done ? '<i class="chk">' + CHECK_SVG + '</i>' : '<span class="pamt num' + (d.plan === '今天' ? ' due' : '') + '">' + money(d.due) + '</span>') + '</button>';
      }).join('') + '</div></div>' +
      '<div class="minibars">' + stages.map(function (s) {
        var n = stageCount(s);
        var h = n === 0 ? 0 : Math.round(10 + (n / maxC) * 26);
        return '<button class="mb' + (state.dealStage === s ? ' on' : '') + '" data-dstage="' + s + '"><b class="num" data-count="' + n + '">' + n + '</b><div class="colslot"><i class="pill3d" style="--c:' + STAGE_COLORS[s] + ';height:' + h + 'px' + (n === 0 ? ';min-height:0' : '') + '"></i></div><span>' + s + '</span></button>';
      }).join('') + '</div>' +
      (list.length ? list.map(function (d) {
        var c = customerOf(d.customerId);
        return '<button class="card" data-deal="' + d.id + '">' + photo(c.photo) +
          '<div class="body"><h3>' + d.title + '</h3><div class="subline">' + logo(d.pay === '待定' ? c.channel : d.pay) +
          '<span class="txt">' + c.name + ' · ' + money(d.total) + ' · ' + d.stage + '</span></div></div>' +
          '<span class="tag">' + (d.due ? money(d.due) : '已清') + '</span></button>';
      }).join('') : '<div class="empty neu">暂无单据</div>') +
      '</section>';
  }

  function renderMe() {
    var maxLoad = 10;
    var bad = D.channels.filter(function (ch) { return ch.expired; }).length;
    return '<section class="page' + (state.tab === 'me' && !state.stack.length ? ' on' : '') + '" id="page-me">' +
      '<div class="hd"><div><h1>我的</h1></div></div>' +
      '<div class="me-top">' + photo(D.bossPhoto) + '<div><h2>' + D.boss + '</h2><p>院长 · ' + D.clinic + ' ' + D.branch + '</p></div></div>' +
      '<div class="block"><h3>团队负荷<small>颜色 = 超时情况</small></h3>' + D.staff.map(function (s) {
        return '<div class="team-row">' + photo(s.photo) +
          '<div><div class="nm">' + s.name + ' · ' + s.role + '</div><div class="sub">在跟 ' + s.load + ' · ' +
          (s.overdue ? '<em class="od' + (s.overdue >= 2 ? ' hi' : '') + '">超时 ' + s.overdue + '</em>' : '零超时') + '</div></div>' +
          '<div class="loadcol"><span class="num">' + s.load + '/' + maxLoad + '</span>' + pillBar(Math.min(100, s.load / maxLoad * 100), loadTone(s), 'loadbar') + '</div></div>';
      }).join('') + '</div>' +
      '<button class="card" data-go="channels"><div class="avatar" style="display:grid;place-items:center;background:var(--bg)">' + ms('hub', 'fill') + '</div><div class="body"><h3>渠道连接</h3>' +
      '<div class="logo-row">' + D.channels.slice(0, 5).map(function (ch) { return logo(ch.name); }).join('') + '</div></div>' +
      (bad ? '<span class="tag warn">' + bad + ' 个需处理</span>' : '<span class="tag">已连接</span>') + '</button>' +
      '</section>';
  }

  function renderProfile(id) {
    var c = customerOf(id);
    var st = staffOf(c.staffId);
    return '<section class="page push on" id="page-profile">' +
      '<div class="backrow"><button class="icon-btn" data-act="back">' + ms('arrow_back') + '</button><div><h1 style="font-size:22px">' + c.name + '</h1><p style="color:var(--ink-2);font-size:12px">' + c.stage + '</p></div></div>' +
      '<div class="hero-id">' + photo(c.photo, c.hot) + '<div><b>' + c.intent + '</b><div class="meta"><span class="pill">' + logo(c.channel) + c.channel + '</span><span class="pill">' + (st ? st.name : '待分配') + '</span><span class="pill">' + (c.amount ? money(c.amount) : '未报价') + '</span></div></div></div>' +
      '<div class="qacts">' +
      '<button data-act="qa" data-k="msg" data-id="' + c.id + '">' + logo('企业微信', 'lg') + '<span>企微消息</span></button>' +
      '<button data-act="qa" data-k="call" data-id="' + c.id + '">' + ms('call') + '<span>电话</span></button>' +
      '<button data-act="qa" data-k="book" data-id="' + c.id + '">' + ms('event_available') + '<span>预约</span></button></div>' +
      relatedTodos(function (t) { return t.customerId === c.id; }) +
      '<div class="block"><h3>最近动态</h3><p>' + c.last + '</p></div>' +
      '<div class="block"><h3>时间线</h3>' + timelineHtml(c.timeline) + '</div>' +
      '</section>';
  }

  function timelineHtml(list) {
    var out = '', cur = null;
    list.slice().reverse().forEach(function (x) {
      var parts = x.t.split(' ');
      var g = parts[0] === '刚刚' ? '今天' : parts[0];
      var time = parts[0] === '刚刚' ? '刚刚' : (parts[1] || '');
      if (g !== cur) {
        if (cur !== null) out += '</div>';
        out += '<div class="tday"><span class="tdh">' + g + '</span>';
        cur = g;
      }
      var tone = /超时/.test(x.e) ? ' bad' : (/成交|收款|入账/.test(x.e) ? ' ok' : '');
      out += '<div class="tnode' + tone + '"><i class="tdot"></i><div class="tev">' +
        (x.brand ? logo(x.brand) : '<span class="lg-gap"></span>') + '<span class="te">' + x.e + '</span>' + (time ? '<em>' + time + '</em>' : '') + '</div></div>';
    });
    if (cur !== null) out += '</div>';
    return '<div class="trail">' + out + '</div>';
  }

  function relatedTodos(match) {
    var rows = '';
    D.todos.forEach(function (t, i) {
      if (!match(t)) return;
      rows += t.done
        ? '<div class="ptodo done' + (state.justDone === t.id ? ' flash' : '') + '"><i class="chk">' + CHECK_SVG + '</i><span class="tmain"><b>' + t.title + '</b><small>已处理 · ' + (t.doneAt || '') + (t.doneNote ? ' · ' + t.doneNote : '') + '</small></span>' +
          '<button class="text-act" data-act="undoAt" data-idx="' + i + '">撤销</button></div>'
        : '<div class="ptodo"><img class="tile-logo" src="' + logoSrc(t.channel) + '" alt="" /><span class="tmain"><b>' + t.title + '</b><small>' + t.reason + '</small></span>' +
          '<button class="gold" data-act="doTodo" data-idx="' + i + '">' + t.action + '</button></div>';
    });
    return rows ? '<div class="block"><h3>今日待办</h3><div class="ptodos">' + rows + '</div></div>' : '';
  }

  function renderDeal(id) {
    var d = dealOf(id);
    var c = customerOf(d.customerId);
    var pct = Math.round(d.paid / d.total * 100);
    var status = !d.due ? '<span class="spill ok">已结清</span>'
      : (d.plan === '今天' ? '<span class="spill bad">尾款今日到期</span>' : '<span class="spill">待首付 · ' + d.plan + '</span>');
    var pays = (d.payments || []).map(function (p) {
      return '<div class="payrec' + (state.justPaid === d.id && p.k === '尾款' ? ' flash' : '') + '">' + logo(p.pay, 'lg') + '<span class="pmain"><b>' + p.k + '</b><small>' + p.t + ' · ' + p.pay + '</small></span><span class="num">' + money(p.amt) + '</span></div>';
    }).join('');
    if (d.due) pays += '<div class="payrec pending"><span class="pend-ico">' + ms('schedule') + '</span><span class="pmain"><b>' + (d.paid ? '尾款' : '首付') + '</b><small>计划 ' + d.plan + ' · 待收</small></span><span class="num">' + money(d.due) + '</span></div>';
    return '<section class="page push on" id="page-deal">' +
      '<div class="backrow"><button class="icon-btn" data-act="back">' + ms('arrow_back') + '</button><div style="display:flex;gap:10px;align-items:center">' + photo(c.photo) + '<div><h1 style="font-size:22px">' + d.title + '</h1><p style="color:var(--ink-2);font-size:12px">' + c.name + ' · ' + d.stage + '</p></div></div></div>' +
      '<div class="money-hero"><div class="hero-row"><span>项目金额</span>' + status + '</div><b>' + money(d.total) + '</b><p class="hero-sub">已付 ' + money(d.paid) + ' · 待收 ' + money(d.due) + '</p>' +
      '<div class="bar deal-paybar groove"><i class="pill3d" style="--c:' + (d.due ? 'var(--d-sand)' : 'var(--ok)') + ';width:' + pct + '%"></i></div></div>' +
      '<div class="block"><h3>付款记录</h3>' + (pays || '<p class="muted">暂无付款</p>') + '</div>' +
      (relatedTodos(function (t) { return t.dealId === d.id; }) ||
        (d.due ? '<div class="actions"><button class="gold" data-act="pay" data-id="' + d.id + '">确认收款</button></div>' : '')) +
      '</section>';
  }

  function renderChannels() {
    var leads = D.channels.filter(function (ch) { return ch.kind === 'lead'; });
    var pays = D.channels.filter(function (ch) { return ch.kind === 'pay'; });
    var bad = D.channels.filter(function (ch) { return ch.expired; }).length;
    return '<section class="page push on" id="page-channels">' +
      '<div class="backrow"><button class="icon-btn" data-act="back">' + ms('arrow_back') + '</button><div><h1 style="font-size:22px">渠道连接</h1><p style="color:var(--ink-2);font-size:12px">' + D.channels.length + ' 个渠道' + (bad ? ' · ' + bad + ' 个需处理' : ' · 全部正常') + '</p></div></div>' +
      '<div class="ch-sec">获客渠道<small>今日线索 · 近 30 日转化</small></div>' +
      '<div class="ch-grid">' + leads.map(function (ch) {
        if (state.reauth === ch.name) {
          return '<div class="ch skel"><i class="sk w40"></i><i class="sk w70 tall"></i><i class="sk w55"></i></div>';
        }
        if (ch.expired) {
          return '<div class="ch expired"><div class="ch-top">' + logo(ch.name) + '<b>' + ch.name + '</b><span class="spill bad">授权过期</span></div>' +
            '<p class="ch-note">数据已暂停同步</p><button class="gold sm" data-act="reauth" data-ch="' + ch.name + '">重新授权</button></div>';
        }
        return '<div class="ch' + (state.reauthDone === ch.name ? ' flash' : '') + '"><div class="ch-top">' + logo(ch.name) + '<b>' + ch.name + '</b><span class="spill ok">正常</span></div>' +
          '<div class="ch-kpi"><span><em class="num">' + ch.leads + '</em><small>今日线索</small></span><span><em class="num">' + ch.conv + '%</em><small>转化率</small></span></div></div>';
      }).join('') + '</div>' +
      '<div class="ch-sec">收款通道<small>今日到账</small></div>' +
      '<div class="block payrows">' + pays.map(function (ch) {
        return '<div class="payrec">' + logo(ch.name, 'lg') + '<span class="pmain"><b>' + ch.name + '</b><small>通道正常 · 实时到账</small></span><span class="num">' + money(ch.amt) + '</span></div>';
      }).join('') + '</div></section>';
  }

  function render() {
    var html = renderToday() + renderClients() + renderDeals() + renderMe();
    var top = state.stack[state.stack.length - 1];
    if (top) {
      if (top.name === 'profile') html += renderProfile(top.id);
      if (top.name === 'deal') html += renderDeal(top.id);
      if (top.name === 'channels') html += renderChannels();
    }
    $('#pages').innerHTML = html;
    var pageKey = top ? top.name + ':' + (top.id || '') : 'tab:' + state.tab;
    var entering = pageKey !== state.lastKey;
    state.lastKey = pageKey;
    state.visited = state.visited || {};
    var first = entering && !state.visited[pageKey];
    state.visited[pageKey] = true;
    var visible = top ? $('#pages .page.push') : $('#page-' + state.tab);
    tabs();
    bindPlatter();
    applySearch();
    countUp(first ? visible : null);
    if (first) playEnter(visible);
    else if (entering && visible) {
      visible.classList.add('fade');
      setTimeout(function () { visible.classList.remove('fade'); }, 400);
    }
    if (state.intro) playIntro();
    if (state.swapDir) {
      var fc = !top && state.tab === 'today' && !first ? $('#page-today .focus') : null;
      if (fc) {
        Array.prototype.forEach.call(fc.children, function (el, i) { el.style.setProperty('--j', i); });
        fc.classList.add('swap-in-' + state.swapDir);
        setTimeout(function () { fc.classList.remove('swap-in-l', 'swap-in-r'); }, 900);
      }
      state.swapDir = null;
    }
    annotate(top ? top.name : state.tab);
  }

  function playEnter(page) {
    if (!page) return;
    Array.prototype.forEach.call(page.children, function (el, i) {
      el.style.setProperty('--i', Math.min(i, 9));
    });
    page.scrollTop = 0;
    page.classList.add('enter');
    var bars = $$('.pill3d', page).map(function (b) {
      var prop = b.closest('.colslot') ? 'height' : 'width';
      var val = b.style[prop];
      b.style.transition = 'none';
      b.style[prop] = '0';
      return [b, prop, val];
    });
    if (bars.length) {
      void page.offsetHeight;
      requestAnimationFrame(function () {
        bars.forEach(function (x) { x[0].style.transition = ''; x[0].style[x[1]] = x[2]; });
      });
    }
    if (page.id === 'page-today') state.intro = true;
    clearTimeout(playEnter._t);
    playEnter._t = setTimeout(function () { page.classList.remove('enter'); }, 2400);
  }

  function fmtCount(v, fmt) {
    if (fmt === 'money') return money(Math.round(v));
    if (fmt === 'wan') return v ? (v / 10000).toFixed(1) + '万' : '0';
    return String(Math.round(v));
  }

  function countUp(scope) {
    $$('[data-count]').forEach(function (el) {
      var end = +el.getAttribute('data-count');
      var fmt = el.getAttribute('data-fmt');
      if (!scope || !scope.contains(el)) { el.textContent = fmtCount(end, fmt); return; }
      var t0 = performance.now() + 220;
      el.textContent = fmtCount(0, fmt);
      function tick(now) {
        var p = Math.max(0, Math.min(1, (now - t0) / 800));
        el.textContent = fmtCount(end * (1 - Math.pow(1 - p, 3)), fmt);
        if (p < 1) requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    });
  }

  function snapTo(index) {
    var n = D.todos.length;
    if (!n) { state.active = 0; state.rot = 0; render(); return; }
    var prev = state.active;
    state.active = ((index % n) + n) % n;
    if (prev !== state.active && !state.swapDir) state.swapDir = ((state.active - prev + n) % n) <= n / 2 ? 'l' : 'r';
    state.rot = -slotOfTodo(state.active) * slotStep();
    render();
  }

  function easeOutBack(p) {
    var c1 = 1.15, c3 = c1 + 1;
    return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2);
  }

  function animateTo(index, done) {
    var n = D.todos.length;
    if (!n) return;
    var idx = ((index % n) + n) % n;
    var ring = $('#ring');
    var step = slotStep();
    var from = state.rot;
    var diff = ((((-slotOfTodo(idx) * step) - from) % 360) + 540) % 360 - 180;
    if (!ring || Math.abs(diff) < .5) { snapTo(idx); if (done) done(); return; }
    state.spinning = true;
    var dur = 560 + Math.min(260, Math.abs(diff) * 1.4);
    if (state.active !== idx) {
      state.swapDir = diff < 0 ? 'l' : 'r';
      var fc = $('#page-today .focus');
      if (fc) {
        fc.style.setProperty('--out-delay', Math.max(0, dur - 220) + 'ms');
        fc.classList.add('swap-out-' + state.swapDir);
      }
    }
    state.active = idx;
    ring.classList.add('spin');
    $$('.tile.on', ring).forEach(function (t) { t.classList.remove('on'); });
    var t0 = performance.now();
    function tick(now) {
      var p = Math.min(1, (now - t0) / dur);
      state.rot = from + diff * easeOutBack(p);
      placeTiles(state.rot);
      if (p < 1) { requestAnimationFrame(tick); return; }
      state.spinning = false;
      snapTo(idx);
      if (done) done();
    }
    requestAnimationFrame(tick);
  }

  function bindPlatter() {
    var platter = $('#platter');
    if (!platter) return;
    var ring = $('#ring');
    var dragging = false, moved = false, last = 0, startRot = 0, downTile = null, downKnob = false;
    function ang(e) {
      var r = platter.getBoundingClientRect();
      return Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180 / Math.PI;
    }
    platter.addEventListener('pointerdown', function (e) {
      if (state.spinning) return;
      dragging = true; moved = false; last = ang(e); startRot = state.rot;
      downTile = e.target.closest('[data-tile]');
      downKnob = !!e.target.closest('#knob');
      platter.setPointerCapture(e.pointerId);
    });
    platter.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      var a = ang(e);
      var d = a - last;
      if (d > 180) d -= 360;
      if (d < -180) d += 360;
      last = a;
      state.rot += d;
      if (!moved && Math.abs(state.rot - startRot) > 6) {
        moved = true;
        ring.classList.add('spin');
      }
      if (moved) placeTiles(state.rot);
    });
    function endDrag() {
      if (!dragging) return;
      dragging = false;
      if (!moved) {
        state.rot = startRot;
        if (downKnob) {
          var knob = $('#knob');
          if (knob) knob.classList.add('press');
          setTimeout(function () {
            if (knob) knob.classList.remove('press');
            openTodo();
          }, 120);
          return;
        }
        if (!downTile) return;
        if (downTile.hasAttribute('data-more')) { openTodoList(); return; }
        var ti = +downTile.getAttribute('data-tile');
        state.peekDone = !!D.todos[ti] && D.todos[ti].done;
        animateTo(ti);
        return;
      }
      var S = slotCount();
      var slot = ((Math.round(-state.rot / slotStep()) % S) + S) % S;
      var target = todoOfSlot(slot);
      state.peekDone = !!D.todos[target] && D.todos[target].done;
      animateTo(target);
    }
    platter.addEventListener('pointerup', endDrag);
    platter.addEventListener('pointercancel', function () {
      if (!dragging) return;
      dragging = false;
      animateTo(state.active);
    });
  }

  function playIntro() {
    var platter = $('#platter');
    if (!platter) return;
    state.intro = false;
    var ring = $('#ring');
    if (ring) ring.classList.add('spin');
    var t0 = performance.now() + 120;
    function tick(now) {
      var p = Math.max(0, Math.min(1, (now - t0) / 1100));
      var e = 1 - Math.pow(1 - p, 3);
      placeTiles(state.rot + (1 - e) * -120, 30 + e * 84);
      if (p < 1) requestAnimationFrame(tick);
      else {
        placeTiles(state.rot);
        if (ring) ring.classList.remove('spin');
      }
    }
    requestAnimationFrame(tick);
  }

  function openSheet(html, cls) {
    var layer = $('#sheetLayer');
    var cur = $('.sheet:not(.out)', layer);
    if (cur && layer.classList.contains('on')) {
      cur.className = 'sheet' + (cls ? ' ' + cls : '');
      cur.innerHTML = html;
      return;
    }
    $$('.sheet', layer).forEach(function (s) { s.remove(); });
    layer.insertAdjacentHTML('beforeend', '<div class="sheet' + (cls ? ' ' + cls : '') + '">' + html + '</div>');
    layer.classList.add('on');
  }
  function closeSheet() {
    var layer = $('#sheetLayer');
    layer.classList.remove('on');
    state.sheet = null;
    var top = state.stack[state.stack.length - 1];
    annotate(top ? top.name : state.tab);
    $$('.sheet', layer).forEach(function (s) {
      s.classList.add('out');
      setTimeout(function () { if (s.parentNode && s.classList.contains('out')) s.remove(); }, 360);
    });
  }

  function currentTodo() {
    return D.todos[state.active];
  }

  function recommendStaff() {
    var pool = D.staff.filter(function (s) { return s.role === '咨询顾问'; });
    pool.sort(function (a, b) { return (a.overdue - b.overdue) || (a.load - b.load); });
    return pool[0] || D.staff[0];
  }

  function loadTone(s) {
    if (s.overdue >= 2) return 'var(--rose)';
    if (s.overdue >= 1) return 'var(--gold-2)';
    return 'var(--d-graph)';
  }

  function todoCopy(t) {
    var rec = recommendStaff();
    switch (t.type) {
      case 'urge':
        return { judge: '高意向客户超时 18 小时未回复', why: '昨晚问过恢复期，周宁今日有 2 件超时待清' };
      case 'assign':
        return { judge: '直播线索尚未分配', why: '推荐' + rec.name + '：在跟 ' + rec.load + ' 人 · 零超时，负荷最低' };
      case 'arrive':
        return { judge: '14:30 到院，接待尚未确认', why: '陈可 14:00–15:00 空闲，可直接接待' };
      case 'pay':
        return { judge: '尾款 ¥12,800 今日到期', why: '客户已在企微确认付款，待核对入账' };
      case 'follow':
        if (t.id === 't6') return { judge: '尾款已收，进入术后观察', why: '按术后流程，今日发送第 1 天关怀' };
        return { judge: '热玛吉术后第 3 天', why: '进入标准回访窗口，梁夏今日有空档' };
    }
    return { judge: t.judge || t.reason, why: t.suggest || t.action };
  }

  function openTodo() {
    var t = currentTodo();
    if (!t || t.done) {
      var next = openTodos()[0];
      if (!next) return D.todos.length ? openTodoList() : toast('今日暂无待办');
      state.peekDone = false;
      snapTo(D.todos.indexOf(next));
      t = next;
    }
    state.sheet = t.id;
    var rec = recommendStaff();
    if (!state.pickTouched) state.pickStaff = rec.id;
    var picked = staffOf(state.pickStaff);
    var pickedName = picked ? picked.name : rec.name;
    var copy = todoCopy(t);
    var who = t.customerId ? customerOf(t.customerId) : null;

    var extra = '';
    if (t.type === 'assign') {
      extra = '<div class="staff">' + D.staff.map(function (s) {
        var pct = Math.min(100, s.load * 10);
        return '<button data-staff="' + s.id + '" class="' + (state.pickStaff === s.id ? 'on' : '') + '">' + photo(s.photo) +
          '<span><span class="sname">' + s.name + (s.id === rec.id ? '<em class="rec">推荐</em>' : '') + '</span><br><small>' + s.role + ' · 在跟 ' + s.load + ' · 超时 ' + s.overdue + '</small></span>' +
          '<span class="load groove"><i class="pill3d" style="--c:' + loadTone(s) + ';width:' + pct + '%"></i></span></button>';
      }).join('') + '</div>';
    }

    var primary = t.type === 'assign' ? '分配给' + pickedName : t.action;

    openSheet(
      '<div class="todo-who">' + (who ? photo(who.photo, who.hot) : '<img class="tile-logo big" src="' + logoSrc(t.channel) + '" alt="" />') +
      '<div class="tw-main"><div class="todo-name">' + (who ? who.name : t.title) + '</div>' +
      '<div class="subline todo-proj">' + logo(t.channel) + '<span class="txt">' + t.channel + (who ? ' · ' + who.intent : '') + '</span></div></div>' +
      '<span class="todo-step num">' + (state.active + 1) + '/' + D.todos.length + '</span></div>' +
      '<div class="ai-card"><div class="ai-k">' + aiIco() + 'AI 判断</div><p class="todo-judge">' + copy.judge + '</p><p class="todo-why">' + copy.why + '</p></div>' + extra +
      '<div class="row"><button class="gold" data-act="confirmTodo">' + primary + '</button>' +
      (who ? '<button class="ghost" data-act="seeCustomer" data-id="' + t.customerId + '">档案</button>' : '') + '</div>',
      'todo-sheet'
    );
    annotate('todo');
  }

  function completeTodo(t) {
    if (!t || t.done) {
      var nx = openTodos()[0];
      if (nx) snapTo(D.todos.indexOf(nx));
      return;
    }
    var fromIndex = D.todos.indexOf(t);
    t._snap = JSON.stringify({
      customer: t.customerId ? customerOf(t.customerId) : null,
      deal: t.dealId ? dealOf(t.dealId) : null,
      staff: t.type === 'urge' || t.type === 'assign' ? D.staff : [],
      pulse: t.type === 'pay' ? D.pulse : null,
      channels: t.type === 'pay' ? D.channels : null,
      ids: D.todos.map(function (x) { return x.id; })
    });
    t.done = true;
    state.pickTouched = false;
    state.clock = (state.clock || 12) + 1;
    t.doneAt = '08:' + (state.clock < 10 ? '0' : '') + state.clock;
    var msg = '已处理';
    var picked = staffOf(state.pickStaff);
    t.doneNote = t.suggest || t.action;
    if (t.type === 'urge') {
      var c = customerOf(t.customerId);
      c.last = '院长已催办周宁，等待顾问回访';
      c.timeline.push({ t: '刚刚', e: '院长催办顾问跟进' });
      var s = staffOf(c.staffId);
      if (s && s.overdue) s.overdue -= 1;
      msg = '已催办';
    }
    if (t.type === 'assign') {
      var lead = customerOf(t.customerId);
      lead.staffId = state.pickStaff;
      lead.stage = '已加企微';
      lead.tag = '已分配';
      lead.hot = false;
      lead.alert = null;
      lead.alertNote = '';
      if (picked) picked.load += 1;
      lead.timeline.push({ t: '刚刚', e: '已分配给' + (picked ? picked.name : '顾问'), brand: '企业微信' });
      msg = '已分配给' + (picked ? picked.name : '顾问');
    }
    if (t.type === 'arrive') {
      var a = customerOf(t.customerId);
      a.stage = '待到院';
      a.tag = '已确认接待';
      a.last = '14:30 接待已确认';
      a.alertNote = '已确认 14:30';
      msg = '已确认接待';
    }
    if (t.type === 'follow') {
      var f = customerOf(t.customerId);
      f.last = '回访已安排给梁夏';
      f.timeline.push({ t: '刚刚', e: '术后第 3 天回访已安排', brand: '企业微信' });
      msg = '已安排回访';
    }
    if (t.type === 'pay') {
      confirmPay(t.dealId, true);
      msg = '已确认收款';
    }
    if (t.type === 'urge') t.doneNote = '已通知周宁 · 今日回访';
    if (t.type === 'assign') t.doneNote = msg;
    if (t.type === 'arrive') t.doneNote = '14:30 接待已确认';
    if (t.type === 'pay') t.doneNote = '尾款 ¥12,800 已入账';
    if (t.type === 'follow') t.doneNote = '已安排梁夏回访';
    var who = t.customerId ? customerOf(t.customerId) : null;
    if (who && ['urge', 'assign', 'follow'].indexOf(t.type) < 0) {
      who.last = t.doneNote;
      who.timeline.push({ t: '刚刚', e: t.doneNote, brand: t.channel });
    }
    D.notices.forEach(function (x) { if (x.todoId === t.id) x.unread = false; });
    state.justDone = t.id;
    setTimeout(function () { if (state.justDone === t.id) state.justDone = null; }, 800);
    closeSheet();
    toast(msg);
    state.peekDone = false;
    var ni = nextOpenIndex(fromIndex);
    if (ni < 0) { render(); return; }
    if (state.tab === 'today' && !state.stack.length) animateTo(ni);
    else snapTo(ni);
  }

  function undoTodo(t) {
    if (!t || !t.done || !t._snap) return;
    var snap = JSON.parse(t._snap);
    if (snap.customer) Object.assign(customerOf(snap.customer.id), snap.customer);
    if (snap.deal) {
      var sd = dealOf(snap.deal.id);
      Object.assign(sd, snap.deal);
      if (!snap.deal.paidToday) delete sd.paidToday;
    }
    if (snap.channels) snap.channels.forEach(function (ch, i) { D.channels[i].amt = ch.amt; });
    snap.staff.forEach(function (s) { Object.assign(staffOf(s.id), s); });
    if (snap.pulse) Object.assign(D.pulse, snap.pulse);
    for (var i = D.todos.length - 1; i >= 0; i--) {
      var x = D.todos[i];
      if (snap.ids.indexOf(x.id) < 0 && !x.done) D.todos.splice(i, 1);
    }
    t.done = false;
    delete t._snap; delete t.doneAt; delete t.doneNote;
    state.peekDone = false;
    toast('已撤销');
    snapTo(D.todos.indexOf(t));
  }

  function openTodoList() {
    var n = D.todos.length;
    var doneN = D.todos.filter(function (x) { return x.done; }).length;
    state.sheet = 'list';
    openSheet(
      '<div class="todo-head"><span class="ai-pill">' + aiIco() + '今日待办</span><span class="todo-step">已处理 ' + doneN + '/' + n + '</span></div>' +
      '<div class="tlist">' + D.todos.map(function (x, i) {
        return '<button class="trow' + (x.done ? ' done' : '') + (i === state.active ? ' on' : '') + '" data-pick="' + i + '">' +
          '<img class="tile-logo" src="' + logoSrc(x.channel) + '" alt="" />' +
          '<span class="tmain"><b>' + x.title + '</b><small>' + (x.done ? (x.doneAt || '') + ' · ' + (x.doneNote || '已处理') : x.reason) + '</small></span>' +
          (x.done ? '<span class="tstate"><i class="chk">' + CHECK_SVG + '</i>已处理</span>' : '<span class="ms tgo">chevron_right</span>') +
          '</button>';
      }).join('') + '</div>',
      'list-sheet'
    );
  }

  function openNotices() {
    state.sheet = 'notices';
    D.notices.forEach(function (x) { x.seen = true; });
    var bell = $('#bellBtn');
    if (bell) {
      bell.classList.remove('has');
      var b = $('.nbadge', bell);
      if (b) b.remove();
    }
    var unread = D.notices.filter(function (x) { return x.unread; }).length;
    var row = function (x) {
      var td = x.todoId ? D.todos.filter(function (t) { return t.id === x.todoId; })[0] : null;
      var handled = td && td.done;
      return '<button class="nrow' + (x.unread && !handled ? ' unread' : '') + (handled ? ' handled' : '') + '" data-notice="' + x.id + '">' + logo(x.ch, 'nlogo') +
        '<span class="nmain"><b>' + x.title + '</b><small>' + (handled ? (td.doneNote || '已处理') : x.sub) + '</small></span>' +
        '<span class="nside"><small class="num">' + x.time + '</small>' +
        (handled ? '<span class="tstate"><i class="chk">' + CHECK_SVG + '</i>已处理</span>' : (x.unread ? '<i class="udot"></i>' : '')) + '</span></button>';
    };
    var today = D.notices.filter(function (x) { return !x.old; });
    var older = D.notices.filter(function (x) { return x.old; });
    openSheet(
      '<div class="todo-head"><h2 class="nh">通知</h2>' + (unread ? '<button class="text-act" data-act="readAll">全部已读</button>' : '') + '</div>' +
      (D.notices.length
        ? (today.length ? '<div class="ngroup">今天</div>' + today.map(row).join('') : '') +
          (older.length ? '<div class="ngroup">更早</div>' + older.map(row).join('') : '')
        : '<div class="nempty">' + ms('notifications_off') + '<span>暂无通知</span></div>'),
      'notice-sheet'
    );
  }

  function confirmPay(id, fromTodo) {
    var d = dealOf(id);
    if (!d || !d.due) return;
    var amt = d.due;
    D.pulse.deal += d.due;
    D.pulse.due = Math.max(0, D.pulse.due - d.due);
    d.paid += d.due;
    d.due = 0;
    d.stage = '已成交';
    d.paidToday = true;
    d.payments = (d.payments || []).concat([{ k: '尾款', amt: amt, t: '今天 08:' + ((state.clock || 12) < 10 ? '0' : '') + (state.clock || 12), pay: d.pay }]);
    setTimeout(function () { state.justPaid = null; }, 1200);
    state.justPaid = d.id;
    D.channels.forEach(function (ch) { if (ch.name === d.pay) ch.amt += amt; });
    var c = customerOf(d.customerId);
    c.stage = '已成交';
    c.tag = '已成交';
    var payTodo = D.todos.filter(function (x) { return x.id === 't4'; })[0];
    if (payTodo) payTodo.done = true;
    var exists = D.todos.some(function (x) { return x.id === 't6'; });
    if (!exists) {
      D.todos.push({
        id: 't6', type: 'follow', channel: '企业微信', short: '回访', title: '林晚术后回访',
        reason: '尾款已收 · 进入术后观察', customerId: 'c1', action: '安排回访', done: false
      });
    }
    if (!fromTodo) {
      c.timeline.push({ t: '刚刚', e: '尾款 ' + money(amt) + ' 已入账', brand: d.pay });
      toast('收款已确认');
      render();
    }
  }

  function go(name, id) {
    closeSheet();
    if (name === 'boot') {
      startBoot();
      return;
    }
    if (name === 'today' || name === 'clients' || name === 'deals' || name === 'me') {
      state.tab = name; state.stack = []; render(); return;
    }
    if (name === 'todo') { state.tab = 'today'; state.stack = []; render(); setTimeout(openTodo, 40); return; }
    if (name === 'profile') { state.tab = 'clients'; state.stack = [{ name: 'profile', id: id || 'c1' }]; render(); return; }
    if (name === 'deal') { state.tab = 'deals'; state.stack = [{ name: 'deal', id: id || 'd1' }]; render(); return; }
    if (name === 'channels') { state.tab = 'me'; state.stack = [{ name: 'channels' }]; render(); return; }
  }

  document.addEventListener('click', function (e) {
    var tab = e.target.closest('[data-tab]');
    if (tab) { go(tab.getAttribute('data-tab')); return; }
    var goBtn = e.target.closest('[data-go]');
    if (goBtn) { go(goBtn.getAttribute('data-go')); if (window.closeSiteNav) closeSiteNav(); return; }
    var filter = e.target.closest('[data-filter]');
    if (filter) { state.filter = filter.getAttribute('data-filter'); render(); return; }
    var ds = e.target.closest('[data-dstage]');
    if (ds) { state.dealStage = ds.getAttribute('data-dstage'); render(); return; }
    var cu = e.target.closest('[data-customer]');
    if (cu) { state.stack.push({ name: 'profile', id: cu.getAttribute('data-customer') }); render(); return; }
    var de = e.target.closest('[data-deal]');
    if (de) { state.stack.push({ name: 'deal', id: de.getAttribute('data-deal') }); render(); return; }
    var st = e.target.closest('[data-staff]');
    if (st) { state.pickStaff = st.getAttribute('data-staff'); state.pickTouched = true; openTodo(); return; }
    var pk = e.target.closest('[data-pick]');
    if (pk) {
      var pi = +pk.getAttribute('data-pick');
      closeSheet();
      state.peekDone = D.todos[pi].done;
      if (state.tab === 'today' && !state.stack.length) setTimeout(function () { animateTo(pi); }, 180);
      else { state.tab = 'today'; state.stack = []; snapTo(pi); }
      return;
    }
    var nt = e.target.closest('[data-notice]');
    if (nt) {
      var nn = D.notices.filter(function (x) { return x.id === nt.getAttribute('data-notice'); })[0];
      if (nn && nn.id === LIVE.notice.id) { openLiveTodo(); return; }
      if (nn) { nn.unread = false; go(nn.go[0], nn.go[1]); }
      return;
    }
    var dc = e.target.closest('[data-demo-count]');
    if (dc) { setTodoCount(+dc.getAttribute('data-demo-count')); if (window.closeSiteNav) closeSiteNav(); return; }

    var act = e.target.closest('[data-act]');
    if (!act) return;
    var a = act.getAttribute('data-act');
    if (a === 'back') { state.stack.pop(); render(); return; }
    if (a === 'openTodo') { openTodo(); return; }
    if (a === 'nextTodo') {
      var nx = nextOpenIndex(state.active);
      state.peekDone = false;
      if (!state.spinning && nx >= 0) animateTo(nx);
      return;
    }
    if (a === 'todoList') { openTodoList(); return; }
    if (a === 'undoTodo') { undoTodo(currentTodo()); return; }
    if (a === 'todoLog') {
      var lt = currentTodo();
      if (lt && lt.customerId) { state.stack.push({ name: 'profile', id: lt.customerId }); render(); }
      else openTodoList();
      return;
    }
    if (a === 'readAll') {
      D.notices.forEach(function (x) { x.unread = false; });
      $$('.nrow.unread').forEach(function (r) { r.classList.remove('unread'); var d = $('.udot', r); if (d) d.remove(); });
      act.remove();
      return;
    }
    if (a === 'banner') { hideBanner(); openLiveTodo(); return; }
    if (a === 'confirmTodo') { completeTodo(currentTodo()); return; }
    if (a === 'seeCustomer') { closeSheet(); state.stack.push({ name: 'profile', id: act.getAttribute('data-id') }); render(); return; }
    if (a === 'clearSearch') {
      state.query = '';
      var si = $('#clientSearch');
      if (si) si.value = '';
      applySearch();
      return;
    }
    if (a === 'doTodo') { state.active = +act.getAttribute('data-idx'); state.peekDone = false; openTodo(); return; }
    if (a === 'undoAt') { undoTodo(D.todos[+act.getAttribute('data-idx')]); return; }
    if (a === 'pay') { confirmPay(act.getAttribute('data-id')); return; }
    if (a === 'qa') { quickAction(act.getAttribute('data-k'), act.getAttribute('data-id')); return; }
    if (a === 'slot') {
      $$('.slots button').forEach(function (b) { b.classList.toggle('on', b === act); });
      state.slot = act.getAttribute('data-v');
      return;
    }
    if (a === 'book') { confirmBook(act.getAttribute('data-id')); return; }
    if (a === 'reauth') { reauth(act.getAttribute('data-ch')); return; }
    if (a === 'bell') openNotices();
  });

  function quickAction(k, id) {
    var c = customerOf(id);
    if (k === 'msg') { toast('已打开与' + c.name + '的企微会话'); return; }
    if (k === 'call') { toast('正在呼叫' + c.name); return; }
    var slots = ['今天 16:00', '明天 10:30', '周六 14:00'];
    state.slot = slots[0];
    openSheet(
      '<div class="todo-who">' + photo(c.photo, c.hot) + '<div class="tw-main"><div class="todo-name">预约 ' + c.name + '</div>' +
      '<div class="subline todo-proj"><span class="txt">' + c.intent + ' · 面诊 30 分钟</span></div></div></div>' +
      '<div class="ck">可约时段</div><div class="slots">' + slots.map(function (s, i) {
        return '<button class="' + (i ? '' : 'on') + '" data-act="slot" data-v="' + s + '">' + s + '</button>';
      }).join('') + '</div>' +
      '<div class="row"><button class="gold" data-act="book" data-id="' + c.id + '">确认预约</button></div>'
    );
  }

  function confirmBook(id) {
    var c = customerOf(id);
    c.timeline.push({ t: '刚刚', e: '已预约 ' + state.slot + ' 到院面诊', brand: '企业微信' });
    c.last = '已预约 ' + state.slot + ' 到院面诊';
    closeSheet();
    toast('已预约 ' + state.slot);
    render();
  }

  function reauth(name) {
    state.reauth = name;
    render();
    setTimeout(function () {
      D.channels.forEach(function (ch) { if (ch.name === name) { ch.expired = false; ch.on = true; } });
      D.notices.forEach(function (x) { if (x.id === 'n6') x.unread = false; });
      state.reauth = null;
      state.reauthDone = name;
      toast(name + '已重新连接');
      render();
      setTimeout(function () { state.reauthDone = null; }, 1200);
    }, 1200);
  }

  function setTodoCount(k) {
    clearTimeout(state.liveTimer);
    state.liveFired = true;
    D.todos.length = 0;
    D.todoPool.slice(0, k).forEach(function (t) { D.todos.push(Object.assign({}, t, { done: false })); });
    state.active = 0; state.rot = 0; state.peekDone = false;
    state.tab = 'today'; state.stack = []; state.lastKey = null;
    if (state.visited) delete state.visited['tab:today'];
    closeSheet();
    render();
    $$('#siteNav [data-demo-count]').forEach(function (b) { b.classList.toggle('on', +b.getAttribute('data-demo-count') === k); });
  }

  var LIVE = {
    notice: { id: 'n0', ch: '抖音', title: '许知夏 · 新线索', sub: '直播间咨询水光针', time: '刚刚', unread: true, go: ['today'], todoId: 't14' },
    todo: { id: 't14', type: 'lead', channel: '抖音', short: '新线索', title: '直播新线索待分配', reason: '许知夏 · 直播间咨询水光针', action: '分配咨询师', judge: '刚进线，咨询水光针', suggest: '分配给陈可' }
  };

  function scheduleLive() {
    clearTimeout(state.liveTimer);
    if (state.liveFired) return;
    state.liveTimer = setTimeout(fireLive, 6000);
  }

  function fireLive() {
    if (state.liveFired) return;
    if (state.spinning || $('.sheet:not(.out)')) { state.liveTimer = setTimeout(fireLive, 1500); return; }
    state.liveFired = true;
    D.notices.unshift(Object.assign({}, LIVE.notice));
    var prev = {};
    $$('#ring .tile').forEach(function (el) { prev[el.getAttribute('data-id')] = el.style.transform; });
    D.todos.push(Object.assign({ done: false }, LIVE.todo));
    var onToday = state.tab === 'today' && !state.stack.length;
    render();
    if (onToday) {
      $$('#ring .tile').forEach(function (el) {
        var id = el.getAttribute('data-id');
        if (prev[id]) {
          var to = el.style.transform;
          el.style.transition = 'none';
          el.style.transform = prev[id];
          void el.offsetWidth;
          el.style.transition = '';
          el.style.transform = to;
        } else {
          el.classList.add('drop');
        }
      });
    }
    var bell = $('#bellBtn');
    if (bell) bell.classList.add('ring-once');
    showBanner(LIVE.notice);
  }

  function showBanner(x) {
    var el = $('#banner');
    el.innerHTML = '<button class="banner-in" data-act="banner">' + logo(x.ch, 'nlogo') +
      '<span class="nmain"><b>' + x.title + '</b><small>' + x.sub + '</small></span><small class="num btime">' + x.time + '</small></button>';
    el.classList.add('on');
    clearTimeout(showBanner._t);
    showBanner._t = setTimeout(hideBanner, 4200);
  }
  function hideBanner() {
    var el = $('#banner');
    if (el) el.classList.remove('on');
  }
  function openLiveTodo() {
    var idx = -1;
    D.todos.forEach(function (t, i) { if (t.id === LIVE.todo.id) idx = i; });
    var n0 = D.notices.filter(function (x) { return x.id === 'n0'; })[0];
    if (n0) { n0.unread = false; n0.seen = true; }
    closeSheet();
    state.peekDone = false;
    if (idx < 0) return;
    if (state.tab === 'today' && !state.stack.length) animateTo(idx);
    else { state.tab = 'today'; state.stack = []; snapTo(idx); }
  }

  $('#sheetScrim').addEventListener('click', closeSheet);

  function applySearch() {
    var page = $('#page-clients');
    if (!page) return;
    var q = (state.query || '').trim().toLowerCase();
    var shown = 0;
    $$('.card[data-search]', page).forEach(function (c) {
      var hit = !q || c.getAttribute('data-search').indexOf(q) >= 0;
      c.style.display = hit ? '' : 'none';
      if (hit) shown++;
    });
    var box = $('.search', page);
    if (box) box.classList.toggle('has', !!q);
    var empty = $('#searchEmpty');
    if (empty) {
      empty.classList.toggle('on', !!q && !shown);
      $('#searchQ').textContent = state.query || '';
    }
    var cnt = $('#clientCount');
    if (cnt) cnt.textContent = (q ? '找到 ' + shown : shown) + ' 位客户';
  }

  document.addEventListener('input', function (e) {
    if (e.target.id !== 'clientSearch') return;
    state.query = e.target.value;
    applySearch();
  });

  function fillBootLogos() {
    var box = $('#bootLogos');
    if (!box) return;
    box.innerHTML = D.channels.map(function (ch) {
      return '<img src="' + logoSrc(ch.name) + '" alt="" />';
    }).join('');
  }

  function startBoot() {
    clearTimeout(state.bootTimer);
    document.documentElement.setAttribute('data-booting', '1');
    document.documentElement.removeAttribute('data-ready');
    fillBootLogos();
    var bar = $('#bootBar');
    var pct = $('#bootPct');
    var logos = $$('#bootLogos img');
    var t0 = performance.now();
    var dur = 2600;
    if (bar) bar.style.width = '0%';
    if (pct) pct.textContent = '0%';
    logos.forEach(function (img) { img.classList.remove('on'); });
    function tick(now) {
      if (document.documentElement.getAttribute('data-booting') !== '1') return;
      var p = Math.min(1, (now - t0) / dur);
      var e = 1 - Math.pow(1 - p, 2);
      if (bar) bar.style.width = Math.round(e * 100) + '%';
      if (pct) pct.textContent = Math.round(e * 100) + '%';
      var lit = Math.floor(e * logos.length + 0.001);
      logos.forEach(function (img, i) { img.classList.toggle('on', i < lit || p > .96); });
      if (p < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
    state.bootTimer = setTimeout(function () {
      document.documentElement.setAttribute('data-booting', '0');
      document.documentElement.setAttribute('data-ready', '1');
      state.tab = 'today';
      state.stack = [];
      state.rot = 0;
      state.active = 0;
      state.peekDone = false;
      state.lastKey = null;
      state.visited = {};
      resetLive();
      render();
      scheduleLive();
    }, dur);
  }

  function resetLive() {
    state.liveFired = false;
    hideBanner();
    for (var i = D.todos.length - 1; i >= 0; i--) if (D.todos[i].id === LIVE.todo.id) D.todos.splice(i, 1);
    for (var j = D.notices.length - 1; j >= 0; j--) if (D.notices[j].id === LIVE.notice.id) D.notices.splice(j, 1);
  }

  demoNav();
  render();
  startBoot();
})();
