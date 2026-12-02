/**
 * @fileoverview Defensive browser localStorage persistence layer for Tech Solutions ReleaseFlow.
 * Gracefully degrades to in-memory fallback arrays if browser storage is disabled,
 * restricted by privacy mode, or exceeds quota limits.
 */

const TASKS_STORAGE_KEY = "releaseflow_tasks_v1";
const DEPLOYMENTS_STORAGE_KEY = "releaseflow_deployments_v1";

let memoryTasksFallback = [];
let memoryDeploymentsFallback = [];

/**
 * Safely parses JSON arrays from localStorage with defensive fallbacks.
 * @param {string} key
 * @param {Array<object>} fallback
 * @returns {Array<object>}
 */
function readArrayFromStorage(key, fallback) {
  try {
    if (typeof window === "undefined" || !window.localStorage) {
      return [...fallback];
    }
    const raw = window.localStorage.getItem(key);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.warn(`[ReleaseFlow Storage] Read fallback triggered for "${key}":`, error.message);
    return [...fallback];
  }
}

/**
 * Safely serializes arrays into localStorage while updating in-memory backup.
 * @param {string} key
 * @param {Array<object>} items
 * @param {(next: Array<object>) => void} setFallback
 */
function writeArrayToStorage(key, items, setFallback) {
  const safeCopy = Array.isArray(items) ? [...items] : [];
  setFallback(safeCopy);

  try {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.setItem(key, JSON.stringify(safeCopy));
    }
  } catch (error) {
    console.warn(`[ReleaseFlow Storage] Write fallback triggered for "${key}":`, error.message);
  }
}

export function loadTasks() {
  return readArrayFromStorage(TASKS_STORAGE_KEY, memoryTasksFallback);
}

export function saveTasks(tasks) {
  writeArrayToStorage(TASKS_STORAGE_KEY, tasks, (next) => {
    memoryTasksFallback = next;
  });
}

export function loadDeployments() {
  return readArrayFromStorage(DEPLOYMENTS_STORAGE_KEY, memoryDeploymentsFallback);
}

export function saveDeployments(deployments) {
  writeArrayToStorage(DEPLOYMENTS_STORAGE_KEY, deployments, (next) => {
    memoryDeploymentsFallback = next;
  });
}

export function clearAllStorage() {
  memoryTasksFallback = [];
  memoryDeploymentsFallback = [];
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.removeItem(TASKS_STORAGE_KEY);
      window.localStorage.removeItem(DEPLOYMENTS_STORAGE_KEY);
    }
  } catch (error) {
    console.warn("[ReleaseFlow Storage] Clear fallback triggered:", error.message);
  }
}
