const {
	arrayDiff,
	sortedArrayDiff,
	arrayParallelDiff,
	smallArrayDiff,
	
	isIndex,
	notIsIndex,
	arrayStatus,
	sortedDiffMethod
} = require('./array-diff.js');

const {
	setDiff
} = require('./set-diff.js');

const {
	textDiff,
	stringParallelDiff
} = require('./text-diff.js');

const {
	strict,
	ignore,
	approxNumber,
	byFunction
} = require('./cmp-primitives.js');

const CompareStatus = require('./compare-status.js');

/*
support
*/


//Выборка подмножества по ключам
function citeObject(source, keys){
	let result = {};
	for(let key of keys){
		result[key] = source[key];
	}
	return result;
}

function citeMap(source, keys){
	let result = new Map();
	for(let key of keys){
		result.set(key, source.get(key));
	}
	return result;
}

function differenceDictByKeys(a, b, aKey, bKey, doCompare, fromEntries, cite){
	let {added, deleted, common} = setDiff(aKey, bKey);
	
	let status = (added.size === 0) && (deleted.size === 0)

	let cmpCommon = CompareStatus.commonStatus(
		[...common].map((key)=>[key, doCompare(a, b, key)]),
		fromEntries
	);
	
	return new CompareStatus(
		status && +cmpCommon,
		{
			added: cite(a, added),
			deleted: cite(b, deleted),
			common: cmpCommon.difference
		}
	);
}

function propsByKeys(a, b, aKey, bKey, itemCompare){
	return differenceDictByKeys(a, b, aKey, bKey, 
		(a,b, key)=>itemCompare(a[key], b[key]),
		(entries)=>Object.fromEntries(entries),
		citeObject
	);
}

function mapItemsByKeys(a, b, aKey, bKey, itemCompare){
	return differenceDictByKeys(a, b, aKey, bKey, 
		(a,b, key)=>itemCompare(a.get(key), b.get(key)), 
		(entries)=>new Map(entries),
		citeMap
	);
}


function diffStruct(a, b, fields, into){
	return CompareStatus.join(
		fields.map(([key, compare]) => [key, compare(a[key], b[key])]),
		into || {}
	);
}

function ext(extItemCompare){
	return function ext(getExtKeys){
		return function(a, b){
			let extKeysA = getExtKeys(a);
			let extKeysB = getExtKeys(b);
			
			return propsByKeys(a, b, extKeysA, extKeysB, extItemCompare);
		}
	}
}

function tail(start, tailCompare){
	return function(a, b){
		return tailCompare(a.slice(start), b.slice(start));
	}
}


function joinComparator(entries, Into, argtype){
	if(typeof Into === 'string'){
		argtype = Into;
		Into = undefined;
	}
	
	const fun = function(a, b){
		return CompareStatus.join(
			entries.map(([key, comparator]) => [key, comparator(a, b)]),
			!!Into ? new Into() : {}
		);
	};	
	
	fun.argtype = argtype;
	
	return fun;
}

function tuple_array(struct){
	const fields = struct.map((value, i)=>([i, value]));
	let fun = function tuple_array(a, b){
		return diffStruct(a, b, fields, []);
	}
	fun.argtype = "array";

	return fun;
}

/** 
 * Создаёт функцию, получающую для данного объекта все свойства, кроме вошедших в структуру или элементов массива
 * @param struct : Object - структура, ключи которой не перечисляются
 * @param notIndex : Boolean - признак не перечислять числовые индексы в массивоподобных объектах
 */
function extKeysGetter(struct, notIndex){
	let filter;
	if(struct){
		if(notIndex){
			filter = (a)=>{
				const notIndex = notIsIndex(a.length, 0);
				return (key)=>(notIndex(key) && !struct.hasOwnProperty(key));
			};
		}
		else{
			filter = ()=>(key)=>(!struct.hasOwnProperty(key));
		}
		
	}
	else{
		if(notIndex){
			filter = (a)=>(notIsIndex(a.length, 0));
		}
		else{
			filter = ()=>()=>(true);
		}
	}

	let getExtKeys = (a)=>Object.keys(a).filter(filter(a));
	
	return getExtKeys;
}

function extendableComparator(baseKey, baseComparator, methods) {
	
	const entries = [[baseKey, baseComparator]];

	const fun = function (a, b) {
		if (entries.length <= 1) {
			return baseComparator(a, b);
		}
		return CompareStatus.join(
			entries.map(([key, comparator]) => [key, comparator(a, b)]),
			{}
		);
	};

	fun.entries = entries;
	
	fun._killMethods = function(names, referer){
		names.forEach((name)=>{
			if(name === referer){
				fun[name] = function(){throw Error(`Нельзя использовать ${name} повторно!`)};
			}
			else{
				fun[name] = function(){throw Error(`Нельзя использовать ${name} после ${referer}!`)};
			}
		});
	}

	for (const [name, effect] of methods) {
		fun[name] = function (...args) {
			effect(fun, ...args);
			return fun;
		};
	}

	return fun;
}

/*
 /support
*/

/*
comparators
*/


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
	diffMethod = diffMethod || arrayDiff;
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

/*
 Боевые
*/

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
	let fun = extendableComparator('array', cmpArray(itemCompare, diffMethod), methods_struct_ext(true) );
	fun.argtype = "array";
	return fun;
}

function arrayParallel(itemCompare){
	return array(itemCompare, arrayParallelDiff);
}

function sortedArray(itemCompare, itemSorter){
	return array(itemCompare, sortedDiffMethod(itemSorter));
}

function tuple(fields){
	let fun = extendableComparator('tuple', tuple_array(fields),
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
	
	set,
	
	joinComparator
};