/**
 * Source Code Churn and Productivity Analyzer
 * Frontend Shared Script & API Controllers
 */

// Global Chart instances storage to properly destroy and recreate when needed
const chartInstances = {};

// Helper: Show custom toast notification
function showToast(message, type = 'success') {
  let container = document.getElementById('toastContainer');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toastContainer';
    container.className = 'toast-container-custom';
    document.body.appendChild(container);
  }

  const toast = document.createElement('div');
  toast.className = 'toast-custom';
  
  const icon = type === 'success' ? 'fa-check-circle' : 'fa-exclamation-circle';
  const color = type === 'success' ? '#10b981' : '#ef4444';
  
  toast.style.borderLeftColor = color;
  toast.innerHTML = `
    <i class="fas ${icon}" style="color: ${color}; font-size: 1.2rem;"></i>
    <div>
      <div style="font-weight: 600; font-size: 0.9rem;">${type === 'success' ? 'Success' : 'Notice'}</div>
      <div style="font-size: 0.8rem; color: #9ca3af;">${message}</div>
    </div>
  `;

  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(100%)';
    toast.style.transition = 'all 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, 3500);
}

// Helper: Number formatter
function formatNum(num) {
  return Number(num || 0).toLocaleString();
}

// Helper: Mobile sidebar toggle
function initSidebar() {
  const toggleBtn = document.getElementById('sidebarToggle');
  const sidebar = document.getElementById('sidebar');
  if (toggleBtn && sidebar) {
    toggleBtn.addEventListener('click', () => {
      sidebar.classList.toggle('mobile-open');
    });
  }

  // Highlight active page
  const currentPath = window.location.pathname.split('/').pop() || 'index.html';
  document.querySelectorAll('.sidebar-nav .nav-link').forEach(link => {
    const href = link.getAttribute('href');
    if (href === currentPath || (currentPath === '' && href === 'index.html')) {
      link.classList.add('active');
    } else {
      link.classList.remove('active');
    }
  });
}

// Global modal: Setup "Add Commit" modal handler
function setupCommitModal(onSuccessCallback) {
  const form = document.getElementById('addCommitForm');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const submitBtn = form.querySelector('button[type="submit"]');
    const originalText = submitBtn.innerHTML;
    submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin me-1"></i> Saving...';
    submitBtn.disabled = true;

    const payload = {
      developer: document.getElementById('commitDev').value,
      message: document.getElementById('commitMsg').value,
      linesAdded: parseInt(document.getElementById('commitAdded').value, 10) || 0,
      linesModified: parseInt(document.getElementById('commitModified').value, 10) || 0,
      linesDeleted: parseInt(document.getElementById('commitDeleted').value, 10) || 0,
      filesChanged: document.getElementById('commitFiles').value.split(',').map(f => f.trim()).filter(Boolean)
    };

    try {
      const res = await fetch('/api/commits', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!res.ok) throw new Error('Failed to record commit');

      const data = await res.json();
      showToast(data.message || 'Commit recorded successfully!', 'success');

      // Reset form & close modal
      form.reset();
      const modalEl = document.getElementById('addCommitModal');
      if (modalEl && window.bootstrap) {
        const modal = bootstrap.Modal.getInstance(modalEl);
        if (modal) modal.hide();
      }

      if (typeof onSuccessCallback === 'function') {
        onSuccessCallback();
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      submitBtn.innerHTML = originalText;
      submitBtn.disabled = false;
    }
  });
}

// ==========================================================
// 1. DASHBOARD PAGE LOGIC
// ==========================================================
async function initDashboard() {
  try {
    const res = await fetch('/api/dashboard');
    if (!res.ok) throw new Error('Failed to load dashboard data');
    const data = await res.json();

    // Populate Metric Cards
    document.getElementById('metricTotalCommits').textContent = formatNum(data.metrics.totalCommits);
    document.getElementById('metricLinesAdded').textContent = '+' + formatNum(data.metrics.totalLinesAdded);
    document.getElementById('metricLinesModified').textContent = '~' + formatNum(data.metrics.totalLinesModified);
    document.getElementById('metricLinesDeleted').textContent = '-' + formatNum(data.metrics.totalLinesDeleted);
    document.getElementById('metricTotalChurn').textContent = formatNum(data.metrics.totalCodeChurn);
    document.getElementById('metricActiveDevs').textContent = formatNum(data.metrics.activeDevelopers);
    
    // Additional quick metrics
    if (document.getElementById('metricAvgChurn')) {
      document.getElementById('metricAvgChurn').textContent = formatNum(data.metrics.avgChurnPerCommit);
    }
    if (document.getElementById('metricHighChurnFiles')) {
      document.getElementById('metricHighChurnFiles').textContent = formatNum(data.metrics.highChurnFilesCount);
    }

    // Render Charts with Chart.js
    renderDashboardCharts(data);

    // Render Recent Commits Table
    renderRecentCommitsTable(data.recentCommits);

    // Render Hotspot Files
    renderHotspotFiles(data.highChurnFiles);

  } catch (err) {
    console.error(err);
    showToast('Failed to load dashboard metrics: ' + err.message, 'error');
  }
}

function renderDashboardCharts(data) {
  // Chart Global Defaults for Dark Mode
  Chart.defaults.color = '#9ca3af';
  Chart.defaults.font.family = "'Inter', sans-serif";
  Chart.defaults.borderColor = 'rgba(255, 255, 255, 0.06)';

  // 1. Code Churn Over Time (Area Line Chart)
  const churnCtx = document.getElementById('churnTimeChart')?.getContext('2d');
  if (churnCtx) {
    if (chartInstances.churnTime) chartInstances.churnTime.destroy();

    const gradient = churnCtx.createLinearGradient(0, 0, 0, 300);
    gradient.addColorStop(0, 'rgba(168, 85, 247, 0.35)');
    gradient.addColorStop(1, 'rgba(168, 85, 247, 0.0)');

    chartInstances.churnTime = new Chart(churnCtx, {
      type: 'line',
      data: {
        labels: data.charts.timeline.labels,
        datasets: [{
          label: 'Total Code Churn',
          data: data.charts.timeline.churn,
          borderColor: '#a855f7',
          backgroundColor: gradient,
          borderWidth: 3,
          fill: true,
          tension: 0.4,
          pointBackgroundColor: '#a855f7',
          pointBorderColor: '#fff',
          pointBorderWidth: 2,
          pointRadius: 4,
          pointHoverRadius: 6
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#1f2937',
            titleColor: '#fff',
            bodyColor: '#c084fc',
            padding: 12,
            borderColor: 'rgba(168, 85, 247, 0.3)',
            borderWidth: 1,
            callbacks: {
              label: (ctx) => ` Code Churn: ${formatNum(ctx.parsed.y)} lines`
            }
          }
        },
        scales: {
          y: {
            beginAtZero: true,
            grid: { color: 'rgba(255, 255, 255, 0.05)' }
          },
          x: {
            grid: { display: false }
          }
        }
      }
    });
  }

  // 2. Commit Activity Chart (Bar Chart)
  const commitCtx = document.getElementById('commitActivityChart')?.getContext('2d');
  if (commitCtx) {
    if (chartInstances.commitActivity) chartInstances.commitActivity.destroy();

    chartInstances.commitActivity = new Chart(commitCtx, {
      type: 'bar',
      data: {
        labels: data.charts.timeline.labels,
        datasets: [{
          label: 'Number of Commits',
          data: data.charts.timeline.commits,
          backgroundColor: 'rgba(99, 102, 241, 0.75)',
          hoverBackgroundColor: '#6366f1',
          borderRadius: 6,
          borderSkipped: false
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#1f2937',
            padding: 12,
            borderColor: 'rgba(99, 102, 241, 0.3)',
            borderWidth: 1
          }
        },
        scales: {
          y: {
            beginAtZero: true,
            ticks: { stepSize: 1 },
            grid: { color: 'rgba(255, 255, 255, 0.05)' }
          },
          x: {
            grid: { display: false }
          }
        }
      }
    });
  }

  // 3. Developer Contributions (Donut Chart)
  const devCtx = document.getElementById('developerChart')?.getContext('2d');
  if (devCtx) {
    if (chartInstances.developer) chartInstances.developer.destroy();

    chartInstances.developer = new Chart(devCtx, {
      type: 'doughnut',
      data: {
        labels: data.charts.developerContributions.labels,
        datasets: [{
          data: data.charts.developerContributions.churn,
          backgroundColor: data.charts.developerContributions.colors,
          borderWidth: 2,
          borderColor: '#131b2e',
          hoverOffset: 6
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '70%',
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              boxWidth: 12,
              padding: 14,
              color: '#9ca3af'
            }
          },
          tooltip: {
            backgroundColor: '#1f2937',
            padding: 12,
            callbacks: {
              label: (ctx) => ` ${ctx.label}: ${formatNum(ctx.parsed)} lines (${((ctx.parsed / data.metrics.totalCodeChurn) * 100).toFixed(1)}%)`
            }
          }
        }
      }
    });
  }

  // 4. Added vs Modified vs Deleted Lines (Grouped Bar Chart)
  const breakdownCtx = document.getElementById('codeBreakdownChart')?.getContext('2d');
  if (breakdownCtx) {
    if (chartInstances.codeBreakdown) chartInstances.codeBreakdown.destroy();

    chartInstances.codeBreakdown = new Chart(breakdownCtx, {
      type: 'bar',
      data: {
        labels: data.charts.timeline.labels.slice(-6), // Last 6 recorded dates for clean visual
        datasets: [
          {
            label: 'Added Lines (+)',
            data: data.charts.timeline.added.slice(-6),
            backgroundColor: '#10b981',
            borderRadius: 4
          },
          {
            label: 'Modified Lines (~)',
            data: data.charts.timeline.modified.slice(-6),
            backgroundColor: '#f59e0b',
            borderRadius: 4
          },
          {
            label: 'Deleted Lines (-)',
            data: data.charts.timeline.deleted.slice(-6),
            backgroundColor: '#ef4444',
            borderRadius: 4
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'top',
            labels: {
              boxWidth: 12,
              padding: 12,
              color: '#9ca3af'
            }
          },
          tooltip: {
            backgroundColor: '#1f2937',
            padding: 12
          }
        },
        scales: {
          y: {
            beginAtZero: true,
            grid: { color: 'rgba(255, 255, 255, 0.05)' }
          },
          x: {
            grid: { display: false }
          }
        }
      }
    });
  }
}

function renderRecentCommitsTable(commits) {
  const tbody = document.getElementById('recentCommitsTableBody');
  if (!tbody) return;

  if (!commits || commits.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5" class="text-center py-4 text-muted">No recent commits found.</td></tr>`;
    return;
  }

  tbody.innerHTML = commits.map(c => `
    <tr>
      <td><span class="commit-hash">${c.id}</span></td>
      <td>
        <div class="d-flex align-items-center gap-2">
          <div class="dev-avatar" style="background: #6366f1;">${c.developer.substring(0, 2).toUpperCase()}</div>
          <span style="font-weight: 500;">${c.developer}</span>
        </div>
      </td>
      <td class="text-truncate" style="max-width: 250px;">${c.message}</td>
      <td>
        <div class="d-flex gap-1">
          <span class="badge-code badge-added">+${formatNum(c.linesAdded)}</span>
          <span class="badge-code badge-modified">~${formatNum(c.linesModified)}</span>
          <span class="badge-code badge-deleted">-${formatNum(c.linesDeleted)}</span>
        </div>
      </td>
      <td>
        <span class="badge-code badge-churn">${formatNum(c.totalChurn)} lines</span>
      </td>
    </tr>
  `).join('');
}

function renderHotspotFiles(files) {
  const container = document.getElementById('hotspotFilesList');
  if (!container) return;

  if (!files || files.length === 0) {
    container.innerHTML = `<div class="text-muted text-center py-3">No file data available</div>`;
    return;
  }

  container.innerHTML = files.map(f => `
    <div class="d-flex align-items-center justify-content-between p-2 mb-2 rounded" style="background: rgba(255, 255, 255, 0.02); border: 1px solid var(--border-color);">
      <div class="d-flex align-items-center gap-2 overflow-hidden">
        <i class="fas fa-file-code text-primary"></i>
        <div class="text-truncate" style="font-family: 'JetBrains Mono', monospace; font-size: 0.82rem;">${f.name}</div>
      </div>
      <div class="d-flex align-items-center gap-2 flex-shrink-0">
        <span class="badge-code badge-churn">${formatNum(f.totalChurn)} churn</span>
        ${f.totalChurn >= 500 ? '<span class="badge-code badge-high-churn"><i class="fas fa-fire"></i> Hot</span>' : ''}
      </div>
    </div>
  `).join('');
}

// ==========================================================
// 2. COMMITS PAGE LOGIC
// ==========================================================
async function initCommits() {
  const searchInput = document.getElementById('commitSearchInput');
  const devFilter = document.getElementById('devFilterSelect');

  async function loadCommits() {
    const search = searchInput ? searchInput.value.trim() : '';
    const dev = devFilter ? devFilter.value : 'all';

    let url = `/api/commits?search=${encodeURIComponent(search)}&developer=${encodeURIComponent(dev)}`;
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error('Failed to load commits');
      const data = await res.json();

      const tbody = document.getElementById('commitsTableBody');
      const countEl = document.getElementById('commitCountDisplay');
      if (countEl) countEl.textContent = `${data.total} commit${data.total === 1 ? '' : 's'} found`;

      if (!tbody) return;

      if (!data.commits || data.commits.length === 0) {
        tbody.innerHTML = `<tr><td colspan="8" class="text-center py-5 text-muted">No commits match your criteria.</td></tr>`;
        return;
      }

      tbody.innerHTML = data.commits.map(c => `
        <tr>
          <td><span class="commit-hash">${c.id}</span></td>
          <td>
            <div class="d-flex align-items-center gap-2">
              <div class="dev-avatar" style="background: #4f46e5;">${c.developer.substring(0, 2).toUpperCase()}</div>
              <div>
                <div style="font-weight: 600;">${c.developer}</div>
              </div>
            </div>
          </td>
          <td style="color: var(--text-muted); font-size: 0.82rem;">
            <div><i class="far fa-calendar-alt me-1"></i> ${c.date}</div>
            <div style="font-size: 0.75rem; color: var(--text-dim);">${c.time || ''}</div>
          </td>
          <td style="max-width: 320px;">
            <div style="font-weight: 500;">${c.message}</div>
            <div style="font-size: 0.75rem; color: var(--text-dim); font-family: 'JetBrains Mono', monospace;" class="text-truncate">
              ${c.filesChanged ? c.filesChanged.join(', ') : '1 file modified'}
            </div>
          </td>
          <td><span class="badge-code badge-added">+${formatNum(c.linesAdded)}</span></td>
          <td><span class="badge-code badge-modified">~${formatNum(c.linesModified)}</span></td>
          <td><span class="badge-code badge-deleted">-${formatNum(c.linesDeleted)}</span></td>
          <td>
            <span class="badge-code badge-churn" style="font-size: 0.85rem; padding: 0.35rem 0.65rem;">
              <i class="fas fa-sync-alt me-1"></i> ${formatNum(c.totalChurn)}
            </span>
          </td>
        </tr>
      `).join('');

    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  // Populate Developer Filter dropdown from server
  try {
    const devRes = await fetch('/api/developers');
    const devData = await devRes.json();
    if (devFilter && devData.developers) {
      devFilter.innerHTML = '<option value="all">All Developers</option>' +
        devData.developers.map(d => `<option value="${d.name}">${d.name}</option>`).join('');
    }
  } catch (e) {
    console.error('Error populating dev filter:', e);
  }

  if (searchInput) searchInput.addEventListener('input', debounce(loadCommits, 300));
  if (devFilter) devFilter.addEventListener('change', loadCommits);

  loadCommits();
  setupCommitModal(loadCommits);
}

// ==========================================================
// 3. DEVELOPERS PAGE LOGIC
// ==========================================================
async function initDevelopers() {
  try {
    const res = await fetch('/api/developers');
    if (!res.ok) throw new Error('Failed to load developer stats');
    const data = await res.json();

    const grid = document.getElementById('developerCardsGrid');
    const tbody = document.getElementById('developerTableBody');

    // Populate Leaderboard Cards
    if (grid) {
      grid.innerHTML = data.developers.map((d, index) => {
        const totalChurn = d.totalChurn || 1;
        const addPct = ((d.linesAdded / totalChurn) * 100).toFixed(0);
        const modPct = ((d.linesModified / totalChurn) * 100).toFixed(0);
        const delPct = ((d.linesDeleted / totalChurn) * 100).toFixed(0);

        return `
          <div class="col-lg-4 col-md-6 mb-4">
            <div class="glass-card h-100 position-relative">
              <div class="position-absolute" style="top: 1.25rem; right: 1.5rem; font-size: 1.5rem; font-weight: 800; color: rgba(255,255,255,0.08);">
                #${index + 1}
              </div>
              <div class="d-flex align-items-center gap-3 mb-3">
                <div class="dev-avatar-lg" style="background: ${d.avatarColor};">
                  ${d.initials}
                </div>
                <div>
                  <h4 class="m-0 font-weight-bold" style="font-size: 1.05rem;">${d.name}</h4>
                  <div style="font-size: 0.78rem; color: var(--color-cyan);">${d.role}</div>
                  <div style="font-size: 0.72rem; color: var(--text-dim);">${d.email}</div>
                </div>
              </div>

              <div class="p-3 mb-3 rounded" style="background: rgba(255,255,255,0.03); border: 1px solid var(--border-color);">
                <div class="d-flex justify-content-between mb-1">
                  <span style="font-size: 0.78rem; color: var(--text-muted);">Total Code Churn</span>
                  <span style="font-weight: 700; color: #c084fc; font-family: 'JetBrains Mono';">${formatNum(d.totalChurn)} lines</span>
                </div>
                <div class="d-flex justify-content-between mb-2">
                  <span style="font-size: 0.78rem; color: var(--text-muted);">Team Churn Share</span>
                  <span style="font-weight: 600; color: #fff;">${d.sharePercentage}%</span>
                </div>
                
                <div class="churn-progress" title="Added: ${addPct}% | Modified: ${modPct}% | Deleted: ${delPct}%">
                  <div class="churn-bar-add" style="width: ${addPct}%;"></div>
                  <div class="churn-bar-mod" style="width: ${modPct}%;"></div>
                  <div class="churn-bar-del" style="width: ${delPct}%;"></div>
                </div>
              </div>

              <div class="row g-2 text-center" style="font-size: 0.78rem;">
                <div class="col-3">
                  <div class="p-2 rounded" style="background: rgba(255,255,255,0.02);">
                    <div style="color: var(--text-dim);">Commits</div>
                    <div style="font-weight: 700; font-family: 'JetBrains Mono';">${d.commitCount}</div>
                  </div>
                </div>
                <div class="col-3">
                  <div class="p-2 rounded" style="background: var(--color-added-bg);">
                    <div style="color: var(--color-added);">Added</div>
                    <div style="font-weight: 700; font-family: 'JetBrains Mono'; color: var(--color-added);">+${formatNum(d.linesAdded)}</div>
                  </div>
                </div>
                <div class="col-3">
                  <div class="p-2 rounded" style="background: var(--color-modified-bg);">
                    <div style="color: var(--color-modified);">Modified</div>
                    <div style="font-weight: 700; font-family: 'JetBrains Mono'; color: var(--color-modified);">~${formatNum(d.linesModified)}</div>
                  </div>
                </div>
                <div class="col-3">
                  <div class="p-2 rounded" style="background: var(--color-deleted-bg);">
                    <div style="color: var(--color-deleted);">Deleted</div>
                    <div style="font-weight: 700; font-family: 'JetBrains Mono'; color: var(--color-deleted);">-${formatNum(d.linesDeleted)}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        `;
      }).join('');
    }

    // Populate Detailed Comparison Table
    if (tbody) {
      tbody.innerHTML = data.developers.map((d, i) => `
        <tr>
          <td><span class="badge" style="background: rgba(255,255,255,0.08); color: #fff;">#${i + 1}</span></td>
          <td>
            <div class="d-flex align-items-center gap-2">
              <div class="dev-avatar" style="background: ${d.avatarColor};">${d.initials}</div>
              <div>
                <div style="font-weight: 600;">${d.name}</div>
                <div style="font-size: 0.75rem; color: var(--text-dim);">${d.role}</div>
              </div>
            </div>
          </td>
          <td><span class="badge-code" style="background: rgba(99, 102, 241, 0.15); color: #818cf8;">${d.commitCount} commits</span></td>
          <td><span class="badge-code badge-added">+${formatNum(d.linesAdded)}</span></td>
          <td><span class="badge-code badge-modified">~${formatNum(d.linesModified)}</span></td>
          <td><span class="badge-code badge-deleted">-${formatNum(d.linesDeleted)}</span></td>
          <td><span class="badge-code badge-churn font-weight-bold">${formatNum(d.totalChurn)} lines</span></td>
          <td>
            <div class="d-flex align-items-center gap-2">
              <div class="progress flex-grow-1" style="height: 6px; background: rgba(255,255,255,0.08);">
                <div class="progress-bar" style="width: ${d.sharePercentage}%; background: #a855f7;"></div>
              </div>
              <span style="font-size: 0.78rem; font-weight: 600; font-family: 'JetBrains Mono';">${d.sharePercentage}%</span>
            </div>
          </td>
        </tr>
      `).join('');
    }

  } catch (err) {
    showToast(err.message, 'error');
  }
}

// ==========================================================
// 4. FILES PAGE LOGIC
// ==========================================================
async function initFiles() {
  const searchInput = document.getElementById('fileSearchInput');
  const typeFilter = document.getElementById('fileTypeFilter');

  async function loadFiles() {
    const search = searchInput ? searchInput.value.trim() : '';
    const type = typeFilter ? typeFilter.value : 'all';

    let url = `/api/files?search=${encodeURIComponent(search)}&type=${encodeURIComponent(type)}`;
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error('Failed to load files data');
      const data = await res.json();

      const tbody = document.getElementById('filesTableBody');
      const countEl = document.getElementById('fileCountDisplay');
      if (countEl) {
        countEl.textContent = `${data.totalFiles} files analyzed (${data.highChurnCount} high churn)`;
      }

      if (!tbody) return;

      if (!data.files || data.files.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" class="text-center py-5 text-muted">No files match your search criteria.</td></tr>`;
        return;
      }

      tbody.innerHTML = data.files.map(f => {
        // Icon and type badge
        let fileIcon = 'fa-file-code text-primary';
        if (f.type === 'css') fileIcon = 'fa-css3-alt text-info';
        if (f.type === 'docker') fileIcon = 'fa-docker text-primary';
        if (f.type === 'json') fileIcon = 'fa-code text-warning';
        if (f.type === 'test') fileIcon = 'fa-vial text-success';

        let churnStatus = `<span class="badge-code badge-stable"><i class="fas fa-check-circle me-1"></i> Stable</span>`;
        if (f.totalChurn >= 600) {
          churnStatus = `<span class="badge-code badge-high-churn"><i class="fas fa-fire me-1"></i> High Churn</span>`;
        } else if (f.totalChurn >= 300) {
          churnStatus = `<span class="badge-code badge-moderate"><i class="fas fa-bolt me-1"></i> Moderate</span>`;
        }

        return `
          <tr style="${f.highChurn ? 'background: rgba(239, 68, 68, 0.03);' : ''}">
            <td>
              <div class="d-flex align-items-center gap-2">
                <i class="fas ${fileIcon}" style="font-size: 1.1rem;"></i>
                <div>
                  <span style="font-family: 'JetBrains Mono', monospace; font-weight: 600; font-size: 0.88rem;">${f.name}</span>
                </div>
              </div>
            </td>
            <td><span class="badge" style="background: rgba(255,255,255,0.06); text-transform: uppercase; font-size: 0.7rem;">${f.type}</span></td>
            <td><span class="badge-code badge-added">+${formatNum(f.linesAdded)}</span></td>
            <td><span class="badge-code badge-modified">~${formatNum(f.linesModified)}</span></td>
            <td><span class="badge-code badge-deleted">-${formatNum(f.linesDeleted)}</span></td>
            <td><span class="badge-code badge-churn font-weight-bold">${formatNum(f.totalChurn)} lines</span></td>
            <td><span style="color: var(--text-muted); font-size: 0.82rem;"><i class="far fa-clock me-1"></i> ${f.lastModified}</span></td>
            <td>${churnStatus}</td>
          </tr>
        `;
      }).join('');

    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  if (searchInput) searchInput.addEventListener('input', debounce(loadFiles, 300));
  if (typeFilter) typeFilter.addEventListener('change', loadFiles);

  loadFiles();
}

// Utility: Debounce helper for instant search input
function debounce(func, delay = 250) {
  let timer;
  return function (...args) {
    clearTimeout(timer);
    timer = setTimeout(() => func.apply(this, args), delay);
  };
}

// Auto-run sidebar on load
document.addEventListener('DOMContentLoaded', () => {
  initSidebar();
  setupCommitModal();
});
