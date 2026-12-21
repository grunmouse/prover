// console-renderer.js
const { style } = require('./ansi.js');
const { formatValue } = require('./format-value.js');

// ===== Форматтеры заголовков =====

const titleFormatters = {
    strict:          (t) => formatLeaf(t),
    value:           (t) => formatValue(t.value),
    approx:          (t) => '≈ ' + formatValue(t.value),
    ignored:         (t) => style.dim('⊘ ') + formatValue(t.value),
    type_mismatch:   (t) => style.mismatch('type mismatch'),
    function:        (t) => style.mismatch('function reference mismatch'),
    date_mismatch:   (t) => style.mismatch('date mismatch'),
    regexp_mismatch: (t) => style.mismatch('regexp mismatch'),
    null_mismatch:   (t) => style.mismatch('null mismatch'),
    length_mismatch: (t) => style.mismatch('length mismatch'),
    size_mismatch:   (t) => style.mismatch('size mismatch'),
    constructor_mismatch: (t) => style.mismatch('constructor mismatch'),
    // Составные типы — просто имя
    array:  () => style.type('[array]'),
    object: () => style.type('{object}'),
    string: () => style.type('«string»'),
    Set:    () => style.type('Set'),
    Map:    () => style.type('Map'),
};

function formatLeaf(title) {
    if (title.value !== undefined) return formatValue(title.value);
    if (title.actual !== undefined && title.expected !== undefined) {
        return formatValue(title.actual) + 
               style.dim(' → ') + 
               formatValue(title.expected);
    }
    return style.dim('?');
}

function formatTitle(title) {
    const formatter = titleFormatters[title.type];
    if (formatter) return formatter(title);
    // Fallback для неизвестных типов
    return style.type(`[${title.type}]`) + ' ' + formatLeaf(title);
}

// ===== Форматтеры префиксов потомков =====

function formatChildPrefix(child) {
    switch (child.itemType) {
        case 'named':
            return style.key(String(child.key)) + style.dim(': ');
        case 'item':
            return style.special('Map') + style.dim('[') + 
                   style.key(String(child.key)) + style.dim('] → ');
        case 'indexed': {
            const idx = formatIndex(child);
            return style.dim('[') + style.index(idx) + style.dim('] ');
        }
        case 'substring': {
            const idx = formatIndex(child);
            return style.dim('[') + style.index(idx) + style.dim('] ');
        }
        case 'value':
            return '';
        default:
            return '';
    }
}

function formatIndex(child) {
    if (child.index != null) return String(child.index);
    if (child.oldIndex != null && child.newIndex != null) {
        if (child.oldIndex === child.newIndex) return String(child.oldIndex);
        return `${child.oldIndex}→${child.newIndex}`;
    }
    if (child.oldIndex != null) return `${child.oldIndex}→?`;
    if (child.newIndex != null) return `?→${child.newIndex}`;
    return '?';
}

// ===== Применение статуса =====

function applyStatus(text, status) {
    switch (status) {
        case 'added':   return style.added('+ ' + text);
        case 'deleted': return style.deleted('− ' + text);
        case 'fixed':   return style.fixed('• ' + text);
        case 'common':  return style.common('  ' + text);
        default:        return '  ' + text;
    }
}

// Возвращает только цветной маркер
function getStatusMarker(status) {
    switch (status) {
        case 'added':   return style.added('+ ');
        case 'deleted': return style.deleted('− ');
        case 'fixed':   return style.fixed('• ');
        case 'common':  return style.common('  ');
        default:        return '  ';
    }
}

// ===== Основной рендерер =====

function render(node, indent = '') {
    const lines = [];

    // Если есть готовый title$ (для NoDifference) — используем его
    if (node.title$ !== undefined && node.isLeaf) {
        lines.push(indent + formatValue(node.title.value));
        return lines;
    }

    // Формируем заголовок
    const header = formatTitle(node.title);

    if (node.isLeaf) {
        lines.push(indent + header);
        return lines;
    }

    if (node.idNode) {
        lines.push(indent + header);
        const childIndent = indent + '  ';
        for (const child of node.children()) {
            const prefix = formatChildPrefix(child);
            const childLines = render(child.item, '');
            
            // Первую строку ребёнка объединяем с префиксом и статусом
			const marker = getStatusMarker(child.status);
			const coloredContent = childLines[0];
			lines.push(indent + marker + prefix + coloredContent);
            
            // Остальные строки — просто с отступом
            for (let i = 1; i < childLines.length; i++) {
                lines.push(childIndent + '  ' + childLines[i]);
            }
        }
    }

    return lines;
}

function renderToString(node) {
    return render(node).join('\n');
}

function print(node) {
    console.log(renderToString(node));
}

module.exports = { render, renderToString, print, formatValue, formatTitle };