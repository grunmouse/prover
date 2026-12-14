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

describe('cmp-primitives.js', () => {
	it('strict: равенство/неравенство + difference', () => {
		ok(strict(1, 1));
		const r = strict(1, 2);
		notOk(r);
		assert.deepStrictEqual(r.difference, {actual: 1, expected: 2});
	});
	it('strict: NaN !== NaN (current behavior)', () => notOk(strict(NaN, NaN)));
	it('ignore: всегда true, difference — строка "ignored"', () => {
		const r = ignore();
		ok(r);
		assert.strictEqual(r.difference, 'ignored');
	});
	it('approxNumber: |a-b| <= eps, граница включена', () => {
		ok(approxNumber(0.1)(0.15, 0.05));
		notOk(approxNumber(0.1)(0.15, 0.04));
	});
	it('approxNumber: 0.1+0.2 ≈ 0.3 в пределах eps', () => ok(approxNumber(0.001)(0.1 + 0.2, 0.3)));
	it('approxNumber: eps попадает в difference', () => {
		assert.deepStrictEqual(approxNumber(0.5)(1, 2).difference, {actual: 1, expected: 2, eps: 0.5});
	});
	it('argtype', () => {
		assert.strictEqual(strict.argtype, 'any');
		assert.strictEqual(ignore.argtype, 'any');
		assert.strictEqual(approxNumber(0.1).argtype, 'number');
	});
});
