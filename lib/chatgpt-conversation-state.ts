/**
 * ChatGPT Conversation State Management
 *
 * Manages persistent state for active ChatGPT conversations with:
 * - Event-sourced state tracking (append-only)
 * - File locking to prevent concurrent access
 * - Branch tree management
 * - Operation history logging
 *
 * State is stored in: output/chatgpt/state/{uuid}.json
 * Lock files in: output/chatgpt/state/{uuid}.lock
 */

import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';

interface MessageBranch {
  branchIndex: number;
  messageId: string;
  turnId: string | null;
  text: string;
  createdAt: string;
  createdBy: 'user' | 'response' | 'regenerate' | 'edit';
}

interface ConversationTreeNode {
  position: number;
  role: 'user' | 'assistant' | 'system';
  branches: MessageBranch[];
}

interface Operation {
  timestamp: string;
  type: 'message_sent' | 'response_received' | 'regenerate' | 'edit' | 'branch_navigation';
  position: number;
  messageId?: string;
  branchIndex?: number;
  role?: 'user' | 'assistant';
  details?: string;
}

interface ConversationState {
  conversationId: string;
  url: string;
  created: string;
  lastUpdated: string;
  tree: ConversationTreeNode[];
  operations: Operation[];
  metadata?: {
    totalMessages?: number;
    totalBranches?: number;
    branchOperations?: number;
  };
}

interface LockFile {
  pid: number;
  timestamp: string;
  hostname: string;
}

export class ConversationStateManager {
  private conversationId: string;
  private stateFilePath: string;
  private lockFilePath: string;
  private state: ConversationState | null = null;
  private hasLock: boolean = false;

  constructor(conversationId: string, outputDir: string = 'output/chatgpt/state') {
    this.conversationId = conversationId;

    // Ensure state directory exists
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    this.stateFilePath = path.join(outputDir, `${conversationId}.json`);
    this.lockFilePath = path.join(outputDir, `${conversationId}.lock`);
  }

  /**
   * Initialize state manager
   * - Acquires lock
   * - Loads existing state or creates new state
   */
  async initialize(): Promise<void> {
    await this.acquireLock();
    await this.load();
  }

  /**
   * Acquire exclusive lock on this conversation
   * Throws error if conversation is already locked by another process
   */
  private async acquireLock(): Promise<void> {
    // Check if lock file exists
    if (fs.existsSync(this.lockFilePath)) {
      const lockData = JSON.parse(fs.readFileSync(this.lockFilePath, 'utf-8')) as LockFile;

      // Check if the process is still alive
      const isProcessAlive = this.isProcessAlive(lockData.pid);

      if (isProcessAlive) {
        throw new Error(
          `Conversation ${this.conversationId} is locked by PID ${lockData.pid} on ${lockData.hostname} since ${lockData.timestamp}. ` +
          `Use 'chatgptscope.js unlock ${this.conversationId}' to force unlock if needed.`
        );
      } else {
        console.log(`⚠️  Removing stale lock from dead process ${lockData.pid}`);
        fs.unlinkSync(this.lockFilePath);
      }
    }

    // Create lock file
    const lockData: LockFile = {
      pid: process.pid,
      timestamp: new Date().toISOString(),
      hostname: os.hostname()
    };

    fs.writeFileSync(this.lockFilePath, JSON.stringify(lockData, null, 2));
    this.hasLock = true;
    console.log(`🔒 Acquired lock for conversation ${this.conversationId}`);
  }

  /**
   * Check if a process is still running
   */
  private isProcessAlive(pid: number): boolean {
    try {
      // Sending signal 0 checks if process exists without actually sending a signal
      process.kill(pid, 0);
      return true;
    } catch (error: any) {
      if (error.code === 'ESRCH') {
        // Process doesn't exist
        return false;
      } else if (error.code === 'EPERM') {
        // Process exists but we don't have permission (still alive)
        return true;
      }
      return false;
    }
  }

  /**
   * Release the lock on this conversation
   */
  async releaseLock(): Promise<void> {
    if (this.hasLock && fs.existsSync(this.lockFilePath)) {
      fs.unlinkSync(this.lockFilePath);
      this.hasLock = false;
      console.log(`🔓 Released lock for conversation ${this.conversationId}`);
    }
  }

  /**
   * Force remove lock file (emergency unlock)
   */
  static forceUnlock(conversationId: string, outputDir: string = 'output/chatgpt/state'): void {
    const lockFilePath = path.join(outputDir, `${conversationId}.lock`);
    if (fs.existsSync(lockFilePath)) {
      fs.unlinkSync(lockFilePath);
      console.log(`🔓 Force removed lock for conversation ${conversationId}`);
    } else {
      console.log(`⚠️  No lock file found for conversation ${conversationId}`);
    }
  }

  /**
   * Load state from file or create new state
   */
  private async load(): Promise<void> {
    if (fs.existsSync(this.stateFilePath)) {
      console.log(`📂 Loading state from ${this.stateFilePath}`);
      const data = fs.readFileSync(this.stateFilePath, 'utf-8');
      this.state = JSON.parse(data);
    } else {
      console.log(`📝 Creating new state for conversation ${this.conversationId}`);
      this.state = {
        conversationId: this.conversationId,
        url: `https://chatgpt.com/c/${this.conversationId}`,
        created: new Date().toISOString(),
        lastUpdated: new Date().toISOString(),
        tree: [],
        operations: []
      };
      await this.save();
    }
  }

  /**
   * Save state to file
   */
  async save(): Promise<void> {
    if (!this.state) {
      throw new Error('No state to save');
    }

    this.state.lastUpdated = new Date().toISOString();

    // Update metadata
    this.state.metadata = {
      totalMessages: this.state.tree.length,
      totalBranches: this.state.tree.reduce((sum, node) => sum + node.branches.length, 0),
      branchOperations: this.state.operations.filter(op =>
        op.type === 'regenerate' || op.type === 'edit'
      ).length
    };

    fs.writeFileSync(this.stateFilePath, JSON.stringify(this.state, null, 2));
  }

  /**
   * Get the current state
   */
  getState(): ConversationState {
    if (!this.state) {
      throw new Error('State not initialized');
    }
    return this.state;
  }

  /**
   * Record a new message in the conversation
   */
  async recordMessage(
    position: number,
    role: 'user' | 'assistant',
    messageId: string,
    text: string,
    branchIndex: number = 1,
    createdBy: 'user' | 'response' | 'regenerate' | 'edit' = 'user',
    turnId: string | null = null
  ): Promise<void> {
    if (!this.state) throw new Error('State not initialized');

    // Find or create tree node at position
    let node = this.state.tree.find(n => n.position === position);

    if (!node) {
      node = {
        position,
        role,
        branches: []
      };
      this.state.tree.push(node);
      this.state.tree.sort((a, b) => a.position - b.position);
    }

    // Check if this branch already exists
    const existingBranch = node.branches.find(b => b.branchIndex === branchIndex);

    if (!existingBranch) {
      const branch: MessageBranch = {
        branchIndex,
        messageId,
        turnId,
        text,
        createdAt: new Date().toISOString(),
        createdBy
      };

      node.branches.push(branch);
      node.branches.sort((a, b) => a.branchIndex - b.branchIndex);

      console.log(`📝 Recorded ${role} message at position ${position}, branch ${branchIndex}`);
    }

    // Record operation
    const operation: Operation = {
      timestamp: new Date().toISOString(),
      type: role === 'user' ? 'message_sent' : 'response_received',
      position,
      messageId,
      branchIndex,
      role
    };

    this.state.operations.push(operation);
    await this.save();
  }

  /**
   * Record a regeneration event
   */
  async recordRegenerate(
    position: number,
    newMessageId: string,
    newBranchIndex: number,
    text: string,
    turnId: string | null = null
  ): Promise<void> {
    if (!this.state) throw new Error('State not initialized');

    // Add new branch to tree
    await this.recordMessage(
      position,
      'assistant',
      newMessageId,
      text,
      newBranchIndex,
      'regenerate',
      turnId
    );

    // Record regenerate operation
    const operation: Operation = {
      timestamp: new Date().toISOString(),
      type: 'regenerate',
      position,
      messageId: newMessageId,
      branchIndex: newBranchIndex,
      details: `Regenerated assistant response`
    };

    this.state.operations.push(operation);
    await this.save();

    console.log(`🔄 Recorded regeneration at position ${position}, new branch ${newBranchIndex}`);
  }

  /**
   * Record a user message edit
   */
  async recordEdit(
    position: number,
    newMessageId: string,
    newBranchIndex: number,
    text: string,
    turnId: string | null = null
  ): Promise<void> {
    if (!this.state) throw new Error('State not initialized');

    // Add new branch to tree
    await this.recordMessage(
      position,
      'user',
      newMessageId,
      text,
      newBranchIndex,
      'edit',
      turnId
    );

    // Record edit operation
    const operation: Operation = {
      timestamp: new Date().toISOString(),
      type: 'edit',
      position,
      messageId: newMessageId,
      branchIndex: newBranchIndex,
      details: `Edited user message`
    };

    this.state.operations.push(operation);
    await this.save();

    console.log(`✏️  Recorded edit at position ${position}, new branch ${newBranchIndex}`);
  }

  /**
   * Get all branches at a specific position
   */
  getBranchesAtPosition(position: number): MessageBranch[] {
    if (!this.state) throw new Error('State not initialized');

    const node = this.state.tree.find(n => n.position === position);
    return node ? node.branches : [];
  }

  /**
   * Find a message by its ID
   */
  findMessageById(messageId: string): { position: number; branch: MessageBranch } | null {
    if (!this.state) throw new Error('State not initialized');

    for (const node of this.state.tree) {
      const branch = node.branches.find(b => b.messageId === messageId);
      if (branch) {
        return { position: node.position, branch };
      }
    }

    return null;
  }

  /**
   * Get the full conversation tree
   */
  getTree(): ConversationTreeNode[] {
    if (!this.state) throw new Error('State not initialized');
    return this.state.tree;
  }

  /**
   * Get operation history
   */
  getOperations(): Operation[] {
    if (!this.state) throw new Error('State not initialized');
    return this.state.operations;
  }

  /**
   * Cleanup - release lock and save state
   */
  async cleanup(): Promise<void> {
    if (this.state) {
      await this.save();
    }
    await this.releaseLock();
  }

  /**
   * Export state to conversations directory (archive)
   */
  async export(outputDir: string = 'output/chatgpt/conversations'): Promise<string> {
    if (!this.state) throw new Error('State not initialized');

    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    const exportPath = path.join(outputDir, `${this.conversationId}.json`);
    fs.writeFileSync(exportPath, JSON.stringify(this.state, null, 2));

    console.log(`📦 Exported conversation to ${exportPath}`);
    return exportPath;
  }
}

export default ConversationStateManager;
