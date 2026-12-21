const { struct, array, strict, approxNumber } = require('../comparison.js');
const { print } = require('./console-renderer.js');

const {cases} = require('./render-examples.js');

const cmp = struct({
    name: strict,
    age: strict,
    scores: array(approxNumber(0.1)),
});

const a = { name: 'Alice', age: 30, scores: [1.0, 2.0, 3.0] };
const b = { name: 'Bob',   age: 30, scores: [1.05, 4.0, 3.0] };
cases.push({a, b, cmp, group:'me', id:'alice+bob'});

function showCase(item, i){
	let {a, b, cmp} = item;
	
	let result = cmp(a,b);
	console.log();
	console.log(i +') ' + item.group + ' / ' + item.id);
	print(result.toViewModel());
}

cases.forEach(showCase);

//showCase(cases[73]);