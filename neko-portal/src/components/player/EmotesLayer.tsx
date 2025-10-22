/**
 * EmotesLayer - Animated emote overlays
 *
 * Displays emotes as animated overlays that appear and fade out.
 * Emotes are sent via chat and displayed in random positions with animations.
 */
import { Component, For, onMount } from 'solid-js'
import { useChatStore } from '../../stores'

export interface EmotesLayerProps {
  class?: string
}

export const EmotesLayer: Component<EmotesLayerProps> = (props) => {
  const chat = useChatStore()

  /**
   * Handle emote animation completion - remove from store
   */
  const handleAnimationEnd = (emoteId: string) => {
    chat.delEmote(emoteId)
  }

  /**
   * Get random position for emote (within safe bounds)
   */
  const getRandomPosition = () => {
    // Position within 10-90% of viewport to avoid edges
    return {
      left: `${10 + Math.random() * 80}%`,
      top: `${10 + Math.random() * 80}%`,
    }
  }

  return (
    <div class={`neko-emotes-layer ${props.class || ''}`} style={{ 'pointer-events': 'none' }}>
      <For each={Object.entries(chat.state.emotes)}>
        {([id, emote]) => {
          const position = getRandomPosition()

          return (
            <div
              class="neko-emote"
              style={{
                position: 'absolute',
                left: position.left,
                top: position.top,
                'font-size': '3rem',
                animation: 'emote-bounce 2s ease-out forwards',
                'pointer-events': 'none',
              }}
              onAnimationEnd={() => handleAnimationEnd(id)}
            >
              {/* For now, display emote type as text.
                  In production, map to emoji or image */}
              {getEmoteDisplay(emote.type)}
            </div>
          )
        }}
      </For>

      <style>{`
        @keyframes emote-bounce {
          0% {
            transform: scale(0) translateY(0);
            opacity: 0;
          }
          20% {
            transform: scale(1.2) translateY(-20px);
            opacity: 1;
          }
          40% {
            transform: scale(1) translateY(0);
            opacity: 1;
          }
          100% {
            transform: scale(1) translateY(-50px);
            opacity: 0;
          }
        }
      `}</style>
    </div>
  )
}

/**
 * Map emote types to emoji or text
 * This can be expanded with custom emote images
 */
function getEmoteDisplay(type: string): string {
  const emoteMap: Record<string, string> = {
    wave: '👋',
    thumbsup: '👍',
    thumbsdown: '👎',
    heart: '❤️',
    laugh: '😂',
    smile: '😊',
    sad: '😢',
    angry: '😠',
    surprised: '😮',
    cool: '😎',
    party: '🎉',
    fire: '🔥',
    star: '⭐',
    clap: '👏',
  }

  return emoteMap[type] || type
}
