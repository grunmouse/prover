const cmp = require('./comparison.js');


module.exports = {
	...cmp,
	CompareStatus: require('./compare-status.js'),
	difference: require('./difference.js')
}