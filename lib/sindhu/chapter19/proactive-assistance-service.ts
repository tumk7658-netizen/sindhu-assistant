import {
  SindhuGoal,
  SindhuProactiveNotice,
} from "./autonomy-contract";

export class SindhuProactiveAssistanceService {
  private goals = new Map<string, SindhuGoal>();
  private notices = new Map<string, SindhuProactiveNotice>();

  addGoal(
    input: Omit<SindhuGoal, "createdAt">
  ): SindhuGoal {
    const goal: SindhuGoal = {
      ...input,
      createdAt: Date.now(),
    };

    this.goals.set(goal.id, goal);
    return { ...goal };
  }

  getActiveGoals(): SindhuGoal[] {
    return [...this.goals.values()]
      .filter(goal => goal.active)
      .sort((a, b) => b.priority - a.priority)
      .map(goal => ({ ...goal }));
  }

  deactivateGoal(id: string): boolean {
    const goal = this.goals.get(id);
    if (!goal) return false;

    this.goals.set(id, {
      ...goal,
      active: false,
    });

    return true;
  }

  publishNotice(
    input: Omit<SindhuProactiveNotice, "createdAt" | "delivered">
  ): SindhuProactiveNotice {
    const notice: SindhuProactiveNotice = {
      ...input,
      createdAt: Date.now(),
      delivered: false,
    };

    this.notices.set(notice.id, notice);
    return { ...notice };
  }

  markNoticeDelivered(id: string): boolean {
    const notice = this.notices.get(id);
    if (!notice) return false;

    this.notices.set(id, {
      ...notice,
      delivered: true,
    });

    return true;
  }

  getPendingNotices(): SindhuProactiveNotice[] {
    return [...this.notices.values()]
      .filter(notice => !notice.delivered)
      .sort((a, b) => b.createdAt - a.createdAt)
      .map(notice => ({ ...notice }));
  }

  clearNotice(id: string): boolean {
    return this.notices.delete(id);
  }
}
