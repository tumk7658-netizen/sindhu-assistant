import {
  SindhuLiveTvAdapter,
} from "./ecosystem-contract";

export class SindhuLiveTvController {
  constructor(
    private readonly adapter: SindhuLiveTvAdapter
  ) {}

  async startBroadcast(
    channelId: string,
    masterAuthenticated: boolean
  ): Promise<boolean> {
    if (!masterAuthenticated || !channelId.trim()) {
      return false;
    }

    return this.adapter.startBroadcast(channelId);
  }

  async stopBroadcast(
    channelId: string,
    masterAuthenticated: boolean
  ): Promise<boolean> {
    if (!masterAuthenticated || !channelId.trim()) {
      return false;
    }

    return this.adapter.stopBroadcast(channelId);
  }

  async playStream(
    channelId: string,
    streamUrl: string,
    masterAuthenticated: boolean
  ): Promise<boolean> {
    if (!masterAuthenticated || !channelId.trim()) {
      return false;
    }

    let parsed: URL;

    try {
      parsed = new URL(streamUrl);
    } catch {
      return false;
    }

    if (
      parsed.protocol !== "https:" &&
      parsed.protocol !== "http:"
    ) {
      return false;
    }

    return this.adapter.playStream(channelId, parsed.toString());
  }
}
