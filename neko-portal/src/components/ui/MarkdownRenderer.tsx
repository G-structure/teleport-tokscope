/**
 * MarkdownRenderer Component
 *
 * Renders markdown text with custom extensions for chat messages.
 * Supports: bold, italic, underline, strikethrough, code, links, quotes,
 * spoilers, emoji shortcodes, and emoticons.
 */

import { type Component, createMemo } from 'solid-js'
import { marked, type Tokens } from 'marked'
import DOMPurify from 'dompurify'
import { cssVar } from '../../theme'

/**
 * Markdown renderer props
 */
export interface MarkdownRendererProps {
  /**
   * Markdown source text
   */
  source: string

  /**
   * Whether to render inline (no block elements)
   */
  inline?: boolean

  /**
   * Optional CSS class
   */
  class?: string

  /**
   * Optional inline styles
   */
  style?: Record<string, string | number>
}

/**
 * Custom token types
 */
interface SpoilerToken extends Tokens.Generic {
  type: 'spoiler'
  raw: string
  text: string
}

interface EmojiToken extends Tokens.Generic {
  type: 'emoji'
  raw: string
  id: string
}

/**
 * Configure marked with custom extensions
 */
function configureMarked() {
  // Spoiler extension ||hidden text||
  const spoilerExtension = {
    name: 'spoiler',
    level: 'inline' as const,
    start(src: string) {
      return src.match(/\|\|/)?.index
    },
    tokenizer(src: string): SpoilerToken | undefined {
      const match = /^\|\|([\s\S]+?)\|\|/.exec(src)
      if (match) {
        return {
          type: 'spoiler',
          raw: match[0],
          text: match[1]!,
          tokens: [],
        }
      }
    },
    renderer(token: SpoilerToken) {
      // Parse inner text with marked
      const innerHtml = marked.parseInline(token.text)
      return `<span class="markdown-spoiler" onclick="this.classList.toggle('revealed')">${innerHtml}</span>`
    },
  }

  // Emoji extension :emoji_name:
  const emojiExtension = {
    name: 'emoji',
    level: 'inline' as const,
    start(src: string) {
      return src.match(/:/)?.index
    },
    tokenizer(src: string): EmojiToken | undefined {
      const match = /^:([^:\s]+):/.exec(src)
      if (match) {
        return {
          type: 'emoji',
          raw: match[0],
          id: match[1]!,
          tokens: [],
        }
      }
    },
    renderer(token: EmojiToken) {
      return `<span class="markdown-emoji" data-emoji="${token.id}" title=":${token.id}:"></span>`
    },
  }

  // Strikethrough ~~text~~
  const strikethroughExtension = {
    name: 'strikethrough',
    level: 'inline' as const,
    start(src: string) {
      return src.match(/~~/)?.index
    },
    tokenizer(src: string): Tokens.Generic | undefined {
      const match = /^~~([\s\S]+?)~~/.exec(src)
      if (match) {
        return {
          type: 'strikethrough',
          raw: match[0],
          text: match[1]!,
          tokens: [],
        }
      }
    },
    renderer(token: Tokens.Generic) {
      // Parse inner text with marked
      const innerHtml = marked.parseInline(token.text)
      return `<s>${innerHtml}</s>`
    },
  }

  // Configure marked
  marked.use({
    extensions: [spoilerExtension, emojiExtension, strikethroughExtension],
    breaks: true, // Convert \n to <br>
    gfm: true, // GitHub Flavored Markdown
  })
}

// Initialize marked configuration
configureMarked()

/**
 * Render markdown to HTML with sanitization
 */
function renderMarkdown(source: string, inline: boolean = true): string {
  const html = inline ? marked.parseInline(source) : marked.parse(source)

  // Sanitize HTML
  const sanitized = DOMPurify.sanitize(html as string, {
    ALLOWED_TAGS: [
      'p',
      'br',
      'strong',
      'em',
      'u',
      's',
      'code',
      'pre',
      'a',
      'blockquote',
      'span',
      'ul',
      'ol',
      'li',
    ],
    ALLOWED_ATTR: ['href', 'target', 'class', 'data-emoji', 'title', 'onclick'],
  })

  return sanitized
}

/**
 * MarkdownRenderer component
 *
 * Renders markdown with custom extensions for chat messages.
 * Includes HTML sanitization for security.
 *
 * @example
 * <MarkdownRenderer source="**Bold** text with ||spoiler||" inline={true} />
 */
export const MarkdownRenderer: Component<MarkdownRendererProps> = (props) => {
  const html = createMemo(() => renderMarkdown(props.source, props.inline !== false))

  return (
    <span
      class={props.class}
      style={{
        'word-wrap': 'break-word',
        ...props.style,
      }}
      // eslint-disable-next-line solid/no-innerhtml
      innerHTML={html()}
    />
  )
}

/**
 * Default CSS styles for markdown elements
 * These should be included in a global stylesheet
 */
export const markdownStyles = `
/* Markdown Links */
.markdown-renderer a {
  color: ${cssVar('text-link')};
  text-decoration: none;
  transition: ${cssVar('transitions-fast')};
}

.markdown-renderer a:hover {
  color: ${cssVar('text-link-hover')};
  text-decoration: underline;
}

/* Markdown Code */
.markdown-renderer code {
  background-color: ${cssVar('background-tertiary')};
  color: ${cssVar('text-normal')};
  padding: 2px 4px;
  border-radius: ${cssVar('border-radius-sm')};
  font-family: 'Courier New', monospace;
  font-size: 0.9em;
}

.markdown-renderer pre {
  background-color: ${cssVar('background-tertiary')};
  color: ${cssVar('text-normal')};
  padding: 8px;
  border-radius: ${cssVar('border-radius-base')};
  overflow-x: auto;
  margin: 4px 0;
}

.markdown-renderer pre code {
  background-color: transparent;
  padding: 0;
}

/* Markdown Blockquotes */
.markdown-renderer blockquote {
  border-left: 4px solid ${cssVar('border-normal')};
  padding-left: 12px;
  margin: 4px 0;
  color: ${cssVar('text-muted')};
}

/* Spoilers */
.markdown-spoiler {
  background-color: ${cssVar('background-tertiary')};
  color: transparent;
  border-radius: ${cssVar('border-radius-sm')};
  padding: 0 4px;
  cursor: pointer;
  user-select: none;
  transition: ${cssVar('transitions-fast')};
}

.markdown-spoiler:hover {
  background-color: ${cssVar('background-disabled')};
}

.markdown-spoiler.revealed {
  background-color: transparent;
  color: ${cssVar('text-normal')};
  cursor: default;
}

/* Emoji */
.markdown-emoji {
  display: inline-block;
  width: 1.2em;
  height: 1.2em;
  vertical-align: -0.2em;
  background-size: contain;
  background-repeat: no-repeat;
  background-position: center;
}

.markdown-emoji::before {
  content: attr(data-emoji);
  font-size: 1.2em;
}
`
