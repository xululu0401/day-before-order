// 构建脚本：将 template.html + core.js + ui.js 合并为 index.html
const fs = require('fs');
const path = require('path');

function build() {
  console.log('🔨 开始构建...');

  // 读取文件
  const template = fs.readFileSync(path.join(__dirname, 'template.html'), 'utf8');
  const coreJS = fs.readFileSync(path.join(__dirname, 'core.js'), 'utf8');
  const uiJS = fs.readFileSync(path.join(__dirname, 'ui.js'), 'utf8');

  // 替换脚本占位符
  let html = template.replace(
    '// AppCore will be inserted here',
    coreJS
  );
  
  html = html.replace(
    '// AppUI will be inserted here',
    uiJS
  );

  // 写入 index.html
  fs.writeFileSync(path.join(__dirname, 'index.html'), html, 'utf8');

  const stats = fs.statSync(path.join(__dirname, 'index.html'));
  console.log(`✅ 构建完成！`);
  console.log(`📦 index.html: ${stats.size.toLocaleString()} 字节`);
}

// 执行构建
try {
  build();
  process.exit(0);
} catch (error) {
  console.error('❌ 构建失败:', error);
  process.exit(1);
}
