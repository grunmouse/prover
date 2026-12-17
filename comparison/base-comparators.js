
const CompareStatus = require('./compare-status.js');

const {
	propsByKeys,
	mapItemsByKeys,
	arrayStatus,
	structStatus
} = require('./utils.js'); 

const {
	textDiff,
	stringParallelDiff
} = require('./text-diff.js');

const {setDiff} = require('./set-diff.js');

const {strict} = require('./cmp-primitives.js');



function text(a, b){
	if(a === b){
		return strict(a, b);
	}
	let diff = textDiff(a, b);
	let status = arrayStatus(diff);
	
	return new CompareStatus(status, diff);
}
text.argtype = "string";


function stringParallel(a, b){
	if(a === b){
		return strict(a, b);
	}
	let diff = stringParallelDiff(a, b);
	let status = arrayStatus(diff);
	
	return new CompareStatus(status, diff);
	
}
stringParallel.argtype = "string";

function cmpStruct(struct){
	const fields = Object.entries(struct);
	let fun = function(a, b){
		const entries = fields.map(([key, compare]) => [key, compare(a[key], b[key])]);
		const status = structStatus(entries);
	
		return new CompareStatus(status, Object.fromEntries(entries));
	}
	fun.argtype = "object";
	return fun;
}

function cmpDict(itemCompare){
	let fun = function dict_object(a, b){
		let aKey = Object.keys(a), bKey = Object.keys(b);

		return propsByKeys(a, b, aKey, bKey, itemCompare);
	}
	fun.argtype = "object";
	return fun;
}

function cmpArray(itemCompare, diffMethod){
	let fun = function diff_array(a, b){
		let diff = diffMethod(a, b, itemCompare);
		if(typeof diff === 'undefined'){
			throw new TypeError('Не подходящий метод сравнения');
		}
		let status = arrayStatus(diff);
		
		return new CompareStatus(status, diff);
	}
	fun.argtype = "array";
	return fun;
}

function cmpTuple(struct){
	const fields = struct.map((value, i)=>([i, value]));
	let fun = function tuple_array(a, b){
		const diff = struct.map((compare, i)=>(compare(a[i], b[i])));
		
		const status = diff.every(a=>(a.status));
	
		return new CompareStatus(status, diff);		
	}
	fun.argtype = "array";

	return fun;
}



function cmpMap(itemCompare){
	let fun = function(a, b){
		let aKey = a.keys(), bKey = b.keys();
		
		return mapItemsByKeys(a, b, aKey, bKey, itemCompare);
	}
	fun.argtype = "Map";
	return fun;
}

function cmpSet(a, b){
	let diff = setDiff(a, b);
	
	let status = (diff.added.size === 0) && (diff.deleted.size === 0);
	
	return new CompareStatus(status, diff);
}

cmpSet.argtype = "Set";


function cmpConstructor(a, b){
	const sameConstructor = a.constructor === b.constructor;
	return new CompareStatus(
		sameConstructor,
		{
			actual: a.constructor.name || 'Anonymous',
			expected: b.constructor.name || 'Anonymous'
		}
	);
}
cmpConstructor.argtype = 'object';

module.exports = {
	text,
	stringParallel,
	cmpStruct,
	cmpDict,
	cmpArray,
	cmpTuple,
	cmpMap,
	cmpSet,
	cmpConstructor
};