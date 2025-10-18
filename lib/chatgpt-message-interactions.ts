/**
 * ChatGPT Message Interactions
 *
 * Utilities for interacting with individual messages in ChatGPT conversations.
 * Each message has a persistent data-message-id that can be used to target specific messages.
 */

import { Page } from 'playwright';

export interface MessageMetadata {
  messageId: string;
  turnId: string | null;
  role: 'user' | 'assistant';
  index: number;
  testId: string;
}

export interface MessageActions {
  copy: boolean;
  good: boolean;
  bad: boolean;
  share: boolean;
  more: boolean;
  edit: boolean;  // For user messages
}

export interface RatingState {
  isGoodSelected: boolean;
  isBadSelected: boolean;
  canClickGood: boolean;
  canClickBad: boolean;
}

export interface BranchInfo {
  current: number;      // Current branch number (1-indexed)
  total: number;        // Total number of branches
  hasPrevious: boolean; // Has previous branch button
  hasNext: boolean;     // Has next branch button
}

/**
 * Get all messages in the current conversation with their metadata
 */
export async function getAllMessages(page: Page): Promise<MessageMetadata[]> {
  return await page.evaluate(() => {
    const messages: MessageMetadata[] = [];
    const messageElements = document.querySelectorAll('[data-message-author-role]');

    messageElements.forEach((elem, index) => {
      messages.push({
        messageId: elem.getAttribute('data-message-id') || '',
        turnId: elem.getAttribute('data-turn-id'),
        role: elem.getAttribute('data-message-author-role') as 'user' | 'assistant',
        index,
        testId: elem.getAttribute('data-testid') || ''
      });
    });

    return messages;
  });
}

/**
 * Get message by index (0-based)
 */
export async function getMessageByIndex(page: Page, index: number): Promise<MessageMetadata | null> {
  const messages = await getAllMessages(page);
  return messages[index] || null;
}

/**
 * Get message by ID
 */
export async function getMessageById(page: Page, messageId: string): Promise<MessageMetadata | null> {
  const messages = await getAllMessages(page);
  return messages.find(m => m.messageId === messageId) || null;
}

/**
 * Click the "Copy" button for a specific message (not code block copy buttons)
 */
export async function copyMessage(page: Page, messageId: string): Promise<void> {
  await page.evaluate((id: string) => {
    const messageElem = document.querySelector(`[data-message-id="${id}"]`);
    if (!messageElem) {
      throw new Error(`Message not found: ${id}`);
    }

    // Walk up the parent chain to find the copy button (not in code blocks)
    let container = messageElem.parentElement;
    let button: HTMLButtonElement | null = null;
    let depth = 0;

    while (container && depth < 5) {
      const copyButtons = Array.from(container.querySelectorAll('button[aria-label="Copy"]')) as HTMLButtonElement[];

      // Find copy button that's NOT inside a code block
      for (const btn of copyButtons) {
        const isInCodeBlock = btn.closest('pre, code, [class*="code-block"]') !== null;
        if (!isInCodeBlock) {
          button = btn;
          break;
        }
      }

      if (button) break;
      container = container.parentElement;
      depth++;
    }

    if (!button) {
      throw new Error(`Copy button not found for message ${id}`);
    }

    button.click();
  }, messageId);
}

/**
 * Get the current rating state of a message
 */
export async function getRatingState(page: Page, messageId: string): Promise<RatingState> {
  return await page.evaluate((id: string) => {
    const messageElem = document.querySelector(`[data-message-id="${id}"]`);
    if (!messageElem) {
      throw new Error(`Message not found: ${id}`);
    }

    let container = messageElem.parentElement;
    let depth = 0;

    while (container && depth < 5) {
      const goodBtn = container.querySelector('button[aria-label="Good response"]');
      const badBtn = container.querySelector('button[aria-label="Bad response"]');

      if (goodBtn || badBtn) {
        const isGoodSelected = goodBtn?.getAttribute('aria-pressed') === 'true';
        const isBadSelected = badBtn?.getAttribute('aria-pressed') === 'true';

        return {
          isGoodSelected,
          isBadSelected,
          canClickGood: goodBtn !== null,
          canClickBad: badBtn !== null
        };
      }

      container = container.parentElement;
      depth++;
    }

    return {
      isGoodSelected: false,
      isBadSelected: false,
      canClickGood: false,
      canClickBad: false
    };
  }, messageId);
}

/**
 * Mark a message as "Good response"
 * If already marked as good, this will deselect it
 * If marked as bad, this will first deselect bad, then mark as good
 */
export async function markAsGood(page: Page, messageId: string): Promise<void> {
  const state = await getRatingState(page, messageId);

  if (state.isBadSelected) {
    // First deselect bad
    await clickMessageAction(page, messageId, 'Bad response');
    await page.waitForTimeout(300); // Wait for UI update
  }

  // Now click good (either to select or deselect)
  await clickMessageAction(page, messageId, 'Good response');
}

/**
 * Mark a message as "Bad response"
 * If already marked as bad, this will deselect it
 * If marked as good, this will first deselect good, then mark as bad
 */
export async function markAsBad(page: Page, messageId: string): Promise<void> {
  const state = await getRatingState(page, messageId);

  if (state.isGoodSelected) {
    // First deselect good
    await clickMessageAction(page, messageId, 'Good response');
    await page.waitForTimeout(300); // Wait for UI update
  }

  // Now click bad (either to select or deselect)
  await clickMessageAction(page, messageId, 'Bad response');
}

/**
 * Toggle good rating (select if not selected, deselect if selected)
 */
export async function toggleGoodRating(page: Page, messageId: string): Promise<void> {
  await clickMessageAction(page, messageId, 'Good response');
}

/**
 * Toggle bad rating (select if not selected, deselect if selected)
 */
export async function toggleBadRating(page: Page, messageId: string): Promise<void> {
  await clickMessageAction(page, messageId, 'Bad response');
}

/**
 * Clear any rating on a message (deselect both good and bad)
 */
export async function clearRating(page: Page, messageId: string): Promise<void> {
  const state = await getRatingState(page, messageId);

  if (state.isGoodSelected) {
    await clickMessageAction(page, messageId, 'Good response');
  } else if (state.isBadSelected) {
    await clickMessageAction(page, messageId, 'Bad response');
  }
}

/**
 * Click the "Share" button for a message
 * This opens the share dialog - you'll need to handle the dialog separately
 */
export async function shareMessage(page: Page, messageId: string): Promise<void> {
  await clickMessageAction(page, messageId, 'Share');
}

/**
 * Click the "More actions" button for a message
 * This opens a dropdown menu with additional options
 * Note: The button toggles - clicking it when menu is open will close it
 *
 * Known issue: The first call sometimes fails due to page state. This function
 * automatically retries once if the menu doesn't open on the first attempt.
 */
export async function openMoreActions(page: Page, messageId: string): Promise<void> {
  // Helper function to attempt opening the menu
  const attemptOpen = async (): Promise<boolean> => {
    // Close any existing open menus
    await closeMoreActions(page);
    await page.waitForTimeout(500);

    // Scroll message into view and prepare to click
    const buttonSelector = await page.evaluate((id: string) => {
      const messageElem = document.querySelector(`[data-message-id="${id}"]`);
      if (!messageElem) {
        throw new Error(`Message not found: ${id}`);
      }

      messageElem.scrollIntoView({ behavior: 'instant', block: 'center' });

      // Find the closest "More actions" button
      let container = messageElem.parentElement;
      let depth = 0;
      let closestButton: HTMLElement | null = null;
      let minDepth = 999;

      while (container && depth < 10) {
        const directButtons = Array.from(container.querySelectorAll(':scope > * button[aria-label="More actions"]')) as HTMLElement[];

        if (directButtons.length > 0) {
          closestButton = directButtons[0];
          minDepth = depth;
          break;
        }

        const anyButtons = Array.from(container.querySelectorAll('button[aria-label="More actions"]')) as HTMLElement[];
        if (anyButtons.length > 0 && depth < minDepth) {
          closestButton = anyButtons[0];
          minDepth = depth;
        }

        container = container.parentElement;
        depth++;
      }

      if (!closestButton) {
        throw new Error('More actions button not found');
      }

      const tempId = 'temp-more-actions-' + Math.random().toString(36).substring(7);
      closestButton.setAttribute('data-temp-id', tempId);
      return tempId;
    }, messageId);

    await page.waitForTimeout(200);

    // Hover over the message to make buttons appear
    const messageSelector = `[data-message-id="${messageId}"]`;
    await page.hover(messageSelector);
    await page.waitForTimeout(100);

    // Click the button
    await page.click(`[data-temp-id="${buttonSelector}"]`, { force: true });
    await page.waitForTimeout(300);

    // Clean up temp ID
    await page.evaluate((tempId: string) => {
      const button = document.querySelector(`[data-temp-id="${tempId}"]`);
      if (button) {
        button.removeAttribute('data-temp-id');
      }
    }, buttonSelector);

    // Check if menu opened
    return await page.evaluate(() => {
      return document.querySelector('[role="menu"][data-state="open"]') !== null;
    });
  };

  // First attempt
  const firstAttemptSuccess = await attemptOpen();

  // If first attempt failed, retry once
  if (!firstAttemptSuccess) {
    await page.waitForTimeout(500);
    const secondAttemptSuccess = await attemptOpen();

    if (!secondAttemptSuccess) {
      throw new Error('Failed to open More actions menu after 2 attempts');
    }
  }
}

/**
 * Close the More actions menu if it's open
 */
export async function closeMoreActions(page: Page): Promise<void> {
  const isOpen = await page.evaluate(() => {
    return document.querySelector('[role="menu"][data-state="open"]') !== null;
  });

  if (isOpen) {
    await page.keyboard.press('Escape');
  }
}

/**
 * Edit a user message (only works for user messages)
 */
export async function editMessage(page: Page, messageId: string, newText: string): Promise<void> {
  // Click edit button
  await clickMessageAction(page, messageId, 'Edit message');

  // Wait for edit textarea to appear
  await page.waitForTimeout(500);

  // Find and fill the textarea
  await page.evaluate(({ id, text }: { id: string; text: string }) => {
    const messageElem = document.querySelector(`[data-message-id="${id}"]`);
    if (!messageElem) throw new Error('Message not found');

    const textarea = messageElem.querySelector('textarea') as HTMLTextAreaElement;
    if (!textarea) throw new Error('Edit textarea not found');

    textarea.value = text;
    textarea.dispatchEvent(new Event('input', { bubbles: true }));
  }, { id: messageId, text: newText });

  // Submit the edit (usually Enter key or a submit button)
  await page.keyboard.press('Enter');
}

/**
 * Generic function to click action buttons near a message
 *
 * Note: Action buttons are siblings of the message element, not children
 */
async function clickMessageAction(page: Page, messageId: string, ariaLabel: string): Promise<void> {
  await page.evaluate(({ id, label }: { id: string; label: string }) => {
    // The action buttons are typically in a grandparent or ancestor element
    // We need to find buttons that are contextually associated with this message

    // Strategy: Find the message element, then search up the tree for the button
    const messageElem = document.querySelector(`[data-message-id="${id}"]`);
    if (!messageElem) {
      throw new Error(`Message not found: ${id}`);
    }

    // Walk up the parent chain to find action buttons (typically at grandparent level)
    let container = messageElem.parentElement;
    let button: HTMLButtonElement | null = null;
    let depth = 0;

    while (container && depth < 5) {
      button = container.querySelector(`button[aria-label="${label}"]`) as HTMLButtonElement;
      if (button) break;
      container = container.parentElement;
      depth++;
    }

    if (!button) {
      throw new Error(`Button "${label}" not found for message ${id}`);
    }

    button.click();
  }, { id: messageId, label: ariaLabel });
}

/**
 * Get available actions for a message
 */
export async function getAvailableActions(page: Page, messageId: string): Promise<MessageActions> {
  return await page.evaluate((id: string) => {
    const messageElem = document.querySelector(`[data-message-id="${id}"]`);
    if (!messageElem) {
      throw new Error(`Message not found: ${id}`);
    }

    // Walk up parent chain to find action buttons container
    let container = messageElem.parentElement;
    let depth = 0;

    while (container && depth < 5) {
      // Check if this level has action buttons
      const hasActions = container.querySelector('button[aria-label="Good response"]') !== null ||
                        container.querySelector('button[aria-label="More actions"]') !== null;

      if (hasActions) {
        return {
          copy: container.querySelector('button[aria-label="Copy"]') !== null,
          good: container.querySelector('button[aria-label="Good response"]') !== null,
          bad: container.querySelector('button[aria-label="Bad response"]') !== null,
          share: container.querySelector('button[aria-label="Share"]') !== null,
          more: container.querySelector('button[aria-label="More actions"]') !== null,
          edit: container.querySelector('button[aria-label="Edit message"]') !== null
        };
      }

      container = container.parentElement;
      depth++;
    }

    // Fallback - no actions found
    return {
      copy: false,
      good: false,
      bad: false,
      share: false,
      more: false,
      edit: false
    };
  }, messageId);
}

/**
 * Get the conversation ID from the URL
 */
export async function getConversationId(page: Page): Promise<string | null> {
  const url = page.url();
  const match = url.match(/\/c\/([a-f0-9-]+)/);
  return match ? match[1] : null;
}

/**
 * Get branch information for a message
 * Returns current branch index, total branches, and navigation availability
 */
export async function getBranchInfo(page: Page, messageId: string): Promise<BranchInfo> {
  return await page.evaluate((id: string) => {
    const messageElem = document.querySelector(`[data-message-id="${id}"]`);
    if (!messageElem) {
      throw new Error(`Message not found: ${id}`);
    }

    // Walk up parent tree to find branch navigation UI
    let container = messageElem.parentElement;
    let depth = 0;

    while (container && depth < 10) {
      // Look for branch counter text (e.g., "2 / 3")
      const counterMatch = container.textContent?.match(/(\d+)\s*\/\s*(\d+)/);

      if (counterMatch) {
        const current = parseInt(counterMatch[1]);
        const total = parseInt(counterMatch[2]);

        // Check for navigation buttons
        const buttons = Array.from(container.querySelectorAll('button'));
        const hasPrevious = buttons.some((b: Element) =>
          b.getAttribute('aria-label')?.includes('Previous response')
        );
        const hasNext = buttons.some((b: Element) =>
          b.getAttribute('aria-label')?.includes('Next response')
        );

        return { current, total, hasPrevious, hasNext };
      }

      container = container.parentElement;
      depth++;
    }

    // No branches found - single message
    return { current: 1, total: 1, hasPrevious: false, hasNext: false };
  }, messageId);
}

/**
 * Navigate to the next branch of a message
 * Creates a new branch path in the conversation
 */
export async function navigateNextBranch(page: Page, messageId: string): Promise<void> {
  const clicked = await page.evaluate((id: string) => {
    const messageElem = document.querySelector(`[data-message-id="${id}"]`);
    if (!messageElem) {
      throw new Error(`Message not found: ${id}`);
    }

    let container = messageElem.parentElement;
    let depth = 0;

    while (container && depth < 10) {
      const buttons = Array.from(container.querySelectorAll('button'));
      const nextBtn = buttons.find((b: Element) =>
        b.getAttribute('aria-label')?.includes('Next response')
      ) as HTMLButtonElement | undefined;

      if (nextBtn && !nextBtn.disabled) {
        nextBtn.click();
        return true;
      }

      container = container.parentElement;
      depth++;
    }

    return false;
  }, messageId);

  if (!clicked) {
    throw new Error('Next branch button not found or disabled');
  }

  await page.waitForTimeout(800); // Wait for branch navigation
}

/**
 * Navigate to the previous branch of a message
 * Creates a new branch path in the conversation
 */
export async function navigatePreviousBranch(page: Page, messageId: string): Promise<void> {
  const clicked = await page.evaluate((id: string) => {
    const messageElem = document.querySelector(`[data-message-id="${id}"]`);
    if (!messageElem) {
      throw new Error(`Message not found: ${id}`);
    }

    let container = messageElem.parentElement;
    let depth = 0;

    while (container && depth < 10) {
      const buttons = Array.from(container.querySelectorAll('button'));
      const prevBtn = buttons.find((b: Element) =>
        b.getAttribute('aria-label')?.includes('Previous response')
      ) as HTMLButtonElement | undefined;

      if (prevBtn && !prevBtn.disabled) {
        prevBtn.click();
        return true;
      }

      container = container.parentElement;
      depth++;
    }

    return false;
  }, messageId);

  if (!clicked) {
    throw new Error('Previous branch button not found or disabled');
  }

  await page.waitForTimeout(800); // Wait for branch navigation
}

/**
 * Navigate to a specific branch index for a message
 * @param page - Playwright page
 * @param messageId - The message ID
 * @param targetBranch - The branch number to navigate to (1-indexed)
 */
export async function navigateToBranch(page: Page, messageId: string, targetBranch: number): Promise<void> {
  let attempts = 0;
  const maxAttempts = 20; // Prevent infinite loops

  while (attempts < maxAttempts) {
    const info = await getBranchInfo(page, messageId);

    if (info.current === targetBranch) {
      return; // Already at target branch
    }

    if (targetBranch < 1 || targetBranch > info.total) {
      throw new Error(`Branch ${targetBranch} out of range (1-${info.total})`);
    }

    // Navigate towards target
    if (info.current < targetBranch) {
      if (!info.hasNext) {
        throw new Error(`Cannot navigate to branch ${targetBranch}, no next button`);
      }
      await navigateNextBranch(page, messageId);
    } else {
      if (!info.hasPrevious) {
        throw new Error(`Cannot navigate to branch ${targetBranch}, no previous button`);
      }
      await navigatePreviousBranch(page, messageId);
    }

    attempts++;
  }

  throw new Error(`Failed to navigate to branch ${targetBranch} after ${maxAttempts} attempts`);
}

/**
 * Regenerate an assistant message (creates a new branch)
 * Clicks the regenerate button and waits for the new response
 *
 * NOTE: ChatGPT only shows the regenerate button on the LAST assistant message.
 * If you need to regenerate an earlier message, you must first navigate to a branch
 * where that message is the last one, or edit the user message before it.
 *
 * @returns The new branch number that was created
 */
export async function regenerateResponse(page: Page, messageId: string): Promise<number> {
  // Check if this is the last assistant message
  const allMessages = await getAllMessages(page);
  const assistantMessages = allMessages.filter(m => m.role === 'assistant');
  const isLastAssistant = assistantMessages[assistantMessages.length - 1]?.messageId === messageId;

  if (!isLastAssistant) {
    throw new Error(
      `Cannot regenerate message ${messageId}: Regenerate button only appears on the last assistant message. ` +
      `This message is at position ${allMessages.findIndex(m => m.messageId === messageId)} but last assistant is at position ${allMessages.findIndex(m => m.messageId === assistantMessages[assistantMessages.length - 1]?.messageId)}`
    );
  }

  // Get current branch info before regenerating
  const beforeInfo = await getBranchInfo(page, messageId);

  // Scroll message into view and hover
  await hoverMessage(page, messageId);
  await page.waitForTimeout(500);

  // Look for regenerate button - it might be an icon button without aria-label
  const regenerateClicked = await page.evaluate((id: string) => {
    const messageElem = document.querySelector(`[data-message-id="${id}"]`);
    if (!messageElem) {
      throw new Error(`Message not found: ${id}`);
    }

    // Scroll to bottom of page where regenerate button appears
    window.scrollTo(0, document.body.scrollHeight);

    // Wait a moment for UI to settle
    const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

    // Look for regenerate button in various locations
    const findRegenerateButton = (): HTMLButtonElement | null => {
      // Strategy 1: Look for button below the message with regenerate-related classes or SVG icons
      const allButtons = Array.from(document.querySelectorAll('button'));

      for (const btn of allButtons) {
        const label = btn.getAttribute('aria-label');
        const title = btn.getAttribute('title');
        const btnText = btn.textContent?.toLowerCase() || '';

        // Check for regenerate-related text
        if (
          label?.toLowerCase().includes('regenerat') ||
          label?.toLowerCase().includes('try again') ||
          title?.toLowerCase().includes('regenerat') ||
          btnText.includes('regenerat') ||
          btnText.includes('try again')
        ) {
          return btn as HTMLButtonElement;
        }

        // Check for circular arrow SVG (common regenerate icon)
        const svg = btn.querySelector('svg');
        if (svg) {
          const svgPath = svg.querySelector('path');
          if (svgPath) {
            const d = svgPath.getAttribute('d') || '';
            // Circular/arrow path indicators
            if (d.includes('M4 4') || d.includes('rotate') || btn.className.includes('regenerate')) {
              // Additional check: must be near our message
              const rect = btn.getBoundingClientRect();
              if (rect.top > 0 && rect.left > 0) {
                return btn as HTMLButtonElement;
              }
            }
          }
        }
      }

      return null;
    };

    const btn = findRegenerateButton();
    if (btn && !btn.disabled) {
      btn.click();
      return true;
    }

    return false;
  }, messageId);

  if (!regenerateClicked) {
    // Try to find ANY button near the message and list them for debugging
    const availableButtons = await page.evaluate((id: string) => {
      const messageElem = document.querySelector(`[data-message-id="${id}"]`);
      if (!messageElem) return [];

      let container = messageElem.parentElement;
      let depth = 0;
      const buttons: string[] = [];

      while (container && depth < 15) {
        const btns = Array.from(container.querySelectorAll('button'));
        btns.forEach(b => {
          const label = b.getAttribute('aria-label');
          const text = b.textContent?.trim();
          if (label || text) {
            buttons.push(`"${label || text}"`);
          }
        });
        container = container.parentElement;
        depth++;
      }

      return [...new Set(buttons)];
    }, messageId);

    throw new Error(
      `Regenerate button not found for message ${messageId}. ` +
      `Available buttons: ${availableButtons.join(', ') || '(none)'}`
    );
  }

  await page.waitForTimeout(2000);

  // Wait for response generation to complete
  console.log('⏳ Waiting for regenerated response...');
  let attempts = 0;
  const maxAttempts = 60; // 60 seconds timeout

  while (attempts < maxAttempts) {
    const isGenerating = await page.evaluate(() => {
      return document.querySelector('button[aria-label*="Stop"]') !== null;
    });

    if (!isGenerating) {
      // Wait a bit more for content to render
      await page.waitForTimeout(1000);

      // Verify message has content
      const hasContent = await page.evaluate((id: string) => {
        const messageElem = document.querySelector(`[data-message-id="${id}"]`);
        const text = messageElem?.textContent?.trim() || '';
        return text.length > 0;
      }, messageId);

      if (hasContent) {
        break;
      }
    }

    await page.waitForTimeout(1000);
    attempts++;

    if (attempts % 10 === 0) {
      console.log('⏳ Still generating...');
    }
  }

  if (attempts >= maxAttempts) {
    throw new Error('Regenerate timeout - response not detected');
  }

  // Get new branch info
  const afterInfo = await getBranchInfo(page, messageId);

  console.log(`✅ Regenerated: branch ${afterInfo.current} of ${afterInfo.total}`);
  return afterInfo.current;
}

/**
 * Retry generating a response (clicks retry/regenerate button)
 * This appears in the "More actions" menu as "Retry" or after clicking the retry icon
 * @deprecated Use regenerateResponse() instead for better reliability
 */
export async function retryResponse(page: Page, messageId: string): Promise<void> {
  // Open more actions menu
  await openMoreActions(page, messageId);

  // Wait for menu to appear
  await page.waitForTimeout(300);

  // Click "Retry" or "Branch in new chat" option
  await page.evaluate(() => {
    // Look for retry button in the dropdown that just appeared
    const retryButton = Array.from(document.querySelectorAll('button'))
      .find(btn => btn.textContent?.includes('Try again') ||
                   btn.textContent?.includes('Retry'));

    if (retryButton) {
      (retryButton as HTMLButtonElement).click();
    } else {
      throw new Error('Retry button not found in menu');
    }
  });
}

/**
 * Get all user messages in the current conversation
 */
export async function getUserMessages(page: Page): Promise<MessageMetadata[]> {
  const messages = await getAllMessages(page);
  return messages.filter(m => m.role === 'user');
}

/**
 * Get all assistant messages in the current conversation
 */
export async function getAssistantMessages(page: Page): Promise<MessageMetadata[]> {
  const messages = await getAllMessages(page);
  return messages.filter(m => m.role === 'assistant');
}

/**
 * Get the text content of a specific message
 */
export async function getMessageText(page: Page, messageId: string): Promise<string> {
  return await page.evaluate((id: string) => {
    const messageElem = document.querySelector(`[data-message-id="${id}"]`);
    if (!messageElem) {
      throw new Error(`Message not found: ${id}`);
    }
    return messageElem.textContent?.trim() || '';
  }, messageId);
}

/**
 * Hover over a message to reveal action buttons
 * Useful before performing actions on messages where buttons need to be visible
 */
export async function hoverMessage(page: Page, messageId: string): Promise<void> {
  // Scroll into view first
  await page.evaluate((id: string) => {
    const messageElem = document.querySelector(`[data-message-id="${id}"]`);
    if (messageElem) {
      messageElem.scrollIntoView({ behavior: 'instant', block: 'center' });
    }
  }, messageId);

  await page.waitForTimeout(300);

  // Hover over the message to reveal buttons
  await page.hover(`[data-message-id="${messageId}"]`);
  await page.waitForTimeout(500);
}

/**
 * Copy a user message's text (combines hover + copy)
 * This is a convenience function specifically for user messages
 */
export async function copyUserMessage(page: Page, messageId: string): Promise<void> {
  await hoverMessage(page, messageId);
  await copyMessage(page, messageId);
}

/**
 * Edit a user message with new text
 * @param page - Playwright page object
 * @param messageId - The message ID to edit
 * @param newText - The new message text
 * @param shouldSend - If true, sends the edit (regenerates responses). If false, cancels.
 *
 * WARNING: If shouldSend is true, this will regenerate ALL subsequent responses in the conversation
 *
 * @returns The new message ID after editing (when shouldSend is true), or the original ID (when cancelled)
 */
export async function editUserMessage(
  page: Page,
  messageId: string,
  newText: string,
  shouldSend: boolean = false
): Promise<string> {
  // Get the message index/position before editing
  const originalIndex = await page.evaluate((id: string) => {
    const messages = Array.from(document.querySelectorAll('[data-message-author-role]'));
    const messageElem = document.querySelector(`[data-message-id="${id}"]`);
    if (!messageElem) throw new Error('Message not found');
    return messages.indexOf(messageElem);
  }, messageId);

  // Hover to reveal Edit button
  await hoverMessage(page, messageId);

  // Click Edit button
  await page.evaluate((id: string) => {
    const messageElem = document.querySelector(`[data-message-id="${id}"]`);
    if (!messageElem) throw new Error('Message not found');

    let container = messageElem.parentElement;
    let depth = 0;

    while (container && depth < 5) {
      const editBtn = container.querySelector('button[aria-label="Edit message"]');
      if (editBtn) {
        (editBtn as HTMLButtonElement).click();
        return;
      }
      container = container.parentElement;
      depth++;
    }

    throw new Error('Edit button not found');
  }, messageId);

  // Wait for edit UI to appear
  await page.waitForTimeout(1000);

  // Find the textarea and update the text
  const textareaUpdated = await page.evaluate((text: string) => {
    const textareas = Array.from(document.querySelectorAll('textarea'));
    const visibleTextarea = textareas.find(ta =>
      ta.offsetParent !== null && ta.value?.trim().length > 0
    );

    if (visibleTextarea) {
      visibleTextarea.value = text;
      visibleTextarea.dispatchEvent(new Event('input', { bubbles: true }));
      return true;
    }

    return false;
  }, newText);

  if (!textareaUpdated) {
    throw new Error('Could not find or update textarea in edit mode');
  }

  await page.waitForTimeout(500);

  if (shouldSend) {
    // Count assistant messages before sending
    const messageCountBefore = await page.evaluate(() => {
      return document.querySelectorAll('[data-message-author-role="assistant"]').length;
    });

    // Click Send button
    await page.evaluate(() => {
      const buttons = Array.from(document.querySelectorAll('button'));
      const sendBtn = buttons.find(btn =>
        btn.textContent?.trim() === 'Send' &&
        btn.offsetParent !== null
      );

      if (sendBtn) {
        (sendBtn as HTMLButtonElement).click();
      } else {
        throw new Error('Send button not found');
      }
    });

    await page.waitForTimeout(2000);

    // Wait for ChatGPT to finish generating response with 30s timeout
    console.log('⏳ Waiting for edit response...');
    let attempts = 0;
    const maxAttempts = 30; // 30 seconds before refresh
    let responseDetected = false;

    while (attempts < maxAttempts) {
      const messageCountNow = await page.evaluate(() => {
        return document.querySelectorAll('[data-message-author-role="assistant"]').length;
      });

      // Check if new message appeared
      if (messageCountNow > messageCountBefore) {
        const isGenerating = await page.evaluate(() => {
          return document.querySelector('button[aria-label*="Stop"]') !== null;
        });

        if (!isGenerating) {
          // Wait a bit more for content to render
          await page.waitForTimeout(1000);

          // Verify message has content
          const hasContent = await page.evaluate(() => {
            const messages = Array.from(document.querySelectorAll('[data-message-author-role="assistant"]'));
            const lastMessage = messages[messages.length - 1];
            const text = lastMessage?.textContent?.trim() || '';
            return text.length > 0;
          });

          if (hasContent) {
            responseDetected = true;
            break;
          }
        }
      }

      await page.waitForTimeout(1000);
      attempts++;

      if (attempts % 10 === 0) {
        console.log('⏳ Still waiting...');
      }
    }

    // If no response after 30s, refresh and check
    if (!responseDetected) {
      console.log('⏳ Refreshing page to check for response...');
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(3000);

      // Check if response appeared after refresh
      const responseAfterRefresh = await page.evaluate(() => {
        const messages = Array.from(document.querySelectorAll('[data-message-author-role="assistant"]'));
        const lastMessage = messages[messages.length - 1];
        const text = lastMessage?.textContent?.trim() || '';
        const isGenerating = document.querySelector('button[aria-label*="Stop"]') !== null;

        return {
          hasResponse: text.length > 0,
          isGenerating
        };
      });

      if (responseAfterRefresh.hasResponse && !responseAfterRefresh.isGenerating) {
        console.log('✅ Response found after refresh');
        responseDetected = true;
      } else if (responseAfterRefresh.isGenerating) {
        // Still generating, wait a bit more
        console.log('⏳ Still generating after refresh, waiting...');
        let extraAttempts = 0;
        while (extraAttempts < 30) {
          const isStillGenerating = await page.evaluate(() => {
            return document.querySelector('button[aria-label*="Stop"]') !== null;
          });

          if (!isStillGenerating) {
            responseDetected = true;
            break;
          }

          await page.waitForTimeout(1000);
          extraAttempts++;

          if (extraAttempts % 10 === 0) {
            console.log('⏳ Still waiting...');
          }
        }
      }
    }

    if (!responseDetected) {
      console.warn('⚠️  Warning: Response generation timeout or not detected');
    }

    // Get the new message ID at the same position
    const newMessageId = await page.evaluate((index: number) => {
      const messages = Array.from(document.querySelectorAll('[data-message-author-role]'));
      const messageElem = messages[index];
      return messageElem?.getAttribute('data-message-id') || null;
    }, originalIndex);

    if (!newMessageId) {
      throw new Error('Failed to find new message ID after edit');
    }

    return newMessageId;

  } else {
    // Click Cancel button
    await page.evaluate(() => {
      const buttons = Array.from(document.querySelectorAll('button'));
      const cancelBtn = buttons.find(btn =>
        btn.textContent?.trim() === 'Cancel' &&
        btn.offsetParent !== null
      );

      if (cancelBtn) {
        (cancelBtn as HTMLButtonElement).click();
      } else {
        throw new Error('Cancel button not found');
      }
    });

    await page.waitForTimeout(500);

    // When cancelled, return the original message ID (unchanged)
    return messageId;
  }
}
