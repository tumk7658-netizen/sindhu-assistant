import {
  SindhuUpdateNotice,
  SindhuUpdateProvider,
} from "./ecosystem-contract";

export class SindhuOfficialUpdateAwareness {
  private notices = new Map<string, SindhuUpdateNotice>();

  constructor(
    private readonly provider: SindhuUpdateProvider
  ) {}

  async check(): Promise<SindhuUpdateNotice[]> {
    const updates = await this.provider.checkOfficialUpdates();

    for (const update of updates) {
      if (
        !update.id ||
        !update.product ||
        !update.officialSource
      ) {
        continue;
      }

      this.notices.set(update.id, {
        ...update,
        requiresMasterReview: true,
      });
    }

    return this.getPending();
  }

  getPending(): SindhuUpdateNotice[] {
    return [...this.notices.values()].map(
      notice => ({ ...notice })
    );
  }

  acknowledgeByMaster(
    id: string,
    masterAuthenticated: boolean
  ): boolean {
    if (!masterAuthenticated) return false;
    return this.notices.delete(id);
  }

  // This service only reports official updates.
  // It never installs software automatically.
}
