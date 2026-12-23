const {check, property, wrapFuncForProps} = require('./check.js');
module.exports = {
	property,
	check,
	wrapFuncForProps,
	arb: require('./arbitrary/index.js'),
	cmp: require('./comparison/comparison.js'),
	consoleRenderer: require('./comparison/console-renderer/console-renderer.js')
}