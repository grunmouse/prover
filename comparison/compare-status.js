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
	
}

function commonStatus(entries, makeJoin){
	let status = true;
	let difference = [];
	for(let [key, value] of entries){
		difference.push([key, CompareStatus.unwrap(value)]);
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

CompareStatus.commonStatus = commonStatus;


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