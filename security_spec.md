# October Security Specification

## 1. Data Invariants
1. Public profile documents (`/users/{userId}`) never contain email, phone, or other PII; private account details live strictly under `/users/{userId}/private/{docKey}` readable and writable only by `request.auth.uid == userId`.
2. Every `WritingDocument` has an immutable `ownerId` matching `request.auth.uid` on create, bounded `collaboratorIds` (`size() <= 20`), and bounded `tags` (`size() <= 8`).
3. Subcollections (`drafts`, `comments`, `chat`) enforce the Master Gate by fetching `/documents/{docId}` via `get()` and verifying ownership, collaborator membership, or `readingCircleEnabled == true` (for reading-circle annotations).
4. `StoryCard`, `MoodboardItem`, and `CustomSticker` records are strictly scoped to `ownerId == request.auth.uid` for reads and writes.
5. `ForumPost` and `ForumReply` require authenticated verified users, immutable `authorId`, and strict `affectedKeys().hasOnly(...)` action branches (e.g., incrementing `upvotes` by +1 or editing own body).
6. All document IDs (`docId`, `draftId`, `commentId`, etc.) pass `isValidId(id)` (`<= 128` chars, `^[a-zA-Z0-9_\-]+$`) on single-document operations.
7. All timestamps (`createdAt`, `updatedAt`) are validated against `request.time`.

## 2. Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Identity Spoofing on Document Create**: Creating `/documents/doc1` with `ownerId: "victim_uid"` while authenticated as `"attacker_uid"`.
2. **Shadow Field Injection on Document**: Updating `/documents/doc1` with an extra ghost key `{ "isVerified": true }`.
3. **PII Leak Attempt**: Reading `/users/victim_uid/private/info` as `"attacker_uid"`.
4. **Unverified Email Write**: Creating `/forumPosts/post1` when `request.auth.token.email_verified == false`.
5. **ID Poisoning**: Creating `/cards/` with a 1500-character document ID containing `$` and `/`.
6. **Subcollection Orphan/Unauthorized Access**: Creating `/documents/private_doc/comments/c1` where `private_doc.isPublic == false`, `readingCircleEnabled == false`, and attacker is not owner/collaborator.
7. **Immutable Owner Tampering**: Updating `/documents/doc1` to reassign `ownerId` to another UID.
8. **Timestamp Spoofing**: Creating `/forumPosts/post1` with `createdAt` set to a past client-supplied timestamp instead of `request.time`.
9. **Array Overflow**: Creating `/documents/doc1` with 25 entries in `collaboratorIds` (exceeds `<= 20` limit).
10. **Vote Manipulation**: Updating `/forumPosts/post1` as a non-author to change `title` or set `upvotes: 99999` instead of `+1`.
11. **Oversized SVG Sticker Payload**: Creating `/stickers/s1` with `svgMarkup` exceeding `32000` characters.
12. **Blanket List Scraping on Private Cards**: Listing `/cards` without filtering `where('ownerId', '==', uid)`.
