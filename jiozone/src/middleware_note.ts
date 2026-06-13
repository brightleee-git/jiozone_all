// src/middleware.ts — add this to your existing matcher
// The admin/dashboard/* routes need to be protected.
// Your existing middleware should already protect /merchant/dashboard/:path*
// Just make sure /admin/dashboard/:path* is also in the matcher.

// ── FIND your existing matcher config and ensure it includes: ──
//
// export const config = {
//   matcher: [
//     '/merchant/dashboard/:path*',
//     '/admin/dashboard/:path*',    ← ADD THIS if not already present
//   ],
// }
//
// The actual auth check is done in layout.tsx via requireAdminSession(),
// so middleware only needs to ensure the routes are matched for edge handling.
//
// If you are using a cookie-based check in middleware for admin, 
// make sure /admin/dashboard/:path* is included there too.
