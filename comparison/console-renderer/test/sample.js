const { struct, array, strict, approxNumber } = require('../../comparison.js');
const { print } = require('../console-renderer.js');

const cases = [
	//require('./render-examples.js'),
	//require('./render-examples-2.js'),
	//require('./render-cycles.js'),
	//require('./samples-3.js'),
	require('./render-bugs-examples.js'),
	require('./min-sample.js')
].map(a=>(a.cases)).flat();


function showCase(item, i){
	let {a, b, cmp} = item;
	
	let result = cmp(a,b);
	console.log();
	console.log(i +') ' + item.group + ' / ' + item.id);
	print(result.toViewModel());
}

cases.forEach(showCase);

//showCase(cases[5]);