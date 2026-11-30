const { parsePagination, pageInfo, DEFAULT_LIMIT, MAX_LIMIT } = require('../src/utils/paginate');

describe('parsePagination', () => {
  test('defaults to page 1, 20 per page, nothing skipped', () => {
    expect(DEFAULT_LIMIT).toBe(20);
    expect(MAX_LIMIT).toBe(50);
    expect(parsePagination({})).toEqual({ page: 1, limit: 20, skip: 0 });
    expect(parsePagination()).toEqual({ page: 1, limit: 20, skip: 0 });
  });

  test('reads page and limit (query strings or numbers) and works out how many to skip', () => {
    expect(parsePagination({ page: '3', limit: '10' })).toEqual({ page: 3, limit: 10, skip: 20 });
    expect(parsePagination({ page: 2, limit: 25 })).toEqual({ page: 2, limit: 25, skip: 25 });
  });

  test('limit is capped at 50', () => {
    expect(parsePagination({ limit: '51' }).limit).toBe(50);
    expect(parsePagination({ limit: '100000' }).limit).toBe(50);
    expect(parsePagination({ limit: '50' }).limit).toBe(50);
  });

  test('a caller can ask for a different default and maximum', () => {
    expect(parsePagination({}, { defaultLimit: 30 }).limit).toBe(30);
    expect(parsePagination({ limit: '80' }, { defaultLimit: 30, maxLimit: 40 }).limit).toBe(40);
  });

  test('bad input falls back to the defaults instead of failing', () => {
    for (const bad of ['abc', '', '0', '-5', '2.5', '10px', '1e3', ' ', null, undefined, NaN, [], {}, ['3'], true]) {
      expect(parsePagination({ page: bad, limit: bad })).toEqual({ page: 1, limit: 20, skip: 0 });
    }
  });

  test('a good page with a bad limit (and the other way round) keeps the good one', () => {
    expect(parsePagination({ page: '4', limit: 'abc' })).toEqual({ page: 4, limit: 20, skip: 60 });
    expect(parsePagination({ page: 'abc', limit: '5' })).toEqual({ page: 1, limit: 5, skip: 0 });
  });
});

describe('pageInfo', () => {
  test('total, page and the number of pages (rounded up)', () => {
    expect(pageInfo({ total: 45, page: 2, limit: 20 })).toEqual({ total: 45, page: 2, pages: 3 });
    expect(pageInfo({ total: 40, page: 1, limit: 20 })).toEqual({ total: 40, page: 1, pages: 2 });
    expect(pageInfo({ total: 1, page: 1, limit: 50 })).toEqual({ total: 1, page: 1, pages: 1 });
  });

  test('an empty list has zero pages', () => {
    expect(pageInfo({ total: 0, page: 1, limit: 20 })).toEqual({ total: 0, page: 1, pages: 0 });
  });
});
