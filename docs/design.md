# n.wallet design

The product is called **n.wallet**: a lowercase n, a capital W.
Tagline: "The wallet that says no when you can't."
The refusal screen says "Not tonight."

## Theme
A simple black and white wallet. Calm, serious, lots of empty space.

## Colours (only these)
- Black #000000, white #FFFFFF
- Greys: #F5F5F5 surfaces, #E5E5E5 lines, #6B6B6B secondary text
- No other colours, gradients, glows, shadows or glass effects.

## The colours show the lock
- Unlocked: white background, black text.
- Locked: the whole app turns black with white text.
- When the user locks, black fills the screen from the bottom (about 600ms). When the lock ends, it returns to white.
- Respect reduced-motion settings.
- Always show the state in words too: "Locked. Opens in 23 days."

## Type
- One clean sans-serif (Inter or Geist). Large, bold balance.
- Numbers use tabular figures.
- Sentence case. Short, plain words.

## Layout
- Mobile first at 390px. On desktop, one centred column, 440px at most.
- One main action per screen. Full-width buttons, at least 48px tall.
- Thin 1px lines instead of heavy cards. Corners 12px.
- Simple line icons only. No emojis, stock photos, coins or crypto art.

## Logo
The Split mark: a rounded square, white on top and black below, with an n that changes colour where they meet, like the app when it locks. Next to it, "n.wallet" in bold. From 1 December to 6 January the mark wears a red and white Christmas cap, as a seasonal greeting. Files: brand/logo.svg and brand/logo-christmas.svg.

## Screens
1. Landing: name, tagline, one button "Create your wallet", then three short steps: Choose who you always pay. Pick a friend. Lock it.
2. Set up: safe list, then friend, one question per screen.
3. Lock: three large choices: 7, 30, 90 days. Warning before confirming: "You can't undo this. It opens on [date]." Press and hold to confirm.
4. Home: balance, lock status, Pay button, safe list.
5. Refused: full black screen, large "Not tonight." Below it: "This person isn't on your list." Buttons: "Ask your friend" and "Get support". Never shame the user.
6. Friend page: who is asking, amount, address, "Approve" and "Not now".

## Quality
- Every text and button passes WCAG AA contrast in both states.
- Visible keyboard focus. Labels for screen readers.
- Loading, empty, error and success states, not only the happy path.
- Errors shown with an icon and words, since there is no red.
- Never show "contract", "gas" or "XLM" to users.
- A small "Testnet" label so nobody thinks it is real money.

## Order
Contract and tests first. Then screens 4 and 5, with screenshots locked and unlocked, before the rest.
