// Derived display value only: never stored in the board or sent to the API.
export function phaseTotal(phase) {
  let total = 0;
  for (const group of phase.groups) {
    for (const task of group.tasks) total += task.cost;
  }
  return total;
}
