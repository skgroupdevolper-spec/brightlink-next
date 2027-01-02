import { AsyncLocalStorage } from 'node:async_hooks';

/** Set while a person waits in the admin for a picture (Regenerate cover): our AI then does that work before
 *  background articles and pictures (the calls say so with the x-bl-person header). */
export const personWaiting = new AsyncLocalStorage<boolean>();
export const personHeader = (): Record<string, string> => (personWaiting.getStore() ? { 'x-bl-person': '1' } : {});
