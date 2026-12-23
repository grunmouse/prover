'use strict';

/**
 * Примеры для воспроизведения багов рендера, найденных при ревизии.
 *
 * Формат кейсов тот же, что в render-examples-2.js:
 *   {id, group, title, note, cmp, a, b, expected}
 *
 * Отличие: все кейсы имеют группу 'bugs-render' и показывают не результат
 * сравнения (он везде корректен), а дефекты его отрисовки. Прогон через
 * render-debug-2.js покажет либо мусор в выводе, либо падение — смотрите
 * note каждого кейса.
 *
 * Прогон всех кейсов и снятие view model: node render-bugs-debug.js
 */

const {
    strict,
    ignore,
    approxNumber,
    byFunction,
    text,
	stringParallel,
    array,
    tuple,
    object,
    struct,
    map,
    set
} = require('../../comparison.js');

class Foo {}
class Bar {}

const cases = [

	/* ==================== баг 1: stringParallel ==================== */
	{ id: 'bug-sp-undefined-tail', group: 'bugs-render', title: 'stringParallel: difference-чанк рендерится literal undefined',
	  cmp: stringParallel, a: 'abc', b: 'abd', expected: false,
	  note: 'ветка "string" в ChunkedDifference.toViewModel деструктурирует только {status, oldIndex, newIndex, value}, а difference-чанк из stringParallelDiff хранит actual/expected без value → valueModel(undefined). В выводе позиция [2] будет строкой "undefined" вместо \'"c" → "d"\'' },

	{ id: 'bug-sp-undefined-mixed', group: 'bugs-render', title: 'stringParallel: difference до added — мусор виден на фоне корректного хвоста',
	  cmp: stringParallel, a: 'xy', b: 'abZZ', expected: false,
	  note: 'added-чанк с value рендерится нормально, поэтому контраст особенно заметен: две первые позиции дают "undefined", хвост [2] "ZZ" рисуется как положено' },

	/* ==================== баг 2: tail с плоским компаратором ==================== */
	// { id: 'bug-tail-leaf-crash', group: 'bugs-render', title: 'tuple+tail: strict в хвосте падает при рендере, не при сравнении',
	  // cmp: tuple([strict, strict]).tail(strict), a: [1, 2, 3], b: [1, 2, 4], expected: false,
	  // note: 'сравнение проходит (CompareStatus с false), но CombineDifference.toViewModel делает for...of tail.toViewModel().children(), а у SimpleDifference/NoDifference вместо children — {isLeaf: true} → TypeError: children is not a function. Падает именно снимок модели, а не cmp(a, b)' },

	// { id: 'bug-tail-ignore-crash', group: 'bugs-render', title: 'tuple+tail: ignore в хвосте — та же ошибка на «зелёном» результате',
	  // cmp: tuple([strict]).tail(ignore), a: [1], b: [1, 999], expected: true,
	  // note: 'тот же TypeError и на статусе true: NoDifference тоже лист, а не дерево. Работают только хвостовые компараторы, порождающие children (array, tuple и т. п.)' },

	{ id: 'bug-tail-tree-ok', group: 'bugs-render', title: 'tuple+tail: array в хвосте — контрольный кейс, падать не должен',
	  cmp: tuple([strict, strict]).tail(array(strict)), a: [1, 2, 3], b: [1, 2, 4], expected: false,
	  note: 'тот же сценарий, что в bug-tail-leaf-crash, но tail — дерево-компаратор; смещение индексов на tailOffset работает как задумано' },

	/* ==================== баг 3: constructor не рендерится ==================== */
	{ id: 'bug-ctor-invisible', group: 'bugs-render', title: 'object+constructor: mismatch конструктора вычислен, но в дереве пусто',
	  cmp: object(strict).constructor(), a: new Foo(), b: new Bar(), expected: false,
	  note: 'entries.push(["constructor", ...]) есть, статус false, но CombineDifference.toViewModel перебирает только ["map", "set", "struct", "ext"] — constructor-часть никогда не попадает в children. Вывод: пустая нода без объяснения, почему значения разные' },

	{ id: 'bug-ctor-invisible-props', group: 'bugs-render', title: 'object+constructor: ctor-mismatch теряется рядом с различиями полей',
	  cmp: object(strict).constructor(), a: new Foo(), b: Object.assign(new Bar(), { x: 1 }), expected: false,
	  note: 'поля Bar отрендерятся, а само несовпадение конструкторов — нет: пользователь видит x: 1 (added) и не видит причины "Foo → Bar"' },

	{ id: 'bug-ctor-invisible-props', group: 'bugs-render', title: 'object+constructor: ctor-mismatch теряется рядом с различиями полей',
	  cmp: object(strict).constructor(), a: new Foo(), b: Object.assign(new Foo(), { x: 1 }), expected: false,
	  note: 'поля Bar отрендерятся, а само несовпадение конструкторов — нет: пользователь видит x: 1 (added) и не видит причины "Foo → Bar"' },

	/* ==================== баг 4: CombineDifference без type ==================== */
	{ id: 'bug-combine-no-type', group: 'bugs-render', title: 'struct+ext: заголовок составного узла печатается как [undefined]',
	  cmp: struct({ name: strict }).ext(strict), a: { name: 'I', extra: 1 }, b: { name: 'I', extra: 2 }, expected: false,
	  note: 'createComparator вызывает new CombineDifference(difference) без второго аргумента → toViewModel отдаёт title.type undefined. Форматтеров для undefined нет, срабатывает fallback: "[undefined] ?" вместо осмысленного заголовка' },

	{ id: 'bug-combine-no-type-green', group: 'bugs-render', title: 'struct+ext: [undefined] виден и на зелёном результате',
	  cmp: struct({ name: strict }).ext(strict), a: { name: 'I', extra: 1 }, b: { name: 'I', extra: 1 }, expected: true,
	  note: 'type теряется независимо от исхода сравнения — составные узлы всегда печатаются с [undefined], включая полностью равные структуры' },

	/* ==================== сводный кейс: все баги разом ==================== */
	{ id: 'bug-combo-all', group: 'bugs-render', title: 'комбо: [undefined] сверху, пустая constructor-ветка, кривой fallback-заголовок',
	  cmp: object(strict).constructor(), a: new Foo(), b: Object.assign(new Bar(), { x: 1 }), expected: false,
	  note: 'проверяет пересечение трёх багов в одном дереве: (1) корень печатается [undefined] ? из-за отсутствия type; (2) ctor-различие Foo → Bar не выводится вовсе; (3) даже если бы выводилось — SimpleDifference создан без типа, так что отработал бы fallback "[undefined] \'Foo\' → \'Bar\'", а не заготовленный constructor_mismatch' }
];

module.exports = { cases };
