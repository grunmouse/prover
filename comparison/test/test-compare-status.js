'use strict';

/**
 * Тесты задуманного поведения compare-status.js.
 * Запуск: npx mocha test-compare-status.js
 * (модули лежат в ../ относительно этого файла)
 */

const assert = require('assert');
const CompareStatus = require('../compare-status.js');

const st = (status, difference) => new CompareStatus(status, difference);
const ok = r => assert.strictEqual(r.valueOf(), true);
const notOk = r => assert.strictEqual(r.valueOf(), false);

describe('compare-status.js', () => {

	describe('CompareStatus', () => {
		it('совпало: status true → valueOf() true', () => {
			ok(st(true, 1));
		});
		it('не совпало: status false → valueOf() false', () => {
			notOk(st(false, {actual: 1, expected: 2}));
		});
		it('числовые статусы автоматически конвертируются в boolean', () => {
			ok(st(1, 'x'));
		});
		it('difference сохраняется по ссылке, без копирования', () => {
			const payload = {actual: 1, expected: 2};
			assert.strictEqual(st(false, payload).difference, payload);
		});
	});

	describe('CompareStatus.join()', () => {
		it('все совпали: status true, difference — {key: payload}', () => {
			const res = CompareStatus.join([
				['x', st(true, 1)],
				['y', st(true, 2)]
			]);
			ok(res);
			assert.deepStrictEqual(res.difference.x.difference, 1);
			assert.deepStrictEqual(res.difference.y.difference, 2);
		});
		it("один не совпал: status false, совпавшие payload'ы собираются наравне с диагностикой", () => {
			const res = CompareStatus.join([
				['x', st(true, 1)],
				['y', st(false, {actual: 2, expected: 3})]
			]);
			notOk(res);
			assert.deepStrictEqual(res.difference.x.difference, 1);
			assert.deepStrictEqual(res.difference.y.difference, {actual: 2, expected: 3});

		});
		it('пустой список записей → true и пустой объект, созданный внутри', () => {
			const res = CompareStatus.join([]);
			ok(res);
			assert.deepStrictEqual(res.difference, {});
		});
		it('into передан явно → наполняется и возвращается как difference (по ссылке)', () => {
			const into = {};
			const res = CompareStatus.join([['x', st(true, 1)]], into);
			assert.strictEqual(res.difference, into);
			assert.deepStrictEqual(into.x.difference, 1);
		});
		it('into — экземпляр класса: ключи идут собственными свойствами', () => {
			class Into {
				constructor(){
					this.x = undefined;
					this.y = undefined;
				}
			}
			const res = CompareStatus.join([
				['x', st(true, 1)],
				['y', st(false, {actual: 2, expected: 3})]
			], new Into());
			notOk(res);
			assert.ok(res.difference instanceof Into);
			assert.strictEqual(res.difference.x.difference, 1);
			assert.deepStrictEqual(res.difference.y.difference, {actual: 2, expected: 3});
		});
		it('join не инстанцирует класс: за new отвечает вызывающий', () => {
			class Into {}
			const res = CompareStatus.join([['x', st(true, 1)]], Into);
			assert.strictEqual(res.difference, Into);      // класс-функция как контейнер
			assert.strictEqual(res.difference.x.difference, 1);       // свойство повешено на сам класс
		});
		it("payload'ы не клонируются", () => {
			const diagnostic = {actual: 1, expected: 2};
			const res = CompareStatus.join([['x', st(false, diagnostic)]]);
			assert.strictEqual(res.difference.x.difference, diagnostic);
		});
	});
});
