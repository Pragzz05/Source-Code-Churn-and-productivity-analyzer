/**
 * Source Code Churn and Productivity Analyzer
 * Backend Server - Node.js & Express.js
 */

const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, 'data', 'data.json');

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// Helper to read JSON data safely
function readDatabase() {
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf-8');
    return JSON.parse(raw);
  } catch (error) {
    console.error('Error reading database file:', error.message);
    return { projectInfo: {}, developers: [], commits: [], files: [] };
  }
}

// Helper to write JSON data
function writeDatabase(data) {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf-8');
    return true;
  } catch (error) {
    console.error('Error writing to database file:', error.message);
    return false;
  }
}

// ==========================================
// API ROUTES
// ==========================================

/**
 * GET /api/dashboard
 * Aggregates all high-level statistics and chart data
 */
app.get('/api/dashboard', (req, res) => {
  const db = readDatabase();
  const commits = db.commits || [];
  const developers = db.developers || [];
  const files = db.files || [];

  // Summary Metrics
  let totalLinesAdded = 0;
  let totalLinesModified = 0;
  let totalLinesDeleted = 0;

  commits.forEach(c => {
    totalLinesAdded += Number(c.linesAdded || 0);
    totalLinesModified += Number(c.linesModified || 0);
    totalLinesDeleted += Number(c.linesDeleted || 0);
  });

  // Core formula: Total Churn = Added + Modified + Deleted
  const totalCodeChurn = totalLinesAdded + totalLinesModified + totalLinesDeleted;
  const totalCommits = commits.length;
  const activeDevelopers = developers.length;
  const avgChurnPerCommit = totalCommits > 0 ? Math.round(totalCodeChurn / totalCommits) : 0;

  // 1. Churn Over Time & Commit Activity Chart Data (Sorted chronologically)
  const dateMap = {};
  commits.forEach(c => {
    const d = c.date;
    if (!dateMap[d]) {
      dateMap[d] = {
        date: d,
        commitsCount: 0,
        churn: 0,
        added: 0,
        modified: 0,
        deleted: 0
      };
    }
    dateMap[d].commitsCount += 1;
    dateMap[d].churn += Number(c.totalChurn || (c.linesAdded + c.linesModified + c.linesDeleted));
    dateMap[d].added += Number(c.linesAdded || 0);
    dateMap[d].modified += Number(c.linesModified || 0);
    dateMap[d].deleted += Number(c.linesDeleted || 0);
  });

  const timeline = Object.values(dateMap).sort((a, b) => new Date(a.date) - new Date(b.date));

  // 2. Developer Contributions Chart Data
  const devContributions = developers.map(dev => {
    const devCommits = commits.filter(c => c.developer.toLowerCase() === dev.name.toLowerCase());
    let churn = 0;
    let added = 0;
    let modified = 0;
    let deleted = 0;

    devCommits.forEach(c => {
      added += Number(c.linesAdded || 0);
      modified += Number(c.linesModified || 0);
      deleted += Number(c.linesDeleted || 0);
      churn += Number(c.totalChurn || (c.linesAdded + c.linesModified + c.linesDeleted));
    });

    return {
      name: dev.name,
      role: dev.role,
      avatarColor: dev.avatarColor || '#6366f1',
      commitsCount: devCommits.length,
      churn,
      added,
      modified,
      deleted,
      percentage: totalCodeChurn > 0 ? ((churn / totalCodeChurn) * 100).toFixed(1) : 0
    };
  }).sort((a, b) => b.churn - a.churn);

  // 3. High Churn Hotspot Files
  const highChurnFiles = files
    .map(f => ({
      ...f,
      totalChurn: Number(f.linesAdded || 0) + Number(f.linesModified || 0) + Number(f.linesDeleted || 0)
    }))
    .sort((a, b) => b.totalChurn - a.totalChurn)
    .slice(0, 5);

  // 4. Recent Commits (Top 5 latest)
  const recentCommits = [...commits]
    .sort((a, b) => new Date(b.date + ' ' + (b.time || '00:00')) - new Date(a.date + ' ' + (a.time || '00:00')))
    .slice(0, 6);

  res.json({
    projectInfo: db.projectInfo || {},
    metrics: {
      totalCommits,
      totalLinesAdded,
      totalLinesModified,
      totalLinesDeleted,
      totalCodeChurn,
      activeDevelopers,
      avgChurnPerCommit,
      totalFiles: files.length,
      highChurnFilesCount: files.filter(f => f.highChurn || f.totalChurn > 500).length
    },
    codeBreakdown: {
      added: totalLinesAdded,
      modified: totalLinesModified,
      deleted: totalLinesDeleted
    },
    charts: {
      timeline: {
        labels: timeline.map(t => t.date),
        churn: timeline.map(t => t.churn),
        commits: timeline.map(t => t.commitsCount),
        added: timeline.map(t => t.added),
        modified: timeline.map(t => t.modified),
        deleted: timeline.map(t => t.deleted)
      },
      developerContributions: {
        labels: devContributions.map(d => d.name),
        churn: devContributions.map(d => d.churn),
        commits: devContributions.map(d => d.commitsCount),
        colors: devContributions.map(d => d.avatarColor)
      }
    },
    developerStats: devContributions,
    highChurnFiles,
    recentCommits
  });
});

/**
 * GET /api/commits
 * Returns all commits with optional search & developer filtering
 */
app.get('/api/commits', (req, res) => {
  const db = readDatabase();
  let commits = db.commits || [];
  const { search, developer } = req.query;

  if (search && search.trim() !== '') {
    const q = search.toLowerCase().trim();
    commits = commits.filter(c => 
      (c.id && c.id.toLowerCase().includes(q)) ||
      (c.developer && c.developer.toLowerCase().includes(q)) ||
      (c.message && c.message.toLowerCase().includes(q))
    );
  }

  if (developer && developer.trim() !== '' && developer !== 'all') {
    commits = commits.filter(c => c.developer.toLowerCase() === developer.toLowerCase().trim());
  }

  // Ensure totalChurn is always calculated accurately
  const calculated = commits.map(c => ({
    ...c,
    linesAdded: Number(c.linesAdded || 0),
    linesModified: Number(c.linesModified || 0),
    linesDeleted: Number(c.linesDeleted || 0),
    totalChurn: Number(c.linesAdded || 0) + Number(c.linesModified || 0) + Number(c.linesDeleted || 0)
  }));

  // Sort by date descending (newest first)
  calculated.sort((a, b) => new Date(b.date + ' ' + (b.time || '00:00')) - new Date(a.date + ' ' + (a.time || '00:00')));

  res.json({
    total: calculated.length,
    commits: calculated
  });
});

/**
 * POST /api/commits
 * Add a new commit (Great for college project viva live demo!)
 */
app.post('/api/commits', (req, res) => {
  const { developer, message, linesAdded, linesModified, linesDeleted, filesChanged } = req.body;

  if (!developer || !message) {
    return res.status(400).json({ error: 'Developer name and commit message are required.' });
  }

  const db = readDatabase();
  const added = parseInt(linesAdded, 10) || 0;
  const modified = parseInt(linesModified, 10) || 0;
  const deleted = parseInt(linesDeleted, 10) || 0;
  const totalChurn = added + modified + deleted;

  // Generate a random 7-character commit hash
  const commitId = Math.random().toString(16).substring(2, 9);
  const now = new Date();
  const dateStr = now.toISOString().split('T')[0];
  const timeStr = now.toTimeString().split(' ')[0].substring(0, 5);

  const newCommit = {
    id: commitId,
    developer: developer.trim(),
    date: dateStr,
    time: timeStr,
    message: message.trim(),
    linesAdded: added,
    linesModified: modified,
    linesDeleted: deleted,
    totalChurn,
    filesChanged: Array.isArray(filesChanged) ? filesChanged : (filesChanged ? filesChanged.split(',').map(f => f.trim()) : ['src/app.js'])
  };

  db.commits.unshift(newCommit);

  // If developer doesn't exist, register them
  const existingDev = db.developers.find(d => d.name.toLowerCase() === developer.toLowerCase().trim());
  if (!existingDev) {
    const palette = ['#6366f1', '#06b6d4', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6'];
    const randomColor = palette[Math.floor(Math.random() * palette.length)];
    const initials = developer.split(' ').map(n => n[0]).join('').toUpperCase().substring(0, 2) || 'DV';
    db.developers.push({
      id: `dev-${Date.now()}`,
      name: developer.trim(),
      email: `${developer.toLowerCase().replace(/\s+/g, '.')}@techcorp.io`,
      role: 'Software Engineer',
      avatarColor: randomColor,
      initials,
      joinedDate: dateStr
    });
  }

  writeDatabase(db);

  res.status(201).json({
    message: 'Commit recorded successfully!',
    commit: newCommit
  });
});

/**
 * GET /api/developers
 * Returns developer profiles with aggregated churn metrics
 */
app.get('/api/developers', (req, res) => {
  const db = readDatabase();
  const commits = db.commits || [];
  const developers = db.developers || [];

  let grandTotalChurn = 0;
  commits.forEach(c => {
    grandTotalChurn += (Number(c.linesAdded || 0) + Number(c.linesModified || 0) + Number(c.linesDeleted || 0));
  });

  const devStats = developers.map(dev => {
    const devCommits = commits.filter(c => c.developer.toLowerCase() === dev.name.toLowerCase());
    let added = 0;
    let modified = 0;
    let deleted = 0;

    devCommits.forEach(c => {
      added += Number(c.linesAdded || 0);
      modified += Number(c.linesModified || 0);
      deleted += Number(c.linesDeleted || 0);
    });

    const totalChurn = added + modified + deleted;
    const avgChurnPerCommit = devCommits.length > 0 ? Math.round(totalChurn / devCommits.length) : 0;
    const sharePercentage = grandTotalChurn > 0 ? ((totalChurn / grandTotalChurn) * 100).toFixed(1) : '0.0';

    return {
      id: dev.id,
      name: dev.name,
      email: dev.email,
      role: dev.role,
      avatarColor: dev.avatarColor || '#6366f1',
      initials: dev.initials || dev.name.substring(0, 2).toUpperCase(),
      joinedDate: dev.joinedDate,
      commitCount: devCommits.length,
      linesAdded: added,
      linesModified: modified,
      linesDeleted: deleted,
      totalChurn,
      avgChurnPerCommit,
      sharePercentage: parseFloat(sharePercentage)
    };
  });

  // Sort by commit count or total churn descending
  devStats.sort((a, b) => b.totalChurn - a.totalChurn);

  res.json({
    totalDevelopers: devStats.length,
    developers: devStats
  });
});

/**
 * GET /api/files
 * Returns repository files with churn analysis and high churn highlighting
 */
app.get('/api/files', (req, res) => {
  const db = readDatabase();
  const files = db.files || [];
  const { search, type } = req.query;

  let filtered = files.map(f => {
    const added = Number(f.linesAdded || 0);
    const mod = Number(f.linesModified || 0);
    const del = Number(f.linesDeleted || 0);
    const churn = added + mod + del;
    // High churn threshold: churn >= 500 or flag
    const isHighChurn = churn >= 500 || f.highChurn === true;

    return {
      ...f,
      linesAdded: added,
      linesModified: mod,
      linesDeleted: del,
      totalChurn: churn,
      highChurn: isHighChurn
    };
  });

  if (search && search.trim() !== '') {
    const q = search.toLowerCase().trim();
    filtered = filtered.filter(f => f.name.toLowerCase().includes(q));
  }

  if (type && type !== 'all') {
    filtered = filtered.filter(f => f.type.toLowerCase() === type.toLowerCase());
  }

  // Sort by total churn descending
  filtered.sort((a, b) => b.totalChurn - a.totalChurn);

  res.json({
    totalFiles: filtered.length,
    highChurnCount: filtered.filter(f => f.highChurn).length,
    files: filtered
  });
});

/**
 * GET /api/stats
 * Meta stats
 */
app.get('/api/stats', (req, res) => {
  const db = readDatabase();
  res.json({
    projectInfo: db.projectInfo,
    serverStatus: 'online',
    timestamp: new Date().toISOString()
  });
});

// Start Server with automatic port fallback
function startServer(portToUse) {
  const server = app.listen(portToUse, () => {
    const cyan = '\x1b[36m';
    const green = '\x1b[32m';
    const yellow = '\x1b[33m';
    const bold = '\x1b[1m';
    const underline = '\x1b[4m';
    const reset = '\x1b[0m';
    const dim = '\x1b[2m';

    console.log('\n' + '='.repeat(60));
    console.log(`  ${bold}${green}🚀 Source Code Churn Analyzer is running!${reset}`);
    console.log('='.repeat(60));
    
    console.log(`  ${bold}${cyan}${underline}http://localhost:${portToUse}${reset}\n`);
    console.log(`  ${dim}Available Pages:${reset}`);
    console.log(`  • Dashboard:   ${cyan}http://localhost:${portToUse}/${reset}`);
    console.log(`  • Developers:  ${cyan}http://localhost:${portToUse}/developers.html${reset}`);
    console.log(`  • Commits:     ${cyan}http://localhost:${portToUse}/commits.html${reset}`);
    console.log(`  • File Churn:  ${cyan}http://localhost:${portToUse}/files.html${reset}`);
    console.log(`  • About:       ${cyan}http://localhost:${portToUse}/about.html${reset}`);
    console.log('\n' + '-'.repeat(60));
    console.log(`  ${yellow}Press Ctrl + C in terminal to stop the server${reset}`);
    console.log('='.repeat(60) + '\n');
  });

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.log(`\x1b[33m⚠️  Port ${portToUse} is in use, trying port ${Number(portToUse) + 1}...\x1b[0m`);
      startServer(Number(portToUse) + 1);
    } else {
      console.error('Server error:', err);
    }
  });
}

startServer(PORT);


