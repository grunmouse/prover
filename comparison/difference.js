function inferType(value) {
    if (value === null) return 'null';
    if (value === undefined) return 'undefined';
    
    const primitiveType = typeof value;
    if (primitiveType !== 'object' && primitiveType !== 'function') {
        return primitiveType; // 'number', 'string', 'boolean', 'bigint', 'symbol'
    }
    
    // Для объектов и функций берем имя конструктора
    return value.constructor ? value.constructor.name : 'Object';
}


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

}

class SimpleDifference{
	constructor(actual, expected, meta){
		this.actual = actual;
		this.expected = expected;
		this.meta = meta;
	}
	
	get(key){
		return this[key] || this.meta[key];
	}
	
	toViewModel(){
		return {
			title: {type:this.type, value:this.value},
			isLeaf: true
		};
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
	
	toViewModel(){
		return {
			title: {type:this.type},
			idNode: true,
			children: function*(){
				let keys = Reflect.ownKeys(this.struct);
				for(let key of keys){
					yield {key:key, itemType:'named', item: this.struct[key].toVievModel()}
				}
			}
		}
	}
}

class TupleDifference extends BaseStructDifference{
	constructor(fields){
		super(fields, 'array');
	}
	
	toViewModel(){
		return {
			type:'array',
			title: {type:this.type},
			idNode: true,
			children: function*(){
				for(let i=0; i<this.structs.length; ++i){
					yield {index:i, itemType:'indexed', item: this.struct[i].toVievModel()}
				}
			}
		}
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
	
	toViewModel(){
		return {
			title: {type:this.type, value:this.value},
			title$: ''+this.value,
			isLeaf: true
		};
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