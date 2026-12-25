import {
  ChannelType,
  GuildScheduledEventEntityType,
  GuildScheduledEventPrivacyLevel,
  PermissionFlagsBits,
  SlashCommandBuilder,
  time,
  TimestampStyles,
} from 'discord.js';
import { ephemeral } from '../../core/command.ts';
import type { Command } from '../../core/command.ts';
import {
  gameNights,
  parseDay,
  parseTime,
} from '../../composables/useGameNights.ts';
import { settingChannel, settings } from '../../composables/useSettings.ts';
import {
  addDays,
  dateKey,
  fromLocalTime,
  localTime,
} from '../../composables/useTime.ts';

const SUGGESTED_DAYS = 14;

// Calendar dates are built in UTC, so they're also formatted in UTC.
const dayLabel = new Intl.DateTimeFormat('en-US', {
  weekday: 'long',
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});

const startLabel = (timeZone: string) =>
  new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone,
  });

export default {
  data: new SlashCommandBuilder()
    .setName('gamenight')
    .setDescription('Plan a game night as a Discord event')
    .addSubcommand((subcommand) =>
      subcommand
        .setName('plan')
        .setDescription('Plan a game night')
        .addStringOption((option) =>
          option
            .setName('game')
            .setDescription('What you want to play')
            .setMaxLength(90)
            .setRequired(true)
        )
        .addStringOption((option) =>
          option
            .setName('day')
            .setDescription('E.g. today, friday or 27.12.')
            .setAutocomplete(true)
            .setRequired(true)
        )
        .addStringOption((option) =>
          option.setName('time').setDescription('E.g. 20:00').setRequired(true)
        )
        .addChannelOption((option) =>
          option
            .setName('channel')
            .setDescription('Voice channel to meet in')
            .addChannelTypes(ChannelType.GuildVoice)
        )
        .addStringOption((option) =>
          option
            .setName('details')
            .setDescription('Anything people should know')
            .setMaxLength(500)
        )
    )
    .addSubcommand((subcommand) =>
      subcommand
        .setName('cancel')
        .setDescription('Cancel a game night you planned')
        .addStringOption((option) =>
          option
            .setName('event')
            .setDescription('The game night to cancel')
            .setAutocomplete(true)
            .setRequired(true)
        )
    ),

  async execute(interaction) {
    const { guild, member, user } = interaction;

    if (interaction.options.getSubcommand() === 'cancel') {
      const night = gameNights
        .upcoming(guild.id)
        .find(
          ({ eventId }) =>
            eventId === interaction.options.getString('event', true)
        );

      if (!night) {
        return interaction.reply(ephemeral("I couldn't find that game night."));
      }

      if (
        night.createdBy !== user.id &&
        !member.permissions.has(PermissionFlagsBits.ManageEvents)
      ) {
        return interaction.reply(
          ephemeral(
            'Only whoever planned it (or someone with Manage Events) can cancel it.'
          )
        );
      }

      await interaction.deferReply();
      await guild.scheduledEvents.delete(night.eventId).catch(() => {});
      await gameNights.remove(night.eventId);

      return interaction.editReply(
        `❌ **${night.name}** on ${time(Math.floor(night.startsAt / 1000), TimestampStyles.FullDateShortTime)} is cancelled.`
      );
    }

    const now = Date.now();
    const timezone = settings.timezone(guild.id);
    const day = parseDay(
      interaction.options.getString('day', true),
      localTime(now, timezone)
    );
    const clock = parseTime(interaction.options.getString('time', true));

    if (!day || !clock) {
      return interaction.reply(
        ephemeral(
          'Give me a day like `friday` or `27.12.` and a time like `20:00`.'
        )
      );
    }

    const startsAt = fromLocalTime({ ...day, ...clock }, timezone);

    if (startsAt <= now + 60_000) {
      return interaction.reply(
        ephemeral("That's in the past. Pick a later time.")
      );
    }

    const channel =
      interaction.options.getChannel('channel', false, [
        ChannelType.GuildVoice,
      ]) ?? settingChannel(guild, 'gameNight');

    if (!channel?.isVoiceBased()) {
      return interaction.reply(ephemeral('Pick a voice channel to meet in.'));
    }

    await interaction.deferReply();

    const name = `🎮 ${interaction.options.getString('game', true)}`;
    const event = await guild.scheduledEvents.create({
      name,
      scheduledStartTime: startsAt,
      privacyLevel: GuildScheduledEventPrivacyLevel.GuildOnly,
      entityType: GuildScheduledEventEntityType.Voice,
      channel,
      description:
        interaction.options.getString('details') ??
        `Planned by ${member.displayName}`,
      reason: `Game night planned by ${user.username}`,
    });

    await gameNights.add({
      eventId: event.id,
      guildId: guild.id,
      channelId: interaction.channelId,
      name,
      startsAt,
      createdBy: user.id,
    });

    const at = Math.floor(startsAt / 1000);

    return interaction.editReply(
      `**${name}** on ${time(at, TimestampStyles.FullDateShortTime)} (${time(at, TimestampStyles.RelativeTime)}) in ${channel}! Click **Interested** and I'll ping you 15 minutes before.\n${event.url}`
    );
  },

  async autocomplete(interaction) {
    const query = interaction.options.getFocused().toLowerCase();
    const timezone = settings.timezone(interaction.guild.id);

    if (interaction.options.getSubcommand() === 'cancel') {
      const label = startLabel(timezone);
      const choices = gameNights
        .upcoming(interaction.guild.id)
        .filter(({ name }) => name.toLowerCase().includes(query))
        .slice(0, 25)
        .map(({ eventId, name, startsAt }) => ({
          name: `${name} · ${label.format(startsAt)}`.slice(0, 100),
          value: eventId,
        }));

      return interaction.respond(choices);
    }

    const today = localTime(Date.now(), timezone);
    const choices = Array.from({ length: SUGGESTED_DAYS }, (_, offset) => {
      const date = addDays(today, offset);
      const label = dayLabel.format(
        Date.UTC(date.year, date.month - 1, date.day)
      );
      const prefix =
        offset === 0 ? 'Today · ' : offset === 1 ? 'Tomorrow · ' : '';

      return { name: `${prefix}${label}`, value: dateKey(date) };
    }).filter(({ name }) => name.toLowerCase().includes(query));

    // Let people type a date that isn't in the list.
    return interaction.respond(
      choices.length || !query ? choices : [{ name: query, value: query }]
    );
  },
} satisfies Command;
