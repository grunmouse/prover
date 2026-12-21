const assert = require('assert');
const { performance } = require('perf_hooks');

class HeuristicComparator {
    /**
     * @param {Function} baselineFn - Классический (наивный) алгоритм: (m, n, compareAt) => result
     * @param {Function} heuristicFn - Тестируемая эвристика: (m, n, compareAt) => result
     * @param {Object} options - Опции
     * @param {Function} [options.normalizer] - Функция для приведения результата к сравниваемому виду
     * @param {Function} [options.compareFn] - Функция сравнения элементов по умолчанию (x, y) => boolean
     */
    constructor(baselineFn, heuristicFn, options = {}) {
        this.baseline = baselineFn;
        this.heuristic = heuristicFn;
        this.normalizer = options.normalizer || (r => r);
        this.defaultCompareFn = options.compareFn || ((x, y) => x === y);
        this.cases = [];
    }

    /**
     * Добавляет конкретный тест-кейс
     */
    addCase(name, a, b, compareFn = null) {
        this.cases.push({ name, a, b, compareFn: compareFn || this.defaultCompareFn });
        return this;
    }

    /**
     * Генерирует случайные тест-кейсы (фаззинг) для проверки устойчивости эвристики
     */
    addRandomCases(count, maxLen = 50, alphabet = 5) {
        for (let i = 0; i < count; i++) {
            const lenA = Math.floor(Math.random() * maxLen) + 1;
            const lenB = Math.floor(Math.random() * maxLen) + 1;
            const a = Array.from({ length: lenA }, () => Math.floor(Math.random() * alphabet));
            const b = Array.from({ length: lenB }, () => Math.floor(Math.random() * alphabet));
            this.addCase(`[Fuzz] Случайный массив #${i + 1}`, a, b);
        }
        return this;
    }

    /**
     * Внутренний метод: запуск функции с подсчетом вызовов и замером времени
     */
    _measure(fn, a, b, compareFn) {
        let calls = 0;
        const compareAt = (i, j) => {
            calls++;
            return compareFn(a[i], b[j]);
        };

        const start = performance.now();
        const rawResult = fn(a.length, b.length, compareAt);
        const end = performance.now();

        return {
            result: this.normalizer(rawResult),
            calls,
            timeMs: end - start
        };
    }

    /**
     * Запуск всех тестов и формирование отчета
     */
    run() {
        const report = [];
        let totalPassed = 0;
        let totalFailed = 0;

        console.log(`\n🚀 Запуск сравнения эвристик (Всего кейсов: ${this.cases.length})...\n`);

        for (const { name, a, b, compareFn } of this.cases) {
            const baseMetrics = this._measure(this.baseline, a, b, compareFn);
            const heurMetrics = this._measure(this.heuristic, a, b, compareFn);

            let isEqual = true;
            let errorMsg = '';
            try {
                assert.deepStrictEqual(baseMetrics.result, heurMetrics.result);
            } catch (e) {
                isEqual = false;
                errorMsg = e.message.split('\n')[0]; // Берем первую строку ошибки
            }

            if (isEqual) totalPassed++;
            else totalFailed++;

            // Считаем ускорение (Speedup)
            const callsSpeedup = baseMetrics.calls > 0 
                ? (baseMetrics.calls / heurMetrics.calls).toFixed(2) 
                : 'N/A';
            
            const timeSpeedup = baseMetrics.timeMs > 0 
                ? (baseMetrics.timeMs / heurMetrics.timeMs).toFixed(2) 
                : 'N/A';

            report.push({
                'Тест': name,
                'Статус': isEqual ? '✅ OK' : '❌ FAIL',
                'Вызовы (Base)': baseMetrics.calls,
                'Вызовы (Heur)': heurMetrics.calls,
                'Ускорение (calls)': `${callsSpeedup}x`,
                'Время Base (ms)': baseMetrics.timeMs.toFixed(3),
                'Время Heur (ms)': heurMetrics.timeMs.toFixed(3),
                'Ускорение (time)': `${timeSpeedup}x`,
                'Ошибка': errorMsg
            });
        }

        // Выводим красивую таблицу в консоль
        console.table(report);
        
        console.log(`\n📊 Итог: ✅ Пройдено: ${totalPassed} | ❌ Провалено: ${totalFailed}`);
        
        if (totalFailed > 0) {
            throw new Error(`Обнаружено ${totalFailed} расхождений в результатах алгоритмов!`);
        }
        
        return report;
    }
}

module.exports = { HeuristicComparator };