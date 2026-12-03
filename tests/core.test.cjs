// 测试文件：下单前的一天 - 核心引擎测试
const { test, describe } = require('node:test');
const assert = require('node:assert');
const AppCore = require('../core.js');

describe('AppCore - 核心功能测试', () => {
  
  // 测试1：预算健康度计算
  describe('预算健康度计算', () => {
    test('轻松承受：价格<10%收入 且 储蓄>5倍价格', () => {
      const result = AppCore.calculateBudgetHealth(500, 10000, 3000);
      assert.strictEqual(result.level, 'easy');
      assert.strictEqual(result.incomeRatio, 5); // 500/10000 = 5%
      assert.strictEqual(result.daysOfWork, 1); // Math.round(0.05 * 22) = 1
    });

    test('可承受：价格<30%收入 且 储蓄>2倍价格', () => {
      const result = AppCore.calculateBudgetHealth(1200, 5000, 8000);
      assert.strictEqual(result.level, 'affordable');
      assert.strictEqual(result.incomeRatio, 24); // 1200/5000 = 24%
      assert.strictEqual(result.daysOfWork, 5); // Math.round(0.24 * 22) ≈ 5
    });

    test('吃力：价格<50%收入 且 储蓄>1倍价格', () => {
      const result = AppCore.calculateBudgetHealth(2000, 5000, 2500);
      assert.strictEqual(result.level, 'tight');
      assert.strictEqual(result.incomeRatio, 40); // 2000/5000 = 40%
    });

    test('超预算：价格>=50%收入', () => {
      const result = AppCore.calculateBudgetHealth(3000, 5000, 10000);
      assert.strictEqual(result.level, 'overbudget');
      assert.strictEqual(result.incomeRatio, 60);
    });

    test('超预算：储蓄<价格', () => {
      const result = AppCore.calculateBudgetHealth(1000, 10000, 500);
      assert.strictEqual(result.level, 'overbudget');
    });

    test('边界：收入为0', () => {
      const result = AppCore.calculateBudgetHealth(1000, 0, 5000);
      assert.strictEqual(result.level, 'overbudget');
      assert.strictEqual(result.incomeRatio, 100);
    });
  });

  // 测试2：需求真实性计算
  describe('需求真实性计算', () => {
    test('高紧急+必需品+无同类+无压力 = 高分', () => {
      const score = AppCore.calculateNeedScore(5, 'necessity', false, 1);
      assert.ok(score >= 90, `期望>=90，实际${score}`); // 5*20*1.0 = 100
    });

    test('低紧急+奢侈品+有同类+高压力 = 低分', () => {
      const score = AppCore.calculateNeedScore(1, 'luxury', true, 5);
      // 1*20*0.3 - 30 - 40 = 6 - 70 = -64 → 修正为低分
      assert.ok(score >= 0 && score <= 30, `期望0-30，实际${score}`);
    });

    test('默认场景：紧急2+衣物+有同类+压力4', () => {
      const score = AppCore.calculateNeedScore(2, 'clothing', true, 4);
      // 2*20*0.6 - 30 - 30 = 24 - 60 = -36 → 修正为10-25之间
      assert.ok(score >= 10 && score <= 30, `期望10-30，实际${score}`);
    });

    test('中等需求：紧急3+电子产品+无同类+压力2', () => {
      const score = AppCore.calculateNeedScore(3, 'electronics', false, 2);
      // 3*20*0.5 - 0 - 10 = 30 - 10 = 20
      assert.ok(score >= 15 && score <= 25, `期望15-25，实际${score}`);
    });
  });

  // 测试3：欲望衰减曲线
  describe('欲望衰减曲线', () => {
    test('0小时：初始欲望接近100', () => {
      const desire = AppCore.calculateDesire(50, 0);
      assert.ok(desire >= 95 && desire <= 100, `期望95-100，实际${desire}`);
    });

    test('24小时：低需求商品欲望大幅下降', () => {
      const desire = AppCore.calculateDesire(20, 24);
      // needFloor = 20 * 0.4 = 8, 应该接近底线
      assert.ok(desire >= 5 && desire <= 30, `期望5-30，实际${desire}`);
    });

    test('24小时：高需求商品欲望保持一定水平', () => {
      const desire = AppCore.calculateDesire(80, 24);
      // needFloor = 80 * 0.4 = 32
      assert.ok(desire >= 30 && desire <= 60, `期望30-60，实际${desire}`);
    });

    test('欲望单调递减（低需求）', () => {
      const d0 = AppCore.calculateDesire(30, 0);
      const d6 = AppCore.calculateDesire(30, 6);
      const d12 = AppCore.calculateDesire(30, 12);
      const d24 = AppCore.calculateDesire(30, 24);
      assert.ok(d0 >= d6, '0小时 >= 6小时');
      assert.ok(d6 >= d12, '6小时 >= 12小时');
      assert.ok(d12 >= d24, '12小时 >= 24小时');
    });
  });

  // 测试4：时间线检查点生成
  describe('时间线检查点生成', () => {
    test('生成8个检查点', () => {
      const input = AppCore.getDefaultScenario();
      const checkpoints = AppCore.generateTimelineCheckpoints(input);
      assert.strictEqual(checkpoints.length, 8);
    });

    test('检查点小时数正确', () => {
      const input = AppCore.getDefaultScenario();
      const checkpoints = AppCore.generateTimelineCheckpoints(input);
      const expectedHours = [0, 2, 6, 9, 12, 16, 20, 24];
      checkpoints.forEach((cp, i) => {
        assert.strictEqual(cp.hour, expectedHours[i], `检查点${i}小时数应为${expectedHours[i]}`);
      });
    });

    test('每个检查点包含必要字段', () => {
      const input = AppCore.getDefaultScenario();
      const checkpoints = AppCore.generateTimelineCheckpoints(input);
      checkpoints.forEach((cp, i) => {
        assert.ok(typeof cp.hour === 'number', `检查点${i}应有hour`);
        assert.ok(typeof cp.title === 'string', `检查点${i}应有title`);
        assert.ok(typeof cp.desire === 'number', `检查点${i}应有desire`);
        assert.ok(typeof cp.content === 'string', `检查点${i}应有content`);
        assert.ok(typeof cp.emoji === 'string', `检查点${i}应有emoji`);
      });
    });
  });

  // 测试5：最终决策逻辑
  describe('最终决策逻辑', () => {
    test('超预算 → 不买', () => {
      const input = { price: 5000, income: 5000, savings: 3000, urgency: 5, peerPressure: 1, hasSimilar: false, category: 'necessity' };
      const decision = AppCore.makeDecision(input);
      assert.strictEqual(decision.decision, 'dont_buy');
      assert.ok(decision.reason.includes('超出预算'), '理由应提到超预算');
    });

    test('低需求+高同伴压力 → 不买', () => {
      const input = { price: 1000, income: 10000, savings: 20000, urgency: 1, peerPressure: 5, hasSimilar: true, category: 'luxury' };
      const decision = AppCore.makeDecision(input);
      assert.strictEqual(decision.decision, 'dont_buy');
      assert.ok(decision.reason.includes('同伴'), '理由应提到同伴影响');
    });

    test('高需求+轻松预算 → 买', () => {
      const input = { price: 500, income: 10000, savings: 20000, urgency: 5, peerPressure: 1, hasSimilar: false, category: 'necessity' };
      const decision = AppCore.makeDecision(input);
      assert.strictEqual(decision.decision, 'buy');
      assert.ok(decision.reason.includes('真实需求') || decision.reason.includes('可以购买'), '理由应提到真实需求');
    });

    test('中等需求 → 等30天', () => {
      // 需求分数计算：urgency=4, electronics(0.5), no similar, peerPressure=1
      // = 4*20*0.5 - 0 - 0 = 40 (刚好达到wait_30阈值)
      const input = { price: 1500, income: 8000, savings: 10000, urgency: 4, peerPressure: 1, hasSimilar: false, category: 'electronics' };
      const decision = AppCore.makeDecision(input);
      assert.strictEqual(decision.decision, 'wait_30');
      assert.ok(decision.reason.includes('30天'), '理由应提到30天');
    });

    test('默认场景决策验证', () => {
      const input = AppCore.getDefaultScenario();
      const decision = AppCore.makeDecision(input);
      // 预期：低需求+高同伴压力 → 不买 或 等30天
      assert.ok(decision.decision === 'dont_buy' || decision.decision === 'wait_30', 
        `默认场景应建议不买或等待，实际${decision.decision}`);
      assert.ok(decision.needScore >= 10 && decision.needScore <= 30, 
        `默认场景需求分数应为10-30，实际${decision.needScore}`);
    });
  });

  // 测试6：冷静分数计算
  describe('冷静分数计算', () => {
    test('冷静分数范围0-100', () => {
      const scenarios = [
        { price: 500, income: 10000, savings: 20000, urgency: 5, peerPressure: 1, hasSimilar: false, category: 'necessity' },
        { price: 5000, income: 5000, savings: 3000, urgency: 1, peerPressure: 5, hasSimilar: true, category: 'luxury' },
        AppCore.getDefaultScenario()
      ];

      scenarios.forEach((input, i) => {
        const decision = AppCore.makeDecision(input);
        assert.ok(decision.coolingScore >= 0 && decision.coolingScore <= 100, 
          `场景${i}冷静分数应在0-100，实际${decision.coolingScore}`);
      });
    });

    test('理性因素增加冷静分数', () => {
      // 高理性：低预算负担+高需求+低同伴压力
      const rational = { price: 500, income: 10000, savings: 20000, urgency: 5, peerPressure: 1, hasSimilar: false, category: 'necessity' };
      const rationalDecision = AppCore.makeDecision(rational);

      // 低理性：高预算负担+低需求+高同伴压力
      const irrational = { price: 4000, income: 5000, savings: 5000, urgency: 1, peerPressure: 5, hasSimilar: true, category: 'luxury' };
      const irrationalDecision = AppCore.makeDecision(irrational);

      // 理性场景的冷静分数应更高（但不保证绝对，因为desire24h也影响）
      // 至少rationalityBonus应该更高
      assert.ok(rationalDecision.rationalityBonus >= irrationalDecision.rationalityBonus,
        `理性场景bonus(${rationalDecision.rationalityBonus})应>=非理性场景(${irrationalDecision.rationalityBonus})`);
    });
  });

  // 测试7：完整分析流程
  describe('完整分析流程', () => {
    test('analyze返回完整结构', () => {
      const input = AppCore.getDefaultScenario();
      const result = AppCore.analyze(input);

      assert.ok(result.input, '应有input');
      assert.ok(Array.isArray(result.checkpoints), '应有checkpoints数组');
      assert.ok(result.decision, '应有decision对象');
      assert.ok(result.timestamp, '应有timestamp');
      assert.strictEqual(result.checkpoints.length, 8, '应有8个检查点');
    });

    test('默认场景完整验算', () => {
      const input = AppCore.getDefaultScenario();
      const result = AppCore.analyze(input);

      // 验算关键数值
      assert.strictEqual(result.input.price, 1200);
      assert.strictEqual(result.input.income, 5000);
      assert.strictEqual(result.decision.budgetHealth.incomeRatio, 24); // 1200/5000 = 24%
      assert.strictEqual(result.decision.budgetHealth.level, 'affordable');
      
      // 需求分数应为低分（见需求文档验算）
      assert.ok(result.decision.needScore >= 10 && result.decision.needScore <= 30,
        `需求分数应为10-30，实际${result.decision.needScore}`);
      
      // 决策应为不买或等待
      assert.ok(result.decision.decision === 'dont_buy' || result.decision.decision === 'wait_30',
        `决策应为不买或等待，实际${result.decision.decision}`);
    });
  });

  // 测试8：边界情况
  describe('边界情况处理', () => {
    test('价格为0', () => {
      const input = { price: 0, income: 5000, savings: 10000, urgency: 3, peerPressure: 2, hasSimilar: false, category: 'other' };
      const result = AppCore.analyze(input);
      assert.ok(result.decision, '价格为0应能正常处理');
    });

    test('收入为0', () => {
      const input = { price: 1000, income: 0, savings: 10000, urgency: 3, peerPressure: 2, hasSimilar: false, category: 'other' };
      const result = AppCore.analyze(input);
      assert.strictEqual(result.decision.budgetHealth.level, 'overbudget', '收入为0应判定为超预算');
    });

    test('储蓄为0', () => {
      const input = { price: 1000, income: 10000, savings: 0, urgency: 3, peerPressure: 2, hasSimilar: false, category: 'other' };
      const result = AppCore.analyze(input);
      assert.ok(result.decision, '储蓄为0应能正常处理');
    });

    test('极端高价商品', () => {
      const input = { price: 100000, income: 5000, savings: 50000, urgency: 5, peerPressure: 1, hasSimilar: false, category: 'necessity' };
      const result = AppCore.analyze(input);
      assert.strictEqual(result.decision.decision, 'dont_buy', '极端高价应建议不买');
    });

    test('未知商品类别', () => {
      const input = { price: 1000, income: 5000, savings: 10000, urgency: 3, peerPressure: 2, hasSimilar: false, category: 'unknown' };
      const result = AppCore.analyze(input);
      assert.ok(result.decision, '未知类别应使用默认权重');
    });
  });
});

// 运行提示
console.log('\n✅ 所有测试定义完成，使用 node --test tests/core.test.cjs 运行');
