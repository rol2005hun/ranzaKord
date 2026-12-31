import type { StaggerOptions } from '../types/stream.server.types';

export function raceStaggered<T>(
  tasks: Array<() => Promise<T>>,
  { initialCount, batchSize, delayMs }: StaggerOptions
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const errors: unknown[] = [];
    let nextIndex = 0;
    let isSettled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const startNext = (count: number): void => {
      clearTimeout(timer);
      const batch = tasks.slice(nextIndex, nextIndex + count);
      nextIndex += batch.length;
      if (nextIndex < tasks.length) {
        timer = setTimeout(() => startNext(batchSize), delayMs);
      }
      batch.forEach((task) => {
        task().then(handleSuccess, handleFailure);
      });
    };

    const handleSuccess = (value: T): void => {
      isSettled = true;
      clearTimeout(timer);
      resolve(value);
    };

    const handleFailure = (error: unknown): void => {
      errors.push(error);
      if (isSettled) return;
      if (errors.length === tasks.length) {
        reject(new AggregateError(errors, 'Every task failed'));
      } else if (nextIndex < tasks.length) {
        startNext(batchSize);
      }
    };

    if (tasks.length === 0) {
      reject(new AggregateError(errors, 'There is no task to run'));
      return;
    }
    startNext(initialCount);
  });
}
