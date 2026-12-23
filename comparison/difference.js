function valueModel(value){
	return {
			title: {type:'value', value:value},
			isLeaf: true
		};
}

function differenceModel(actual, expected){
	return {
			title: {type:'strict', actual, expected},
			isLeaf: true
		};
}

class CombineDifference extends Map{

	constructor(iterable, type){
		super(iterable);
		this.type = type;
	}

	toViewModel(){
		const me = this;
		let title = {type:this.type};
		if(me.has('constructor')){
			let ctor = me.get('constructor');
			title = {...ctor.toViewModel().title};
		}
		
		return {
			title: title,
			isNode: true,
			children: function*(){
				if(me.has('tuple')){
					let tuple = me.get('tuple');
					yield* tuple.toViewModel().children();
					let tailOffset = tuple.difference.struct.length;
					
					if(me.has('tail')){
						let tail = me.get('tail');
						let tailVM = tail.toViewModel();
						if(tailVM.isNode){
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
				isNode: true,
				children: function*(){
					for(let chunk of chunks){
						let {status, oldIndex, newIndex} = chunk;
						if(status === 'difference'){
							let {actual, expected} = chunk;
							yield {status, itemType:"substring", oldIndex, newIndex, item:differenceModel(actual, expected)};
						}
						else{
							let {value} = chunk;
							yield {status, itemType:"substring", oldIndex, newIndex, item:valueModel(value)};
						}
					}
				}
			}
		}
		if(this.type === 'array'){
			return {
				title: {type:this.type},
				isNode: true,
				children: function*(){
					for(let chunk of chunks){
						let {status, oldIndex, newIndex, value} = chunk;
						if(status === 'deleted'){
							for(let i=0; i<value.length; ++i){
								yield {status, itemType:'indexed', oldIndex:oldIndex+i, item:valueModel(value[i])};
							}
						}
						else if(status === 'added'){
							for(let i=0; i<value.length; ++i){
								yield {status, itemType:'indexed', newIndex:newIndex+i, item:valueModel(value[i])};
							}
						}
						else{
							for(let i=0; i<value.length; ++i){
								yield {status, itemType:'indexed', oldIndex:oldIndex+i, newIndex:newIndex+i, item:value[i].toViewModel()};
							}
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
			isNode: true,
			children: function*(){
				for(let item of common){
					yield {status:'common', itemType:'value', item:valueModel(item)};
				}
				for(let item of deleted){
					yield {status:'deleted', itemType:'value', item:valueModel(item)};
				}
				for(let item of added){
					yield {status:'added', itemType:'value', item:valueModel(item)};
				}
			}
		}
	}	
	
}

class DictDifference extends BaseSetDifference{
	toViewModel(){
		const itemType = this.type === 'Map' ? 'item' : 'named';
		const {common, deleted, added} = this;
		return {
			title: {type:this.type},
			isNode: true,
			children: function*(){
				for(let [key, item] of common){
					yield {key, status:'common', itemType, item:item.toViewModel()};
				}
				for(let [key, item] of deleted){
					yield {key, status:'deleted', itemType, item:valueModel(item)};
				}
				for(let [key, item] of added){
					yield {key, status:'added', itemType, item:valueModel(item)};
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
			isNode: true,
			children: function*(){
				let keys = Reflect.ownKeys(struct);
				for(let key of keys){
					yield {status: 'fixed', key:key, itemType:'named', item: struct[key].toViewModel()}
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
			isNode: true,
			children: function*(){
				for(let i=0; i<struct.length; ++i){
					yield {status: 'fixed', index:i, itemType:'indexed', item: struct[i].toViewModel()}
				}
			}
		}
	}
}

class BasePrimitiveDifference {
	constructor(type, meta){
		if(typeof type === 'object'){
			meta = type;
			type = undefined;
		}
		if(type != null){
			this.type = type;
		}
		this.meta = meta || {};
	}

	get(key){
		return this[key] || this.meta[key];
	}

}

class SimpleDifference extends BasePrimitiveDifference{
	constructor(actual, expected, type, meta){
		super(type, meta);
		this.actual = actual;
		this.expected = expected;
	}
	
	toViewModel(){
		let {actual, expected, type, meta} = this;
		return {
			title: {type:this.type, actual, expected},
			isLeaf: true
		};
	}
}
SimpleDifference.prototype.isDifference = true;


class NoDifference extends BasePrimitiveDifference{
	constructor(value, type, meta){
		super(type, meta);
		this.value = value;
	}
	
	toViewModel(){
		return {
			title: {type:this.type, value:this.value},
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