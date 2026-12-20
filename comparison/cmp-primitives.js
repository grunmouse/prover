
const CompareStatus = require('./compare-status.js');
const {SimpleDifference, NoDifference} = require('./difference.js');

function strict(a, b){
	let status = a === b || Number.isNaN(a) && Number.isNaN(b) ;
	let diff = status ? new NoDifference(b, 'strict') : new SimpleDifference(a, b, 'strict');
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
		let diff = status ? new NoDifference(b, 'approx', {eps}) : new SimpleDifference(a, b, 'approx', {eps});
		return new CompareStatus(status, diff);
	};
	CompareStatus.markTrusted(fun);
	fun.argtype = "number";
	return fun;
	
}

function byFunction(condition, type="custom", argtype="any"){
	let fun = function compare(a, b){
		let status = condition(a, b);
		if(typeof status === "undefined"){
			throw new TypeError('byFunction: предикат не вернул значение (забыт return?)');
		}
		let diff = !!status ? new NoDifference(b, type) : new SimpleDifference(a, b, type);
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
};