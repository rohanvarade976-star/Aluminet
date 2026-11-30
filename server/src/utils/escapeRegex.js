// Treat user input as plain text inside a RegExp: ".*" must match the characters ".*", not everything,
// and "(" must not throw an "Invalid regular expression" error.
const escapeRegex = (text) => String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

module.exports = escapeRegex;
