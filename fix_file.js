const fs = require('fs');
const path = require('path');

const filepath = path.join(__dirname, 'components/projects/project-manager.tsx');
let content = fs.readFileSync(filepath, 'utf-8');

// Remove BOM
if (content.charCodeAt(0) === 0xFEFF) {
  content = content.substring(1);
}

// Fix mangled template literals - PowerShell converted backticks to something else
// The pattern is: className=`"xxx`" should be className="xxx"
// And className=`"xxx`" in JSX should be className="xxx"
content = content.replace(/`"/g, '"');

// Write back without BOM
fs.writeFileSync(filepath, content, 'utf-8');

console.log('Fixed BOM and template literals');
console.log('Total lines:', content.split('\n').length);
