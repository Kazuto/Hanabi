import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';

export default defineConfig(
  globalIgnores(['storage/']),
  js.configs.recommended,
  tseslint.configs.recommendedTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      // discord.js objects stringify to mentions, e.g. `${member}` -> <@123>.
      '@typescript-eslint/restrict-template-expressions': [
        'error',
        {
          allow: [
            {
              from: 'package',
              package: 'discord.js',
              name: [
                'User',
                'GuildMember',
                'Role',
                'TextChannel',
                'NewsChannel',
                'VoiceChannel',
                'StageChannel',
                'ThreadChannel',
              ],
            },
          ],
        },
      ],
      // node:test handles the promises returned by describe() and test().
      '@typescript-eslint/no-floating-promises': [
        'error',
        {
          allowForKnownSafeCalls: [
            {
              from: 'package',
              package: 'node:test',
              name: ['describe', 'test', 'it', 'before', 'after'],
            },
          ],
        },
      ],
    },
  },
  {
    files: ['**/*.js'],
    extends: [tseslint.configs.disableTypeChecked],
  },
  prettier
);
