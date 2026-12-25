export class JobQueue {
  constructor() {
    this.tail = Promise.resolve();
  }

  enqueue(task) {
    const run = async () => task();
    const next = this.tail.then(run, run);
    this.tail = next.catch(() => undefined);
    return next;
  }
}
