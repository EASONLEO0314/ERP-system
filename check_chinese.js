const fs = require('fs');
const path = require('path');

const filepath = path.join(__dirname, 'components/projects/project-manager.tsx');
const content = fs.readFileSync(filepath, 'utf-8');
const lines = content.split('\n');

// Check specific lines that should have Chinese characters
console.log('Line 122:', lines[121]);
console.log('Line 130:', lines[129]);
console.log('Line 173:', lines[172]);

// Check if the file has proper UTF-8 encoding
const buffer = fs.readFileSync(filepath);
console.log('\nFirst 10 bytes:', buffer.slice(0, 10));
console.log('Has BOM:', buffer[0] === 0xEF && buffer[1] === 0xBB && buffer[2] === 0xBF);
