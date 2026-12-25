import type { VoiceState } from 'discord.js';
import { handleTempVoice } from '../composables/useTempVoice.ts';

export default async (oldState: VoiceState, newState: VoiceState) => {
  await handleTempVoice(oldState, newState);
};
