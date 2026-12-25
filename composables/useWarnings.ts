import { randomUUID } from 'node:crypto';
import { createJsonFile } from './useJsonFile.ts';

export interface Warning {
  id: string;
  userId: string;
  moderatorId: string;
  reason: string;
  createdAt: number;
}

export const createWarningStore = (file: URL) => {
  const json = createJsonFile(file);
  let data: Record<string, Warning[]> = {};

  const guild = (guildId: string) => (data[guildId] ??= []);
  const persist = () => json.write(data);

  return {
    async load() {
      const parsed = await json.read();
      data =
        parsed && typeof parsed === 'object'
          ? (parsed as Record<string, Warning[]>)
          : {};
    },

    async add(guildId: string, warning: Omit<Warning, 'id' | 'createdAt'>) {
      const created = {
        ...warning,
        id: randomUUID().slice(0, 8),
        createdAt: Date.now(),
      };

      guild(guildId).push(created);
      await persist();

      return created;
    },

    /** Newest first. */
    all(guildId: string) {
      return [...guild(guildId)].sort((a, b) => b.createdAt - a.createdAt);
    },

    forUser(guildId: string, userId: string) {
      return this.all(guildId).filter((warning) => warning.userId === userId);
    },

    async remove(guildId: string, id: string) {
      const list = guild(guildId);
      const index = list.findIndex((warning) => warning.id === id);

      if (index === -1) return undefined;

      const [removed] = list.splice(index, 1);
      await persist();

      return removed;
    },
  };
};

export const warnings = createWarningStore(
  new URL('../storage/warnings.json', import.meta.url)
);
