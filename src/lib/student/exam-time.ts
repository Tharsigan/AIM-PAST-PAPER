export function getRemainingSeconds(deadline: string, now = Date.now()) {
  const deadlineMilliseconds = Date.parse(deadline);
  if (!Number.isFinite(deadlineMilliseconds) || !Number.isFinite(now)) {
    throw new Error("The examination deadline is invalid.");
  }
  return Math.max(0, Math.ceil((deadlineMilliseconds - now) / 1000));
}

export function formatRemainingTime(totalSeconds: number) {
  if (!Number.isInteger(totalSeconds) || totalSeconds < 0) {
    throw new Error(
      "Remaining examination time must be a non-negative integer.",
    );
  }
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}
