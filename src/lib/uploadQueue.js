// Очередь загрузок файлов: одновременно на сервер уходит не больше `limit` запросов.
// Бэкенд обрабатывает картинки в пуле libuv на 4 потока, поэтому пачка из десятков
// одновременных загрузок занимает все потоки и в очередь встаёт даже логин
// (инцидент 10.12: 70 файлов в фотогалерее акции).
export const UPLOAD_CONCURRENCY = 2;

// Выполняет worker для каждого элемента, держа в работе не больше limit задач.
// Очередь не прерывается из-за одного сбойного файла: ошибку ловит сам worker.
// onProgress(done, total) вызывается после каждого завершённого элемента.
export async function runUploadQueue(items, worker, { limit = UPLOAD_CONCURRENCY, onProgress } = {}) {
  const total = items.length;
  const results = new Array(total);
  let next = 0;
  let done = 0;

  const run = async () => {
    while (next < total) {
      const index = next++;
      results[index] = await worker(items[index], index);
      done += 1;
      onProgress?.(done, total);
    }
  };

  const workers = Math.max(1, Math.min(limit, total));
  await Promise.all(Array.from({ length: workers }, run));
  return results;
}
