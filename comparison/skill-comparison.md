# Скилл: библиотека сравнения значений с деревом различий

## Что это

Библиотека структурного сравнения JavaScript-значений: примитивы, строки, объекты,
массивы, `Map`, `Set`. Результат сравнения — не просто «равно/не равно», а объект
`CompareStatus` с деревом различий, которое можно отрисовать в консоль цветом.

Публичное API — два модуля:

```js
const cmp = require('./comparison.js');        // компараторы и сборка сложных компараторов
const { print, renderToString } = require('./console-renderer.js'); // вывод различий
```

Для написания собственных компараторов дополнительно нужны:

```js
const CompareStatus = require('./compare-status.js');           // тип результата
const { NoDifference, SimpleDifference } = require('./difference.js'); // примитивные различия
```

Поток данных всегда один:

```
компаратор(a, b) → CompareStatus → status.toViewModel() → print(viewModel)
```

---

## Быстрый старт

```js
const cmp = require('./comparison.js');
const { print } = require('./console-renderer.js');

const userCmp = cmp.struct({
    id:    cmp.strict,
    name:  cmp.text,
    score: cmp.approxNumber(0.01),
    tags:  cmp.array(cmp.strict),
});

const result = userCmp(actual, expected);

if (+result) {
    console.log('Совпадает');
} else {
    print(result.toViewModel());          // цветное дерево различий
    const name = result.getPath('name');  // спуск по пути: CompareStatus поля name
}
```

---

## Результат: CompareStatus

Компаратор возвращает `CompareStatus(status, difference)`.

| Метод / свойство | Что делает |
|---|---|
| `+result` / `result.valueOf()` | булев итог сравнения (`true` — совпадает) |
| `result.difference` | объект различий (см. ниже) |
| `result.getPath(path)` | спуск по дереву различий |
| `result.toViewModel()` | view-model для рендера |

**getPath.** Путь задаётся строкой `a.b.c`, массивом `['a', 'b', 0]` или одним
значением (`getPath(0)`). На составных узлах (`StructDifference`, `DictDifference`,
`ChunkedDifference`, `SetDifference`) возвращает вложенный `CompareStatus` (для
массивов — чанк), на листе — сам результат. Неверный путь — `RangeError`.

**Дерево различий.** Каждый класс различий хранит свои части:

- `SimpleDifference(actual, expected, type)` — несовпадение «было → стало»;
- `NoDifference(value, type, meta)` — совпадение (значение сохраняется для вывода);
- `StructDifference` / `TupleDifference` — поля структуры / позиции кортежа;
- `DictDifference` — `{ common, added, deleted }` по ключам (объект или Map);
- `SetDifference` — `{ common, added, deleted }` как множества;
- `ChunkedDifference` — последовательность чанков (строки, массивы);
- `CombineDifference(iterable, type)` — комбинация нескольких частей
  (`struct` + `ext`, `tuple` + `tail` и т. д.); `type` берётся из типа первой
  части, поэтому заголовок составного узла совпадает с типом базового компаратора.

---

## Примитивные компараторы

| Компаратор | argtype | Поведение |
|---|---|---|
| `cmp.strict` | `any` | `a === b`, при этом `NaN === NaN` считается совпадением |
| `cmp.ignore` | `any` | всегда совпадает; в выводе помечается `⊘` |
| `cmp.approxNumber(eps)` | `number` | числа считаются равными, если \|a − b\| < eps |
| `cmp.byFunction(pred, type?, argtype?)` | настраиваемый | совпадение по предикату |

`byFunction`: предикат получает `(a, b)` и **обязан вернуть значение** — если он
возвращает `undefined` (забыт `return`), бросается `TypeError`. Итог интерпретируется
как булево. Необязательный `type` — название типа различий в выводе (по умолчанию
`custom`).

```js
const sameParity = cmp.byFunction((a, b) => a % 2 === b % 2, 'parity', 'number');
const sameDate = cmp.byFunction(
    (a, b) => a instanceof Date && b instanceof Date && Math.abs(a - b) < 1000,
    'date_approx', 'Date'
);
```

---

## Строки

| Компаратор | Поведение |
|---|---|
| `cmp.text` | посимвольный диф (корректен для сурогатных пар): находятся общие подстроки, между ними — чанки `added`/`deleted` |
| `cmp.stringParallel` | параллельное посимвольное сравнение: общие и различающиеся символы группируются по позициям; подходит для строк одинаковой длины (коды, серийники, ID) |

```js
cmp.text('configuration', 'comfiguration');
// различие покажет именно заменённый символ, а не обе строки целиком
```

Расхождения в `stringParallel` группируются в чанки `difference` и рендерятся
как лист `actual → expected` (тот же вид, что у `strict`): для `abc` против `abd`
позиция `[2] 'c' → 'd'`.

---

## Составные компараторы

| Компаратор | Что сравнивает |
|---|---|
| `cmp.array(itemCompare, diffMethod?)` | массивы; по умолчанию LCS-диф (`arrayDiff`), ищет общие подпоследовательности и показывает вставки/удаления с индексами |
| `cmp.arrayParallel(itemCompare)` | массивы поэлементно: `difference` в позициях расхождения, хвост — `added`/`deleted` |
| `cmp.sortedArray(itemCompare, itemSorter)` | отсортированные массивы; `itemSorter(a, b)` обязан вернуть число (`<0`, `0`, `>0`), иначе `TypeError` |
| `cmp.tuple([cmpA, cmpB, ...])` | массив фиксированной длины, у каждой позиции свой компаратор |
| `cmp.object(itemCompare)` | произвольный объект: сравнение собственных ключей (`Reflect.ownKeys`) через `itemCompare` |
| `cmp.struct(fields)` | объект с полем-заданной схемой: `{ поле: компаратор }` |
| `cmp.map(itemCompare)` | `Map`: сравнение ключей и значений |
| `cmp.set` | `Set`: сравнение как множеств (порядок не важен) |

У `array`, `object`, `struct`, `map`, `set`, `tuple` доступен метод **`.constructor()`**:
перед основным сравнением проверяется `a.constructor === b.constructor`. Заголовок
корня при этом всегда заменяется на имя конструктора — и на расхождении (`Foo → Bar`),
и на совпадении (просто `Array`). Считайте это осознанным поведением: вместо пометки
типа показывается конкретное имя класса.

```js
const cmp2 = cmp.array(cmp.strict).constructor();
```

---

## Методы-расширения: struct / ext / tail

Компараторы иммутабельны: вызов метода **возвращает новый компаратор**, старый не меняется.

- `.struct(fields)` — сравнить именованные поля (для массивов и Map — дополнительные свойства объекта);
- `.ext(itemCompare)` — сравнить все «остальные» ключи, не вошедшие в `struct` (в массивах числовые индексы не считаются «остальными»);
- `.tail(tailCompare)` — только для `tuple`: сравнить хвост массива после описанных позиций.

Правила:

1. **Порядок важен**: сначала `.struct(...)`, потом `.ext(...)`.
2. Методы «выгорают»: после вызова повторный вызов того же метода или метода,
   использованного ранее, бросает `Error` («Нельзя использовать ext после struct!»).
3. Когда добавленных частей нет (`entries.length <= 1`), работает только базовый
   компаратор — накладных расходов нет.

**Контракт `tail`.** Хвостовой компаратор обязан иметь `argtype === 'array'`
(например, `cmp.array(...)` или `cmp.arrayParallel(...)`); иначе метод `tail`
сразу бросает `Error` — «В метод tail передан неподходящий компаратор!». Плоские
компараторы (`strict`, `ignore`, `byFunction`) в хвост не годятся. Если хвост
проверять не нужно — просто не вызывайте `.tail`. Хвостовой диф обязан быть
деревом: чанки хвоста смещаются на длину описанной части и выводятся с
актуальными индексами.

```js
// объект: известные поля — по схеме, всё остальное — просто на равенство
const point = cmp.struct({ x: cmp.strict, y: cmp.strict }).ext(cmp.strict);

// Map: известные ключи — по схеме, остальные — через itemCompare
const cfg = cmp.map(cmp.strict).struct({ debug: cmp.strict }).ext(cmp.ignore);

// кортеж: первые два элемента — строго, хвост — поэлементно
const row = cmp.tuple([cmp.strict, cmp.strict]).tail(cmp.arrayParallel(cmp.strict));
```

---

## Свои компараторы

Контракт: функция `(a, b) => CompareStatus`. Не помеченная как доверенная функция
оборачивается автоматически (`CompareStatus.ensureComparator`) и обязана вернуть
именно `CompareStatus`, иначе `TypeError`.

```js
const CompareStatus = require('./compare-status.js');
const { NoDifference, SimpleDifference } = require('./difference.js');

function sameLength(a, b) {
    const ok = a.length === b.length;
    const diff = ok
        ? new NoDifference(b, 'length')
        : new SimpleDifference(a.length, b.length, 'length_mismatch');
    return new CompareStatus(ok, diff);
}
```

Тип различия (`type`) определяет заголовок листа в выводе. Распознаются:
`strict`, `value`, `approx` (префикс `≈`), `ignored` (префикс `⊘`),
`type_mismatch`, `function`, `date_mismatch`, `regexp_mismatch`, `null_mismatch`,
`length_mismatch`, `size_mismatch`, `constructor_mismatch`, `constructor`,
а также составные `array`, `object`, `string`, `Set`, `Map`. Неизвестный тип
выводится как `[type]`.

Лист рендерится по содержимому заголовка (`formatLeaf`): если есть `value` —
показывается значение; если есть `actual` и `expected` — пара «было → стало».
Проще всего получить правильный лист, порождая `NoDifference`/`SimpleDifference`.

Чтобы свой компаратор можно было переиспользовать в других схемах, пометьте его
доверенным и задайте `argtype`:

```js
CompareStatus.markTrusted(sameLength);
sameLength.argtype = 'array';
```

---

## Вывод различий

```js
const { print, renderToString, render, formatValue } = require('./console-renderer.js');

print(result.toViewModel());            // сразу в консоль
const text = renderToString(result.toViewModel()); // строка (например, для лог-файла)
```

Важно: `print` принимает **view-model** (`result.toViewModel()`), а не сам
`CompareStatus`.

**Контракт view model.** Узел: `{ isNode: true, title, children }`, где `children` —
генератор детей `{ status, itemType, item, ... }`. Лист: `{ isLeaf: true, title }`.
Флаг `idNode` больше не используется. Рендерер различает узлы и листья по этим
флагам, поэтому самодельные view model обязаны выставлять один из них.

Маркеры статусов в выводе:

| Маркер | Статус | Цвет |
|---|---|---|
| `+` | `added` | зелёный |
| `−` | `deleted` | красный |
| `•` | `fixed` (поля struct/tuple) | голубой |
| `  ` | `common` и `difference` | серый |

Статус `difference` (поэлементные дифы) рендерится тем же маркером, что и
`common`; различие видно по содержимому пары «было → стало».

Пример вывода:

```
{object}
  id: 42
  name: «string»
    [6] c→m  "comfiguration"
  score: ≈ 3.14
  tags: [array]
    + [2] "extra"
    − [2→?] "old"
```

Смещённые элементы показываются с парой индексов `старый→новый`.

**Контракт `formatValue(value, type?)`.** Второй аргумент — необязательный хук
стилизации. Без него функция работает с сырыми значениями: строки, числа, даты,
`Set`/`Map` форматируются и окрашиваются автоматически. Если `type` передан, он
должен быть callable (любой объект с методом `call`): данные считаются уже
подготовленной строкой, и хук только окрашивает её — без кавычек, без глубины,
без защиты от циклов. Поэтому сырое значение в этот режим передавать не стоит.
Листовые форматтеры (`strict`, `constructor`) пользуются этим хуком: например,
`constructor` красит имена классов через `style.type` без кавычек.

Ограничения сырого режима `formatValue` (чтобы вывод не разрастался): глубина
вложенности — до 3 уровней (дальше `{…}`), списки и объекты — до 5 элементов,
дальше `…`. Циклические ссылки показываются как `[Circular]`. Цвета настраиваются
в `ansi.js` (семантические стили: `added`, `deleted`, `common`, `fixed`,
`mismatch`, `key`…).

---

## Расширение: собственные диф-алгоритмы

`cmp.array(itemCompare, diffMethod)` принимает свой метод дифа. Контракт:
`diffMethod(a, b, itemCompare) → [{status, value, oldIndex?, newIndex?}, ...]`,
где `status` — `common` / `added` / `deleted` (для поэлементного дифа ещё
`difference` — тогда чанк несёт `actual` и `expected` вместо `value`).
Возвращаемый диф превращается в `ChunkedDifference`; чанки `difference`
превращаются в лист «было → стало» автоматически.

Готовые кирпичики в `common-array-diff.js`:

- `findSubstrings(m, n, compareAt, onMatch)` — все совпадающие подпоследовательности
  пары последовательностей длиной `m` и `n`; `compareAt(i, j)` решает, «равны» ли
  элементы; возвращает `{ i, j, length, k, l, source }`;
- `filterSubstrings(substrings, m, n)` — выбор непересекающихся (с усечением
  пересечений) и добавление граничных заглушек;
- `buildDiff(a, b, fixed, formatters)` — превращение выборки в чанки;
  `formatters = { formatDeleted, formatAdded, getCommon }`.

Пример: диф массивов слов, а не символов.

```js
const { findSubstrings, filterSubstrings, buildDiff } = require('./common-array-diff.js');

function wordDiff(a, b, itemCompare) {
    const substrings = findSubstrings(a.length, b.length,
        (i, j) => itemCompare(a[i], b[j]), true);
    const fixed = filterSubstrings(substrings, a.length, b.length);
    return buildDiff(a, b, fixed, {
        formatDeleted: (items) => items,
        formatAdded:   (items) => items,
        getCommon: (next, a, b) =>
            next.source.result.slice(next.i - next.source.i, next.k - next.source.i + 1),
    });
}

const words = cmp.array(cmp.strict, wordDiff);
```

Для множеств-подобных структур пригоден низкоуровневый `setDiff(a, b)` из
`set-diff.js`: возвращает `{ added, deleted, common }` как `Set` (элементы
сравниваются по равенству ключей множества, порядок не важен).

---

## Типичные ошибки

- **Проверка результата.** `if (result)` всегда истинно — объект всегда создан.
  Пишите `if (+result)`.
- **Вывод.** `print(result)` не сработает — нужен `print(result.toViewModel())`.
- **`byFunction` без `return`** — предикат вернул `undefined` → `TypeError` с
  понятным сообщением. Это защита, а не баг.
- **`itemSorter` вернул не число** (например, забыл `return`) → `TypeError`
  в `sortedArray`.
- **`tail` с плоским компаратором** (`strict`, `ignore`, `byFunction` без
  `argtype: 'array'`) → `Error` сразу при вызове метода. Хвост — это всегда
  массивный компаратор.
- **Порядок методов**: `.ext()` до `.struct()` не скомбинируется так, как ждёте —
  сперва опишите структуру, затем хвост из остальных ключей.
- **Повторный вызов выгоревшего метода** — ошибка, а не молчаливое игнорирование;
  компараторы иммутабельны, вызывайте методы по цепочке.
- **getPath** по несуществующему пути бросает `RangeError` — если путь приходит
  извне, оберните вызов.
- **Не того типа компаратору** — проверка типов не встроена: `cmp.array(1, 2)`
  вернёт «равно», а не ошибку. Передавайте компараторам значения заявленного
  `argtype` — контракт документированный, но не проверяемый.
