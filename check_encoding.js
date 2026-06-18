const fs = require('fs');
const path = require('path');

const filepath = path.join(__dirname, 'components/projects/project-manager.tsx');
let content = fs.readFileSync(filepath, 'utf-8');

// Remove BOM
if (content.charCodeAt(0) === 0xFEFF) {
  content = content.substring(1);
}

// Check encoding - look for garbled characters
const lines = content.split('\n');
console.log('Total lines:', lines.length);
console.log('Line 1:', lines[0]);
console.log('Line 100:', lines[99]);
console.log('Line 500:', lines[499]);

// Check if there are any non-ASCII characters
let nonAsciiCount = 0;
for (let i = 0; i < content.length; i++) {
  if (content.charCodeAt(i) > 127) {
    nonAsciiCount++;
  }
}
console.log('Non-ASCII chars:', nonAsciiCount);
