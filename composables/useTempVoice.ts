import { ChannelType, PermissionFlagsBits } from 'discord.js';
import type { Client, VoiceBasedChannel, VoiceState } from 'discord.js';
import { toSmallCaps } from './useChannelNames.ts';
import { createJsonFile } from './useJsonFile.ts';
import { settings } from './useSettings.ts';

export const createTempVoiceStore = (file: URL) => {
  const json = createJsonFile(file);
  // Channel ID → owner ID.
  let channels: Record<string, string> = {};

  const persist = () => json.write(channels);

  return {
    async load() {
      const parsed = await json.read();
      channels =
        parsed && typeof parsed === 'object'
          ? (parsed as Record<string, string>)
          : {};
    },

    ids() {
      return Object.keys(channels);
    },

    has(channelId: string) {
      return channelId in channels;
    },

    ownedBy(userId: string) {
      return Object.keys(channels).filter((id) => channels[id] === userId);
    },

    async add(channelId: string, ownerId: string) {
      channels[channelId] = ownerId;
      await persist();
    },

    async remove(channelId: string) {
      delete channels[channelId];
      await persist();
    },
  };
};

export const tempVoice = createTempVoiceStore(
  new URL('../storage/temp-voice.json', import.meta.url)
);

// Joining the lobby twice in a row shouldn't create two channels.
const creating = new Set<string>();

const deleteIfEmpty = async (channel: VoiceBasedChannel) => {
  if (channel.members.some((member) => !member.user.bot)) return;

  await channel.delete('Temporary voice channel is empty');
  await tempVoice.remove(channel.id);
};

const createFor = async (state: VoiceState) => {
  const { member, channel: lobby, guild } = state;

  if (!member || !lobby || creating.has(member.id)) return;

  // Someone who already has a channel goes back to it.
  const existing = tempVoice
    .ownedBy(member.id)
    .map((id) => guild.channels.cache.get(id))
    .find((channel): channel is VoiceBasedChannel => !!channel?.isVoiceBased());

  if (existing) {
    await member.voice.setChannel(existing);
    return;
  }

  creating.add(member.id);

  try {
    const inherited =
      lobby.parent?.permissionOverwrites.cache.map((overwrite) => ({
        id: overwrite.id,
        type: overwrite.type,
        allow: overwrite.allow,
        deny: overwrite.deny,
      })) ?? [];

    const name = `${member.displayName}'s channel`;
    const channel = await guild.channels.create({
      name: (settings.restyle(guild.id) ? toSmallCaps(name) : name).slice(
        0,
        100
      ),
      type: ChannelType.GuildVoice,
      parent: lobby.parentId,
      // The owner may rename it, set a limit and move people out.
      permissionOverwrites: [
        ...inherited.filter((overwrite) => overwrite.id !== member.id),
        {
          id: member.id,
          allow: [
            PermissionFlagsBits.ManageChannels,
            PermissionFlagsBits.MoveMembers,
          ],
        },
      ],
      reason: `Temporary voice channel for ${member.user.username}`,
    });

    await tempVoice.add(channel.id, member.id);

    // They may have left the lobby while the channel was being created.
    await member.voice.setChannel(channel).catch(() => deleteIfEmpty(channel));
  } finally {
    creating.delete(member.id);
  }
};

export const handleTempVoice = async (
  oldState: VoiceState,
  newState: VoiceState
) => {
  if (
    newState.channelId &&
    newState.channelId !== oldState.channelId &&
    newState.channelId === settings.channel(newState.guild.id, 'tempVoice')
  ) {
    await createFor(newState);
  }

  if (
    oldState.channel &&
    oldState.channelId !== newState.channelId &&
    tempVoice.has(oldState.channel.id)
  ) {
    await deleteIfEmpty(oldState.channel);
  }
};

/** Removes channels that emptied out while I was offline. */
export const cleanUpTempVoice = async (client: Client) => {
  for (const id of tempVoice.ids()) {
    const channel = client.channels.cache.get(id);

    if (channel?.isVoiceBased()) await deleteIfEmpty(channel);
    else await tempVoice.remove(id);
  }
};
