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

describe('compare-status.js', () => {
	it('valueOf: true и "equal" считаются равными', () => {
		assert.strictEqual(new CompareStatus(true, {}).valueOf(), true);
		assert.strictEqual(new CompareStatus('equal', {}).valueOf(), true);
		assert.strictEqual(new CompareStatus(false, {}).valueOf(), false);
	});
	it('join собирает difference в into', () => {
		const res = CompareStatus.join([['x', strict(1, 1)], ['y', strict(2, 2)]]);
		assert.deepStrictEqual(res.difference, {
			x: {actual: 1, expected: 1}, y: {actual: 2, expected: 2}
		});
	});
	// current behavior: статус копится через "+value" и становится числом 1,
	// а valueOf сравнивает строго с true/'equal' — склеенный компаратор
	// «всё совпало» всё равно сообщает «не равно»
	it('join: всё равно → status === 1, valueOf() === false (current behavior)', () => {
		const res = CompareStatus.join([['x', strict(1, 1)], ['y', strict(2, 2)]]);
		assert.strictEqual(res.status, 1);
		assert(!res.valueOf());
	});
	it('join: одно не равно → status === false', () => {
		const res = CompareStatus.join([['x', strict(1, 1)], ['y', strict(2, 3)]]);
		assert(!res.status);
	});
	it('join с into: дополняет переданный объект', () => {
		const into = {keep: 'me'};
		CompareStatus.join([['x', strict(1, 1)]], into);
		assert.deepStrictEqual(into, {keep: 'me', x: {actual: 1, expected: 1}});
	});
});
