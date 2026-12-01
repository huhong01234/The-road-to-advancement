/**
 * riskEngine.js — 确定性风险规则引擎
 * 规则清单与 docs/需求文档.md §5.2、docs/技术文档.md §5 保持一致。
 * 纯函数：同一输入多次调用结果恒定，不依赖外部 LLM。
 */

/** 高风险信号（命中即红） */
const RED_RULES = [
  {
    id: 'charge_fee',
    name: '要求先交费',
    patterns: ['押金', '保证金', '培训费', '报名费', '建档费', '资料费', '工号费', '服装费', '设备押金', '充值卡', '垫付', '先交'],
    reason: '该岗位要求入职前缴纳费用，正规兼职不应向求职者收取任何费用。'
  },
  {
    id: 'rebate_scam',
    name: '刷单返利',
    patterns: ['刷单', '返利', '连单', '足不出户', '先充值', '充值任务', '点赞赚钱'],
    reason: '该信息包含刷单返利、先垫付类话术，符合典型刷单返利骗局特征。'
  },
  {
    id: 'high_pay',
    name: '高薪异常',
    patterns: ['月入过万', '日赚百元', '日入过千', '轻松日结', '0经验', '零经验', '高薪急招', '躺赚', '动动手指'],
    reason: '该岗位薪资表述明显偏离市场水平，多为诱饵话术。'
  },
  {
    id: 'overseas_referral',
    name: '境外/拉人头',
    patterns: ['境外', '海外高薪', '出国劳务', '发展下线', '拉人头', '带人一起赚', '上下线'],
    reason: '该信息涉及境外高薪或拉人头返利，是典型跨境/传销骗局特征。'
  },
  {
    id: 'private_deal',
    name: '私下操作',
    patterns: ['绕过平台', '加微信', '加qq', '加v信', '私信转账', '私下转账', '转账结算', '提供银行卡', '发送验证码', '提供验证码', '身份证照片'],
    reason: '该信息要求绕过平台私下转账或索取敏感信息，已脱离平台保障。'
  }
];

/** 中风险信号（命中即黄） */
const YELLOW_RULES = [
  {
    id: 'vague_info',
    name: '信息含糊',
    patterns: ['公司信息缺失', '主体不明', '待遇面议', '详情私聊', '面议', '详聊'],
    reason: '该岗位信息表述含糊，发布主体难以查证。'
  },
  {
    id: 'personal_only',
    name: '仅个人发布',
    patterns: ['仅群聊', '群聊发布', '群内发布', '个人发布', '无企业主体'],
    reason: '该信息仅通过个人或群聊渠道发布，缺少企业主体背书。'
  },
  {
    id: 'spam_template',
    name: '批量模板',
    patterns: ['名额有限', '当天上岗', '手慢无', '急招海量'],
    reason: '该岗位文案为高频模板化话术，可信度存疑。'
  },
  {
    id: 'salary_exaggerated',
    name: '薪资夸张',
    patterns: ['高薪', '时薪高达', '日入', '月入', '轻松过万', '上不封顶', '高提成'],
    reason: '该岗位薪资表述夸张，与同类岗位市场价偏离较大。'
  }
];

const RULES = [...RED_RULES, ...YELLOW_RULES];

/** 各等级的默认建议动作 */
const ADVICE = {
  red: '建议不投递，并一键举报。',
  yellow: '建议核实发布主体与薪资细节后再决定。',
  green: '可以正常投递。'
};

/** 绿色结果的固定文案 */
const GREEN_RESULT = {
  level: 'green',
  tags: ['信息完整'],
  reason: '该岗位发布主体明确，薪资和工作时间描述合理，未命中兼职诈骗特征。',
  advice: '可以正常投递。'
};

/** 归一化：去掉所有空白后做小写匹配，避免「0 经验」这类带空格变体漏判 */
function normalize(text) {
  return String(text || '').toLowerCase().replace(/\s+/g, '');
}

/**
 * 核心判定：拼接文本 → 逐规则匹配 → 红优先、其次黄、否则绿
 * @returns {{level:string, tags:string[], reason:string, advice:string}}
 */
function inspect(text) {
  const normalized = normalize(text);
  if (!normalized) {
    return { ...GREEN_RESULT, tags: [] };
  }

  const hitRed = [];
  for (const rule of RED_RULES) {
    if (rule.patterns.some((p) => normalized.includes(normalize(p)))) {
      hitRed.push(rule);
    }
  }
  if (hitRed.length > 0) {
    return {
      level: 'red',
      tags: hitRed.map((r) => r.name),
      reason: hitRed.map((r) => r.reason).join(''),
      advice: ADVICE.red
    };
  }

  const hitYellow = [];
  for (const rule of YELLOW_RULES) {
    if (rule.patterns.some((p) => normalized.includes(normalize(p)))) {
      hitYellow.push(rule);
    }
  }
  if (hitYellow.length > 0) {
    return {
      level: 'yellow',
      tags: hitYellow.map((r) => r.name),
      reason: hitYellow.map((r) => r.reason).join(''),
      advice: ADVICE.yellow
    };
  }

  return { ...GREEN_RESULT, tags: [] };
}

/** 岗位体检：标题 + 描述 + 薪资 + 发布者 拼接待检文本 */
function inspectJob(job) {
  const text = [job.title, job.description, job.salary, job.publisher].filter(Boolean).join(' ');
  return inspect(text);
}

/** 自由文本体检 */
function inspectText(text) {
  return inspect(text);
}

module.exports = { RULES, RED_RULES, YELLOW_RULES, inspect, inspectJob, inspectText };
