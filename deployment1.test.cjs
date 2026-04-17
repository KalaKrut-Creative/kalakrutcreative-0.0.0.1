
// deployment1.test.cjs

// --- Mocking Dependencies ---
// These are simple functions that stand in for the real ones in the app.
const mockNavigate = (path) => {
  console.log(`[TEST] Navigated to: /${path}`);
};

const mockNotify = (message, type) => {
  console.log(`[TEST] Notification: [${type.toUpperCase()}] ${message}`);
};

// Simulate the findUserByWallet function
const mockFindUserByWallet = (walletAddress) => {
  console.log(`[TEST] Searching for user with wallet: ${walletAddress}`);
  if (walletAddress === '0xExistingUser') {
    return { id: 'user123', name: 'KalaKrut Test User' };
  }
  return null;
};


// --- The Test Runner ---
// This function simulates the React component's state and useEffect hook for wallet connections.
function testWalletLoginFlow(initialState) {
  let state = { ...initialState };

  console.log(`\n--- Starting Test: "${initialState.testName}" ---`);

  // This function represents the logic inside the useEffect hook in App.tsx
  const runWalletConnectionEffect = () => {
    const { isWalletConnected, walletAddress, currentUser, walletLoginAttempted } = state;

    console.log(`[EFFECT RUN] Checking conditions...`);
    console.log(`  - isWalletConnected: ${isWalletConnected}`);
    console.log(`  - walletAddress: ${walletAddress}`);
    console.log(`  - currentUser: ${currentUser !== null}`);
    console.log(`  - walletLoginAttempted: ${walletLoginAttempted}`);

    // This is the exact logic from the App.tsx useEffect hook that we are testing
    if (isWalletConnected && walletAddress && !currentUser && !walletLoginAttempted) {
        console.log('[ACTION] Conditions MET. Proceeding with login logic.');
        
        // This is the crucial part of the fix: we immediately flag that an attempt has been made.
        state.walletLoginAttempted = true;
        console.log(`[STATE CHANGE] walletLoginAttempted set to: ${state.walletLoginAttempted}`);

        const existingUser = mockFindUserByWallet(walletAddress);

        if (existingUser) {
            state.currentUser = existingUser;
            mockNotify(`Welcome back, ${existingUser.name}!`, 'success');
            mockNavigate('dashboard');
        } else {
            mockNotify('New wallet detected, redirecting to join form', 'info');
            mockNavigate('join_request');
        }
        console.log('[ACTION] Login logic finished.');

    } else if (!isWalletConnected && walletLoginAttempted) {
        console.log('[ACTION] Wallet disconnected. Resetting login attempt flag.');
        state.walletLoginAttempted = false; // Reset the flag
    
    } else {
        console.log('[ACTION] Conditions NOT MET. No login action taken.');
    }
  };

  // --- Simulation Steps ---

  // 1. Initial render
  console.log('\nStep 1: Initial state check');
  runWalletConnectionEffect();

  // 2. Simulate a re-render (e.g., another component updates state)
  // The key here is to see if the login logic runs AGAIN. It shouldn't.
  console.log('\nStep 2: Simulating a re-render to test for redirect loops');
  runWalletConnectionEffect(); 

  console.log(`\n--- Test Finished: "${initialState.testName}" ---\n`);
  return state;
}

// --- TEST CASES ---

// Test Case 1: An existing user connects their wallet.
// Expected: Should log them in and navigate to the dashboard ONCE.
const finalState1 = testWalletLoginFlow({
    testName: 'Existing User Connects',
    isWalletConnected: true,
    walletAddress: '0xExistingUser',
    currentUser: null,
    walletLoginAttempted: false
});
console.assert(finalState1.currentUser !== null, "Test Case 1 Failed: User was not logged in.");
console.assert(finalState1.walletLoginAttempted === true, "Test Case 1 Failed: walletLoginAttempted should be true.");

// Test Case 2: A new user connects their wallet.
// Expected: Should navigate them to the join request page ONCE.
const finalState2 = testWalletLoginFlow({
    testName: 'New User Connects',
    isWalletConnected: true,
    walletAddress: '0xNewUser',
    currentUser: null,
    walletLoginAttempted: false
});
console.assert(finalState2.currentUser === null, "Test Case 2 Failed: A new user should not be logged in.");
console.assert(finalState2.walletLoginAttempted === true, "Test Case 2 Failed: walletLoginAttempted should be true.");

// Test Case 3: An already logged-in user connects a wallet.
// Expected: Should do nothing, because a user session already exists.
const finalState3 = testWalletLoginFlow({
    testName: 'Already Logged-In User Connects',
    isWalletConnected: true,
    walletAddress: '0xExistingUser',
    currentUser: { id: 'user456', name: 'Already Logged In' }, // currentUser is NOT null
    walletLoginAttempted: false
});
console.assert(finalState3.currentUser.id === 'user456', "Test Case 3 Failed: The original user should remain logged in.");

console.log('All tests completed.');
