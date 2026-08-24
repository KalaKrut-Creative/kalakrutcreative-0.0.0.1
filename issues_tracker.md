# Project Issues

Here is a list of the current issues that need to be addressed:

1.  **System Slowdown:** The system has slowed down significantly. This could be due to external factors.
2.  **PayPal Checkout Error:** A "Script error" is appearing in the web console related to PayPal checkouts.
3.  **Lead Queries Cache Issue:** The fix for clearing the browser cache on logout is not working, causing lead queries to persist between user sessions.
4.  **Urgent Booking Form Error:** The Urgent Booking Form in `Roster.tsx` is throwing a "Recipient or proposer not found" error due to schema changes.
5.  **BookingHub Proposal Submission Error:** Proposals from `BookingHub` are failing with a "Failed to create collab proposal" error. The terminal shows an "Invalid value provided" error for the `isUrgent` field (expecting a Boolean, but getting a String).

I will address these issues in order of priority, starting with the most critical ones.
