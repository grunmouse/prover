
class CombineDifference extends Map{
}

class ChunkedDifference extends Array{
	constructor(items, type) {
		super();
		this.push(...items);
		this.type = type;
	}
}

class DictDifference{
	constructor(parts, type){
		this.common = parts.common;
		this.added = parts.added;
		this.deleted = parts.deleted;
		this.type = type;
	}
}

