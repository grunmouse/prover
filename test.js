'use strict';


const assert = require('assert');
const { arrayDiff, smallArrayDiff, sortedArrayDiff, arrayParallelDiff } = require('../array-diff.js');
const { strict, byFunction} = require('../cmp-primitives.js');
const CompareStatus = require('../compare-status.js');
const {
	CombineDifference, 
	ChunkedDifference,
	DictDifference,
	SetDifference,
	StructDifference,
	TupleDifference,
	SimpleDifference,
	NoDifference
} = require('../difference.js');

function mulberry32(seed){
	let state = seed;
	return function(){
		state |= 0;
		state = (state + 0x6D2B79F5) | 0;
		let t = Math.imul(state ^ (state >>> 15), 1 | state);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

const byTag = byFunction((a,b)=>(a.tag === b.tag));

const wrapCmp = (status, type="strict")=>(a)=>(new CompareStatus(status, (a && a.isDifference) ? a : new NoDifference(a, type)));
const unwrapCmp = (a)=>((a && a instanceof CompareStatus ) ? (a.difference instanceof NoDifference ? a.difference.value : a.difference): a);

const indexes = (newIndex, oldIndex)=>({oldIndex, newIndex});

describe('smallArrayDiff', () => {

	it('оба пустые — единый вид пустоты', () => {
		const diff = arrayDiff([], [], strict);
		assert.equal(diff.length, 1);
		assert.equal(diff[0].status, 'common');
		assert.deepStrictEqual(diff[0].value, []);
	});
	
	it('пустой a — весь b уходит в deleted', () => {
		assert.deepStrictEqual(smallArrayDiff([], [1, 2], strict),
			[{status: 'deleted', oldIndex:0, value: [1, 2]}]);
	});

	it('пустой b — весь a уходит в added', () => {
		assert.deepStrictEqual(smallArrayDiff([1, 2], [], strict),
			[{status: 'added', newIndex:0, value: [1, 2]}]);
	});

	it('один против одного: равные — common', () => {
		assert.deepStrictEqual(smallArrayDiff([5], [5], strict),
			[{status: 'common', ...indexes(0,0), value: [5].map(wrapCmp(true))}]);
	});

	it('один против одного: разные — deleted раньше added', () => {
		assert.deepStrictEqual(smallArrayDiff([5], [6], strict),
			[{status: 'deleted', oldIndex:0, value: [6]}, {status: 'added', newIndex:0, value: [5]}]);
	});

	it('один против многих: попадание в середину', () => {
		assert.deepStrictEqual(smallArrayDiff([2], [1, 2, 3], strict),
			[
			{status: 'deleted', oldIndex:0, value: [1]}, 
			{status: 'common', ...indexes(0,1), value: [2].map(wrapCmp(true))}, 
			{status: 'deleted', oldIndex:2, value: [3]}
			]
		);
	});

	it('один против многих: промах', () => {
		assert.deepStrictEqual(smallArrayDiff([9], [1, 2], strict),
			[{status: 'deleted', oldIndex:0, value: [1, 2]}, {status: 'added', newIndex:0, value: [9]}]);
	});

	it('многие против одного: попадание в середину', () => {
		assert.deepStrictEqual(smallArrayDiff([1, 2, 3], [2], strict),
			[
			{status: 'added', newIndex:0, value: [1]}, 
			{status: 'common', ...indexes(1,0), value: [2].map(wrapCmp(true))}, 
			{status: 'added', newIndex:2, value: [3]}
			]
		);
	});

	it('многие против одного: промах', () => {
		assert.deepStrictEqual(smallArrayDiff([1, 3], [2], strict),
			[{status: 'deleted', oldIndex:0, value: [2]}, {status: 'added', newIndex:0, value: [1, 3]}]);
	});

	it('payload common-блока — b-сторона сравнения', () => {
		const A = [{tag: 'x', side: 'A'}];
		const B = [{tag: 'x', side: 'B'}];
		assert.deepStrictEqual(smallArrayDiff(A, B, byTag),
			[{status: 'common', ...indexes(0,0), value: [{tag: 'x', side: 'B'}].map(wrapCmp(true, 'custom'))}]);
	});

	it('оба длинные — undefined (принятый результат)', () => {
		assert.deepStrictEqual(smallArrayDiff([1, 2], [3, 4], strict), undefined);
	});
});

describe('arrayDiff', () => {

	it('оба пустые — единый вид пустоты', () => {
		const diff = arrayDiff([], [], strict);
		assert.equal(diff.length, 1);
		assert.equal(diff[0].status, 'common');
		assert.deepStrictEqual(diff[0].value, []);
	});

	it('полная замена', () => {
		assert.deepStrictEqual(arrayDiff([1, 2, 3], [4, 5], strict),
			[{status: 'deleted', oldIndex:0, value: [4, 5]}, {status: 'added', newIndex:0, value: [1, 2, 3]}]);
	});

	it('равные массивы — один common', () => {
		assert.deepStrictEqual(arrayDiff([1, 2, 3], [1, 2, 3], strict),
			[{status: 'common', ...indexes(0,0), value: [1, 2, 3].map(wrapCmp(true))}]);
	});

	it('замена в середине: common вокруг пары deleted/added', () => {
		assert.deepStrictEqual(arrayDiff([1, 2, 3], [1, 4, 3], strict),
			[
			{status: 'common', ...indexes(0,0), value: [1].map(wrapCmp(true))}, 
			{status: 'deleted', oldIndex:1, value: [4]},
			{status: 'added', newIndex:1, value: [2]}, 
			{status: 'common', ...indexes(2,2), value: [3].map(wrapCmp(true))}
			]
		);
	});

	it('удаление в середине: элемент есть только в b', () => {
		assert.deepStrictEqual(arrayDiff([1, 3], [1, 2, 3], strict),
			[
			{status: 'common', ...indexes(0,0), value: [1].map(wrapCmp(true))}, 
			{status: 'deleted', oldIndex:1, value: [2]}, 
			{status: 'common', ...indexes(1,2), value: [3].map(wrapCmp(true))}
			]
		);
	});

	it('несколько разрывов', () => {
		assert.deepStrictEqual(arrayDiff([1, 2, 3], [1, 4, 3, 5, 6], strict),
			[
			{status: 'common', ...indexes(0,0), value: [1].map(wrapCmp(true))}, 
			{status: 'deleted', oldIndex:1, value: [4]},
			{status: 'added', newIndex:1, value: [2]}, 
			{status: 'common', ...indexes(2,2), value: [3].map(wrapCmp(true))},
			{status: 'deleted', oldIndex:3, value: [5, 6]}
			]
		);
	});

	it('детектор усечения: пересечение прогонов режет payload (abcde vs abcXcde)', () => {
		// common 'ab' вместо 'abc': усечённый прогон отдаёт ровно выжившие элементы result
		assert.deepStrictEqual(arrayDiff(['a', 'b', 'c', 'd', 'e'], ['a', 'b', 'c', 'X', 'c', 'd', 'e'], strict),
			[{status: 'common', ...indexes(0,0), value: ['a', 'b'].map(wrapCmp(true))},
			 {status: 'deleted', oldIndex:2, value: ['c', 'X']},
			 {status: 'common', ...indexes(2, 4), value: ['c', 'd', 'e'].map(wrapCmp(true))}]);
	});

	it('реверс: жадный выбор берёт прогон ближе к концу a, края расщепляются', () => {
		// tie-break сортировщика: убывание |i+k-m|, pop берёт минимум — ближайший к концу a
		assert.deepStrictEqual(arrayDiff([1, 2, 3, 4, 5], [5, 4, 3, 2, 1], strict),
			[{status: 'deleted', oldIndex:0, value: [5, 4]},
			 {status: 'added', newIndex:0, value: [1, 2]},
			 {status: 'common', oldIndex:2, newIndex:2, value: [3].map(wrapCmp(true))},
			 {status: 'deleted', oldIndex: 3, value: [2, 1]},
			 {status: 'added', newIndex: 3, value: [4, 5]}]);
	});

	it('payload common-блоков — b-сторона сравнения', () => {
		const A = [{tag: 'x', side: 'A'}];
		const B = [{tag: 'x', side: 'B'}];
		assert.deepStrictEqual(arrayDiff(A, B, byTag),
			[{status: 'common', newIndex:0, oldIndex:0, value: [{tag: 'x', side: 'B'}].map(wrapCmp(true, 'custom'))}]);
	});



	it('свойство: словарь статусов и реконструкция на 2000 случайных пар', () => {
		const rnd = mulberry32(20260215);
		for(let trial = 0; trial < 2000; ++trial){
			const alphabet = rnd() < 0.5 ? 'ab' : 'abc';
			const a = [];
			const b = [];
			for(let i = 0, la = Math.floor(rnd() * 13); i < la; ++i) a.push(alphabet[Math.floor(rnd() * alphabet.length)]);
			for(let j = 0, lb = Math.floor(rnd() * 13); j < lb; ++j) b.push(alphabet[Math.floor(rnd() * alphabet.length)]);
			const diff = arrayDiff(a, b, strict);
			const ra = [], rb = [];
			let prevStatus = null;
			if(diff.length === 1 && diff[0].status=== 'common' && Array.isArray(diff[0].value) && diff[0].value.length===0){
				continue;
			}
			for(const block of diff){
				assert.ok(['added', 'deleted', 'common'].includes(block.status), 'неизвестный статус: ' + block.status);
				assert.notStrictEqual(block.status, prevStatus, 'смежные одноимённые блоки');
				prevStatus = block.status;
				assert.ok(Array.isArray(block.value) && block.value.length > 0, 'пустое значение блока ' + block.status);
				if(block.status === 'added') ra.push(...block.value);
				else if(block.status === 'deleted') rb.push(...block.value);
				else { ra.push(...block.value); rb.push(...block.value); }
			}
			assert.deepStrictEqual(ra.map(unwrapCmp), a, 'added+common != a');
			assert.deepStrictEqual(rb.map(unwrapCmp), b, 'deleted+common != b');
		}
	});

	it('исчерпывающий перебор: все пары строк ab до длины 4 (961 пара)', () => {
		const words = [];
		for(let len = 0; len <= 4; ++len)
			for(let mask = 0; mask < (1 << len); ++mask){
				const w = [];
				for(let i = 0; i < len; ++i) w.push((mask >> i) & 1 ? 'b' : 'a');
				words.push(w);
			}
		for(const a of words)
			for(const b of words){
				const diff = arrayDiff(a, b, strict);
				const ra = [], rb = [];
				let prevStatus = null;
				if(diff.length === 1 && diff[0].status=== 'common' && Array.isArray(diff[0].value) && diff[0].value.length===0){
					continue;
				}
				for(const block of diff){
					assert.ok(['added', 'deleted', 'common'].includes(block.status), 'неизвестный статус: ' + block.status);
					assert.notStrictEqual(block.status, prevStatus, 'смежные одноимённые блоки');
					prevStatus = block.status;
					assert.ok(block.value.length > 0, 'пустое значение блока ' + block.status);
					if(block.status === 'added') ra.push(...block.value);
					else if(block.status === 'deleted') rb.push(...block.value);
					else { ra.push(...block.value); rb.push(...block.value); }
				}
				assert.deepStrictEqual(ra.map(unwrapCmp), a);
				assert.deepStrictEqual(rb.map(unwrapCmp), b);
			}
	});
});

describe('sortedArrayDiff', () => {

	const numSorter = (x, y) => x - y;

	it('базовый порядок: added слева, deleted справа', () => {
		assert.deepStrictEqual(sortedArrayDiff(numSorter)([1, 2, 3], [2, 3, 4], strict),
			[{status: 'added', newIndex:0, value: [1]},
			 {status: 'common', ...indexes(1,0), value: [2, 3].map(wrapCmp(true))},
			 {status: 'deleted', oldIndex: 2, value: [4]}]);
	});

	it('обратный порядок: common из пересечения, хвосты по краям', () => {
		assert.deepStrictEqual(sortedArrayDiff(numSorter)([1, 2, 3], [3, 2, 1], strict),
			[{status: 'added', newIndex:0, value: [1, 2]},
			 {status: 'common', ...indexes(2,0), value: [3].map(wrapCmp(true))},
			 {status: 'deleted', oldIndex:1, value: [2, 1]}]);
	});

	it('дубликаты: b длиннее за счёт лишних копий', () => {
	debugger;
		assert.deepStrictEqual(sortedArrayDiff(numSorter)([1, 1], [1, 1, 1], strict),
			[
			{status: 'common', ...indexes(0,0), value: [1, 1].map(wrapCmp(true))},
			{status: 'deleted', oldIndex:2, value: [1]}
			]
		);
	});

	it('детектор: после unsorted-сплайса возможны смежные added (решение о склейке не принято)', () => {
		const A = [{key: 1, tag: 'p'}, {key: 2, tag: 'u1'}, {key: 3, tag: 'u2'}];
		const B = [{key: 0, tag: 'd'}, {key: 2, tag: 'u2'}, {key: 3, tag: 'u1'}];
		const diff = sortedArrayDiff((x, y) => x.key - y.key)(A, B, byTag);
		assert.deepStrictEqual(diff.map(b => b.status),
			['deleted', 'added', 'added', 'common', 'deleted']);
		assert.strictEqual(diff[1].status, diff[2].status);
	});

	it('itemSorter, вернувший NaN, отклоняется TypeError (требует гварда Number.isFinite)', function(){
		this.timeout(100); // без гварда тест завис бы; короткий таймаут делает отказ быстрым
		
		assert.throws(() => sortedArrayDiff(() => NaN)([1,2], [1,2], strict), TypeError);
	});

	it('оба пустые — единый вид пустоты', () => {
		const diff = arrayDiff([], [], strict);
		assert.equal(diff.length, 1);
		assert.equal(diff[0].status, 'common');
		assert.deepStrictEqual(diff[0].value, []);
	});

});


describe('arrayParallelDiff', () => {

	it('равные массивы — один common, value — b-сторона', () => {
		assert.deepStrictEqual(arrayParallelDiff([1, 2, 3], [1, 2, 3], strict),
			[{status: 'common', ...indexes(0,0), value: [1, 2, 3].map(wrapCmp(true))}]);
	});

	it('полное несовпадение — один difference, по диагностике на позицию', () => {
		assert.deepStrictEqual(arrayParallelDiff([1, 2, 3], [7, 8, 9], strict),
			[{status: 'difference', ...indexes(0,0), value: [
				new SimpleDifference(1, 7, 'strict'),
				new SimpleDifference(2, 8, 'strict'),
				new SimpleDifference(3, 9, 'strict')
			].map(wrapCmp(false))}]);
	});

	it('чередование статусов: common / difference / common', () => {
		assert.deepStrictEqual(arrayParallelDiff([1, 2, 3], [1, 9, 3], strict),
			[
			{status: 'common', ...indexes(0,0), value: [1].map(wrapCmp(true))},
			{status: 'difference', ...indexes(1,1), value: [new SimpleDifference(2, 9, 'strict')].map(wrapCmp(false))},
			{status: 'common', ...indexes(2,2), value: [3].map(wrapCmp(true))}
			]
		);
	});

	it('a длиннее — хвост added', () => {
		assert.deepStrictEqual(arrayParallelDiff([1, 2, 3, 4], [1, 2], strict),
			[{status: 'common', ...indexes(0,0), value: [1, 2].map(wrapCmp(true))}, {status: 'added', newIndex:2, value: [3, 4]}]);
	});

	it('b длиннее — хвост deleted', () => {
		assert.deepStrictEqual(arrayParallelDiff([1, 2], [1, 2, 3, 4], strict),
			[{status: 'common', ...indexes(0,0), value: [1, 2].map(wrapCmp(true))}, {status: 'deleted', oldIndex:2, value: [3, 4]}]);
	});

	it('хвост в один элемент после common', () => {
		assert.deepStrictEqual(arrayParallelDiff([5, 6], [5], strict),
			[{status: 'common', ...indexes(0,0), value: [5].map(wrapCmp(true))}, {status: 'added', newIndex:1, value: [6]}]);
	});

	it('переход difference → added: блоки не склеиваются', () => {
		assert.deepStrictEqual(arrayParallelDiff([1, 2, 3], [9, 9], strict),
			[{status: 'difference', ...indexes(0,0), value: [
				new SimpleDifference(1, 9, 'strict'),
				new SimpleDifference(2, 9, 'strict')
			].map(wrapCmp(false))}, {status: 'added', newIndex:2, value: [3]}]);
	});

	it('пустой a — всё deleted', () => {
		assert.deepStrictEqual(arrayParallelDiff([], [1, 2], strict),
			[{status: 'deleted', oldIndex:0, value: [1, 2]}]);
	});

	it('пустой b — всё added', () => {
		assert.deepStrictEqual(arrayParallelDiff([1, 2], [], strict),
			[{status: 'added', newIndex:0, value: [1, 2]}]);
	});

	it('оба пустые — единый вид пустоты', () => {
		const diff = arrayDiff([], [], strict);
		assert.equal(diff.length, 1);
		assert.equal(diff[0].status, 'common');
		assert.deepStrictEqual(diff[0].value, []);
	});
	
	it('NaN vs NaN: strict (SameValueZero) — common', () => {
		assert.deepStrictEqual(arrayParallelDiff([NaN], [NaN], strict),
			[{status: 'common', ...indexes(0,0), value: [NaN].map(wrapCmp(true))}]);
	});

	it('payload common-блока — b-сторона сравнения', () => {
		const A = [{tag: 'x', side: 'A'}];
		const B = [{tag: 'x', side: 'B'}];
		assert.deepStrictEqual(arrayParallelDiff(A, B, byTag),
			[{status: 'common', ...indexes(0,0), value: [{tag: 'x', side: 'B'}].map(wrapCmp(true, 'custom'))}]);
	});
});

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
});'use strict';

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
const assert = require('assert');
const CompareStatus = require('../compare-status');
const {
	CombineDifference,
	ChunkedDifference,
	SetDifference,
	DictDifference,
	StructDifference,
	TupleDifference,
	SimpleDifference
} = require('../difference');

describe('isDifference', () => {
	it('returns true for StructDifference', () => {
		assert.strictEqual((new StructDifference([])).isDifference, true);
	});

	it('returns true for TupleDifference', () => {
		assert.strictEqual((new TupleDifference([])).isDifference, true);
	});

	it('returns true for SimpleDifference', () => {
		assert.strictEqual((new SimpleDifference(1, 2)).isDifference, true);
	});

	it('returns true for SetDifference', () => {
		assert.strictEqual(
			(new SetDifference({ common: [], added: [], deleted: [] })).isDifference,
			true
		);
	});

	it('returns true for DictDifference', () => {
		assert.strictEqual(
			(new DictDifference({ common: [], added: [], deleted: [] })).isDifference,
			true
		);
	});

	it('returns true for CombineDifference', () => {
		assert.strictEqual((new CombineDifference()).isDifference, true);
	});

	it('returns true for ChunkedDifference', () => {
		assert.strictEqual((new ChunkedDifference([], 'test')).isDifference, true);
	});

});

describe('CompareStatus.getPath', () => {
	describe('navigation into difference classes', () => {
		it('navigates into nested StructDifference', () => {
			const inner = new StructDifference([['b', 42]]);
			const outer = new StructDifference([['a', new CompareStatus(true, inner)]]);
			const status = new CompareStatus(true, outer);
			assert.strictEqual(status.getPath('a.b'), 42);
		});

		it('navigates into TupleDifference by index', () => {
			const inner = new TupleDifference([10, 20, 30]);
			const outer = new StructDifference([['a', new CompareStatus(true, inner)]]);
			const status = new CompareStatus(true, outer);
			assert.strictEqual(status.getPath('a.0'), 10);
			assert.strictEqual(status.getPath('a.2'), 30);
		});

		it('navigates into CombineDifference (Map-like)', () => {
			const inner = new CombineDifference([['x', 100], ['y', 200]]);
			const outer = new StructDifference([['a', new CompareStatus(true, inner)]]);
			const status = new CompareStatus(true, outer);
			assert.strictEqual(status.getPath('a.x'), 100);
			assert.strictEqual(status.getPath('a.y'), 200);
		});

		it('navigates into SetDifference properties', () => {
			const inner = new SetDifference({
				common: [1, 2],
				added: [3],
				deleted: [4]
			});
			const outer = new StructDifference([['a', new CompareStatus(true, inner)]]);
			const status = new CompareStatus(true, outer);
			assert.deepStrictEqual(status.getPath('a.added'), [3]);
			assert.deepStrictEqual(status.getPath('a.common'), [1, 2]);
		});

		it('navigates through multiple levels', () => {
			const deep = new StructDifference([['c', 'deep-value']]);
			const middle = new StructDifference([['b', new CompareStatus(true, deep)]]);
			const outer = new StructDifference([['a', new CompareStatus(true, middle)]]);
			const status = new CompareStatus(true, outer);
			assert.strictEqual(status.getPath('a.b.c'), 'deep-value');
		});

		it('navigates into SimpleDifference properties', () => {
			const inner = new SimpleDifference('actual-val', 'expected-val');
			const outer = new StructDifference([['a', new CompareStatus(true, inner)]]);
			const status = new CompareStatus(true, outer);
			assert.strictEqual(status.getPath('a.actual'), 'actual-val');
			assert.strictEqual(status.getPath('a.expected'), 'expected-val');
		});

		it('returns value at the end of path without entering', () => {
			const diff = new StructDifference([['a', 1], ['b', 2]]);
			const status = new CompareStatus(true, diff);
			assert.strictEqual(status.getPath('a'), 1);
			assert.strictEqual(status.getPath('b'), 2);
		});

		it('accepts path as array of keys', () => {
			const inner = new StructDifference([['b', 99]]);
			const outer = new StructDifference([['a', new CompareStatus(true, inner)]]);
			const status = new CompareStatus(true, outer);
			assert.strictEqual(status.getPath(['a', 'b']), 99);
		});
	});

	describe('rejection of non-difference classes', () => {
		it('throws when entering CompareStatus with plain object difference', () => {
			const inner = { b: 42 };
			const outer = new StructDifference([['a', new CompareStatus(true, inner)]]);
			const status = new CompareStatus(true, outer);
			assert.throws(() => status.getPath('a.b'), RangeError);
		});

		it('throws when entering CompareStatus with plain array difference', () => {
			const inner = [1, 2, 3];
			const outer = new StructDifference([['a', new CompareStatus(true, inner)]]);
			const status = new CompareStatus(true, outer);
			assert.throws(() => status.getPath('a.0'), RangeError);
		});

		it('throws when entering CompareStatus with plain Map difference', () => {
			const inner = new Map([['x', 10]]);
			const outer = new StructDifference([['a', new CompareStatus(true, inner)]]);
			const status = new CompareStatus(true, outer);
			assert.throws(() => status.getPath('a.x'), RangeError);
		});

		it('throws when path goes through primitive value', () => {
			const diff = new StructDifference([['a', 42]]);
			const status = new CompareStatus(true, diff);
			assert.throws(() => status.getPath('a.b'), RangeError);
		});

		it('throws when path goes through null value', () => {
			const diff = new StructDifference([['a', null]]);
			const status = new CompareStatus(true, diff);
			assert.throws(() => status.getPath('a.b'), RangeError);
		});

		it('throws when path goes through missing key', () => {
			const diff = new StructDifference([['a', 1]]);
			const status = new CompareStatus(true, diff);
			assert.throws(() => status.getPath('b.c'), RangeError);
		});
	});

	describe('edge cases', () => {
		it('returns undefined for missing key at end of path', () => {
			const diff = new StructDifference([['a', 1]]);
			const status = new CompareStatus(true, diff);
			assert.strictEqual(status.getPath('b'), undefined);
		});

		it('valueOf returns boolean status', () => {
			const statusTrue = new CompareStatus(true, new StructDifference([]));
			const statusFalse = new CompareStatus(false, new StructDifference([]));
			assert.strictEqual(statusTrue.valueOf(), true);
			assert.strictEqual(statusFalse.valueOf(), false);
			assert.strictEqual(+statusTrue, 1);
			assert.strictEqual(+statusFalse, 0);
		});

		it('status is coerced to boolean in constructor', () => {
			const status = new CompareStatus(1, new StructDifference([]));
			assert.strictEqual(status.status, true);
			const status2 = new CompareStatus(0, new StructDifference([]));
			assert.strictEqual(status2.status, false);
		});
	});
});'use strict';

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
const assert = require('assert');
const { findSubstrings, findDiagSubstrings } = require('../common-array-diff.js');

describe.skip('findDiagSubstrings - эвристика', () => {
    function countCalls(m, n, fn) {
        let calls = 0;
        const a = Array.from({length: m}, (_, i) => i);
        const b = Array.from({length: n}, (_, i) => i);
        const compareAt = (i, j) => {
            calls++;
            return a[i] === b[j];
        };
        const result = fn(m, n, compareAt);
        return { calls, result };
    }

    describe('полное совпадение одинаковых массивов', () => {
        it('должно сделать ровно min(m,n) вызовов', () => {
            const { calls, result } = countCalls(100, 100, findDiagSubstrings);
            assert.strictEqual(calls, 100); // эвристика сработала
            assert.strictEqual(result.length, 1);
            assert.strictEqual(result[0].length, 100);
            assert.strictEqual(result[0].i, 0);
            assert.strictEqual(result[0].j, 0);
        });

        it('классический алгоритм сделал бы m*n вызовов', () => {
            const { calls } = countCalls(100, 100, findSubstrings);
            assert.strictEqual(calls, 10000);
        });
    });

    describe('a — непрерывный подмассив b (со сдвигом)', () => {
        it('эвристика срабатывает на диагонали d = -shift', () => {
            let calls = 0;
            const a = [10, 20, 30, 40, 50];
            const b = [0, 0, 10, 20, 30, 40, 50];
            const compareAt = (i, j) => {
                calls++;
                return a[i] === b[j];
            };
            const result = findDiagSubstrings(a.length, b.length, compareAt);
            assert.strictEqual(calls, 5); // min(5, 7) = 5
            assert.strictEqual(result.length, 1);
            assert.strictEqual(result[0].i, 0);
            assert.strictEqual(result[0].j, 2); // сдвиг на 2
            assert.strictEqual(result[0].length, 5);
        });
    });

    describe('a — подмассив b с начала', () => {
        it('эвристика срабатывает на диагонали d = 0', () => {
            let calls = 0;
            const a = [1, 2, 3];
            const b = [1, 2, 3, 4, 5, 6];
            const compareAt = (i, j) => {
                calls++;
                return a[i] === b[j];
            };
            const result = findDiagSubstrings(a.length, b.length, compareAt);
            assert.strictEqual(calls, 3);
            assert.strictEqual(result.length, 1);
            assert.strictEqual(result[0].length, 3);
        });
    });

    describe('один элемент отличается в середине', () => {
        it('эвристика НЕ должна срабатывать', () => {
            let calls = 0;
            const a = [1, 2, 999, 4, 5];
            const b = [1, 2, 3, 4, 5];
            const compareAt = (i, j) => {
                calls++;
                return a[i] === b[j];
            };
            const result = findDiagSubstrings(a.length, b.length, compareAt);
            // Эвристика не сработает: на d=0 две подстроки (длины 2 и 2)
            assert.ok(calls > 5, 'должно быть больше вызовов, чем min(m,n)');
            assert.ok(result.length >= 2, 'должно быть несколько подстрок');
        });
    });

    describe('полностью разные массивы', () => {
        it('эвристика не срабатывает, обходятся все диагонали', () => {
            let calls = 0;
            const a = [1, 2, 3, 4];
            const b = [5, 6, 7, 8];
            const compareAt = (i, j) => {
                calls++;
                return a[i] === b[j];
            };
            const result = findDiagSubstrings(a.length, b.length, compareAt);
            // Все диагонали проверены, ни на одной нет совпадений
            assert.strictEqual(calls, 16); // 4*4
            assert.strictEqual(result.length, 0);
        });
    });

    describe('корректность результата vs классический алгоритм', () => {
        function normalize(result) {
            return result.map(r => ({
                i: r.i, j: r.j, length: r.length, k: r.k, l: r.l
            }));
        }

        it('результаты диагонального и классического алгоритмов совпадают', () => {
            const cases = [
                [[1,2,3,4,5], [1,2,3,4,5]],
                [[1,2,3], [1,2,3,4,5]],
                [[1,2,3,4,5], [1,2,3]],
                [[1,2,99,4,5], [1,2,3,4,5]],
                [[1,2,3,4,5], [6,2,3,4,8]],
                [[], [1,2,3]],
                [[1,2,3], []],
                [[], []],
                [[1,2,3,4,5,6,7], [0,1,2,3,8,9,4,5,6,7,10]]
            ];

            for (const [a, b] of cases) {
                const r1 = findSubstrings(a.length, b.length, (i, j) => a[i] === b[j]);
                const r2 = findDiagSubstrings(a.length, b.length, (i, j) => a[i] === b[j]);
                assert.deepStrictEqual(
                    normalize(r1),
                    normalize(r2),
                    `расхождение на a=${JSON.stringify(a)}, b=${JSON.stringify(b)}`
                );
            }
        });
    });
});'use strict';
const assert = require('assert');

const { setDiff } = require('../set-diff.js');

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
"use strict";

const assert = require("assert");
const { textDiff } = require("../text-diff.js");

const VALID_STATUSES = new Set(["common", "added", "deleted"]);

const indexes = (newIndex, oldIndex)=>({oldIndex, newIndex});

// Проверяет базовые правила любого валидного диффа
function assertValidDiff(a, b, diff) {
	let restoredA = "";
	let restoredB = "";

	for (let i = 0; i < diff.length; i++) {
		const { status, value } = diff[i];

		assert.ok(VALID_STATUSES.has(status), `Неизвестный статус: ${status}`);
		assert.strictEqual(typeof value, "string");
		assert.ok(status=== 'common' || value.length > 0, "Пустой блок в диффе");

		if (i > 0) {
			assert.notStrictEqual(diff[i - 1].status, status, "Два одинаковых статуса подряд");
		}

		if (status === "added") restoredA += value;
		else if (status === "deleted") restoredB += value;
		else {
			restoredA += value;
			restoredB += value;
		}
	}

	assert.strictEqual(restoredA, a, "Не удалось собрать строку a");
	assert.strictEqual(restoredB, b, "Не удалось собрать строку b");
}

describe("textDiff", () => {
	describe("крайние случаи", () => {
		it("пустые строки", () => {
			assert.deepStrictEqual(textDiff("", ""), [{status:'common', value: ""}]);
			assert.deepStrictEqual(textDiff("", "abc"), [{ status: "deleted", oldIndex:0, value: "abc" }]);
			assert.deepStrictEqual(textDiff("abc", ""), [{ status: "added", newIndex:0, value: "abc" }]);
		});

		it("одиночные символы", () => {
			assert.deepStrictEqual(textDiff("x", "x"), [{ status: "common", ...indexes(0,0), value: "x" }]);
			assert.deepStrictEqual(textDiff("x", "y"), [
				{ status: "deleted", oldIndex:0, value: "y" },
				{ status: "added", newIndex:0, value: "x" }
			]);
		});

		it("эмодзи (суррогатные пары не рвутся)", () => {
			assert.deepStrictEqual(textDiff("👍ab", "👍ac"), [
				{ status: "common", ...indexes(0,0), value: "👍a" },
				{ status: "deleted", oldIndex:2, value: "c" },
				{ status: "added", newIndex:2, value: "b" }
			]);
		});
	});

	describe("базовые сценарии", () => {
		it("равные и полностью разные строки", () => {
			assert.deepStrictEqual(textDiff("abc", "abc"), [{ status: "common", ...indexes(0,0), value: "abc" }]);
			assert.deepStrictEqual(textDiff("abc", "xyz"), [
				{ status: "deleted", oldIndex:0, value: "xyz" },
				{ status: "added", newIndex:0, value: "abc" }
			]);
		});

		it("замена, вставка и удаление в середине", () => {
			assert.deepStrictEqual(textDiff("abcd", "axcd"), [
				{ status: "common", ...indexes(0,0), value: "a" },
				{ status: "deleted", oldIndex:1, value: "x" },
				{ status: "added", newIndex:1, value: "b" },
				{ status: "common", ...indexes(2,2), value: "cd" }
			]);

			assert.deepStrictEqual(textDiff("acd", "abcd"), [
				{ status: "common", ...indexes(0,0), value: "a" },
				{ status: "deleted", oldIndex:1, value: "b" },
				{ status: "common", ...indexes(1,2), value: "cd" }
			]);

			assert.deepStrictEqual(textDiff("abcd", "acd"), [
				{ status: "common", ...indexes(0,0), value: "a" },
				{ status: "added", newIndex: 1, value: "b" },
				{ status: "common", ...indexes(2,1), value: "cd" }
			]);
		});

		it("несколько разрывов и выравнивание повторов", () => {
			assert.deepStrictEqual(textDiff("xabx", "yaby"), [
				{ status: "deleted", oldIndex:0, value: "y" },
				{ status: "added", newIndex:0, value: "x" },
				{ status: "common", ...indexes(1,1), value: "ab" },
				{ status: "deleted", oldIndex:3, value: "y" },
				{ status: "added", newIndex:3, value: "x" }
			]);

			assert.deepStrictEqual(textDiff("aaaab", "aabaa"), [
				{ status: "added", newIndex:0, value: "aa" },
				{ status: "common", ...indexes(2,0), value: "aab" },
				{ status: "deleted", oldIndex:3, value: "aa" }
			]);
		});
	});

	describe("проверка общих свойств (fuzzing)", () => {
		it("все комбинации для бинарного алфавита до длины 6", () => {
			// 2^7 - 1 = 127 строк: от "" до "111111"
			const strings = [""];
			for (let len = 1; len <= 6; len++) {
				for (let mask = 0; mask < (1 << len); mask++) {
					strings.push(mask.toString(2).padStart(len, "0"));
				}
			}

			for (const a of strings) {
				for (const b of strings) {
					assertValidDiff(a, b, textDiff(a, b));
				}
			}
		});

		it("случайные пары строк", () => {
			const chars = "abcаб👍";
			const randomStr = (maxLen) => {
				const len = Math.floor(Math.random() * (maxLen + 1));
				const arr = [...chars]; // корректно разбивает эмодзи
				return Array.from({ length: len }, () => arr[Math.floor(Math.random() * arr.length)]).join("");
			};

			for (let i = 0; i < 500; i++) {
				const a = randomStr(20);
				const b = randomStr(20);
				assertValidDiff(a, b, textDiff(a, b));
			}
		});
	});
});
