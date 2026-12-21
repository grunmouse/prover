'use strict';

/**
 * Примеры для отладки рендеринга визуальной модели:
 * циклические ссылки и общие подссылки (DAG).
 *
 * Каждый кейс — объект {id, group, title, note, cmp, a, b, expected}:
 *   - cmp      — компаратор библиотеки;
 *   - a / b    — сравниваемые значения (a — новая сторона, b — старая:
 *                added берётся из a, deleted — из b);
 *   - expected — ожидаемый итоговый статус (самопроверка при добавлении кейсов).
 *
 * Допущение по защите от циклов (поправьте expected, если поведение иное):
 *   - совпадающая ссылка (одна и та же с обеих сторон) — совпадение;
 *   - разные ссылки при повторном визите узла — SimpleDifference
 *     с meta.reason = 'cycle'.
 *
 * WeakMap и WeakSet не включены: их содержимое не перечисляется,
 * сравнивать их имеет смысл только по ссылке.
 *
 * Прогон всех кейсов и снятие view model: node render-debug.js
 */

const {
	strict,
	byFunction,

	array,
	arrayParallel,

	object,
	struct,

	map,
	set,

	tuple
} = require('../../comparison.js');

const byTag = byFunction((a, b) => (a.tag === b.tag));

/* ---------- строители циклических значений ---------- */

// самоссылающийся объект: { x: 1, self: <сам объект> }
function selfRef(extra) {
	const o = Object.assign({ x: 1 }, extra);
	o.self = o;
	return o;
}

// пара объектов, ссылающихся друг на друга; возвращает первый
function mutualPair() {
	const first = { x: 1 };
	const second = { x: 2 };
	first.ref = second;
	second.ref = first;
	return first;
}

// кольцо из n узлов: node[i].next = node[i + 1], node[n - 1].next = node[0]
function ringRef(n) {
	const nodes = [];
	for (let i = 0; i < n; i++) nodes.push({ i });
	for (let i = 0; i < n - 1; i++) nodes[i].next = nodes[i + 1];
	nodes[n - 1].next = nodes[0];
	return nodes[0];
}

// ациклическая цепочка фиксированной глубины
function deepChain(depth) {
	let node = { leaf: true };
	for (let i = 0; i < depth; i++) node = { v: i, next: node };
	return node;
}

// самоссылающиеся коллекции
function selfArray() {
	const arr = [1, 2];
	arr.push(arr);
	return arr;
}
function selfMap() {
	const m = new Map([['a', 1]]);
	m.set('self', m);
	return m;
}
function selfSet() {
	const s = new Set([1, 2]);
	s.add(s);
	return s;
}
// самоссылающийся объект, достижимый только через символьный ключ
function symbolSelfRef() {
	const o = { x: 1 };
	o[Symbol('self')] = o;
	return o;
}

// общие значения для кейсов «одна ссылка в нескольких местах»
const sharedNode = { v: 1 };
const crossSelf = selfRef();

const cases = [

	/* ==================== циклы: объекты ==================== */
	{ id: 'cycle-same-ref', group: 'cycles', title: 'цикл: одна и та же самоссылающаяся ссылка с обеих сторон',
	  cmp: strict, a: crossSelf, b: crossSelf, expected: true,
	  note: 'строгое сравнение по ссылке — совпадает ещё до защиты' },

	{ id: 'cycle-diff-ref', group: 'cycles', title: 'цикл: два одинаковых по содержимому самоссылания',
	  cmp: strict, a: selfRef(), b: selfRef(), expected: false,
	  note: 'содержимое совпадает, ссылки различны; если защита сравнивает содержимое с memo, будет true — маркер содержимой защиты' },

	{ id: 'cycle-one-sided', group: 'cycles', title: 'цикл: только в новой стороне',
	  cmp: strict, a: selfRef(), b: { x: 1, self: null }, expected: false,
	  note: 'рекурсию тут останавливает несовпадение ключей, а не защита; главное для рендерера — не зависнуть на сериализации added-значения' },

	{ id: 'cycle-mutual', group: 'cycles', title: 'цикл: два узла ссылаются друг на друга',
	  cmp: strict, a: mutualPair(), b: mutualPair(), expected: false,
	  note: 'защита должна выйти на повторном визите, не дожидаясь переполнения стека' },

	{ id: 'cycle-chain', group: 'cycles', title: 'цикл: кольцо из трёх узлов',
	  cmp: strict, a: ringRef(3), b: ringRef(3), expected: false },

	{ id: 'cycle-nested', group: 'cycles', title: 'цикл: родитель и ребёнок замкнуты',
	  cmp: strict,
	  a: (() => { const p = { name: 'p' }; p.child = { name: 'c', parent: p }; return p; })(),
	  b: (() => { const p = { name: 'p' }; p.child = { name: 'c', parent: p }; return p; })(),
	  expected: false },

	/* ==================== циклы: коллекции ==================== */
	{ id: 'cycle-array', group: 'cycles', title: 'цикл: массив содержит сам себя',
	  cmp: array(strict), a: selfArray(), b: selfArray(), expected: false,
	  note: 'added/deleted-чанки содержат ссылки на собственный контейнер' },

	{ id: 'cycle-map-value', group: 'cycles', title: 'цикл: Map хранит саму себя как значение',
	  cmp: map(strict), a: selfMap(), b: selfMap(), expected: false },

	{ id: 'cycle-map-key', group: 'cycles', title: 'цикл: самоссылающийся объект в роли ключа',
	  cmp: map(strict),
	  a: new Map([[selfRef(), 1]]), b: new Map([[selfRef(), 1]]), expected: false,
	  note: 'key-часть записи проходит через тот же компаратор — защита нужна и здесь' },

	{ id: 'cycle-set', group: 'cycles', title: 'цикл: Set содержит сам себя',
	  cmp: set, a: selfSet(), b: selfSet(), expected: false,
	  note: 'элементы set попадают в чанки сырыми значениями' },

	{ id: 'cycle-symbol-key', group: 'cycles', title: 'цикл: достижим только через символьный ключ',
	  cmp: object(strict), a: symbolSelfRef(), b: symbolSelfRef(), expected: false,
	  note: 'если обход перечисляет символьные ключи, без защиты здесь переполнится стек; кейс должен падать по expected, а не по стеку' },

	/* ==================== циклы: комбинации ==================== */
	{ id: 'cycle-in-struct', group: 'cycles', title: 'цикл: структура ссылается на саму себя полем',
	  cmp: struct({ name: strict, self: strict }),
	  a: (() => { const s = { name: 'A' }; s.self = s; return s; })(),
	  b: (() => { const s = { name: 'A' }; s.self = s; return s; })(),
	  expected: false,
	  note: 'обход идёт по фиксированному набору полей — защита должна ловить и этот путь' },

	{ id: 'cycle-byFn-equal', group: 'cycles', title: 'byFunction: циклические объекты с равными тегами',
	  cmp: byTag, a: selfRef({ tag: 'x' }), b: selfRef({ tag: 'x' }), expected: true,
	  note: 'byFunction смотрит только на tag — защита не должна менять результат' },

	{ id: 'cycle-byFn-diff', group: 'cycles', title: 'byFunction: циклические объекты с разными тегами',
	  cmp: byTag, a: selfRef({ tag: 'x' }), b: selfRef({ tag: 'y' }), expected: false },

	{ id: 'cycle-unrolled', group: 'cycles', title: 'цикл против конечного «развёрнутого» дубликата',
	  cmp: strict, a: selfRef(), b: { x: 1, self: { x: 1, self: null } }, expected: false,
	  note: 'содержимое совпадает до второго уровня, но одна сторона циклична, другая — нет' },

	{ id: 'cycle-cross-sides', group: 'cycles', title: 'цикл: общий самоссылающийся объект в обеих сторонах',
	  cmp: object(strict), a: { x: crossSelf }, b: { x: crossSelf }, expected: true,
	  note: 'защита не должна принять общую ссылку за различие' },

	{ id: 'tuple-cycle', group: 'cycles', title: 'tuple: циклическое значение в поле',
	  cmp: tuple([strict, strict]), a: [selfRef(), 1], b: [selfRef(), 1], expected: false },

	{ id: 'par-cycle', group: 'cycles', title: 'arrayParallel: циклическое значение в difference-чанке',
	  cmp: arrayParallel(strict), a: [selfRef()], b: [selfRef()], expected: false,
	  note: 'value difference-чанка — CompareStatus с циклом внутри: рендерер не должен углубляться в value' },

	/* ==================== общие подссылки (без циклов) ==================== */
	{ id: 'shared-diamond-same', group: 'shared', title: 'общие ссылки: одна ссылка в двух ветках с обеих сторон',
	  cmp: object(strict),
	  a: { x: sharedNode, y: sharedNode }, b: { x: sharedNode, y: sharedNode },
	  expected: true,
	  note: 'DAG без цикла — защита на парах не должна дать ложное срабатывание' },

	{ id: 'shared-diamond-vs-clones', group: 'shared', title: 'общие ссылки: одна ссылка против двух клонов',
	  cmp: object(strict),
	  a: { x: sharedNode, y: sharedNode }, b: { x: { v: 1 }, y: { v: 1 } },
	  expected: true,
	  note: 'expected true, если защита хранит пары (a, b); если она помечает только посещённые a-узлы, второй визит shared примут за цикл и кейс даст false — маркер односторонней защиты' },

	{ id: 'shared-array-repeat', group: 'shared', title: 'общие ссылки: один элемент массива дважды, с обеих сторон',
	  cmp: array(strict),
	  a: [sharedNode, sharedNode], b: [sharedNode, sharedNode], expected: true },

	{ id: 'shared-array-vs-clones', group: 'shared', title: 'общие ссылки: повтор в массиве против клонов',
	  cmp: array(strict),
	  a: [sharedNode, sharedNode], b: [{ v: 1 }, { v: 1 }], expected: true,
	  note: 'та же ловушка односторонней защиты, что и в shared-diamond-vs-clones' },

	{ id: 'shared-map-values', group: 'shared', title: 'общие ссылки: одна ссылка в двух значениях Map',
	  cmp: map(strict),
	  a: new Map([['k', sharedNode], ['j', sharedNode]]),
	  b: new Map([['k', sharedNode], ['j', sharedNode]]),
	  expected: true },

	{ id: 'deep-acyclic', group: 'shared', title: 'глубина без цикла: 60 уровней вложенности',
	  cmp: strict, a: deepChain(60), b: deepChain(60), expected: true,
	  note: 'проверка, что защита не срабатывает на большой глубине без циклов' }
];

module.exports = { cases };
