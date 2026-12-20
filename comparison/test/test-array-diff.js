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

