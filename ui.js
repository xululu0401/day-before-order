// 下单前的一天 - UI层
// 负责界面渲染、交互和导出

const AppUI = {
  currentResult: null,

  /**
   * 初始化应用
   */
  init() {
    this.setupEventListeners();
    this.loadFromStorage();
    
    // 如果没有保存的数据，加载默认场景
    if (!this.currentResult) {
      this.loadDefaultScenario();
    }
  },

  /**
   * 设置事件监听器
   */
  setupEventListeners() {
    // 分析按钮
    document.getElementById('analyzeBtn')?.addEventListener('click', () => this.analyze());
    
    // 预设场景按钮
    document.getElementById('defaultScenarioBtn')?.addEventListener('click', () => this.loadDefaultScenario());
    
    // 导出按钮
    document.getElementById('exportCSV')?.addEventListener('click', () => this.exportCSV());
    document.getElementById('exportMD')?.addEventListener('click', () => this.exportMarkdown());
    document.getElementById('exportJSON')?.addEventListener('click', () => this.exportJSON());
    document.getElementById('exportPNG')?.addEventListener('click', () => this.exportPNG());
    
    // 输入变化时自动分析
    const inputs = document.querySelectorAll('input, select');
    inputs.forEach(input => {
      input.addEventListener('change', () => this.analyze());
    });
  },

  /**
   * 从表单获取输入
   */
  getInputFromForm() {
    return {
      price: parseFloat(document.getElementById('price')?.value || 0),
      income: parseFloat(document.getElementById('income')?.value || 0),
      savings: parseFloat(document.getElementById('savings')?.value || 0),
      urgency: parseInt(document.getElementById('urgency')?.value || 3),
      peerPressure: parseInt(document.getElementById('peerPressure')?.value || 3),
      hasSimilar: document.getElementById('hasSimilar')?.value === 'true',
      category: document.getElementById('category')?.value || 'other',
      itemName: document.getElementById('itemName')?.value || '此商品'
    };
  },

  /**
   * 将输入填入表单
   */
  fillForm(input) {
    document.getElementById('price').value = input.price || 0;
    document.getElementById('income').value = input.income || 0;
    document.getElementById('savings').value = input.savings || 0;
    document.getElementById('urgency').value = input.urgency || 3;
    document.getElementById('peerPressure').value = input.peerPressure || 3;
    document.getElementById('hasSimilar').value = input.hasSimilar ? 'true' : 'false';
    document.getElementById('category').value = input.category || 'other';
    document.getElementById('itemName').value = input.itemName || '';
  },

  /**
   * 加载默认场景
   */
  loadDefaultScenario() {
    const scenario = AppCore.getDefaultScenario();
    this.fillForm(scenario);
    this.analyze();
  },

  /**
   * 执行分析
   */
  analyze() {
    const input = this.getInputFromForm();
    this.currentResult = AppCore.analyze(input);
    
    this.render();
    this.saveToStorage();
  },

  /**
   * 渲染结果
   */
  render() {
    if (!this.currentResult) return;

    this.renderTimeline();
    this.renderCheckpoints();
    this.renderDecision();
    
    // 显示结果区域
    document.getElementById('resultSection')?.classList.remove('hidden');
  },

  /**
   * 渲染时间线图表
   */
  renderTimeline() {
    const { checkpoints } = this.currentResult;
    const container = document.getElementById('timelineChart');
    if (!container) return;

    // SVG尺寸
    const width = Math.min(800, container.clientWidth || 600);
    const height = 300;
    const margin = { top: 20, right: 20, bottom: 40, left: 50 };
    const chartWidth = width - margin.left - margin.right;
    const chartHeight = height - margin.top - margin.bottom;

    // 清空容器
    container.innerHTML = '';

    // 创建SVG
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('width', width);
    svg.setAttribute('height', height);
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);

    // 背景
    const bg = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    bg.setAttribute('width', width);
    bg.setAttribute('height', height);
    bg.setAttribute('fill', '#fafafa');
    svg.appendChild(bg);

    // 创建主绘图区
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    g.setAttribute('transform', `translate(${margin.left}, ${margin.top})`);
    svg.appendChild(g);

    // 刻度：X轴（小时）
    const xScale = (hour) => (hour / 24) * chartWidth;
    
    // 刻度：Y轴（欲望强度0-100）
    const yScale = (desire) => chartHeight - (desire / 100) * chartHeight;

    // 绘制网格线
    for (let i = 0; i <= 100; i += 25) {
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      line.setAttribute('x1', 0);
      line.setAttribute('y1', yScale(i));
      line.setAttribute('x2', chartWidth);
      line.setAttribute('y2', yScale(i));
      line.setAttribute('stroke', '#e0e0e0');
      line.setAttribute('stroke-width', 1);
      g.appendChild(line);
    }

    // 绘制曲线
    const pathData = checkpoints.map((cp, i) => {
      const x = xScale(cp.hour);
      const y = yScale(cp.desire);
      return i === 0 ? `M ${x} ${y}` : `L ${x} ${y}`;
    }).join(' ');

    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', pathData);
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', '#ff6b6b');
    path.setAttribute('stroke-width', 3);
    g.appendChild(path);

    // 绘制检查点
    checkpoints.forEach(cp => {
      const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      circle.setAttribute('cx', xScale(cp.hour));
      circle.setAttribute('cy', yScale(cp.desire));
      circle.setAttribute('r', 5);
      circle.setAttribute('fill', '#ff6b6b');
      circle.setAttribute('stroke', '#fff');
      circle.setAttribute('stroke-width', 2);
      g.appendChild(circle);

      // 标签
      const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      text.setAttribute('x', xScale(cp.hour));
      text.setAttribute('y', yScale(cp.desire) - 10);
      text.setAttribute('text-anchor', 'middle');
      text.setAttribute('font-size', '12');
      text.setAttribute('fill', '#666');
      text.textContent = `${cp.hour}h`;
      g.appendChild(text);
    });

    // X轴
    const xAxis = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    xAxis.setAttribute('x1', 0);
    xAxis.setAttribute('y1', chartHeight);
    xAxis.setAttribute('x2', chartWidth);
    xAxis.setAttribute('y2', chartHeight);
    xAxis.setAttribute('stroke', '#333');
    xAxis.setAttribute('stroke-width', 2);
    g.appendChild(xAxis);

    // Y轴
    const yAxis = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    yAxis.setAttribute('x1', 0);
    yAxis.setAttribute('y1', 0);
    yAxis.setAttribute('x2', 0);
    yAxis.setAttribute('y2', chartHeight);
    yAxis.setAttribute('stroke', '#333');
    yAxis.setAttribute('stroke-width', 2);
    g.appendChild(yAxis);

    // Y轴标签
    const yLabel = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    yLabel.setAttribute('x', -chartHeight / 2);
    yLabel.setAttribute('y', -35);
    yLabel.setAttribute('transform', 'rotate(-90)');
    yLabel.setAttribute('text-anchor', 'middle');
    yLabel.setAttribute('font-size', '14');
    yLabel.setAttribute('fill', '#333');
    yLabel.textContent = '欲望强度 (%)';
    g.appendChild(yLabel);

    // X轴标签
    const xLabel = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    xLabel.setAttribute('x', chartWidth / 2);
    xLabel.setAttribute('y', chartHeight + 35);
    xLabel.setAttribute('text-anchor', 'middle');
    xLabel.setAttribute('font-size', '14');
    xLabel.setAttribute('fill', '#333');
    xLabel.textContent = '时间 (小时)';
    g.appendChild(xLabel);

    container.appendChild(svg);
  },

  /**
   * 渲染检查点列表
   */
  renderCheckpoints() {
    const { checkpoints } = this.currentResult;
    const container = document.getElementById('checkpointsList');
    if (!container) return;

    container.innerHTML = checkpoints.map(cp => `
      <div class="checkpoint-card">
        <div class="checkpoint-header">
          <span class="checkpoint-emoji">${cp.emoji}</span>
          <span class="checkpoint-time">${cp.hour}小时</span>
          <h3>${cp.title}</h3>
        </div>
        <div class="checkpoint-desire">欲望强度：${cp.desire}%</div>
        <p class="checkpoint-content">${cp.content}</p>
      </div>
    `).join('');
  },

  /**
   * 渲染最终决策
   */
  renderDecision() {
    const { decision, input } = this.currentResult;
    const container = document.getElementById('decisionCard');
    if (!container) return;

    const decisionEmoji = {
      'buy': '✅',
      'wait_30': '⏸',
      'dont_buy': '❌'
    };

    const decisionText = {
      'buy': '可以买',
      'wait_30': '等30天',
      'dont_buy': '建议不买'
    };

    const decisionColor = {
      'buy': '#4caf50',
      'wait_30': '#ff9800',
      'dont_buy': '#f44336'
    };

    const coolingColor = decision.coolingScore >= 70 ? '#4caf50' : 
                         decision.coolingScore >= 40 ? '#ff9800' : '#f44336';

    container.innerHTML = `
      <div class="decision-main" style="border-color: ${decisionColor[decision.decision]}">
        <div class="decision-emoji">${decisionEmoji[decision.decision]}</div>
        <h2 class="decision-title" style="color: ${decisionColor[decision.decision]}">
          ${decisionText[decision.decision]}
        </h2>
        <p class="decision-reason">${decision.reason}</p>
      </div>

      <div class="decision-details">
        <div class="detail-item">
          <label>冷静分数</label>
          <div class="score-bar">
            <div class="score-fill" style="width: ${decision.coolingScore}%; background: ${coolingColor}"></div>
            <span class="score-text">${decision.coolingScore}/100</span>
          </div>
        </div>

        <div class="detail-item">
          <label>预算负担</label>
          <div class="score-bar">
            <div class="score-fill" style="width: ${Math.min(100, decision.budgetHealth.incomeRatio)}%; background: #2196f3"></div>
            <span class="score-text">${decision.budgetHealth.incomeRatio}% 月收入</span>
          </div>
          <small>需工作 ${decision.budgetHealth.daysOfWork} 天，健康度：${this.getBudgetHealthText(decision.budgetHealth.level)}</small>
        </div>

        <div class="detail-item">
          <label>需求真实性</label>
          <div class="score-bar">
            <div class="score-fill" style="width: ${decision.needScore}%; background: #9c27b0"></div>
            <span class="score-text">${decision.needScore}/100</span>
          </div>
        </div>

        <div class="detail-item">
          <label>购后余额</label>
          <div class="balance-text">¥${decision.budgetHealth.remainingSavings.toLocaleString()}</div>
        </div>
      </div>
    `;
  },

  /**
   * 预算健康度文本
   */
  getBudgetHealthText(level) {
    const texts = {
      'easy': '轻松承受',
      'affordable': '可承受',
      'tight': '有点吃力',
      'overbudget': '超预算'
    };
    return texts[level] || level;
  },

  /**
   * 导出CSV
   */
  exportCSV() {
    if (!this.currentResult) return;
    
    const { checkpoints } = this.currentResult;
    const csv = [
      ['时间点', '欲望强度', '检查内容', '详细说明'],
      ...checkpoints.map(cp => [
        `${cp.hour}小时`,
        `${cp.desire}%`,
        cp.title,
        cp.content.replace(/,/g, '，') // 避免逗号冲突
      ])
    ].map(row => row.join(',')).join('\n');

    this.downloadFile(csv, `购买决策-${Date.now()}.csv`, 'text/csv;charset=utf-8');
  },

  /**
   * 导出Markdown
   */
  exportMarkdown() {
    if (!this.currentResult) return;

    const { input, checkpoints, decision } = this.currentResult;
    
    const md = `# 购买决策报告

## 商品信息
- 商品：${input.itemName || '未填写'}
- 价格：¥${input.price.toLocaleString()}
- 类别：${this.getCategoryText(input.category)}

## 决策建议
${decision.decision === 'buy' ? '✅' : decision.decision === 'wait_30' ? '⏸' : '❌'} ${decision.decision === 'buy' ? '可以买' : decision.decision === 'wait_30' ? '等30天后复核' : '建议不买'}

**理由**：${decision.reason}

## 关键指标
- 冷静分数：${decision.coolingScore}/100
- 预算负担：${decision.budgetHealth.incomeRatio}% 月收入
- 需求真实性：${decision.needScore}/100
- 预算健康度：${this.getBudgetHealthText(decision.budgetHealth.level)}

## 24小时决策过程

${checkpoints.map(cp => `### ${cp.hour}小时 - ${cp.title}
- 欲望强度：${cp.desire}%
- ${cp.content}
`).join('\n')}

---
*报告生成时间：${new Date().toLocaleString('zh-CN')}*
`;

    this.downloadFile(md, `购买决策-${Date.now()}.md`, 'text/markdown;charset=utf-8');
  },

  /**
   * 导出JSON
   */
  exportJSON() {
    if (!this.currentResult) return;
    
    const json = JSON.stringify(this.currentResult, null, 2);
    this.downloadFile(json, `购买决策-${Date.now()}.json`, 'application/json;charset=utf-8');
  },

  /**
   * 导出PNG（简化版：仅提示）
   */
  exportPNG() {
    alert('PNG导出功能：建议使用截图工具保存完整结果页面');
  },

  /**
   * 类别文本
   */
  getCategoryText(category) {
    const texts = {
      'necessity': '生活必需品',
      'clothing': '衣物',
      'electronics': '电子产品',
      'luxury': '奢侈品',
      'other': '其他'
    };
    return texts[category] || category;
  },

  /**
   * 下载文件
   */
  downloadFile(content, filename, mimeType) {
    const blob = new Blob(['\ufeff' + content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  },

  /**
   * 保存到localStorage
   */
  saveToStorage() {
    if (!this.currentResult) return;
    try {
      localStorage.setItem('dayBeforeOrder_state', JSON.stringify(this.currentResult));
    } catch (e) {
      console.warn('保存失败:', e);
    }
  },

  /**
   * 从localStorage加载
   */
  loadFromStorage() {
    try {
      const saved = localStorage.getItem('dayBeforeOrder_state');
      if (saved) {
        this.currentResult = JSON.parse(saved);
        this.fillForm(this.currentResult.input);
        this.render();
      }
    } catch (e) {
      console.warn('加载失败:', e);
    }
  }
};

// 页面加载完成后初始化
if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => AppUI.init());
  } else {
    AppUI.init();
  }
}
