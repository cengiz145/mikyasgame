const fs = require('fs');
const path = require('path');
const vm = require('vm');

const jsDir = path.join(__dirname, 'js');
const files = fs.readdirSync(jsDir).filter(f => f.endsWith('.js')).sort();
let errors = 0;

for (const f of files) {
    const fullPath = path.join(jsDir, f);
    try {
        const src = fs.readFileSync(fullPath, 'utf8');
        new vm.Script(src, { filename: f });
    } catch (e) {
        errors++;
        console.error('Syntax Error in ' + f + ': ' + e.message);
    }
}

if (errors === 0) {
    console.log('Syntax OK (' + files.length + ' JS files verified)');
} else {
    process.exitCode = 1;
}
