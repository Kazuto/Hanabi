export interface Dice {
  count: number;
  sides: number;
  modifier: number;
}

export const MAX_DICE = 100;
export const MAX_SIDES = 1000;

/** Parses dice notation like `d20`, `2d6` or `3d8+2`. */
export const parseDice = (input: string): Dice | null => {
  const match = /^(\d*)d(\d+)([+-]\d+)?$/i.exec(input.replace(/\s+/g, ''));

  if (!match) return null;

  const [, count, sides = '0', modifier] = match;
  const dice = {
    count: count ? Number(count) : 1,
    sides: Number(sides),
    modifier: modifier ? Number(modifier) : 0,
  };

  if (dice.count < 1 || dice.count > MAX_DICE) return null;
  if (dice.sides < 2 || dice.sides > MAX_SIDES) return null;
  if (Math.abs(dice.modifier) > MAX_SIDES) return null;

  return dice;
};

export const rollDice = (
  { count, sides, modifier }: Dice,
  random: () => number = Math.random
) => {
  const rolls = Array.from(
    { length: count },
    () => Math.floor(random() * sides) + 1
  );

  return {
    rolls,
    total: rolls.reduce((sum, roll) => sum + roll, modifier),
  };
};
