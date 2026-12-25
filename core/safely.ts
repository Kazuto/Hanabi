/**
 * Wraps an async event listener so a failure is logged with context
 * instead of surfacing as an unhandled rejection.
 */
export default <Args extends unknown[]>(
    name: string,
    listener: (...args: Args) => Promise<unknown>
  ) =>
  (...args: Args) => {
    listener(...args).catch((error) => console.error(`${name} failed:`, error));
  };
