const { v4: uuidv4 } = require('uuid');

class ReadWriteLock {
  constructor() {
    this.readers = 0;
    this.writer = false;
    this.pendingWrites = [];
    this.pendingReads = [];
  }

  async acquireRead() {
    return new Promise((resolve) => {
      if (this.writer || this.pendingWrites.length > 0) {
        this.pendingReads.push(resolve);
      } else {
        this.readers++;
        resolve();
      }
    });
  }

  async acquireWrite() {
    return new Promise((resolve) => {
      if (this.writer || this.readers > 0) {
        this.pendingWrites.push(resolve);
      } else {
        this.writer = true;
        resolve();
      }
    });
  }

  releaseRead() {
    this.readers--;
    if (this.readers === 0 && this.pendingWrites.length > 0) {
      this.writer = true;
      const resolve = this.pendingWrites.shift();
      resolve();
    }
  }

  releaseWrite() {
    this.writer = false;
    if (this.pendingWrites.length > 0) {
      this.writer = true;
      const resolve = this.pendingWrites.shift();
      resolve();
    } else {
      while (this.pendingReads.length > 0) {
        this.readers++;
        const resolve = this.pendingReads.shift();
        resolve();
      }
    }
  }

  async withRead(fn) {
    try {
      await this.acquireRead();
      return await fn();
    } finally {
      this.releaseRead();
    }
  }

  async withWrite(fn) {
    try {
      await this.acquireWrite();
      return await fn();
    } finally {
      this.releaseWrite();
    }
  }
}

class TaskQueue {
  constructor(concurrency = 1) {
    this.queue = [];
    this.running = 0;
    this.concurrency = concurrency;
  }

  enqueue(task) {
    return new Promise((resolve, reject) => {
      this.queue.push({
        task,
        resolve,
        reject,
        id: uuidv4()
      });
      this.processNext();
    });
  }

  async processNext() {
    if (this.running >= this.concurrency || this.queue.length === 0) {
      return;
    }

    const { task, resolve, reject, id } = this.queue.shift();
    this.running++;

    try {
      const result = await task();
      resolve(result);
    } catch (error) {
      reject(error);
    } finally {
      this.running--;
      this.processNext();
    }
  }

  getPendingCount() {
    return this.queue.length;
  }

  getRunningCount() {
    return this.running;
  }
}

class KeyedLock {
  constructor() {
    this.locks = new Map();
  }

  async acquire(key) {
    if (!this.locks.has(key)) {
      this.locks.set(key, {
        queue: [],
        locked: false
      });
    }

    const lock = this.locks.get(key);

    return new Promise((resolve) => {
      if (!lock.locked) {
        lock.locked = true;
        resolve();
      } else {
        lock.queue.push(resolve);
      }
    });
  }

  release(key) {
    const lock = this.locks.get(key);
    if (!lock) return;

    if (lock.queue.length > 0) {
      const resolve = lock.queue.shift();
      resolve();
    } else {
      lock.locked = false;
      if (lock.queue.length === 0) {
        this.locks.delete(key);
      }
    }
  }

  async withLock(key, fn) {
    try {
      await this.acquire(key);
      return await fn();
    } finally {
      this.release(key);
    }
  }

  isLocked(key) {
    const lock = this.locks.get(key);
    return lock ? lock.locked : false;
  }
}

class Cache {
  constructor(ttl = 30000) {
    this.cache = new Map();
    this.ttl = ttl;
  }

  set(key, value, ttl = this.ttl) {
    const expires = Date.now() + ttl;
    this.cache.set(key, { value, expires });
  }

  get(key) {
    const entry = this.cache.get(key);
    if (!entry) return null;

    if (Date.now() > entry.expires) {
      this.cache.delete(key);
      return null;
    }

    return entry.value;
  }

  delete(key) {
    this.cache.delete(key);
  }

  has(key) {
    const entry = this.cache.get(key);
    if (!entry) return false;
    if (Date.now() > entry.expires) {
      this.cache.delete(key);
      return false;
    }
    return true;
  }

  clear() {
    this.cache.clear();
  }

  cleanup() {
    const now = Date.now();
    for (const [key, entry] of this.cache.entries()) {
      if (now > entry.expires) {
        this.cache.delete(key);
      }
    }
  }
}

const globalRWLock = new ReadWriteLock();
const idempotencyCache = new Cache(60000);
const keyedLocks = new KeyedLock();

const withReadLock = (fn) => globalRWLock.withRead(fn);
const withWriteLock = (fn) => globalRWLock.withWrite(fn);
const withKeyedLock = (key, fn) => keyedLocks.withLock(key, fn);

module.exports = {
  ReadWriteLock,
  TaskQueue,
  KeyedLock,
  Cache,
  globalRWLock,
  idempotencyCache,
  keyedLocks,
  withReadLock,
  withWriteLock,
  withKeyedLock
};
