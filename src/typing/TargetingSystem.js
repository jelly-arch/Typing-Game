export class TargetingSystem {
  constructor() {
    this.targetId = null;
  }

  lockFirstAvailable(targets = []) {
    if (this.targetId !== null) return { ok: true, targetId: this.targetId, alreadyLocked: true };
    const target = targets.find(item =>
      item &&
      typeof item.id === "string" &&
      item.isAlive !== false &&
      item.status !== "DEFEATED" &&
      Number(item.hp ?? 1) > 0
    );
    if (!target) return { ok: false, reason: "no-valid-target" };
    this.targetId = target.id;
    return { ok: true, targetId: target.id, alreadyLocked: false };
  }

  getCurrentTarget(targets = []) {
    if (this.targetId === null) return null;
    const target = targets.find(item => item?.id === this.targetId) ?? null;
    if (!target || target.isAlive === false || target.status === "DEFEATED" || Number(target.hp ?? 1) <= 0) {
      this.clear();
      return null;
    }
    return this.targetId;
  }

  clear() {
    this.targetId = null;
  }

  snapshot() {
    return Object.freeze({ targetId: this.targetId });
  }
}
