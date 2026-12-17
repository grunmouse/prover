const {
	arrayDiff,
	sortedArrayDiff,
	arrayParallelDiff,
} = require('./array-diff.js');

const {
	strict,
	ignore,
	approxNumber,
	byFunction
} = require('./cmp-primitives.js');

const CompareStatus = require('./compare-status.js');

const {
	text,
	stringParallel,
	cmpStruct,
	cmpDict,
	cmpArray,
	cmpTuple,
	cmpMap,
	cmpSet,
	cmpConstructor
} = require('./base-comparators.js');

const {
	extendableComparator,
	ext,
	tail,
	extKeysGetter
} = require('./builder.js');


/**
 * Стандартные методы расширения
 */
const methods_struct_ext = (notIndex=false)=> ([
	['struct', (state, fields)=>{
		state.entries.push(['struct', cmpStruct(fields)]);
		state._struct = fields;
		
		state._killMethods(['struct'], 'struct');
	}],
	['ext', (state, extItemComparator)=>{
		let getExtKeys = extKeysGetter(state._struct, notIndex);
		
		let extCompatator = ext(extItemComparator)(getExtKeys);
		
		state.entries.push(['ext', extCompatator]);
		
		state._killMethods(['struct', 'ext'], 'ext');
	}]
]);

const methods_constructor = [
	['constructor', (state) => {
        state.entries.push(['constructor', cmpConstructor]);
        state._killMethods(['constructor'], 'constructor');
    }]
];

function object(itemCompare){
	let fun = extendableComparator('ext', cmpDict(itemCompare), methods_constructor );
	return fun;
}

function struct(fields){
	let fun = extendableComparator('struct', cmpStruct(fields),
		[
			['ext', (state, extItemComparator)=>{
				let getExtKeys = extKeysGetter(fields, false);
				
				let extCompatator = ext(extItemComparator)(getExtKeys);
				
				state.entries.push(['ext', extCompatator]);
				
				state._killMethods(['ext'], 'ext');
			}],
			...methods_constructor
		]
	);
	
	return fun;
}

function array(itemCompare, diffMethod){
	let fun = extendableComparator('array', cmpArray(itemCompare, diffMethod || arrayDiff), methods_struct_ext(true).concat(methods_constructor) );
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
			['tail', (state, tailCompare)=>{
				state.entries.push(['tail', tail(fields.length, tailCompare)]);
				
				state._killMethods(['tail'], 'tail');
			}],
			...methods_struct_ext(true),
			...methods_constructor
		]
	);
	fun.argtype = "array";
	return fun;
}

const set = extendableComparator('set', cmpSet, methods_struct_ext().concat(methods_constructor));

function map(itemCompare){
	let fun = extendableComparator('map', cmpMap(itemCompare), methods_struct_ext().concat(methods_constructor));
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