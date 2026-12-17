
const CompareStatus = require('./compare-status.js');

const {
	//propsByKeys,
	mapItemsByKeys,
	diffStruct,
	arrayStatus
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
		return diffStruct(a, b, fields, {});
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
		return diffStruct(a, b, fields, []);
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


module.exports = {
	text,
	stringParallel,
	cmpStruct,
	cmpArray,
	cmpTuple,
	cmpMap,
	cmpSet
};