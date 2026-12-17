
const CompareStatus = require('./compare-status.js');


const {propsByKeys} = require('./utils.js');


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
    return createComparator(
        [[baseKey, baseComparator]],
        {},
        methods
    );
}

function createComparator(entries, state, availableMethods, killedMethods) {
    const fun = function(a, b) {
        if (entries.length <= 1) {
            return entries[0][1](a, b);
        }
        return CompareStatus.join(
            entries.map(([key, comparator]) => [key, comparator(a, b)]),
            {}
        );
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


module.exports = {
	extendableComparator,
	ext,
	tail
};