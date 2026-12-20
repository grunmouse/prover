const {
	findSubstrings,
    filterSubstrings,
	buildDiff
} = require('./common-array-diff.js');


function textDiff(a, b){
	//Массивы кодовых точек
	a = [...a];
	b = [...b];

    const m = a.length, n = b.length;
	
	if(m===0){
		if(n===0){
			return [{status:'common', value: ""}];
		}
		else{
			return [{status:'deleted', oldIndex:0, value: b.join('')}];
		}
	}
	else if(n===0){
		return [{status:'added', newIndex:0, value: a.join('')}];
	}
	
    const substrings = findSubstrings(m, n, (i, j) => (a[i] === b[j]));
	
	const fixed = filterSubstrings(substrings, m, n);
	
	let diff = buildDiff(a, b, fixed, 
		{
			formatDeleted:a=>a.join(''), 
			formatAdded:a=>a.join(''), 
			getCommon:({i, k}, a, b)=>(a.slice(i, k + 1).join(''))
		}
	);
	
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
				current = {status: 'common', value : [], oldIndex:i, newIndex:i};
			}
			else{
				current = {status: 'difference', oldIndex:i, newIndex:i, actual:[], expected:[]};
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
		result.push({status:'added', newIndex:len, value: a.slice(len)});
	}
	else if(b.length > len){
		result.push({status:'deleted', oldIndex:len, value: b.slice(len)});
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