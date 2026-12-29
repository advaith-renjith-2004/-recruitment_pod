export function isTaskCompleted(task, completedTaskIds = new Set(), submittedCountsByTask = {}) {
  if (!task) return true;
  const normalizedStatus = String(task.status || "").trim().toLowerCase();
  if (normalizedStatus === "completed" || normalizedStatus === "submitted" || task.completed === true) {
    return true;
  }
  if (completedTaskIds && typeof completedTaskIds.has === "function" && completedTaskIds.has(task.id)) {
    return true;
  }

  const target = Number(task.targetCandidates ?? task.targetCount ?? task.target ?? 0);
  const submitted = Number(submittedCountsByTask?.[task.id] ?? task.submittedCount ?? 0);
  return target > 0 && submitted >= target;
}

export function getSubmittedCountsByTask(tasks = [], submissions = []) {
  const counts = {};
  for (const sub of submissions) {
    const count = Array.isArray(sub.candidates) ? sub.candidates.length : Number(sub.submittedCount || 0);
    if (sub.taskId) {
      counts[sub.taskId] = (counts[sub.taskId] || 0) + count;
    } else if (sub.taskTitle) {
      const matchedTask = tasks.find((t) => t.title === sub.taskTitle);
      if (matchedTask) {
        counts[matchedTask.id] = (counts[matchedTask.id] || 0) + count;
      }
    }
  }
  return counts;
}
