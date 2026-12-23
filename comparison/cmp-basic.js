
const CompareStatus = require('./compare-status.js');

const {
	textDiff,
	stringParallelDiff
} = require('./text-diff.js');

const {setDiff} = require('./set-diff.js');

const {
	CombineDifference, 
	ChunkedDifference,
	DictDifference,
	SetDifference,
	StructDifference,
	TupleDifference,
	SimpleDifference,
	NoDifference
} = require('./difference.js');

const {
	propsByKeys,
	mapItemsByKeys,
	arrayStatus,
	structStatus
} = require('./utils.js');


/**
 * Служебная функция для использования внутри сложных компараторов
 * Отсекает тривиальные случаи
 */
function trivialCompare(a, b, type){
	if(a === b || Number.isNaN(a) && Number.isNaN(b)){ //Строгое или ссылочное равенство
		return new CompareStatus(true, new NoDifference(b, type));
	}
	if(typeof a !== typeof b){
		return new CompareStatus(false, new SimpleDifference(a, b, type));
	}

	if(typeof a === 'function'){
		return new CompareStatus(false, new SimpleDifference(a, b, type,{reason:'function'}));
	}
	if(typeof a === 'object'){
		if(a === null || b === null){
			return a===b ? new CompareStatus(true, new NoDifference(b, type)) : new CompareStatus(false, new SimpleDifference(a, b, type));
		}
		
		if (a instanceof Date && b instanceof Date) {
			if (a.getTime() !== b.getTime()) {
				return new CompareStatus(false, new SimpleDifference(a, b, type, { reason: 'date_mismatch' }));
			}
			return new CompareStatus(true, new NoDifference(a, type)); // Даты равны
		}

		if (a instanceof RegExp && b instanceof RegExp) {
			if (a.source !== b.source || a.flags !== b.flags) {
				return new CompareStatus(false, new SimpleDifference(a, b, type, { reason: 'regexp_mismatch' }));
			}
			return new CompareStatus(true, new NoDifference(a, type)); // Регулярки равны
		}
	}
}

function text(a, b){
	let fast = trivialCompare(a, b, 'string');
	if(fast) return fast;

	let diff = textDiff(a, b);
	let status = arrayStatus(diff);
	
	return new CompareStatus(status, new ChunkedDifference(diff, 'string'));
}
CompareStatus.markTrusted(text);
text.argtype = "string";
text.returnsChunks = true;

function stringParallel(a, b){
	let fast = trivialCompare(a, b, 'string');
	if(fast) return fast;

	let diff = stringParallelDiff(a, b);
	let status = arrayStatus(diff);
	
	return new CompareStatus(status, new ChunkedDifference(diff, 'string'));
	
}
CompareStatus.markTrusted(stringParallel);
stringParallel.argtype = "string";
stringParallel.returnsChunks = true;

function cmpStruct(struct){
	const fields = Reflect.ownKeys(struct).map((key)=>([key, struct[key]]));
	let fun = function(a, b){
		const entries = fields.map(([key, compare]) => [key, compare(a[key], b[key])]);
		const status = structStatus(entries);
	
		return new CompareStatus(status, new StructDifference(entries));
	}
	fun.argtype = "object";
	return fun;
}

function cmpDict(itemCompare){
	let fun = function dict_object(a, b){
		let aKey = Reflect.ownKeys(a), bKey = Reflect.ownKeys(b);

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
		
		return new CompareStatus(status, new ChunkedDifference(diff, 'array'));
	}
	fun.argtype = "array";
	fun.returnsChunks = true;
	return fun;
}

function cmpTuple(struct){
	let fun = function tuple_array(a, b){
		const diff = struct.map((compare, i)=>(compare(a[i], b[i])));
		
		const status = diff.every(a=>(a.status));
	
		return new CompareStatus(status, new TupleDifference(diff));		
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
	
	return new CompareStatus(status, new SetDifference(diff));
}

cmpSet.argtype = "Set";


function cmpConstructor(a, b){
	const getCtor = (a)=>(a == null ? null : a.constructor);
	const ctorName = (ctor)=>(ctor == null ? 'null' : (ctor.name || 'Anonymous'));

	const ctorA = getCtor(a), ctorB = getCtor(b);
	const sameConstructor = ctorA === ctorB;
	let diff = sameConstructor ? 
		new NoDifference(ctorName(ctorB), 'constructor') 
		: 
		new SimpleDifference(ctorName(ctorA), ctorName(ctorB), 'constructor');

	return new CompareStatus(sameConstructor, diff);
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
	cmpConstructor,
	trivialCompare
};