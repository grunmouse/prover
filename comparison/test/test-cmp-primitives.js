'use strict';

/**
 * Тесты задуманного поведения cmp-primitives.js.
 * Контракт листового компаратора:
 *  - совпало → difference — expected-значение (сторона b), редуцированное;
 *  - не совпало → {actual, expected, ...мета};
 *  - статус — строго boolean.
 * Запуск: npx mocha test-cmp-primitives.js
 * (модули лежат в ../ относительно этого файла)
 */

const assert = require('assert');
const CompareStatus = require('../compare-status.js');
const { strict, ignore, approxNumber, byFunction } = require('../cmp-primitives.js');
const {SimpleDifference, NoDifference} = require('../difference.js');

const ok = r => assert.strictEqual(+r, 1);
const notOk = r => assert.strictEqual(+r, 0);

describe('cmp-primitives.js', () => {

	describe('strict', () => {
		it('равные примитивы → true, difference — значение (не объект-диагностика)', () => {
			const res = strict(1, 1);
			ok(res);
			assert.strictEqual(res.difference.value, 1);
		});
		it('равные объекты → true, difference — сам объект', () => {
			const o = {};
			const res = strict(o, o);
			ok(res);
			assert.strictEqual(res.difference.value, o);
		});
		it('результат — CompareStatus', () => {
			assert.ok(strict(1, 1) instanceof CompareStatus);
		});
		it('различие → {actual, expected}, статус false', () => {
			const res = strict(1, 2);
			notOk(res);
			assert.deepStrictEqual(res.difference, new SimpleDifference(1, 2, 'strict'));
		});
		it('нет коэрции типов: строка и число различны', () => {
			const res = strict('1', 1);
			notOk(res);
			assert.deepStrictEqual(res.difference, new SimpleDifference('1', 1, 'strict'));
		});
		it('0 и false различны', () => {
			notOk(strict(0, false));
		});
		it('-0 и 0 равны (семантика ===)', () => {
			ok(strict(-0, 0));
		});
		it('NaN равен NaN (проверка по Number.isNaN)', () => {
			const res = strict(NaN, NaN);
			ok(res);
			assert.ok(Number.isNaN(res.difference.value));
		});
		it('undefined равен undefined', () => {
			const res = strict(undefined, undefined);
			ok(res);
			assert.strictEqual(res.difference.value, undefined);
		});
		it('argtype "any"', () => assert.strictEqual(strict.argtype, 'any'));
	});

	describe('ignore', () => {
		it('всегда true, независимо от значений', () => {
			ok(ignore(1, 2));
			ok(ignore(undefined, undefined));
		});
		it('payload — expected-значение (b), без маркера "ignored"', () => {
			assert.strictEqual(ignore(1, 2).difference.value, 2 );
		});
		it('значение может отсутствовать: payload undefined, статус всё равно true', () => {
			const res = ignore(1, undefined);
			ok(res);
			assert.strictEqual(res.difference.value, undefined);
		});
		it('argtype "any", не фабрика', () => {
			assert.strictEqual(ignore.argtype, 'any');
			assert.strictEqual(ignore.length, 2);
		});
	});

	describe('approxNumber(eps)', () => {
		const near = approxNumber(1e-9);

		it('фабрика: возвращает функцию с argtype "number"', () => {
			assert.strictEqual(typeof near, 'function');
			assert.strictEqual(near.argtype, 'number');
			assert.strictEqual(near.name, 'approx_number');
		});
		it('внутри допуска → true, difference — expected-значение (b)', () => {
			// 0.1 + 0.2 === 0.30000000000000004 — тот самый случай, ради которого всё начиналось
			const res = near(0.1 + 0.2, 0.3);
			ok(res);
			assert.strictEqual(res.difference.value, 0.3);
		});
		it('вне допуска → {actual, expected, eps}', () => {
			const res = near(0.3, 0.4);
			notOk(res);
			assert.deepStrictEqual(res.difference, new SimpleDifference(0.3, 0.4, 'approx', {eps: 1e-9}));
		});
		it('граница исключена: |a-b| === eps → не совпало', () => {
			const res = approxNumber(1)(0, 1);
			notOk(res);
			assert.deepStrictEqual(res.difference, new SimpleDifference( 0, 1, 'approx', {eps: 1}));
		});
		it('NaN не совпадает ни с чем конечным', () => {
			const res = near(NaN, 1);
			notOk(res);
			assert.deepStrictEqual(res.difference,  new SimpleDifference(NaN, 1, 'approx', {eps: 1e-9}));
		});
		it('eps = 0 отключает допуск полностью: даже равные дают mismatch', () => {
			const res = approxNumber(0)(5, 5);
			notOk(res);
			assert.deepStrictEqual(res.difference,  new SimpleDifference(5, 5, 'approx', {eps: 0}));
		});
	});

	describe('byFunction(fun, argtype)', () => {
		it('предикат true → статус true, payload — expected (b)', () => {
			const res = byFunction(() => true)(1, 2);
			ok(res);
			assert.strictEqual(res.difference.value, 2);
		});
		it('предикат false → {actual, expected}', () => {
			const res = byFunction(() => false, 'falsy')(1, 2);
			notOk(res);
			assert.deepStrictEqual(res.difference,  new SimpleDifference(1, 2, 'falsy'));
		});
		it('предикат получает пару (a, b) в этом порядке', () => {
			ok(byFunction((a, b) => a < b)(1, 2));
			notOk(byFunction((a, b) => a < b)(2, 1));
		});

		it('argtype по умолчанию "any", кастомный передаётся', () => {
		debugger;
			assert.strictEqual(byFunction(() => true).argtype, 'any');
			assert.strictEqual(byFunction(() => true, '', 'number').argtype, 'number');
		});
	});
});
