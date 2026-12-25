import type { Command } from '../core/command.ts';

export const commands: Command[] = [];

export const commandsByName = new Map(
  commands.map((command) => [command.data.name, command])
);
