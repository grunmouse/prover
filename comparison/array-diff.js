const {
	findSubstrings,
    filterSubstrings,
	buildArrayChunks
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
			return [{status:'deleted', value:b.slice(0)}];
		}
	}
	else if(b.length === 0){
		return [{status:'added', value:a.slice(0)}];
	}
	
	function findOne(longed, one, compare, status){
		let index=0, len = longed.length;
		
		for(;index<len;++index){
			let cmp = compare(longed[index], one[0]);
			if(+cmp){
				let prev = longed.slice(0, index);
				let post = longed.slice(index+1);
				let result = [];
				if(prev.length){
					result.push({status, value:prev});
				}
				result.push({status:'common', value:[cmp]});
				if(post.length){
					result.push({status, value:post});
				}
				
				return result;
			}
		}
	}
	
	if(a.length === 1){
		if(b.length === 1){
			let cmp = itemCompare(a[0], b[0]);
			if(+cmp){
				return [{status:'common', value:[cmp]}];
			}
			else{
				return [
					{status:'deleted', value:b.slice(0)},
					{status:'added', value:a.slice(0)}
				];
			}
		}
		else{
			let result = findOne(b, a, (b, a)=>(itemCompare(a, b)), 'deleted');
			if(!result){
				result = [
					{status:'deleted', value:b.slice(0)},
					{status:'added', value:a.slice(0)}
				];
			}
			return result;
		}
	}
	else if(b.length === 1){
		let result = findOne(a, b, (a, b)=>(itemCompare(a, b)), 'added');
		if(!result){
			result = [
				{status:'deleted', value:b.slice(0)},
				{status:'added', value:a.slice(0)}
			];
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
	function append(status, item){
		if(!current || status !== current.status){
			current = {status, value:[]};
			diff.push(current);
		}
		current.value.push(item);
	}
	function append2(status, a, b){
		if(!current || status !== current.status){
			current = {status, a:[],b:[]};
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
				diff.push({status, value:part});
			}
		}
	}
	
	//группируем по сортировке
	while(i<m && j<n){
		let order = itemSorter(a[i], b[j]);
		if(order === 0){
			append2('unsorted', a[i], b[j]);
			++i;
			++j;
		}
		else if(order<0){
			append('added', a[i]);
			++i;
		}
		else if(order>0){
			append('deleted', b[j]);
			++j
		}
		else{
			throw new TypeError('sortedArrayDiff: itemSorter вернул не число');
		}
	}

	addTail(b, j, n, 'deleted');
	addTail(a, i, m, 'added');
	
	for(let i=diff.length; i--;){
		if(diff[i].status==='unsorted'){
			let subdiff = arrayDiff(diff[i].a, diff[i].b, itemCompare);
			diff.splice(i, 1, ...subdiff);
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
	
	
	let diff = [];
	
	for(let i=0; i<fixed.length; ++i){
		let prev = fixed[i-1];
		let next = fixed[i];
		if(next.j-prev.l>1){
			let removing = b.slice(prev.l+1, next.j);
			diff.push({status:'deleted', value:removing});
		}
		if(next.i-prev.k>1){
			let adding = a.slice(prev.k+1, next.i);
			diff.push({status:'added', value:adding});
		}
		if(next.length>0){
			let matching = next.source.result.slice(next.i - next.source.i, next.k - next.source.i + 1);
			diff.push({status:'common', value:matching});
		}
	}
	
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
			current = {status: +cmp ? 'common' : 'difference', value : []};
			result.push(current);
		}
		current.value.push(cmp);
	}
	
	if(a.length > len){
		result.push({status:'added', value: a.slice(len)});
	}
	else if(b.length > len){
		result.push({status:'deleted', value: b.slice(len)});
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