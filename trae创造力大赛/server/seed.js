/**
 * seed.js — 演示数据初始化
 * 23 条岗位（14 绿 / 3 黄 / 6 红，红岗覆盖 §8 全部红规则）+ 风险缓存 + 知识库 + 示例评价。
 * 幂等：清空业务表后重写，可随时重建。
 */
const { loadEnv } = require('./loadEnv');
loadEnv(); // seed 直连运行时也读取 .env

const { db } = require('./db');
const { inspectJob } = require('./riskEngine');

// created_at 按序固定生成，保证 seed 结果确定
let seq = 0;
function createdAt() {
  seq += 1;
  return new Date(Date.UTC(2026, 11, 1, 8 + seq, 0, 0)).toISOString();
}

/** @type {Array<{id,title,category,salary,location,distance,schedule,description,publisher,skills,timeSlots}>} */
const JOBS = [
  // ---- 绿色（信息完整、主体明确）----
  {
    id: 'job_001',
    title: '小学英语家教（五年级）',
    category: '家教',
    salary: '120 元/次',
    location: '校内第二教学楼',
    distance: 300,
    schedule: '周三 / 周五 16:00-18:00',
    description: '辅导小学五年级学生英语，重点讲解课本与口语练习，家长自购教材，每次课后简短反馈。',
    publisher: '星火教育',
    skills: ['英语', '教学'],
    timeSlots: ['周三16:00-18:00', '周五16:00-18:00']
  },
  {
    id: 'job_002',
    title: '初中数学一对一辅导',
    category: '家教',
    salary: '100 元/小时',
    location: '东门外书香小区',
    distance: 1200,
    schedule: '周六 09:00-11:00',
    description: '初二学生数学周末辅导，梳理章节知识点并布置练习，机构统一排课并提供讲义。',
    publisher: '学而思',
    skills: ['数学', '教学'],
    timeSlots: ['周六09:00-11:00']
  },
  {
    id: 'job_003',
    title: '高中物理陪读答疑',
    category: '家教',
    salary: '90 元/小时',
    location: '图书馆三楼自习区',
    distance: 200,
    schedule: '周日 14:00-17:00',
    description: '高三学生物理答疑，讲解错题与实验题思路，需物理系或理工科背景，试讲一次后定课。',
    publisher: '校内辅导中心',
    skills: ['物理', '教学'],
    timeSlots: ['周日14:00-17:00']
  },
  {
    id: 'job_004',
    title: '校园大使（春季招新宣传）',
    category: '校园大使',
    salary: '2000 元/月',
    location: '校内各宿舍区',
    distance: 100,
    schedule: '周一至周五 17:00-19:00',
    description: '负责企业校园品牌宣传与活动落地，物料由公司寄送，含传播数据周报，签实习证明。',
    publisher: '点亮科技',
    skills: ['沟通', '运营'],
    timeSlots: ['周一17:00-19:00', '周三17:00-19:00', '周五17:00-19:00']
  },
  {
    id: 'job_005',
    title: '食堂档口帮厨（午市）',
    category: '餐饮',
    salary: '120 元/天',
    location: '第二食堂一楼',
    distance: 250,
    schedule: '周一至周五 10:00-14:00',
    description: '午市备餐与打菜，含免费工作餐，后勤集团统一管理，月结打卡考勤。',
    publisher: '后勤饮食集团',
    skills: ['体力'],
    timeSlots: ['周一10:00-14:00', '周二10:00-14:00', '周三10:00-14:00', '周四10:00-14:00', '周五10:00-14:00']
  },
  {
    id: 'job_006',
    title: '奶茶店店员（周末）',
    category: '餐饮',
    salary: '18 元/小时',
    location: '校门口茶语小铺',
    distance: 400,
    schedule: '周六 / 周日 10:00-18:00',
    description: '周末门店饮品制作与收银，门店店长排班，岗前有标准化操作演示，周结工资。',
    publisher: '茶语小铺',
    skills: ['服务'],
    timeSlots: ['周六10:00-18:00', '周日10:00-18:00']
  },
  {
    id: 'job_007',
    title: '图书馆图书整理助理',
    category: '校园大使',
    salary: '100 元/天',
    location: '图书馆还书处',
    distance: 150,
    schedule: '周二 / 周四 15:00-18:00',
    description: '图书上架与借阅登记整理，图书馆老师带队，寒暑假可优先续用，工资月结。',
    publisher: '校图书馆',
    skills: ['整理'],
    timeSlots: ['周二15:00-18:00', '周四15:00-18:00']
  },
  {
    id: 'job_008',
    title: '考研机构宣传单页派发',
    category: '促销',
    salary: '130 元/天',
    location: '校南门广场',
    distance: 600,
    schedule: '周三 / 周六 09:00-12:00',
    description: '派发考研课程单页并登记意向名单，机构老师现场带队，按有效登记条数另有奖金。',
    publisher: '文都考研',
    skills: ['沟通'],
    timeSlots: ['周三09:00-12:00', '周六09:00-12:00']
  },
  {
    id: 'job_009',
    title: '商场促销员（周末档期）',
    category: '促销',
    salary: '150 元/天',
    location: '万达广场一层',
    distance: 3000,
    schedule: '周六 / 周日 10:00-20:00',
    description: '快消品牌周末档期促销与试吃引导，品牌督导现场管理，工资次周转账发放。',
    publisher: '汇达促销服务',
    skills: ['沟通', '销售'],
    timeSlots: ['周六10:00-20:00', '周日10:00-20:00']
  },
  {
    id: 'job_010',
    title: '线上客服（周末班）',
    category: '客服',
    salary: '20 元/小时',
    location: '远程（校内可做）',
    distance: 0,
    schedule: '周六 / 周日 09:00-18:00',
    description: '电商平台售前咨询回复，公司提供账号与话术库，带薪线上培训后上岗，周结工资。',
    publisher: '云商网络',
    skills: ['打字', '沟通'],
    timeSlots: ['周六09:00-18:00', '周日09:00-18:00']
  },
  {
    id: 'job_011',
    title: '数据标注兼职（图像分类）',
    category: '线上',
    salary: '15 元/小时',
    location: '远程（宿舍可做）',
    distance: 0,
    schedule: '工作日 19:00-22:00',
    description: 'AI 训练数据图像分类标注，公司平台派单，质检通过后按条计酬，上限每月 800 元。',
    publisher: '智数科技',
    skills: ['电脑操作'],
    timeSlots: ['周一19:00-22:00', '周三19:00-22:00', '周五19:00-22:00']
  },
  {
    id: 'job_012',
    title: '公众号排版助理',
    category: '线上',
    salary: '80 元/篇',
    location: '远程（校内可做）',
    distance: 0,
    schedule: '周四 20:00-22:00 交稿',
    description: '校园类公众号推文排版与配图，编辑提供文字稿，验收后单篇结算，长期合作优先。',
    publisher: '青藤新媒体',
    skills: ['排版', '设计'],
    timeSlots: ['周四20:00-22:00']
  },
  {
    id: 'job_013',
    title: '快递驿站分拣（晚班）',
    category: '校园大使',
    salary: '110 元/天',
    location: '校内菜鸟驿站',
    distance: 800,
    schedule: '周一至周五 18:00-21:00',
    description: '晚班包裹上架与取件引导，驿站站长统一排班，日结当面打卡，行李包裹小心搬运。',
    publisher: '菜鸟驿站',
    skills: ['体力'],
    timeSlots: ['周一18:00-21:00', '周三18:00-21:00', '周五18:00-21:00']
  },
  {
    id: 'job_014',
    title: '展会礼仪（周六全天）',
    category: '促销',
    salary: '160 元/天',
    location: '国际会展中心',
    distance: 5000,
    schedule: '周六 08:00-17:00',
    description: '展会签到引导与资料分发，礼仪公司提供统一着装，工资当日结束现场结算，包交通。',
    publisher: '雅仪会展服务',
    skills: ['礼仪'],
    timeSlots: ['周六08:00-17:00']
  },

  // ---- 黄色（存疑信号）----
  {
    id: 'job_015',
    title: '晚间作业辅导（长期）',
    category: '家教',
    salary: '80-100 元/小时',
    location: '校外西侧小区',
    distance: 1500,
    schedule: '时间灵活可商量',
    description: '小学生晚间作业辅导，家长直接对接，待遇面议，详情私聊，非机构岗位。',
    publisher: '王女士',
    skills: ['语文', '数学'],
    timeSlots: ['周一19:00-21:00', '周三19:00-21:00']
  },
  {
    id: 'job_016',
    title: '校园代理招募（数码产品）',
    category: '校园大使',
    salary: '提成制',
    location: '校内（自行安排）',
    distance: 100,
    schedule: '时间自由',
    description: '推广数码产品赚取提成，上不封顶，适合有校园人脉的同学，无需坐班。',
    publisher: '个人-张同学',
    skills: ['销售'],
    timeSlots: ['周六10:00-12:00']
  },
  {
    id: 'job_017',
    title: '兼职信息推广员',
    category: '线上',
    salary: '50 元/天',
    location: '远程（群内接单）',
    distance: 0,
    schedule: '每日 1 小时',
    description: '转发推广信息到群，名额有限，当天上岗，仅群聊发布，结算方式群内通知。',
    publisher: '未署名',
    skills: ['转发'],
    timeSlots: ['周日20:00-21:00']
  },

  // ---- 红色（诈骗样例，覆盖全部红规则）----
  {
    id: 'job_018',
    title: '高薪打字录入员急招',
    category: '线上',
    salary: '300 元/天',
    location: '远程（足不出户）',
    distance: 0,
    schedule: '时间自由',
    description: '0 经验高薪急招，打字即可，缴纳 288 元押金即可上岗，完工退还，名额有限。',
    publisher: '某某文化传媒',
    skills: ['打字'],
    timeSlots: ['周一10:00-12:00']
  },
  {
    id: 'job_019',
    title: '网购刷单兼职',
    category: '线上',
    salary: '日赚百元',
    location: '远程（手机可做）',
    distance: 0,
    schedule: '全天可做',
    description: '足不出户，日赚百元，先垫付刷单本金，完成任务连单返利，多做多得。',
    publisher: '某某电商运营',
    skills: ['手机操作'],
    timeSlots: ['周二10:00-12:00']
  },
  {
    id: 'job_020',
    title: '文字录入高薪兼职',
    category: '线上',
    salary: '月入过万',
    location: '远程（宿舍可做）',
    distance: 0,
    schedule: '时间自由',
    description: '0 经验高薪急招，动动手指轻松躺赚，月入过万不是梦，当天结算。',
    publisher: '某某数据公司',
    skills: ['打字'],
    timeSlots: ['周三14:00-16:00']
  },
  {
    id: 'job_021',
    title: '境外高薪暑期工',
    category: '线上',
    salary: '面议（高薪）',
    location: '境外园区',
    distance: 0,
    schedule: '暑期 2 个月',
    description: '高薪境外兼职，包机票住宿，带人一起赚，发展下线另有奖励，名额有限。',
    publisher: '某某劳务中介',
    skills: ['不限'],
    timeSlots: ['周六09:00-11:00']
  },
  {
    id: 'job_022',
    title: '游戏陪玩接单',
    category: '线上',
    salary: '200 元/晚',
    location: '远程（线上）',
    distance: 0,
    schedule: '每晚 20:00-24:00',
    description: '游戏陪玩，绕过平台接单，加微信转账结算，陪玩收入日结，先交 99 元入会费。',
    publisher: '个人-阿凯',
    skills: ['游戏'],
    timeSlots: ['周日20:00-22:00']
  },
  {
    id: 'job_023',
    title: '点赞评论员',
    category: '线上',
    salary: '80 元/天',
    location: '远程（手机可做）',
    distance: 0,
    schedule: '每日 1 小时',
    description: '给指定视频点赞评论，充值卡激活任务权限，完成后返利到账，邀请好友再得奖励。',
    publisher: '某某网络科技',
    skills: ['手机操作'],
    timeSlots: ['周五10:00-11:00']
  }
];

const KNOWLEDGE = [
  {
    id: 'k_01',
    category: '刷单返利',
    title: '刷单返利是最高发的兼职骗局',
    description: '以「先垫付本金、连单返利」为话术，前几单小额返利骗取信任，随后诱导大额垫付并拉黑。',
    tip: '任何让你先转账、先充值的「任务」，一律拉黑举报。'
  },
  {
    id: 'k_02',
    category: '收费陷阱',
    title: '正规兼职不会先收钱',
    description: '押金、保证金、培训费、建档费、工号费、服装费……无论名字怎么换，先收费的兼职基本是骗局。',
    tip: '记住一句话：让你先交钱的兼职，都是想赚你这笔钱。'
  },
  {
    id: 'k_03',
    category: '高薪诱饵',
    title: '「月入过万」是诱饵不是福利',
    description: '打字员、点赞员、录入员这类零门槛岗位宣称高薪，远超市场水平，目的是筛选出缺乏经验的学生。',
    tip: '零技能高薪=高风险，对照市场价判断薪资是否离谱。'
  },
  {
    id: 'k_04',
    category: '境外陷阱',
    title: '境外高薪勤工俭学要警惕',
    description: '以「境外高薪、包食宿」吸引出境，实际可能进入电诈园区，人身安全都难以保障，拉人头返利更是传销特征。',
    tip: '任何要求出境、发展下线的兼职，直接远离并举报。'
  },
  {
    id: 'k_05',
    category: '私下交易',
    title: '绕过平台=放弃所有保障',
    description: '让你加私人微信、QQ 转账结算，脱离平台留痕与保障，被骗后追责无门；索要验证码、银行卡更是危险信号。',
    tip: '验证码等于钱，任何索要验证码的都可以直接判定为骗子。'
  },
  {
    id: 'k_06',
    category: '信息核验',
    title: '三个动作核验一份兼职',
    description: '一查企业名称能否在工商系统查到；二看发布渠道是否可溯源；三比对薪资与同类岗位市场价。',
    tip: '信息含糊、主体不明的岗位，宁可不投。'
  },
  {
    id: 'k_07',
    category: '维权途径',
    title: '被骗了怎么办',
    description: '保留聊天记录、转账凭证等全部证据；第一时间拨打 110 或 96110 反诈专线；涉及招聘平台同步投诉。',
    tip: '越早报案，资金止付追回的可能性越大。'
  },
  {
    id: 'k_08',
    category: '个人信息',
    title: '兼职也要保护个人信息',
    description: '身份证照片、学生证编号、家庭住址等信息可能被转卖或用于注册网贷，提交前想清楚用途。',
    tip: '只提供岗位必需的信息，复印件注明用途。'
  }
];

const REVIEWS = [
  {
    id: 'rev_001',
    jobId: 'job_001',
    userId: 'u_seed_01',
    author: '大三学姐',
    rating: 5,
    text: '星火教育很正规，上学期带过一学期，排课准时，工资周结从没拖过。',
    createdAt: '2026-11-25T10:00:00.000Z'
  },
  {
    id: 'rev_002',
    jobId: 'job_001',
    userId: 'u_seed_02',
    author: '大二学妹',
    rating: 4,
    text: '试讲通过后上岗，家长配合度高，就是教案要提前一晚准备。',
    createdAt: '2026-11-28T14:30:00.000Z'
  },
  {
    id: 'rev_003',
    jobId: 'job_002',
    userId: 'u_seed_03',
    author: '数学系小赵',
    rating: 5,
    text: '机构统一排课还发讲义，学生基础弱也带得动，推荐。',
    createdAt: '2026-11-26T09:00:00.000Z'
  },
  {
    id: 'rev_004',
    jobId: 'job_010',
    userId: 'u_seed_04',
    author: '客服老油条',
    rating: 4,
    text: '话术库齐全，周末班不耽误上课，周结准时，就是高峰期回复量大。',
    createdAt: '2026-11-27T18:00:00.000Z'
  },
  {
    id: 'rev_005',
    jobId: 'job_005',
    userId: 'u_seed_05',
    author: '干饭人',
    rating: 4,
    text: '午市四个小时有点累但包饭，同事氛围好，月结准时到账。',
    createdAt: '2026-11-24T12:00:00.000Z'
  }
];

function seed() {
  const now = new Date().toISOString();

  const clear = db.transaction(() => {
    for (const table of [
      'inspection_logs', 'reviews', 'reports', 'favorites', 'applications',
      'messages', 'conversations', 'risk_results', 'knowledge', 'jobs', 'users'
    ]) {
      db.prepare(`DELETE FROM ${table}`).run();
    }
  });
  clear();

  const insertJob = db.prepare(`
    INSERT INTO jobs (id, title, category, salary, location, distance, schedule, description, publisher, skills_json, time_slots_json, created_at, updated_at)
    VALUES (@id, @title, @category, @salary, @location, @distance, @schedule, @description, @publisher, @skills_json, @time_slots_json, @created_at, @updated_at)
  `);
  const insertRisk = db.prepare(`
    INSERT INTO risk_results (job_id, level, tags_json, reason, advice, computed_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  const insertKnowledge = db.prepare(
    'INSERT INTO knowledge (id, category, title, description, tip) VALUES (?, ?, ?, ?, ?)'
  );
  const insertReview = db.prepare(
    'INSERT INTO reviews (id, job_id, user_id, author, rating, text, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
  );

  const stats = { green: 0, yellow: 0, red: 0 };
  for (const job of JOBS) {
    const ts = createdAt();
    insertJob.run({
      ...job,
      skills_json: JSON.stringify(job.skills),
      time_slots_json: JSON.stringify(job.timeSlots),
      created_at: ts,
      updated_at: ts
    });
    const risk = inspectJob(job);
    insertRisk.run(job.id, risk.level, JSON.stringify(risk.tags), risk.reason, risk.advice, now);
    stats[risk.level] += 1;
  }
  for (const k of KNOWLEDGE) insertKnowledge.run(k.id, k.category, k.title, k.description, k.tip);
  for (const r of REVIEWS) insertReview.run(r.id, r.jobId, r.userId, r.author, r.rating, r.text, r.createdAt);

  console.log(`[seed] 岗位 ${JOBS.length} 条（红 ${stats.red} / 黄 ${stats.yellow} / 绿 ${stats.green}）`);
  console.log(`[seed] 知识库 ${KNOWLEDGE.length} 条，示例评价 ${REVIEWS.length} 条`);
}

if (require.main === module) {
  seed();
}

module.exports = { seed, JOBS, KNOWLEDGE };
