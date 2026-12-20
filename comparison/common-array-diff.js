/* ===== Общая подсистема 1: поиск всех совпадающих подпоследовательностей ===== */
/**
 * @param {number} m - длина a
 * @param {number} n - длина b
 * @param {function} compareAt - (i, j) => truthy, если a[i] и b[j] "равны"
 * @param {boolean} [onMatch] - собирать результаты сравнения
 */
function findSubstrings(m, n, compareAt, onMatch) {
    let substrings = [];
    let previous = [];
    for (let i = 0; i < m; ++i) {
        let current = [];
        for (let j = 0; j < n; ++j) {
            let match = compareAt(i, j);
            if (+match) {
                let substr = previous[j - 1];
                if (substr) {
                    substr.length++;
                    if (onMatch){
						substr.result.push(match);
					};
                } 
				else {
                    substr = { i, j, length: 1 };
                    if (onMatch){
						substr.result = [match];
					};
                    substrings.push(substr);
                }
                current[j] = substr;
            }
        }
        previous = current;
    }
    return substrings.map((item) => ({
        i: item.i,
        j: item.j,
        length: item.length,
        k: item.i + item.length - 1,
        l: item.j + item.length - 1,
        source: item
    }));
}

/**
 * То же, но диагональным алгоритмом
 */
function findDiagSubstrings(m, n, compareAt, onMatch){
	let substrings = []
	
	/**
	 * d - номер диагонали
	 * d = i - j; 0 <= i < m; 0<= j < n; -n < d < m
	 */
	function diagonal(d){
		//i = d+j; j = i-d
		let i = Math.max(d, 0), len = Math.min(m, d+n);
		
		const localSubstrings = []
		let substr;
		for(; i<len; ++i){
			let j = i-d;
			
			let match = compareAt(i,j);
			if(+match){
                if (substr) {
                    substr.length++;
                    if (onMatch){
						substr.result.push(match);
					};
                } 
				else {
                    substr = { i, j, length: 1 };
                    if (onMatch){
						substr.result = [match];
					};
                    localSubstrings.push(substr);
                }
			}
			else{
				substr = undefined;
			}
		}
		
		return collectSubstrings(localSubstrings)
	}
	
	function collectSubstrings(localSubstrings){
		if(localSubstrings.length === 1){
			let item = localSubstrings[0];
			if(item.length === Math.min(m,n)){
				substrings = localSubstrings;
				return true;
			}
		}
		substrings.push(...localSubstrings);
	}
	
	
	const limit = Math.max(m, n);
	
	if(!diagonal(0)){
		for(let ad = 1; ad<limit; ++ad){
			if(ad<m){
				if(diagonal(ad)) break;
			}
			if(ad<n){
				if(diagonal(-ad)) break;
			}
		}
	}
	
    return substrings.map((item) => ({
        i: item.i,
        j: item.j,
        length: item.length,
        k: item.i + item.length - 1,
        l: item.j + item.length - 1,
        source: item
    }));	
	
}


/* ===== Общая подсистема 2: выбор непересекающихся подпоследовательностей ===== */
function filterSubstrings(substrings, m, n) {
    const sorter = (a, b) => {
        return a.length - b.length ||
            Math.abs(b.i + b.k - m) - Math.abs(a.i + a.k - m) ||
            Math.abs(b.j + b.l - n) - Math.abs(a.j + a.l - n);
    };

    const fixed = [];
    while (substrings.length) {
        substrings.sort(sorter);
        let selected = substrings.pop();
        fixed.push(selected);

        // Удаляем поглощённые
        substrings = substrings.filter((item) => {
            if (item.i < selected.i && item.j < selected.j) return true;
            if (item.k > selected.k && item.l > selected.l) return true;
            return false;
        });

        // Усекаем пересекаемые
        substrings = substrings.filter((item) => {
            if (item.i < selected.i && item.k >= selected.i ||
                item.j < selected.j && item.l >= selected.j) {
                let c = Math.max(item.k - selected.i, item.l - selected.j) + 1;
                item.length -= c;
                item.k -= c;
                item.l -= c;
            }
            if (item.k > selected.k && item.i <= selected.k ||
                item.l > selected.l && item.j <= selected.l) {
                let c = Math.max(selected.k - item.i, selected.l - item.j) + 1;
                item.length -= c;
                item.i += c;
                item.j += c;
            }
            return item.length > 0;
        });
    }

    fixed.sort((a, b) => a.i - b.i);
    fixed[-1] = { k: -1, l: -1, length: 0 };
    fixed.push({ i: m, j: n, length: 0 });
    return fixed;
}

/* ===== Общая подсистема 3: преобразование служебных данных в чанки ===== */
function buildDiff(a, b, fixed, formatters) {
    const diff = [];

    for (let i = 0; i < fixed.length; ++i) {
        let prev = fixed[i - 1];
        let next = fixed[i];

        if (next.j - prev.l > 1) {
			let oldIndex = prev.l + 1;
            let removing = b.slice(oldIndex, next.j);
            diff.push({ status: 'deleted', oldIndex, value: formatters.formatDeleted(removing) });
        }
        if (next.i - prev.k > 1) {
			let newIndex = prev.k + 1;
            let adding = a.slice(newIndex, next.i);
            diff.push({ status: 'added', newIndex, value: formatters.formatAdded(adding) });
        }
        if (next.length > 0) {
			let oldIndex = next.j, newIndex = next.i;
            let matching = formatters.getCommon(next, a, b);
            diff.push({ status: 'common', newIndex, oldIndex, value: matching });
        }
    }

    return diff;
}

module.exports = {

    // новые экспорты для переиспользования в text-diff.js
    findSubstrings:findDiagSubstrings,
	findDiagSubstrings,
    filterSubstrings,
	buildDiff
};