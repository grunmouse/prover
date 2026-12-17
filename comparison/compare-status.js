function isMapEntries(value) {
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
	
	static unwrap(cmp){
		if(cmp instanceof this){
			return cmp.difference;
		}
		else{
			throw new TypeError('Argument is not CompareStatus');
		}
	}
	
	getPath(path){
		if(typeof path === 'string'){
			path = path.split('.');
		}
		
		let diff = this.difference;
		
		if(path.length === 0){
			return diff;
		}
		
		if(diff == null){
			throw new RangeError('Incorrect path ' + JSON.stringify(path));
		}
		
		let next, key = path[0];
		if(diff instanceof Map){
			next = diff.get(key);
		}
		else if(isMapEntries(diff)){
			next = diff.find(([k, value])=>(k===key));
			if(next){
				next = next[1];
			}
		}
		else if(typeof diff === 'object'){
			next = diff[key];
		}
		else{
			throw new RangeError('Incorrect path ' + JSON.toString(path));
		}
		
		if(next instanceof CompareStatus){
			return next.getPath(path.slice(1));
		}
		else if(path.length === 1){
			return next;
		}
		else{
			throw new RangeError('Incorrect path ' + JSON.toString(path));
		}
	}
}

function commonStatus(entries, makeJoin){
	let status = true;
	let difference = entries;
	for(let [key, value] of entries){
		status = status && (+value);
	}
	
	if(makeJoin){
		difference = makeJoin(difference);
	}
	
	return new CompareStatus(status, difference);
}

CompareStatus.join = function(entries, into){
	return commonStatus(entries, (pairs)=>{
		let result = into || {};
		for(let [key, difference] of pairs){
			result[key] = difference;
		}
		return result;
	});
};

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

module.exports = CompareStatus;