export class DelayedSaver<K, V> {
  private readonly pending = new Map<K, { timer: ReturnType<typeof setTimeout>; value: V }>()

  constructor(
    private readonly save: (key: K, value: V) => void,
    private readonly delay: number
  ) {}

  schedule(key: K, value: V): void {
    clearTimeout(this.pending.get(key)?.timer)
    this.pending.set(key, { timer: setTimeout(() => this.saveNow(key), this.delay), value })
  }

  flush(): void {
    for (const key of [...this.pending.keys()]) {
      this.saveNow(key)
    }
  }

  private saveNow(key: K): void {
    const item = this.pending.get(key)
    if (item) {
      clearTimeout(item.timer)
      this.pending.delete(key)
      this.save(key, item.value)
    }
  }
}
