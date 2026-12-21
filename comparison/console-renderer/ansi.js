// ansi.js
const ESC = '\x1b[';
const RESET = ESC + '0m';

const codes = {
    // Цвета текста
    black:   30, red:     31, green:   32, yellow:  33,
    blue:    34, magenta: 35, cyan:    36, white:   37,
    gray:    90,
    // Фоны
    bgRed:   41, bgGreen: 42, bgYellow: 43, bgBlue: 44,
    // Стили
    bold:    1, dim:      2, italic:  3, underline: 4,
    inverse: 7, strikethrough: 9,
};

function apply(style, text) {
    const code = codes[style];
    if (code === undefined) return text;
    return `${ESC}${code}m${text}${RESET}`;
}

function compose(...styles) {
    return (text) => styles.reduce((acc, s) => apply(s, acc), text);
}

// Преднастроенные семантические стили
const style = {
    added:     compose('green'),
    deleted:   compose('red'),
    common:    compose('gray'),
    fixed:     compose('cyan'),
    mismatch:  compose('red', 'bold'),
    key:       compose('cyan'),
    index:     compose('yellow'),
    type:      compose('magenta', 'bold'),
    string:    compose('green'),
    number:    compose('yellow'),
    boolean:   compose('magenta'),
    null:      compose('gray', 'bold'),
    special:   compose('cyan', 'dim'),
    dim:       compose('dim'),
};

module.exports = { apply, compose, style, RESET };