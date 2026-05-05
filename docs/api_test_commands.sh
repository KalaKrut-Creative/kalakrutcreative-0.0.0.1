#!/bin/bash

# =================================================================
# API Test Commands for KalaKrut Platform
# =================================================================
#
# Instructions:
# 1. Make sure your local server is running (e.g., `npm start` in the server directory).
# 2. Replace placeholder IDs like YOUR_WALLET_ADDRESS, YOUR_PROPOSER_ID, YOUR_ARTIST_ID,
#    YOUR_REQUEST_ID, YOUR_PROPOSAL_ID, YOUR_BOOKING_ID, and YOUR_DAO_PROPOSAL_ID 
#    with actual IDs from your database.
# 3. Run these commands from your terminal, or execute the script with permissions.
#

# =================================================================
# 1. Six Role-Based Join Request Forms
# =================================================================
# These forms all use the same endpoints. The `role` and `formData` fields
# will differ based on the specific form being submitted.

# --- A. Submit a Join Request (Example for 'Artist') ---
# Replace the walletAddress and formData with relevant test data for each role.
# Roles: Artist, Venue, Organizer, ServiceProvider, Reveller, DaoMember, HumanResources

echo "Submitting Join Request for Artist..."
curl -X POST http://localhost:3001/api/join/request \
  -H "Content-Type: application/json" \
  -d '{
    "walletAddress": "YOUR_WALLET_ADDRESS_ARTIST",
    "role": "Artist",
    "formData": {
      "name": "Synth Rider",
      "genre": "Electronic",
      "portfolio": "https://soundcloud.com/synth-rider"
    }
  }'

# --- B. Admin Views All Join Requests ---
echo "\nFetching all join requests..."
curl -X GET http://localhost:3001/api/join/admin/all

# --- C. Admin Approves a Join Request ---
# Replace YOUR_REQUEST_ID with the ID from the GET request above.
echo "\nApproving a join request..."
curl -X POST http://localhost:3001/api/join/admin/approve/YOUR_REQUEST_ID


# =================================================================
# 2. Proposal Form (BookingHub)
# =================================================================

# --- A. User Submits a Booking Proposal ---
# Replace YOUR_PROPOSER_ID and YOUR_ARTIST_ID with actual user IDs.
echo "\nSubmitting a BookingHub Proposal..."
curl -X POST http://localhost:3001/api/proposals/collab \
  -H "Content-Type: application/json" \
  -d '{
    "proposerId": "YOUR_PROPOSER_ID",
    "artistId": "YOUR_ARTIST_ID",
    "artistName": "DJ Synthwave",
    "eventName": "Cyber Nights Festival",
    "budget": "1500",
    "currency": "USD",
    "paymentType": "Lump Sum Escrow",
    "receiverNote": "Looking forward to a great show!",
    "isUrgent": "false",
    "contractContent": "This is a sample contract agreement..."
  }'

# --- B. Admin Views All Collaboration Proposals ---
echo "\nFetching all BookingHub proposals..."
curl -X GET http://localhost:3001/api/proposals/collab

# --- C. Admin Approves a Proposal ---
# Replace YOUR_PROPOSAL_ID with the actual ID.
echo "\nApproving a BookingHub proposal..."
curl -X PUT http://localhost:3001/api/proposals/collab/YOUR_PROPOSAL_ID/status \
  -H "Content-Type: application/json" \
  -d '{ "status": "Approved" }'

# --- D. Admin Rejects a Proposal ---
# Replace YOUR_PROPOSAL_ID with the actual ID.
echo "\nRejecting a BookingHub proposal..."
curl -X PUT http://localhost:3001/api/proposals/collab/YOUR_PROPOSAL_ID/status \
  -H "Content-Type: application/json" \
  -d '{ "status": "Rejected" }'


# =================================================================
# 3. Urgent Booking Form (Roster)
# =================================================================

# --- A. User Submits an Urgent Booking Request ---
# Replace YOUR_PROPOSER_ID with an actual user ID.
echo "\nSubmitting an Urgent Booking request..."
curl -X POST http://localhost:3001/api/urgent-bookings \
  -H "Content-Type: application/json" \
  -d '{
    "proposerId": "YOUR_PROPOSER_ID",
    "artistName": "Live Band C",
    "eventName": "Corporate Gala",
    "eventDate": "2024-08-15T19:00:00Z",
    "venue": "The Grand Ballroom",
    "budget": "5000",
    "message": "This is a last-minute request for our annual corporate event."
  }'

# --- B. Admin Views All Pending Urgent Bookings ---
echo "\nFetching all urgent bookings..."
curl -X GET http://localhost:3001/api/urgent-bookings

# --- C. Admin Approves an Urgent Booking ---
# Replace YOUR_BOOKING_ID with the actual ID.
echo "\nApproving an urgent booking..."
curl -X PUT http://localhost:3001/api/urgent-bookings/YOUR_BOOKING_ID/status \
  -H "Content-Type: application/json" \
  -d '{ "status": "Approved" }'

# --- D. Admin Rejects an Urgent Booking ---
# Replace YOUR_BOOKING_ID with the actual ID.
echo "\nRejecting an urgent booking..."
curl -X PUT http://localhost:3001/api/urgent-bookings/YOUR_BOOKING_ID/status \
  -H "Content-Type: application/json" \
  -d '{ "status": "Rejected" }'


# =================================================================
# 4. DAO Proposal Form (DAO Governance)
# =================================================================

# --- A. User Submits a DAO Proposal ---
# Replace YOUR_PROPOSER_ID with an actual user ID.
echo "\nSubmitting a DAO Proposal..."
curl -X POST http://localhost:3001/api/proposals \
  -H "Content-Type: application/json" \
  -d '{
    "proposerId": "YOUR_PROPOSER_ID",
    "title": "Fund Community-Run Music Festival",
    "description": "Proposal to allocate 50,000 KALA from the treasury to fund a decentralized music festival.",
    "status": "Pending"
  }'

# --- B. Admin Views All DAO Proposals ---
echo "\nFetching all DAO proposals..."
curl -X GET "http://localhost:3001/api/proposals?kind=dao"

# --- C. Admin Approves a DAO Proposal ---
# Replace YOUR_DAO_PROPOSAL_ID with the actual ID.
echo "\nApproving a DAO proposal..."
curl -X PUT http://localhost:3001/api/proposals/YOUR_DAO_PROPOSAL_ID \
  -H "Content-Type: application/json" \
  -d '{ "status": "Approved" }'

# --- D. Admin Rejects a DAO Proposal ---
# Replace YOUR_DAO_PROPOSAL_ID with the actual ID.
echo "\nRejecting a DAO proposal..."
curl -X PUT http://localhost:3001/api/proposals/YOUR_DAO_PROPOSAL_ID \
  -H "Content-Type: application/json" \
  -d '{ "status": "Rejected" }'

# =================================================================
# End of Commands
# =================================================================
