

const BooleanArb = require('./boolean.js');
const bool = new BooleanArb();

const cnst = require('./constants.js');

const elements = require('./elements.js');

const inf = elements([-Infinity, Infinity]);

const falsy = elements([false, 0, NaN, '', null, undefined]);

module.exports = {
	bool,
	cnst,
	constants:cnst,
	'const':cnst,
	falsy,
	elements:require('./elements.js'),
	...require('./integer.js'),
	...require('./bigint.js'),
	...require('./float64.js'),
	inf,
	infty: inf
};