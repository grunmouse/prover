// format-value.js
const { style } = require('./ansi.js');

function formatValue(value, type, depth, seen) {
	if(!type || !type.call){
		seen = depth;
		depth = type;
		type = undefined;
	}
	depth = depth || 0;
	seen = seen ||new WeakSet()
	
    if (value === null) return style.null('null');
    if (value === undefined) return style.null('undefined');
	
	if(type) return type(value);
	
    const t = typeof value;
    if (t === 'string')  return style.string(JSON.stringify(value));
    if (t === 'number')  return formatNumber(value);
    if (t === 'boolean') return style.boolean(String(value));
    if (t === 'bigint')  return style.number(`${value}n`);
    if (t === 'symbol')  return style.special(value.toString());
    if (t === 'function') return style.special(`[Function: ${value.name || 'anonymous'}]`);

    // Объекты
    if (seen.has(value)) return style.special('[Circular]');
    seen.add(value);

    try {
        if (value instanceof Date) {
			return Number.isNaN(value.getTime()) 
				? style.special('Date(Invalid)')
				: style.special(`Date(${value.toISOString()})`);
		}
        if (value instanceof RegExp)    return style.special(value.toString());
        if (value instanceof Set)       return formatIterable('Set', value, depth, seen);
        if (value instanceof Map)       return formatMap(value, depth, seen);
        if (Array.isArray(value))       return formatIterable('', value, depth, seen);
        return formatObject(value, depth, seen);
    } finally {
        seen.delete(value);
    }
}

function formatNumber(n) {
    if (Number.isNaN(n)) return style.special('NaN');
    if (n === Infinity)  return style.special('Infinity');
    if (n === -Infinity) return style.special('-Infinity');
    if (Object.is(n, -0)) return style.special('-0');
    return style.number(String(n));
}

function formatIterable(prefix, iterable, depth, seen) {
    if (depth > 2) return style.dim(`${prefix}[…]`);
    const items = [];
    for (const item of iterable) {
        items.push(formatValue(item, depth + 1, seen));
        if (items.length > 5) { items.push(style.dim('…')); break; }
    }
    const body = items.join(', ');
    return prefix 
        ? style.special(`${prefix}{`) + body + style.special('}')
        : style.dim('[') + body + style.dim(']');
}

function formatMap(map, depth, seen) {
    if (depth > 2) return style.dim('Map{…}');
    const items = [];
    for (const [k, v] of map) {
        items.push(
            formatValue(k, depth + 1, seen) + 
            style.dim(' => ') + 
            formatValue(v, depth + 1, seen)
        );
        if (items.length > 5) { items.push(style.dim('…')); break; }
    }
    return style.special('Map{') + items.join(', ') + style.special('}');
}

function formatObject(obj, depth, seen) {
    if (depth > 2) return style.dim('{…}');
    const keys = Reflect.ownKeys(obj);
    if (keys.length === 0) return style.dim('{}');
    const items = keys.slice(0, 5).map(k => 
        style.key(String(k)) + style.dim(': ') + formatValue(obj[k], depth + 1, seen)
    );
    if (keys.length > 5) items.push(style.dim('…'));
    return style.dim('{') + items.join(', ') + style.dim('}');
}

module.exports = { formatValue };