
// Adapted from electrovir: https://github.com/mochajs/mocha/issues/4100#issuecomment-1166629353

function is_test_file(arg)
{
    return arg.match(/\.test\.[jt]s?$/)
}
const spec = "src/**/*.test.ts"  // all test files

module.exports = {
    extensions: ["ts"],
    "node-option": ["import=tsx"],
    require: ["src/test_and_dev/setup.js"],
    timeout: 0,
    ...(process.argv.slice(2).some(is_test_file) ? {} : {spec}),
};
