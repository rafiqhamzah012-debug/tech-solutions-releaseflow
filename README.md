# Tech Solutions ReleaseFlow

**Course:** ATW306 Advanced Tech: Work-Integrated Learning (Assessment 3)  
**Author:** Ngoc Tuong Huynh (A00124869)  

## Overview
**Tech Solutions ReleaseFlow** is a zero-dependency web prototype and CI/CD quality-gate pipeline designed for a six-person Scrum team. It combines:
1. **Client Task Management Board (UC-1):** Tracks sprint work items across *Backlog*, *In Progress*, and *Done* columns with real-time counters and `localStorage` persistence.
2. **Test Environment Deployment Log (UC-2):** Records Staging, QA, and UAT deployments with chronological sign-off validation (`approvedAt >= deployedAt`) and remediation notes.
3. **Automated Release Analytics Dashboard (UC-2b):** Computes total deployments, average deployment duration (minutes), non-approved release counts, and rejection percentages.
4. **GitHub Actions CI/CD Quality Gate (UC-3):** Executes unit tests (`node --test`), static build compilation (`dist/`), and HTTP smoke assertions (`node:http`) prior to GitHub Pages deployment.

## Project Structure
```text
├── .github/workflows/ci-cd.yml   # GitHub Actions quality gate & Pages deployment
├── index.html                    # Semantic HTML5 layout & accessible forms
├── styles/app.css                # Responsive CSS3 Grid/Flexbox styling
├── src/
│   ├── domain.js                 # Pure business rules, JSDoc, and analytics logic
│   ├── storage.js                # Defensive localStorage wrappers with fallback state
│   └── main.js                   # DOM event listeners & XSS-safe text rendering
├── scripts/
│   ├── build.js                  # Zero-dependency static site builder (dist/)
│   ├── smoke-test.js             # Local HTTP server & async port-polling smoke check
│   └── check.js                  # Unified verification orchestrator
├── tests/
│   └── unit.test.js              # 11 unit test cases using node:test & node:assert
└── package.json                  # Project metadata & npm scripts
```

## Local Execution & Verification
Requires **Node.js v20+**. No external `npm install` packages are required.

```bash
# Run all 11 unit tests
npm test

# Compile static bundle into dist/
npm run build

# Run HTTP smoke tests against dist/
npm run smoke

# Execute the full quality-gate suite sequentially
npm run check
```
