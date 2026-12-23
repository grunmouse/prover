// test-helpers.js
const assert = require('assert');
const { renderToString } = require('./console-renderer.js'); // Путь к вашему рендереру

/**
 * Проверяет результат сравнения cmp-библиотеки.
 * Если сравнение не прошло, выбрасывает AssertionError с красивым цветным diff-ом.
 * 
 * @param {object} cmpres - Результат вызова компаратора (CompareStatus)
 * @param {string} [message] - Кастомное сообщение об ошибке
 */
function assertCmp(cmpres, message = 'Результат не совпадает с ожидаемым') {
    // Если всё ок (status === true), просто выходим
    if (+cmpres) {
        return;
    }

    // 1. Генерируем красивый строковый вывод с ANSI-цветами
    const diffOutput = renderToString(cmpres.toViewModel());

    // 2. Формируем итоговое сообщение. \n\n важен для визуального разделения в Mocha
    const fullMessage = `${message}\n\n${diffOutput}`;

    // 3. Бросаем стандартную ошибку Node.js assert. 
    // Mocha перехватит её и красиво выведет `message`.
    throw new assert.AssertionError({
        message: fullMessage,
        actual: cmpres.difference,   // Оставляем для отладки, если кто-то захочет покопаться
        expected: true,
        operator: '==',
        stackStartFn: assertCmp      // Важно! Чтобы стек указывал на строку вызова assertCmp в тесте, а не внутрь этой функции
    });
}

module.exports = assertCmp;