// Matches the server's existing channel names, e.g. ᴏғғ-ᴛᴏᴘɪᴄ and ʀᴜʟᴇs:
// "f" uses ғ, and "s" and "x" stay as they are.
const SMALL_CAPS: Record<string, string> = {
  a: 'ᴀ',
  b: 'ʙ',
  c: 'ᴄ',
  d: 'ᴅ',
  e: 'ᴇ',
  f: 'ғ',
  g: 'ɢ',
  h: 'ʜ',
  i: 'ɪ',
  j: 'ᴊ',
  k: 'ᴋ',
  l: 'ʟ',
  m: 'ᴍ',
  n: 'ɴ',
  o: 'ᴏ',
  p: 'ᴘ',
  q: 'ǫ',
  r: 'ʀ',
  s: 's',
  t: 'ᴛ',
  u: 'ᴜ',
  v: 'ᴠ',
  w: 'ᴡ',
  x: 'x',
  y: 'ʏ',
  z: 'ᴢ',
};

/** Converts plain letters to small caps, leaving everything else alone. */
export const toSmallCaps = (text: string) =>
  text.replace(
    /[a-z]/gi,
    (letter) => SMALL_CAPS[letter.toLowerCase()] ?? letter
  );

const LEADING_EMOJI =
  /^\s*((?:\p{Extended_Pictographic}|\p{Emoji_Modifier}|\u200d|\ufe0f)*)\s*/u;

/** Formats a category like the existing ones, e.g. `💬 chat` -> `💬「CHAT」`. */
export const toCategoryName = (name: string) => {
  const [prefix = '', emoji = ''] = LEADING_EMOJI.exec(name) ?? [];
  const title = name
    .slice(prefix.length)
    .replace(/^「|」$/g, '')
    .trim()
    .toUpperCase();

  return title ? `${emoji}「${title}」` : name;
};
