import type { Command } from '../core/command.ts';

import ban from './moderation/ban.ts';
import kick from './moderation/kick.ts';
import purge from './moderation/purge.ts';
import timeout from './moderation/timeout.ts';
import unban from './moderation/unban.ts';

import poll from './utility/poll.ts';
import remind from './utility/remind.ts';
import serverinfo from './utility/serverinfo.ts';
import userinfo from './utility/userinfo.ts';

import eightBall from './fun/8ball.ts';
import coinflip from './fun/coinflip.ts';
import roll from './fun/roll.ts';
import trivia from './fun/trivia.ts';

export const commands: Command[] = [
  ban,
  kick,
  purge,
  timeout,
  unban,
  poll,
  remind,
  serverinfo,
  userinfo,
  eightBall,
  coinflip,
  roll,
  trivia,
];

export const commandsByName = new Map(
  commands.map((command) => [command.data.name, command])
);
