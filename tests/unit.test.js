/**
 * @fileoverview Automated unit test suite for Tech Solutions ReleaseFlow domain logic.
 * Uses native Node.js test runner (node:test) and strict assertions (node:assert/strict).
 * Covers all 11 verification scenarios documented in Assessment 3 Table 1.
 */

import assert from "node:assert/strict";
import test from "node:test";
import {
  calculateReleaseAnalytics,
  createDeploymentRecord,
  createTask,
  deleteTask,
  filterDeploymentsByEnvironment,
  summarizeTasks,
  updateTaskStage
} from "../src/domain.js";

test("1. createTask creates a valid Backlog task with trimmed fields", () => {
  const task = createTask({
    title: "  Implement CI quality gate  ",
    description: "  Verify PR builds automatically  ",
    priority: "High"
  });

  assert.ok(task.id.startsWith("task-"));
  assert.equal(task.title, "Implement CI quality gate");
  assert.equal(task.description, "Verify PR builds automatically");
  assert.equal(task.priority, "High");
  assert.equal(task.stage, "Backlog");
});

test("2. createTask rejects blank or missing titles", () => {
  assert.throws(
    () => createTask({ title: "   ", priority: "Medium" }),
    /Task title is required/
  );
});

test("3. createTask rejects unsupported priority levels", () => {
  assert.throws(
    () => createTask({ title: "Valid title", priority: "Critical" }),
    /Invalid priority/
  );
});

test("4. updateTaskStage transitions an existing task across workflow columns", () => {
  const initial = [createTask({ title: "Configure Pages deploy", priority: "Medium" })];
  const moved = updateTaskStage(initial, initial[0].id, "In Progress");
  assert.equal(moved[0].stage, "In Progress");

  const completed = updateTaskStage(moved, initial[0].id, "Done");
  assert.equal(completed[0].stage, "Done");
});

test("5. updateTaskStage throws an error for non-existent task IDs", () => {
  const initial = [createTask({ title: "Existing item", priority: "Low" })];
  assert.throws(
    () => updateTaskStage(initial, "task-missing-999", "Done"),
    /not found/
  );
});

test("6. summarizeTasks and deleteTask accurately compute column distributions", () => {
  const t1 = createTask({ title: "Task 1", priority: "High" });
  const t2 = createTask({ title: "Task 2", priority: "Low" });
  let list = updateTaskStage([t1, t2], t2.id, "Done");

  assert.deepEqual(summarizeTasks(list), {
    Backlog: 1,
    "In Progress": 0,
    Done: 1,
    total: 2
  });

  list = deleteTask(list, t1.id);
  assert.deepEqual(summarizeTasks(list), {
    Backlog: 0,
    "In Progress": 0,
    Done: 1,
    total: 1
  });
});

test("7. createDeploymentRecord calculates duration in minutes for valid timestamps", () => {
  const record = createDeploymentRecord({
    environment: "Staging",
    version: "v1.2.0",
    deployedAt: "2026-11-29T10:00:00Z",
    approvedAt: "2026-11-29T10:15:00Z",
    status: "Approved",
    notes: "Smoke checks passed"
  });

  assert.equal(record.environment, "Staging");
  assert.equal(record.durationMinutes, 15);
  assert.equal(record.status, "Approved");
});

test("8. createDeploymentRecord rejects approval timestamps earlier than deployment timestamps", () => {
  assert.throws(
    () =>
      createDeploymentRecord({
        environment: "QA",
        version: "v1.2.1",
        deployedAt: "2026-11-29T10:30:00Z",
        approvedAt: "2026-11-29T10:15:00Z",
        status: "Approved"
      }),
    /cannot be earlier/
  );
});

test("9. calculateReleaseAnalytics returns zeroed metrics for empty deployment logs", () => {
  assert.deepEqual(calculateReleaseAnalytics([]), {
    totalDeployments: 0,
    averageDurationMinutes: 0,
    nonApprovedCount: 0,
    rejectionRatePercent: 0
  });
});

test("10. calculateReleaseAnalytics computes average duration, non-approved count, and rejection rate", () => {
  const logs = [
    createDeploymentRecord({
      environment: "Staging",
      version: "v1.0.0",
      deployedAt: "2026-11-28T08:00:00Z",
      approvedAt: "2026-11-28T08:10:00Z",
      status: "Approved"
    }),
    createDeploymentRecord({
      environment: "QA",
      version: "v1.0.1",
      deployedAt: "2026-11-28T09:00:00Z",
      approvedAt: "2026-11-28T09:20:00Z",
      status: "Non-Approved"
    })
  ];

  assert.deepEqual(calculateReleaseAnalytics(logs), {
    totalDeployments: 2,
    averageDurationMinutes: 15,
    nonApprovedCount: 1,
    rejectionRatePercent: 50
  });
});

test("11. filterDeploymentsByEnvironment filters valid environments and rejects unknown filters", () => {
  const logs = [
    createDeploymentRecord({
      environment: "Staging",
      version: "v2.0.0",
      deployedAt: "2026-11-29T08:00:00Z",
      approvedAt: "2026-11-29T08:05:00Z",
      status: "Approved"
    }),
    createDeploymentRecord({
      environment: "UAT",
      version: "v2.0.1",
      deployedAt: "2026-11-29T09:00:00Z",
      approvedAt: "2026-11-29T09:10:00Z",
      status: "Approved"
    })
  ];

  assert.equal(filterDeploymentsByEnvironment(logs, "ALL").length, 2);
  assert.equal(filterDeploymentsByEnvironment(logs, "Staging").length, 1);
  assert.throws(
    () => filterDeploymentsByEnvironment(logs, "Production"),
    /Unsupported environment filter/
  );
});
