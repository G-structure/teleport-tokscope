/**
 * Semantic Analyzer Plugin
 * AI-powered page type inference and semantic analysis
 */

import type { Page } from 'playwright'
import type { AnalyzerPlugin, SemanticAnalysis, ElementInspector, Bounds } from '../types.js'

export class SemanticAnalyzerPlugin implements AnalyzerPlugin {
  name = 'semantic'
  version = '1.0.0'
  dependencies = ['forms', 'buttons', 'links']

  async analyze(page: Page, inspector: ElementInspector): Promise<SemanticAnalysis> {
    // Get results from other analyzers
    const forms = inspector.cache.get('forms') || []
    const buttons = inspector.cache.get('buttons') || []
    const links = inspector.cache.get('links') || []

    // Basic semantic flags
    const hasLogin =
      forms.some((f: any) => f.intent === 'login') ||
      buttons.some((b: any) => b.text.toLowerCase().includes('login'))

    const hasSearch =
      forms.some((f: any) => f.intent === 'search') ||
      links.some((l: any) => l.href.includes('/search'))

    const hasCheckout =
      forms.some((f: any) => f.intent === 'checkout') ||
      buttons.some((b: any) => b.text.toLowerCase().includes('checkout'))

    // Detect main content area
    const mainContentArea = await this.detectMainContentArea(page)

    // Infer page type
    const pageType = this.inferPageType({ hasLogin, hasSearch, hasCheckout, forms, buttons })

    // Detect data patterns
    const dataPatterns = await this.detectDataPatterns(page, inspector)

    // Primary action
    const primaryAction = this.detectPrimaryAction(buttons)

    // AI insights
    const aiInsights = await this.getAIInsights(page, {
      hasLogin,
      hasSearch,
      hasCheckout,
      pageType,
      dataPatterns,
    })

    return {
      pageType,
      hasLogin,
      hasSearch,
      hasCheckout,
      mainContentArea,
      primaryAction,
      dataPatterns,
      aiInsights,
    }
  }

  private async detectMainContentArea(page: Page): Promise<Bounds | undefined> {
    // Try semantic HTML first
    const candidates = await page.$$('main, [role="main"], article, .content, #content')

    if (candidates.length === 0) return undefined

    // Find largest visible element
    let largestArea = 0
    let largestBounds: Bounds | undefined

    for (const candidate of candidates) {
      const box = await candidate.boundingBox()
      if (!box) continue

      const area = box.width * box.height

      // Must be reasonably visible
      if (area > 10000 && area > largestArea) {
        largestArea = area
        largestBounds = {
          x: box.x,
          y: box.y,
          width: box.width,
          height: box.height,
        }
      }
    }

    return largestBounds
  }

  private inferPageType(context: any): SemanticAnalysis['pageType'] {
    if (context.hasLogin && !context.hasCheckout) return 'login'
    if (context.hasCheckout) return 'product'
    if (context.hasSearch && context.forms.some((f: any) => f.intent === 'search')) {
      return 'search-results'
    }

    // Detect article/blog post
    const hasArticleStructure = context.buttons.some(
      (b: any) =>
        b.text.toLowerCase().includes('share') || b.text.toLowerCase().includes('comment')
    )

    if (hasArticleStructure) return 'article'

    // Detect list pages (many similar items)
    if (context.dataPatterns && context.dataPatterns.length > 0) {
      return 'list'
    }

    return 'unknown'
  }

  private async detectDataPatterns(page: Page, inspector: ElementInspector): Promise<any[]> {
    const patterns: any[] = []

    // Detect lists
    const listContainers = await page.$$('ul, ol, .list, [class*="grid"], [class*="items"]')

    for (const container of listContainers) {
      const items = await container.$$('li, .item, [class*="card"], [class*="post"]')

      if (items.length >= 3) {
        // Potential pattern
        const box = await container.boundingBox()
        if (!box) continue

        const containerMeta = await inspector.getElementAtPoint({
          x: box.x + box.width / 2,
          y: box.y + box.height / 2,
        })

        if (containerMeta) {
          patterns.push({
            type: this.inferPatternType(containerMeta),
            container: containerMeta,
            itemCount: items.length,
          })
        }
      }
    }

    return patterns
  }

  private inferPatternType(container: any): 'list' | 'grid' | 'table' {
    const classes = container.classes.join(' ').toLowerCase()

    if (classes.includes('grid')) return 'grid'
    if (classes.includes('table')) return 'table'

    return 'list'
  }

  private detectPrimaryAction(buttons: any[]): string | undefined {
    // Priority keywords
    const primaryKeywords = [
      'sign up',
      'get started',
      'buy now',
      'subscribe',
      'download',
      'learn more',
      'try free',
      'join',
    ]

    for (const keyword of primaryKeywords) {
      const match = buttons.find((b: any) => b.text.toLowerCase().includes(keyword))
      if (match) return match.text
    }

    // Fallback to first prominent button
    return buttons[0]?.text
  }

  private async getAIInsights(page: Page, context: any): Promise<SemanticAnalysis['aiInsights']> {
    // Get page metadata
    const pageContent = await page.evaluate(() => ({
      title: document.title,
      headings: Array.from(document.querySelectorAll('h1, h2')).map((h) => h.textContent?.trim()),
      description: document.querySelector('meta[name="description"]')?.getAttribute('content'),
      url: window.location.href,
    }))

    const suggestions: string[] = []

    // Generate suggestions based on page type
    switch (context.pageType) {
      case 'login':
        suggestions.push('This appears to be a login or authentication page')
        suggestions.push('Recommend extracting: email/username input, password input, login button')
        suggestions.push('Consider setting up QR code detection if available')
        break

      case 'product':
        suggestions.push('This appears to be an e-commerce product or checkout page')
        suggestions.push('Recommend extracting: product details, price, add to cart button')
        suggestions.push('Monitor network requests for cart/checkout API calls')
        break

      case 'list':
        suggestions.push('This appears to be a list/feed page with repeated items')
        suggestions.push(`Detected ${context.dataPatterns.length} data patterns`)
        suggestions.push('Recommend extracting: item titles, links, metadata from each card')
        suggestions.push('Consider implementing infinite scroll handling')
        break

      case 'search-results':
        suggestions.push('This appears to be a search results page')
        suggestions.push('Recommend extracting: search query, result count, result items')
        break

      case 'article':
        suggestions.push('This appears to be an article or blog post')
        suggestions.push('Recommend extracting: title, author, content, publish date')
        break

      case 'dashboard':
        suggestions.push('This appears to be a user dashboard')
        suggestions.push('Recommend extracting: user info, navigation menu, widgets')
        break
    }

    // Add pattern-specific suggestions
    if (context.dataPatterns && context.dataPatterns.length > 0) {
      suggestions.push(`Detected ${context.dataPatterns.length} repeated patterns for bulk extraction`)
    }

    // Calculate confidence based on available signals
    let confidence = 0.5

    if (context.hasLogin || context.hasCheckout || context.hasSearch) {
      confidence += 0.2
    }

    if (context.dataPatterns && context.dataPatterns.length > 0) {
      confidence += 0.2
    }

    if (pageContent.title || pageContent.description) {
      confidence += 0.1
    }

    return {
      intent: `Page appears to be a ${context.pageType} page`,
      confidence: Math.min(confidence, 1.0),
      suggestions,
    }
  }
}
