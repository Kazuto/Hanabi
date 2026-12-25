import assert from 'node:assert/strict';
import { test } from 'node:test';
import { commands } from './index.ts';
import questions from './fun/triviaQuestions.ts';

test('every command passes Discord validation', () => {
  // toJSON() runs the builders' validation (name format, lengths, limits).
  for (const command of commands) {
    assert.doesNotThrow(() => command.data.toJSON(), command.data.name);
  }
});

test('command names are unique', () => {
  const names = commands.map((command) => command.data.name);
  assert.equal(new Set(names).size, names.length);
});

test('trivia answers fit on buttons and are distinct', () => {
  for (const { question, answer, wrong } of questions) {
    const options = [answer, ...wrong];

    assert.equal(new Set(options).size, 4, question);
    for (const option of options) assert.ok(option.length <= 80, option);
  }
});
