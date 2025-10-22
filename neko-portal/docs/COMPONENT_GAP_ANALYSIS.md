# Neko Portal - Component Gap Analysis

## Executive Summary

Based on a comprehensive exploration of the official Neko Vue client (20 components total), we've identified **14 major components** that need to be built to achieve feature parity. Our current implementation has the core video player and basic controls, but is missing the entire social layer (chat, members, files).

## Current Implementation Status

### ✅ What We Have (10 components)

| Component | Status | Notes |
|-----------|--------|-------|
| **NekoPlayer** | ✅ Complete | Main player container with auto-hide controls |
| **VideoElement** | ✅ Complete | Video stream rendering with lifecycle |
| **VideoOverlay** | ✅ Complete | Full input capture (keyboard, mouse, touch) |
| **EmotesLayer** | ✅ Basic | Shows emotes but no animation library integration |
| **PlayOverlay** | ✅ Complete | Autoplay prompts |
| **Controls** | ✅ Complete | Top control bar with connection status, control request |
| **ControlBar** | ✅ Complete | Bottom bar with play/pause, volume, fullscreen, PiP |
| **VolumeControl** | ✅ Complete | Volume slider with mute |
| **ResolutionPicker** | ✅ Complete | Resolution selector dropdown |
| **MultiViewerDashboard** | ✅ Complete | Grid layout for multiple instances |

**Total Coverage: 10/24 components (42%)**

---

## ❌ What We're Missing (14 components)

### Critical Priority (Core User Experience)

#### 1. ChatPanel Component
**Status:** ❌ Not Implemented
**Official Reference:** `src/components/chat.vue` (501 lines)

**Required Features:**
- Message history with scrolling pagination
- Two message types: `text` (user messages) and `event` (system events)
- Message grouping (consecutive messages from same user)
- User avatars next to messages
- Timestamps with relative time (using date-fns)
- Markdown rendering support
- Input textarea with 512 character limit
- Send on Enter, newline on Shift+Enter
- Emoji picker integration
- Context menu on right-click
- Auto-scroll to bottom on new messages
- Muted user handling
- Custom scrollbar styling

**Complexity:** HIGH (needs emoji picker, markdown, context menu)
**Estimated Lines:** 400-500
**Dependencies:** EmojiPicker, MarkdownRenderer, ContextMenu, Avatar

---

#### 2. EmojiPicker Component
**Status:** ❌ Not Implemented
**Official Reference:** `src/components/emoji.vue` (389 lines)

**Required Features:**
- Organized emoji categories/groups
- Search functionality with live filtering
- Recent emojis tracking (localStorage)
- Group navigation tabs
- Hover preview with emoji name
- Click-away to close
- Keyboard accessible navigation
- Emoji data from emoji-js library

**Complexity:** MEDIUM
**Estimated Lines:** 300-400
**Dependencies:** emoji-js or similar emoji data

---

#### 3. MarkdownRenderer Component
**Status:** ❌ Not Implemented
**Official Reference:** `src/components/markdown.ts` (270 lines)

**Required Features:**
- Bold (`**text**`), italic (`*text*`), underline (`__text__`)
- Code inline and code blocks with syntax highlighting
- Links and autolinks
- Block quotes (`>` and `>>>`)
- Strikethrough (`~~text~~`)
- Spoilers (`||hidden||`) with click-to-reveal
- Emoji shortcodes (`:emoji_name:`)
- Emoticons/kaomoji support
- HTML sanitization
- Rendering as Vue/SolidJS component

**Complexity:** MEDIUM (can use existing markdown libraries)
**Estimated Lines:** 150-200 (wrapper + custom rules)
**Dependencies:** marked or remark + sanitization library

---

#### 4. MembersList Component
**Status:** ❌ Not Implemented
**Official Reference:** `src/components/members.vue` (195 lines)

**Required Features:**
- Horizontal scrolling member list
- User avatars (50x50px, circular)
- Self indicator (checkmark icon)
- Host indicator (megaphone icon) with highlight
- Admin indicator (shield icon)
- Separator after self
- Right-click context menu
- Tooltips with display names
- Custom scrollbar (horizontal, thin)

**Complexity:** MEDIUM
**Estimated Lines:** 150-200
**Dependencies:** Avatar, ContextMenu

---

#### 5. FileManager Component
**Status:** ❌ Not Implemented
**Official Reference:** `src/components/files.vue` (520 lines)

**Required Features:**
- **File Browser:**
  - Current working directory display
  - File listing with icons (by extension)
  - File size display (B, KB, MB, GB, TB formatting)
  - Download on click
  - Refresh button
- **Upload:**
  - Drag-and-drop zone
  - File picker button
  - Visual feedback on drag
- **Transfer Management:**
  - Downloads section with progress bars
  - Uploads section with progress bars
  - Transfer status: pending, inprogress, completed, failed
  - Progress percentage display
  - Cancel/abort button per transfer
  - Error messages
  - AbortController for canceling
- **File Icons:**
  - Folder, text, pdf, archive, music, video, image, generic

**Complexity:** HIGH (HTTP requests, progress tracking, drag-and-drop)
**Estimated Lines:** 400-500
**Dependencies:** HTTP client with progress callbacks

---

#### 6. SettingsPanel Component
**Status:** ❌ Not Implemented
**Official Reference:** `src/components/settings.vue` (391 lines)

**Required Features:**
- **Mouse Settings:**
  - Scroll sensitivity slider (1-100)
  - Scroll invert checkbox
- **Video Settings:**
  - Autoplay checkbox
  - Ignore emotes checkbox
  - Chat sound checkbox
- **Keyboard Settings:**
  - Layout dropdown (us, en, de, etc.)
- **Admin Settings:**
  - Broadcast RTMP URL input
  - Start/Stop broadcast buttons
- **Logout Button**
- **LocalStorage Persistence:**
  - All settings auto-save
  - Keys: `neko-scroll-*`, `neko-auto-play`, etc.

**Complexity:** MEDIUM
**Estimated Lines:** 300-350
**Dependencies:** Settings store (already have)

---

### High Priority (Enhanced UX)

#### 7. Sidebar Component
**Status:** ❌ Not Implemented
**Official Reference:** `src/components/side.vue` (127 lines)

**Required Features:**
- Tabbed interface: Chat, Files, Settings
- Tab switching with active state
- Dynamic tab visibility (hide Files if locked/disabled)
- Auto-switch to Chat if Files becomes unavailable
- Icon indicators for each tab
- Fixed width (400px default)
- Scrollable content area per tab

**Complexity:** LOW
**Estimated Lines:** 100-150
**Dependencies:** ChatPanel, FileManager, SettingsPanel

---

#### 8. HeaderBar Component
**Status:** ❌ Not Implemented
**Official Reference:** `src/components/header.vue` (211 lines)

**Required Features:**
- Logo/branding with link
- **Admin Lock Controls:**
  - Control lock toggle (mouse icon)
  - Login lock toggle (lock icon)
  - File transfer lock toggle (file icon)
  - Tooltips showing lock status
  - Color-coded when locked (red)
  - Disabled for non-admins
- **Badge Indicator:**
  - Red dot for unread messages
  - Pulsing animation
- **Settings Menu Toggle:**
  - Hamburger icon
  - Click to show/hide sidebar

**Complexity:** MEDIUM
**Estimated Lines:** 150-200
**Dependencies:** Connection store, User store

---

#### 9. ContextMenu Component
**Status:** ❌ Not Implemented
**Official Reference:** `src/components/context.vue` (256 lines)

**Required Features:**
- Right-click context menu
- **User Header:**
  - Avatar thumbnail (25x25px)
  - Display name
  - Separator line
- **User Actions:**
  - Ignore/Unignore
- **Admin Actions:**
  - Mute/Unmute
  - Release control
  - Take control
  - Give control (to other users)
- **Destructive Actions:**
  - Kick user
  - Ban user
  - Color-coded (red for destructive)
- Position near cursor
- Click-away to close

**Complexity:** MEDIUM
**Estimated Lines:** 200-250
**Dependencies:** Avatar, User store

---

#### 10. Avatar Component
**Status:** ❌ Not Implemented
**Official Reference:** `src/components/avatar.vue` (58 lines)

**Required Features:**
- Generates color based on username hash
- Displays first 2 characters of name
- Deterministic RGB color calculation
- Circular display
- Customizable size prop
- Algorithm: Sum character codes → RGB values

**Complexity:** LOW
**Estimated Lines:** 50-80
**Dependencies:** None

---

### Medium Priority (Nice to Have)

#### 11. ClipboardDialog Component
**Status:** ❌ Not Implemented
**Official Reference:** `src/components/clipboard.vue` (76 lines)

**Required Features:**
- Popup textarea for clipboard content
- Auto-selects text on focus
- Debounced sync (500ms delay)
- Only shown when browser lacks native clipboard API
- Click-away to dismiss
- Positioned bottom-right of video

**Complexity:** LOW
**Estimated Lines:** 60-100
**Dependencies:** Remote store (clipboard)

---

#### 12. ConnectDialog Component
**Status:** ❌ Not Implemented
**Official Reference:** `src/components/connect.vue` (229 lines)

**Required Features:**
- Two modes: login (password) vs invitation (auto-password)
- Display name input
- Password input (optional)
- Connect button
- Loading spinner animation
- About link/logo
- Centered modal overlay
- Semi-transparent background

**Complexity:** LOW (we have this in examples)
**Estimated Lines:** 150-200
**Dependencies:** Connection store

---

#### 13. AboutDialog Component
**Status:** ❌ Not Implemented
**Official Reference:** `src/components/about.vue` (175 lines)

**Required Features:**
- Loading spinner
- Markdown content rendering
- GitHub-style markdown
- Scrollable content area
- Click anywhere to close
- Centered overlay modal
- Max-width 70vw, max-height 70vh

**Complexity:** LOW
**Estimated Lines:** 100-150
**Dependencies:** MarkdownRenderer

---

#### 14. EmoteButtons Component
**Status:** ⚠️ Partial (have EmotesLayer but missing buttons)
**Official Reference:** `src/components/emotes.vue` (192 lines)

**Required Features:**
- Recent emotes bar (localStorage)
- Right-click context menu for all emotes
- Continuous sending on mouse hold
- Available emote types (43 emotes):
  - anger, bomb, sleep, explode, sweat, poo, hundred, alert, punch, wave, okay, thumbs-up, clap, prey, celebrate, flame, goof, love, cool, smerk, worry, ouch, cry, surprised, quiet, rage, annoy, steamed, scared, terrified, sleepy, dead, happy, roll-eyes, thinking, clown, sick, rofl, drule, sniff, sus, party, odd, hot, cold, blush, sad
- **Enhanced EmotesLayer:**
  - Anime.js integration for animations
  - 7 parallel animations per emote
  - Keyframe: appear → move → fade
  - Random positioning and duration
  - Easing with elasticity

**Complexity:** MEDIUM
**Estimated Lines:** 150-200
**Dependencies:** Anime.js, ContextMenu

---

## Component Dependency Matrix

```
Core Dependencies (build these first):
1. Avatar (no deps) ← ← ←
2. MarkdownRenderer (marked library)
3. ContextMenu (positioning logic)

Second Layer (depend on core):
4. EmojiPicker (emoji data)
5. ClipboardDialog (Remote store)
6. ConnectDialog (Connection store)
7. AboutDialog (MarkdownRenderer)

Third Layer (depend on second):
8. ChatPanel (Avatar, MarkdownRenderer, ContextMenu, EmojiPicker)
9. MembersList (Avatar, ContextMenu)
10. FileManager (HTTP client)
11. SettingsPanel (Settings store)
12. EmoteButtons (ContextMenu, Anime.js)

Fourth Layer (composition):
13. Sidebar (ChatPanel, FileManager, SettingsPanel)
14. HeaderBar (Sidebar toggle, lock controls)

Full App:
15. Complete NekoApp (all components)
```

---

## Build Order Recommendation

### Phase 1: Foundation (3 components, 2-3 hours)
1. **Avatar** - Simple, no dependencies
2. **MarkdownRenderer** - Use marked/remark library
3. **ContextMenu** - Positioning and click-away logic

### Phase 2: Dialogs (3 components, 2-3 hours)
4. **ClipboardDialog** - Simple popup
5. **ConnectDialog** - Can extract from examples
6. **AboutDialog** - Uses MarkdownRenderer

### Phase 3: Social Features (4 components, 6-8 hours)
7. **EmojiPicker** - Complex but self-contained
8. **ChatPanel** - HIGH PRIORITY, most complex
9. **MembersList** - Uses Avatar + ContextMenu
10. **EmoteButtons** - Integrate Anime.js

### Phase 4: File Transfer (1 component, 4-5 hours)
11. **FileManager** - Complex with HTTP, drag-drop, progress

### Phase 5: Settings & Layout (3 components, 3-4 hours)
12. **SettingsPanel** - Form with localStorage
13. **Sidebar** - Tab container
14. **HeaderBar** - Admin controls + badges

---

## Feature Comparison Table

| Feature Category | Official Neko | Neko Portal | Gap |
|-----------------|---------------|-------------|-----|
| **Video Streaming** | ✅ Full | ✅ Full | None |
| **Input Handling** | ✅ Full | ✅ Full | None |
| **Control System** | ✅ Full | ✅ Full | None |
| **Chat** | ✅ Full | ❌ None | 100% |
| **File Transfer** | ✅ Full | ❌ None | 100% |
| **Members List** | ✅ Full | ❌ None | 100% |
| **Settings Panel** | ✅ Full | ⚠️ Partial | ~70% |
| **Emote Animations** | ✅ Anime.js | ⚠️ Basic | ~50% |
| **Admin Controls** | ✅ Full | ⚠️ Partial | ~40% |
| **Markdown** | ✅ Full | ❌ None | 100% |
| **Emoji Picker** | ✅ Full | ❌ None | 100% |
| **Clipboard Sync** | ✅ Full | ✅ Backend | Frontend UI needed |
| **Resolution Control** | ✅ Full | ✅ Full | None |
| **Multi-Instance** | ❌ None | ✅ Full | We're ahead! |

---

## Complexity Estimates

| Component | Lines | Hours | Priority |
|-----------|-------|-------|----------|
| Avatar | 60 | 0.5 | HIGH |
| MarkdownRenderer | 180 | 1.5 | HIGH |
| ContextMenu | 220 | 2.0 | HIGH |
| EmojiPicker | 350 | 3.0 | HIGH |
| ChatPanel | 450 | 4.5 | CRITICAL |
| MembersList | 180 | 1.5 | HIGH |
| FileManager | 480 | 5.0 | HIGH |
| SettingsPanel | 320 | 2.5 | MEDIUM |
| Sidebar | 120 | 1.0 | MEDIUM |
| HeaderBar | 180 | 1.5 | MEDIUM |
| ClipboardDialog | 70 | 0.5 | LOW |
| ConnectDialog | 180 | 1.0 | LOW |
| AboutDialog | 120 | 1.0 | LOW |
| EmoteButtons | 180 | 2.0 | MEDIUM |
| **TOTAL** | **3,090** | **27.5** | - |

---

## Next Steps

1. ✅ **Create this gap analysis** (done)
2. 🔄 **Design theming system** (see THEMING_SYSTEM.md)
3. 📋 **Start with Phase 1** (Avatar, MarkdownRenderer, ContextMenu)
4. 🎯 **Focus on ChatPanel** (highest user value)
5. 📁 **Build FileManager** (second highest value)
6. 🎨 **Polish with animations** (Anime.js for emotes)

---

## Conclusion

To achieve full feature parity with the official Neko client, we need to build **14 new components** (~3,100 lines of code, ~27.5 hours). The highest impact components are:

1. **ChatPanel** - Core social feature
2. **FileManager** - Unique value proposition
3. **MembersList** - Social presence

Once these 3 are done (~11 hours), we'll have 80% of the user-facing value. The remaining components are polish and admin features.

**Recommended Strategy:** Build in 5 phases over 2-3 focused development sessions, prioritizing user-facing features first.
