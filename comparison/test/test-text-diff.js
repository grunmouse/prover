"use strict";

const assert = require("assert");
const { textDiff } = require("../text-diff.js");

const VALID_STATUSES = new Set(["common", "added", "deleted"]);

// Проверяет базовые правила любого валидного диффа
function assertValidDiff(a, b, diff) {
	let restoredA = "";
	let restoredB = "";

	for (let i = 0; i < diff.length; i++) {
		const { status, value } = diff[i];

		assert.ok(VALID_STATUSES.has(status), `Неизвестный статус: ${status}`);
		assert.strictEqual(typeof value, "string");
		assert.ok(value.length > 0, "Пустой блок в диффе");

		if (i > 0) {
			assert.notStrictEqual(diff[i - 1].status, status, "Два одинаковых статуса подряд");
		}

		if (status === "added") restoredA += value;
		else if (status === "deleted") restoredB += value;
		else {
			restoredA += value;
			restoredB += value;
		}
	}

	assert.strictEqual(restoredA, a, "Не удалось собрать строку a");
	assert.strictEqual(restoredB, b, "Не удалось собрать строку b");
}

describe("textDiff", () => {
	describe("крайние случаи", () => {
		it("пустые строки", () => {
			assert.deepStrictEqual(textDiff("", ""), []);
			assert.deepStrictEqual(textDiff("", "abc"), [{ status: "deleted", value: "abc" }]);
			assert.deepStrictEqual(textDiff("abc", ""), [{ status: "added", value: "abc" }]);
		});

		it("одиночные символы", () => {
			assert.deepStrictEqual(textDiff("x", "x"), [{ status: "common", value: "x" }]);
			assert.deepStrictEqual(textDiff("x", "y"), [
				{ status: "deleted", value: "y" },
				{ status: "added", value: "x" }
			]);
		});

		it("эмодзи (суррогатные пары не рвутся)", () => {
			assert.deepStrictEqual(textDiff("👍ab", "👍ac"), [
				{ status: "common", value: "👍a" },
				{ status: "deleted", value: "c" },
				{ status: "added", value: "b" }
			]);
		});
	});

	describe("базовые сценарии", () => {
		it("равные и полностью разные строки", () => {
			assert.deepStrictEqual(textDiff("abc", "abc"), [{ status: "common", value: "abc" }]);
			assert.deepStrictEqual(textDiff("abc", "xyz"), [
				{ status: "deleted", value: "xyz" },
				{ status: "added", value: "abc" }
			]);
		});

		it("замена, вставка и удаление в середине", () => {
			assert.deepStrictEqual(textDiff("abcd", "axcd"), [
				{ status: "common", value: "a" },
				{ status: "deleted", value: "x" },
				{ status: "added", value: "b" },
				{ status: "common", value: "cd" }
			]);

			assert.deepStrictEqual(textDiff("acd", "abcd"), [
				{ status: "common", value: "a" },
				{ status: "deleted", value: "b" },
				{ status: "common", value: "cd" }
			]);

			assert.deepStrictEqual(textDiff("abcd", "acd"), [
				{ status: "common", value: "a" },
				{ status: "added", value: "b" },
				{ status: "common", value: "cd" }
			]);
		});

		it("несколько разрывов и выравнивание повторов", () => {
			assert.deepStrictEqual(textDiff("xabx", "yaby"), [
				{ status: "deleted", value: "y" },
				{ status: "added", value: "x" },
				{ status: "common", value: "ab" },
				{ status: "deleted", value: "y" },
				{ status: "added", value: "x" }
			]);

			assert.deepStrictEqual(textDiff("aaaab", "aabaa"), [
				{ status: "added", value: "aa" },
				{ status: "common", value: "aab" },
				{ status: "deleted", value: "aa" }
			]);
		});
	});

	describe("проверка общих свойств (fuzzing)", () => {
		it("все комбинации для бинарного алфавита до длины 6", () => {
			// 2^7 - 1 = 127 строк: от "" до "111111"
			const strings = [""];
			for (let len = 1; len <= 6; len++) {
				for (let mask = 0; mask < (1 << len); mask++) {
					strings.push(mask.toString(2).padStart(len, "0"));
				}
			}

			for (const a of strings) {
				for (const b of strings) {
					assertValidDiff(a, b, textDiff(a, b));
				}
			}
		});

		it("случайные пары строк", () => {
			const chars = "abcаб👍";
			const randomStr = (maxLen) => {
				const len = Math.floor(Math.random() * (maxLen + 1));
				const arr = [...chars]; // корректно разбивает эмодзи
				return Array.from({ length: len }, () => arr[Math.floor(Math.random() * arr.length)]).join("");
			};

			for (let i = 0; i < 500; i++) {
				const a = randomStr(20);
				const b = randomStr(20);
				assertValidDiff(a, b, textDiff(a, b));
			}
		});
	});
});
