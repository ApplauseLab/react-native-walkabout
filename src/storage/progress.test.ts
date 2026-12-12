import { load, save } from './progress';
import type { Tour, ShowOffStorage } from '../types';

const tour: Tour = {
  id: 'welcome',
  version: 2,
  steps: [
    { id: 'a', title: 'A' },
    { id: 'b', title: 'B' },
  ],
};

function memory(
  initial?: string
): ShowOffStorage & { value: string | undefined } {
  const store = {
    value: initial,
    get: () => store.value,
    set: (_key: string, value: string) => {
      store.value = value;
    },
  };
  return store;
}

const flush = () =>
  new Promise<void>((resolve) => setImmediate(() => resolve()));

describe('progress', () => {
  it('round-trips through storage', async () => {
    const storage = memory();
    save(storage, tour, { status: 'active', index: 1 });
    await flush();
    expect(await load(storage, tour)).toEqual({ status: 'active', index: 1 });
  });

  it('works with async storage', async () => {
    const value = JSON.stringify({ status: 'complete', index: 0, version: 2 });
    const storage: ShowOffStorage = {
      get: async () => value,
      set: async () => {},
    };
    expect(await load(storage, tour)).toEqual({ status: 'complete', index: 0 });
  });

  it('orders writes for one tour and reads the newest queued progress', async () => {
    const writes: (() => void)[] = [];
    const persisted = memory();
    const storage: ShowOffStorage = {
      get: persisted.get,
      set: (key, value) =>
        new Promise<void>((resolve) => {
          writes.push(() => {
            persisted.set(key, value);
            resolve();
          });
        }),
    };
    save(storage, tour, { status: 'active', index: 0 });
    save(storage, tour, { status: 'complete', index: 1 });
    await flush();
    expect(await load(storage, tour)).toEqual({ status: 'complete', index: 1 });
    expect(writes).toHaveLength(1);
    writes[0]?.();
    await flush();
    expect(writes).toHaveLength(2);
    writes[1]?.();
    await flush();
    expect(await load(storage, tour)).toEqual({ status: 'complete', index: 1 });
    expect(await load(persisted, tour)).toEqual({
      status: 'complete',
      index: 1,
    });
  });

  it('continues saving after a previous write fails', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const storage = memory();
      const write = jest.spyOn(storage, 'set').mockImplementationOnce(() => {
        throw new Error('offline');
      });
      save(storage, tour, { status: 'active', index: 0 });
      save(storage, tour, { status: 'skip', index: 0 });
      await flush();
      expect(write).toHaveBeenCalledTimes(2);
      expect(await load(storage, tour)).toEqual({ status: 'skip', index: 0 });
    } finally {
      warn.mockRestore();
    }
  });

  it.each([
    ['nothing', undefined],
    ['broken JSON', '{'],
    [
      'another version',
      JSON.stringify({ status: 'active', index: 0, version: 1 }),
    ],
    [
      'an unknown status',
      JSON.stringify({ status: 'done', index: 0, version: 2 }),
    ],
    [
      'an index past the last step',
      JSON.stringify({ status: 'active', index: 2, version: 2 }),
    ],
  ])('treats %s as no progress', async (_name, value) => {
    expect(await load(memory(value), tour)).toBeNull();
  });

  it('treats a failing read as no progress', async () => {
    const storage: ShowOffStorage = {
      get: () => Promise.reject(new Error('offline')),
      set: () => {},
    };
    expect(await load(storage, tour)).toBeNull();
  });

  it('reports a failing write in development without throwing', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const storage: ShowOffStorage = {
      get: () => null,
      set: () => Promise.reject(new Error('full')),
    };
    save(storage, tour, { status: 'skip', index: 0 });
    await flush();
    expect(warn).toHaveBeenCalledWith(
      '[show-off] Could not save progress',
      expect.any(Error)
    );
    warn.mockRestore();
  });
});
