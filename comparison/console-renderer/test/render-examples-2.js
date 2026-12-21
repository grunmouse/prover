'use strict';

/**
 * Дополнительные примеры для отладки рендеринга визуальной модели.
 *
 * Продолжение render-examples.js: закрыты кейсы, которых там не было —
 * символы (уникальные и зарегистрированные), общие ссылки на один объект,
 * объекты и функции в роли ключей Map и элементов Set, регэкспы, даты,
 * BigInt, геттеры, словари без прототипа, дыры в массивах.
 *
 * Каждый кейс — объект {id, group, title, note, cmp, a, b, expected}:
 *   - cmp      — компаратор библиотеки;
 *   - a / b    — сравниваемые значения (a — новая сторона, b — старая:
 *                added берётся из a, deleted — из b);
 *   - expected — ожидаемый итоговый статус (самопроверка при добавлении кейсов).
 *
 * Кейсы, зависящие от деталей реализации, помечены в note — при расхождении
 * поправьте expected под фактическое поведение сравнителя.
 *
 * Не покрыто сознательно: WeakMap и WeakSet (нет перечисления — компаратору
 * нечего обходить), настоящие циклические ссылки (риск бесконечной рекурсии
 * уже в компараторе, а не только в рендере).
 *
 * Прогон всех кейсов и снятие view model: node render-debug-2.js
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
const byTime = byFunction((a, b) => (a.getTime() === b.getTime()));
const byRegexShape = byFunction((a, b) => (a.source === b.source && a.flags === b.flags));
const numSorter = (x, y) => (x - y);
const stringSorter = (x, y) => (x < y ? -1 : x > y ? 1 : 0);

/* общие ссылки — один и тот же объект с обеих сторон сравнения */
const sharedObj = { v: 1 };
const sharedFn = function shared() {};
const sharedKey = { id: 'k' };
const sharedSym = Symbol('shared');
const sharedRegex = /x/g;
const sharedDate = new Date(1000);

class Foo {}
class Bar {}

const cases = [

	/* ==================== символы и прочие примитивы ==================== */
	{ id: 'sym-same-ref', group: 'primitives', title: 'strict: один и тот же символ (общая ссылка)',
	  cmp: strict, a: sharedSym, b: sharedSym, expected: true,
	  note: 'символ — примитив, совпадение по SameValueZero' },

	{ id: 'sym-diff', group: 'primitives', title: 'strict: два одинаковых по описанию уникальных символа',
	  cmp: strict, a: Symbol('s'), b: Symbol('s'), expected: false,
	  note: 'уникальные символы не равны никогда' },

	{ id: 'sym-registered', group: 'primitives', title: 'strict: зарегистрированные символы Symbol.for',
	  cmp: strict, a: Symbol.for('k'), b: Symbol.for('k'), expected: true,
	  note: 'Symbol.for возвращает один и тот же символ' },

	{ id: 'bigint-equal', group: 'primitives', title: 'strict: равные BigInt',
	  cmp: strict, a: 10n, b: 10n, expected: true },

	{ id: 'bigint-vs-number', group: 'primitives', title: 'strict: BigInt против числа',
	  cmp: strict, a: 1n, b: 1, expected: false,
	  note: 'разные типы — type mismatch' },

	{ id: 'minus-zero', group: 'primitives', title: 'strict: 0 против -0',
	  cmp: strict, a: 0, b: -0, expected: true,
	  note: 'SameValueZero считает равными; Object.is — нет. Проверка сериализатора' },

	{ id: 'undefined-vs-null', group: 'primitives', title: 'strict: undefined против null',
	  cmp: strict, a: undefined, b: null, expected: false },

	{ id: 'bool-vs-num', group: 'primitives', title: 'strict: true против 1',
	  cmp: strict, a: true, b: 1, expected: false },

	{ id: 'fn-same-ref', group: 'primitives', title: 'strict: одна и та же функция (общая ссылка)',
	  cmp: strict, a: sharedFn, b: sharedFn, expected: true },

	/* ==================== общие ссылки ==================== */
	{ id: 'ref-same', group: 'primitives', title: 'object: один и тот же объект с обеих сторон',
	  cmp: object(strict), a: sharedObj, b: sharedObj, expected: true,
	  note: 'рендерер видит один common-чанк без различий' },

	{ id: 'ref-same-nested', group: 'primitives', title: 'object: общий объект на втором уровне',
	  cmp: object(strict), a: { x: sharedObj }, b: { x: sharedObj }, expected: true },

	{ id: 'ref-clone', group: 'primitives', title: 'object: одинаковые по содержимому, но разные объекты',
	  cmp: object(strict), a: { x: { v: 1 } }, b: { x: { v: 1 } }, expected: false,
	  note: 'strict внутри — разные ссылки' },

	{ id: 'ref-shared-in-array', group: 'primitives', title: 'array: общий объект в двух элементах с обеих сторон',
	  cmp: array(strict), a: [sharedObj, sharedObj], b: [sharedObj, sharedObj], expected: true,
	  note: 'одна ссылка встречается дважды — рендер не должен дублировать ноду' },

	/* ==================== текст ==================== */
	{ id: 'text-case', group: 'text', title: 'text: различие только в регистре',
	  cmp: text, a: 'Hello', b: 'hello', expected: false,
	  note: 'added "H" / deleted "h" на нулевой позиции' },

	{ id: 'text-whitespace', group: 'text', title: 'text: таб против пробела',
	  cmp: text, a: 'a\tb', b: 'a b', expected: false,
	  note: 'рендер whitespace-символа — должна быть видна разница' },

	{ id: 'text-newline', group: 'text', title: 'text: удалённый перенос строки',
	  cmp: text, a: 'a\nb', b: 'ab', expected: false,
	  note: 'рендер \n внутри added/deleted чанка' },

	{ id: 'text-surrogate-equal', group: 'text', title: 'text: равные эмодзи (суррогатная пара)',
	  cmp: text, a: '\u{1F600}', b: '\u{1F600}', expected: true },

	{ id: 'text-long', group: 'text', title: 'text: длинный общий префикс и суффикс, малое различие',
	  cmp: text, a: 'prefix-XX-suffix', b: 'prefix-YY-suffix', expected: false,
	  note: 'рендер длинных common-чанков с усечением' },

	{ id: 'sp-empty', group: 'text', title: 'stringParallel: обе пустые',
	  cmp: stringParallel, a: '', b: '', expected: true },

	{ id: 'sp-all-positions', group: 'text', title: 'stringParallel: различие в каждой позиции',
	  cmp: stringParallel, a: 'a1', b: 'b2', expected: false,
	  note: 'два difference-чанка подряд без common между ними' },

	/* ==================== массивы ==================== */
	{ id: 'arr-text-inside', group: 'array', title: 'array+text: строки с внутренним различием',
	  cmp: array(text), a: ['cat', 'bat'], b: ['cat', 'bar'],
	  expected: false,
	  note: 'внутри common-элемента — text-чанки с actual/expected' },

	{ id: 'arr-of-dates', group: 'array', title: 'array: массив дат (strict — ссылки)',
	  cmp: array(strict), a: [new Date(1)], b: [new Date(1)],
	  expected: false,
	  note: 'элементы неравны по ссылке; рендер SimpleDifference у элемента массива' },

	{ id: 'arr-typed', group: 'array', title: 'array: типизированный массив против обычного',
	  cmp: array(strict), a: [1, 2, 3], b: Int8Array.of(1, 2, 3),
	  expected: false,
	  note: 'Array.isArray не считает типизированный массив массивом — ждём type mismatch' },

	{ id: 'arr-sparse', group: 'array', title: 'array: дыра против значения',
	  cmp: array(strict), a: [1, , 3], b: [1, 2, 3],
	  expected: false,
	  note: 'дыра читается как undefined или пропускается — итог false при любом обходе; важно, как чанк выглядит в рендере' },

	{ id: 'arr-parallel-equal', group: 'array', title: 'arrayParallel: равные строки по позициям',
	  cmp: arrayParallel(text), a: ['ab', 'cd'], b: ['ab', 'cd'], expected: true },

	{ id: 'sorted-strings', group: 'array', title: 'sortedArray: строки по лексикографическому порядку',
	  cmp: sortedArray(strict, stringSorter), a: ['a', 'b', 'c'], b: ['a', 'b', 'd'],
	  expected: false,
	  note: 'added "c" из новой, deleted "d" из старой' },

	{ id: 'sorted-empty', group: 'array', title: 'sortedArray: оба пустые',
	  cmp: sortedArray(strict, numSorter), a: [], b: [], expected: true,
	  note: 'без added/deleted групп — рендер не должен рисовать пустые ноды' },

	/* ==================== словари и структуры ==================== */
	{ id: 'dict-null-proto', group: 'dict', title: 'object: словарь без прототипа',
	  cmp: object(strict),
	  a: Object.assign(Object.create(null), { a: 1, b: 2 }),
	  b: { a: 1, b: 2 },
	  expected: true,
	  note: 'только собственные ключи — сравнение не должно падать на hasOwn' },

	{ id: 'dict-getter', group: 'dict', title: 'object: геттер против обычного значения',
	  cmp: object(strict),
	  a: { get x() { return 5; } },
	  b: { x: 5 },
	  expected: true,
	  note: 'геттер вычислен до сравнения — различий нет' },

	{ id: 'dict-undefined-key', group: 'dict', title: 'object: ключ со значением undefined против отсутствующего ключа',
	  cmp: object(strict), a: { a: 1, x: undefined }, b: { a: 1 },
	  expected: false,
	  note: 'x — реальный added-ключ: перечисление ключей, а не сравнение значений' },

	{ id: 'dict-symbol-key-shared', group: 'dict', title: 'object: общий символьный ключ, разные значения',
	  cmp: object(strict), a: { [sharedSym]: 1 }, b: { [sharedSym]: 2 },
	  expected: false,
	  note: 'совпадение ключей по SameValueZero, различие в значении' },

	{ id: 'dict-symbol-key-registered', group: 'dict', title: 'object: зарегистрированные символьные ключи',
	  cmp: object(strict),
	  a: { a: 1, [Symbol.for('k')]: 2 },
	  b: { a: 1, [Symbol.for('k')]: 2 },
	  expected: true },

	{ id: 'ctor-same-class', group: 'dict', title: 'object+constructor: один класс, разные экземпляры',
	  cmp: object(strict).constructor(), a: new Foo(), b: new Foo(),
	  expected: true,
	  note: 'конструктор совпал — содержимое не сравнивается' },

	{ id: 'ctor-plain-vs-instance', group: 'dict', title: 'object+constructor: экземпляр против чистого объекта',
	  cmp: object(strict).constructor(), a: new Foo(), b: { x: 1 },
	  expected: false,
	  note: 'SimpleDifference с именами конструкторов Foo/Object' },

	{ id: 'ctor-regex', group: 'dict', title: 'object+constructor: два регэкспа с разными флагами',
	  cmp: object(strict).constructor(), a: /a/g, b: /b/i,
	  expected: true,
	  note: 'конструктор RegExp совпал — source и флаги не учитываются' },

	{ id: 'struct-missing-new', group: 'dict', title: 'struct: поле отсутствует в старой стороне',
	  cmp: struct({ name: strict, age: strict }),
	  a: { name: 'I', age: 2 }, b: { name: 'I' },
	  expected: false,
	  note: 'SimpleDifference(2, undefined) — рендер undefined-стороны' },

	{ id: 'struct-approx-green', group: 'dict', title: 'struct+approxNumber: число в пределах eps',
	  cmp: struct({ score: approxNumber(0.1) }),
	  a: { score: 1 }, b: { score: 1.05 },
	  expected: true,
	  note: 'NoDifference на поле — вся структура зелёная' },

	{ id: 'struct-ignore', group: 'dict', title: 'struct+ignore: поле исключено из сравнения',
	  cmp: struct({ id: ignore, name: strict }),
	  a: { id: 1, name: 'I' }, b: { id: 999, name: 'I' },
	  expected: true },

	{ id: 'struct-nested-refs', group: 'dict', title: 'struct: общий объект в поле с обеих сторон',
	  cmp: struct({ meta: strict }),
	  a: { meta: sharedObj }, b: { meta: sharedObj },
	  expected: true },

	/* ==================== Map и Set ==================== */
	{ id: 'map-empty', group: 'map-set', title: 'map: обе пустые',
	  cmp: map(strict), a: new Map(), b: new Map(), expected: true },

	{ id: 'map-obj-key-equal', group: 'map-set', title: 'map: общий объект в ключе, равные значения',
	  cmp: map(strict), a: new Map([[sharedKey, 1]]), b: new Map([[sharedKey, 1]]),
	  expected: true },

	{ id: 'map-obj-key-changed', group: 'map-set', title: 'map: общий объект в ключе, разные значения',
	  cmp: map(strict), a: new Map([[sharedKey, 1]]), b: new Map([[sharedKey, 2]]),
	  expected: false,
	  note: 'common-запись с CompareStatus — рендер объектного ключа' },

	{ id: 'map-obj-key-diff-refs', group: 'map-set', title: 'map: объекты-ключи с одинаковым содержимым, но разные',
	  cmp: map(strict),
	  a: new Map([[{ id: 'k' }, 1]]), b: new Map([[{ id: 'k' }, 1]]),
	  expected: false,
	  note: 'ключи сверяются по ссылке — added и deleted вместо common' },

	{ id: 'map-fn-key', group: 'map-set', title: 'map: функция в ключе (общая ссылка)',
	  cmp: map(strict), a: new Map([[sharedFn, 1]]), b: new Map([[sharedFn, 2]]),
	  expected: false,
	  note: 'ключи совпали по ссылке — обычный changed' },

	{ id: 'map-symbol-keys', group: 'map-set', title: 'map: уникальные символы в ключах',
	  cmp: map(strict),
	  a: new Map([[Symbol('k'), 1]]), b: new Map([[Symbol('k'), 1]]),
	  expected: false,
	  note: 'символы не совпали — added + deleted' },

	{ id: 'map-nested-equal', group: 'map-set', title: 'map+map: вложенные карты, полностью равные',
	  cmp: map(map(strict)),
	  a: new Map([['k', new Map([['x', 1]])]]),
	  b: new Map([['k', new Map([['x', 1]])]]),
	  expected: true },

	{ id: 'map-nested-changed', group: 'map-set', title: 'map+map: различие во вложенной карте',
	  cmp: map(map(strict)),
	  a: new Map([['k', new Map([['x', 1]])]]),
	  b: new Map([['k', new Map([['x', 2]])]]),
	  expected: false,
	  note: 'двойная вложенность common — проверка глубины рендера' },

	{ id: 'set-nan', group: 'map-set', title: 'set: NaN против NaN (SameValueZero)',
	  cmp: set, a: new Set([NaN]), b: new Set([NaN]), expected: true },

	{ id: 'set-neg-zero', group: 'map-set', title: 'set: 0 и -0 (SameValueZero)',
	  cmp: set, a: new Set([0]), b: new Set([-0]), expected: true },

	{ id: 'set-obj-same-ref', group: 'map-set', title: 'set: общий объект в обоих множествах',
	  cmp: set, a: new Set([sharedObj, 1]), b: new Set([1, sharedObj]),
	  expected: true,
	  note: 'порядок не важен, ссылка одна — всё common' },

	{ id: 'set-obj-diff-refs', group: 'map-set', title: 'set: одинаковые по содержимому объекты',
	  cmp: set, a: new Set([{ v: 1 }]), b: new Set([{ v: 1 }]),
	  expected: false,
	  note: 'added и deleted вместо common — рендер сырых объектов' },

	{ id: 'set-symbol', group: 'map-set', title: 'set: уникальные символы в множествах',
	  cmp: set, a: new Set([Symbol('s')]), b: new Set([Symbol('s')]),
	  expected: false },

	{ id: 'set-empty', group: 'map-set', title: 'set: оба пустые',
	  cmp: set, a: new Set(), b: new Set(), expected: true },

	/* ==================== кортежи ==================== */
	{ id: 'tuple-mixed', group: 'tuple', title: 'tuple: разные компараторы на полях, всё зелёное',
	  cmp: tuple([strict, text, approxNumber(0.5)]),
	  a: [1, 'ab', 1], b: [1, 'ab', 1.4],
	  expected: true },

	{ id: 'tuple-tail-green', group: 'tuple', title: 'tuple+tail: равный кортеж без хвоста',
	  cmp: tuple([strict, strict]).tail(array(strict)),
	  a: [1, 2], b: [1, 2],
	  expected: true,
	  note: 'tail-часть пуста с обеих сторон — рендер без пустых нод' },

	{ id: 'tuple-nested', group: 'tuple', title: 'tuple: вложенный кортеж в поле',
	  cmp: tuple([strict, tuple([strict, strict])]),
	  a: [1, [2, 3]], b: [1, [2, 9]],
	  expected: false,
	  note: 'SimpleDifference на третьем уровне вложенности' },

	/* ==================== регэкспы и даты как значения ==================== */
	{ id: 'regex-same-ref', group: 'regex-date', title: 'strict: один и тот же регэксп (общая ссылка)',
	  cmp: strict, a: sharedRegex, b: sharedRegex, expected: true },

	{ id: 'regex-shape-equal', group: 'regex-date', title: 'byFunction: совпадение source и flags',
	  cmp: byRegexShape, a: /x/g, b: /x/g, expected: true },

	{ id: 'regex-shape-diff-flags', group: 'regex-date', title: 'byFunction: тот же source, другой флаг',
	  cmp: byRegexShape, a: /x/g, b: /x/i, expected: false },

	{ id: 'regex-lastindex', group: 'regex-date', title: 'byFunction: равные регэкспы с разным lastIndex',
	  cmp: byRegexShape, a: reWithLastIndex(1), b: reWithLastIndex(5),
	  expected: true,
	  note: 'lastIndex не входит в сравнение — компаратор сравнивает форму' },

	{ id: 'date-bytime-equal', group: 'regex-date', title: 'byFunction: даты с одинаковым временем',
	  cmp: byTime, a: new Date(1000), b: new Date(1000), expected: true },

	{ id: 'date-bytime-diff', group: 'regex-date', title: 'byFunction: даты с разным временем',
	  cmp: byTime, a: new Date(1000), b: new Date(2000), expected: false },

	{ id: 'date-vs-string', group: 'regex-date', title: 'strict: Date против строки того же вида',
	  cmp: strict, a: new Date(0), b: '1970-01-01T00:00:00.000Z',
	  expected: false,
	  note: 'type mismatch — рендер должен показать классы по обе стороны' },

	{ id: 'date-shared-in-struct', group: 'regex-date', title: 'struct: общая дата в поле с обеих сторон',
	  cmp: struct({ at: strict }), a: { at: sharedDate }, b: { at: sharedDate },
	  expected: true },

	/* ==================== комплексные ==================== */
	{ id: 'complex-green', group: 'complex', title: 'полностью равная структура: дата + set + map',
	  cmp: struct({ at: byTime, tags: set, lookup: map(strict) }),
	  a: { at: new Date(1000), tags: new Set(['x', 'y']), lookup: new Map([['k', 1]]) },
	  b: { at: new Date(1000), tags: new Set(['y', 'x']), lookup: new Map([['k', 1]]) },
	  expected: true,
	  note: 'вся модель из NoDifference при разном порядке в Set' },

	{ id: 'complex-all-red', group: 'complex', title: 'полное несовпадение по всем полям',
	  cmp: struct({ name: strict, age: strict, items: array(strict) }),
	  a: { name: 'A', age: 1, items: [1] },
	  b: { name: 'B', age: 2, items: [2] },
	  expected: false,
	  note: 'красные ноды во всех ветках — проверка «красного» рендера' },

	{ id: 'complex-map-in-array', group: 'complex', title: 'array+map: карты внутри массива',
	  cmp: array(map(strict)),
	  a: [new Map([['k', 1]]), new Map([['k', 2]])],
	  b: [new Map([['k', 1]]), new Map([['k', 9]])],
	  expected: false,
	  note: 'common-элемент с вложенной картой и CompareStatus внутри' },

	{ id: 'complex-mixed-payload', group: 'complex', title: 'array+byTag: сырые объекты в added и deleted',
	  cmp: array(byTag),
	  a: [{ tag: 'old' }, { tag: 'new1' }],
	  b: [{ tag: 'old' }, { tag: 'old2' }],
	  expected: false,
	  note: 'added и deleted несут сырые объекты разной формы — то же узкое место toViewModel' }
];

function reWithLastIndex(n) {
	const re = /x/g;
	re.lastIndex = n;
	return re;
}

module.exports = { cases };
