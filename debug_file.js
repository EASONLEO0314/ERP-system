const fs = require('fs');
const path = require('path');

const filepath = path.join(__dirname, 'components/projects/project-manager.tsx');
let content = fs.readFileSync(filepath, 'utf-8');

// Remove BOM
if (content.charCodeAt(0) === 0xFEFF) {
  content = content.substring(1);
}

// Check what's on line 122
const lines = content.split('\n');
console.log('Line 120:', JSON.stringify(lines[119]));
console.log('Line 121:', JSON.stringify(lines[120]));
console.log('Line 122:', JSON.stringify(lines[121]));
console.log('Line 123:', JSON.stringify(lines[122]));
console.log('Line 124:', JSON.stringify(lines[123]));
console.log('Line 125:', JSON.stringify(lines[124]));
