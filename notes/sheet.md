# Creator Sheet Component Layout

## UI/UX Problem: Adding Tagging System to Fixed Header Component

### Problem Statement

I'm implementing a tagging/note system for a creator management dashboard where users need to add contextual notes (e.g., "busy with school for...", "bullish on creator", "creator still onboarding") to individual creators. The challenge is integrating this into a **fixed header section** of a sliding sheet component (`Sheet` from Radix UI) without disrupting the existing layout hierarchy or causing overflow issues.

### Current Architecture

**Component Structure:**
```typescript
<Sheet> // Radix UI Sheet, slides in from right, maxWidth: 640px
  <SheetContent style={{ height: '100vh', padding: 0, flexDirection: 'column' }}>
    <FixedHeader> // position: relative, doesn't scroll
      <SheetHeader>
        <SheetTitle>
          <CreatorName />
          <StatusBadge />
          <CreatedDate />
          {/* PROPOSED: Tags go here */}
        </SheetTitle>
        <TotalEarnings />
        <SummaryGrid2x2 />
      </SheetHeader>
    </FixedHeader>
    <ScrollArea style={{ flex: 1 }}> // Scrollable content
      <VideoList />
    </ScrollArea>
  </SheetContent>
</Sheet>
```

**Current Header Constraints:**
- **Fixed height**: Header doesn't scroll, content below does
- **Padding**: `14px 40px 14px 18px` (top, right, bottom, left)
- **Gap spacing**: `12px` between SheetHeader children, `6px` within SheetTitle
- **Typography hierarchy**: 
  - Name: `18px/600`
  - Status badge: `12px/500` (pill shape, inline-flex)
  - Created date: `12px` (muted)
- **Flex layout**: `flexDirection: 'column'` with `gap: '12px'`
- **Width constraint**: `maxWidth: 640px` on SheetContent

### Technical Challenges

#### 1. **Vertical Space Constraints**

The fixed header has limited vertical space. Adding tags increases header height, which:
- Reduces available scroll area for video list
- May cause header overflow on smaller viewports (< 600px height)
- Breaks the visual balance between fixed header and scrollable content

**Current header height calculation:**
```
≈ 14px (top padding)
+ 18px (name)
+ 6px (gap)
+ 12px (created date)
+ 12px (gap)
+ 18px (total earnings label + value)
+ 12px (gap)
+ ~80px (summary grid 2x2)
+ 14px (bottom padding)
≈ 186px minimum
```

**With tags:**
```
+ 4px (margin-top)
+ ~24px (tag chip, single line)
+ ~8px (gap if multiple tags wrap)
≈ +36px minimum, +60px if tags wrap
```

#### 2. **Horizontal Space Constraints**

Tags need to fit within:
- **Available width**: `640px - 18px (left padding) - 40px (right padding) = 582px`
- **Competing elements**: Name + Status badge already consume ~200-300px
- **Wrap behavior**: Tags must wrap gracefully without breaking layout

**Current flex-wrap behavior:**
```typescript
<div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
  <CreatorName /> // ~100-200px variable width
  <StatusBadge /> // ~60-80px fixed width
  {/* Tags would go here */}
</div>
```

**Problem**: If tags are in the same flex container as name/badge:
- Tags may wrap below name, creating awkward vertical alignment
- Tags may push status badge to next line
- Inconsistent visual hierarchy

#### 3. **State Management & Persistence**

Tags need to:
- **Save immediately** on edit (no explicit save button for UX)
- **Update optimistically** in local state
- **Persist to Supabase** without blocking UI
- **Handle errors gracefully** (network failures, validation)

**Current data flow:**
```typescript
Creator → Supabase → loadCreatorsFromSupabase() → useCreators hook → Component
```

**Proposed flow:**
```typescript
User edits tag → Optimistic update → Debounced save → Supabase → Error handling
```

**Technical considerations:**
- Debounce delay: 500ms? 1000ms?
- Optimistic update rollback on error
- Loading state during save
- Concurrent edit conflicts (if multiple tabs open)

#### 4. **Edit Interaction Patterns**

**Option A: Inline Editing**
```typescript
// Click tag → becomes input field → blur/enter saves
<Tag onClick={setEditing(true)}>
  {editing ? <Input /> : tagText}
</Tag>
```

**Problems:**
- Input field width must match tag width (awkward UX)
- Focus management (focus trap in Sheet)
- Escape key handling
- Click-outside-to-cancel behavior

**Option B: Popover/Dropdown**
```typescript
// Click tag → Popover opens → edit → close saves
<Popover>
  <PopoverTrigger><Tag /></PopoverTrigger>
  <PopoverContent><Input /></PopoverContent>
</Popover>
```

**Problems:**
- Popover positioning (Sheet is already a portal, nested portals?)
- Z-index conflicts with Sheet overlay
- Mobile touch interactions
- Accessibility (focus trap, keyboard navigation)

**Option C: Separate Edit Mode**
```typescript
// Click edit icon → entire tag section becomes editable
{editing ? <TagEditor /> : <TagDisplay />}
```

**Problems:**
- More complex state management
- Visual "mode switch" may be jarring
- More code complexity

#### 5. **Responsive Design**

**Breakpoints to consider:**
- **Desktop**: 640px width, plenty of space
- **Tablet**: 640px width, but shorter height (768px viewport)
- **Mobile**: < 640px width (Sheet becomes full-width), < 600px height

**Mobile-specific issues:**
- Virtual keyboard may cover input field
- Touch targets (tags should be ≥44px height)
- Horizontal scrolling if tags overflow

#### 6. **Accessibility (a11y)**

**Requirements:**
- **Keyboard navigation**: Tab to tag, Enter to edit, Escape to cancel
- **Screen reader**: Announce tag value, edit state, save status
- **Focus management**: Focus trap within Sheet, return focus after edit
- **ARIA labels**: `aria-label`, `aria-live` for dynamic updates

**Implementation:**
```typescript
<div
  role="button"
  tabIndex={0}
  aria-label={`Tag: ${tagText}. Click to edit.`}
  aria-live="polite"
  onKeyDown={(e) => {
    if (e.key === 'Enter') startEditing();
    if (e.key === 'Escape') cancelEditing();
  }}
>
```

#### 7. **Performance Considerations**

**Re-render optimization:**
- Tags in fixed header → re-renders don't affect scrollable video list (good)
- But: Tag edits trigger parent re-renders
- Need `React.memo` on Tag component?
- Debounced saves prevent excessive API calls

**Memory:**
- Tag state in component vs. global state (useCreators hook)
- If tags stored in Creator object, entire creator list re-renders on tag edit

**Current state management:**
```typescript
// In creators/page.tsx
const { creators, updateCreator } = useCreators();

// updateCreator dispatches to reducer
// This updates entire creators array
// May cause re-render of table if tags shown there
```

#### 8. **Data Model Design**

**Option 1: Single note field**
```typescript
interface Creator {
  note?: string; // "busy with school for 2 weeks"
}
```

**Pros:**
- Simple, single source of truth
- Easy to query/filter
- Minimal DB schema change

**Cons:**
- Can't have multiple tags
- Less flexible

**Option 2: Tags array**
```typescript
interface Creator {
  tags?: string[]; // ["busy with school", "bullish"]
}
```

**Pros:**
- Multiple tags
- Can filter by tag
- More flexible

**Cons:**
- More complex UI (add/remove tags)
- Array operations in DB (PostgreSQL array or JSONB)
- Need tag management UI

**Option 3: Structured notes**
```typescript
interface Creator {
  notes?: {
    status?: string; // "busy with school for 2 weeks"
    tags?: string[]; // ["bullish", "onboarding"]
  };
}
```

**Pros:**
- Most flexible
- Can add metadata (timestamps, author)

**Cons:**
- Over-engineered for current needs
- Complex migration

#### 9. **Database Schema Migration**

**Current Supabase schema:**
```sql
CREATE TABLE creators (
  id UUID PRIMARY KEY,
  name TEXT,
  -- ... other fields
  start_date TEXT
);
```

**Migration needed:**
```sql
-- Option 1: Simple
ALTER TABLE creators ADD COLUMN note TEXT;

-- Option 2: Array
ALTER TABLE creators ADD COLUMN tags TEXT[];

-- Option 3: JSONB (most flexible)
ALTER TABLE creators ADD COLUMN notes JSONB;
```

**Considerations:**
- **Indexing**: If filtering by tags, need GIN index on array/JSONB
- **Null handling**: `NULL` vs empty array `[]` vs empty string `''`
- **Migration rollback**: Need down migration

#### 10. **Visual Design Constraints**

**Design token consistency:**
```typescript
// Current tokens used in header
colors.text.muted      // #828282
colors.text.label      // #363636
colors.background.hover // #F0F0F0
colors.border.light    // #E6E6E6
```

**Tag styling should:**
- Match existing badge style (status badge)
- Be visually distinct but not overwhelming
- Use consistent spacing (gap: 6px or 8px)
- Have hover state for edit affordance

**Proposed tag style:**
```typescript
{
  display: 'inline-flex',
  alignItems: 'center',
  gap: '4px',
  borderRadius: '9999px',
  backgroundColor: colors.background.sidebar, // #F9F9F9
  border: `1px solid ${colors.border.light}`,
  padding: '2px 8px',
  fontSize: '11px',
  fontWeight: 400,
  color: colors.text.muted,
  cursor: 'pointer',
  transition: 'all 0.2s ease',
  // Hover: slightly darker background, show edit icon
}
```

### Proposed Solution Architecture

**Recommended approach: Single editable note field with inline editing**

**Placement:**
```typescript
<SheetTitle>
  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
      <CreatorName />
      <StatusBadge />
    </div>
    <Text>Created: {date}</Text>
    {/* NEW: Tags section on separate line */}
    <div style={{ 
      marginTop: '2px', 
      display: 'flex', 
      alignItems: 'center', 
      gap: '6px',
      minHeight: '20px' // Prevent layout shift when empty
    }}>
      <TagEditor creatorId={creator.id} note={creator.note} />
    </div>
  </div>
</SheetTitle>
```

**Component structure:**
```typescript
function TagEditor({ creatorId, note }: { creatorId: string; note?: string }) {
  const [isEditing, setIsEditing] = useState(false);
  const [value, setValue] = useState(note || '');
  const [isSaving, setIsSaving] = useState(false);
  const { updateCreator } = useCreators();
  
  const handleSave = useCallback(
    debounce(async (newNote: string) => {
      setIsSaving(true);
      try {
        await saveCreatorNote(creatorId, newNote);
        updateCreator(creatorId, { note: newNote });
      } catch (error) {
        // Rollback optimistic update
        setValue(note || '');
        toast.error('Failed to save note');
      } finally {
        setIsSaving(false);
      }
    }, 500),
    [creatorId, note, updateCreator]
  );
  
  // Render logic...
}
```

**Key implementation details:**
1. **Separate line**: Prevents wrapping issues with name/badge
2. **minHeight**: Prevents layout shift when empty
3. **Debounced save**: Reduces API calls
4. **Optimistic update**: Immediate UI feedback
5. **Error handling**: Rollback on failure

### Open Questions

1. **Should tags appear in the main creators table?** If yes, need column definition, filtering, sorting
2. **Character limit?** Prevent extremely long notes from breaking layout
3. **Rich text?** Markdown? Links? Or plain text only?
4. **History/audit trail?** Track who added/changed tags and when?
5. **Bulk operations?** Add same tag to multiple creators?

### Edge Cases to Handle

1. **Empty state**: Show "+ Add note" placeholder
2. **Very long note**: Truncate with ellipsis, show full on hover/click
3. **Concurrent edits**: Last write wins? Or conflict resolution?
4. **Network offline**: Queue saves, sync when online
5. **Sheet closes during edit**: Save on close? Cancel?
6. **Special characters**: Sanitize input? Escape HTML?
7. **Rapid typing**: Debounce prevents excessive saves, but may lose data if user closes quickly

### Performance Metrics to Monitor

- **Header height**: Should stay < 250px on desktop
- **Save latency**: < 200ms for optimistic update, < 1s for DB save
- **Re-render count**: Tag edit shouldn't cause > 2 re-renders
- **API calls**: Max 1 save per 500ms debounce window

---

## Current Layout Reference

```
┌─────────────────────────────────────────────────────────────────────────┐
│ Sheet (Right-side sliding panel, maxWidth: 640px, full height)          │
│                                                                           │
│ ┌─────────────────────────────────────────────────────────────────────┐ │
│ │ SheetContent (flex column, height: 100vh, padding: 0)              │ │
│ │                                                                       │ │
│ │ ┌─────────────────────────────────────────────────────────────────┐ │ │
│ │ │ FIXED HEADER (doesn't scroll)                                   │ │ │
│ │ │ borderBottom, backgroundColor: white, padding: 14px 40px 14px 18px│ │ │
│ │ │                                                                   │ │ │
│ │ │ ┌─────────────────────────────────────────────────────────────┐ │ │ │
│ │ │ │ SheetHeader (flex column, gap: 12px)                      │ │ │ │
│ │ │ │                                                             │ │ │ │
│ │ │ │ ┌─────────────────────────────────────────────────────────┐ │ │ │ │
│ │ │ │ │ SheetTitle                                              │ │ │ │ │
│ │ │ │ │                                                         │ │ │ │ │
│ │ │ │ │ ┌─────────────────────────────────────────────────────┐ │ │ │ │ │
│ │ │ │ │ │ Row 1: Creator Name + Status Badge                 │ │ │ │ │ │
│ │ │ │ │ │   - Creator Name (18px, bold, text-label)          │ │ │ │ │ │
│ │ │ │ │ │   - Status Badge (pill shape)                      │ │ │ │ │ │
│ │ │ │ │ │     └─ Animated Dot (5px, pulsing)                 │ │ │ │ │ │
│ │ │ │ │ │     └─ Status Label ("Active"/"Trial"/"Attention") │ │ │ │ │ │
│ │ │ │ │ └─────────────────────────────────────────────────────┘ │ │ │ │ │
│ │ │ │ │                                                         │ │ │ │ │
│ │ │ │ │ ┌─────────────────────────────────────────────────────┐ │ │ │ │ │
│ │ │ │ │ │ Row 2: Created Date                                 │ │ │ │ │ │
│ │ │ │ │ │   "Created: January 15" (12px, muted)               │ │ │ │ │ │
│ │ │ │ │ └─────────────────────────────────────────────────────┘ │ │ │ │ │
│ │ │ │ │                                                         │ │ │ │ │
│ │ │ │ │ ┌─────────────────────────────────────────────────────┐ │ │ │ │ │
│ │ │ │ │ │ Row 3: Tags/Notes (NEW - PROPOSED)                 │ │ │ │ │ │
│ │ │ │ │ │   [🏷️ busy with school...] [✏️]                   │ │ │ │ │ │
│ │ │ │ │ └─────────────────────────────────────────────────────┘ │ │ │ │ │
│ │ │ │ └─────────────────────────────────────────────────────────┘ │ │ │ │
│ │ │ │                                                             │ │ │ │
│ │ │ │ ┌─────────────────────────────────────────────────────────┐ │ │ │ │
│ │ │ │ │ Total Earnings Section (flex column, gap: 12px)         │ │ │ │ │
│ │ │ │ │                                                         │ │ │ │ │
│ │ │ │ │ ┌─────────────────────────────────────────────────────┐ │ │ │ │ │
│ │ │ │ │ │ Label: "Total Earnings" (12px, muted)              │ │ │ │ │ │
│ │ │ │ │ │ Amount: "$1,234" (18px, bold, text-label)          │ │ │ │ │ │
│ │ │ │ │ │ Subtext: "(1.2K views × $2 CPM)" (11px, muted)     │ │ │ │ │ │
│ │ │ │ │ └─────────────────────────────────────────────────────┘ │ │ │ │ │
│ │ │ │ └─────────────────────────────────────────────────────────┘ │ │ │ │
│ │ │ └─────────────────────────────────────────────────────────────┘ │ │ │
│ │ │                                                                   │ │ │
│ │ │ ┌─────────────────────────────────────────────────────────────┐ │ │ │
│ │ │ │ Summary Grid (2x2 grid, gap: 14px)                        │ │ │ │
│ │ │ │ borderRadius: 6px, border, backgroundColor: sidebar          │ │ │ │
│ │ │ │ padding: 14px                                               │ │ │ │
│ │ │ │                                                             │ │ │ │
│ │ │ │ ┌──────────────────────┐  ┌──────────────────────┐         │ │ │ │
│ │ │ │ │ Card 1: Week's Views │  │ Card 2: Videos       │         │ │ │ │
│ │ │ │ │                     │  │      Tracked         │         │ │ │ │
│ │ │ │ │ Label (10px,        │  │ Label (10px,         │         │ │ │ │
│ │ │ │ │  uppercase, muted)   │  │  uppercase, muted)   │         │ │ │ │
│ │ │ │ │ Value (15px, bold)  │  │ Value (15px, bold)   │         │ │ │ │
│ │ │ │ │ Subtext (11px,      │  │ Subtext (11px,       │         │ │ │ │
│ │ │ │ │  italic, muted)     │  │  italic, muted)     │         │ │ │ │
│ │ │ │ └──────────────────────┘  └──────────────────────┘         │ │ │ │
│ │ │ │                                                             │ │ │ │
│ │ │ │ ┌──────────────────────┐  ┌──────────────────────┐         │ │ │ │
│ │ │ │ │ Card 3: Week's      │  │ Card 4: Total Views  │         │ │ │ │
│ │ │ │ │      Earnings       │  │                      │         │ │ │ │
│ │ │ │ │                     │  │                      │         │ │ │ │
│ │ │ │ │ Label (10px,        │  │ Label (10px,         │         │ │ │ │
│ │ │ │ │  uppercase, muted)   │  │  uppercase, muted)   │         │ │ │ │
│ │ │ │ │ Value (15px, bold)  │  │ Value (15px, bold)   │         │ │ │ │
│ │ │ │ │ Subtext (11px,      │  │ Subtext (11px,      │         │ │ │ │
│ │ │ │ │  italic, muted)     │  │  italic, muted)     │         │ │ │ │
│ │ │ │ └──────────────────────┘  └──────────────────────┘         │ │ │ │
│ │ │ └─────────────────────────────────────────────────────────────┘ │ │ │
│ │ └───────────────────────────────────────────────────────────────────┘ │ │
│ │                                                                       │ │
│ │ ┌───────────────────────────────────────────────────────────────────┐ │ │
│ │ │ SCROLLABLE CONTENT (ScrollArea, flex: 1)                        │ │ │
│ │ │ padding: 18px 24px                                                │ │ │
│ │ │                                                                   │ │ │
│ │ │ ┌─────────────────────────────────────────────────────────────┐ │ │ │
│ │ │ │ Section: "Earnings This Month — Week {currentWeek}"        │ │ │ │
│ │ │ │                                                             │ │ │ │
│ │ │ │ ┌─────────────────────────────────────────────────────────┐ │ │ │ │
│ │ │ │ │ Section Header (13px, bold, text-label)               │ │ │ │ │
│ │ │ │ └─────────────────────────────────────────────────────────┘ │ │ │ │
│ │ │ │                                                             │ │ │ │
│ │ │ │ ┌─────────────────────────────────────────────────────────┐ │ │ │ │
│ │ │ │ │ Video List (flex column, gap: 8px)                     │ │ │ │ │
│ │ │ │ │                                                         │ │ │ │ │
│ │ │ │ │ ┌─────────────────────────────────────────────────────┐ │ │ │ │ │
│ │ │ │ │ │ Video Card 1 (Card component)                      │ │ │ │ │ │
│ │ │ │ │ │   ┌─────────────────────────────────────────────┐   │ │ │ │ │ │
│ │ │ │ │ │   │ Video Info Section                          │   │ │ │ │ │ │
│ │ │ │ │ │   │   - Video Title (link, 13px, bold, blue)   │   │ │ │ │ │ │
│ │ │ │ │ │   │   - Posted Date (10px, muted)              │   │ │ │ │ │ │
│ │ │ │ │ │   │   - Total Views (10px, text-label)         │   │ │ │ │ │ │
│ │ │ │ │ │   └─────────────────────────────────────────────┘   │ │ │ │ │ │
│ │ │ │ │ │                                                       │ │ │ │ │ │
│ │ │ │ │ │   ┌─────────────────────────────────────────────┐   │ │ │ │ │ │
│ │ │ │ │ │   │ Accordion: Payout Breakdown                 │   │ │ │ │ │ │
│ │ │ │ │ │   │   ┌─────────────────────────────────────┐   │   │ │ │ │ │ │
│ │ │ │ │ │   │   │ AccordionTrigger                    │   │   │ │ │ │ │ │
│ │ │ │ │ │   │   │   "Payout Breakdown" (10px, bold)   │   │   │ │ │ │ │ │
│ │ │ │ │ │   │   └─────────────────────────────────────┘   │   │ │ │ │ │ │
│ │ │ │ │ │   │                                             │   │ │ │ │ │ │
│ │ │ │ │ │   │   ┌─────────────────────────────────────┐   │   │ │ │ │ │ │
│ │ │ │ │ │   │   │ AccordionContent (collapsed by       │   │   │ │ │ │ │ │
│ │ │ │ │ │   │   │  default, expands on click)             │   │   │ │ │ │ │ │
│ │ │ │ │ │   │   │                                         │   │   │ │ │ │ │ │
│ │ │ │ │ │   │   │ Week-by-week breakdown:               │   │   │ │ │ │ │ │
│ │ │ │ │ │   │   │   Week 1: 0 → 1,000 (+1,000 views)   │   │   │ │ │ │ │ │
│ │ │ │ │ │   │   │   Week 2: 1,000 → 2,500 (+1,500)     │   │   │ │ │ │ │ │
│ │ │ │ │ │   │   │   Week 3: 2,500 → 5,000 (+2,500)     │   │   │ │ │ │ │ │
│ │ │ │ │ │   │   │   ...                                  │   │   │ │ │ │ │ │
│ │ │ │ │ │   │   │                                         │   │   │ │ │ │ │ │
│ │ │ │ │ │   │   │ Total Earned: $1,234                  │   │   │ │ │ │ │ │
│ │ │ │ │ │   │   │ Already Paid (Weeks 1-2): -$500       │   │   │ │ │ │ │ │
│ │ │ │ │ │   │   │                                         │   │   │ │ │ │ │ │
│ │ │ │ │ │   │   │ Week 3 Pay: $734                       │   │   │ │ │ │ │ │
│ │ │ │ │ │   │   │   (2,500 → 5,000 = +2,500 views)      │   │   │ │ │ │ │ │
│ │ │ │ │ │   │   └─────────────────────────────────────┘   │   │ │ │ │ │ │
│ │ │ │ │ │   └─────────────────────────────────────────────┘   │ │ │ │ │ │
│ │ │ │ │ └─────────────────────────────────────────────────────┘ │ │ │ │ │
│ │ │ │ │                                                         │ │ │ │ │
│ │ │ │ │ ┌─────────────────────────────────────────────────────┐ │ │ │ │ │
│ │ │ │ │ │ Video Card 2 (same structure as Card 1)            │ │ │ │ │ │
│ │ │ │ │ └─────────────────────────────────────────────────────┘ │ │ │ │ │
│ │ │ │ │                                                         │ │ │ │ │
│ │ │ │ │ ┌─────────────────────────────────────────────────────┐ │ │ │ │ │
│ │ │ │ │ │ Video Card 3 (same structure)                       │ │ │ │ │ │
│ │ │ │ │ └─────────────────────────────────────────────────────┘ │ │ │ │ │
│ │ │ │ │                                                         │ │ │ │ │
│ │ │ │ │ ... (more video cards as needed)                       │ │ │ │ │
│ │ │ │ └─────────────────────────────────────────────────────────┘ │ │ │ │
│ │ │ └─────────────────────────────────────────────────────────────┘ │ │ │
│ │ └───────────────────────────────────────────────────────────────────┘ │ │
│ └───────────────────────────────────────────────────────────────────────┘ │
└───────────────────────────────────────────────────────────────────────────┘
```

## Layout Breakdown

### Fixed Header Section (Non-scrollable)
- **Position**: Top of sheet, fixed
- **Background**: White (#ffffff)
- **Border**: Bottom border (1px solid)
- **Padding**: 14px vertical, 40px right, 18px left
- **Contains**:
  1. Creator name + status badge
  2. Created date
  3. **NEW: Tags/Notes section (proposed)**
  4. Total earnings display
  5. 2x2 summary grid (Week's Views, Videos Tracked, Week's Earnings, Total Views)

### Scrollable Content Section
- **Position**: Below fixed header, fills remaining height
- **Component**: ScrollArea (flex: 1)
- **Padding**: 18px vertical, 24px horizontal
- **Contains**:
  1. Section header: "Earnings This Month — Week {currentWeek}"
  2. List of video cards (one per video from current month)

### Video Card Structure
Each video card contains:
1. **Video Info**:
   - Title (clickable link to TikTok/Instagram)
   - Posted date + platform badge
   - Total views count

2. **Payout Breakdown Accordion** (collapsible):
   - Trigger button: "Payout Breakdown"
   - Content (when expanded):
     - Week-by-week payout breakdown
     - View progression per week
     - Total earned summary
     - Already paid amount (if applicable)
     - Current week pay highlight

## Key Styling Details

- **Sheet Width**: maxWidth: 640px, width: 100%
- **Sheet Height**: 100vh (full viewport height)
- **Grid Layout**: 2 columns for summary cards
- **Gaps**: 8px between video cards, 14px in summary grid
- **Border Radius**: 6px for cards and summary container
- **Colors**: Uses design tokens from `lib/tokens.ts`
- **Animations**: 
  - Status dot: pulsing scale animation
  - Video cards: hover scale and shadow
  - Sheet: slide-in animation

## Data Flow

1. **Props**: `creator`, `creators`, `isOpen`, `onOpenChange`
2. **Computed Values**:
   - `monthVideos`: Filtered and sorted videos from current month
   - `monthViews`: Sum of all month video views
   - `monthPayout`: Calculated payout for month views
   - `thisWeekViews`: Views from videos posted this week
   - `thisWeekPay`: Payout for this week
   - `activeVideos`: Count of videos posted this week
3. **Rendering**: Maps over `monthVideos` to create video cards

## Notes for Adding Features

- **Fixed Header**: Add new sections above the ScrollArea
- **Scrollable Area**: Add new sections inside ScrollArea, below video list
- **Video Cards**: Modify the Card component or add new accordion sections
- **Summary Grid**: Expand 2x2 to 2x3 or 3x2 by changing `gridTemplateColumns`
- **New Sections**: Can be added as new `<section>` elements with headers
