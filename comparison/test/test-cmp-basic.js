const assert = require('assert');
const CompareStatus = require('../compare-status.js');
const {
	text,
	stringParallel,
	cmpStruct,
	cmpDict,
	cmpArray,
	cmpTuple,
	cmpMap,
	cmpSet,
	cmpConstructor
} = require('../cmp-basic.js');
const {
	ChunkedDifference,
	StructDifference,
	DictDifference,
	TupleDifference,
	SetDifference,
	SimpleDifference,
	NoDifference
} = require('../difference.js');

// Вспомогательный примитивный компаратор для тестов
function primitiveCmp(a, b) {
	return new CompareStatus(a === b, new SimpleDifference(a, b));
}

// Простой diffMethod для cmpArray (возвращает массив чанков)
function simpleArrayDiff(a, b, itemCompare) {
	if (a.length === 0 && b.length === 0) return [];
	const result = [];
	const minLen = Math.min(a.length, b.length);
	for (let i = 0; i < minLen; i++) {
		const cmp = itemCompare(a[i], b[i]);
		result.push({ status: cmp.status ? 'common' : 'changed', value: cmp });
	}
	for (let i = minLen; i < a.length; i++) {
		result.push({ status: 'deleted', value: a[i] });
	}
	for (let i = minLen; i < b.length; i++) {
		result.push({ status: 'added', value: b[i] });
	}
	return result;
}

describe('base-comparators', () => {

	describe('text', () => {
		it('has argtype "string"', () => {
			assert.strictEqual(text.argtype, 'string');
		});

		it('returns CompareStatus', () => {
			const result = text('abc', 'abc');
			assert.ok(result instanceof CompareStatus);
		});

		it('returns status=true for equal strings', () => {
			const result = text('hello', 'hello');
			assert.strictEqual(result.status, true);
		});

		it('returns status=false for different strings', () => {
			const result = text('hello', 'world');
			assert.strictEqual(result.status, false);
		});

		it('returns ChunkedDifference with type "string"', () => {
			const result = text('abc', 'abd');
			assert.ok(result.difference instanceof ChunkedDifference);
			assert.strictEqual(result.difference.type, 'string');
		});

		it('for equal strings returns NoDifference', () => {
			const result = text('abc', 'abc');

			assert.ok(result.difference instanceof NoDifference);
			assert.strictEqual(result.difference.value, 'abc');
		});
	});

	describe('stringParallel', () => {
		it('has argtype "string"', () => {
			assert.strictEqual(stringParallel.argtype, 'string');
		});

		it('returns CompareStatus', () => {
			const result = stringParallel('abc', 'abc');
			assert.ok(result instanceof CompareStatus);
		});

		it('returns status=true for equal strings', () => {
			const result = stringParallel('hello', 'hello');
			assert.strictEqual(result.status, true);
		});

		it('returns status=false for different strings', () => {
			const result = stringParallel('hello', 'world');
			assert.strictEqual(result.status, false);
		});

		it('returns ChunkedDifference with type "string"', () => {
			const result = stringParallel('abc', 'abd');
			assert.ok(result.difference instanceof ChunkedDifference);
			assert.strictEqual(result.difference.type, 'string');
		});
		
		it('for equal strings returns NoDifference', () => {
			const result = stringParallel('abc', 'abc');

			assert.ok(result.difference instanceof NoDifference);
			assert.strictEqual(result.difference.value, 'abc');
		});		
	});

	describe('cmpStruct', () => {
		it('returns function with argtype "object"', () => {
			const cmp = cmpStruct({ a: primitiveCmp });
			assert.strictEqual(typeof cmp, 'function');
			assert.strictEqual(cmp.argtype, 'object');
		});

		it('returns CompareStatus', () => {
			const cmp = cmpStruct({ a: primitiveCmp });
			const result = cmp({ a: 1 }, { a: 1 });
			assert.ok(result instanceof CompareStatus);
		});

		it('returns status=true when all fields match', () => {
			const cmp = cmpStruct({ a: primitiveCmp, b: primitiveCmp });
			const result = cmp({ a: 1, b: 2 }, { a: 1, b: 2 });
			assert.strictEqual(result.status, true);
		});

		it('returns status=false when any field differs', () => {
			const cmp = cmpStruct({ a: primitiveCmp, b: primitiveCmp });
			const result = cmp({ a: 1, b: 2 }, { a: 1, b: 99 });
			assert.strictEqual(result.status, false);
		});

		it('returns StructDifference', () => {
			const cmp = cmpStruct({ a: primitiveCmp });
			const result = cmp({ a: 1 }, { a: 2 });
			assert.ok(result.difference instanceof StructDifference);
			assert.strictEqual(result.difference.type, 'object');
		});

		it('getPath navigates into nested field', () => {
			const cmp = cmpStruct({ a: primitiveCmp });
			const result = cmp({ a: 1 }, { a: 2 });
			const inner = result.getPath('a');
			assert.ok(inner instanceof CompareStatus);
			assert.strictEqual(inner.difference.actual, 1);
			assert.strictEqual(inner.difference.expected, 2);
		});
	});

	describe('cmpDict', () => {
		it('returns function with argtype "object"', () => {
			const cmp = cmpDict(primitiveCmp);
			assert.strictEqual(typeof cmp, 'function');
			assert.strictEqual(cmp.argtype, 'object');
		});

		it('returns CompareStatus', () => {
			const cmp = cmpDict(primitiveCmp);
			const result = cmp({ a: 1 }, { a: 1 });
			assert.ok(result instanceof CompareStatus);
		});

		it('returns status=true for equal dicts', () => {
			const cmp = cmpDict(primitiveCmp);
			const result = cmp({ a: 1, b: 2 }, { a: 1, b: 2 });
			assert.strictEqual(result.status, true);
		});

		it('returns status=false when values differ', () => {
			const cmp = cmpDict(primitiveCmp);
			const result = cmp({ a: 1 }, { a: 2 });
			assert.strictEqual(result.status, false);
		});

		it('returns status=false when keys added', () => {
			const cmp = cmpDict(primitiveCmp);
			const result = cmp({ a: 1 }, { a: 1, b: 2 });
			assert.strictEqual(result.status, false);
		});

		it('returns status=false when keys deleted', () => {
			const cmp = cmpDict(primitiveCmp);
			const result = cmp({ a: 1, b: 2 }, { a: 1 });
			assert.strictEqual(result.status, false);
		});

		it('returns DictDifference', () => {
			const cmp = cmpDict(primitiveCmp);
			const result = cmp({ a: 1 }, { a: 2 });
			assert.ok(result.difference instanceof DictDifference);
		});

		it('DictDifference has added/deleted/common arrays', () => {
			const cmp = cmpDict(primitiveCmp);
			const result = cmp({ a: 1, b: 2 }, { a: 1, c: 3 });
			const diff = result.difference;
			assert.ok(Array.isArray(diff.added));
			assert.ok(Array.isArray(diff.deleted));
			assert.ok(Array.isArray(diff.common));
		});

		it('getPath navigates into common entry', () => {
			const cmp = cmpDict(primitiveCmp);
			const result = cmp({ a: 1 }, { a: 1 });
			// common — массив entries [[key, CompareStatus], ...]
			const common = result.getPath('common');
			assert.ok(Array.isArray(common));
			assert.strictEqual(common.length, 1);
			assert.strictEqual(common[0][0], 'a');
		});
	});

	describe('cmpArray', () => {
		it('returns function with argtype "array"', () => {
			const cmp = cmpArray(primitiveCmp, simpleArrayDiff);
			assert.strictEqual(typeof cmp, 'function');
			assert.strictEqual(cmp.argtype, 'array');
		});

		it('throws TypeError if diffMethod returns undefined', () => {
			const cmp = cmpArray(primitiveCmp, () => undefined);
			assert.throws(() => cmp([], []), TypeError);
		});

		it('returns CompareStatus', () => {
			const cmp = cmpArray(primitiveCmp, simpleArrayDiff);
			const result = cmp([1, 2], [1, 2]);
			assert.ok(result instanceof CompareStatus);
		});

		it('returns status=true for equal arrays', () => {
			const cmp = cmpArray(primitiveCmp, simpleArrayDiff);
			const result = cmp([1, 2, 3], [1, 2, 3]);
			assert.strictEqual(result.status, true);
		});

		it('returns status=true for empty arrays', () => {
			const cmp = cmpArray(primitiveCmp, simpleArrayDiff);
			const result = cmp([], []);
			assert.strictEqual(result.status, true);
		});

		it('returns status=false when elements differ', () => {
			const cmp = cmpArray(primitiveCmp, simpleArrayDiff);
			const result = cmp([1, 2], [1, 99]);
			assert.strictEqual(result.status, false);
		});

		it('returns status=false when lengths differ', () => {
			const cmp = cmpArray(primitiveCmp, simpleArrayDiff);
			const result = cmp([1, 2], [1, 2, 3]);
			assert.strictEqual(result.status, false);
		});

		it('returns ChunkedDifference', () => {
			const cmp = cmpArray(primitiveCmp, simpleArrayDiff);
			const result = cmp([1], [2]);
			assert.ok(result.difference instanceof ChunkedDifference);
		});
	});

	describe('cmpTuple', () => {
		it('returns function with argtype "array"', () => {
			const cmp = cmpTuple([primitiveCmp, primitiveCmp]);
			assert.strictEqual(typeof cmp, 'function');
			assert.strictEqual(cmp.argtype, 'array');
		});

		it('returns CompareStatus', () => {
			const cmp = cmpTuple([primitiveCmp]);
			const result = cmp([1], [1]);
			assert.ok(result instanceof CompareStatus);
		});

		it('returns status=true when all elements match', () => {
			const cmp = cmpTuple([primitiveCmp, primitiveCmp]);
			const result = cmp([1, 2], [1, 2]);
			assert.strictEqual(result.status, true);
		});

		it('returns status=false when any element differs', () => {
			const cmp = cmpTuple([primitiveCmp, primitiveCmp]);
			const result = cmp([1, 2], [1, 99]);
			assert.strictEqual(result.status, false);
		});

		it('returns TupleDifference', () => {
			const cmp = cmpTuple([primitiveCmp, primitiveCmp]);
			const result = cmp([1, 2], [3, 4]);
			assert.ok(result.difference instanceof TupleDifference);
			assert.strictEqual(result.difference.type, 'array');
		});

		it('TupleDifference stores results by index', () => {
			const cmp = cmpTuple([primitiveCmp, primitiveCmp]);
			const result = cmp([1, 2], [3, 4]);
			assert.ok(result.difference.get(0) instanceof CompareStatus);
			assert.ok(result.difference.get(1) instanceof CompareStatus);
		});

		it('getPath navigates into tuple element by index', () => {
			const cmp = cmpTuple([primitiveCmp, primitiveCmp]);
			const result = cmp([1, 2], [3, 4]);
			const inner = result.getPath('0');
			assert.ok(inner instanceof CompareStatus);
			assert.strictEqual(inner.difference.actual, 1);
			assert.strictEqual(inner.difference.expected, 3);
		});
	});

	describe('cmpMap', () => {
		it('returns function with argtype "Map"', () => {
			const cmp = cmpMap(primitiveCmp);
			assert.strictEqual(typeof cmp, 'function');
			assert.strictEqual(cmp.argtype, 'Map');
		});

		it('returns CompareStatus', () => {
			const cmp = cmpMap(primitiveCmp);
			const a = new Map([['x', 1]]);
			const b = new Map([['x', 1]]);
			const result = cmp(a, b);
			assert.ok(result instanceof CompareStatus);
		});

		it('returns status=true for equal maps', () => {
			const cmp = cmpMap(primitiveCmp);
			const a = new Map([['x', 1], ['y', 2]]);
			const b = new Map([['x', 1], ['y', 2]]);
			const result = cmp(a, b);
			assert.strictEqual(result.status, true);
		});

		it('returns status=false when values differ', () => {
			const cmp = cmpMap(primitiveCmp);
			const a = new Map([['x', 1]]);
			const b = new Map([['x', 99]]);
			const result = cmp(a, b);
			assert.strictEqual(result.status, false);
		});

		it('returns status=false when keys added', () => {
			const cmp = cmpMap(primitiveCmp);
			const a = new Map([['x', 1]]);
			const b = new Map([['x', 1], ['y', 2]]);
			const result = cmp(a, b);
			assert.strictEqual(result.status, false);
		});

		it('returns DictDifference', () => {
			const cmp = cmpMap(primitiveCmp);
			const a = new Map([['x', 1]]);
			const b = new Map([['x', 2]]);
			const result = cmp(a, b);
			assert.ok(result.difference instanceof DictDifference);
		});

		it('getPath navigates into common entry', () => {
			const cmp = cmpMap(primitiveCmp);
			const a = new Map([['x', 1]]);
			const b = new Map([['x', 1]]);
			const result = cmp(a, b);
			const common = result.getPath('common');
			assert.ok(Array.isArray(common));
			assert.strictEqual(common[0][0], 'x');
		});
	});

	describe('cmpSet', () => {
		it('has argtype "Set"', () => {
			assert.strictEqual(cmpSet.argtype, 'Set');
		});

		it('returns CompareStatus', () => {
			const result = cmpSet(new Set([1, 2]), new Set([1, 2]));
			assert.ok(result instanceof CompareStatus);
		});

		it('returns status=true for equal sets', () => {
			const result = cmpSet(new Set([1, 2, 3]), new Set([1, 2, 3]));
			assert.strictEqual(result.status, true);
		});

		it('returns status=false when elements added', () => {
			const result = cmpSet(new Set([1, 2]), new Set([1, 2, 3]));
			assert.strictEqual(result.status, false);
		});

		it('returns status=false when elements deleted', () => {
			const result = cmpSet(new Set([1, 2, 3]), new Set([1, 2]));
			assert.strictEqual(result.status, false);
		});

		it('returns SetDifference', () => {
			const result = cmpSet(new Set([1]), new Set([2]));
			assert.ok(result.difference instanceof SetDifference);
			assert.strictEqual(result.difference.type, 'Set');
		});

		it('SetDifference has added/deleted/common', () => {
			const result = cmpSet(new Set([1, 2]), new Set([2, 3]));
			const diff = result.difference;
			assert.ok(diff.added instanceof Set || Array.isArray(diff.added) || typeof diff.added === 'object');
			assert.ok(diff.deleted instanceof Set || Array.isArray(diff.deleted) || typeof diff.deleted === 'object');
			assert.ok(diff.common instanceof Set || Array.isArray(diff.common) || typeof diff.common === 'object');
		});
	});

	describe('cmpConstructor', () => {
		it('has argtype "object"', () => {
			assert.strictEqual(cmpConstructor.argtype, 'object');
		});

		it('returns CompareStatus', () => {
			const result = cmpConstructor({}, {});
			assert.ok(result instanceof CompareStatus);
		});

		it('returns status=true for same constructor', () => {
			const result = cmpConstructor({}, {});
			assert.strictEqual(result.status, true);
		});

		it('returns status=true for same array constructor', () => {
			const result = cmpConstructor([], []);
			assert.strictEqual(result.status, true);
		});

		it('returns status=false for different constructors', () => {
			const result = cmpConstructor({}, []);
			assert.strictEqual(result.status, false);
		});

		it('returns SimpleDifference with constructor names', () => {
			const result = cmpConstructor({}, []);
			assert.ok(result.difference instanceof SimpleDifference);
			assert.strictEqual(result.difference.actual, 'Object');
			assert.strictEqual(result.difference.expected, 'Array');
		});

		it('handles anonymous constructors', () => {
			const Anon = function() {};
			Object.defineProperty(Anon, 'name', { value: '' });
			const a = new Anon();
			const b = new Anon();
			const result = cmpConstructor(a, b);
			assert.strictEqual(result.difference.actual, 'Anonymous');
			assert.strictEqual(result.difference.expected, 'Anonymous');
		});

		it('getPath navigates into SimpleDifference fields', () => {
			const result = cmpConstructor({}, []);
			assert.strictEqual(result.getPath('actual'), 'Object');
			assert.strictEqual(result.getPath('expected'), 'Array');
		});
	});

	describe('integration: getPath through nested comparators', () => {
		it('navigates struct -> tuple -> element', () => {
			const innerTuple = cmpTuple([primitiveCmp, primitiveCmp]);
			const outerStruct = cmpStruct({ items: innerTuple });
			const result = outerStruct(
				{ items: [1, 2] },
				{ items: [10, 20] }
			);
			assert.strictEqual(result.status, false);
			const innerStatus = result.getPath('items');
			assert.ok(innerStatus instanceof CompareStatus);
			assert.ok(innerStatus.difference instanceof TupleDifference);
			const leaf = result.getPath('items.0');
			assert.ok(leaf instanceof CompareStatus);
			assert.strictEqual(leaf.difference.actual, 1);
			assert.strictEqual(leaf.difference.expected, 10);
		});

		it('navigates struct -> dict -> common entry', () => {
			const innerDict = cmpDict(primitiveCmp);
			const outerStruct = cmpStruct({ data: innerDict });
			const result = outerStruct(
				{ data: { a: 1 } },
				{ data: { a: 1 } }
			);
			assert.strictEqual(result.status, true);
			const common = result.getPath('data.common');
			assert.ok(Array.isArray(common));
			assert.strictEqual(common[0][0], 'a');
		});
	});
});