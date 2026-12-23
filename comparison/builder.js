
const CompareStatus = require('./compare-status.js');
const {CombineDifference} = require('./difference.js');

//const {strict} = require('./cmp-primitives.js');
const {trivialCompare} = require('./cmp-basic.js');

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
	CompareStatus.markTrusted(fun);

	return fun;
}

function createComparator(entries, state, availableMethods) {
	const mainComparator = entries[0][1];
    const fun = function(a, b) {
		let fast = trivialCompare(a, b, 'reference');
		if(fast) return fast;
		
        if (entries.length <= 1) {
            return mainComparator(a, b);
        }
		const difference = entries.map(([key, comparator]) => [key, comparator(a, b)]);
		const cmpStatus = structStatus(difference);
		return new CompareStatus(cmpStatus, new CombineDifference(difference, difference[0][1].difference.type));
    };
    
	CompareStatus.markTrusted(fun);
    //fun.entries = entries; // read-only
	fun.argtype = mainComparator.argtype;
    //Object.assign(fun, state); // для обратной совместимости (например, fun._struct)
    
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
		if(typeof key === "symbol") return false;
		key = +key;
		return !isNaN(key) && key<over && key>=min && (!integer || Number.isInteger(key));
	};
}

function notIsIndex(over, min=0, integer=true){
	return (key)=>{
		if(typeof key === "symbol") return true;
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