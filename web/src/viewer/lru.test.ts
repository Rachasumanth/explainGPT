import { describe, expect, it } from 'vitest';
import { Lru } from './lru';

describe('Lru', () => {
  it('evicts the least recently used entry and reports it', () => {
    const evicted: string[] = [];
    const lru = new Lru<number>(2, (k) => evicted.push(k));
    lru.set('a', 1);
    lru.set('b', 2);
    lru.get('a');
    lru.set('c', 3);
    expect(evicted).toEqual(['b']);
    expect(lru.has('a') && lru.has('c') && !lru.has('b')).toBe(true);
  });

  it('evicts the old value when a key is overwritten, so bitmaps get closed', () => {
    const evicted: number[] = [];
    const lru = new Lru<number>(3, (_k, v) => evicted.push(v));
    lru.set('a', 1);
    lru.set('a', 2);
    expect(evicted).toEqual([1]);
    expect(lru.get('a')).toBe(2);
    expect(lru.size).toBe(1);
  });

  it('never holds more than its capacity and clear evicts everything', () => {
    const evicted: string[] = [];
    const lru = new Lru<number>(300, (k) => evicted.push(k));
    for (let i = 0; i < 1500; i++) lru.set(`k${i}`, i);
    expect(lru.size).toBe(300);
    expect(evicted).toHaveLength(1200);
    lru.clear();
    expect(lru.size).toBe(0);
    expect(evicted).toHaveLength(1500);
  });
});
