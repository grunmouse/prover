const {
	findSubstrings,
    filterSubstrings,
	buildDiff
} = require('./common-array-diff.js');

/**
 * Сравнивает массивы, один из которых короткий
 * Если оба массива длинные - возвращает undefined
 */
function smallArrayDiff(a, b, itemCompare){
	if(a.length === 0){
		if(b.length === 0){
			return [{status:'common', value:[]}];
		}
		else{
			return [{status:'deleted', oldIndex:0, value:b.slice(0)}];
		}
	}
	else if(b.length === 0){
		return [{status:'added', newIndex:0, value:a.slice(0)}];
	}
	
	function findOne(longed, one, compare, isInverse){
		/*
			isInverse => actual = one, expect = longed
			!isInverse => actual = longed, expect = one
		*/
		let index=0, len = longed.length, status = isInverse ? 'deleted' : 'added';
		
		for(;index<len;++index){
			let cmp = compare(longed[index], one[0]);
			if(+cmp){
				let prev = longed.slice(0, index);
				let post = longed.slice(index+1);
				let result = [];
				if(prev.length){
					result.push({status, value:prev, foundIndex: 0});
				}
				result.push({status:'common', value:[cmp], foundIndex: index});
				if(post.length){
					result.push({status, value:post, foundIndex: index+1});
				}
				
				result.forEach(chunk=>{
					switch(chunk.status){
						case 'deleted':
							chunk.oldIndex = chunk.foundIndex;
							break;
						case 'added':
							chunk.newIndex = chunk.foundIndex;
							break;
						case 'common':
							if(isInverse){
								chunk.newIndex = 0;
								chunk.oldIndex = chunk.foundIndex;
							}
							else{
								chunk.newIndex = chunk.foundIndex;
								chunk.oldIndex = 0;
							}
							break;
					}
					delete chunk.foundIndex;
				});
				
				return result;
			}
		}
	}
	
	function fullDifference(){
		return [
			{status:'deleted', value:b.slice(0), oldIndex:0},
			{status:'added', value:a.slice(0), newIndex:0}
		];
	}
	
	if(a.length === 1){
		if(b.length === 1){
			let cmp = itemCompare(a[0], b[0]);
			if(+cmp){
				return [{status:'common', value:[cmp], oldIndex:0, newIndex:0}];
			}
			else{
				return fullDifference();
			}
		}
		else{
			let result = findOne(b, a, (b, a)=>(itemCompare(a, b)), true);
			if(!result){
				return fullDifference();
			}
			return result;
		}
	}
	else if(b.length === 1){
		let result = findOne(a, b, (a, b)=>(itemCompare(a, b)), false);
		if(!result){
				return fullDifference();
		}
		return result;
	}	
}

function doSortedArrayDiff(a, b, itemCompare, itemSorter){
	let fast = smallArrayDiff(a, b, itemCompare);
	if(fast){
		return fast;
	}

	let i=0, j=0, m = a.length, n = b.length;
	let diff = [], current;
	function append(status, item, foundIndex){
		if(!current || status !== current.status){
			current = {status, value:[], foundIndex};
			diff.push(current);
		}
		current.value.push(item);
	}
	function append2(status, a, b, newIndex, oldIndex){
		if(!current || status !== current.status){
			current = {status, a:[],b:[], newIndex, oldIndex};
			diff.push(current);
		}
		current.a.push(a);
		current.b.push(b);
	}
	function addTail(source, index, len, status){
		if(index<len){
			let part = source.slice(index)
			if(current && current.status === status){
				current.value = current.value.concat(part);
			}
			else{
				diff.push({status, value:part, foundIndex: index});
			}
		}
	}
	
	//группируем по сортировке
	while(i<m && j<n){
		let order = itemSorter(a[i], b[j]);
		if(order === 0){
			append2('unsorted', a[i], b[j], i, j);
			++i;
			++j;
		}
		else if(order<0){
			append('added', a[i], i);
			++i;
		}
		else if(order>0){
			append('deleted', b[j], j);
			++j
		}
		else{
			throw new TypeError('sortedArrayDiff: itemSorter вернул не число');
		}
	}

	addTail(b, j, n, 'deleted');
	addTail(a, i, m, 'added');
	
	for(let i=diff.length; i--;){
		switch(diff[i].status){
			case 'unsorted':{
				let currentDiff = diff[i];
				let subdiff = arrayDiff(currentDiff.a, currentDiff.b, itemCompare);
				subdiff.forEach((chunk)=>{
					if('oldIndex' in chunk) chunk.oldIndex += currentDiff.oldIndex;
					if('newIndex' in chunk) chunk.newIndex += currentDiff.newIndex;
				});
				diff.splice(i, 1, ...subdiff);
				break;
			}
			case 'deleted':{
				diff[i].oldIndex = diff[i].foundIndex;
				delete diff[i].foundIndex;
				break;
			}
			case 'added':{
				diff[i].newIndex = diff[i].foundIndex;
				delete diff[i].foundIndex;
				break;
			}
		}
	}

	return diff;
}


function arrayDiff(a, b, itemCompare){
	let fast = smallArrayDiff(a, b, itemCompare);
	if(fast){
		return fast;
	}


    const m = a.length, n = b.length;
    const substrings = findSubstrings(m, n, (i, j) => itemCompare(a[i], b[j]), true);
	
	const fixed = filterSubstrings(substrings, m, n);
	
	let diff = buildDiff(a, b, fixed, 
		{
			formatDeleted:(a)=>(a), 
			formatAdded:(a)=>(a), 
			getCommon:(next, a, b)=>(next.source.result.slice(next.i - next.source.i, next.k - next.source.i + 1))
		}
	);
	
	return diff;
	
}

function arrayParallelDiff(a, b, itemCompare){

	if(a.length === 0 && b.length === 0){
		return [{status:'common', value:[]}];		
	}
	let len = Math.min(a.length, b.length);
	
	
	let result = [];
	
	let current;
	for(let i=0; i<len; ++i){
		let cmp = itemCompare(a[i], b[i]);
		if(!current || (current.status==='common') !== (!!+cmp)){
			current = {status: +cmp ? 'common' : 'difference', oldIndex:i, newIndex:i, value : []};
			result.push(current);
		}
		current.value.push(cmp);
	}
	
	if(a.length > len){
		result.push({status:'added', newIndex:len, value: a.slice(len)});
	}
	else if(b.length > len){
		result.push({status:'deleted', oldIndex:len, value: b.slice(len)});
	}	
	
	return result;
}

function sortedArrayDiff(itemSorter){
	return function(a, b, itemCompare){
		return doSortedArrayDiff(a, b, itemCompare, itemSorter);
	}
}

module.exports = {
	arrayDiff,
	sortedArrayDiff,
	arrayParallelDiff,
	smallArrayDiff
};
const CompareStatus = require('./compare-status.js');
const {CombineDifference} = require('./difference.js');

const {strict} = require('./cmp-primitives.js');

const {propsByKeys, structStatus} = require('./utils.js');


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


function extendableComparator(baseKey, baseComparator, methods) {
    const fun = createComparator(
        [[baseKey, baseComparator]],
        {},
        methods
    );
	
	fun.argtype = baseComparator.argtype;
	
	return fun;
}

function createComparator(entries, state, availableMethods) {
    const fun = function(a, b) {
		let pre = strict(a, b);
		if(+pre){
			return pre;
		}
        if (entries.length <= 1) {
            return entries[0][1](a, b);
        }
		const difference = entries.map(([key, comparator]) => [key, comparator(a, b)]);
		const cmpStatus = structStatus(difference);
		return new CompareStatus(cmpStatus, new CombineDifference(difference));
    };
    
    fun.entries = entries; // read-only
    Object.assign(fun, state); // для обратной совместимости (например, fun._struct)
    
    for (const [name, effect] of availableMethods) {
        fun[name] = function(...args) {
			const killedMethods = [];
			const newState = {
				...state, 
				entries:entries.slice(0),
				_killMethods:(names, referer)=>{killedMethods.push(...names)}
			};
            const result = effect(newState, ...args);
            const newEntries = newState.entries;
            
			const referer = name;
            // Фильтруем методы, которые больше недоступны
            const newAvailableMethods = availableMethods.filter(
                ([methodName]) => !killedMethods.includes(methodName)
            )
			.concat(killedMethods.map((killedName)=>([
				killedName,
				function(){
					throw new Error(killedName === referer ? `Нельзя использовать ${killedName} повторно!` : `Нельзя использовать ${killedName} после ${referer}!`)
				}
			])));
            
            return createComparator(newEntries, newState, newAvailableMethods);
        };
    }
    
    return fun;
}

function isIndex(over, min=0, integer=true){
	return (key)=>{
		key = +key;
		return !isNaN(key) && key<over && key>=min && (!integer || Number.isInteger(key));
	};
}

function notIsIndex(over, min=0, integer=true){
	return (key)=>{
		key = +key;
		return isNaN(key) || key>=over || key<min || (integer && !Number.isInteger(key));
	};
}


/** 
 * Создаёт функцию, получающую для данного объекта все свойства, кроме вошедших в структуру или элементов массива
 * @param struct : Object - структура, ключи которой не перечисляются
 * @param notIndex : Boolean - признак не перечислять числовые индексы в массивоподобных объектах
 */
function extKeysGetter(struct, notIndex){
	let filter;
	if(struct){
		let structKeys = new Set(Reflect.ownKeys(struct));
		if(notIndex){
			filter = (a)=>{
				const isNotIndex = notIsIndex(a.length, 0);
				return (key)=>(isNotIndex(key) && !structKeys.has(key));
			};
		}
		else{
			filter = ()=>(key)=>(!structKeys.has(key));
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

	let getExtKeys = (a)=>Reflect.ownKeys(a).filter(filter(a));
	
	return getExtKeys;
}


module.exports = {
	extendableComparator,
	ext,
	tail,
	extKeysGetter
};
const CompareStatus = require('./compare-status.js');

const {
	textDiff,
	stringParallelDiff
} = require('./text-diff.js');

const {setDiff} = require('./set-diff.js');

const {strict} = require('./cmp-primitives.js');

const {
	CombineDifference, 
	ChunkedDifference,
	DictDifference,
	SetDifference,
	StructDifference,
	TupleDifference,
	SimpleDifference
} = require('./difference.js');

const {
	propsByKeys,
	mapItemsByKeys,
	arrayStatus,
	structStatus
} = require('./utils.js');


function text(a, b){
	if(a === b){
		return strict(a, b);
	}
	let diff = textDiff(a, b);
	let status = arrayStatus(diff);
	
	return new CompareStatus(status, new ChunkedDifference(diff, 'string'));
}
text.argtype = "string";


function stringParallel(a, b){
	if(a === b){
		return strict(a, b);
	}
	let diff = stringParallelDiff(a, b);
	let status = arrayStatus(diff);
	
	return new CompareStatus(status, new ChunkedDifference(diff, 'string'));
	
}
stringParallel.argtype = "string";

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
		
		return new CompareStatus(status, new ChunkedDifference(diff));
	}
	fun.argtype = "array";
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
	if (a == null || b == null) return strict(a, b);
	
	const sameConstructor = a.constructor === b.constructor;
	return new CompareStatus(
		sameConstructor,
		new SimpleDifference(
			a.constructor.name || 'Anonymous',
			b.constructor.name || 'Anonymous'
		)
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
const CompareStatus = require('./compare-status.js');
const {SimpleDifference, NoDifference} = require('./difference.js');

function strict(a, b){
	let status = a === b || Number.isNaN(a) && Number.isNaN(b) ;
	let diff = status ? new NoDifference(b) : new SimpleDifference(a, b);
	return new CompareStatus(status, diff);
}
CompareStatus.markTrusted(strict);
strict.argtype = "any";

function ignore(a, b){
	return new CompareStatus(true, new NoDifference(b, 'ignored'));
}
CompareStatus.markTrusted(ignore);
ignore.argtype = "any";

function approxNumber(eps){
	let fun = function approx_number(a, b){
		let status = Math.abs(a-b)<eps;
		let diff = status ? new NoDifference(b, 'number') : new SimpleDifference(a, b, {eps});
		return new CompareStatus(status, diff);
	};
	CompareStatus.markTrusted(fun);
	fun.argtype = "number";
	return fun;
	
}

function byFunction(condition, argtype="any"){
	let fun = function compare(a, b){
		let status = condition(a, b);
		if(typeof status === "undefined"){
			throw new TypeError('byFunction: предикат не вернул значение (забыт return?)');
		}
		let diff = !!status ? new NoDifference(b) : new SimpleDifference(a, b);
		return new CompareStatus(status, diff);
	}
	CompareStatus.markTrusted(fun);
	fun.argtype = argtype;
	
	return fun;
}

module.exports = {
	strict,
	ignore,
	approxNumber,
	byFunction
};/* ===== Общая подсистема 1: поиск всех совпадающих подпоследовательностей ===== */
/**
 * @param {number} m - длина a
 * @param {number} n - длина b
 * @param {function} compareAt - (i, j) => truthy, если a[i] и b[j] "равны"
 * @param {boolean} [onMatch] - собирать результаты сравнения
 */
function findSubstrings(m, n, compareAt, onMatch) {
    let substrings = [];
    let previous = [];
    for (let i = 0; i < m; ++i) {
        let current = [];
        for (let j = 0; j < n; ++j) {
            let match = compareAt(i, j);
            if (+match) {
                let substr = previous[j - 1];
                if (substr) {
                    substr.length++;
                    if (onMatch){
						substr.result.push(match);
					};
                } 
				else {
                    substr = { i, j, length: 1 };
                    if (onMatch){
						substr.result = [match];
					};
                    substrings.push(substr);
                }
                current[j] = substr;
            }
        }
        previous = current;
    }
    return substrings.map((item) => ({
        i: item.i,
        j: item.j,
        length: item.length,
        k: item.i + item.length - 1,
        l: item.j + item.length - 1,
        source: item
    }));
}

/**
 * То же, но диагональным алгоритмом
 */
function findDiagSubstrings(m, n, compareAt, onMatch){
	let substrings = []
	
	/**
	 * d - номер диагонали
	 * d = i - j; 0 <= i < m; 0<= j < n; -n < d < m
	 */
	function diagonal(d){
		//i = d+j; j = i-d
		let i = Math.max(d, 0), len = Math.min(m, d+n);
		
		const localSubstrings = []
		let substr;
		for(; i<len; ++i){
			let j = i-d;
			
			let match = compareAt(i,j);
			if(+match){
                if (substr) {
                    substr.length++;
                    if (onMatch){
						substr.result.push(match);
					};
                } 
				else {
                    substr = { i, j, length: 1 };
                    if (onMatch){
						substr.result = [match];
					};
                    localSubstrings.push(substr);
                }
			}
			else{
				substr = undefined;
			}
		}
		
		return collectSubstrings(localSubstrings)
	}
	
	function collectSubstrings(localSubstrings){
		if(localSubstrings.length === 1){
			let item = localSubstrings[0];
			if(item.length === Math.min(m,n)){
				substrings = localSubstrings;
				return true;
			}
		}
		substrings.push(...localSubstrings);
	}
	
	
	const limit = Math.max(m, n);
	
	if(!diagonal(0)){
		for(let ad = 1; ad<limit; ++ad){
			if(ad<m){
				if(diagonal(ad)) break;
			}
			if(ad<n){
				if(diagonal(-ad)) break;
			}
		}
	}
	
    return substrings.map((item) => ({
        i: item.i,
        j: item.j,
        length: item.length,
        k: item.i + item.length - 1,
        l: item.j + item.length - 1,
        source: item
    }));	
	
}


/* ===== Общая подсистема 2: выбор непересекающихся подпоследовательностей ===== */
function filterSubstrings(substrings, m, n) {
    const sorter = (a, b) => {
        return a.length - b.length ||
            Math.abs(b.i + b.k - m) - Math.abs(a.i + a.k - m) ||
            Math.abs(b.j + b.l - n) - Math.abs(a.j + a.l - n);
    };

    const fixed = [];
    while (substrings.length) {
        substrings.sort(sorter);
        let selected = substrings.pop();
        fixed.push(selected);

        // Удаляем поглощённые
        substrings = substrings.filter((item) => {
            if (item.i < selected.i && item.j < selected.j) return true;
            if (item.k > selected.k && item.l > selected.l) return true;
            return false;
        });

        // Усекаем пересекаемые
        substrings = substrings.filter((item) => {
            if (item.i < selected.i && item.k >= selected.i ||
                item.j < selected.j && item.l >= selected.j) {
                let c = Math.max(item.k - selected.i, item.l - selected.j) + 1;
                item.length -= c;
                item.k -= c;
                item.l -= c;
            }
            if (item.k > selected.k && item.i <= selected.k ||
                item.l > selected.l && item.j <= selected.l) {
                let c = Math.max(selected.k - item.i, selected.l - item.j) + 1;
                item.length -= c;
                item.i += c;
                item.j += c;
            }
            return item.length > 0;
        });
    }

    fixed.sort((a, b) => a.i - b.i);
    fixed[-1] = { k: -1, l: -1, length: 0 };
    fixed.push({ i: m, j: n, length: 0 });
    return fixed;
}

/* ===== Общая подсистема 3: преобразование служебных данных в чанки ===== */
function buildDiff(a, b, fixed, formatters) {
    const diff = [];

    for (let i = 0; i < fixed.length; ++i) {
        let prev = fixed[i - 1];
        let next = fixed[i];

        if (next.j - prev.l > 1) {
			let oldIndex = prev.l + 1;
            let removing = b.slice(oldIndex, next.j);
            diff.push({ status: 'deleted', oldIndex, value: formatters.formatDeleted(removing) });
        }
        if (next.i - prev.k > 1) {
			let newIndex = prev.k + 1;
            let adding = a.slice(newIndex, next.i);
            diff.push({ status: 'added', newIndex, value: formatters.formatAdded(adding) });
        }
        if (next.length > 0) {
			let oldIndex = next.j, newIndex = next.i;
            let matching = formatters.getCommon(next, a, b);
            diff.push({ status: 'common', newIndex, oldIndex, value: matching });
        }
    }

    return diff;
}

module.exports = {

    // новые экспорты для переиспользования в text-diff.js
    findSubstrings:findDiagSubstrings,
	findDiagSubstrings,
    filterSubstrings,
	buildDiff
};function isMapEntries(value) {
    // 1. Это должен быть массив
    if (!Array.isArray(value)) return false;
    
    // 2. Каждый элемент должен быть массивом из 2 элементов [key, value]
    // Пустой массив [] вернёт true, что корректно (new Map([]) работает)
    return value.every(entry => 
        Array.isArray(entry) && entry.length === 2
    );
}

class CompareStatus{
	constructor(status, difference){
		this.status = !!status;
		this.difference = difference;
	}
	
	valueOf(){
		return this.status;
	}
	
	getPath(path){
		if(typeof path === 'string'){
			path = path.split('.');
		}
		else if(!Array.isArray(path)){
			path = [path];
		}
		
		if(path.length === 0){
			return this;
		}

		let diff = this.difference;
		
		
		if(diff == null || !diff.isDifference){
			throw new RangeError('Incorrect path ' + JSON.stringify(path));
		}
		
		let next = diff.get(path[0]);
		
		if(next instanceof CompareStatus){
			return next.getPath(path.slice(1));
		}
		else if(path.length === 1){
			return next;
		}
		else{
			throw new RangeError('Incorrect path ' + JSON.stringify(path));
		}
	}
	
	toViewModel(){
		return this.difference.toViewModel();
	}
}


const trusted = new WeakSet();

function markTrusted(fn) {
	trusted.add(fn);
	return fn;
}

function ensureComparator(fn) {
	if (typeof fn !== 'function') {
		throw new TypeError('Comparator must be a function');
	}
	if (trusted.has(fn)) {
		return fn;
	}

	return markTrusted(function (a, b) {
		const res = fn(a, b);
		if (!(res instanceof CompareStatus)) {
			throw new TypeError('Comparator must return CompareStatus');
		}
		return res;
	});
}

CompareStatus.markTrusted = markTrusted;
CompareStatus.ensureComparator = ensureComparator;

module.exports = CompareStatus;const {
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
} = require('./cmp-basic.js');

const {
	extendableComparator,
	ext,
	tail,
	extKeysGetter
} = require('./builder.js');

function Reflect_map(obj, mapper){
	const akk = {};
	for(let key of Reflect.ownKeys(obj)){
		akk[key] = mapper(obj[key], key);
	}
	return akk;
}

/**
 * Стандартные методы расширения
 */
const methods_struct_ext = (notIndex=false)=> ([
	['struct', (state, fields)=>{
		fields = Reflect_map(fields, CompareStatus.ensureComparator);
		
		state.entries.push(['struct', cmpStruct(fields)]);
		state._struct = fields;
		
		state._killMethods(['struct'], 'struct');
	}],
	['ext', (state, extItemComparator)=>{
		extItemComparator = CompareStatus.ensureComparator(extItemComparator);
	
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
	itemCompare = CompareStatus.ensureComparator(itemCompare);
	
	let fun = extendableComparator('ext', cmpDict(itemCompare), methods_constructor );
	return fun;
}

function struct(fields){
	fields = Reflect_map(fields, CompareStatus.ensureComparator);
	
	let fun = extendableComparator('struct', cmpStruct(fields),
		[
			['ext', (state, extItemComparator)=>{
				extItemComparator = CompareStatus.ensureComparator(extItemComparator);
				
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
	itemCompare = CompareStatus.ensureComparator(itemCompare);
	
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
	fields = fields.map(CompareStatus.ensureComparator);

	let fun = extendableComparator('tuple', cmpTuple(fields),
		[
			['tail', (state, tailCompare)=>{
				tailCompare = CompareStatus.ensureComparator(tailCompare);
				
				state.entries.push(['tail', tail(fields.length, tailCompare)]);
				
				state._killMethods(['tail'], 'tail');
			}],
			...methods_struct_ext(true),
			...methods_constructor
		]
	);
	return fun;
}

const set = extendableComparator('set', cmpSet, methods_struct_ext().concat(methods_constructor));

function map(itemCompare){
	itemCompare = CompareStatus.ensureComparator(itemCompare);
	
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
class CombineDifference extends Map{

}
CombineDifference.prototype.isDifference = true;

class ChunkedDifference extends Array{
	constructor(items, type) {
		super();
		this.push(...items);
		this.type = type;
	}
	
	get(key){
		return this[key];
	}	
	
	static get [Symbol.species]() {
		return Array;
	}
}
ChunkedDifference.prototype.isDifference = true;


class BaseSetDifference{
	constructor(parts, type){
		this.common = parts.common;
		this.added = parts.added;
		this.deleted = parts.deleted;
		this.type = type;
	}
	
	get(key){
		return this[key];
	}
}
BaseSetDifference.prototype.isDifference = true;


class SetDifference extends BaseSetDifference{
	constructor(parts){
		super(parts, 'Set');
	}
}

class DictDifference extends BaseSetDifference{
	constructor(parts){
		super(parts, 'object');
	}
}

class SimpleDifference{
	constructor(actual, expected, meta){
		this.actual = actual;
		this.expected = expected;
		this.meta = meta;
	}
	
	get(key){
		return this[key] || this.meta[key];
	}
	
	toViewModel(){
		return {
			title: {type:this.type, value:this.value},
			isLeaf: true
		};
	}
}

SimpleDifference.prototype.isDifference = true;

class BaseStructDifference{
	constructor(struct, type){
		this.struct = struct;
		this.type = type;
	}
	
	get(key){
		return this.struct[key];
	}
}
BaseStructDifference.prototype.isDifference = true;

class StructDifference extends BaseStructDifference{
	constructor(entries){
		super(Object.fromEntries(entries), 'object');
	}
	
	toViewModel(){
		return {
			title: {type:this.type},
			idNode: true,
			children: function*(){
				let keys = Reflect.ownKeys(this.struct);
				for(let key of keys){
					yield {key:key, itemType:'named', item: this.struct[key].toVievModel()}
				}
			}
		}
	}
}

class TupleDifference extends BaseStructDifference{
	constructor(fields){
		super(fields, 'array');
	}
	
	toViewModel(){
		return {
			type:'array',
			title: {type:this.type},
			idNode: true,
			children: function*(){
				for(let i=0; i<this.structs.length; ++i){
					yield {index:i, itemType:'indexed', item: this.struct[i].toVievModel()}
				}
			}
		}
	}
}

class NoDifference{
	constructor(value, type){
		this.value = value;
		if(type != null){
			this.type = type;
		}
	}
	
	get(key){
		return this[key];
	}
	
	toViewModel(){
		return {
			type:'value',
			title: {type:this.type, value:this.value},
			title$: ''+this.value,
			isLeaf: true
		};
	}
	
}
NoDifference.prototype.isDifference = true;

module.exports = {
	CombineDifference, 
	ChunkedDifference,
	DictDifference,
	SetDifference,
	StructDifference,
	TupleDifference,
	SimpleDifference,
	NoDifference
};
/**
 * @param a : Iterable
 * @param b : Iterable
 */
function setDiff(a, b){
	let common = new Set(), added = new Set(), deleted = new Set(b);
	
	for(let key of a){
		if(deleted.has(key)){
			common.add(key);
			deleted.delete(key);
		}
		else{
			added.add(key);
		}
	}
	
	return {
		added,
		deleted,
		common
	};
}

module.exports = {
	setDiff
};const {
	findSubstrings,
    filterSubstrings,
	buildDiff
} = require('./common-array-diff.js');


function textDiff(a, b){
	//Массивы кодовых точек
	a = [...a];
	b = [...b];

    const m = a.length, n = b.length;
    const substrings = findSubstrings(m, n, (i, j) => (a[i] === b[j]));
	
	const fixed = filterSubstrings(substrings, m, n);
	
	let diff = buildDiff(a, b, fixed, 
		{
			formatDeleted:a=>a.join(''), 
			formatAdded:a=>a.join(''), 
			getCommon:({i, k}, a, b)=>(a.slice(i, k + 1).join(''))
		}
	);
	
	return diff;
}

function stringParallelDiff(a, b){
	a = [...a];
	b = [...b];
	let len = Math.min(a.length, b.length);
	
	let result = [], status = a.length === b.length;
	
	let current;
	
	
	for(let i=0; i<len; ++i){
		let cmp = a[i] === b[i];
		if(!current || (current.status==='common') !== (cmp)){
			if(cmp){
				current = {status: 'common', value : [], oldIndex:i, newIndex:i};
			}
			else{
				current = {status: 'difference', oldIndex:i, newIndex:i, actual:[], expected:[]};
			}
			
			result.push(current);
		}
		if(cmp){
			current.value.push(b[i]);
		}
		else{
			current.actual.push(a[i]);
			current.expected.push(b[i]);
		}
	}
	
	if(a.length > len){
		result.push({status:'added', newIndex:len, value: a.slice(len)});
	}
	else if(b.length > len){
		result.push({status:'deleted', oldIndex:len, value: b.slice(len)});
	}	
	
	result.forEach((item)=>{
		if(item.value){
			item.value = item.value.join('');
		}
		if(item.actual){
			item.actual = item.actual.join('');
		}
		if(item.expected){
			item.expected = item.expected.join('');
		}
	});
	
	return result;
}


module.exports = {
	textDiff,
	stringParallelDiff
};
const mapping = {
	'Array':function(value, doTraverse){
		return value.map(doTraverse);
	},
	'Object':function(value, doTraverse){
		const result = {};
		for(let key in value) if(value.hasOwnProperty(key)){
			result[key] = doTraverse(value[key]);
		}
		return result;
	},
	'Set':function(value, doTraverse){
		const result = new Set();
		for(let item of value){
			result.add(doTraverse(item));
		}
		return result;
	},
	'Map':function(value, doTraverse){
		const result = new Map();
		for(let pair of value){
			result.set(pair[0], doTraverse(pair[1]));
		}
		return result;
	}
};

function class2type(value){
	return value == null ? String(value) : value.constructor.name;
}

function traverse(value){
	const circ = new Map();
	const refs = [];
	
	function doTraverse(value){
		let type = class2type(value);
		let traverser = mapping[type];
		
		let result = {type:type};
		if(traverser){
			if(circ.has(value)){
				let ref = circ.get(value);
				result = {type:'*circular', id:ref.id};
				ref.links.push(result);
			}
			else{
				let ref = {type:'*ref', id:Symbol(), links:[]};
				circ.set(value, ref);
				result.value = traverser(value, doTraverse);
				circ.delete(value);
				if(ref.links.length>0){
					result.ref = ref;
					refs.push(ref);
				}
				
			}
		}
		else{
			result.value = value;
		}
		
		return result;
	}
	
	let result = doTraverse(value);

	refs.forEach((ref, index)=>{
		ref.id = index;
		ref.links.forEach((link)=>{
			link.id = index;
		});
		delete ref.links;
	});

	return result;
}

module.exports = traverse;

const {setDiff} = require('./set-diff.js');

const CompareStatus = require('./compare-status.js');
const {DictDifference} = require('./difference.js');


function structStatus(entries){
	let status = true;
	for(let [key, value] of entries){
		status = status && (+value);
	}

	return status;
}

/**
 * Универсальная функция сравнения по ключам.
 * Возвращает результат, где added, deleted и common — это массивы entries [[key, value], ...]
 */
function differenceDictByKeys(a, b, aKeys, bKeys, itemCompare, getValue, type) {
    let { added, deleted, common } = setDiff(aKeys, bKeys);

    let addedEntries = [...added].map(key => [key, getValue(a, key)]);
    let deletedEntries = [...deleted].map(key => [key, getValue(b, key)]);

    let commonEntries = [...common].map(key => [
        key,
        itemCompare(getValue(a, key), getValue(b, key))
    ]);

    let status = (added.size === 0) && (deleted.size === 0);

    let cmpCommon = structStatus(commonEntries);

    return new CompareStatus(
        status && +cmpCommon,
        new DictDifference({
            added: addedEntries,
            deleted: deletedEntries,
            common: commonEntries
        }, type)
    );
}

function propsByKeys(a, b, aKeys, bKeys, itemCompare) {
    return differenceDictByKeys(
        a, b, aKeys, bKeys, itemCompare, 
        (obj, key) => obj[key]
    );
}

function mapItemsByKeys(a, b, aKeys, bKeys, itemCompare) {
    return differenceDictByKeys(
        a, b, aKeys, bKeys, itemCompare, 
        (map, key) => map.get(key)
    );
}

function arrayStatus(diff){
	return diff && (diff.every(a=>(a.status==='common')));
}


module.exports = {
	propsByKeys,
	mapItemsByKeys,
	arrayStatus,
	structStatus
};