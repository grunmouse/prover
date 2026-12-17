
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
	
	const entries = [[baseKey, baseComparator]];

	const fun = function (a, b) {
		if (entries.length <= 1) {
			return baseComparator(a, b);
		}
		return CompareStatus.join(
			entries.map(([key, comparator]) => [key, comparator(a, b)]),
			{}
		);
	};

	fun.entries = entries;
	
	fun._killMethods = function(names, referer){
		names.forEach((name)=>{
			if(name === referer){
				fun[name] = function(){throw Error(`Нельзя использовать ${name} повторно!`)};
			}
			else{
				fun[name] = function(){throw Error(`Нельзя использовать ${name} после ${referer}!`)};
			}
		});
	}

	for (const [name, effect] of methods) {
		fun[name] = function (...args) {
			effect(fun, ...args);
			return fun;
		};
	}

	return fun;
}




module.exports = {
	extendableComparator,
	ext,
	tail
};