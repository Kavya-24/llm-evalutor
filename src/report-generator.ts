import fs from 'fs';
import type { EvaluationResult } from './types/index.js';

interface ReportOptions {
  title?: string;
  outputPath?: string;
}

export function generateHtmlReport(
  results: EvaluationResult[],
  options: ReportOptions = {}
): string {
  const {
    title = 'LLM Evaluation Report',
    outputPath = './evaluation-report.html',
  } = options;

  // Calculate statistics
  const successful = results.filter(r => r.output.successful).length;
  const failed = results.length - successful;
  const successRate = ((successful / results.length) * 100).toFixed(1);

  const totalPromptTokens = results.reduce((sum, r) => sum + r.evaluation_cost.promptTokens, 0);
  const totalOutputTokens = results.reduce((sum, r) => sum + r.evaluation_cost.outputTokens, 0);
  const totalCachedTokens = results.reduce((sum, r) => sum + r.evaluation_cost.cachedTokens, 0);
  const totalTokens = results.reduce((sum, r) => sum + r.evaluation_cost.totalTokens, 0);

  // Get unique providers and models
  const providers = [...new Set(results.map(r => r.provider_used))];
  const models = [...new Set(results.map(r => r.model_used))];

  // Get all tags
  const allTags = new Set<string>();
  results.forEach(r => {
    if (Array.isArray(r.output.tags)) {
      r.output.tags.forEach((tag: string) => allTags.add(tag));
    }
  });

  // Get all dynamic keys from output
  const dynamicKeys = new Set<string>();
  results.forEach(r => {
    Object.keys(r.output).forEach(key => {
      if (!['successful', 'failure_reasoning', 'tags'].includes(key)) {
        dynamicKeys.add(key);
      }
    });
  });
  const sortedDynamicKeys = Array.from(dynamicKeys).sort();

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title}</title>
  <style>
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }

    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      min-height: 100vh;
      padding: 20px;
    }

    .container {
      max-width: 1400px;
      margin: 0 auto;
      background: white;
      border-radius: 12px;
      box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
      overflow: hidden;
    }

    .header {
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: white;
      padding: 40px;
      text-align: center;
    }

    .header h1 {
      font-size: 32px;
      margin-bottom: 10px;
    }

    .header p {
      opacity: 0.9;
      font-size: 14px;
    }

    .content {
      padding: 40px;
    }

    .stats-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: 20px;
      margin-bottom: 40px;
    }

    .stat-card {
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: white;
      padding: 20px;
      border-radius: 8px;
      text-align: center;
    }

    .stat-card .value {
      font-size: 32px;
      font-weight: bold;
      margin: 10px 0;
    }

    .stat-card .label {
      font-size: 12px;
      opacity: 0.9;
      text-transform: uppercase;
      letter-spacing: 1px;
    }

    .stat-card.success { background: linear-gradient(135deg, #11998e 0%, #38ef7d 100%); }
    .stat-card.failed { background: linear-gradient(135deg, #eb3349 0%, #f45c43 100%); }
    .stat-card.rate { background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%); }

    .meta-info {
      background: #f8f9fa;
      padding: 20px;
      border-radius: 8px;
      margin-bottom: 40px;
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
      gap: 20px;
    }

    .meta-info-item h3 {
      font-size: 12px;
      color: #666;
      text-transform: uppercase;
      margin-bottom: 8px;
      letter-spacing: 0.5px;
    }

    .meta-info-item p {
      font-size: 14px;
      color: #333;
      word-break: break-all;
    }

    .controls {
      margin-bottom: 20px;
      display: flex;
      gap: 10px;
      flex-wrap: wrap;
    }

    .sort-btn, .filter-btn {
      padding: 10px 16px;
      border: none;
      border-radius: 6px;
      background: #667eea;
      color: white;
      cursor: pointer;
      font-size: 14px;
      transition: all 0.2s;
    }

    .sort-btn:hover, .filter-btn:hover {
      background: #764ba2;
      transform: translateY(-2px);
    }

    .sort-btn.active, .filter-btn.active {
      background: #38ef7d;
      color: #1b5e20;
      font-weight: 600;
    }

    .accordion {
      border: 1px solid #e0e0e0;
      border-radius: 8px;
      overflow: hidden;
    }

    .accordion-item {
      border-bottom: 1px solid #e0e0e0;
    }

    .accordion-item:last-child {
      border-bottom: none;
    }

    .accordion-header {
      padding: 16px;
      cursor: pointer;
      background: #f8f9fa;
      display: flex;
      justify-content: space-between;
      align-items: center;
      transition: background 0.2s;
      user-select: none;
    }

    .accordion-header:hover {
      background: #e9ecef;
    }

    .accordion-header.open {
      background: #667eea;
      color: white;
    }

    .accordion-header.success {
      border-left: 4px solid #38ef7d;
    }

    .accordion-header.failed {
      border-left: 4px solid #f5576c;
    }

    .accordion-title {
      font-weight: 600;
      flex: 1;
    }

    .accordion-meta {
      display: flex;
      gap: 12px;
      margin-left: 12px;
      font-size: 12px;
      align-items: center;
    }

    .badge {
      display: inline-block;
      padding: 4px 8px;
      border-radius: 4px;
      background: #e0e0e0;
      font-size: 11px;
      font-weight: 600;
    }

    .badge.success {
      background: #c8e6c9;
      color: #1b5e20;
    }

    .badge.failed {
      background: #ffcdd2;
      color: #b71c1c;
    }

    .accordion-body {
      padding: 20px;
      background: white;
      display: none;
    }

    .accordion-body.open {
      display: block;
    }

    .field-group {
      margin-bottom: 16px;
    }

    .field-group label {
      display: block;
      font-weight: 600;
      color: #333;
      margin-bottom: 4px;
      font-size: 12px;
      text-transform: uppercase;
      color: #666;
      letter-spacing: 0.5px;
    }

    .field-group .value {
      color: #333;
      font-size: 14px;
      word-break: break-word;
      background: #f8f9fa;
      padding: 8px;
      border-radius: 4px;
    }

    .cost-breakdown {
      background: #f8f9fa;
      padding: 12px;
      border-radius: 4px;
      font-size: 13px;
      font-family: 'Courier New', monospace;
    }

    .cost-breakdown .row {
      display: flex;
      justify-content: space-between;
      padding: 4px 0;
    }

    .tag-list {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
    }

    .tag {
      display: inline-block;
      padding: 4px 8px;
      background: #e0e0e0;
      border-radius: 4px;
      font-size: 11px;
      font-weight: 600;
    }

    .chevron {
      display: inline-block;
      transition: transform 0.2s;
      color: #666;
    }

    .accordion-header.open .chevron {
      transform: rotate(180deg);
      color: white;
    }

    .footer {
      background: #f8f9fa;
      padding: 20px;
      text-align: center;
      font-size: 12px;
      color: #666;
      border-top: 1px solid #e0e0e0;
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>${title}</h1>
      <p>Generated on ${new Date().toLocaleString()}</p>
    </div>

    <div class="content">
      <!-- Statistics -->
      <div class="stats-grid">
        <div class="stat-card">
          <div class="label">Total Evaluations</div>
          <div class="value">${results.length}</div>
        </div>
        <div class="stat-card success">
          <div class="label">Successful</div>
          <div class="value">${successful}</div>
        </div>
        <div class="stat-card failed">
          <div class="label">Failed</div>
          <div class="value">${failed}</div>
        </div>
        <div class="stat-card rate">
          <div class="label">Success Rate</div>
          <div class="value">${successRate}%</div>
        </div>
      </div>

      <!-- Meta Information -->
      <div class="meta-info">
        <div class="meta-info-item">
          <h3>Providers</h3>
          <p>${providers.join(', ')}</p>
        </div>
        <div class="meta-info-item">
          <h3>Models</h3>
          <p>${models.join(', ')}</p>
        </div>
        <div class="meta-info-item">
          <h3>Total Tokens</h3>
          <p>${totalTokens.toLocaleString()}</p>
        </div>
        <div class="meta-info-item">
          <h3>Prompt Tokens</h3>
          <p>${totalPromptTokens.toLocaleString()}</p>
        </div>
        <div class="meta-info-item">
          <h3>Output Tokens</h3>
          <p>${totalOutputTokens.toLocaleString()}</p>
        </div>
        <div class="meta-info-item">
          <h3>Cached Tokens</h3>
          <p>${totalCachedTokens.toLocaleString()}</p>
        </div>
      </div>

      <!-- Controls -->
      <div class="controls">
        <button class="sort-btn" onclick="sortByStatus()">Sort by Status</button>
        <button class="sort-btn" onclick="sortByDate()">Sort by Date</button>
        <button class="sort-btn" onclick="sortByTokens()">Sort by Tokens</button>
      </div>

      <!-- Filter Controls for Dynamic Keys -->
      ${sortedDynamicKeys.length > 0 ? `
      <div class="controls" style="border-top: 1px solid #e0e0e0; padding-top: 20px; margin-top: 20px;">
        <div style="font-weight: 600; margin-bottom: 10px; color: #333;">Filter by fields:</div>
        ${sortedDynamicKeys.map(key => `<button class="filter-btn" onclick="toggleKeyFilter('${key}')" data-key="${key}">${key}</button>`).join('')}
        <button class="filter-btn" onclick="clearKeyFilters()" style="background: #999;">Clear Filters</button>
      </div>
      ` : ''}

      <!-- Accordion Results -->
      <div class="accordion" id="accordion">
        ${results
          .map(
            (result, _index) => `
          <div class="accordion-item" data-tid="${result.thread_id}" data-successful="${result.output.successful}" data-tokens="${result.evaluation_cost.totalTokens}" data-keys="${Object.keys(result.output).filter(k => !['successful', 'failure_reasoning', 'tags'].includes(k)).join(',')}">
            <div class="accordion-header ${result.output.successful ? 'success' : 'failed'}" onclick="toggleAccordion(event)">
              <div class="accordion-title">
                <span class="badge ${result.output.successful ? 'success' : 'failed'}">
                  ${result.output.successful ? '✓ PASSED' : '✗ FAILED'}
                </span>
                <strong style="margin-left: 12px;">${result.thread_id}</strong>
              </div>
              <div class="accordion-meta">
                ${
                  result.output.tags && result.output.tags.length > 0
                    ? `<span>${result.output.tags.join(', ')}</span>`
                    : ''
                }
                <span>${result.evaluation_cost.totalTokens} tokens</span>
                <span>${new Date(result.timestamp).toLocaleString()}</span>
                <span class="chevron">▼</span>
              </div>
            </div>
            <div class="accordion-body">
              <div class="field-group">
                <label>Thread ID</label>
                <div class="value">${result.thread_id}</div>
              </div>

              <div class="field-group">
                <label>Status</label>
                <div class="value">
                  <span class="badge ${result.output.successful ? 'success' : 'failed'}">
                    ${result.output.successful ? 'Successful' : 'Failed'}
                  </span>
                </div>
              </div>

              ${
                (result.output.failure_reasoning != null)
                  ? `
              <div class="field-group">
                <label>Failure Reasoning</label>
                <div class="value">${result.output.failure_reasoning}</div>
              </div>
              `
                  : ''
              }

              ${
                result.output.tags && result.output.tags.length > 0
                  ? `
              <div class="field-group">
                <label>Tags</label>
                <div class="tag-list">
                  ${result.output.tags.map(tag => `<span class="tag">${tag}</span>`).join('')}
                </div>
              </div>
              `
                  : ''
              }

              <div class="field-group">
                <label>Model Information</label>
                <div class="value">
                  <div><strong>Provider:</strong> ${result.provider_used}</div>
                  <div><strong>Model:</strong> ${result.model_used}</div>
                </div>
              </div>

              <div class="field-group">
                <label>Token Usage</label>
                <div class="cost-breakdown">
                  <div class="row">
                    <span>Prompt Tokens:</span>
                    <strong>${result.evaluation_cost.promptTokens}</strong>
                  </div>
                  <div class="row">
                    <span>Output Tokens:</span>
                    <strong>${result.evaluation_cost.outputTokens}</strong>
                  </div>
                  <div class="row">
                    <span>Cached Tokens:</span>
                    <strong>${result.evaluation_cost.cachedTokens}</strong>
                  </div>
                  <div class="row" style="border-top: 1px solid #ddd; margin-top: 8px; padding-top: 8px;">
                    <span>Total Tokens:</span>
                    <strong>${result.evaluation_cost.totalTokens}</strong>
                  </div>
                </div>
              </div>

              <div class="field-group">
                <label>Timestamp</label>
                <div class="value">${new Date(result.timestamp).toLocaleString()}</div>
              </div>

              ${
                Object.keys(result.output).filter(
                  k => !['successful', 'failure_reasoning', 'tags'].includes(k)
                ).length > 0
                  ? `
              <div class="field-group">
                <label>Additional Output</label>
                <div class="value">
                  <pre style="overflow-x: auto; font-size: 12px;">${JSON.stringify(
                    Object.fromEntries(
                      Object.entries(result.output).filter(
                        ([k]) => !['successful', 'failure_reasoning', 'tags'].includes(k)
                      )
                    ),
                    null,
                    2
                  )}</pre>
                </div>
              </div>
              `
                  : ''
              }
            </div>
          </div>
          `
          )
          .join('')}
      </div>
    </div>

    <div class="footer">
      <p>This report was generated by LLM Evaluator</p>
    </div>
  </div>

  <script>
    function toggleAccordion(event) {
      const header = event.currentTarget;
      const body = header.nextElementSibling;
      const isOpen = body.classList.contains('open');

      // Close all others
      document.querySelectorAll('.accordion-body').forEach(b => {
        b.classList.remove('open');
        b.previousElementSibling.classList.remove('open');
      });

      // Toggle current
      if (!isOpen) {
        body.classList.add('open');
        header.classList.add('open');
      }
    }

    function sortByStatus() {
      const accordion = document.getElementById('accordion');
      const items = Array.from(accordion.querySelectorAll('.accordion-item'));

      items.sort((a, b) => {
        const aSuccess = a.dataset.successful === 'true' ? 1 : 0;
        const bSuccess = b.dataset.successful === 'true' ? 1 : 0;
        return bSuccess - aSuccess;
      });

      items.forEach(item => accordion.appendChild(item));
    }

    function sortByDate() {
      const accordion = document.getElementById('accordion');
      const items = Array.from(accordion.querySelectorAll('.accordion-item'));

      items.sort((a, b) => {
        const aTime = new Date(a.querySelector('.value').textContent);
        const bTime = new Date(b.querySelector('.value').textContent);
        return bTime - aTime;
      });

      items.forEach(item => accordion.appendChild(item));
    }

    function sortByTokens() {
      const accordion = document.getElementById('accordion');
      const items = Array.from(accordion.querySelectorAll('.accordion-item'));

      items.sort((a, b) => {
        return parseInt(b.dataset.tokens) - parseInt(a.dataset.tokens);
      });

      items.forEach(item => accordion.appendChild(item));
    }

    let activeKeyFilters = new Set();

    function toggleKeyFilter(key) {
      const btn = document.querySelector(\`[data-key="\${key}"]\`);
      if (activeKeyFilters.has(key)) {
        activeKeyFilters.delete(key);
        btn.classList.remove('active');
      } else {
        activeKeyFilters.add(key);
        btn.classList.add('active');
      }
      applyKeyFilters();
    }

    function clearKeyFilters() {
      activeKeyFilters.clear();
      document.querySelectorAll('.filter-btn[data-key]').forEach(btn => {
        btn.classList.remove('active');
      });
      applyKeyFilters();
    }

    function applyKeyFilters() {
      const items = document.querySelectorAll('.accordion-item');
      items.forEach(item => {
        if (activeKeyFilters.size === 0) {
          item.style.display = 'block';
        } else {
          const itemKeys = item.dataset.keys ? item.dataset.keys.split(',') : [];
          const hasAllFilters = Array.from(activeKeyFilters).every(key => itemKeys.includes(key));
          item.style.display = hasAllFilters ? 'block' : 'none';
        }
      });
    }
  </script>
</body>
</html>`;

  // Write to file
  fs.writeFileSync(outputPath, html);
  console.log(`✓ HTML report generated: ${outputPath}`);

  return outputPath;
}


export type { ReportOptions };
