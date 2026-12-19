const {
	findSubstrings,
    filterSubstrings
} = require('./common-array-diff.js');


function textDiff(a, b){
	//Массивы кодовых точек
	a = [...a];
	b = [...b];

    const m = a.length, n = b.length;
    const substrings = findSubstrings(m, n, (i, j) => (a[i] === b[j]));
	
	const fixed = filterSubstrings(substrings, m, n);
	
	let diff = [];
	
	for(let i=0; i<fixed.length; ++i){
		let prev = fixed[i-1];
		let next = fixed[i];
		if(next.j-prev.l>1){
			let removing = b.slice(prev.l+1, next.j).join('');
			diff.push({status:'deleted', value:removing});
		}
		if(next.i-prev.k>1){
			let adding = a.slice(prev.k+1, next.i).join('');
			diff.push({status:'added', value:adding});
		}
		if(next.length>0){
			let matching = a.slice(next.i, next.k + 1).join('');
			diff.push({status:'common', value:matching});
		}
	}
	
	return diff;
}

function stringParallelDiff(a, b){
	a = [...a];
	b = [...b];
	let len = Math.min(a.length, b.length);
	
	let result = [], status = a.length === b.length;
	
	let current;
	
	
	for(let i=0; i<len; ++i){
		let cmp = a[i] === b[i];
		if(!current || (current.status==='common') !== (cmp)){
			if(cmp){
				current = {status: 'common', value : []};
			}
			else{
				current = {status: 'difference', actual:[], expected:[]};
			}
			
			result.push(current);
		}
		if(cmp){
			current.value.push(b[i]);
		}
		else{
			current.actual.push(a[i]);
			current.expected.push(b[i]);
		}
	}
	
	if(a.length > len){
		result.push({status:'added', value: a.slice(len)});
	}
	else if(b.length > len){
		result.push({status:'deleted', value: b.slice(len)});
	}	
	
	result.forEach((item)=>{
		if(item.value){
			item.value = item.value.join('');
		}
		if(item.actual){
			item.actual = item.actual.join('');
		}
		if(item.expected){
			item.expected = item.expected.join('');
		}
	});
	
	return result;
}


module.exports = {
	textDiff,
	stringParallelDiff
};