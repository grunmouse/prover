'use strict';
/**
Минимальный набор примеров для демонстрации всех элементов дизайна рендерера.
Каждый кейс показывает один конкретный визуальный элемент или комбинацию.
Запуск: node render-minimal.js
*/
const {
    strict,
    ignore,
    approxNumber,
    byFunction,
    text,
    array,
    tuple,
    object,
    struct,
    map,
    set
} = require('../../comparison.js');

const sharedObj = { shared: true };
const sharedFn = function sharedFn() { return 42; };
const sharedSym = Symbol.for('shared');
const sharedDate = new Date('2024-01-01T00:00:00Z');

const cases = [
    // ===== Примитивы: все title.type =====
    {
        id: 'strict-equal',
        group: 'primitives',
        title: 'strict: равные значения',
        cmp: strict,
        a: 42,
        b: 42,
        expected: true,
        note: 'NoDifference с type="strict" — зелёный лист'
    },
    {
        id: 'strict-diff',
        group: 'primitives',
        title: 'strict: разные значения',
        cmp: strict,
        a: 42,
        b: 99,
        expected: false,
        note: 'SimpleDifference с type="strict" — красный лист с actual → expected'
    },
    {
        id: 'approx-equal',
        group: 'primitives',
        title: 'approxNumber: в пределах допуска',
        cmp: approxNumber(0.1),
        a: 3.14,
        b: 3.15,
        expected: true,
        note: 'NoDifference с type="approxNumber" — синий лист с ≈'
    },
    {
        id: 'ignored',
        group: 'primitives',
        title: 'ignore: всегда совпадение',
        cmp: ignore,
        a: { big: 'data' },
        b: { other: 'data' },
        expected: true,
        note: 'NoDifference с type="ignored" — серый лист с ⊘'
    },
    {
        id: 'type-mismatch',
        group: 'primitives',
        title: 'strict: разные типы',
        cmp: strict,
        a: 42,
        b: '42',
        expected: false,
        note: 'SimpleDifference с type="type_mismatch" — жирный красный текст'
    },
    {
        id: 'function-diff',
        group: 'primitives',
        title: 'strict: разные функции',
        cmp: strict,
        a: () => 1,
        b: () => 2,
        expected: false,
        note: 'SimpleDifference с type="function" — жирный красный текст'
    },
    {
        id: 'date-diff',
        group: 'primitives',
        title: 'strict: разные Date',
        cmp: strict,
        a: new Date(1000),
        b: new Date(2000),
        expected: false,
        note: 'SimpleDifference с type="date_mismatch" — жирный красный текст'
    },
    {
        id: 'regexp-diff',
        group: 'primitives',
        title: 'strict: разные RegExp',
        cmp: strict,
        a: /abc/g,
        b: /def/i,
        expected: false,
        note: 'SimpleDifference с type="regexp_mismatch" — жирный красный текст'
    },
    {
        id: 'null-vs-undef',
        group: 'primitives',
        title: 'strict: null против undefined',
        cmp: strict,
        a: null,
        b: undefined,
        expected: false,
        note: 'SimpleDifference с type="null_mismatch" — жирный красный текст'
    },

    // ===== Текст: itemType="substring" =====
    {
        id: 'text-insert',
        group: 'text',
        title: 'text: вставка символа',
        cmp: text,
        a: 'abXc',
        b: 'abc',
        expected: false,
        note: 'ChunkedDifference с type="string", itemType="substring" — индексы [old→new]'
    },
    {
        id: 'text-replace',
        group: 'text',
        title: 'text: замена в середине',
        cmp: text,
        a: 'cat',
        b: 'cut',
        expected: false,
        note: 'common + added + deleted + common — все статусы в одном узле'
    },

    // ===== Массивы: itemType="indexed", все статусы =====
    {
        id: 'array-common',
        group: 'array',
        title: 'array: все элементы совпадают',
        cmp: array(strict),
        a: [1, 2, 3],
        b: [1, 2, 3],
        expected: true,
        note: 'ChunkedDifference с type="array", все status="common"'
    },
    {
        id: 'array-mixed',
        group: 'array',
        title: 'array: common + added + deleted',
        cmp: array(strict),
        a: [1, 3, 5],
        b: [1, 2, 3, 4],
        expected: false,
        note: 'itemType="indexed" со всеми тремя статусами: common, added, deleted'
    },
    {
        id: 'array-nested',
        group: 'array',
        title: 'array: вложенные массивы',
        cmp: array(array(strict)),
        a: [[1, 2], [3]],
        b: [[1, 2], [3, 4]],
        expected: false,
        note: 'Рекурсивный рендер: массив внутри массива'
    },

    // ===== Кортежи: itemType="indexed", status="fixed" =====
    {
        id: 'tuple-fixed',
        group: 'tuple',
        title: 'tuple: фиксированные позиции',
        cmp: tuple([strict, strict]),
        a: [1, 2],
        b: [1, 9],
        expected: false,
        note: 'TupleDifference с itemType="indexed", status="fixed" — голубой маркер •'
    },
    {
        id: 'tuple-tail',
        group: 'tuple',
        title: 'tuple+tail: кортеж с хвостом',
        cmp: tuple([strict, strict]).tail(array(strict)),
        a: [1, 2, 3, 4],
        b: [1, 2, 5, 6],
        expected: false,
        note: 'CombineDifference: первые два — fixed, хвост — indexed с common/added/deleted'
    },

    // ===== Словари: itemType="named", status="fixed" =====
    {
        id: 'struct-fixed',
        group: 'struct',
        title: 'struct: фиксированные поля',
        cmp: struct({ name: strict, age: strict }),
        a: { name: 'Alice', age: 30 },
        b: { name: 'Alice', age: 25 },
        expected: false,
        note: 'StructDifference с itemType="named", status="fixed" — голубой маркер •'
    },
    {
        id: 'dict-mixed',
        group: 'dict',
        title: 'object: common + added + deleted',
        cmp: object(strict),
        a: { a: 1, b: 2, c: 3 },
        b: { a: 1, b: 9, d: 4 },
        expected: false,
        note: 'DictDifference с itemType="named" и всеми статусами'
    },
    {
        id: 'struct-nested',
        group: 'struct',
        title: 'struct: вложенная структура',
        cmp: struct({ user: struct({ name: strict }), items: array(strict) }),
        a: { user: { name: 'Bob' }, items: [1, 2] },
        b: { user: { name: 'Alice' }, items: [1, 3] },
        expected: false,
        note: 'Рекурсивный рендер: структура внутри структуры + массив'
    },

    // ===== Map: itemType="item" =====
    {
        id: 'map-basic',
        group: 'map',
        title: 'map: common + changed + deleted',
        cmp: map(strict),
        a: new Map([['a', 1], ['b', 2]]),
        b: new Map([['a', 1], ['b', 9], ['c', 3]]),
        expected: false,
        note: 'DictDifference с type="Map", itemType="item" — префикс Map[key] →'
    },
    {
        id: 'map-object-keys',
        group: 'map',
        title: 'map: объекты как ключи',
        cmp: map(strict),
        a: new Map([[sharedObj, 1]]),
        b: new Map([[sharedObj, 2]]),
        expected: false,
        note: 'Ключи — объекты, рендерятся через formatValue'
    },

    // ===== Set: itemType="value" =====
    {
        id: 'set-basic',
        group: 'set',
        title: 'set: common + added + deleted',
        cmp: set,
        a: new Set([1, 2, 3]),
        b: new Set([2, 3, 4]),
        expected: false,
        note: 'SetDifference с itemType="value" — без префикса, только статус'
    },
    {
        id: 'set-objects',
        group: 'set',
        title: 'set: объекты в множестве',
        cmp: set,
        a: new Set([sharedObj, { x: 1 }]),
        b: new Set([sharedObj, { y: 2 }]),
        expected: false,
        note: 'sharedObj — common, остальные — разные (added/deleted)'
    },

    // ===== Комбинированные случаи =====
    {
        id: 'combo-all-types',
        group: 'combo',
        title: 'Комбинированная структура со всеми типами',
        cmp: struct({
            id: strict,
            score: approxNumber(0.1),
            payload: ignore,
            tags: set,
            meta: map(strict),
            items: array(strict)
        }),
        a: {
            id: 1,
            score: 3.14,
            payload: { big: 'data' },
            tags: new Set(['a', 'b']),
            meta: new Map([['k', 'v']]),
            items: [1, 2]
        },
        b: {
            id: 1,
            score: 3.15,
            payload: { other: 'data' },
            tags: new Set(['b', 'c']),
            meta: new Map([['k', 'v2']]),
            items: [1, 3]
        },
        expected: false,
        note: 'Все типы в одной структуре: strict, approxNumber, ignored, set, map, array'
    },
    {
        id: 'combo-exotic',
        group: 'combo',
        title: 'Экзотические типы: Date, RegExp, Function, Symbol',
        cmp: struct({
            date: strict,
            regex: strict,
            fn: strict,
            sym: strict
        }),
        a: {
            date: sharedDate,
            regex: /test/gi,
            fn: sharedFn,
            sym: sharedSym
        },
        b: {
            date: new Date(999),
            regex: /other/i,
            fn: () => 99,
            sym: Symbol('other')
        },
        expected: false,
        note: 'Все экзотические типы через formatValue: Date(...), /regex/, [Function], Symbol(...)'
    },
    {
        id: 'combo-all-green',
        group: 'combo',
        title: 'Полностью равная структура',
        cmp: struct({
            name: strict,
            items: array(strict),
            meta: object(strict)
        }),
        a: {
            name: 'Test',
            items: [1, 2, 3],
            meta: { x: 1, y: 2 }
        },
        b: {
            name: 'Test',
            items: [1, 2, 3],
            meta: { x: 1, y: 2 }
        },
        expected: true,
        note: 'Вся модель из NoDifference — проверка «зелёного» рендера'
    }
];

module.exports = { cases };