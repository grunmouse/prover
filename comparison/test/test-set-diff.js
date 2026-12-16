'use strict';
const assert = require('assert');

const { setDiff } = require('../set-diff.js');

describe('set-diff.js', () => {
	it('разбиение на added/deleted/common', () => {
		const {added, deleted, common} = setDiff(['a', 'b', 'c'], ['b', 'c', 'd']);
		assert.deepStrictEqual([...common].sort(), ['b', 'c']);
		assert.deepStrictEqual([...added], ['a']);
		assert.deepStrictEqual([...deleted], ['d']);
	});
	it('принимает Set', () => {
		const {added, deleted, common} = setDiff(new Set(['x']), new Set(['y']));
		assert.deepStrictEqual([...added], ['x']);
		assert.deepStrictEqual([...deleted], ['y']);
		assert.strictEqual(common.size, 0);
	});
	it('дубликат в a после первого совпадения уходит в added', () => {
		const {added, common} = setDiff(['x', 'x'], ['x']);
		assert.deepStrictEqual([...common], ['x']);
		assert.deepStrictEqual([...added], ['x']);
	});
	it('пустые итерируемые → всё пусто', () => {
		const {added, deleted, common} = setDiff([], []);
		assert.strictEqual(added.size + deleted.size + common.size, 0);
	});
});
