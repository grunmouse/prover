'use strict';

/**
 * Характеризационные тесты: фиксируют ПОВЕДЕНИЕ КАК ЕСТЬ.
 * Спорные места помечены "// current behavior:" — чинить будем позже.
 * Запуск: npx mocha comparison.test.js (файл лежит рядом с модулями)
 */

const assert = require('assert');

const CompareStatus = require('../compare-status.js');
const { strict, ignore, approxNumber } = require('../cmp-primitives.js');
const { setDiff } = require('../set-diff.js');
const { textDiff, stringParallelDiff } = require('../text-diff.js');
const {
	arrayDiff, smallArrayDiff, sortedArrayDiff, arrayParallelDiff,
	isIndex, notIsIndex, arrayStatus, sortedDiffMethod
} = require('../array-diff.js');
const {
	array, arrayParallel, sortedArray, text,
	objectAsDict, objectAsStruct, struct, tuple, set, map,
	joinComparator
} = require('../comparison.js');

const eq = (a, b) => a === b;
const num = (a, b) => a - b;
const ok = r => assert.strictEqual(+r, 1);
const notOk = r => assert.strictEqual(+r, 0);

describe('set-diff.js', () => {
	it('разбиение на added/deleted/common', () => {
		const {added, deleted, common} = setDiff(['a', 'b', 'c'], ['b', 'c', 'd']);
		assert.deepStrictEqual([...common].sort(), ['b', 'c']);
		assert.deepStrictEqual([...added], ['a']);
		assert.deepStrictEqual([...deleted], ['d']);
	});
	it('принимает Set', () => {
		const {added, deleted, common} = setDiff(new Set(['x']), new Set(['y']));
		assert.deepStrictEqual([...added], ['x']);
		assert.deepStrictEqual([...deleted], ['y']);
		assert.strictEqual(common.size, 0);
	});
	it('дубликат в a после первого совпадения уходит в added', () => {
		const {added, common} = setDiff(['x', 'x'], ['x']);
		assert.deepStrictEqual([...common], ['x']);
		assert.deepStrictEqual([...added], ['x']);
	});
	it('пустые итерируемые → всё пусто', () => {
		const {added, deleted, common} = setDiff([], []);
		assert.strictEqual(added.size + deleted.size + common.size, 0);
	});
});
