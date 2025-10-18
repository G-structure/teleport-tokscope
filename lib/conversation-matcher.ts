/**
 * Conversation Matcher
 *
 * Maps OpenAI message history to ChatGPT conversation + branch path
 * Uses EXACT matching only (no fuzzy matching)
 */

import * as fs from 'fs';
import * as path from 'path';
import { OpenAIMessage, ConversationMatch, MatchType } from './openai-types';

interface ConversationTreeNode {
  position: number;
  role: 'user' | 'assistant' | 'system';
  branches: Array<{
    branchIndex: number;
    messageId: string;
    text: string;
  }>;
}

interface ConversationState {
  conversationId: string;
  tree: ConversationTreeNode[];
}

export class ConversationMatcher {
  private stateDir: string;

  constructor(stateDir: string = 'output/chatgpt/state') {
    this.stateDir = stateDir;
  }

  /**
   * Find best matching conversation for given message history
   * Uses exact matching only
   */
  async findConversation(messages: OpenAIMessage[]): Promise<ConversationMatch> {
    // Filter out system messages (ChatGPT UI doesn't support per-message system prompts)
    const filteredMessages = messages.filter(m => m.role !== 'system');

    if (filteredMessages.length === 0) {
      return {
        conversationId: null,
        branchPath: [],
        matchType: 'new',
        confidence: 1.0
      };
    }

    // Load all conversation states
    const conversations = await this.loadAllConversations();

    if (conversations.length === 0) {
      return {
        conversationId: null,
        branchPath: [],
        matchType: 'new',
        confidence: 1.0
      };
    }

    // Try to find best match
    let bestMatch: ConversationMatch | null = null;

    for (const conv of conversations) {
      const match = this.matchConversation(filteredMessages, conv);

      if (match && (!bestMatch || match.confidence > bestMatch.confidence)) {
        bestMatch = match;
      }

      // If we found an exact match, stop searching
      if (match?.matchType === 'exact') {
        break;
      }
    }

    // If no match found, create new conversation
    if (!bestMatch) {
      return {
        conversationId: null,
        branchPath: [],
        matchType: 'new',
        confidence: 1.0
      };
    }

    return bestMatch;
  }

  /**
   * Match message history against a specific conversation
   * Returns best match across all possible branch paths
   */
  private matchConversation(
    messages: OpenAIMessage[],
    conversation: ConversationState
  ): ConversationMatch | null {
    // Generate all possible branch paths
    const branchPaths = this.generateBranchPaths(conversation.tree);

    let bestMatch: ConversationMatch | null = null;

    for (const branchPath of branchPaths) {
      const match = this.matchBranchPath(messages, conversation, branchPath);

      if (match && (!bestMatch || match.confidence > bestMatch.confidence)) {
        bestMatch = match;
      }

      // Stop on exact match
      if (match?.matchType === 'exact') {
        break;
      }
    }

    return bestMatch;
  }

  /**
   * Check if message history matches a specific branch path
   */
  private matchBranchPath(
    messages: OpenAIMessage[],
    conversation: ConversationState,
    branchPath: number[]
  ): ConversationMatch | null {
    const { tree, conversationId } = conversation;

    // Build message sequence from this branch path
    const treeMessages: Array<{ role: string; content: string }> = [];

    for (let i = 0; i < tree.length; i++) {
      const node = tree[i];
      const branchIndex = branchPath[i] || 1;
      const branch = node.branches.find(b => b.branchIndex === branchIndex);

      if (!branch) {
        // Invalid branch path
        return null;
      }

      treeMessages.push({
        role: node.role,
        content: branch.text
      });
    }

    // Compare messages with tree
    let matchedCount = 0;
    let divergencePoint: number | undefined;

    for (let i = 0; i < messages.length && i < treeMessages.length; i++) {
      const apiMsg = messages[i];
      const treeMsg = treeMessages[i];

      // Exact match only
      if (apiMsg.role === treeMsg.role && apiMsg.content.trim() === treeMsg.content.trim()) {
        matchedCount++;
      } else {
        // Divergence detected
        divergencePoint = i;
        break;
      }
    }

    // Determine match type
    if (matchedCount === 0) {
      return null; // No match at all
    }

    if (matchedCount === messages.length && matchedCount === treeMessages.length) {
      // Exact match: all messages match perfectly
      return {
        conversationId,
        branchPath,
        matchType: 'exact',
        confidence: 1.0
      };
    }

    if (matchedCount === messages.length && messages.length < treeMessages.length) {
      // Request matches completely but tree has more messages
      // This is "exact" - user is asking for existing conversation without full history
      // We should NOT send the message again
      return {
        conversationId,
        branchPath,
        matchType: 'exact',
        confidence: 1.0
      };
    }

    if (matchedCount === treeMessages.length && messages.length > treeMessages.length) {
      // Prefix match: tree is a prefix of the request
      return {
        conversationId,
        branchPath,
        matchType: 'prefix',
        confidence: matchedCount / messages.length
      };
    }

    if (divergencePoint !== undefined) {
      // Diverged: matches up to a point, then diverges
      return {
        conversationId,
        branchPath,
        matchType: 'diverged',
        divergencePoint,
        confidence: matchedCount / messages.length
      };
    }

    // Should not reach here
    return null;
  }

  /**
   * Generate all possible branch paths for a conversation tree
   * Returns array of paths like [[1, 1, 1], [1, 1, 2], [1, 2, 1], ...]
   */
  private generateBranchPaths(tree: ConversationTreeNode[]): number[][] {
    if (tree.length === 0) {
      return [[]];
    }

    // Get branch counts for each position
    const branchCounts = tree.map(node => node.branches.length);

    // Generate all combinations
    const paths: number[][] = [];

    const generate = (currentPath: number[], position: number) => {
      if (position === tree.length) {
        paths.push([...currentPath]);
        return;
      }

      const branchCount = branchCounts[position];
      for (let branchIdx = 1; branchIdx <= branchCount; branchIdx++) {
        currentPath.push(branchIdx);
        generate(currentPath, position + 1);
        currentPath.pop();
      }
    };

    generate([], 0);
    return paths;
  }

  /**
   * Load all conversation states from disk
   */
  private async loadAllConversations(): Promise<ConversationState[]> {
    if (!fs.existsSync(this.stateDir)) {
      return [];
    }

    const files = fs.readdirSync(this.stateDir);
    const stateFiles = files.filter(f => f.endsWith('.json') && !f.endsWith('.lock'));

    const conversations: ConversationState[] = [];

    for (const file of stateFiles) {
      try {
        const filePath = path.join(this.stateDir, file);
        const content = fs.readFileSync(filePath, 'utf-8');
        const state = JSON.parse(content);

        conversations.push({
          conversationId: state.conversationId,
          tree: state.tree || []
        });
      } catch (error) {
        console.warn(`Failed to load conversation state: ${file}`, error);
      }
    }

    return conversations;
  }
}

export default ConversationMatcher;
