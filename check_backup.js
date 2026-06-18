const fs = require('fs');
const path = require('path');

// The file was truncated to 92 lines. We need to restore it.
// Let's check if there's a backup or if we can find the original anywhere

const filepath = path.join(__dirname, 'components/projects/project-manager.tsx');
const content = fs.readFileSync(filepath, 'utf-8');

console.log('Current file has', content.split('\n').length, 'lines');
console.log('File size:', fs.statSync(filepath).size, 'bytes');

// Check if there are any backup files
const files = fs.readdirSync(path.join(__dirname, 'components/projects'));
console.log('Files in directory:', files);
