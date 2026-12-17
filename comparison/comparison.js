const {
	arrayDiff,
	sortedArrayDiff,
	arrayParallelDiff,
	//smallArrayDiff,
	
	// isIndex,
	// notIsIndex,
	// arrayStatus,
	//sortedDiffMethod
} = require('./array-diff.js');

/* const {
	setDiff
} = require('./set-diff.js');
 */
/* const {
	textDiff,
	stringParallelDiff
} = require('./text-diff.js');
 */
const {
	strict,
	ignore,
	approxNumber,
	byFunction
} = require('./cmp-primitives.js');

const CompareStatus = require('./compare-status.js');


const {
	// citeObject,
	// citeMap,
	// differenceDictByKeys,
	propsByKeys,
	// mapItemsByKeys,
	//diffStruct,
	extKeysGetter
} = require('./utils.js');

const {
	text,
	stringParallel,
	cmpStruct,
	cmpArray,
	cmpTuple,
	cmpMap,
	cmpSet
} = require('./base-comparators.js');

const {
	extendableComparator,
	ext,
	tail
} = require('./builder.js');


/**
 * Стандартные методы расширения
 */
const methods_struct_ext = (notIndex=false)=> ([
	['struct', (fun, fields)=>{
		fun.entries.push(['struct', cmpStruct(fields)]);
		fun._struct = fields;
		
		fun._killMethods(['struct'], 'struct');
	}],
	['ext', (fun, extItemComparator)=>{
		let getExtKeys = extKeysGetter(fun._struct, notIndex);
		
		let extCompatator = ext(extItemComparator)(getExtKeys);
		
		fun.entries.push(['ext', extCompatator]);
		
		fun._killMethods(['struct', 'ext'], 'ext');
	}]
]);

/**
 * объект-словарь
 */
function object(itemCompare){
	let fun = function dict_object(a, b){
		let aKey = Object.keys(a), bKey = Object.keys(b);

		return propsByKeys(a, b, aKey, bKey, itemCompare);
	}
	fun.argtype = "object";
	return fun;
}

function struct(fields){
	let fun = extendableComparator('struct', cmpStruct(fields),
		[
			['ext', (fun, extItemComparator)=>{
				let getExtKeys = extKeysGetter(fields, false);
				
				let extCompatator = ext(extItemComparator)(getExtKeys);
				
				fun.entries.push(['ext', extCompatator]);
				
				fun._killMethods(['ext'], 'ext');
			}]
		]
	);
	
	fun.argtype = "object";
	return fun;
}

function array(itemCompare, diffMethod){
	let fun = extendableComparator('array', cmpArray(itemCompare, diffMethod || arrayDiff), methods_struct_ext(true) );
	fun.argtype = "array";
	return fun;
}

function arrayParallel(itemCompare){
	return array(itemCompare, arrayParallelDiff);
}

function sortedArray(itemCompare, itemSorter){
	return array(itemCompare, sortedArrayDiff(itemSorter));
}

function tuple(fields){
	let fun = extendableComparator('tuple', cmpTuple(fields),
		[
			['tail', (fun, tailCompare)=>{
				fun.entries.push(['tail', tail(fields.length, tailCompare)]);
				
				fun._killMethods(['tail'], 'tail');
			}],
			...methods_struct_ext(true)
		]
	);
	fun.argtype = "array";
	return fun;
}

const set = extendableComparator('set', cmpSet, methods_struct_ext());
set.argtype = "Set";

function map(itemCompare){
	let fun = extendableComparator('map', cmpMap(itemCompare), methods_struct_ext());
	fun.argtype = "Map";
	return fun;
}

module.exports = {
	strict,
	ignore,
	
	approxNumber,
	byFunction,
	
	arrayDiff,
	sortedArrayDiff,
	arrayParallelDiff,

	text,
	stringParallel,
	
	array,
	arrayParallel,
	sortedArray,
	tuple,

	
	object,
	struct,
	
	map,
	
	set
};