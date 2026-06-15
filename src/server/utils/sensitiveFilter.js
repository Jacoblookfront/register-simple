// utils/sensitiveFilter.js — 敏感词检测

const SENSITIVE_WORDS = [
    '暴力', '色情', '赌博', '毒品', '恐怖', '反动', '违法', '犯罪',
    '淫秽', '脏话', '辱骂', '歧视'
];

function checkSensitiveWords(text) {
    const matchedWords = [];
    for (const word of SENSITIVE_WORDS) {
        if (text.includes(word)) {
            matchedWords.push(word);
        }
    }
    return {
        hasSensitive: matchedWords.length > 0,
        matchedWords
    };
}

module.exports = { checkSensitiveWords, SENSITIVE_WORDS };
