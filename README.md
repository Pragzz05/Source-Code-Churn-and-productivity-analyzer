# Source Code Churn and Productivity Analyzer 📊

A clean, beginner-friendly, and modern full-stack web application designed for software engineering quality assurance and academic project demonstrations. It tracks, aggregates, and visualizes source code churn, commit frequency, developer productivity, and file stability hotspots using **Node.js, Express.js, and a lightweight JSON database**.

---

## 🚀 Live Demo & Concept

### What is Code Churn?
**Code Churn** is a fundamental software engineering metric representing the volume of code being created, edited, and deleted over time.

$$\text{Total Code Churn} = \text{Lines Added (+)} + \text{Lines Modified (~)} + \text{Lines Deleted (-)}$$

- **Lines Added (+)**: New logic, features, and components.
- **Lines Modified (~)**: Refactored algorithms, updated parameters, bug fixes.
- **Lines Deleted (-)**: Deprecated code removal, dead code cleanup, optimizations.

---

## 🛠️ Technologies Used

- **Frontend**:
  - HTML5 & Vanilla JavaScript (ES6+)
  - CSS3 (Custom Dark Theme with Glassmorphism)
  - [Bootstrap 5.3](https://getbootstrap.com/) (Responsive Grid & Modals)
  - [FontAwesome 6](https://fontawesome.com/) (Icons)
  - [Chart.js 4.4](https://www.chartjs.org/) (Interactive Dark-Themed Visualizations)
- **Backend**:
  - [Node.js](https://nodejs.org/) (Runtime)
  - [Express.js](https://expressjs.com/) (REST API Routing & Static Asset Hosting)
  - Native `fs` File System module
- **Database**:
  - Lightweight JSON flat file database (`data/data.json`)

> **Zero Complex Dependencies**: No MySQL, PostgreSQL, MongoDB, SQLite, Firebase, Python, or AI/ML setup required.

---

## ✨ Features

1. **Executive Dashboard (`index.html`)**:
   - **6 Real-time KPI Cards**: Total Commits, Lines Added, Lines Modified, Lines Deleted, Total Code Churn, Active Contributors.
   - **4 Dynamic Chart.js Visualizations**:
     - *Code Churn Over Time* (Interactive area line chart)
     - *Commit Activity Frequency* (Bar chart)
     - *Developer Contributions* (Donut chart showing team churn share)
     - *Added vs Modified vs Deleted Composition* (Comparative bar chart)
   - Recent commit logs & High Churn Hotspot alerts.
2. **Commit History (`commits.html`)**:
   - Tabular view of all commits with commit hashes, developer badges, timestamps, and commit messages.
   - Real-time search by developer, commit hash, or message.
   - Author dropdown filter.
3. **Developer Productivity (`developers.html`)**:
   - Developer leaderboard cards with avatar badges, roles, total commits, and code distribution progress bars.
   - Comprehensive developer comparison table with percentage share of total repository churn.
4. **Files & Hotspots (`files.html`)**:
   - Repository file list displaying lines added, modified, deleted, and total churn.
   - Automated **High Churn Alert** (`Total Churn >= 500 lines`) indicating architectural hotspot risk.
   - Filter by file category (`JavaScript`, `CSS`, `JSON`, `Test`, `Docker`, `Config`).
5. **Interactive "Add Commit" Modal**:
   - Allows students to simulate live commits during viva/project demonstrations.
   - Automatically computes total churn and immediately updates `data/data.json` without restarting the server.
6. **About & Viva Guide (`about.html`)**:
   - Theoretical background, formula breakdowns, REST API reference table, and 5+ prepared Viva questions and answers.

---

## 📁 Project Structure

```
source-code-churn-analyzer/
│
├── public/
│   ├── index.html          # Dashboard with 6 KPI cards & 4 Chart.js charts
│   ├── commits.html        # Commits log with search & author filtering
│   ├── developers.html     # Developer contribution leaderboards & tables
│   ├── files.html          # File churn analysis & high-churn hotspots
│   ├── about.html          # Project documentation & Viva Q&A guide
│   ├── css/
│   │   └── style.css       # Dark developer theme stylesheet
│   └── js/
│       └── script.js       # Frontend controllers, API calls & Chart.js logic
│
├── data/
│   └── data.json           # JSON Database (Commits, Developers, Files)
│
├── server.js               # Express.js REST API Server
├── package.json            # Node.js dependencies & run scripts
└── README.md               # Project documentation & setup instructions
```

---

## ⚡ How to Install and Run Locally

### Prerequisites
Make sure you have [Node.js](https://nodejs.org/) installed (version 16 or higher).

### Step 1: Clone or Open Project Folder
```bash
cd source-code-churn-analyzer
```

### Step 2: Install Dependencies
```bash
npm install
```

### Step 3: Start the Application
```bash
npm start
```

### Step 4: Open in Your Browser
Open your browser and navigate to:
```
http://localhost:3000
```

---

## 🌐 How to Deploy on Render (Free Cloud Hosting)

Deploying this application to [Render](https://render.com) takes less than 2 minutes:

1. **Push to GitHub**:
   - Create a new repository on GitHub (e.g., `source-code-churn-analyzer`).
   - Push your code:
     ```bash
     git init
     git add .
     git commit -m "Initial commit of Source Code Churn Analyzer"
     git branch -M main
     git remote add origin https://github.com/<your-username>/source-code-churn-analyzer.git
     git push -u origin main
     ```
2. **Create a New Web Service on Render**:
   - Go to [dashboard.render.com](https://dashboard.render.com/) and click **New +** > **Web Service**.
   - Connect your GitHub repository.
3. **Configure Settings**:
   - **Name**: `source-code-churn-analyzer`
   - **Environment**: `Node`
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
   - **Plan**: `Free`
4. **Deploy**:
   - Click **Deploy Web Service**. Render will install dependencies and provide a live public HTTPS URL (e.g., `https://source-code-churn-analyzer.onrender.com`).

---

## 📡 REST API Documentation

| Method | Route | Description |
| :--- | :--- | :--- |
| `GET` | `/api/dashboard` | Returns summary metrics, 4 Chart.js datasets, and recent commits |
| `GET` | `/api/commits?search=&developer=` | Returns list of commits with optional query filters |
| `POST` | `/api/commits` | Creates a new commit, recalculates churn, and saves to `data.json` |
| `GET` | `/api/developers` | Returns developer metrics and team contribution percentages |
| `GET` | `/api/files?search=&type=` | Returns file list with calculated churn and high churn flags |
| `GET` | `/api/stats` | Returns server health and project metadata |

---

## 🎓 College Viva Preparation Guide

- **Q: What is Code Churn?**
  - *A:* It is the rate at which code is being evolved, rewritten, or deleted. It highlights refactoring activity and architectural volatility.
- **Q: Why does Total Churn include deleted lines?**
  - *A:* Removing obsolete logic or refactoring bloated routines takes engineering effort. Excluding deletions would misrepresent developer productivity.
- **Q: What is an Architectural Hotspot?**
  - *A:* A file that undergoes constant changes (High Churn $\ge 500$). These files have an increased probability of defect introduction and should be refactored into smaller modules.
- **Q: How does data persistence work?**
  - *A:* The Express backend reads and writes to `data/data.json` via Node.js File System (`fs`) APIs, ensuring zero external database configuration is needed.

---

## 📄 License
This project is open source and available under the [MIT License](LICENSE).
