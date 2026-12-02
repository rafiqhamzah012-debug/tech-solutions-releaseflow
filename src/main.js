/**
 * @fileoverview UI controller and DOM rendering coordinator for Tech Solutions ReleaseFlow.
 * Uses safe DOM textContent/createElement APIs to prevent Cross-Site Scripting (XSS)
 * when rendering user-entered work items and remediation notes.
 */

import {
  VALID_STAGES,
  calculateReleaseAnalytics,
  createDeploymentRecord,
  createTask,
  deleteTask,
  filterDeploymentsByEnvironment,
  getSampleDataset,
  summarizeTasks,
  updateTaskStage
} from "./domain.js";
import {
  clearAllStorage,
  loadDeployments,
  loadTasks,
  saveDeployments,
  saveTasks
} from "./storage.js";

let tasks = loadTasks();
let deployments = loadDeployments();
let selectedEnvironmentFilter = "ALL";

// DOM References
const taskForm = document.getElementById("task-form");
const taskError = document.getElementById("task-error");
const deploymentForm = document.getElementById("deployment-form");
const deploymentError = document.getElementById("deployment-error");
const envFilterSelect = document.getElementById("env-filter");
const seedDemoBtn = document.getElementById("seed-demo-btn");
const resetStateBtn = document.getElementById("reset-state-btn");

/**
 * Renders the Kanban task board columns and updates summary counters.
 */
function renderTasks() {
  const counts = summarizeTasks(tasks);
  document.getElementById("count-backlog").textContent = String(counts.Backlog);
  document.getElementById("count-in-progress").textContent = String(counts["In Progress"]);
  document.getElementById("count-done").textContent = String(counts.Done);

  const stageContainers = {
    Backlog: document.getElementById("list-backlog"),
    "In Progress": document.getElementById("list-in-progress"),
    Done: document.getElementById("list-done")
  };

  Object.values(stageContainers).forEach((el) => {
    el.innerHTML = "";
  });

  for (const task of tasks) {
    const container = stageContainers[task.stage];
    if (!container) continue;

    const card = document.createElement("article");
    card.className = "task-card";

    const topRow = document.createElement("div");
    topRow.className = "task-card-top";

    const titleEl = document.createElement("h4");
    titleEl.className = "task-title";
    titleEl.textContent = task.title; // Safe text-node escaping (XSS prevention)

    const priorityTag = document.createElement("span");
    priorityTag.className = `priority-tag priority-${task.priority}`;
    priorityTag.textContent = task.priority;

    topRow.append(titleEl, priorityTag);
    card.appendChild(topRow);

    if (task.description) {
      const descEl = document.createElement("p");
      descEl.className = "task-desc";
      descEl.textContent = task.description;
      card.appendChild(descEl);
    }

    const controls = document.createElement("div");
    controls.className = "task-controls";

    const stageSelect = document.createElement("select");
    stageSelect.setAttribute("aria-label", `Move ${task.title} to stage`);
    for (const stage of VALID_STAGES) {
      const opt = document.createElement("option");
      opt.value = stage;
      opt.textContent = stage;
      opt.selected = stage === task.stage;
      stageSelect.appendChild(opt);
    }

    stageSelect.addEventListener("change", (event) => {
      try {
        tasks = updateTaskStage(tasks, task.id, event.target.value);
        saveTasks(tasks);
        renderTasks();
      } catch (err) {
        taskError.textContent = err.message;
      }
    });

    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.className = "btn-delete";
    deleteBtn.textContent = "Delete";
    deleteBtn.addEventListener("click", () => {
      tasks = deleteTask(tasks, task.id);
      saveTasks(tasks);
      renderTasks();
    });

    controls.append(stageSelect, deleteBtn);
    card.appendChild(controls);
    container.appendChild(card);
  }
}

/**
 * Renders deployment log rows and updates KPI analytics cards.
 */
function renderDeploymentsAndAnalytics() {
  const filtered = filterDeploymentsByEnvironment(deployments, selectedEnvironmentFilter);
  const analytics = calculateReleaseAnalytics(filtered);

  document.getElementById("metric-total-deployments").textContent = String(analytics.totalDeployments);
  document.getElementById("metric-avg-duration").textContent = `${analytics.averageDurationMinutes.toFixed(1)} min`;
  document.getElementById("metric-non-approved").textContent = String(analytics.nonApprovedCount);
  document.getElementById("metric-rejection-rate").textContent = `${analytics.rejectionRatePercent.toFixed(1)}%`;

  const tbody = document.getElementById("deployment-tbody");
  tbody.innerHTML = "";

  if (filtered.length === 0) {
    const row = document.createElement("tr");
    const cell = document.createElement("td");
    cell.colSpan = 6;
    cell.className = "empty-cell";
    cell.textContent = "No deployment records match the selected environment.";
    row.appendChild(cell);
    tbody.appendChild(row);
    return;
  }

  for (const dep of filtered) {
    const row = document.createElement("tr");

    const envCell = document.createElement("td");
    envCell.textContent = dep.environment;

    const versionCell = document.createElement("td");
    versionCell.textContent = dep.version;

    const durationCell = document.createElement("td");
    durationCell.textContent = `${dep.durationMinutes.toFixed(1)} min`;

    const statusCell = document.createElement("td");
    const badge = document.createElement("span");
    badge.className = `status-badge status-${dep.status}`;
    badge.textContent = dep.status;
    statusCell.appendChild(badge);

    const notesCell = document.createElement("td");
    notesCell.textContent = dep.notes || "—";

    const actionCell = document.createElement("td");
    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "btn-delete";
    delBtn.textContent = "Remove";
    delBtn.addEventListener("click", () => {
      deployments = deployments.filter((item) => item.id !== dep.id);
      saveDeployments(deployments);
      renderDeploymentsAndAnalytics();
    });
    actionCell.appendChild(delBtn);

    row.append(envCell, versionCell, durationCell, statusCell, notesCell, actionCell);
    tbody.appendChild(row);
  }
}

// Event Listeners
taskForm.addEventListener("submit", (event) => {
  event.preventDefault();
  taskError.textContent = "";

  const formData = new FormData(taskForm);
  try {
    const newTask = createTask({
      title: formData.get("title"),
      description: formData.get("description"),
      priority: formData.get("priority")
    });
    tasks = [newTask, ...tasks];
    saveTasks(tasks);
    taskForm.reset();
    renderTasks();
  } catch (err) {
    taskError.textContent = err.message;
  }
});

deploymentForm.addEventListener("submit", (event) => {
  event.preventDefault();
  deploymentError.textContent = "";

  const formData = new FormData(deploymentForm);
  try {
    const record = createDeploymentRecord({
      environment: formData.get("environment"),
      version: formData.get("version"),
      deployedAt: formData.get("deployedAt"),
      approvedAt: formData.get("approvedAt"),
      status: formData.get("status"),
      notes: formData.get("notes")
    });
    deployments = [record, ...deployments];
    saveDeployments(deployments);
    deploymentForm.reset();
    renderDeploymentsAndAnalytics();
  } catch (err) {
    deploymentError.textContent = err.message;
  }
});

envFilterSelect.addEventListener("change", (event) => {
  selectedEnvironmentFilter = event.target.value;
  renderDeploymentsAndAnalytics();
});

seedDemoBtn.addEventListener("click", () => {
  const sample = getSampleDataset();
  tasks = sample.tasks;
  deployments = sample.deployments;
  saveTasks(tasks);
  saveDeployments(deployments);
  taskError.textContent = "";
  deploymentError.textContent = "";
  renderTasks();
  renderDeploymentsAndAnalytics();
});

resetStateBtn.addEventListener("click", () => {
  clearAllStorage();
  tasks = [];
  deployments = [];
  selectedEnvironmentFilter = "ALL";
  envFilterSelect.value = "ALL";
  taskError.textContent = "";
  deploymentError.textContent = "";
  renderTasks();
  renderDeploymentsAndAnalytics();
});

// Initial Hydration
renderTasks();
renderDeploymentsAndAnalytics();
