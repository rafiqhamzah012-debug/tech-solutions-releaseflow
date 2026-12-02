/**
 * @fileoverview Pure domain logic and validation rules for Tech Solutions ReleaseFlow.
 * Contains zero DOM or browser storage dependencies so all business rules can be
 * deterministically verified in isolation via Node.js unit tests.
 */

export const VALID_PRIORITIES = Object.freeze(["High", "Medium", "Low"]);
export const VALID_STAGES = Object.freeze(["Backlog", "In Progress", "Done"]);
export const VALID_ENVIRONMENTS = Object.freeze(["Staging", "QA", "UAT"]);
export const VALID_APPROVAL_STATUSES = Object.freeze(["Approved", "Non-Approved"]);

/**
 * Generates a deterministic-friendly unique identifier for local records.
 * @param {string} prefix
 * @returns {string}
 */
function createId(prefix) {
  const randomPart = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now()}-${randomPart}`;
}

/**
 * Validates and constructs a new client work item.
 * @param {{ title: string, description?: string, priority?: string }} input
 * @returns {{ id: string, title: string, description: string, priority: string, stage: string, createdAt: string }}
 * @throws {Error} When title is missing/blank or priority is invalid.
 */
export function createTask(input) {
  if (!input || typeof input !== "object") {
    throw new Error("Task payload must be an object.");
  }

  const title = typeof input.title === "string" ? input.title.trim() : "";
  if (!title) {
    throw new Error("Task title is required and cannot be blank.");
  }

  const priority = input.priority ?? "Medium";
  if (!VALID_PRIORITIES.includes(priority)) {
    throw new Error(`Invalid priority "${priority}". Expected one of: ${VALID_PRIORITIES.join(", ")}.`);
  }

  const description = typeof input.description === "string" ? input.description.trim() : "";

  return {
    id: createId("task"),
    title,
    description,
    priority,
    stage: "Backlog",
    createdAt: new Date().toISOString()
  };
}

/**
 * Updates the workflow stage of an existing task immutably.
 * @param {Array<object>} tasks
 * @param {string} taskId
 * @param {string} nextStage
 * @returns {Array<object>}
 * @throws {Error} When stage is invalid or task ID does not exist.
 */
export function updateTaskStage(tasks, taskId, nextStage) {
  if (!VALID_STAGES.includes(nextStage)) {
    throw new Error(`Invalid workflow stage "${nextStage}". Expected one of: ${VALID_STAGES.join(", ")}.`);
  }

  let found = false;
  const updated = tasks.map((task) => {
    if (task.id === taskId) {
      found = true;
      return { ...task, stage: nextStage };
    }
    return task;
  });

  if (!found) {
    throw new Error(`Task with ID "${taskId}" was not found.`);
  }

  return updated;
}

/**
 * Removes a task by ID immutably.
 * @param {Array<object>} tasks
 * @param {string} taskId
 * @returns {Array<object>}
 */
export function deleteTask(tasks, taskId) {
  return tasks.filter((task) => task.id !== taskId);
}

/**
 * Computes task counts across workflow columns.
 * @param {Array<object>} tasks
 * @returns {{ Backlog: number, "In Progress": number, Done: number, total: number }}
 */
export function summarizeTasks(tasks = []) {
  const counts = {
    Backlog: 0,
    "In Progress": 0,
    Done: 0,
    total: 0
  };

  for (const task of tasks) {
    if (VALID_STAGES.includes(task.stage)) {
      counts[task.stage] += 1;
      counts.total += 1;
    }
  }

  return counts;
}

/**
 * Validates and constructs a test environment deployment record.
 * Enforces chronological integrity: sign-off approval cannot precede deployment time.
 * @param {{
 *   environment: string,
 *   version: string,
 *   deployedAt: string,
 *   approvedAt: string,
 *   status: string,
 *   notes?: string
 * }} input
 * @returns {{
 *   id: string,
 *   environment: string,
 *   version: string,
 *   deployedAt: string,
 *   approvedAt: string,
 *   durationMinutes: number,
 *   status: string,
 *   notes: string
 * }}
 * @throws {Error} When required fields are missing or approval timestamp precedes deployment timestamp.
 */
export function createDeploymentRecord(input) {
  if (!input || typeof input !== "object") {
    throw new Error("Deployment payload must be an object.");
  }

  const environment = input.environment;
  if (!VALID_ENVIRONMENTS.includes(environment)) {
    throw new Error(`Invalid environment "${environment}". Expected one of: ${VALID_ENVIRONMENTS.join(", ")}.`);
  }

  const version = typeof input.version === "string" ? input.version.trim() : "";
  if (!version) {
    throw new Error("Build version tag is required.");
  }

  const status = input.status;
  if (!VALID_APPROVAL_STATUSES.includes(status)) {
    throw new Error(`Invalid approval status "${status}". Expected Approved or Non-Approved.`);
  }

  const deployedMs = Date.parse(input.deployedAt);
  const approvedMs = Date.parse(input.approvedAt);

  if (Number.isNaN(deployedMs) || Number.isNaN(approvedMs)) {
    throw new Error("Both deployment timestamp and sign-off timestamp must be valid ISO dates.");
  }

  if (approvedMs < deployedMs) {
    throw new Error("Sign-off approval timestamp cannot be earlier than the deployment timestamp.");
  }

  const durationMinutes = Number(((approvedMs - deployedMs) / 60000).toFixed(2));
  const notes = typeof input.notes === "string" ? input.notes.trim() : "";

  return {
    id: createId("dep"),
    environment,
    version,
    deployedAt: new Date(deployedMs).toISOString(),
    approvedAt: new Date(approvedMs).toISOString(),
    durationMinutes,
    status,
    notes
  };
}

/**
 * Filters deployment records by environment name.
 * @param {Array<object>} deployments
 * @param {string} environment - "ALL" or a valid environment name.
 * @returns {Array<object>}
 * @throws {Error} When filter value is not "ALL" or a supported environment.
 */
export function filterDeploymentsByEnvironment(deployments = [], environment = "ALL") {
  if (environment === "ALL") {
    return [...deployments];
  }

  if (!VALID_ENVIRONMENTS.includes(environment)) {
    throw new Error(`Unsupported environment filter "${environment}".`);
  }

  return deployments.filter((item) => item.environment === environment);
}

/**
 * Aggregates release governance metrics from deployment log records.
 * @param {Array<object>} deployments
 * @returns {{
 *   totalDeployments: number,
 *   averageDurationMinutes: number,
 *   nonApprovedCount: number,
 *   rejectionRatePercent: number
 * }}
 */
export function calculateReleaseAnalytics(deployments = []) {
  const totalDeployments = deployments.length;

  if (totalDeployments === 0) {
    return {
      totalDeployments: 0,
      averageDurationMinutes: 0,
      nonApprovedCount: 0,
      rejectionRatePercent: 0
    };
  }

  let totalDuration = 0;
  let nonApprovedCount = 0;

  for (const record of deployments) {
    totalDuration += Number(record.durationMinutes) || 0;
    if (record.status === "Non-Approved") {
      nonApprovedCount += 1;
    }
  }

  const averageDurationMinutes = Number((totalDuration / totalDeployments).toFixed(1));
  const rejectionRatePercent = Number(((nonApprovedCount / totalDeployments) * 100).toFixed(1));

  return {
    totalDeployments,
    averageDurationMinutes,
    nonApprovedCount,
    rejectionRatePercent
  };
}

/**
 * Returns synthetic sample data for prototype demonstration (no client PII).
 * @returns {{ tasks: Array<object>, deployments: Array<object> }}
 */
export function getSampleDataset() {
  return {
    tasks: [
      {
        id: "task-demo-1",
        title: "Configure PR quality gate check in GitHub Actions",
        description: "Block pull request merges if unit tests or smoke assertions fail.",
        priority: "High",
        stage: "Done",
        createdAt: "2026-11-20T09:00:00.000Z"
      },
      {
        id: "task-demo-2",
        title: "Validate sign-off chronological order in deployment form",
        description: "Reject entries where approval timestamp precedes deployment timestamp.",
        priority: "High",
        stage: "In Progress",
        createdAt: "2026-11-24T11:30:00.000Z"
      },
      {
        id: "task-demo-3",
        title: "Document post-graduation PostgreSQL migration schema",
        description: "Prepare multi-tenant RBAC schema for Phase 2 enterprise rollout.",
        priority: "Low",
        stage: "Backlog",
        createdAt: "2026-11-27T14:15:00.000Z"
      }
    ],
    deployments: [
      {
        id: "dep-demo-1",
        environment: "Staging",
        version: "v1.0.0-rc1",
        deployedAt: "2026-11-25T10:00:00.000Z",
        approvedAt: "2026-11-25T10:12:00.000Z",
        durationMinutes: 12,
        status: "Approved",
        notes: "All 11 unit tests and HTTP smoke checks verified."
      },
      {
        id: "dep-demo-2",
        environment: "QA",
        version: "v1.0.1-beta",
        deployedAt: "2026-11-27T14:00:00.000Z",
        approvedAt: "2026-11-27T14:25:00.000Z",
        durationMinutes: 25,
        status: "Non-Approved",
        notes: "Rejected: missing 404 fallback asset assertion in QA build."
      },
      {
        id: "dep-demo-3",
        environment: "UAT",
        version: "v1.0.2",
        deployedAt: "2026-11-29T09:30:00.000Z",
        approvedAt: "2026-11-29T09:44:00.000Z",
        durationMinutes: 14,
        status: "Approved",
        notes: "Signed off by QA Lead for release handover."
      }
    ]
  };
}
