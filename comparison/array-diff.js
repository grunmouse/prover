const {
	findSubstrings,
    filterSubstrings,
	buildDiff
} = require('./common-array-diff.js');

/**
 * Сравнивает массивы, один из которых короткий
 * Если оба массива длинные - возвращает undefined
 */
function smallArrayDiff(a, b, itemCompare){
	if(a.length === 0){
		if(b.length === 0){
			return [{status:'common', value:[]}];
		}
		else{
			return [{status:'deleted', oldIndex:0, value:b.slice(0)}];
		}
	}
	else if(b.length === 0){
		return [{status:'added', newIndex:0, value:a.slice(0)}];
	}
	
	function findOne(longed, one, compare, isInverse){
		/*
			isInverse => actual = one, expect = longed
			!isInverse => actual = longed, expect = one
		*/
		let index=0, len = longed.length, status = isInverse ? 'deleted' : 'added';
		
		for(;index<len;++index){
			let cmp = compare(longed[index], one[0]);
			if(+cmp){
				let prev = longed.slice(0, index);
				let post = longed.slice(index+1);
				let result = [];
				if(prev.length){
					result.push({status, value:prev, foundIndex: 0});
				}
				result.push({status:'common', value:[cmp], foundIndex: index});
				if(post.length){
					result.push({status, value:post, foundIndex: index+1});
				}
				
				result.forEach(chunk=>{
					switch(chunk.status){
						case 'deleted':
							chunk.oldIndex = chunk.foundIndex;
							break;
						case 'added':
							chunk.newIndex = chunk.foundIndex;
							break;
						case 'common':
							if(isInverse){
								chunk.newIndex = 0;
								chunk.oldIndex = chunk.foundIndex;
							}
							else{
								chunk.newIndex = chunk.foundIndex;
								chunk.oldIndex = 0;
							}
							break;
					}
					delete chunk.foundIndex;
				});
				
				return result;
			}
		}
	}
	
	function fullDifference(){
		return [
			{status:'deleted', value:b.slice(0), oldIndex:0},
			{status:'added', value:a.slice(0), newIndex:0}
		];
	}
	
	if(a.length === 1){
		if(b.length === 1){
			let cmp = itemCompare(a[0], b[0]);
			if(+cmp){
				return [{status:'common', value:[cmp], oldIndex:0, newIndex:0}];
			}
			else{
				return fullDifference();
			}
		}
		else{
			let result = findOne(b, a, (b, a)=>(itemCompare(a, b)), true);
			if(!result){
				return fullDifference();
			}
			return result;
		}
	}
	else if(b.length === 1){
		let result = findOne(a, b, (a, b)=>(itemCompare(a, b)), false);
		if(!result){
				return fullDifference();
		}
		return result;
	}	
}

function doSortedArrayDiff(a, b, itemCompare, itemSorter){
	let fast = smallArrayDiff(a, b, itemCompare);
	if(fast){
		return fast;
	}

	let i=0, j=0, m = a.length, n = b.length;
	let diff = [], current;
	function append(status, item, foundIndex){
		if(!current || status !== current.status){
			current = {status, value:[], foundIndex};
			diff.push(current);
		}
		current.value.push(item);
	}
	function append2(status, a, b, newIndex, oldIndex){
		if(!current || status !== current.status){
			current = {status, a:[],b:[], newIndex, oldIndex};
			diff.push(current);
		}
		current.a.push(a);
		current.b.push(b);
	}
	function addTail(source, index, len, status){
		if(index<len){
			let part = source.slice(index)
			if(current && current.status === status){
				current.value = current.value.concat(part);
			}
			else{
				diff.push({status, value:part, foundIndex: index});
			}
		}
	}
	
	//группируем по сортировке
	while(i<m && j<n){
		let order = itemSorter(a[i], b[j]);
		if(order === 0){
			append2('unsorted', a[i], b[j], i, j);
			++i;
			++j;
		}
		else if(order<0){
			append('added', a[i], i);
			++i;
		}
		else if(order>0){
			append('deleted', b[j], j);
			++j
		}
		else{
			throw new TypeError('sortedArrayDiff: itemSorter вернул не число');
		}
	}

	addTail(b, j, n, 'deleted');
	addTail(a, i, m, 'added');
	
	for(let i=diff.length; i--;){
		switch(diff[i].status){
			case 'unsorted':{
				let currentDiff = diff[i];
				let subdiff = arrayDiff(currentDiff.a, currentDiff.b, itemCompare);
				subdiff.forEach((chunk)=>{
					if('oldIndex' in chunk) chunk.oldIndex += currentDiff.oldIndex;
					if('newIndex' in chunk) chunk.newIndex += currentDiff.newIndex;
				});
				diff.splice(i, 1, ...subdiff);
				break;
			}
			case 'deleted':{
				diff[i].oldIndex = diff[i].foundIndex;
				delete diff[i].foundIndex;
				break;
			}
			case 'added':{
				diff[i].newIndex = diff[i].foundIndex;
				delete diff[i].foundIndex;
				break;
			}
		}
	}

	return diff;
}


function arrayDiff(a, b, itemCompare){
	let fast = smallArrayDiff(a, b, itemCompare);
	if(fast){
		return fast;
	}


    const m = a.length, n = b.length;
    const substrings = findSubstrings(m, n, (i, j) => itemCompare(a[i], b[j]), true);
	
	const fixed = filterSubstrings(substrings, m, n);
	
	let diff = buildDiff(a, b, fixed, 
		{
			formatDeleted:(a)=>(a), 
			formatAdded:(a)=>(a), 
			getCommon:(next, a, b)=>(next.source.result.slice(next.i - next.source.i, next.k - next.source.i + 1))
		}
	);
	
	return diff;
	
}

function arrayParallelDiff(a, b, itemCompare){

	if(a.length === 0 && b.length === 0){
		return [{status:'common', value:[]}];		
	}
	let len = Math.min(a.length, b.length);
	
	
	let result = [];
	
	let current;
	for(let i=0; i<len; ++i){
		let cmp = itemCompare(a[i], b[i]);
		if(!current || (current.status==='common') !== (!!+cmp)){
			current = {status: +cmp ? 'common' : 'difference', oldIndex:i, newIndex:i, value : []};
			result.push(current);
		}
		current.value.push(cmp);
	}
	
	if(a.length > len){
		result.push({status:'added', newIndex:len, value: a.slice(len)});
	}
	else if(b.length > len){
		result.push({status:'deleted', oldIndex:len, value: b.slice(len)});
	}	
	
	return result;
}

function sortedArrayDiff(itemSorter){
	return function(a, b, itemCompare){
		return doSortedArrayDiff(a, b, itemCompare, itemSorter);
	}
}

module.exports = {
	arrayDiff,
	sortedArrayDiff,
	arrayParallelDiff,
	smallArrayDiff
};