#!/usr/bin/env node
/**
 * Fix Duplicate MessageIDs in State Files
 *
 * Scans all conversation state files and fixes duplicate messageId issues
 * by generating unique synthetic IDs for branches
 */

const fs = require('fs');
const path = require('path');

const STATE_DIR = 'output/chatgpt/state';

function fixStateFile(filePath) {
  const data = JSON.parse(fs.readFileSync(filePath, 'utf-8'));

  let modified = false;

  // Process each tree node
  for (const node of data.tree) {
    if (node.branches.length <= 1) continue; // No branches, no issue

    // Group branches by messageId to find duplicates
    const messageIdGroups = {};
    for (const branch of node.branches) {
      if (!messageIdGroups[branch.messageId]) {
        messageIdGroups[branch.messageId] = [];
      }
      messageIdGroups[branch.messageId].push(branch);
    }

    // Fix duplicates
    for (const [messageId, branches] of Object.entries(messageIdGroups)) {
      if (branches.length > 1) {
        // Multiple branches have same messageId - fix it
        console.log(`   Position ${node.position}: Found ${branches.length} branches with messageId ${messageId}`);

        for (let i = 0; i < branches.length; i++) {
          const branch = branches[i];

          // Keep first branch's messageId unchanged, modify others
          if (branch.branchIndex !== 1) {
            const newMessageId = `${messageId}-b${branch.branchIndex}`;
            console.log(`      Branch ${branch.branchIndex}: ${messageId} → ${newMessageId}`);
            branch.messageId = newMessageId;
            modified = true;
          }
        }
      }
    }
  }

  return { data, modified };
}

function main() {
  console.log('╔════════════════════════════════════════════════════════════════╗');
  console.log('║                                                                ║');
  console.log('║         Fix Duplicate MessageIDs in State Files                ║');
  console.log('║                                                                ║');
  console.log('╚════════════════════════════════════════════════════════════════╝\n');

  if (!fs.existsSync(STATE_DIR)) {
    console.log(`❌ State directory not found: ${STATE_DIR}`);
    return;
  }

  const files = fs.readdirSync(STATE_DIR)
    .filter(f => f.endsWith('.json') && !f.endsWith('.lock'));

  if (files.length === 0) {
    console.log('⚠️  No state files found');
    return;
  }

  console.log(`Found ${files.length} state files\n`);

  let fixedCount = 0;
  let unchangedCount = 0;

  for (const file of files) {
    const filePath = path.join(STATE_DIR, file);
    const conversationId = file.replace('.json', '');

    console.log(`📝 Processing ${conversationId}...`);

    try {
      const { data, modified } = fixStateFile(filePath);

      if (modified) {
        // Create backup
        const backupPath = `${filePath}.backup`;
        fs.copyFileSync(filePath, backupPath);
        console.log(`   💾 Backup created: ${path.basename(backupPath)}`);

        // Write fixed data
        fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
        console.log(`   ✅ Fixed and saved\n`);
        fixedCount++;
      } else {
        console.log(`   ✅ No duplicates found\n`);
        unchangedCount++;
      }
    } catch (error) {
      console.log(`   ❌ Error: ${error.message}\n`);
    }
  }

  console.log('═'.repeat(70));
  console.log('Summary:');
  console.log(`   Fixed: ${fixedCount} files`);
  console.log(`   Unchanged: ${unchangedCount} files`);
  console.log(`   Total: ${files.length} files`);
  console.log('═'.repeat(70));

  if (fixedCount > 0) {
    console.log('\n✅ Duplicate messageIDs have been fixed!');
    console.log('   Backups created with .backup extension');
    console.log('   You can now re-run the branch matching tests\n');
  }
}

main();
