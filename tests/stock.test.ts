import { addStock, isRunningLow, isWholeNumber, removeAmount, removeOne, stockStatus } from '@/logic/stock';

describe('isWholeNumber', () => {
  it('accepts 0 and positive integers', () => {
    expect(isWholeNumber(0)).toBe(true);
    expect(isWholeNumber(12)).toBe(true);
  });

  it('rejects negatives, fractions and non-numbers', () => {
    expect(isWholeNumber(-1)).toBe(false);
    expect(isWholeNumber(1.5)).toBe(false);
    expect(isWholeNumber(NaN)).toBe(false);
    expect(isWholeNumber(Infinity)).toBe(false);
  });
});

describe('isRunningLow', () => {
  it('with minimum 0, is only low at 0', () => {
    expect(isRunningLow(0, 0)).toBe(true);
    expect(isRunningLow(1, 0)).toBe(false);
  });

  it('is low at or below the minimum', () => {
    expect(isRunningLow(1, 2)).toBe(true);
    expect(isRunningLow(2, 2)).toBe(true);
    expect(isRunningLow(3, 2)).toBe(false);
  });
});

describe('stockStatus', () => {
  it('is "out" at 0, whatever the minimum', () => {
    expect(stockStatus(0, 0)).toBe('out');
    expect(stockStatus(0, 3)).toBe('out');
  });

  it('is "low" at or below the minimum, above 0', () => {
    expect(stockStatus(1, 2)).toBe('low');
    expect(stockStatus(2, 2)).toBe('low');
  });

  it('is "ok" above the minimum', () => {
    expect(stockStatus(3, 2)).toBe('ok');
    expect(stockStatus(1, 0)).toBe('ok');
  });
});

describe('addStock', () => {
  it('adds the amount', () => {
    expect(addStock(3, 1)).toBe(4);
    expect(addStock(0, 6)).toBe(6);
  });

  it('refuses amounts that are not whole numbers of at least 1', () => {
    expect(() => addStock(3, 0)).toThrow();
    expect(() => addStock(3, -2)).toThrow();
    expect(() => addStock(3, 1.5)).toThrow();
  });
});

describe('removeOne', () => {
  it('removes exactly one', () => {
    expect(removeOne(3)).toEqual({ kind: 'removed', newQuantity: 2 });
    expect(removeOne(1)).toEqual({ kind: 'removed', newQuantity: 0 });
  });

  it('never goes below 0', () => {
    expect(removeOne(0)).toEqual({ kind: 'alreadyZero' });
  });
});

describe('removeAmount (manual "How many did you remove?")', () => {
  it('subtracts the amount', () => {
    expect(removeAmount(5, 2)).toEqual({ kind: 'removed', newQuantity: 3 });
  });

  it('can remove everything that is in stock', () => {
    expect(removeAmount(5, 5)).toEqual({ kind: 'removed', newQuantity: 0 });
  });

  it('reports a removal larger than the stock instead of going below 0', () => {
    expect(removeAmount(2, 5)).toEqual({ kind: 'moreThanInStock', inStock: 2 });
  });

  it('reports when the item is already at 0', () => {
    expect(removeAmount(0, 1)).toEqual({ kind: 'alreadyZero' });
  });

  it('refuses amounts that are not whole numbers of at least 1', () => {
    expect(() => removeAmount(5, 0)).toThrow();
    expect(() => removeAmount(5, 2.5)).toThrow();
  });
});
