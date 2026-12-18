# Security Specification — BalasLive Firestore Rules

## 1. Data Invariants
1. A workspace document `/workspaces/{workspaceId}` can only exist when `workspaceId == request.auth.uid` and `ownerId == request.auth.uid`.
2. A product document `/workspaces/{workspaceId}/products/{productId}` must belong to an existing workspace owned by `request.auth.uid` and have `ownerId == request.auth.uid`.
3. A live session document `/workspaces/{workspaceId}/sessions/{sessionId}` must belong to an existing workspace owned by `request.auth.uid`, have `ownerId == request.auth.uid`, and once `status == 'completed'`, it cannot be mutated further (terminal state lock).
4. All string fields enforce explicit `.size()` upper bounds matching `firebase-blueprint.json`, and all timestamps (`createdAt`, `updatedAt`) must equal `request.time`.

## 2. Adversarial Payloads ("Dirty Dozen")
1. **Unauthenticated read/write**: `auth = null` attempting to read `/workspaces/user1`. Expected: `PERMISSION_DENIED`.
2. **Cross-tenant workspace creation**: `userA` creating `/workspaces/userB` with `ownerId: 'userA'`. Expected: `PERMISSION_DENIED`.
3. **Owner spoofing**: `userA` creating `/workspaces/userA` with `ownerId: 'userB'`. Expected: `PERMISSION_DENIED`.
4. **Shadow field injection**: Creating a workspace with an extra `isVerified: true` field. Expected: `PERMISSION_DENIED`.
5. **Unverified email write**: Authenticated user with `email_verified: false` writing a product. Expected: `PERMISSION_DENIED`.
6. **ID poisoning**: Document ID exceeding 128 chars or containing invalid characters (`../admin`). Expected: `PERMISSION_DENIED`.
7. **String exhaustion**: `customInstructions` exceeding 1000 characters. Expected: `PERMISSION_DENIED`.
8. **Timestamp forgery**: Sending a client-crafted past/future `createdAt` instead of `serverTimestamp()`. Expected: `PERMISSION_DENIED`.
9. **Immutable ownerId mutation**: Updating `ownerId` on an existing product. Expected: `PERMISSION_DENIED`.
10. **Immutable createdAt mutation**: Updating `createdAt` on an existing session. Expected: `PERMISSION_DENIED`.
11. **Terminal state bypass**: Modifying a `LiveSession` whose existing `status` is `'completed'`. Expected: `PERMISSION_DENIED`.
12. **Orphaned subcollection write**: Creating a product under `/workspaces/nonexistent/products/p1`. Expected: `PERMISSION_DENIED`.
