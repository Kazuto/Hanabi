import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';

/** A JSON file that is written atomically, one write at a time. */
export const createJsonFile = (file: URL) => {
  let writing: Promise<void> = Promise.resolve();

  const write = async (data: unknown) => {
    const temp = new URL(`${file.href}.tmp`);

    await mkdir(new URL('.', file), { recursive: true });
    await writeFile(temp, JSON.stringify(data, null, 2));
    await rename(temp, file);
  };

  return {
    /** Resolves to `undefined` if the file doesn't exist yet. */
    async read(): Promise<unknown> {
      try {
        return JSON.parse(await readFile(file, 'utf8'));
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') return;
        throw error;
      }
    },

    // Chained so two quick changes can't interleave on disk.
    write(data: unknown) {
      return (writing = writing.catch(() => {}).then(() => write(data)));
    },
  };
};
