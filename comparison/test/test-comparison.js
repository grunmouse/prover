'use strict';

const assert = require('assert');

const {
	strict, ignore, approxNumber, byFunction,

	arrayDiff, sortedArrayDiff, arrayParallelDiff,

	text, stringParallel,

	array, arrayParallel, sortedArray, tuple,

	object, struct,

	map,

	set
} = require('../comparison.js');

const {
	CombineDifference,
	ChunkedDifference,
	SetDifference,
	DictDifference,
	StructDifference,
	TupleDifference,
	SimpleDifference,
	NoDifference
} = require('../difference');

const CompareStatus = require('../compare-status.js');

// +result — статус через valueOf CompareStatus
const ok   = (result, msg) => assert.ok(  +result, msg || 'ожидался успех сравнения');
const bad  = (result, msg) => assert.ok( !+result, msg || 'ожидался провал сравнения');
const stat = (blocks) => blocks.map((block) => block.status);

const wrapCmp = (status)=>(a)=>(new CompareStatus(status, (a && a.isDifference) ? a : new NoDifference(a, 'strict')));
const unwrapCmp = (a)=>((a && a instanceof CompareStatus ) ? (a.difference instanceof NoDifference ? a.difference.value : a.difference): a);


const indexes = (newIndex, oldIndex)=>({oldIndex, newIndex});

describe('comparison.js', function(){

	describe('экспорт и argtype', function(){
		it('экспортирует все объявленные функции', function(){
			for(const name of [
				'strict','ignore','approxNumber','byFunction',
				'arrayDiff','sortedArrayDiff','arrayParallelDiff',
				'text','stringParallel',
				'array','arrayParallel','sortedArray','tuple',
				'object','struct','map','set'
			]){
				assert.strictEqual(typeof require('../comparison.js')[name], 'function', name);
			}
		});

		it('argtype у всех боевых компараторов выставлен', function(){
			assert.strictEqual(text.argtype, 'string');
			assert.strictEqual(stringParallel.argtype, 'string');
			assert.strictEqual(array(strict).argtype, 'array');
			assert.strictEqual(arrayParallel(strict).argtype, 'array');
			assert.strictEqual(sortedArray(strict, (a, b)=>a - b).argtype, 'array');
			assert.strictEqual(tuple([]).argtype, 'array');
			assert.strictEqual(object(strict).argtype, 'object');
			assert.strictEqual(struct({}).argtype, 'object');
			assert.strictEqual(map(strict).argtype, 'Map');
			assert.strictEqual(set.argtype, 'Set');
		});
	});

	describe('text', function(){
		it('равные строки - успех (fast-path через strict)', function(){
			ok(text('abc', 'abc'));
		});

		it('замена символа: точные блоки diff', function(){
			const r = text('abc', 'axc');
			bad(r);
			assert.deepStrictEqual(r.difference, new ChunkedDifference([
				{status:'common', ...indexes(0,0), value:'a'},
				{status:'deleted', oldIndex:1, value:'x'},
				{status:'added', newIndex:1, value:'b'},
				{status:'common', ...indexes(2,2), value:'c'}
			], 'string'));
		});

		it('пустая строка против непустой', function(){
			const r = text('', 'ab');
			bad(r);
			assert.deepStrictEqual(stat(r.difference), ['deleted']);
			assert.strictEqual(r.difference[0].value, 'ab');
		});
	});

	describe('stringParallel', function(){
		it('равные строки - успех', function(){
			ok(stringParallel('abc', 'abc'));
		});

		it('различие в середине: блок difference с actual/expected', function(){
			const r = stringParallel('axcd', 'abcd');
			bad(r);
			assert.deepStrictEqual(stat(r.difference), ['common','difference','common']);
			assert.strictEqual(r.difference[1].actual, 'x');
			assert.strictEqual(r.difference[1].expected, 'b');
		});

		it('разная длина: хвост deleted', function(){
			const r = stringParallel('ab', 'abc');
			bad(r);
			assert.deepStrictEqual(stat(r.difference), ['common','deleted']);
		});

		it('разная длина в другую сторону: хвост added', function(){
			const r = stringParallel('abc', 'ab');
			bad(r);
			assert.deepStrictEqual(stat(r.difference), ['common','added']);
		});
	});

	describe('array - базовый компаратор', function(){
		it('равные массивы: один common-блок, успех', function(){
			const r = array(strict)([1, 2, 3], [1, 2, 3]);
			ok(r);
			assert.deepStrictEqual(stat(r.difference), ['common']);
		});

		it('LCS: элемент вставлен в середину', function(){
			const r = array(strict)([1, 2, 3, 4], [1, 3, 4]);
			bad(r);
			assert.deepStrictEqual(stat(r.difference), ['common','added','common']);
			assert.deepStrictEqual(r.difference[1].value, [2]);
		});

		it('LCS: элемент удалён', function(){
			const r = array(strict)([1, 3], [1, 2, 3]);
			bad(r);
			assert.deepStrictEqual(stat(r.difference), ['common','deleted','common']);
			assert.deepStrictEqual(r.difference[1].value, [2]);
		});

		it('fast-path: один элемент ищется в длинном массиве', function(){
			const r = array(strict)([5], [1, 5, 2]);
			bad(r);
			assert.deepStrictEqual(stat(r.difference), ['deleted','common','deleted']);
			assert.deepStrictEqual(r.difference[1].value, [5].map(wrapCmp(true)));
		});

		it('fast-path: одиночные несовпадающие элементы', function(){
			const r = array(strict)([1], [2]);
			bad(r);
			assert.deepStrictEqual(stat(r.difference), ['deleted','added']);
		});

		it('itemCompare можно передать через byFunction', function(){
			const cmp = array(byFunction((a, b)=>a.id === b.id));
			ok(cmp([{id:1}], [{id:1}]));
			bad(cmp([{id:1}], [{id:2}]));
		});

		it('diffMethod, вернувший undefined, даёт TypeError', function(){
			assert.throws(() => array(strict, () => undefined)([1], [1]), TypeError);
		});
	});

	describe('array - builder (struct/ext)', function(){
		it('база без модификаторов: payload - массив блоков (shortcut)', function(){
			const r = array(strict)([1], [9]);
			bad(r);
			assert.ok(Array.isArray(r.difference), 'ожидался массив блоков');
		});

		it('struct: заявленные свойства уходят в блок struct', function(){
			const a = [1, 2]; a.b = 1;
			const b = [1, 2]; b.b = 2;
			const r = array(strict).struct({b: strict})(a, b);
			bad(r);
			assert.ok(r.difference.has('array'), 'базовый блок должен быть в join');
			assert.ok(r.difference.has('struct'), 'блок struct должен быть в join');
			assert.strictEqual(r.getPath('struct.b.actual'), 1);
			assert.strictEqual(r.getPath('struct.b.expected'), 2);
		});

		it('ext после struct: числовые индексы не сравниваются в ext повторно', function(){
			const a = [1, 2]; a.x = 5;
			const b = [9, 9]; b.x = 5;
			const r = array(strict).struct({b: strict}).ext(strict)(a, b);
			bad(r);
			assert.ok(r.difference.has('ext'), 'блок ext должен быть в join');
			let common = new Map(r.getPath('ext.common'))
			assert.ok(!common.has(0) && !common.has('0'), 'индексы не должны попадать в ext - их сравнивает база');
		});

		it('one-shot: struct нельзя вызвать повторно', function(){
			assert.throws(() => array(strict).struct({}).struct({}), /повторно/);
		});

		it('one-shot: после extstruct и ext мертвы', function(){
			assert.throws(() => array(strict).ext(strict).struct({}), /после ext/);
			assert.throws(() => array(strict).ext(strict).ext(strict), /повторно/);
		});
	});

	describe('arrayParallel', function(){
		it('равные массивы - успех', function(){
			ok(arrayParallel(strict)([1, 2, 3], [1, 2, 3]));
		});

		it('различие в середине: блок difference с парами', function(){
			const r = arrayParallel(strict)([1, 2, 3], [1, 9, 3]);
			bad(r);
			assert.deepStrictEqual(stat(r.difference), ['common','difference','common']);

			assert.strictEqual(r.difference[1].value[0].difference.actual, 2);
			assert.strictEqual(r.difference[1].value[0].difference.expected, 9);
		});

		it('разная длина: хвост added', function(){
			const r = arrayParallel(strict)([1, 2, 3, 4], [1, 9, 3]);
			bad(r);
			assert.deepStrictEqual(stat(r.difference), ['common','difference','common','added']);
			assert.deepStrictEqual(r.difference[3].value, [4]);
		});
	});

	describe('sortedArray', function(){
		const num = (a, b)=>a - b;

		it('слияние упорядоченных массивов', function(){
			const r = sortedArray(strict, num)([1, 3, 5], [2, 3, 6]);
			bad(r);
			assert.deepStrictEqual(stat(r.difference), ['added','deleted','common','added','deleted']);
		});

		it('равные массивы - успех', function(){
			const r = sortedArray(strict, num)([1, 2], [1, 2]);
			ok(r);
			assert.deepStrictEqual(stat(r.difference), ['common']);
		});

		it('группа с равными ключами сортировки разбирается через arrayDiff', function(){
			const r = sortedArray(strict, ()=>0)([1, 2], [3, 4]);
			bad(r);
			assert.deepStrictEqual(stat(r.difference), ['deleted','added']);
		});

		it('itemSorter, вернувший не число, даёт TypeError', function(){
			assert.throws(
				() => sortedArray(strict, ()=>NaN)([1, 3], [2, 4]),
				/не число/
			);
		});

		it('fast-path на коротких массивах работает без сортера', function(){
			const r = sortedArray(strict, num)([1], [2]);
			bad(r);
			assert.deepStrictEqual(stat(r.difference), ['deleted','added']);
		});
	});

	describe('tuple', function(){
		it('база: позиции сравниваются по индексам, payload - массив', function(){
			const r = tuple([strict, strict])([1, 2], [1, 9]);
			bad(r);
			assert.ok(r.difference instanceof TupleDifference, 'tuple даёт массив');
			assert.strictEqual(r.getPath('1.actual'), 2);
		});                                          

		it('равные - успех', function(){
			const r = tuple([strict, strict])([1, 2], [1, 2]);
			ok(r);
			assert.ok(r.difference instanceof TupleDifference);
		});

		it('tail: хвост после заявленных позиций уходит в свой блок', function(){
			const r = tuple([strict]).tail(array(strict))([1, 2, 3], [1, 2, 4]);
			bad(r);
			assert.ok(r.difference.has('tail'));
			assert.ok(r.difference.has('tuple'));
			assert.deepStrictEqual(stat(r.getPath('tail').difference), ['common','deleted','added']);
		});

		it('ext после tail: индексы исключены из ext', function(){
			const a = [1, 2, 3]; a.x = 'p';
			const b = [1, 2, 4]; b.x = 'p';
			const r = tuple([strict]).tail(array(strict)).ext(strict)(a, b);
			bad(r);
			assert.ok(r.difference.has('ext'));
			let common = new Map(r.getPath('ext.common'))
			assert.ok(!common.has(0) && !common.has('0'), 'индексы не должны попадать в ext - их сравнивает база');
		});

		it('ext без struct: индексы всё равно исключены', function(){
			const a = [1]; a.x = 5;
			const b = [9]; b.x = 6;
			const r = tuple([strict]).ext(strict)(a, b);
			bad(r);
			let common = new Map(r.getPath('ext.common'))
			assert.ok(!common.has(0) && !common.has('0'), 'индексы не должны попадать в ext - их сравнивает база');
			assert.strictEqual(common.get('x').difference.actual, 5);
		});

		it('one-shot: повторный tail - ошибка', function(){
			assert.throws(() => tuple([strict]).tail(array(strict)).tail(array(strict)), /повторно/);
		});
	});

	describe('object', function(){
		it('словарь: различие в значении попадает в common', function(){
			const r = object(strict)({a: 1, b: 2}, {a: 1, b: 3});
			bad(r);
			let common = new Map(r.difference.common)
			assert.strictEqual(common.get('b').difference.actual, 2);
			assert.strictEqual(Object.keys(r.difference.added).length, 0);
			assert.strictEqual(Object.keys(r.difference.deleted).length, 0);
		});

		it('added - ключи из первого аргумента', function(){
			const r = object(strict)({x: 1}, {});
			bad(r);
			let added = new Map(r.difference.added)
			assert.strictEqual(added.get('x'), 1);
			assert.strictEqual(Object.keys(r.difference.deleted).length, 0);
		});

		it('deleted - ключи из второго аргумента', function(){
			const r = object(strict)({}, {y: 2});
			bad(r);
			let deleted = new Map(r.difference.deleted)
			assert.strictEqual(deleted.get('y'), 2);
		});

		it('равные словари - успех', function(){
			ok(object(strict)({a: 1}, {a: 1}));
		});
	});

	describe('struct', function(){
		it('база: payload плоский, ключ - имя поля (shortcut)', function(){
			const r = struct({a: strict})({a: 1}, {a: 2});
			bad(r);
			assert.strictEqual(r.getPath('a.actual'), 1);
			
			assert.ok(r.difference instanceof StructDifference, 'без модификаторов обёртки быть не должно');
		});

		it('равные - успех', function(){
			ok(struct({a: strict})({a: 1}, {a: 1}));
		});

		it('ext: заявленные поля исключены из ext', function(){
			const r = struct({a: strict}).ext(strict)({a: 1, c: 3}, {a: 2, c: 4});
			bad(r);
			assert.ok(r.difference.has('struct'));
			assert.ok(r.difference.has('ext'));
			assert.strictEqual(r.getPath('struct.a.actual'), 1);
			
			let extCommon = new Map(r.getPath('ext.common'));
			assert.strictEqual(extCommon.get('c').difference.actual, 3);
			assert.ok(!extCommon.has('a'), 'a объявлена в struct');
		});

		it('one-shot: повторный ext - ошибка', function(){
			assert.throws(() => struct({a: strict}).ext(strict).ext(strict), /повторно/);
		});
	});

	describe('map', function(){
		it('равные Map - успех', function(){
			ok(map(strict)(new Map([['x', 1]]), new Map([['x', 1]])));
		});

		it('различие значения попадает в common', function(){
			const r = map(strict)(new Map([['x', 1]]), new Map([['x', 2]]));
			bad(r);
			assert.strictEqual(new Map(r.difference.common).get('x').difference.actual, 1);
		});

		it('added - ключи из первого аргумента', function(){
			const r = map(strict)(new Map([['x', 1], ['y', 3]]), new Map([['x', 1]]));
			bad(r);
			assert.strictEqual(new Map(r.difference.added).get('y'), 3);
		});

		it('deleted - ключи из второго аргумента', function(){
			const r = map(strict)(new Map(), new Map([['z', 2]]));
			bad(r);
			assert.strictEqual(new Map(r.difference.deleted).get('z'), 2);
		});

		it('struct: свойства Map сравниваются отдельно от элементов', function(){
			const m1 = new Map([['x', 1]]); m1.meta = 5;
			const m2 = new Map([['x', 1]]); m2.meta = 6;
			const r = map(strict).struct({meta: strict})(m1, m2);
			bad(r);
			assert.ok(r.difference.has('map'), 'базовый блок должен быть под ключом map');
			assert.strictEqual(r.getPath('struct.meta.actual'), 5);
		});
	});

	describe('set', function(){
		it('равные множества - успех', function(){
			ok(set(new Set([1]), new Set([1])));
		});

		it('added - элементы первого аргумента, deleted - второго', function(){
			const r = set(new Set([1, 2]), new Set([2, 3]));
			bad(r);
			assert.ok(r.difference.added.has(1));
			assert.ok(r.difference.deleted.has(3));
			assert.ok(r.difference.common.has(2));
		});
		// builder-методы set сознательно не тестируются: set - одиночка,
		// вызов set.ext() мутирует общий экспорт для всех тестов в процессе
	});



});
