const assert = require('assert');
const CompareStatus = require('../compare-status');
const {
	CombineDifference,
	ChunkedDifference,
	SetDifference,
	DictDifference,
	StructDifference,
	TupleDifference,
	SimpleDifference
} = require('../difference');

describe('isDifference', () => {
	it('returns true for StructDifference', () => {
		assert.strictEqual((new StructDifference([])).isDifference, true);
	});

	it('returns true for TupleDifference', () => {
		assert.strictEqual((new TupleDifference([])).isDifference, true);
	});

	it('returns true for SimpleDifference', () => {
		assert.strictEqual((new SimpleDifference(1, 2)).isDifference, true);
	});

	it('returns true for SetDifference', () => {
		assert.strictEqual(
			(new SetDifference({ common: [], added: [], deleted: [] })).isDifference,
			true
		);
	});

	it('returns true for DictDifference', () => {
		assert.strictEqual(
			(new DictDifference({ common: [], added: [], deleted: [] })).isDifference,
			true
		);
	});

	it('returns true for CombineDifference', () => {
		assert.strictEqual((new CombineDifference()).isDifference, true);
	});

	it('returns true for ChunkedDifference', () => {
		assert.strictEqual((new ChunkedDifference([], 'test')).isDifference, true);
	});

});

describe('CompareStatus.getPath', () => {
	describe('navigation into difference classes', () => {
		it('navigates into nested StructDifference', () => {
			const inner = new StructDifference([['b', 42]]);
			const outer = new StructDifference([['a', new CompareStatus(true, inner)]]);
			const status = new CompareStatus(true, outer);
			assert.strictEqual(status.getPath('a.b'), 42);
		});

		it('navigates into TupleDifference by index', () => {
			const inner = new TupleDifference([10, 20, 30]);
			const outer = new StructDifference([['a', new CompareStatus(true, inner)]]);
			const status = new CompareStatus(true, outer);
			assert.strictEqual(status.getPath('a.0'), 10);
			assert.strictEqual(status.getPath('a.2'), 30);
		});

		it('navigates into CombineDifference (Map-like)', () => {
			const inner = new CombineDifference([['x', 100], ['y', 200]]);
			const outer = new StructDifference([['a', new CompareStatus(true, inner)]]);
			const status = new CompareStatus(true, outer);
			assert.strictEqual(status.getPath('a.x'), 100);
			assert.strictEqual(status.getPath('a.y'), 200);
		});

		it('navigates into SetDifference properties', () => {
			const inner = new SetDifference({
				common: [1, 2],
				added: [3],
				deleted: [4]
			});
			const outer = new StructDifference([['a', new CompareStatus(true, inner)]]);
			const status = new CompareStatus(true, outer);
			assert.deepStrictEqual(status.getPath('a.added'), [3]);
			assert.deepStrictEqual(status.getPath('a.common'), [1, 2]);
		});

		it('navigates through multiple levels', () => {
			const deep = new StructDifference([['c', 'deep-value']]);
			const middle = new StructDifference([['b', new CompareStatus(true, deep)]]);
			const outer = new StructDifference([['a', new CompareStatus(true, middle)]]);
			const status = new CompareStatus(true, outer);
			assert.strictEqual(status.getPath('a.b.c'), 'deep-value');
		});

		it('navigates into SimpleDifference properties', () => {
			const inner = new SimpleDifference('actual-val', 'expected-val');
			const outer = new StructDifference([['a', new CompareStatus(true, inner)]]);
			const status = new CompareStatus(true, outer);
			assert.strictEqual(status.getPath('a.actual'), 'actual-val');
			assert.strictEqual(status.getPath('a.expected'), 'expected-val');
		});

		it('returns value at the end of path without entering', () => {
			const diff = new StructDifference([['a', 1], ['b', 2]]);
			const status = new CompareStatus(true, diff);
			assert.strictEqual(status.getPath('a'), 1);
			assert.strictEqual(status.getPath('b'), 2);
		});

		it('returns root difference for empty array path', () => {
			const diff = new StructDifference([]);
			const status = new CompareStatus(true, diff);
			assert.strictEqual(status.getPath([]), diff);
		});

		it('accepts path as array of keys', () => {
			const inner = new StructDifference([['b', 99]]);
			const outer = new StructDifference([['a', new CompareStatus(true, inner)]]);
			const status = new CompareStatus(true, outer);
			assert.strictEqual(status.getPath(['a', 'b']), 99);
		});
	});

	describe('rejection of non-difference classes', () => {
		it('throws when entering CompareStatus with plain object difference', () => {
			const inner = { b: 42 };
			const outer = new StructDifference([['a', new CompareStatus(true, inner)]]);
			const status = new CompareStatus(true, outer);
			assert.throws(() => status.getPath('a.b'), RangeError);
		});

		it('throws when entering CompareStatus with plain array difference', () => {
			const inner = [1, 2, 3];
			const outer = new StructDifference([['a', new CompareStatus(true, inner)]]);
			const status = new CompareStatus(true, outer);
			assert.throws(() => status.getPath('a.0'), RangeError);
		});

		it('throws when entering CompareStatus with plain Map difference', () => {
			const inner = new Map([['x', 10]]);
			const outer = new StructDifference([['a', new CompareStatus(true, inner)]]);
			const status = new CompareStatus(true, outer);
			assert.throws(() => status.getPath('a.x'), RangeError);
		});

		it('throws when path goes through primitive value', () => {
			const diff = new StructDifference([['a', 42]]);
			const status = new CompareStatus(true, diff);
			assert.throws(() => status.getPath('a.b'), RangeError);
		});

		it('throws when path goes through null value', () => {
			const diff = new StructDifference([['a', null]]);
			const status = new CompareStatus(true, diff);
			assert.throws(() => status.getPath('a.b'), RangeError);
		});

		it('throws when path goes through missing key', () => {
			const diff = new StructDifference([['a', 1]]);
			const status = new CompareStatus(true, diff);
			assert.throws(() => status.getPath('b.c'), RangeError);
		});
	});

	describe('edge cases', () => {
		it('returns undefined for missing key at end of path', () => {
			const diff = new StructDifference([['a', 1]]);
			const status = new CompareStatus(true, diff);
			assert.strictEqual(status.getPath('b'), undefined);
		});

		it('valueOf returns boolean status', () => {
			const statusTrue = new CompareStatus(true, new StructDifference([]));
			const statusFalse = new CompareStatus(false, new StructDifference([]));
			assert.strictEqual(statusTrue.valueOf(), true);
			assert.strictEqual(statusFalse.valueOf(), false);
			assert.strictEqual(+statusTrue, 1);
			assert.strictEqual(+statusFalse, 0);
		});

		it('status is coerced to boolean in constructor', () => {
			const status = new CompareStatus(1, new StructDifference([]));
			assert.strictEqual(status.status, true);
			const status2 = new CompareStatus(0, new StructDifference([]));
			assert.strictEqual(status2.status, false);
		});
	});
});