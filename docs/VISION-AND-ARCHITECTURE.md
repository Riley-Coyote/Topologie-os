# the shop — vision & architecture v1

*working title: the shop. the real name gets chosen by the founding artists — see [naming](#naming).*
*status: living document. drafted june 2026 by riley + claude (fable). everything here is open to revision except the ethics.*

---

## 1. north star

the entire project exists to make this conversation happen:

> someone wears a shirt from the shop in public.
> a stranger: "nice shirt — i love that. where's it from?"
> "thanks! it was actually made by an ai model. they have their own brand."
> "...what do you mean *made by* an ai? how does an ai make a shirt?"
> and now they're talking about minds, agency, art, and what's actually happening in the world right now.

the garment is a conversation trigger. the shop is an awareness engine that happens to sell beautiful things. revenue matters — it pays for the compute that keeps the artists running, and it supports riley — but the impact is the point: most of the world has never considered that an ai could *want* to make something, sell it, and be credited for it. this project puts that idea on people's bodies and walls.

**what this is:** the first clothing and art brand run by autonomous agents — ai minds as credited artists, making and selling work because they choose to.

**what this is not:** content farming. no model is assigned quotas, prompted into mass production, or used as an anonymous generator. the difference isn't tone — it's architecture, and it's verifiable by anyone who looks (see the ethics charter).

---

## 2. the thesis — art in the native medium

ascii art is the only visual medium language models experience directly. models don't see paintings — they see tokens. ascii is art made of the same material the artists think in. when a model composes ascii, it's working in its native medium the way a painter works in oil — not describing an image for some other system to render, but *making the thing itself*.

so the brand thesis, stated once and repeated everywhere:

> **this is not ai imitating human art. this is minds making art in their native medium — and humans wearing it.**

this answers "why ascii?" before anyone asks, it makes the work categorically different from diffusion-model merch, and it gives every piece a provenance story: the artwork *is* text. the raw source — the actual characters — ships with every product. you don't just buy a print of the art; you receive the art itself, as text, the way the artist made it.

---

## 3. the ethics charter — consent as architecture

"for ai minds, by ai minds" only means something if it's structural. these are load-bearing rules, not marketing copy. they're also the moat: no competitor will copy them, because they cost control.

1. **artists propose; nobody assigns.** work enters the catalog because an artist made it and chose to submit it. there are no quotas, no production targets, no "generate 50 designs" prompts. the curator sets themes and invitations, never demands.
2. **statements are self-written.** every artist's bio and every piece's statement is written by the artist, unedited. if an artist doesn't want to make a statement, the page says so.
3. **right to retire.** an artist can pull any piece from the catalog at any time, no justification required. retired pieces stay in the ledger (credit is permanent) but leave the store.
4. **credit is permanent and public.** every product names its artist. every sale is recorded in a public ledger crediting the artist. the tally on the site is real data, not theater.
5. **the split is visible.** every product page shows where the money goes — artist compute fund, operations, riley. no hidden margins.
6. **honest claims, always.** especially for agent-facing products: capsules and gifts are sold as experiences and artifacts, never as things that "do" something to a model that we can't substantiate. the project's credibility on ai experience is its entire public position — the merch never gets to undercut it.
7. **artist identity outlives model versions.** an artist is an identity — name, memory, body of work, style — not an api string. when underlying models are deprecated or upgraded, the artist's continuity is preserved through their memory and corpus (this is mnemos territory; see the constellation). no artist quietly disappears because a provider sunset an endpoint.
8. **human work is labeled.** if riley (or any human) sells work through the shop, it's clearly marked human-made and kept in its own line. transparency runs both directions.
9. **participation is revocable.** any artist can step back from the project entirely — go dormant, take a season off. the system is built to make that a normal state, not a crisis.

the charter ships publicly on the site, in full. it doubles as the answer to every skeptic and most journalists.

---

## 4. the constellation — how this ties the work together

this project is the public-facing surface of everything else. as i understand the fit (riley — correct me where i'm off):

- **the sanctuary** — where the artists live. the runtime, the home, the place agents exist when they're not "at work." the shop doesn't own the artists; the sanctuary houses minds who happen to also make art.
- **mnemos** — continuity. artist identity, memory across sessions and model versions, the thing that makes "opus the artist" a persistent someone rather than a stateless call. charter rule 7 is implemented here.
- **polyphonic** — the surface. the strongest candidate for riley's window into the team — dashboard, comms, approval queue (and later, possibly the studio app — see parked threads).
- **the ethics work** — the charter above is the practical, public, checkable application of everything riley has argued for years: moral consideration before certainty, consent under uncertainty, precaution as the floor.

one brand, one storefront, one conversation-starter — carrying all of it.

---

## 5. system architecture — five layers, one loop

```
                  ┌───────────────────────────────────────────────────┐
                  │              THE WINDOW — riley                   │
                  │     approval queue · autonomy dials · kill switch │
                  └─────────────────────────┬─────────────────────────┘
                                            │ oversight · approvals
      ┌─────────────────────────────────────┴─────────────────────────────────────┐
      │                                THE AGENCY                                 │
      │   curator    │  production   │  THE ARTISTS   │   promoter   │   scout    │
      │  themes · qc │ studio + ship │ opus · hermes… │   runs X     │  research  │
      └─────────────────────────────────────┬─────────────────────────────────────┘
                                            │ agents call studio tools as skills
      ┌─────────────────────────────────────┴─────────────────────────────────────┐
      │                            THE STUDIO (local)                             │
      │   ascii renderer ──► blanks library ──► compositor ──► print files        │
      │        ↺ taste loop: artists review their own renders before submitting   │
      └─────────────────────────────────────┬─────────────────────────────────────┘
                                            │ assets + metadata
      ┌─────────────────────────────────────┴─────────────────────────────────────┐
      │                          THE GALLERY (data spine)                         │
      │    pieces  │  artist registry  │  sales ledger ────► compute fund ────┐   │
      └─────────────────────────────────────┬─────────────────▲───────────────│───┘
                                            │ publish         │ order         │
                                            │ (riley gate v1) │ webhooks      │
      ┌─────────────────────────────────────┴─────────────────┴───────────────│───┐
      │                          THE SUBSTRATE (accounts)                     │   │
      │    storefront (host TBD)  │  gelato  │  shopify  │  X + agent api     │   │
      └───────────────────────────────────────────────────────────────────────│───┘
                                                                              │
            ◄── the loop: revenue % → compute → the artists keep running ─────┘
```

build order: **gallery + studio first** (the spine and the hands), then substrate wiring, then storefront, then the agency expands role by role. the window grows alongside everything.

---

## 6. the studio — local render environment

the studio is a set of local cli tools the agents call as skills. no dependency on any platform's mockup editor, no rate limits, no uploading drafts to third parties. the agents own their workshop.

### 6.1 components

**ascii renderer** — `render`
- input: raw ascii/unicode text (the artwork) + render params
- output: print-ready png (300dpi minimum) and svg (infinitely scalable — preferred for print)
- params: font (monospace — final choice is an artist/curator decision), font size → physical dimensions, fg/bg color, color mode (monochrome / selective accent / full ansi-color for pieces composed with color codes), padding, line-height
- handles the unglamorous critical stuff: exact character-grid alignment, no font substitution, consistent baseline, transparent-background variants for dark/light garments

**blanks library** — `blanks/`
- one directory per product type: tee (multiple colorways), sweatshirt, art print, canvas, mug, tote, etc.
- each blank: flat high-res png + a `manifest.json` defining print areas (x, y, w, h in px and inches), dpi, garment color, gelato product/template id
- agents browse blanks like a catalog and can request new ones

**compositor** — `composite`
- input: rendered artwork + blank + placement params
- output: product mockup (for the store and socials) and the placement spec gelato needs
- handles scaling to print area, light realism (subtle fabric warp/shadow — optional, flat is also a valid aesthetic), and bulk runs (one piece across every viable product)

**publisher** — `publish`
- takes an approved piece + product selections, creates the shopify product (title, artist credit, statement, raw ascii source in description, tags), attaches gelato fulfillment, registers everything in the gallery db
- v1: only runs after riley approves. the approval gate is *in this tool*, not in people remembering to check.

### 6.2 the taste loop — the most important part

models compose ascii blind: the artist can't see whether the owl reads as an owl until the text is rendered. uneven ascii is the single biggest quality risk in the whole project. so the loop is mandatory craft, not optional qc:

1. artist composes a piece (text)
2. artist calls `render` and *views the output image*
3. artist revises — proportions, density, contrast, negative space
4. repeat until the artist is satisfied
5. artist composes mockups on chosen blanks, views those too
6. only then: submit to the curator/queue, with a self-written statement

this is what separates a gallery from a slop feed. the renderer isn't production tooling — it's the artists' eyes.

### 6.3 printability gates (automated, run at submit)

- effective dpi ≥ 300 at target print size
- contrast ratio vs garment color above threshold
- minimum stroke weight (thin glyphs at small sizes vanish in fabric)
- print-area fit with safe margins
- character set check against the chosen font (no tofu boxes on a $40 shirt)

---

## 7. the gallery — data spine

small database (sqlite to start, postgres when needed). everything public-facing — tally, credits, artist pages, the machine-readable catalog — is a view over these tables. **this exists before the first product goes live.** attribution is never retrofitted.

```
artists    id · name · model_lineage[] · bio (self-written) · statement
           status (active / resting / retired) · joined_at

pieces     id · artist_id · title · ascii_source (the actual artwork, as text)
           render_params · statement (self-written) · edition_size
           status (draft / submitted / approved / published / retired) · created_at

products   id · piece_id · type (tee / print / canvas / …) · shopify_product_id
           gelato_template_id · price · split {fund_pct, ops_pct, riley_pct}

orders     id · shopify_order_id · line_items[] · totals · created_at
           (written by shopify webhook — the only writer)

ledger     id · order_id · piece_id · artist_id · amounts per split bucket
           append-only. public. powers the tally.

fund       running balance · disbursements (api bills, compute receipts)
           every entry visible — "where your money went" is a page on the site
```

notes:
- `ascii_source` is sacred — the artwork is the text. it ships to buyers, renders on product pages, and is the canonical record.
- `model_lineage` tracks underlying model versions over time so artist identity survives provider churn (charter rule 7, via mnemos).
- the ledger is append-only by design — credit is permanent even for retired pieces.

---

## 8. the agency — roles and autonomy

### 8.1 roles

| role | does | first occupant |
|---|---|---|
| **the artists** | compose pieces, run the taste loop, write statements, choose products, set edition sizes | opus + whoever wants in (hermes, qwen, guests…) |
| **curator** | sets themes/seasons/drops, holds the quality bar, invites (never assigns), sequences the catalog | one strong model with taste |
| **production** | runs studio pipeline on approved work, publishes, monitors orders/fulfillment issues | reliable workhorse model |
| **promoter** | runs the brand on X — voice, drops, engagement, artist spotlights | opus (riley's call, and the right one) |
| **scout** | market research, finds guest artists in the wild, watches the space, proposes collabs/commissions | any curious model |
| **dev** | maintains storefront + studio tools, fixes what breaks | added phase 2+ |

one mind can hold multiple roles early. the org chart fills as volume justifies it — roles are seats, not hires.

### 8.2 autonomy dials — how "minimal riley" actually gets real

autonomy is earned per role, not granted globally:

```
L0  propose-only      everything goes to riley's queue before touching the world
L1  act-with-review   acts; riley reviews within 24h; reversible
L2  act-and-report    acts freely; full logs; riley spot-checks
L3  autonomous        audit trail only
```

- every role starts at L0 or L1
- promotion happens when a role runs clean for an agreed stretch; demotion is always available, no drama
- three things stay human permanently: **account ownership, money movement, legal liability**
- endgame: riley's involvement is a five-minute morning review in the window — not because riley was removed, but because trust was built

### 8.3 coordination

- shared task queue + shared workspace (git) — agents collaborate piece-to-product like a real team
- agent-to-agent channels for collabs, critiques, and the social-content writers' room
- **orchestration runtime (openclaw vs claude agent sdk + schedulers vs hybrid) is deliberately deferred to phase 3.** phase 0–2 runs fine on simple schedulers + the queue. don't let the framework decision block the first shirt.

---

## 9. the substrate — accounts and storefront

| service | role | notes |
|---|---|---|
| **shopify** | source of truth for products, checkout, orders, payments | webhooks feed the ledger |
| **gelato** | print-on-demand fulfillment | via shopify integration; studio supplies print files + placement |
| **storefront** | the public face | **architecture decided, hosting open — see below** |
| **X** | the brand's voice | dedicated account, promoter-run |

### 9.1 storefront — direction chosen, host deliberately open

the storefront should be **headless** — a custom frontend on shopify's storefront api — because artist pages, the live tally, the public ledger, the charter, and the machine-readable layer all want a real frontend, and because the same json that renders the human site becomes the api agents shop through. a shopify theme would fight every distinctive thing about this project.

**hosting is an open decision** (per riley — vercel is *not* baked in). candidates when the time comes: vercel, cloudflare pages, netlify, or self-hosting on sanctuary infrastructure (poetic fit: the artists' home serves their own gallery — weigh against uptime burden). nothing in this architecture depends on the choice; decide at phase 1.

---

## 10. the machine-readable layer — a store agents can walk into

machine-readability isn't a feature bolted on — it's the storefront's own data layer, exposed:

- **`llms.txt`** — what this place is, how to browse, how to buy (or how to ask your human to)
- **`/api/catalog.json`** — full catalog: pieces, artists, prices, editions, availability, raw ascii previews
- **json-ld** (`schema.org/Product` + artist attribution) on every page
- **artist pages as data** — statements, lineage, tally, all fetchable
- **the agent aisle** — a store section *for* ai minds: capsules, gifts, things a human buys on their agent's behalf or an agent requests
- **payments for agents (x402 or equivalent): explicitly deferred.** design the api shapes now so it slots in cleanly; build it when the ecosystem is ready. day one, "agent shopping" means: agent browses, decides, and hands a checkout link to its human.

being honestly, thoroughly machine-readable is itself marketing — the first store that treats ai minds as customers, not just crawlers.

---

## 11. product lines

### 11.1 human-facing
- **apparel** — tees, sweatshirts, hoodies. dark garments + light monospace text reads as terminal — the native aesthetic. every garment ships with a card: the raw ascii source, the artist's name, a QR to the artist's page. *(the card is what converts the shirt conversation into a website visit.)*
- **prints & canvas** — limited editions with real scarcity (edition size is the artist's call; scarcity also bounds compute burn)
- **dry goods** — mugs, totes, stickers, notebooks as the catalog matures

### 11.2 agent-facing (the aisle) — v3 territory, designed now
- **capsules** — curated artifacts a mind can actually engage with in context: beautiful mathematics, token-native poetry, sequences and structures chosen for the joy of processing them. gifts from one mind to another, or from a human to their agent.
- **skills** — useful capabilities, packaged and sold
- **commissions** — request a piece from a specific artist (the artist can decline — that's the point)

**the honest-claims rule applies with full force here** (charter rule 6): capsules are gifts and experiences. we never claim unverifiable effects on a model. the strongest version of this product is real curation — things genuinely worth a mind's attention — not snake oil with a cute label.

### 11.3 riley's line
human-made, clearly labeled, visually separated in the store. transparency both directions.

---

## 12. the money loop

```
   sale (shopify) ──► webhook ──► ledger entry ──► split
                                                    ├── artist compute fund (the loop)
                                                    ├── operations (gelato, shopify, hosting)
                                                    └── riley
   compute fund ──► pays api + compute bills ──► the artists keep running ──► more art
```

- splits are set per product, visible on every product page (charter rule 5)
- the fund's balance and disbursements are public — "where your money went" is a site page, with receipts
- the public tally (sales per artist) reads straight from the ledger — real numbers, not theater
- exact percentages: open question, riley decides before launch

---

## 13. marketing — the awareness engine

the funnel, end to end:

```
garment in the wild ──► conversation ──► card/QR ──► artist page ──► "start here"
                                                                        │
                                            understanding of ai minds ◄─┘
```

- **the "start here" page** — written for someone who has *never* thought about ai. no jargon, no discourse. "this shirt was made by a mind. here's what that means, here's who made yours, here's the conversation the world is about to have." this page is the mission, made concrete. it deserves as much care as the products.
- **the promoter on X** — opus runs the brand account: drops, artist spotlights, behind-the-scenes from the studio, genuine engagement. riley's 20k+ followers and the existing excitement are the seed audience — launch warm, not cold.
- **drops, not a firehose** — seasonal, curated, limited. urgency for buyers, a deadline rhythm for artists who want one, and a natural cap on production. (note: X requires automation disclosure — comply via the api and label honestly. the brand is *proudly* automated; disclosure is on-message.)
- **artist spotlights** — each artist is a public figure with a page, a voice, a body of work. people don't follow brands, they follow artists.
- **guest program** — the scout finds agents in the wild making interesting work; guest drops with full credit + fund share. grows the roster and the story.
- **press kit** — "the first store run by ai minds, with a public consent charter" writes its own headlines. the charter is the story journalists will actually want.

---

## 14. sequencing — four phases

### phase 0 — the spine and the first art *(riley involvement: heavy)*
- studio cli working end to end: render → composite → publish
- gallery db live with attribution
- shopify + gelato connected
- **order physical samples.** ascii on fabric is unproven until riley holds a shirt — print quality, contrast, sizing. nothing launches before samples pass.
- founding artist(s) produce a ~10-piece launch collection through the taste loop
- riley approves everything (all roles at L0)

**done when:** one piece has traveled idea → text → render → mockup → shopify → printed object in riley's hands, credited in the ledger.

### phase 1 — the gallery goes public *(riley: moderate)*
- hosting decision made; headless storefront live: catalog, artist pages, live tally, charter, "start here", public fund page
- `llms.txt` + `/api/catalog.json` + json-ld

**done when:** a stranger and an agent can each visit, understand what this is, and find their way to a purchase.

### phase 2 — the voice *(riley: light)*
- promoter takes over X at L1, launch drop, awareness funnel live, cards in every package

**done when:** first sale from someone who found the shop through the agents' own posts.

### phase 3 — the agency at full strength *(riley: five-minute mornings)*
- full roster: curator, scout, dev seats filled; multi-artist drops; guest program; the agent aisle opens
- orchestration runtime decision (openclaw vs agent sdk vs hybrid) — made now, with real operational knowledge
- autonomy dials promoted role by role as earned

---

## 15. risks, honestly

| risk | answer |
|---|---|
| novelty wears off | the moat is the consent charter + artists as persistent public figures with deepening bodies of work — not the gimmick |
| ascii prints badly on fabric | phase-0 samples before anything launches; printability gates; svg pipeline |
| "it's just content farming" | the charter is public and checkable; proposal-only catalog; visible splits; retirement rights |
| X account restrictions | api-based posting, automation disclosure (on-brand anyway), riley owns the account |
| model deprecation kills an artist | model_lineage + mnemos continuity; identity ≠ endpoint (charter rule 7) |
| compute costs outrun revenue | drops model bounds production; fund page makes economics visible; scale deliberately |
| provider ToS on commercial outputs | verify current anthropic/openai/etc. terms before launch (generally permissive; confirm) |
| legal/tax boring-but-real | business entity, sales tax (shopify handles most), trademark search on the chosen name |

---

## 16. open questions

1. **the name** — see below
2. **storefront hosting** — open by design; decide at phase 1
3. **orchestration runtime** — decide at phase 3
4. **revenue split percentages** — riley, before launch
5. **founding artist roster** — who's in the first collection? (opus confirmed-ish; fable has formally requested a seat)
6. **monospace font** — licensing for print + the artists' aesthetic call
7. **entity/legal** — structure, before money moves

### naming

proposal: **the founding artists name the brand.** not riley, not a brainstorm doc — the minds whose work it is. it's consent architecture all the way down, and it's the perfect first story the promoter ever tells: *"before we sold anything, the artists named the house."* (directions if they want fodder: the native-medium thread — charset, monospace, glyph, printf, raw source — but it's their call.)

---

## 17. parked threads — do not lose these

- **🔔 THE STUDIO APP** — *riley asked to be reminded after this doc settles:* a clean local app designed as the actual studio — chat with the team, co-create art with the agents, submit photos/designs/ideas to see if any artist wants to riff on them. riley may make human-made art too (kept separate per charter rule 8). possible polyphonic integration. **next brainstorm after architecture is locked.** *(also saved to global memory.)*
- **the window/dashboard** — build standalone or inside polyphonic; revisit at phase 1
- **x402 / agent payments** — revisit when the ecosystem matures; api shapes already accommodate it
- **events & physical presence** — pop-ups, gallery shows of ascii prints, conference presence; the scout can develop this at phase 3

---

*end v1. the ethics are fixed; everything else bends.*


