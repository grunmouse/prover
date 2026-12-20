const assert = require('assert');
const { findSubstrings, findDiagSubstrings } = require('../common-array-diff.js');

describe.skip('findDiagSubstrings - эвристика', () => {
    function countCalls(m, n, fn) {
        let calls = 0;
        const a = Array.from({length: m}, (_, i) => i);
        const b = Array.from({length: n}, (_, i) => i);
        const compareAt = (i, j) => {
            calls++;
            return a[i] === b[j];
        };
        const result = fn(m, n, compareAt);
        return { calls, result };
    }

    describe('полное совпадение одинаковых массивов', () => {
        it('должно сделать ровно min(m,n) вызовов', () => {
            const { calls, result } = countCalls(100, 100, findDiagSubstrings);
            assert.strictEqual(calls, 100); // эвристика сработала
            assert.strictEqual(result.length, 1);
            assert.strictEqual(result[0].length, 100);
            assert.strictEqual(result[0].i, 0);
            assert.strictEqual(result[0].j, 0);
        });

        it('классический алгоритм сделал бы m*n вызовов', () => {
            const { calls } = countCalls(100, 100, findSubstrings);
            assert.strictEqual(calls, 10000);
        });
    });

    describe('a — непрерывный подмассив b (со сдвигом)', () => {
        it('эвристика срабатывает на диагонали d = -shift', () => {
            let calls = 0;
            const a = [10, 20, 30, 40, 50];
            const b = [0, 0, 10, 20, 30, 40, 50];
            const compareAt = (i, j) => {
                calls++;
                return a[i] === b[j];
            };
            const result = findDiagSubstrings(a.length, b.length, compareAt);
            assert.strictEqual(calls, 5); // min(5, 7) = 5
            assert.strictEqual(result.length, 1);
            assert.strictEqual(result[0].i, 0);
            assert.strictEqual(result[0].j, 2); // сдвиг на 2
            assert.strictEqual(result[0].length, 5);
        });
    });

    describe('a — подмассив b с начала', () => {
        it('эвристика срабатывает на диагонали d = 0', () => {
            let calls = 0;
            const a = [1, 2, 3];
            const b = [1, 2, 3, 4, 5, 6];
            const compareAt = (i, j) => {
                calls++;
                return a[i] === b[j];
            };
            const result = findDiagSubstrings(a.length, b.length, compareAt);
            assert.strictEqual(calls, 3);
            assert.strictEqual(result.length, 1);
            assert.strictEqual(result[0].length, 3);
        });
    });

    describe('один элемент отличается в середине', () => {
        it('эвристика НЕ должна срабатывать', () => {
            let calls = 0;
            const a = [1, 2, 999, 4, 5];
            const b = [1, 2, 3, 4, 5];
            const compareAt = (i, j) => {
                calls++;
                return a[i] === b[j];
            };
            const result = findDiagSubstrings(a.length, b.length, compareAt);
            // Эвристика не сработает: на d=0 две подстроки (длины 2 и 2)
            assert.ok(calls > 5, 'должно быть больше вызовов, чем min(m,n)');
            assert.ok(result.length >= 2, 'должно быть несколько подстрок');
        });
    });

    describe('полностью разные массивы', () => {
        it('эвристика не срабатывает, обходятся все диагонали', () => {
            let calls = 0;
            const a = [1, 2, 3, 4];
            const b = [5, 6, 7, 8];
            const compareAt = (i, j) => {
                calls++;
                return a[i] === b[j];
            };
            const result = findDiagSubstrings(a.length, b.length, compareAt);
            // Все диагонали проверены, ни на одной нет совпадений
            assert.strictEqual(calls, 16); // 4*4
            assert.strictEqual(result.length, 0);
        });
    });

    describe('корректность результата vs классический алгоритм', () => {
        function normalize(result) {
            return result.map(r => ({
                i: r.i, j: r.j, length: r.length, k: r.k, l: r.l
            }));
        }

        it('результаты диагонального и классического алгоритмов совпадают', () => {
            const cases = [
                [[1,2,3,4,5], [1,2,3,4,5]],
                [[1,2,3], [1,2,3,4,5]],
                [[1,2,3,4,5], [1,2,3]],
                [[1,2,99,4,5], [1,2,3,4,5]],
                [[1,2,3,4,5], [6,2,3,4,8]],
                [[], [1,2,3]],
                [[1,2,3], []],
                [[], []],
                [[1,2,3,4,5,6,7], [0,1,2,3,8,9,4,5,6,7,10]]
            ];

            for (const [a, b] of cases) {
                const r1 = findSubstrings(a.length, b.length, (i, j) => a[i] === b[j]);
                const r2 = findDiagSubstrings(a.length, b.length, (i, j) => a[i] === b[j]);
                assert.deepStrictEqual(
                    normalize(r1),
                    normalize(r2),
                    `расхождение на a=${JSON.stringify(a)}, b=${JSON.stringify(b)}`
                );
            }
        });
    });
});