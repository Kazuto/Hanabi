import type { Command } from '../core/command.ts';

import ban from './moderation/ban.ts';
import kick from './moderation/kick.ts';
import purge from './moderation/purge.ts';
import timeout from './moderation/timeout.ts';
import unban from './moderation/unban.ts';

export const commands: Command[] = [ban, kick, purge, timeout, unban];

export const commandsByName = new Map(
  commands.map((command) => [command.data.name, command])
);
