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
    let exactMatches: ConversationMatch[] = [];

    // Test ALL branch paths, don't stop on first match
    for (const branchPath of branchPaths) {
      const match = this.matchBranchPath(messages, conversation, branchPath);

      if (!match) continue;

      // Collect exact matches for further comparison
      if (match.matchType === 'exact') {
        exactMatches.push(match);
      }

      // Track best match overall (highest confidence)
      if (!bestMatch || match.confidence > bestMatch.confidence) {
        bestMatch = match;
      }
    }

    // If we have multiple exact matches, pick the best one
    if (exactMatches.length > 1) {
      // Prefer exact matches with lower branch indices (more "default" path)
      // Branch paths like [1,1,1] are preferred over [2,1,1]
      exactMatches.sort((a, b) => {
        const pathA = a.branchPath;
        const pathB = b.branchPath;

        // Compare branch indices position by position
        for (let i = 0; i < Math.min(pathA.length, pathB.length); i++) {
          if (pathA[i] !== pathB[i]) {
            return pathA[i] - pathB[i]; // Lower index wins
          }
        }

        // If all positions are equal, prefer shorter path
        return pathA.length - pathB.length;
      });

      bestMatch = exactMatches[0];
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

    // Only compare up to the shorter length
    const compareLength = Math.min(messages.length, treeMessages.length);

    for (let i = 0; i < compareLength; i++) {
      const apiMsg = messages[i];
      const treeMsg = treeMessages[i];

      // Exact match only (role and content must match)
      // Treat null content as empty string for comparison
      const apiContent = (apiMsg.content || '').trim();
      const treeContent = treeMsg.content.trim();

      if (apiMsg.role === treeMsg.role && apiContent === treeContent) {
        matchedCount++;
      } else {
        // Divergence detected: messages differ at this position
        divergencePoint = i;
        break;
      }
    }

    // Determine match type based on what we found

    // No match at all
    if (matchedCount === 0) {
      return null;
    }

    // All compared messages matched (no divergence detected)
    if (divergencePoint === undefined) {
      // Case 1: Request and tree have same length - perfect exact match
      if (messages.length === treeMessages.length) {
        return {
          conversationId,
          branchPath,
          matchType: 'exact',
          confidence: 1.0
        };
      }

      // Case 2: Request is shorter than tree - user wants partial conversation (exact match)
      if (messages.length < treeMessages.length) {
        return {
          conversationId,
          branchPath,
          matchType: 'exact',
          confidence: 1.0
        };
      }

      // Case 3: Request is longer than tree - user wants to continue (prefix match)
      if (messages.length > treeMessages.length) {
        return {
          conversationId,
          branchPath,
          matchType: 'prefix',
          confidence: matchedCount / messages.length
        };
      }
    }

    // Divergence detected (messages differ at divergencePoint)
    if (divergencePoint !== undefined) {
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

    // Get actual branch indices for each position (not just counts)
    const branchIndices = tree.map(node =>
      node.branches.map(b => b.branchIndex).sort((a, b) => a - b)
    );

    // Generate all combinations
    const paths: number[][] = [];

    const generate = (currentPath: number[], position: number) => {
      if (position === tree.length) {
        paths.push([...currentPath]);
        return;
      }

      const availableIndices = branchIndices[position];
      for (const branchIdx of availableIndices) {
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
