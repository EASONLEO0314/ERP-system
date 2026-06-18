const fs = require('fs');
const path = require('path');

const filepath = path.join(__dirname, 'components/projects/project-manager.tsx');
const content = fs.readFileSync(filepath, 'utf-8');

console.log('Total lines:', content.split('\n').length);
console.log('First 100 chars:', JSON.stringify(content.substring(0, 100)));
console.log('Has BOM:', content.charCodeAt(0) === 0xFEFF);
