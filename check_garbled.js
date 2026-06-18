const fs = require('fs');
const path = require('path');

const filepath = path.join(__dirname, 'components/projects/project-manager.tsx');
const content = fs.readFileSync(filepath, 'utf-8');
const lines = content.split('\n');

console.log('Total lines:', lines.length);
console.log('Line 1:', lines[0]);
console.log('Line 50:', lines[49]);
console.log('Line 100:', lines[99]);

// Check for garbled characters
const garbledPattern = /涓嶅|鑱斿|鎴?|鐘舵|鎿嶄|闃舵/;
let garbledCount = 0;
for (let i = 0; i < lines.length; i++) {
  if (garbledPattern.test(lines[i])) {
    garbledCount++;
    if (garbledCount <= 5) {
      console.log(`Line ${i+1} is garbled:`, lines[i].substring(0, 80));
    }
  }
}
console.log('Total garbled lines:', garbledCount);
