

const {setDiff} = require('./set-diff.js');

const CompareStatus = require('./compare-status.js');

function structStatus(entries){
	let status = true;
	for(let [key, value] of entries){
		status = status && (+value);
	}

	return status;
}

/**
 * Универсальная функция сравнения по ключам.
 * Возвращает результат, где added, deleted и common — это массивы entries [[key, value], ...]
 */
function differenceDictByKeys(a, b, aKeys, bKeys, itemCompare, getValue) {
    let { added, deleted, common } = setDiff(aKeys, bKeys);

    let addedEntries = [...added].map(key => [key, getValue(a, key)]);
    let deletedEntries = [...deleted].map(key => [key, getValue(b, key)]);

    let commonEntries = [...common].map(key => [
        key,
        itemCompare(getValue(a, key), getValue(b, key))
    ]);

    let status = (added.size === 0) && (deleted.size === 0);

    let cmpCommon = structStatus(commonEntries);

    return new CompareStatus(
        status && +cmpCommon,
        {
            added: addedEntries,
            deleted: deletedEntries,
            common: commonEntries
        }
    );
}

function propsByKeys(a, b, aKeys, bKeys, itemCompare) {
    return differenceDictByKeys(
        a, b, aKeys, bKeys, itemCompare, 
        (obj, key) => obj[key]
    );
}

function mapItemsByKeys(a, b, aKeys, bKeys, itemCompare) {
    return differenceDictByKeys(
        a, b, aKeys, bKeys, itemCompare, 
        (map, key) => map.get(key)
    );
}

function arrayStatus(diff){
	return diff && (diff.length === 0 || diff.length === 1 && diff[0].status === 'common');
}


module.exports = {
	propsByKeys,
	mapItemsByKeys,
	arrayStatus,
	structStatus
};