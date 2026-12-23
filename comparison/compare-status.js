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
	
	const fun = function (a, b) {
		const res = fn(a, b);
		if (!(res instanceof CompareStatus)) {
			throw new TypeError('Comparator must return CompareStatus');
		}
		return res;
	};
	
	fun.argtype = fn.argtype;

	return markTrusted(fun);
}

CompareStatus.markTrusted = markTrusted;
CompareStatus.ensureComparator = ensureComparator;

module.exports = CompareStatus;