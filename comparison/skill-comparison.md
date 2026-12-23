# 🛠️ Skill: Библиотека структурного сравнения (cmp-lib)

## 1. Назначение и базовый поток данных
Библиотека предназначена для глубокого сравнения JavaScript-значений с построением детального дерева различий (diff). 
**Стандартный поток:**
`компаратор(a, b)` → `CompareStatus` → `result.status` (булево) ИЛИ `result.toViewModel()` → `print(viewModel)` (цветной вывод).

## 2. Точки входа (Импорт)
Библиотека написана на CommonJS, но может использоваться в ESM (например, через обёртку или динамический импорт, как в `test-formula-parser.mjs`).
```javascript
// Основное API
const {cmp, consoleRenderer} = require('@grunmouse/prover');
// cmp - Рендеринг и тестовые хелперы
const { print, renderToString, assertCmp } = consoleRenderer;

// Для создания своих компараторов
const {CompareStatus, difference} = cmp;
const { SimpleDifference, NoDifference } = difference;
```

## 3. Примитивные компараторы (Листья дерева)
Используются для сравнения базовых значений или как элементы составных структур.
| Компаратор | Описание | `argtype` |
| :--- | :--- | :--- |
| `cmp.strict` | Строгое равенство (`===`), `NaN === NaN`. | `'any'` |
| `cmp.ignore` | Всегда возвращает `true`. В выводе помечается `⊘`. | `'any'` |
| `cmp.approxNumber(eps)` | Числа равны, если `Math.abs(a - b) < eps`. | `'number'` |
| `cmp.byFunction(pred, type, argtype)` | Кастомная логика. `pred(a,b)` **обязан** вернуть truthy/falsy. | `'any'` (по умолч.) |

## 4. Составные компараторы (Узлы дерева)
| Компаратор | Описание |
| :--- | :--- |
| `cmp.array(itemCmp, diffMethod?)` | Массивы. По умолчанию LCS-диф (`arrayDiff`). Альтернативы: `cmp.arrayParallel`, `cmp.sortedArray(itemCmp, sorter)`. |
| `cmp.struct(schema)` | Объект с фиксированной схемой: `{ fieldName: cmp.strict }`. Лишние ключи игнорируются. |
| `cmp.object(itemCmp)` | Сравнивает все собственные ключи (`Reflect.ownKeys`) двух объектов. |
| `cmp.tuple([cmp1, cmp2, ...])` | Массив фиксированной длины, где у каждой позиции свой компаратор. |
| `cmp.map(itemCmp)` / `cmp.set` | Сравнение коллекций `Map` и `Set` (порядок для Set не важен). |

## 5. Fluent Builder API (Методы-расширения)
Компараторы **иммутабельны**. Вызов метода возвращает *новый* компаратор. Методы "выгорают" (повторный вызов бросает `Error`).

```javascript
// 1. struct + ext: Проверить схему, а остальные ключи сравнить строго
const objCmp = cmp.struct({ id: cmp.strict }).ext(cmp.strict);

// 2. tuple + tail: Первые 2 элемента по схеме, остальной массив поэлементно
const tupleCmp = cmp.tuple([cmp.strict, cmp.strict]).tail(cmp.array(cmp.strict));

// 3. constructor(): Добавить проверку a.constructor === b.constructor в начало
const arrCmp = cmp.array(cmp.strict).constructor();
```
**⚠️ Критическое правило для `tail`**: Аргумент `tailCompare` **обязан** иметь `argtype === 'array'` (например, `cmp.array(...)`). Передача `cmp.strict` или `cmp.ignore` вызовет `Error` на этапе построения.

## 6. Работа с результатом (`CompareStatus`)
Объект, возвращаемый любым компаратором.
*   **`result.status`**: Булево значение (`true` если совпадает, `false` если есть различия). Это самое прямое и понятное свойство.
*   **`+result`** или **`result.valueOf()`**: Альтернативные способы получить то же булево значение (через оператор приведения или метод).
*   **`result.difference`**: Объект различий (см. ниже).
*   **`result.getPath('a.b.0')`**: Спуск по дереву. Возвращает вложенный `CompareStatus` или значение. Бросает `RangeError` при неверном пути.
*   **`result.toViewModel()`**: Преобразует дерево различий в формат, пригодный для рендеринга.

**Важно**: Никогда не делайте `if (result)` — объект всегда truthy! Используйте `if (result.status)` или `if (+result)`.

## 7. 🧪 Интеграция с тестами (Mocha + Node.js assert)
**Золотой стандарт** для этой библиотеки — не использовать сырой `assert.ok(result.status)`, а использовать кастомный ассерт, который при падении генерирует читаемый цветной diff.

```javascript
import assert from 'node:assert/strict';
import prover from '@grunmouse/prover'; //Только так, библиотека cjs-ная, поддерживает только default
const {cmp, consoleRenderer} = prover;

// Расширяем assert для удобства (опционально, но рекомендуется)
assert.cmp = consoleRenderer.assertCmp;

describe('Parser', () => {
  it('должен корректно парсить выражение', () => {
    const actual = parse('CubeA![x=1]');
    
    // 1. Описываем ожидаемую схему
    const compare = cmp.array(
      cmp.struct({ token: cmp.strict, name: cmp.strict, com: cmp.strict, type: cmp.strict })
    );
    
    // 2. Выполняем сравнение
    const cmpres = compare(actual, [
      { token: 'variable', name: 'CubeA' },
      { token: 'variable', type: 'address', name: '[x=1]' },
      { token: 'operator', com: '!' }
    ]);
    
    // 3. Ассертим с красивым выводом при ошибке
    assert.cmp(cmpres, 'Структура POLIZ не совпадает с ожидаемой схемой');
  });
});
```
*Как работает `assertCmp` внутри*: Если `cmpres.status === false`, он вызывает `renderToString(cmpres.toViewModel())` и бросает `assert.AssertionError` с этим текстом в поле `message`. Mocha корректно отображает ANSI-цвета из этого сообщения.

## 8. Создание собственных компараторов
Если встроенных недостаточно, создайте функцию, возвращающую `CompareStatus`.
```javascript
function sameLength(a, b) {
    const ok = a.length === b.length;
    const diff = ok 
        ? new NoDifference(b, 'length') 
        : new SimpleDifference(a.length, b.length, 'length_mismatch');
    return new CompareStatus(ok, diff);
}
// Обязательно пометить как доверенный и указать argtype
CompareStatus.markTrusted(sameLength);
sameLength.argtype = 'array';
```

## 9. Чек-лист типичных ошибок (Gotchas)
1. **Забытая проверка статуса**: `if (cmpres)` всегда `true`. Пиши `if (cmpres.status)` или `if (+cmpres)`.
2. **Забытый `toViewModel()`**: `print(cmpres)` не сработает. Нужно `print(cmpres.toViewModel())`.
3. **`byFunction` без `return`**: Если предикат вернул `undefined`, будет брошен `TypeError`.
4. **Неверный `tail`**: `cmp.tuple([...]).tail(cmp.strict)` → мгновенная ошибка. Используй `cmp.array(...)`.
5. **Порядок builder-методов**: `.ext()` не может идти раньше `.struct()`.

