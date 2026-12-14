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

describe('text-diff.js', () => {
	describe('textDiff', () => {
		it('идентичные → один common', () => {
			assert.deepStrictEqual(textDiff('abc', 'abc'), [{status: 'common', value: 'abc'}]);
		});
		it('оба пустые → пустой diff', () => assert.deepStrictEqual(textDiff('', ''), []));
		it('лишний символ в a → added, в b → deleted', () => {
			assert.deepStrictEqual(textDiff('abc', 'ab'), [{status: 'common', value: 'ab'}, {status: 'added', value: 'c'}]);
			assert.deepStrictEqual(textDiff('ab', 'abc'), [{status: 'common', value: 'ab'}, {status: 'deleted', value: 'c'}]);
		});
		it('только a → added, только b → deleted', () => {
			assert.deepStrictEqual(textDiff('a', ''), [{status: 'added', value: 'a'}]);
			assert.deepStrictEqual(textDiff('', 'a'), [{status: 'deleted', value: 'a'}]);
		});
		it('замена внутри → common/deleted/added/common', () => {
			assert.deepStrictEqual(textDiff('axc', 'ayc'), [
				{status: 'common', value: 'a'},
				{status: 'deleted', value: 'y'},
				{status: 'added', value: 'x'},
				{status: 'common', value: 'c'}
			]);
		});
		it('два common с разной серединой', () => {
			assert.deepStrictEqual(textDiff('abcXdef', 'abcYdef'), [
				{status: 'common', value: 'abc'},
				{status: 'deleted', value: 'Y'},
				{status: 'added', value: 'X'},
				{status: 'common', value: 'def'}
			]);
		});
		it('жадный выбирает левое из равных совпадений: "ab" vs "ba"', () => {
			assert.deepStrictEqual(textDiff('ab', 'ba'), [
				{status: 'added', value: 'a'},
				{status: 'common', value: 'b'},
				{status: 'deleted', value: 'a'}
			]);
		});
		it('делит по код-поинтам: эмодзи не рвётся', () => {
			assert.deepStrictEqual(textDiff('a\u{1F600}', 'a'), [
				{status: 'common', value: 'a'},
				{status: 'added', value: '\u{1F600}'}
			]);
		});
		// NOTE: в первом блоке усечения опечатка item.j >= selected.j (нужно item.l) —
		// кейсы, где она проявляется, сознательно не покрыты: починишь — добавим тесты.
	});

	describe('stringParallelDiff', () => {
		// current behavior: в value пушатся булевы значения, после join('')
		// получаются строки "true"/"false", а не символы
		it('идентичные → "truetruetrue" (current behavior)', () => {
			assert.deepStrictEqual(stringParallelDiff('abc', 'abc'), [{status: 'common', value: 'truetruetrue'}]);
		});
		it('различие в середине', () => {
			assert.deepStrictEqual(stringParallelDiff('abc', 'abd'), [
				{status: 'common', value: 'truetrue'},
				{status: 'difference', value: 'false'}
			]);
		});
		it('хвост a → added, хвост b → deleted', () => {
			assert.deepStrictEqual(stringParallelDiff('abc', 'ab'), [{status: 'common', value: 'truetrue'}, {status: 'added', value: 'c'}]);
			assert.deepStrictEqual(stringParallelDiff('ab', 'abc'), [{status: 'common', value: 'truetrue'}, {status: 'deleted', value: 'c'}]);
		});
	});
});
