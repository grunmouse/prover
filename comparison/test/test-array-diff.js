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

describe('array-diff.js', () => {
	describe('smallArrayDiff', () => {
		it('оба пустые → common с пустым value', () => {
			assert.deepStrictEqual(smallArrayDiff([], [], eq), [{status: 'common', value: []}]);
		});
		it('a пустой → всё b удалено; b пустой → всё a добавлено', () => {
			assert.deepStrictEqual(smallArrayDiff([], [1, 2], eq), [{status: 'deleted', value: [1, 2]}]);
			assert.deepStrictEqual(smallArrayDiff([1, 2], [], eq), [{status: 'added', value: [1, 2]}]);
		});
		it('оба синглтоны, равные → common', () => {
			assert.deepStrictEqual(smallArrayDiff(['x'], ['x'], eq), [{status: 'common', value: ['x']}]);
		});
		it('оба синглтоны, разные → deleted b, added a', () => {
			assert.deepStrictEqual(smallArrayDiff(['a'], ['b'], eq), [
				{status: 'deleted', value: ['b']}, {status: 'added', value: ['a']}
			]);
		});
		it('синглтон a, совпадение в середине b → deleted/common/deleted', () => {
			assert.deepStrictEqual(smallArrayDiff(['x'], ['a', 'x', 'c'], eq), [
				{status: 'deleted', value: ['a']},
				{status: 'common', value: ['x']},
				{status: 'deleted', value: ['c']}
			]);
		});
		it('синглтон a, нет совпадения → deleted b целиком, added a', () => {
			assert.deepStrictEqual(smallArrayDiff(['x'], ['a', 'b'], eq), [
				{status: 'deleted', value: ['a', 'b']}, {status: 'added', value: ['x']}
			]);
		});
		it('синглтон b, совпадение в середине a → added/common/added', () => {
			assert.deepStrictEqual(smallArrayDiff(['a', 'x', 'c'], ['x'], eq), [
				{status: 'added', value: ['a']},
				{status: 'common', value: ['x']},
				{status: 'added', value: ['c']}
			]);
		});
		it('синглтон b, нет совпадения → deleted b, added a', () => {
			assert.deepStrictEqual(smallArrayDiff(['a', 'b'], ['x'], eq), [
				{status: 'deleted', value: ['x']}, {status: 'added', value: ['a', 'b']}
			]);
		});
		it('оба длиной >= 2 → undefined', () => {
			assert.strictEqual(smallArrayDiff([1, 2], [1, 2], eq), undefined);
		});
		it('itemCompare вернул объект → он идёт в значение common', () => {
			assert.deepStrictEqual(smallArrayDiff(['x'], ['x'], () => (new CompareStatus(true, {same: true}))), [
				{status: 'common', value: [{same: true}]}
			]);
		});
	});

	describe('arrayDiff', () => {
		it('идентичные → один common (значения из b)', () => {
			assert.deepStrictEqual(arrayDiff([1, 2, 3], [1, 2, 3], eq), [{status: 'common', value: [1, 2, 3]}]);
		});
		it('оба пустые → пустой diff', () => assert.deepStrictEqual(arrayDiff([], [], eq), []));
		it('a пустой → всё b удалено', () => {
			assert.deepStrictEqual(arrayDiff([], [1, 2], eq), [{status: 'deleted', value: [1, 2]}]);
		});
		it('b пустой → всё a добавлено', () => {
			assert.deepStrictEqual(arrayDiff([1, 2], [], eq), [{status: 'added', value: [1, 2]}]);
		});
		it('хвост a → added', () => {
			assert.deepStrictEqual(arrayDiff([1, 2, 3], [1, 2], eq), [
				{status: 'common', value: [1, 2]}, {status: 'added', value: [3]}
			]);
		});
		it('совсем разные → deleted b + added a', () => {
			assert.deepStrictEqual(arrayDiff([1, 2, 3], [4, 5, 6], eq), [
				{status: 'deleted', value: [4, 5, 6]}, {status: 'added', value: [1, 2, 3]}
			]);
		});
		it('жадный берёт левое из равных совпадений: [1,2] vs [2,1]', () => {
			assert.deepStrictEqual(arrayDiff([1, 2], [2, 1], eq), [
				{status: 'added', value: [1]},
				{status: 'common', value: [2]},
				{status: 'deleted', value: [1]}
			]);
		});
		it('перестановка двух элементов: второй совпадающий отрезок дропается', () => {
			assert.deepStrictEqual(arrayDiff([1, 2, 3], [1, 3, 2], eq), [
				{status: 'common', value: [1]},
				{status: 'added', value: [2]},
				{status: 'common', value: [3]},
				{status: 'deleted', value: [2]}
			]);
		});
		it('одинаковые элементы: [1,1] vs [1,1] → common [1,1]', () => {
			assert.deepStrictEqual(arrayDiff([1, 1], [1, 1], eq), [{status: 'common', value: [1, 1]}]);
		});
		it('itemCompare вернул объект → он идёт в значение common', () => {
			assert.deepStrictEqual(arrayDiff(['x'], ['y'], () => (new CompareStatus(true, {same: true}))), [
				{status: 'common', value: [{same: true}]}
			]);
		});
		it('[1,2,2] vs [1,1,2] → common [1,2]', () => {
			assert.deepStrictEqual(arrayDiff([1, 2, 2], [1, 1, 2], eq), [
				{status: 'deleted', value: [1]},
				{status: 'common', value: [1, 2]},
				{status: 'added', value: [2]}
			]);
		});
	});

	describe('sortedArrayDiff', () => {
		it('идентичные → common', () => {
			assert.deepStrictEqual(sortedArrayDiff([1, 2], [1, 2], eq, num), [{status: 'common', value: [1, 2]}]);
		});
		it('added/deleted вперемешку с common', () => {
			assert.deepStrictEqual(sortedArrayDiff([1, 2, 5], [1, 3, 5], eq, num), [
				{status: 'common', value: [1]},
				{status: 'added', value: [2]},
				{status: 'deleted', value: [3]},
				{status: 'common', value: [5]}
			]);
		});
		it('хвост после "unsorted" — отдельным блоком', () => {
			assert.deepStrictEqual(sortedArrayDiff([1, 2, 3], [1, 2], eq, num), [
				{status: 'common', value: [1, 2]}, {status: 'added', value: [3]}
			]);
		});
		it('хвост приклеивается к соседнему блоку того же статуса', () => {
			assert.deepStrictEqual(sortedArrayDiff([1, 3, 4], [1, 2], eq, num), [
				{status: 'common', value: [1]},
				{status: 'deleted', value: [2]},
				{status: 'added', value: [3, 4]}
			]);
		});
		it('равные порядки сливаются в "unsorted" и разворачиваются через arrayDiff', () => {
			assert.deepStrictEqual(sortedArrayDiff([1, 1], [1, 1], eq, num), [{status: 'common', value: [1, 1]}]);
		});
		it('a закончился раньше', () => {
			assert.deepStrictEqual(sortedArrayDiff([1, 2], [1, 3], eq, num), [
				{status: 'common', value: [1]}, {status: 'added', value: [2]}, {status: 'deleted', value: [3]}
			]);
		});
		it('пустой a → deleted; оба пустые → пустой diff', () => {
			assert.deepStrictEqual(sortedArrayDiff([], [1], eq, num), [{status: 'deleted', value: [1]}]);
			assert.deepStrictEqual(sortedArrayDiff([], [], eq, num), []);
		});
	});

	describe('arrayStatus', () => {
		it('один common-блок → true', () => {
			assert.strictEqual(arrayStatus([{status: 'common', value: [1]}]), true);
		});
		it('пустой diff → false (current behavior)', () => assert.strictEqual(arrayStatus([]), false));
		it('не-common блок → false', () => {
			assert.strictEqual(arrayStatus([
				{status: 'common', value: [1]}, {status: 'added', value: [2]}
			]), false);
		});
		it('два common-блока → false (длина обязана быть ровно 1)', () => {
			assert.strictEqual(arrayStatus([
				{status: 'common', value: [1]}, {status: 'common', value: [2]}
			]), false);
		});
		it('undefined → TypeError (current behavior)', () => {
			assert.throws(() => arrayStatus(undefined), TypeError);
		});
	});

	describe('arrayParallelDiff', () => {
		// current behavior: в value идут булевы значения, без join
		it('идентичные → common [1, 2]', () => {
			assert.deepStrictEqual(arrayParallelDiff([1, 2], [1, 2], eq), [
				{status: 'common', value: [1, 2]}
			]);
		});
		it('чередование common/difference', () => {
		debugger;
			assert.deepStrictEqual(arrayParallelDiff([1, 2, 3], [1, 9, 3], eq), [
				{status: 'common', value: [1]},
				{status: 'difference', value: [{actual:2, expected:9}]},
				{status: 'common', value: [3]}
			]);
		});
		it('хвост a → added, хвост b → deleted', () => {
			assert.deepStrictEqual(arrayParallelDiff([1, 2, 3], [1, 2], eq), [
				{status: 'common', value: [1, 2]}, {status: 'added', value: [3]}
			]);
			assert.deepStrictEqual(arrayParallelDiff([1, 2], [1, 2, 3], eq), [
				{status: 'common', value: [1, 2]}, {status: 'deleted', value: [3]}
			]);
		});
	});

	describe('isIndex / notIsIndex', () => {
		it('isIndex(3): 0..2 → true; 3, -1, "x" → false', () => {
			const is = isIndex(3);
			assert.deepStrictEqual([0, 1, 2].map(is), [true, true, true]);
			assert.deepStrictEqual([3, -1, 'x'].map(is), [false, false, false]);
		});
		it('isIndex приводит строку к числу', () => assert.strictEqual(isIndex(3)('2'), true));
		it('isIndex(3, 1): 0 → false, 1..2 → true', () => {
			const is = isIndex(3, 1);
			assert(!is(0));
			assert.deepStrictEqual([1, 2].map(is), [true, true]);
		});
		it('notIsIndex — обратный предикат', () => {
			const not = notIsIndex(3);
			assert.deepStrictEqual([3, -1, 'x'].map(not), [true, true, true]);
			assert.deepStrictEqual([0, 1, 2].map(not), [false, false, false]);
		});
		it('isIndex(0): валидных индексов нет', () => assert.strictEqual(isIndex(0)(0), false));
	});

	it('sortedDiffMethod оборачивает sortedArrayDiff', () => {
		assert.deepStrictEqual(sortedDiffMethod(num)([1, 2], [1, 3], eq), [
			{status: 'common', value: [1]}, {status: 'added', value: [2]}, {status: 'deleted', value: [3]}
		]);
	});
});
