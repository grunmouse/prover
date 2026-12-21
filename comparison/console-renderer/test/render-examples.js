'use strict';

/**
 * Примеры для отладки рендеринга визуальной модели.
 *
 * Каждый кейс — объект {id, group, title, note, cmp, a, b, expected}:
 *   - cmp      — компаратор библиотеки;
 *   - a / b    — сравниваемые значения (a — новая сторона, b — старая:
 *                added берётся из a, deleted — из b);
 *   - expected — ожидаемый итоговый статус (самопроверка при добавлении кейсов).
 *
 * Прогон всех кейсов и снятие view model: node render-debug.js
 */

const {
	strict,
	ignore,
	approxNumber,
	byFunction,

	text,
	stringParallel,

	array,
	arrayParallel,
	sortedArray,
	tuple,

	object,
	struct,

	map,

	set
} = require('../../comparison.js');

const byTag = byFunction((a, b) => (a.tag === b.tag));
const numSorter = (x, y) => (x - y);

class Foo {}
class Bar {}

const cases = [

	/* ==================== примитивы ==================== */
	{ id: 'strict-equal', group: 'primitives', title: 'strict: равные числа',
	  cmp: strict, a: 5, b: 5, expected: true },

	{ id: 'strict-diff', group: 'primitives', title: 'strict: разные числа',
	  cmp: strict, a: 5, b: 6, expected: false },

	{ id: 'type-mismatch', group: 'primitives', title: 'strict: число против строки',
	  cmp: strict, a: 1, b: '1', expected: false },

	{ id: 'function-diff', group: 'primitives', title: 'strict: две разные функции',
	  cmp: strict, a: () => 1, b: () => 2, expected: false,
	  note: 'SimpleDifference с meta.reason = "function"' },

	{ id: 'null-vs-zero', group: 'primitives', title: 'strict: null против 0',
	  cmp: strict, a: null, b: 0, expected: false },

	{ id: 'nan-vs-nan', group: 'primitives', title: 'strict: NaN против NaN (SameValueZero)',
	  cmp: strict, a: NaN, b: NaN, expected: true,
	  note: 'проверка сериализатора: JSON превратит NaN в null' },

	{ id: 'date-strict', group: 'primitives', title: 'strict: два равных по времени Date',
	  cmp: strict, a: new Date(0), b: new Date(0), expected: false,
	  note: 'strict сравнивает ссылочно — Date всегда различны' },

	{ id: 'regexp-strict', group: 'primitives', title: 'strict: две одинаковые регулярки',
	  cmp: strict, a: /x/g, b: /x/g, expected: false },

	{ id: 'approx-equal', group: 'primitives', title: 'approxNumber: в пределах eps',
	  cmp: approxNumber(0.1), a: 1, b: 1.05, expected: true },

	{ id: 'approx-fail', group: 'primitives', title: 'approxNumber: за пределами eps',
	  cmp: approxNumber(0.1), a: 1, b: 2, expected: false },

	{ id: 'ignored', group: 'primitives', title: 'ignore: всегда совпадение',
	  cmp: ignore, a: { big: 1 }, b: { other: 2 }, expected: true },

	{ id: 'custom-tag-equal', group: 'primitives', title: 'byFunction: равные теги (type=custom)',
	  cmp: byTag, a: { tag: 'x', side: 'A' }, b: { tag: 'x', side: 'B' }, expected: true },

	{ id: 'custom-tag-diff', group: 'primitives', title: 'byFunction: разные теги',
	  cmp: byTag, a: { tag: 'x' }, b: { tag: 'y' }, expected: false },

	/* ==================== текст ==================== */
	{ id: 'text-equal', group: 'text', title: 'text: равные строки',
	  cmp: text, a: 'hello', b: 'hello', expected: true },

	{ id: 'text-added', group: 'text', title: 'text: вставка символа',
	  cmp: text, a: 'abXc', b: 'abc', expected: false,
	  note: 'common "ab" / added "X" / common "c"' },

	{ id: 'text-deleted', group: 'text', title: 'text: удаление символа',
	  cmp: text, a: 'abc', b: 'abXc', expected: false,
	  note: 'common "ab" / deleted "X" / common "c"' },

	{ id: 'text-replaced', group: 'text', title: 'text: замена символа в середине',
	  cmp: text, a: 'cat', b: 'cut', expected: false,
	  note: 'common "c" / added "a" / deleted "u" / common "t"' },

	{ id: 'text-detector', group: 'text', title: 'text: усечённый прогон (abcde против abcXcde)',
	  cmp: text, a: 'abcde', b: 'abcXcde', expected: false,
	  note: 'common "ab" / deleted "cX" / common "cde"' },

	{ id: 'text-both-empty', group: 'text', title: 'text: обе пустые',
	  cmp: text, a: '', b: '', expected: true },

	{ id: 'text-only-new', group: 'text', title: 'text: пустая старая строка',
	  cmp: text, a: 'abc', b: '', expected: false, note: 'единственный added' },

	{ id: 'text-only-old', group: 'text', title: 'text: пустая новая строка',
	  cmp: text, a: '', b: 'abc', expected: false, note: 'единственный deleted' },

	{ id: 'text-emoji', group: 'text', title: 'text: эмодзи как один кодпойнт',
	  cmp: text, a: 'a' + String.fromCodePoint(0x1F642) + 'b', b: 'aXb', expected: false,
	  note: 'суррогатная пара на уровне кодпойнтов — один элемент' },

	{ id: 'sp-mismatch', group: 'text', title: 'stringParallel: замена в середине',
	  cmp: stringParallel, a: 'abc', b: 'abd', expected: false,
	  note: 'difference-чанк несёт actual и expected строками' },

	{ id: 'sp-swap', group: 'text', title: 'stringParallel: полный сдвиг',
	  cmp: stringParallel, a: 'ab', b: 'ba', expected: false },

	{ id: 'sp-tail-added', group: 'text', title: 'stringParallel: хвост added',
	  cmp: stringParallel, a: 'abc', b: 'ab', expected: false },

	{ id: 'sp-tail-deleted', group: 'text', title: 'stringParallel: хвост deleted',
	  cmp: stringParallel, a: 'ab', b: 'abc', expected: false },

	/* ==================== массивы ==================== */
	{ id: 'arr-equal', group: 'array', title: 'array: равные массивы',
	  cmp: array(strict), a: [1, 2, 3], b: [1, 2, 3], expected: true },

	{ id: 'arr-both-empty', group: 'array', title: 'array: оба пустые',
	  cmp: array(strict), a: [], b: [], expected: true,
	  note: 'единственный common с пустым value — рендерер не должен рисовать пустую ноду' },

	{ id: 'arr-replace', group: 'array', title: 'array: замена в середине',
	  cmp: array(strict), a: [1, 2, 3], b: [1, 4, 3], expected: false },

	{ id: 'arr-insert', group: 'array', title: 'array: вставка (элемент есть только в старой)',
	  cmp: array(strict), a: [1, 3], b: [1, 2, 3], expected: false,
	  note: 'deleted-чанк содержит сырые значения, а не CompareStatus' },

	{ id: 'arr-delete', group: 'array', title: 'array: удаление (элемент есть только в новой)',
	  cmp: array(strict), a: [1, 2, 3], b: [1, 3], expected: false },

	{ id: 'arr-full-replace', group: 'array', title: 'array: полная замена',
	  cmp: array(strict), a: [1, 2, 3], b: [4, 5], expected: false },

	{ id: 'arr-swap', group: 'array', title: 'array: одиночные несовпадающие элементы',
	  cmp: array(strict), a: [5], b: [6], expected: false },

	{ id: 'arr-only-new', group: 'array', title: 'array: пустая старая сторона',
	  cmp: array(strict), a: [1, 2], b: [], expected: false },

	{ id: 'arr-multi', group: 'array', title: 'array: несколько разрывов',
	  cmp: array(strict), a: [1, 2, 3], b: [1, 4, 3, 5, 6], expected: false },

	{ id: 'arr-detector', group: 'array', title: 'array: усечённый прогон',
	  cmp: array(strict),
	  a: ['a', 'b', 'c', 'd', 'e'], b: ['a', 'b', 'c', 'X', 'c', 'd', 'e'],
	  expected: false },

	{ id: 'arr-reverse', group: 'array', title: 'array: реверс (жадный выбор прогона)',
	  cmp: array(strict), a: [1, 2, 3, 4, 5], b: [5, 4, 3, 2, 1], expected: false },

	{ id: 'arr-payload', group: 'array', title: 'array: payload common — b-сторона',
	  cmp: array(byTag),
	  a: [{ tag: 'x', side: 'A' }], b: [{ tag: 'x', side: 'B' }],
	  expected: true },

	{ id: 'arr-objects-mixed', group: 'array', title: 'array: объекты с added и deleted',
	  cmp: array(byTag),
	  a: [{ tag: 'x' }, { tag: 'new' }],
	  b: [{ tag: 'y' }, { tag: 'x' }],
	  expected: false,
	  note: 'added/deleted чанки содержат сырые объекты — узкое место ChunkedDifference.toViewModel' },

	{ id: 'arr-nested-arrays', group: 'array', title: 'array: вложенные массивы',
	  cmp: array(array(strict)),
	  a: [[1, 2], [3]], b: [[1, 2], [3, 4]], expected: false,
	  note: 'вложенные added/deleted — сырые массивы без toViewModel' },

	{ id: 'par-common-diff', group: 'array', title: 'arrayParallel: common / difference / common',
	  cmp: arrayParallel(strict), a: [1, 2, 3], b: [1, 9, 3], expected: false,
	  note: 'value difference-чанка — CompareStatus с SimpleDifference' },

	{ id: 'par-full-diff', group: 'array', title: 'arrayParallel: полное несовпадение',
	  cmp: arrayParallel(strict), a: [1, 2, 3], b: [7, 8, 9], expected: false },

	{ id: 'par-tail-added', group: 'array', title: 'arrayParallel: хвост added',
	  cmp: arrayParallel(strict), a: [1, 2, 3, 4], b: [1, 2], expected: false },

	{ id: 'par-tail-deleted', group: 'array', title: 'arrayParallel: хвост deleted',
	  cmp: arrayParallel(strict), a: [1, 2], b: [1, 2, 3, 4], expected: false },

	{ id: 'par-nan', group: 'array', title: 'arrayParallel: NaN против NaN',
	  cmp: arrayParallel(strict), a: [NaN], b: [NaN], expected: true },

	{ id: 'sorted-basic', group: 'array', title: 'sortedArray: added слева, deleted справа',
	  cmp: sortedArray(strict, numSorter), a: [1, 2, 3], b: [2, 3, 4], expected: false },

	{ id: 'sorted-duplicates', group: 'array', title: 'sortedArray: дубликаты',
	  cmp: sortedArray(strict, numSorter), a: [1, 1], b: [1, 1, 1], expected: false },

	{ id: 'sorted-reverse', group: 'array', title: 'sortedArray: обратный порядок',
	  cmp: sortedArray(strict, numSorter), a: [1, 2, 3], b: [3, 2, 1], expected: false },

	{ id: 'sorted-unsorted', group: 'array', title: 'sortedArray: unsorted-группа и смежные added',
	  cmp: sortedArray(byTag, (x, y) => (x.key - y.key)),
	  a: [{ key: 1, tag: 'p' }, { key: 2, tag: 'u1' }, { key: 3, tag: 'u2' }],
	  b: [{ key: 0, tag: 'd' }, { key: 2, tag: 'u2' }, { key: 3, tag: 'u1' }],
	  expected: false,
	  note: 'после unsorted-сплайса возможны смежные added — рендерер не должен их склеивать' },

	/* ==================== словари и структуры ==================== */
	{ id: 'dict-equal', group: 'dict', title: 'object: равные словари',
	  cmp: object(strict), a: { a: 1, b: 2 }, b: { a: 1, b: 2 }, expected: true },

	{ id: 'dict-empty', group: 'dict', title: 'object: оба пустые',
	  cmp: object(strict), a: {}, b: {}, expected: true },

	{ id: 'dict-added-key', group: 'dict', title: 'object: добавленный ключ',
	  cmp: object(strict), a: { a: 1, b: 2, c: 3 }, b: { a: 1, b: 2 }, expected: false },

	{ id: 'dict-deleted-key', group: 'dict', title: 'object: удалённый ключ',
	  cmp: object(strict), a: { a: 1, b: 2 }, b: { a: 1, b: 2, c: 3 }, expected: false },

	{ id: 'dict-changed', group: 'dict', title: 'object: изменённое значение',
	  cmp: object(strict), a: { a: 1, b: 9 }, b: { a: 1, b: 2 }, expected: false },

	{ id: 'dict-symbol-key', group: 'dict', title: 'object: символьный ключ',
	  cmp: object(strict), a: { a: 1 }, b: { a: 1, [Symbol('s')]: 2 }, expected: false,
	  note: 'ключ-символ не проходит через JSON — тест сериализатора рендерера' },

	{ id: 'struct-equal', group: 'dict', title: 'struct: равная структура',
	  cmp: struct({ name: strict, age: strict }),
	  a: { name: 'I', age: 1 }, b: { name: 'I', age: 1 }, expected: true },

	{ id: 'struct-changed', group: 'dict', title: 'struct: изменённое поле',
	  cmp: struct({ name: strict, age: strict }),
	  a: { name: 'I', age: 2 }, b: { name: 'I', age: 1 }, expected: false,
	  note: 'все поля помечены статусом fixed — различия видны только внутри нод' },

	{ id: 'struct-extra-new', group: 'dict', title: 'struct+ext: лишний ключ в новой',
	  cmp: struct({ name: strict }).ext(strict),
	  a: { name: 'I', y: 2 }, b: { name: 'I' }, expected: false },

	{ id: 'struct-extra-old', group: 'dict', title: 'struct+ext: изменённый внешний ключ',
	  cmp: struct({ name: strict }).ext(strict),
	  a: { name: 'I', x: 1 }, b: { name: 'I', x: 2 }, expected: false },

	{ id: 'struct-nested', group: 'dict', title: 'struct: вложенная структура и массив',
	  cmp: struct({ user: struct({ name: strict }), rows: array(strict) }),
	  a: { user: { name: 'B' }, rows: [1, 2] },
	  b: { user: { name: 'A' }, rows: [1, 3] }, expected: false },

	{ id: 'array-plus-struct', group: 'dict', title: 'array+struct: комбинированная модель',
	  cmp: array(strict).struct({ 1: strict }),
	  a: [1, 2, 3], b: [9, 2, 3], expected: false,
	  note: 'CombineDifference: children массива, затем children структуры' },

	{ id: 'ctor-same', group: 'dict', title: 'object+constructor: одинаковые конструкторы',
	  cmp: object(strict).constructor(), a: { x: 1 }, b: { x: 1 }, expected: true },

	{ id: 'ctor-diff', group: 'dict', title: 'object+constructor: разные классы',
	  cmp: object(strict).constructor(), a: new Foo(), b: new Bar(), expected: false,
	  note: 'SimpleDifference с именами конструкторов' },

	{ id: 'ctor-date', group: 'dict', title: 'object+constructor: два Date',
	  cmp: object(strict).constructor(), a: new Date(1), b: new Date(2), expected: true },

	/* ==================== Map и Set ==================== */
	{ id: 'map-equal', group: 'map-set', title: 'map: равные карты',
	  cmp: map(strict),
	  a: new Map([['a', 1], ['b', 2]]), b: new Map([['a', 1], ['b', 2]]),
	  expected: true },

	{ id: 'map-basic', group: 'map-set', title: 'map: common + changed + deleted',
	  cmp: map(strict),
	  a: new Map([['a', 1], ['b', 2]]),
	  b: new Map([['a', 1], ['b', 9], ['c', 3]]),
	  expected: false,
	  note: 'deleted-запись содержит сырые значения, common — CompareStatus' },

	{ id: 'set-equal', group: 'map-set', title: 'set: равные множества',
	  cmp: set, a: new Set([1, 2]), b: new Set([2, 1]), expected: true },

	{ id: 'set-basic', group: 'map-set', title: 'set: common + added + deleted',
	  cmp: set, a: new Set([1, 2, 3]), b: new Set([2, 3, 4]), expected: false },

	/* ==================== кортежи ==================== */
	{ id: 'tuple-equal', group: 'tuple', title: 'tuple: равные кортежи',
	  cmp: tuple([strict, strict]), a: [1, 2], b: [1, 2], expected: true },

	{ id: 'tuple-diff', group: 'tuple', title: 'tuple: различие во втором поле',
	  cmp: tuple([strict, strict]), a: [1, 2], b: [1, 9], expected: false },

	{ id: 'tuple-short-old', group: 'tuple', title: 'tuple: старый короче (undefined поле)',
	  cmp: tuple([strict, strict]), a: [1, 2], b: [1], expected: false,
	  note: 'SimpleDifference(2, undefined)' },

	{ id: 'tuple-tail', group: 'tuple', title: 'tuple+tail: расширение кортежа',
	  cmp: tuple([strict, strict]).tail(array(strict)),
	  a: [1, 2, 3], b: [1, 2, 5, 6], expected: false,
	  note: 'CombineDifference: индексы tail-части сдвинуты на длину кортежа' },

	/* ==================== комплексные ==================== */
	{ id: 'deep-mixed', group: 'complex', title: 'глубокая структура: словарь + массив объектов',
	  cmp: struct({ meta: object(strict), rows: array(byTag) }),
	  a: { meta: { x: 1, y: 2 }, rows: [{ tag: 'r1' }, { tag: 'r2' }] },
	  b: { meta: { x: 9, y: 2 }, rows: [{ tag: 'r2' }, { tag: 'r1' }, { tag: 'r3' }] },
	  expected: false },

	{ id: 'all-green', group: 'complex', title: 'полностью равная вложенная структура',
	  cmp: struct({ name: strict, items: array(strict) }),
	  a: { name: 'N', items: [1, 2, 3] },
	  b: { name: 'N', items: [1, 2, 3] }, expected: true,
	  note: 'вся модель из NoDifference — проверка «зелёного» рендера' }
];

module.exports = { cases };
