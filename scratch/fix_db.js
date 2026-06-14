const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '../src/functions/import_match_from_file.ts');
let content = fs.readFileSync(filePath, 'utf8');

content = content.replace(/queries\.push\(Database\([\s\S]*? flatValues\n\s*\)\);/gm, (match) => {
    return match.replace('queries.push(Database(', 'await Database(').replace(/\)\);$/, ');');
});

content = content.replace(/let queries: Promise<any>\[\] = \[\];/g, '');
content = content.replace(/queries = \[\];/g, '');
content = content.replace(/await Promise\.all\(queries\);/g, '');

fs.writeFileSync(filePath, content, 'utf8');
console.log('Fixed queries array in import_match_from_file.ts');
