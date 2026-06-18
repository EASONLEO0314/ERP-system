const fs = require('fs');
const path = require('path');

const filepath = path.join(__dirname, 'components/projects/project-manager.tsx');
let content = fs.readFileSync(filepath, 'utf-8');

// Remove BOM
if (content.charCodeAt(0) === 0xFEFF) {
  content = content.substring(1);
}

// The file has garbled Chinese characters from PowerShell encoding issues
// We need to reconstruct it from the original content

// Read the original content from the conversation history
// The original file had 1343 lines with proper Chinese characters

// For now, let's just check if the file can be parsed
console.log('File has', content.split('\n').length, 'lines');
console.log('First 200 chars:', content.substring(0, 200));
