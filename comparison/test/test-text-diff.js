"use strict";

const assert = require("assert");
const { textDiff } = require("../text-diff.js");

const VALID_STATUSES = new Set(["common", "added", "deleted"]);

const indexes = (newIndex, oldIndex)=>({oldIndex, newIndex});

// Проверяет базовые правила любого валидного диффа
function assertValidDiff(a, b, diff) {
	let restoredA = "";
	let restoredB = "";

	for (let i = 0; i < diff.length; i++) {
		const { status, value } = diff[i];

		assert.ok(VALID_STATUSES.has(status), `Неизвестный статус: ${status}`);
		assert.strictEqual(typeof value, "string");
		assert.ok(status=== 'common' || value.length > 0, "Пустой блок в диффе");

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
			assert.deepStrictEqual(textDiff("", ""), [{status:'common', value: ""}]);
			assert.deepStrictEqual(textDiff("", "abc"), [{ status: "deleted", oldIndex:0, value: "abc" }]);
			assert.deepStrictEqual(textDiff("abc", ""), [{ status: "added", newIndex:0, value: "abc" }]);
		});

		it("одиночные символы", () => {
			assert.deepStrictEqual(textDiff("x", "x"), [{ status: "common", ...indexes(0,0), value: "x" }]);
			assert.deepStrictEqual(textDiff("x", "y"), [
				{ status: "deleted", oldIndex:0, value: "y" },
				{ status: "added", newIndex:0, value: "x" }
			]);
		});

		it("эмодзи (суррогатные пары не рвутся)", () => {
			assert.deepStrictEqual(textDiff("👍ab", "👍ac"), [
				{ status: "common", ...indexes(0,0), value: "👍a" },
				{ status: "deleted", oldIndex:2, value: "c" },
				{ status: "added", newIndex:2, value: "b" }
			]);
		});
	});

	describe("базовые сценарии", () => {
		it("равные и полностью разные строки", () => {
			assert.deepStrictEqual(textDiff("abc", "abc"), [{ status: "common", ...indexes(0,0), value: "abc" }]);
			assert.deepStrictEqual(textDiff("abc", "xyz"), [
				{ status: "deleted", oldIndex:0, value: "xyz" },
				{ status: "added", newIndex:0, value: "abc" }
			]);
		});

		it("замена, вставка и удаление в середине", () => {
			assert.deepStrictEqual(textDiff("abcd", "axcd"), [
				{ status: "common", ...indexes(0,0), value: "a" },
				{ status: "deleted", oldIndex:1, value: "x" },
				{ status: "added", newIndex:1, value: "b" },
				{ status: "common", ...indexes(2,2), value: "cd" }
			]);

			assert.deepStrictEqual(textDiff("acd", "abcd"), [
				{ status: "common", ...indexes(0,0), value: "a" },
				{ status: "deleted", oldIndex:1, value: "b" },
				{ status: "common", ...indexes(1,2), value: "cd" }
			]);

			assert.deepStrictEqual(textDiff("abcd", "acd"), [
				{ status: "common", ...indexes(0,0), value: "a" },
				{ status: "added", newIndex: 1, value: "b" },
				{ status: "common", ...indexes(2,1), value: "cd" }
			]);
		});

		it("несколько разрывов и выравнивание повторов", () => {
			assert.deepStrictEqual(textDiff("xabx", "yaby"), [
				{ status: "deleted", oldIndex:0, value: "y" },
				{ status: "added", newIndex:0, value: "x" },
				{ status: "common", ...indexes(1,1), value: "ab" },
				{ status: "deleted", oldIndex:3, value: "y" },
				{ status: "added", newIndex:3, value: "x" }
			]);

			assert.deepStrictEqual(textDiff("aaaab", "aabaa"), [
				{ status: "added", newIndex:0, value: "aa" },
				{ status: "common", ...indexes(2,0), value: "aab" },
				{ status: "deleted", oldIndex:3, value: "aa" }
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
