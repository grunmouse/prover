

const {setDiff} = require('./set-diff.js');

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

	let entries = [...common].map((key)=>[key, doCompare(a, b, key)]);
	
	let statusCommon = entries.every(([key, cmp])=>(!!+cmp));
	
	let cmpCommon = CompareStatus.commonStatus(entries, fromEntries);
	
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

function arrayStatus(diff){
	return diff && (diff.length === 0 || diff.length === 1 && diff[0].status === 'common');
}


module.exports = {
	//citeObject,
	//citeMap,
	//differenceDictByKeys,
	propsByKeys,
	mapItemsByKeys,
	diffStruct,
	isIndex,
	notIsIndex,
	arrayStatus,
	extKeysGetter
};