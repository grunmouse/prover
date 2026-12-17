'use strict';


const assert = require('assert');
const { arrayDiff, smallArrayDiff, sortedArrayDiff, arrayParallelDiff, arrayStatus } = require('../array-diff.js');
const { strict, byFunction} = require('../cmp-primitives.js');
const CompareStatus = require('../compare-status.js');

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

const wrapCmp = (status)=>(a)=>(new CompareStatus(status, a));
const unwrapCmp = (a)=>((a && a instanceof CompareStatus ) ? a.difference: a);

describe('smallArrayDiff', () => {

	it('оба пустые — единый вид пустоты: common с пустым значением', () => {
		assert.deepStrictEqual(smallArrayDiff([], [], strict),
			[{status: 'common', value: []}]);
	});

	it('пустой a — весь b уходит в deleted', () => {
		assert.deepStrictEqual(smallArrayDiff([], [1, 2], strict),
			[{status: 'deleted', value: [1, 2]}]);
	});

	it('пустой b — весь a уходит в added', () => {
		assert.deepStrictEqual(smallArrayDiff([1, 2], [], strict),
			[{status: 'added', value: [1, 2]}]);
	});

	it('один против одного: равные — common', () => {
		assert.deepStrictEqual(smallArrayDiff([5], [5], strict),
			[{status: 'common', value: [5].map(wrapCmp(true))}]);
	});

	it('один против одного: разные — deleted раньше added', () => {
		assert.deepStrictEqual(smallArrayDiff([5], [6], strict),
			[{status: 'deleted', value: [6]}, {status: 'added', value: [5]}]);
	});

	it('один против многих: попадание в середину', () => {
		assert.deepStrictEqual(smallArrayDiff([2], [1, 2, 3], strict),
			[{status: 'deleted', value: [1]}, {status: 'common', value: [2].map(wrapCmp(true))}, {status: 'deleted', value: [3]}]);
	});

	it('один против многих: промах', () => {
		assert.deepStrictEqual(smallArrayDiff([9], [1, 2], strict),
			[{status: 'deleted', value: [1, 2]}, {status: 'added', value: [9]}]);
	});

	it('многие против одного: попадание в середину', () => {
		assert.deepStrictEqual(smallArrayDiff([1, 2, 3], [2], strict),
			[{status: 'added', value: [1]}, {status: 'common', value: [2].map(wrapCmp(true))}, {status: 'added', value: [3]}]);
	});

	it('многие против одного: промах', () => {
		assert.deepStrictEqual(smallArrayDiff([1, 3], [2], strict),
			[{status: 'deleted', value: [2]}, {status: 'added', value: [1, 3]}]);
	});

	it('payload common-блока — b-сторона сравнения', () => {
		const A = [{tag: 'x', side: 'A'}];
		const B = [{tag: 'x', side: 'B'}];
		assert.deepStrictEqual(smallArrayDiff(A, B, byTag),
			[{status: 'common', value: [{tag: 'x', side: 'B'}].map(wrapCmp(true))}]);
	});

	it('оба длинные — undefined (принятый результат)', () => {
		assert.deepStrictEqual(smallArrayDiff([1, 2], [3, 4], strict), undefined);
	});
});

describe('arrayDiff', () => {

	it('оба пустые — единый вид пустоты (нужен гвард в arrayDiff)', () => {
		assert.deepStrictEqual(arrayDiff([], [], strict),
			[{status: 'common', value: []}]);
	});

	it('полная замена', () => {
		assert.deepStrictEqual(arrayDiff([1, 2, 3], [4, 5], strict),
			[{status: 'deleted', value: [4, 5]}, {status: 'added', value: [1, 2, 3]}]);
	});

	it('равные массивы — один common', () => {
		assert.deepStrictEqual(arrayDiff([1, 2, 3], [1, 2, 3], strict),
			[{status: 'common', value: [1, 2, 3].map(wrapCmp(true))}]);
	});

	it('замена в середине: common вокруг пары deleted/added', () => {
		assert.deepStrictEqual(arrayDiff([1, 2, 3], [1, 4, 3], strict),
			[{status: 'common', value: [1].map(wrapCmp(true))}, {status: 'deleted', value: [4]},
			 {status: 'added', value: [2]}, {status: 'common', value: [3].map(wrapCmp(true))}]);
	});

	it('удаление в середине: элемент есть только в b', () => {
		assert.deepStrictEqual(arrayDiff([1, 3], [1, 2, 3], strict),
			[{status: 'common', value: [1].map(wrapCmp(true))}, {status: 'deleted', value: [2]}, {status: 'common', value: [3].map(wrapCmp(true))}]);
	});

	it('несколько разрывов', () => {
		assert.deepStrictEqual(arrayDiff([1, 2, 3], [1, 4, 3, 5, 6], strict),
			[{status: 'common', value: [1].map(wrapCmp(true))}, {status: 'deleted', value: [4]},
			 {status: 'added', value: [2]}, {status: 'common', value: [3].map(wrapCmp(true))},
			 {status: 'deleted', value: [5, 6]}]);
	});

	it('детектор усечения: пересечение прогонов режет payload (abcde vs abcXcde)', () => {
		// common 'ab' вместо 'abc': усечённый прогон отдаёт ровно выжившие элементы result
		assert.deepStrictEqual(arrayDiff(['a', 'b', 'c', 'd', 'e'], ['a', 'b', 'c', 'X', 'c', 'd', 'e'], strict),
			[{status: 'common', value: ['a', 'b'].map(wrapCmp(true))},
			 {status: 'deleted', value: ['c', 'X']},
			 {status: 'common', value: ['c', 'd', 'e'].map(wrapCmp(true))}]);
	});

	it('реверс: жадный выбор берёт прогон ближе к концу a, края расщепляются', () => {
		// tie-break сортировщика: убывание |i+k-m|, pop берёт минимум — ближайший к концу a
		assert.deepStrictEqual(arrayDiff([1, 2, 3, 4, 5], [5, 4, 3, 2, 1], strict),
			[{status: 'deleted', value: [5, 4]},
			 {status: 'added', value: [1, 2]},
			 {status: 'common', value: [3].map(wrapCmp(true))},
			 {status: 'deleted', value: [2, 1]},
			 {status: 'added', value: [4, 5]}]);
	});

	it('payload common-блоков — b-сторона сравнения', () => {
		const A = [{tag: 'x', side: 'A'}];
		const B = [{tag: 'x', side: 'B'}];
		assert.deepStrictEqual(arrayDiff(A, B, byTag),
			[{status: 'common', value: [{tag: 'x', side: 'B'}].map(wrapCmp(true))}]);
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
			[{status: 'added', value: [1]},
			 {status: 'common', value: [2, 3].map(wrapCmp(true))},
			 {status: 'deleted', value: [4]}]);
	});

	it('обратный порядок: common из пересечения, хвосты по краям', () => {
		assert.deepStrictEqual(sortedArrayDiff(numSorter)([1, 2, 3], [3, 2, 1], strict),
			[{status: 'added', value: [1, 2]},
			 {status: 'common', value: [3].map(wrapCmp(true))},
			 {status: 'deleted', value: [2, 1]}]);
	});

	it('дубликаты: b длиннее за счёт лишних копий', () => {
		assert.deepStrictEqual(sortedArrayDiff(numSorter)([1, 1], [1, 1, 1], strict),
			[{status: 'common', value: [1, 1].map(wrapCmp(true))},
			 {status: 'deleted', value: [1]}]);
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

	it('оба пустые — единый вид пустоты (нужен тот же гвард, что и в arrayDiff)', () => {
		assert.deepStrictEqual(sortedArrayDiff(numSorter)([], [], strict, numSorter),
			[{status: 'common', value: []}]);
	});
});


describe('arrayParallelDiff', () => {

	it('равные массивы — один common, value — b-сторона', () => {
		assert.deepStrictEqual(arrayParallelDiff([1, 2, 3], [1, 2, 3], strict),
			[{status: 'common', value: [1, 2, 3].map(wrapCmp(true))}]);
	});

	it('полное несовпадение — один difference, по диагностике на позицию', () => {
		assert.deepStrictEqual(arrayParallelDiff([1, 2, 3], [7, 8, 9], strict),
			[{status: 'difference', value: [
				{actual: 1, expected: 7},
				{actual: 2, expected: 8},
				{actual: 3, expected: 9}
			].map(wrapCmp(false))}]);
	});

	it('чередование статусов: common / difference / common', () => {
		assert.deepStrictEqual(arrayParallelDiff([1, 2, 3], [1, 9, 3], strict),
			[{status: 'common', value: [1].map(wrapCmp(true))},
			 {status: 'difference', value: [{actual: 2, expected: 9}].map(wrapCmp(false))},
			 {status: 'common', value: [3].map(wrapCmp(true))}]);
	});

	it('a длиннее — хвост added', () => {
		assert.deepStrictEqual(arrayParallelDiff([1, 2, 3, 4], [1, 2], strict),
			[{status: 'common', value: [1, 2].map(wrapCmp(true))}, {status: 'added', value: [3, 4]}]);
	});

	it('b длиннее — хвост deleted', () => {
		assert.deepStrictEqual(arrayParallelDiff([1, 2], [1, 2, 3, 4], strict),
			[{status: 'common', value: [1, 2].map(wrapCmp(true))}, {status: 'deleted', value: [3, 4]}]);
	});

	it('хвост в один элемент после common', () => {
		assert.deepStrictEqual(arrayParallelDiff([5, 6], [5], strict),
			[{status: 'common', value: [5].map(wrapCmp(true))}, {status: 'added', value: [6]}]);
	});

	it('переход difference → added: блоки не склеиваются', () => {
		assert.deepStrictEqual(arrayParallelDiff([1, 2, 3], [9, 9], strict),
			[{status: 'difference', value: [
				{actual: 1, expected: 9},
				{actual: 2, expected: 9}
			].map(wrapCmp(false))}, {status: 'added', value: [3]}]);
	});

	it('пустой a — всё deleted', () => {
		assert.deepStrictEqual(arrayParallelDiff([], [1, 2], strict),
			[{status: 'deleted', value: [1, 2]}]);
	});

	it('пустой b — всё added', () => {
		assert.deepStrictEqual(arrayParallelDiff([1, 2], [], strict),
			[{status: 'added', value: [1, 2]}]);
	});

	it('оба пустые — единый вид пустоты (нужен гвард в arrayParallelDiff)', () => {
		// сейчас возвращает []; ожидание согласовано ранее:
		// if(result.length === 0){ result.push({status:'common', value:[]}); }
		assert.deepStrictEqual(arrayParallelDiff([], [], strict),
			[{status: 'common', value: []}]);
	});

	it('NaN vs NaN: strict (SameValueZero) — common', () => {
		assert.deepStrictEqual(arrayParallelDiff([NaN], [NaN], strict),
			[{status: 'common', value: [NaN].map(wrapCmp(true))}]);
	});

	it('payload common-блока — b-сторона сравнения', () => {
		const A = [{tag: 'x', side: 'A'}];
		const B = [{tag: 'x', side: 'B'}];
		assert.deepStrictEqual(arrayParallelDiff(A, B, byTag),
			[{status: 'common', value: [{tag: 'x', side: 'B'}].map(wrapCmp(true))}]);
	});
});


describe('arrayStatus', () => {

	it('[] и одиночный common — истина', () => {
		assert.strictEqual(arrayStatus([]), true);
		assert.strictEqual(arrayStatus([{status: 'common', value: [1]}]), true);
	});

	it('added, deleted, difference — ложь', () => {
		assert.strictEqual(arrayStatus([{status: 'added', value: [1]}]), false);
		assert.strictEqual(arrayStatus([{status: 'deleted', value: [1]}]), false);
		assert.strictEqual(arrayStatus([{status: 'difference', value: [{actual: 1, expected: 2}]}]), false);
	});

	it('несколько блоков — ложь, даже если первый common', () => {
		assert.strictEqual(arrayStatus([
			{status: 'common', value: [1]},
			{status: 'added', value: [2]}
		]), false);
	});

	it('undefined и null — фальшь, но не строго false (текущее поведение)', () => {
		assert.ok(!arrayStatus(undefined));
		assert.ok(!arrayStatus(null));
	});
});
