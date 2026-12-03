// 下单前的一天 - 核心引擎
// 购买决策24小时冷静期模拟器

const AppCore = {
  // 商品类别权重
  CATEGORY_WEIGHTS: {
    'necessity': 1.0,    // 生活必需品
    'clothing': 0.6,     // 衣物
    'electronics': 0.5,  // 电子产品
    'luxury': 0.3,       // 奢侈品
    'other': 0.5         // 其他
  },

  // 预算健康度阈值
  BUDGET_THRESHOLDS: {
    easy: { incomeRatio: 0.10, savingsMultiple: 5 },      // 轻松承受
    affordable: { incomeRatio: 0.30, savingsMultiple: 2 }, // 可承受
    tight: { incomeRatio: 0.50, savingsMultiple: 1 },      // 吃力
    // 超过tight即为"超预算"
  },

  /**
   * 计算预算健康度
   * @param {number} price - 商品价格
   * @param {number} income - 月可支配收入
   * @param {number} savings - 当前储蓄
   * @returns {Object} { level, incomeRatio, daysOfWork, remainingSavings }
   */
  calculateBudgetHealth(price, income, savings) {
    const incomeRatio = income > 0 ? price / income : 1;
    const savingsMultiple = price > 0 ? savings / price : 0;
    const daysOfWork = income > 0 ? Math.round((price / income) * 22) : 0; // 月工作22天
    const remainingSavings = savings - price;

    let level = 'overbudget'; // 超预算
    if (incomeRatio < this.BUDGET_THRESHOLDS.easy.incomeRatio && 
        savingsMultiple >= this.BUDGET_THRESHOLDS.easy.savingsMultiple) {
      level = 'easy';
    } else if (incomeRatio < this.BUDGET_THRESHOLDS.affordable.incomeRatio && 
               savingsMultiple >= this.BUDGET_THRESHOLDS.affordable.savingsMultiple) {
      level = 'affordable';
    } else if (incomeRatio < this.BUDGET_THRESHOLDS.tight.incomeRatio && 
               savingsMultiple >= this.BUDGET_THRESHOLDS.tight.savingsMultiple) {
      level = 'tight';
    }

    return {
      level,
      incomeRatio: Math.round(incomeRatio * 100),
      daysOfWork,
      remainingSavings,
      savingsMultiple: Math.round(savingsMultiple * 10) / 10
    };
  },

  /**
   * 计算需求真实性分数
   * @param {number} urgency - 紧急程度 (1-5)
   * @param {string} category - 商品类别
   * @param {boolean} hasSimil ar - 是否已有同类
   * @param {number} peerPressure - 同伴压力 (1-5)
   * @returns {number} 需求分数 (0-100)
   */
  calculateNeedScore(urgency, category, hasSimilar, peerPressure) {
    // 基础分：紧急程度 × 20
    let score = urgency * 20;

    // 类别权重
    const weight = this.CATEGORY_WEIGHTS[category] || 0.5;
    score = score * weight;

    // 已有同类商品惩罚
    if (hasSimilar) {
      score -= 30;
    }

    // 同伴压力惩罚
    score -= (peerPressure - 1) * 10;

    // 修正到0-100范围，但避免过于绝对的0
    if (score < 0) {
      score = Math.max(10, 20 - Math.abs(score) / 2);
    }

    return Math.max(0, Math.min(100, Math.round(score)));
  },

  /**
   * 计算欲望衰减曲线
   * @param {number} needScore - 需求真实性分数
   * @param {number} hours - 经过的小时数 (0-24)
   * @returns {number} 欲望强度 (0-100)
   */
  calculateDesire(needScore, hours) {
    // 衰减系数k：需求越低，衰减越快
    const k = 0.15 - (needScore / 100) * 0.12; // k在0.03-0.15之间

    // 欲望底线：即使时间过去，真需求保留一定欲望
    const needFloor = needScore * 0.4;

    // 指数衰减公式
    const desire = 100 * Math.exp(-k * hours) + needFloor;

    return Math.max(0, Math.min(100, Math.round(desire)));
  },

  /**
   * 生成时间线检查点数据
   * @param {Object} input - 用户输入
   * @returns {Array} 8个检查点的数据
   */
  generateTimelineCheckpoints(input) {
    const { price, income, savings, urgency, peerPressure, hasSimilar, category } = input;
    
    const budgetHealth = this.calculateBudgetHealth(price, income, savings);
    const needScore = this.calculateNeedScore(urgency, category, hasSimilar, peerPressure);

    const checkpoints = [
      {
        hour: 0,
        title: '初始冲动',
        desire: this.calculateDesire(needScore, 0),
        content: '此刻非常想要！心动指数满格。',
        emoji: '😍'
      },
      {
        hour: 2,
        title: '预算现实',
        desire: this.calculateDesire(needScore, 2),
        content: `占月收入${budgetHealth.incomeRatio}%，需工作${budgetHealth.daysOfWork}天。`,
        emoji: '💰'
      },
      {
        hour: 6,
        title: '机会成本',
        desire: this.calculateDesire(needScore, 6),
        content: this._getOpportunityCostText(price),
        emoji: '🤔'
      },
      {
        hour: 9,
        title: '需求分析',
        desire: this.calculateDesire(needScore, 9),
        content: `真实需求得分：${needScore}/100。${needScore < 30 ? '主要是想要而非需要' : needScore < 60 ? '有一定需求但不紧急' : '确实有较强需求'}。`,
        emoji: '📊'
      },
      {
        hour: 12,
        title: '替代方案',
        desire: this.calculateDesire(needScore, 12),
        content: this._getAlternativeText(category),
        emoji: '🔄'
      },
      {
        hour: 16,
        title: '30天测试',
        desire: this.calculateDesire(needScore, 16),
        content: `30天后仍想要的概率：${this._get30DayProbability(needScore)}%。`,
        emoji: '⏳'
      },
      {
        hour: 20,
        title: '购后模拟',
        desire: this.calculateDesire(needScore, 20),
        content: this._getPostPurchaseFeeling(needScore, budgetHealth.level),
        emoji: '💭'
      },
      {
        hour: 24,
        title: '最终裁决',
        desire: this.calculateDesire(needScore, 24),
        content: '冷静期结束，是时候做决定了。',
        emoji: '✅'
      }
    ];

    return checkpoints;
  },

  /**
   * 生成机会成本文本
   */
  _getOpportunityCostText(price) {
    const examples = [
      { item: '顿外卖', unit: 60 },
      { item: '杯奶茶', unit: 10 },
      { item: '张电影票', unit: 30 },
      { item: '本书', unit: 20 },
      { item: '个月健身卡', unit: 600 }
    ];

    const suitable = examples.filter(e => price / e.unit >= 2 && price / e.unit <= 200);
    const chosen = suitable.length > 0 ? suitable[0] : examples[1];
    const count = Math.round(price / chosen.unit);

    return `这笔钱可以买${count}${chosen.item}，或者存下来${Math.round(price / 100)}个月的零花钱。`;
  },

  /**
   * 生成替代方案文本
   */
  _getAlternativeText(category) {
    const alternatives = {
      'clothing': '考虑：二手平台、租赁服务、或等打折季',
      'electronics': '考虑：官翻机、上一代产品、或租赁试用',
      'luxury': '考虑：轻奢替代品、或拼单分摊',
      'necessity': '考虑：超市促销、批量购买、或寻找平价品牌',
      'other': '考虑：二手市场、租赁服务、或等促销活动'
    };

    return alternatives[category] || alternatives['other'];
  },

  /**
   * 计算30天后仍想要的概率
   */
  _get30DayProbability(needScore) {
    // 高需求商品30天后仍想要的概率高
    return Math.max(10, Math.min(95, needScore - 10 + Math.round(Math.random() * 10)));
  },

  /**
   * 生成购后感受预测
   */
  _getPostPurchaseFeeling(needScore, budgetLevel) {
    if (budgetLevel === 'overbudget') {
      return '预期购后会因经济压力感到后悔。';
    }
    if (needScore < 30) {
      return '预期购后满意度较低，可能会觉得"没必要买"。';
    }
    if (needScore < 60) {
      return '预期购后满意度中等，偶尔会想"是否值得"。';
    }
    return '预期购后满意度较高，能满足真实需求。';
  },

  /**
   * 生成最终决策建议
   * @param {Object} input - 用户输入
   * @returns {Object} { decision, reason, coolingScore, rationalityBonus }
   */
  makeDecision(input) {
    const { price, income, savings, urgency, peerPressure, hasSimilar, category } = input;
    
    const budgetHealth = this.calculateBudgetHealth(price, income, savings);
    const needScore = this.calculateNeedScore(urgency, category, hasSimilar, peerPressure);
    const desire24h = this.calculateDesire(needScore, 24);

    let decision = 'dont_buy'; // 默认：不买
    let reason = '';

    // 决策逻辑
    if (budgetHealth.level === 'overbudget') {
      decision = 'dont_buy';
      reason = '超出预算承受能力，建议放弃或等收入增加后再考虑。';
    } else if (needScore < 30 && peerPressure >= 4) {
      decision = 'dont_buy';
      reason = '主要受同伴影响，非真实需求，建议不买。';
    } else if (needScore >= 70 && (budgetHealth.level === 'easy' || budgetHealth.level === 'affordable')) {
      decision = 'buy';
      reason = '真实需求明确且预算允许，可以购买。';
    } else if (needScore >= 40) {
      decision = 'wait_30';
      reason = '需求存在但不紧急，建议加入心愿单，30天后复核。';
    } else {
      decision = 'dont_buy';
      reason = '需求不足以支撑购买，建议放弃或寻找替代方案。';
    }

    // 计算冷静分数
    let rationalityBonus = 0;
    if (budgetHealth.incomeRatio < 10) rationalityBonus += 10;
    if (needScore > 60) rationalityBonus += 10;
    if (peerPressure <= 2) rationalityBonus += 10;

    const coolingScore = Math.max(0, Math.min(100, 100 - desire24h + rationalityBonus));

    return {
      decision,
      reason,
      coolingScore,
      rationalityBonus,
      budgetHealth,
      needScore,
      desire24h
    };
  },

  /**
   * 生成完整分析结果
   * @param {Object} input - 用户输入
   * @returns {Object} 完整结果对象
   */
  analyze(input) {
    const checkpoints = this.generateTimelineCheckpoints(input);
    const decision = this.makeDecision(input);
    
    return {
      input,
      checkpoints,
      decision,
      timestamp: new Date().toISOString()
    };
  },

  /**
   * 生成默认示例场景
   */
  getDefaultScenario() {
    return {
      price: 1200,
      income: 5000,
      savings: 8000,
      urgency: 2,
      peerPressure: 4,
      hasSimilar: true,
      category: 'clothing',
      itemName: '一双运动鞋'
    };
  }
};

// Node.js 环境导出
if (typeof module !== 'undefined' && module.exports) {
  module.exports = AppCore;
}

// 浏览器环境全局导出
if (typeof window !== 'undefined') {
  window.AppCore = AppCore;
}
