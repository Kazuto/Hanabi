import { DiscordAPIError, RESTJSONErrorCodes } from 'discord.js';
import type { Interaction } from 'discord.js';
import { commandsByName } from '../commands/index.ts';
import { ephemeral } from '../core/command.ts';

const describeError = (error: unknown) =>
  error instanceof DiscordAPIError &&
  error.code === RESTJSONErrorCodes.MissingPermissions
    ? "I don't have the permissions I need to do that here."
    : 'Something went wrong while running that command.';

export default async (interaction: Interaction) => {
  // All commands are guild-only, so the guild and member are always cached.
  if (!interaction.inCachedGuild()) return;

  if (interaction.isAutocomplete()) {
    const command = commandsByName.get(interaction.commandName);

    await command?.autocomplete?.(interaction).catch((error) => {
      console.error(
        `Autocomplete for /${interaction.commandName} failed:`,
        error
      );
    });

    return;
  }

  if (!interaction.isChatInputCommand()) return;

  const command = commandsByName.get(interaction.commandName);

  if (!command) return;

  try {
    await command.execute(interaction);
  } catch (error) {
    console.error(`/${interaction.commandName} failed:`, error);

    const message = describeError(error);

    // A deferred reply is still showing "thinking…", so replace that.
    await (
      interaction.replied
        ? interaction.followUp(ephemeral(message))
        : interaction.deferred
          ? interaction.editReply(message)
          : interaction.reply(ephemeral(message))
    ).catch(() => {});
  }
};
