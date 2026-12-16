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

module.exports = CompareStatus;