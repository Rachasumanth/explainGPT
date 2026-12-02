# Board images design
`backend/src/lib/media.ts` gets a provider list (unsplash, wikimedia) behind the same `searchMedia`, a key pool reused from `providers/key-pool.ts`, and a cache interface (memory, DynamoDB). The beat route calls it directly (DS-7). The board renderer in `web/src/scene/board/` draws `BoardImage`.
