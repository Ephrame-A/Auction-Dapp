import { ethers } from 'ethers';

/**
 * Parses complex contract errors and returns a user-friendly message.
 * @param {Error} error The error object from a contract interaction.
 * @returns {string} A simplified, user-friendly error message.
 */
export const getFriendlyErrorMessage = (error) => {
    if (!error) {
        return "An unknown error occurred.";
    }

    // Ethers 6.x errors often have a `code` and `reason`
    const code = error.code;
    const reason = error.reason || "";

    // MetaMask user rejection
    if (code === 'ACTION_REJECTED' || reason.includes('user rejected transaction')) {
        return "Transaction rejected in your wallet.";
    }

    // Insufficient funds
    if (code === 'INSUFFICIENT_FUNDS' || reason.includes('insufficient funds')) {
        return "You have insufficient funds to complete this transaction.";
    }

    // Network errors
    if (code === 'NETWORK_ERROR') {
        return "Network error. Please check your connection and try again.";
    }

    // Provider / node RPC errors that include invalid block tag or node restart symptoms
    const rawMsg = (error && (error.message || (error.data && error.data.message))) || '';
    if (rawMsg.includes('Received invalid block tag') || rawMsg.includes('invalid block tag')) {
        return 'RPC error: invalid block tag. Your local node may have restarted or fallen behind. Restart the node (npx hardhat node) and reload the app.';
    }

    // If we have low-level revert data (custom errors), try to map the 4-byte selector to a friendly message.
    try {
        let rawData = '';
        if (typeof error.data === 'string') rawData = error.data;
        else if (error.data && typeof error.data === 'object' && typeof error.data.data === 'string') rawData = error.data.data;
        else if (error.error && error.error.data && typeof error.error.data === 'string') rawData = error.error.data;

        if (rawData && rawData.startsWith('0x') && rawData.length >= 10) {
            const selector = rawData.slice(0, 10); // 0x + 8 hex chars

            // Build selector map for known custom errors in Auction.sol
            const selectorMap = {
                // selectors computed from keccak256('ErrorName(...)')
                [ethers.id('BidTooLow(uint256)').slice(0,10)]: 'BidTooLow',
                [ethers.id('BeneficiaryCannotBid()').slice(0,10)]: 'BeneficiaryCannotBid',
                [ethers.id('BidBelowReserve()').slice(0,10)]: 'BidBelowReserve',
                [ethers.id('BidBelowMinimumIncrement()').slice(0,10)]: 'BidBelowMinimumIncrement',
                [ethers.id('AuctionAlreadyEnded()').slice(0,10)]: 'AuctionAlreadyEnded',
                [ethers.id('AuctionNotEnded()').slice(0,10)]: 'AuctionNotEnded',
                [ethers.id('NoFundsToWithdraw()').slice(0,10)]: 'NoFundsToWithdraw',
                [ethers.id('TransferFailed()').slice(0,10)]: 'TransferFailed',
                [ethers.id('OnlyBeneficiaryCanEnd()').slice(0,10)]: 'OnlyBeneficiaryCanEnd',
                [ethers.id('CannotReopenWithBids()').slice(0,10)]: 'CannotReopenWithBids',
                [ethers.id('ContractPaused()').slice(0,10)]: 'ContractPaused',
                [ethers.id('NotBeneficiaryOrTimeNotUp()').slice(0,10)]: 'NotBeneficiaryOrTimeNotUp',
                [ethers.id('NoBidsPlaced()').slice(0,10)]: 'NoBidsPlaced'
            };

            const errorName = selectorMap[selector];
            if (errorName) {
                // Special-case BidTooLow which includes a uint256 required amount
                if (errorName === 'BidTooLow') {
                    try {
                        const encoded = '0x' + rawData.slice(10);
                        const abi = new ethers.AbiCoder();
                        const decoded = abi.decode(['uint256'], encoded);
                        const required = decoded[0];
                        const requiredEth = ethers.formatEther(required);
                        return `Your bid is too low. Minimum required: ${requiredEth} ETH.`;
                    } catch (inner) {
                        // Fall through to generic message
                        return 'Your bid is too low.';
                    }
                }

                // Map other known custom errors to friendly messages
                switch (errorName) {
                    case 'BeneficiaryCannotBid': return 'The auction creator cannot place bids.';
                    case 'BidBelowReserve': return 'Your bid must meet or exceed the reserve price.';
                    case 'BidBelowMinimumIncrement': return 'Your bid does not meet the minimum increment.';
                    case 'AuctionAlreadyEnded': return 'This auction has already ended.';
                    case 'AuctionNotEnded': return 'This action can only be performed after the auction has ended.';
                    case 'NoFundsToWithdraw': return 'You have no funds to withdraw from this auction.';
                    case 'TransferFailed': return 'A fund transfer failed. Please try again.';
                    case 'OnlyBeneficiaryCanEnd': return 'Only the auction creator can perform this action.';
                    case 'CannotReopenWithBids': return 'Cannot reopen an auction that has already received bids.';
                    case 'ContractPaused': return 'The auction is temporarily paused.';
                    case 'NotBeneficiaryOrTimeNotUp': return 'Auction cannot be ended yet. Either wait for the end time or only the beneficiary can end early.';
                    case 'NoBidsPlaced': return 'No bids have been placed on this auction.';
                    default: break;
                }
            }
        }
    } catch (err) {
        // Non-fatal; continue to other heuristics
        console.debug('Error decoding custom error selector:', err);
    }

    // Custom contract reverts from your Auction.sol
    if (reason.includes("AuctionAlreadyEnded")) return "This auction has already ended.";
    if (reason.includes("BeneficiaryCannotBid")) return "The auction creator cannot place bids.";
    if (reason.includes("BidTooLow")) return "Your bid must be higher than the current highest bid.";
    if (reason.includes("BidBelowReserve")) return "Your bid must meet or exceed the reserve price.";
    if (reason.includes("BidBelowMinimumIncrement")) return "Your bid does not meet the minimum increment.";
    if (reason.includes("AuctionNotEnded")) return "This action can only be performed after the auction has ended.";
    if (reason.includes("NoFundsToWithdraw")) return "You have no funds to withdraw from this auction.";
    if (reason.includes("TransferFailed")) return "A fund transfer failed. Please try again.";
    if (reason.includes("OnlyBeneficiaryCanEnd")) return "Only the auction creator can perform this action.";
    if (reason.includes("CannotReopenWithBids")) return "Cannot reopen an auction that has already received bids.";
    if (reason.includes("InvalidDuration")) return "The auction duration is invalid.";
    if (reason.includes("InvalidReservePrice")) return "The reserve price is invalid.";
    if (reason.includes("InvalidBidIncrement")) return "The minimum bid increment is invalid.";
    if (reason.includes("ContractPaused")) return "The auction is temporarily paused.";

    // Generic fallback
    if (reason) {
        return `An error occurred: ${reason}`;
    }

    // Handle specific error codes
    if (code === 'CALL_EXCEPTION') {
        return error.reason ? `Error: ${error.reason}` : "Transaction failed.";
    }

    if (code === 'UNPREDICTABLE_GAS_LIMIT') {
        return "Unable to estimate gas for this transaction.";
    }

    if (code === 'TIMEOUT') {
        return "Transaction timed out. Please try again.";
    }

    // Handle common MetaMask errors
    if (error.message && error.message.includes('User denied transaction')) {
        return "Transaction rejected in your wallet.";
    }

    if (error.message && error.message.includes('insufficient funds')) {
        return "You have insufficient funds to complete this transaction.";
    }

    if (error.message && error.message.includes('network')) {
        return "Network error. Please check your connection.";
    }

    // If we can't identify the error, provide a more helpful message
    console.error('Unhandled error:', error);
    return error.reason ? `Error: ${error.reason}` : (code ? `Error code: ${code}` : rawMsg || "An unknown error occurred.");
};
