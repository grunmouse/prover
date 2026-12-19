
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
		Object.assign(this, meta);
	}
	
	get(key){
		return this[key];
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
}

class TupleDifference extends BaseStructDifference{
	constructor(fields){
		super(fields, 'array');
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