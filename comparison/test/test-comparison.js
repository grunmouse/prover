'use strict';

/**
 * Характеризационные тесты модуля comparison.js.
 *
 * Контракт, сложившийся после правок:
 *   - компараторы внутри joinComparator/struct/tuple возвращают CompareStatus,
 *     diff собирается через CompareStatus.join: в diff идёт cmp.difference,
 *     статус копится числом и нормализуется через !!;
 *   - булевы компараторы (eq) — запасной тракт: в join-пути дают undefined в diff,
 *     в propsByKeys/diffStruct — сырые булевы.
 *
 * Остаточные особенности (чинить будем позже) помечены "// current behavior:".
 *
 * Файл лежит в подкаталоге рядом с модулями; запуск:
 *   npx mocha <подкаталог>/test-comparison.js
 */

const assert = require('assert');

const CompareStatus = require('../compare-status.js');
const { strict } = require('../cmp-primitives.js');
const {
	array, arrayParallel, sortedArray, text,
	objectAsDict, objectAsStruct, struct, tuple, set, map,
	joinComparator
} = require('../comparison.js');
const { smallArrayDiff, arrayStatus } = require('../array-diff.js');

const eq = (a, b) => a === b;
const num = (a, b) => a - b;
const ok = r => assert.strictEqual(+r, 1);
const notOk = r => assert.strictEqual(+r, 0);
const field = (key, cmp) => (a, b) => cmp(a[key], b[key]);

describe('comparison.js', () => {
	describe('array()', () => {
		it('argtype "array"', () => assert.strictEqual(array(eq).argtype, 'array'));
		it('идентичные → true, diff — один common-блок', () => {
			const res = array(eq)([1, 2], [1, 2]);
			assert.ok(res instanceof CompareStatus);
			ok(res);
			assert.deepStrictEqual(res.difference, [{status: 'common', value: [1, 2]}]);
		});
		it('компаратор-CompareStatus: в common идёт cmp.difference (current behavior)', () => {
			assert.deepStrictEqual(array(strict)([1], [1]).difference, [
				{status: 'common', value: [{actual: 1, expected: 1}]}
			]);
		});
		it('разные → false', () => notOk(array(eq)([1, 2], [2, 1])));
		it('пустые → true', () => ok(array(eq)([], [])));
		it('второй аргумент переопределяет diffMethod (smallArrayDiff)', () => {
			const res = array(eq, smallArrayDiff)(['x'], ['a', 'x', 'c']);
			notOk(res);
			assert.deepStrictEqual(res.difference, [
				{status: 'deleted', value: ['a']},
				{status: 'common', value: ['x']},
				{status: 'deleted', value: ['c']}
			]);
		});
		it('diffMethod вернул undefined → TypeError (current behavior)', () => {
			debugger;
			assert.throws(() => array(eq, smallArrayDiff)([1, 2], [1, 2]), TypeError);
		});
	});

	describe('arrayParallel()', () => {
		it('argtype "array"', () => assert.strictEqual(arrayParallel(eq).argtype, 'array'));
		it('идентичные → один common, в value — элементы a', () => {
			assert.deepStrictEqual(arrayParallel(eq)([1, 2], [1, 2]).difference, [
				{status: 'common', value: [1, 2]}
			]);
		});
		it('позиционное различие → блок difference со строгой парой', () => {
			assert.deepStrictEqual(arrayParallel(eq)([1, 2], [1, 3]).difference, [
				{status: 'common', value: [1]},
				{status: 'difference', value: [{actual: 2, expected: 3}]}
			]);
		});
		it('хвост a → added, хвост b → deleted', () => {
			assert.deepStrictEqual(arrayParallel(eq)([1, 2, 3], [1, 2]).difference, [
				{status: 'common', value: [1, 2]},
				{status: 'added', value: [3]}
			]);
			assert.deepStrictEqual(arrayParallel(eq)([1, 2], [1, 2, 3]).difference, [
				{status: 'common', value: [1, 2]},
				{status: 'deleted', value: [3]}
			]);
		});
		it('компаратор-CompareStatus: в value идёт cmp.difference (current behavior)', () => {
			assert.deepStrictEqual(arrayParallel(strict)([1], [1]).difference, [
				{status: 'common', value: [{actual: 1, expected: 1}]}
			]);
		});
	});

	describe('sortedArray()', () => {
		it('argtype "array"', () => assert.strictEqual(sortedArray(eq, num).argtype, 'array'));
		it('идентичные → true', () => ok(sortedArray(eq, num)([1, 2], [1, 2])));
		// current behavior: true возможен только при ровно одном common-блоке (arrayStatus)
		it('отличие в одном элементе → false (current behavior)', () => {
			notOk(sortedArray(eq, num)([1, 2, 5], [1, 3, 5]));
		});
	});

	describe('text()', () => {
		it('argtype "string"', () => assert.strictEqual(text.argtype, 'string'));
		it('идентичные → true + diff', () => {
			const res = text('abc', 'abc');
			ok(res);
		});
		it('разные → false', () => notOk(text('abc', 'abd')));
		it('пустые vs пустые', () => ok(text('', '')));
	});

	describe('objectAsDict()', () => {
		const dict = objectAsDict(eq);
		it('одинаковые ключи и значения → честный true (баг копления исправлен)', () => {
			const res = dict({x: 1, y: 2}, {y: 2, x: 1});
			ok(res);
			assert.strictEqual(res.status, true);
		});
		it('в common — результат компаратора: у eq — true', () => {
			assert.deepStrictEqual(dict({x: 1, y: 2}, {y: 2, x: 1}).difference, {
				added: {}, deleted: {}, common: {x: true, y: true}
			});
		});
		it('лишний ключ a → added со значением из a', () => {
			const res = dict({x: 1, y: 2}, {y: 2});
			notOk(res);
			assert.deepStrictEqual(res.difference.added, {x: 1});
			assert.deepStrictEqual(res.difference.deleted, {});
			assert.deepStrictEqual(Object.keys(res.difference.common), ['y']);
		});
		it('лишний ключ b → deleted со значением из b', () => {
			assert.deepStrictEqual(dict({x: 1}, {x: 1, y: 2}).difference.deleted, {y: 2});
		});
		it('разные значения → в поле false, статус false', () => {
			const res = dict({x: 1}, {x: 2});
			notOk(res);
			assert.strictEqual(res.difference.common.x, false);
		});
		it('со strict в common — CompareStatus, статус честный', () => {
			const res = objectAsDict(strict)({x: 1}, {x: 1});
			ok(res);
			assert.ok(res.difference.common.x instanceof CompareStatus);
		});
		it('пустые объекты → true', () => ok(dict({}, {})));
	});

	describe('objectAsStruct()', () => {
		const scmp = objectAsStruct({x: strict, y: strict});
		// current behavior: diffStruct копит статус числом (1), valueOf сравнивает строго —
		// полное совпадение даёт false. Кандидат на фикс: !!status в diffStruct.
		it('все поля равны → status 1 (число), valueOf() === false (current behavior)', () => {
			const res = scmp({x: 1, y: 2}, {x: 1, y: 2});
			assert.strictEqual(res.status, 1);
			assert.strictEqual(res.valueOf(), false);
		});
		it('не совпало одно поле → status 0, в difference — сами компараторы', () => {
			const res = scmp({x: 1, y: 2}, {x: 1, y: 3});
			notOk(res);
			assert.ok(res.difference.x instanceof CompareStatus);
			assert.deepStrictEqual(res.difference.y.difference, {actual: 2, expected: 3});
		});
		it('отсутствующее поле → компаратор получает undefined', () => {
			const res = scmp({x: 1}, {y: 1});
			notOk(res);
			assert.deepStrictEqual(res.difference.x.difference, {actual: 1, expected: undefined});
		});
	});

	describe('struct()', () => {
		it('один структурный экстент → passthrough: возвращается objectAsStruct', () => {
			const cmp = struct({x: eq});
			assert.strictEqual(typeof cmp, 'function');
			assert.strictEqual(cmp.argtype, 'object');
			// current behavior: внутри diffStruct статус копится числом → valueOf false
			assert.strictEqual(cmp({x: 1}, {x: 1}).valueOf(), false);
		});
		it('функция-компаратор как ext → passthrough ext-обёртки, честный статус', () => {
			const res = struct(undefined, strict)({x: 1, y: 2}, {y: 2, x: 1});
			ok(res);
			assert.strictEqual(res.status, true);
		});
		// current behavior: diffStruct копит статус числом (1), а +CompareStatus(1)
		// даёт 0 через строгое valueOf — числовой статус отравляет весь join,
		// хотя и структура, и ext совпали. Кандидат на фикс: !!status в diffStruct.
		it('структура + ext (2 записи): join отравлен числовым статусом diffStruct (current behavior)', () => {
			const res = struct({x: strict}, strict)({x: 1}, {x: 1});
			notOk(res);
			assert.deepStrictEqual(Object.keys(res.difference).sort(), ['ext', 'struct']);
			assert.deepStrictEqual(res.difference.ext, {added: {}, deleted: {}, common: {}});
			assert.ok(res.difference.struct.x instanceof CompareStatus);
		});
	});

	describe('tuple()', () => {
		// current behavior: diffStruct копит числом; difference — сырые булевы/компараторы
		it('только tupleStruct → сравнение по позициям, статус 0 (current behavior)', () => {
			const res = tuple([eq, eq])([1, 2], [1, 3]);
			assert.strictEqual(res.status, 0);
			assert.deepStrictEqual(res.difference, [true, false]);
		});
		it('tuple с tail-компаратором → ReferenceError (current behavior: tailCompare не определён)', () => {
			assert.throws(() => tuple([eq], eq), ReferenceError);
		});
		it('компараторы-CompareStatus: в difference лежат сами CompareStatus', () => {
			const res = tuple([strict, strict])([1, 2], [1, 3]);
			notOk(res);
			assert.ok(res.difference[0] instanceof CompareStatus);
			assert.ok(res.difference[1] instanceof CompareStatus);
		});
	});

	describe('set()', () => {
		it('set() → компаратор: разбиение на added/deleted/common, статус честный', () => {
			const res = set()(new Set([1, 2]), new Set([2, 3]));
			notOk(res);
			assert.deepStrictEqual([...res.difference.added], [1]);
			assert.deepStrictEqual([...res.difference.deleted], [3]);
			assert.deepStrictEqual([...res.difference.common], [2]);
		});
		it('set(a, b) — немедленный вызов, статус — честный boolean', () => {
			const res = set(new Set([1]), new Set([1]));
			ok(res);
			assert.strictEqual(res.status, true);
		});
		it('равные множества → true', () => ok(set()(new Set(['a', 'b']), new Set(['b', 'a']))));
		it('set({config}) без ext → passthrough: работает как cmpSet', () => {
			const cmp = set({});
			ok(cmp(new Set([1]), new Set([1])));
			notOk(cmp(new Set([1]), new Set([2])));
		});
	});

	describe('map()', () => {
		it('map(strict) — честный статус при совпадении (баг копления исправлен)', () => {
			const res = map(strict)(new Map([['x', 1]]), new Map([['x', 1]]));
			ok(res);
			assert.strictEqual(res.status, true);
			assert.ok(res.difference.common.get('x') instanceof CompareStatus);
		});
		it('разные значения → false', () => {
			notOk(map(strict)(new Map([['x', 1]]), new Map([['x', 2]])));
		});
		it('лишний ключ b → deleted', () => {
			const res = map(strict)(new Map([['x', 1]]), new Map([['x', 1], ['y', 2]]));
			notOk(res);
			assert.deepStrictEqual([...res.difference.added.keys()], []);
			assert.deepStrictEqual([...res.difference.deleted.keys()], ['y']);
		});
	});

	describe('joinComparator()', () => {
		it('основной контракт: фасеты-CompareStatus → честный статус, diff = .difference каждого', () => {
			const res = joinComparator([
				['x', field('x', strict)],
				['y', field('y', strict)]
			])({x: 1, y: 2}, {x: 1, y: 2});
			ok(res);
			assert.strictEqual(res.status, true);
			assert.deepStrictEqual(res.difference, {
				x: {actual: 1, expected: 1},
				y: {actual: 2, expected: 2}
			});
		});
		it('не совпал один фасет → статус false, диагностика из .difference', () => {
			const res = joinComparator([
				['x', field('x', strict)],
				['y', field('y', strict)]
			])({x: 1, y: 2}, {x: 1, y: 3});
			notOk(res);
			assert.deepStrictEqual(res.difference.y, {actual: 2, expected: 3});
		});
		// current behavior: CompareStatus.join ждёт CompareStatus и читает .difference;
		// булев true даёт undefined в diff (свойства .difference у false нет)
		it('fallback: булевы компараторы → статус честный, но в diff undefined (current behavior)', () => {
			const res = joinComparator([
				['x', field('x', eq)],
				['y', field('y', eq)]
			])({x: 1, y: 2}, {x: 1, y: 2});
			ok(res);
			assert.deepStrictEqual(res.difference, {x: undefined, y: undefined});
		});
		it('fallback: булев false → статус 0', () => {
			assert.strictEqual(joinComparator([
				['x', field('x', eq)],
				['y', field('y', eq)]
			])({x: 1, y: 2}, {x: 1, y: 3}).status, false);
		});
		it('единственная запись → passthrough, Into и argtype игнорируются', () => {
			assert.strictEqual(joinComparator([['q', eq]]), eq);
			assert.strictEqual(joinComparator([['q', eq]], Map), eq);
		});
		it('typeof Into === "string" → уходит в argtype', () => {
			assert.strictEqual(joinComparator([
				['x', field('x', eq)], ['y', field('y', eq)]
			], 'object').argtype, 'object');
		});
		it('Into — класс: into[key] назначается свойством, а не set() (current behavior)', () => {
			const res = joinComparator([
				['x', field('x', strict)],
				['y', field('y', strict)]
			], Map)({x: 1, y: 2}, {x: 1, y: 2});
			assert.ok(res.difference instanceof Map);
			assert.strictEqual(res.difference.get('x'), undefined);
			assert.deepStrictEqual(res.difference.x, {actual: 1, expected: 1});
		});
	});
	
	describe('пустые контейнеры', () => {
		// ожидаемое поведение: «равны ⇔ в diff нет блоков кроме common»,
		// пустой diff — частный случай равенства, а не «не равно»
		it('arrayStatus([]) → true', () => {
			assert.strictEqual(arrayStatus([]), true);
		});
		it('array(eq)([], []) → true, diff пуст', () => {
			const res = array(eq)([], []);
			ok(res);
			assert.deepStrictEqual(res.difference, []);
		});
		it('text("", "") → true', () => ok(text('', '')));
		it('arrayParallel(eq)([], []) → true', () => ok(arrayParallel(eq)([], [])));
		it('sortedArray(eq, num)([], []) → true', () => ok(sortedArray(eq, num)([], [])));
		// до фикса этот путь уже работал: smallArrayDiff возвращает [{common, value:[]}]
		it('array(eq, smallArrayDiff)([], []) → true', () => ok(array(eq, smallArrayDiff)([], [])));
		// контрпримеры: непустые различия не теряют строгость
		it('added → false', () => notOk(array(eq)([1], [])));
		it('deleted → false', () => notOk(array(eq)([], [1])));
		it('разница → false', () => notOk(array(eq)([1], [2])));
	});	
});
