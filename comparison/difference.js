
class CombineDifference extends Map{

	toViewModel(){
		const me = this;
		return {
			title: {type:this.type},
			idNode: true,
			children: function*(){
				if(me.has('tuple')){
					let tuple = me.get('tuple');
					yield* tuple.toViewModel().children();
					let tailOffset = tuple.difference.struct.length;
					
					if(me.has('tail')){
						let tail = me.get('tail');
						for(let child of tail.toViewModel().children()){
							if(!isNaN(child.newIndex)){
								child.newIndex += tailOffset;
							}
							if(!isNaN(child.oldIndex)){
								child.oldIndex += tailOffset;
							}
							if(!isNaN(child.index)){
								child.index += tailOffset;
							}
							yield child;
						}
					}				
				}
				else if(me.has('array')){
					let array = me.get('array');
					yield* array.toViewModel().children();
				}
				
				for(let partName of ['map', 'set', 'struct', 'ext']){
					if(me.has(partName)){
						let part = me.get(partName);
						yield* part.toViewModel().children();
					}
				}
			}
		}
	}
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
	
	toViewModel(){
		const chunks = Array.from(this);
		if(this.type === 'string'){
			return {
				title: {type:this.type},
				idNode: true,
				children: function*(){
					for(let chunk of chunks){
						let {status, oldIndex, newIndex, value} = chunk;
						yield {status, itemType:"substring", oldIndex, newIndex, item:{type:'value', value}};
					}
				}
			}
		}
		if(this.type === 'array'){
			return {
				title: {type:this.type},
				idNode: true,
				children: function*(){
					for(let chunk of chunks){
						let {status, oldIndex, newIndex, value} = chunk;
						for(let i=0; i<value.length; ++i){
							yield {status, itemType:'indexed', oldIndex, newIndex, item:item.toViewModel()};
						}
					}
				}
			}
		}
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
	toViewModel(){
		const {common, deleted, added} = this;
		return {
			title: {type:this.type},
			idNode: true,
			children: function*(){
				for(let item of common){
					yield {status:'common', itemType:'value', item:{type:'value', isLeaf:true, value:item}};
				}
				for(let item of deleted){
					yield {status:'deleted', itemType:'value', item:{type:'value', isLeaf:true, value:item}};
				}
				for(let item of added){
					yield {status:'added', itemType:'value', item:{type:'value', isLeaf:true, value:item}};
				}
			}
		}
	}	
	
}

class DictDifference extends BaseSetDifference{
	toViewModel(){
		const itemType = this.type === 'Map' ? 'item' : 'named';
		return {
			title: {type:this.type},
			idNode: true,
			children: function*(){
				for(let [key, item] of this.common){
					yield {key, status:'common', itemType, item:item.toViewModel()};
				}
				for(let [key, item] of this.deleted){
					yield {key, status:'deleted', itemType, item:{type:'value', value:item}};
				}
				for(let [key, item] of this.added){
					yield {key, status:'added', itemType, item:{type:'value', value:item}};
				}
			}
		}
	}
}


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
		const struct = this.struct;
		return {
			title: {type:this.type},
			idNode: true,
			children: function*(){
				let keys = Reflect.ownKeys(struct);
				for(let key of keys){
					yield {key:key, itemType:'named', item: struct[key].toVievModel()}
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
		const struct = this.struct;
		return {
			type:'array',
			title: {type:this.type},
			idNode: true,
			children: function*(){
				for(let i=0; i<structs.length; ++i){
					yield {index:i, itemType:'indexed', item: struct[i].toVievModel()}
				}
			}
		}
	}
}

class SimpleDifference{
	constructor(actual, expected, type, meta){
		this.actual = actual;
		this.expected = expected;
		if(typeof type === 'object'){
			meta = type;
			type = undefined;
		}
		if(type != null){
			this.type = type;
		}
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