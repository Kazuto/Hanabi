import { MessageFlags } from 'discord.js';
import type {
  AutocompleteInteraction,
  ChatInputCommandInteraction,
  RESTPostAPIChatInputApplicationCommandsJSONBody,
} from 'discord.js';

export interface Command {
  data: {
    name: string;
    toJSON(): RESTPostAPIChatInputApplicationCommandsJSONBody;
  };
  execute(interaction: ChatInputCommandInteraction<'cached'>): Promise<unknown>;
  autocomplete?(
    interaction: AutocompleteInteraction<'cached'>
  ): Promise<unknown>;
}

export const ephemeral = (content: string) =>
  ({ content, flags: MessageFlags.Ephemeral }) as const;
