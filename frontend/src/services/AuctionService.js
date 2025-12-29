import { ethers } from 'ethers';
import AuctionFactoryABI from '../AuctionFactoryABI.json';
import AuctionABI from '../AuctionABI.json';
import contractAddress from '../contracts/contract-address.json';

const AUCTION_FACTORY_ADDRESS = contractAddress.AuctionFactory;

class AuctionService {
    constructor() {
        this.provider = null;
        this.signer = null;
        this.account = null;
        this.factoryContract = null;
        this.factoryABI = AuctionFactoryABI;
        this.auctionABI = AuctionABI;
    }

    async initialize(provider, signer, account) {
        console.log('AuctionService.initialize called with:', { provider, signer, account });
        this.provider = provider;
        this.signer = signer;
        this.account = account;
        if (provider) {
            console.log('Creating factory contract with address:', AUCTION_FACTORY_ADDRESS);
            // Verify the factory address actually has contract code on the connected node
            try {
                const code = await provider.getCode(AUCTION_FACTORY_ADDRESS);
                if (!code || code === '0x' || code === '0x0') {
                    console.error(`No contract code found at factory address ${AUCTION_FACTORY_ADDRESS} on the current provider.`);
                    console.error('This usually means the frontend is connected to a different network or the contracts were not deployed to this node.');
                    // Keep factoryContract null so subsequent calls will surface a helpful error
                    this.factoryContract = null;
                    return;
                }
            } catch (e) {
                console.warn('provider.getCode failed when checking factory address:', e);
                // If provider.getCode itself fails, still attempt to create the contract object
            }

            this.factoryContract = new ethers.Contract(AUCTION_FACTORY_ADDRESS, this.factoryABI, signer || provider);
            console.log('Factory contract created:', this.factoryContract);
        } else {
            console.log('No provider provided, setting factoryContract to null');
            this.factoryContract = null;
        }
    }

    deinitialize() {
        this.provider = null;
        this.signer = null;
        this.account = null;
        this.factoryContract = null;
    }

    /**
     * Fetches all auction addresses from the factory and retrieves their details.
     * @returns {Promise<Array>} A promise that resolves to an array of auction objects.
     */
    async getAllAuctions() {
        console.log('getAllAuctions called, factoryContract:', this.factoryContract);
        if (!this.factoryContract) {
            const msg = `Factory contract not available at address ${AUCTION_FACTORY_ADDRESS} on the connected provider. Ensure the Hardhat node is running, you've deployed the contracts to that node (scripts/deploy.js), and the frontend is connected to the same network/account.`;
            console.error(msg);
            throw new Error(msg);
        }
        try {
            console.log('Calling factoryContract.getAllAuctions()...');
            const auctionAddresses = await this.factoryContract.getAllAuctions();
            console.log('Auction addresses received:', auctionAddresses);
            const auctions = [];

            for (const address of auctionAddresses) {
                const auctionInfo = await this.factoryContract.getAuctionInfo(address);
                const auctionContract = new ethers.Contract(address, AuctionABI, this.provider);
                
                // Get current auction state
                const auctionState = await auctionContract.getAuctionInfo();
                
                auctions.push({
                    id: address,
                    contractAddress: address,
                    itemName: auctionInfo.itemName,
                    itemDescription: auctionInfo.itemDescription,
                    highestBid: ethers.formatEther(auctionState.highestBid),
                    reservePrice: ethers.formatEther(auctionInfo.reservePrice),
                    startTime: Number(auctionInfo.startTime),
                    endTime: Number(auctionInfo.endTime),
                    highestBidder: auctionState.highestBidder,
                    ended: auctionState.ended,
                    beneficiary: auctionState.beneficiary,
                    minBidIncrement: ethers.formatEther(auctionInfo.minBidIncrement),
                    reserveMet: auctionState.reserveMet,
                    category: "General"
                });
            }

            return auctions;
        } catch (error) {
            console.error('Error fetching auctions:', error);
            throw error;
        }
    }

    /**
     * Fetches all active auction addresses and their details.
     * @returns {Promise<Array>} A promise that resolves to an array of active auction objects.
     */
    async getActiveAuctions() {
        try {
            const auctionAddresses = await this.factoryContract.getActiveAuctions();
            return await this.getAuctionsFromAddresses(auctionAddresses);
        } catch (error) {
            console.error('Error fetching active auctions:', error);
            throw error;
        }
    }

    /**
     * Fetches all ended auction addresses and their details.
     * @returns {Promise<Array>} A promise that resolves to an array of ended auction objects.
     */
    async getEndedAuctions() {
        try {
            const auctionAddresses = await this.factoryContract.getEndedAuctions();
            return await this.getAuctionsFromAddresses(auctionAddresses);
        } catch (error) {
            console.error('Error fetching ended auctions:', error);
            throw error;
        }
    }

    /**
     * Fetches all auctions created by a specific user.
     * @param {string} userAddress The address of the user.
     * @returns {Promise<Array>} A promise that resolves to an array of auction objects.
     */
    async getUserAuctions(userAddress) {
        try {
            const auctionAddresses = await this.factoryContract.getAuctionsByUser(userAddress);
            return await this.getAuctionsFromAddresses(auctionAddresses);
        } catch (error) {
            console.error('Error fetching user auctions:', error);
            throw error;
        }
    }

    /**
     * A helper function to fetch full auction details for an array of auction addresses.
     * @param {Array<string>} auctionAddresses An array of auction contract addresses.
     * @returns {Promise<Array>} A promise that resolves to an array of auction objects.
     */
    async getAuctionsFromAddresses(auctionAddresses) {
        const auctions = [];

        for (const address of auctionAddresses) {
            try {
                const auctionInfo = await this.factoryContract.getAuctionInfo(address);
                const auctionContract = new ethers.Contract(address, AuctionABI, this.provider);
                const auctionState = await auctionContract.getAuctionInfo();

                auctions.push({
                    id: address,
                    contractAddress: address,
                    itemName: auctionInfo.itemName,
                    itemDescription: auctionInfo.itemDescription,
                    highestBid: ethers.formatEther(auctionState.highestBid),
                    reservePrice: ethers.formatEther(auctionInfo.reservePrice),
                    startTime: Number(auctionInfo.startTime),
                    endTime: Number(auctionInfo.endTime),
                    highestBidder: auctionState.highestBidder,
                    ended: auctionState.ended,
                    beneficiary: auctionState.beneficiary,
                    minBidIncrement: ethers.formatEther(auctionInfo.minBidIncrement),
                    reserveMet: auctionState.reserveMet,
                    category: "General"
                });
            } catch (error) {
                console.error(`Error fetching auction ${address}:`, error);
                // Continue with other auctions
            }
        }

        return auctions;
    }

    /**
     * Creates a new auction.
     * @param {string} itemName The name of the item.
     * @param {string} itemDescription A description of the item.
     * @param {number} durationMinutes The duration of the auction in minutes.
     * @param {string} minBidIncrement The minimum bid increment in ETH.
     * @param {string} reservePrice The reserve price in ETH.
     * @returns {Promise<string>} A promise that resolves to the new auction's address.
     */
    async createAuction(itemName, itemDescription, durationMinutes, minBidIncrement, reservePrice) {
        try {
            const durationSeconds = durationMinutes * 60;
            const minBidIncrementWei = ethers.parseEther(minBidIncrement);
            const reservePriceWei = ethers.parseEther(reservePrice);

            const tx = await this.factoryContract.createAuction(
                itemName,
                itemDescription,
                durationSeconds,
                minBidIncrementWei,
                reservePriceWei
            );

            const receipt = await tx.wait();
            
            // Find the AuctionCreated event
            const event = receipt.logs.find(log => {
                try {
                    const parsed = this.factoryContract.interface.parseLog(log);
                    return parsed.name === 'AuctionCreated';
                } catch {
                    return false;
                }
            });

            if (event) {
                const parsed = this.factoryContract.interface.parseLog(event);
                return parsed.args.auctionAddress;
            }
            // Fallback: try to read the last auction from the factory if event parsing failed
            try {
                const count = await this.factoryContract.getAuctionCount();
                if (count > 0) {
                    const lastAddr = (await this.factoryContract.auctions(count - 1));
                    return lastAddr;
                }
            } catch (fallbackErr) {
                console.warn('Fallback to read last auction failed:', fallbackErr);
            }

            throw new Error('Auction creation event not found and fallback failed');
        } catch (error) {
            console.error('Error creating auction:', error);
            throw error;
        }
    }

    /**
     * Retrieves detailed information for a single auction.
     * @param {string} auctionAddress The address of the auction contract.
     * @returns {Promise<Object>} A promise that resolves to an object with auction details.
     */
    async getAuctionDetails(auctionAddress) {
        try {
            // Ensure provider is available
            if (!this.provider) throw new Error('Provider not initialized');

            // Verify there is code deployed at the auction address to avoid CALL_EXCEPTION
            let code;
            try {
                code = await this.provider.getCode(auctionAddress);
            } catch (rpcError) {
                // Handle common provider-level RPC errors (node restarted, invalid block tag, etc.)
                console.error('provider.getCode RPC error for', auctionAddress, rpcError);

                // Detect specific error messages to give actionable advice
                const msg = (rpcError && rpcError.data && rpcError.data.message) || rpcError.message || '';
                if (msg.includes('Received invalid block tag') || msg.includes('invalid block tag')) {
                    throw new Error('RPC error: invalid block tag. Your local node may have restarted or fallen behind. Try restarting the Hardhat node (npx hardhat node) and then redeploying/reloading the app.');
                }

                // Generic RPC fallback
                throw new Error('RPC error while checking auction address. Ensure your provider/node is running and reachable.');
            }

            if (!code || code === '0x' || code === '0x0') {
                throw new Error('No contract deployed at the auction address');
            }

            const auctionContract = new ethers.Contract(auctionAddress, AuctionABI, this.provider);

            // Get dynamic state from the specific auction contract
            let auctionState;
            try {
                auctionState = await auctionContract.getAuctionInfo();
            } catch (callError) {
                console.error('Auction contract call failed for', auctionAddress, callError);
                throw new Error('Failed to read auction contract state. The address may not be a valid Auction contract.');
            }

            // Get static data from the factory contract, which holds the original creation data
            const staticInfo = await this.factoryContract.getAuctionInfo(auctionAddress);
            // Read commission info from the auction contract (stored in auctionData struct)
            let auctionDataStruct = null;
            try {
                auctionDataStruct = await auctionContract.auctionData();
            } catch (e) {
                // If auctionData accessor is not available, skip commission fields
                auctionDataStruct = null;
            }
            
            let pendingWithdrawal = "0";
            // Use the account stored on the service (set in initialize)
            if (this.account) {
                const pending = await auctionContract.pendingReturns(this.account);
                pendingWithdrawal = ethers.formatEther(pending);
            }

            return {
                // Dynamic state from auctionContract
                highestBid: ethers.formatEther(auctionState.highestBid),
                highestBidder: auctionState.highestBidder,
                auctionEnded: auctionState.ended,
                reserveMet: auctionState.reserveMet,
                // Commission data (if available)
                commissionTaker: auctionDataStruct ? auctionDataStruct.commissionTaker : ethers.ZeroAddress,
                commissionRateBps: auctionDataStruct ? Number(auctionDataStruct.commissionRateBps) : 0,
                commissionAmount: (auctionDataStruct && auctionState.highestBid)
                    ? ethers.formatEther((BigInt(auctionState.highestBid) * BigInt(auctionDataStruct.commissionRateBps)) / BigInt(10000))
                    : "0",
                
                // Static data from factoryContract
                itemName: staticInfo.itemName,
                itemDescription: staticInfo.itemDescription,
                minBidIncrement: ethers.formatEther(staticInfo.minBidIncrement),
                startTime: Number(staticInfo.startTime),
                endTime: Number(staticInfo.endTime),
                reservePrice: ethers.formatEther(staticInfo.reservePrice),
                
                // Calculated/user-specific data
                isBeneficiary: staticInfo.beneficiary.toLowerCase() === this.account?.toLowerCase(),
                pendingWithdrawal,
            };
        } catch (error) {
            console.error('Error fetching auction details:', error);
            throw error;
        }
    }

    /**
     * Places a bid on an auction.
     * @param {string} auctionAddress The address of the auction contract.
     * @param {string} bidAmount The bid amount in ETH.
     * @returns {Promise<boolean>} A promise that resolves to true if successful.
     */
    async placeBid(auctionAddress, bidAmount) {
        try {
            const auctionContract = new ethers.Contract(auctionAddress, AuctionABI, this.signer);
            const bidAmountWei = ethers.parseEther(bidAmount);

            const tx = await auctionContract.bid({ value: bidAmountWei });
            await tx.wait();

            return true;
        } catch (error) {
            console.error('Error placing bid:', error);
            throw error;
        }
    }

    /**
     * Ends an auction. Can only be called by the beneficiary or after the auction time has passed.
     * @param {string} auctionAddress The address of the auction contract.
     * @returns {Promise<boolean>} A promise that resolves to true if successful.
     */
    async endAuction(auctionAddress) {
        try {
            const auctionContract = new ethers.Contract(auctionAddress, AuctionABI, this.signer);
            const tx = await auctionContract.endAuction();
            await tx.wait();

            return true;
        } catch (error) {
            console.error('Error ending auction:', error);
            throw error;
        }
    }

    /**
     * Withdraws funds for an outbid user.
     * @param {string} auctionAddress The address of the auction contract.
     * @returns {Promise<boolean>} A promise that resolves to true if successful.
     */
    async withdrawFunds(auctionAddress) {
        try {
            const auctionContract = new ethers.Contract(auctionAddress, AuctionABI, this.signer);
            const tx = await auctionContract.withdraw();
            await tx.wait();

            return true;
        } catch (error) {
            console.error('Error withdrawing funds:', error);
            throw error;
        }
    }

    /**
     * Reopens an ended auction. Can only be called by the beneficiary if there were no bids.
     * @param {string} auctionAddress The address of the auction contract.
     * @param {number} newDurationMinutes The new duration in minutes.
     * @returns {Promise<boolean>} A promise that resolves to true if successful.
     */
    async reopenAuction(auctionAddress, newDurationMinutes) {
        try {
            const auctionContract = new ethers.Contract(auctionAddress, AuctionABI, this.signer);
            const newDurationSeconds = newDurationMinutes * 60;

            const tx = await auctionContract.reopenAuction(newDurationSeconds);
            await tx.wait();

            return true;
        } catch (error) {
            console.error('Error reopening auction:', error);
            throw error;
        }
    }

    /**
     * Searches for auctions by name.
     * @param {string} searchTerm The term to search for.
     * @returns {Promise<Array>} A promise that resolves to an array of matching auction objects.
     */
    async searchAuctions(searchTerm) {
        try {
            const auctionAddresses = await this.factoryContract.searchAuctionsByName(searchTerm);
            return await this.getAuctionsFromAddresses(auctionAddresses);
        } catch (error) {
            console.error('Error searching auctions:', error);
            throw error;
        }
    }

    /**
     * Gets the winner of a completed auction.
     * @param {string} auctionAddress The address of the auction contract.
     * @returns {Promise<Object|null>} A promise that resolves to an object with winner info, or null.
     */
    async getAuctionWinner(auctionAddress) {
        try {
            const auctionContract = new ethers.Contract(auctionAddress, AuctionABI, this.provider);
            const auctionState = await auctionContract.getAuctionInfo();

            if (auctionState.ended && auctionState.highestBidder !== ethers.ZeroAddress) {
                return {
                    winner: auctionState.highestBidder,
                    winningBid: ethers.formatEther(auctionState.highestBid),
                    reserveMet: auctionState.reserveMet
                };
            }

            return null;
        } catch (error) {
            console.error('Error getting auction winner:', error);
            throw error;
        }
    }

    /**
     * Listens for events on a specific auction contract.
     * @param {string} auctionAddress The address of the auction contract.
     * @param {Object} callbacks An object with onBidPlaced and onAuctionEnded callbacks.
     * @returns {Function} A function to unsubscribe from the events.
     */
    listenToAuctionEvents(auctionAddress, { onBidPlaced, onAuctionEnded }) {
        const auctionContract = new ethers.Contract(auctionAddress, this.auctionABI, this.provider);

        const bidListener = (bidder, amount, timestamp) => {
            console.log(`Service: BidPlaced event from ${auctionAddress}`, { bidder, amount, timestamp });
            if (onBidPlaced) onBidPlaced({ bidder, amount, timestamp });
        };

        const endListener = (winner, amount, reserveMet) => {
            console.log(`Service: AuctionEnded event from ${auctionAddress}`, { winner, amount, reserveMet });
            if (onAuctionEnded) onAuctionEnded(winner, amount, reserveMet);
        };

        auctionContract.on('BidPlaced', bidListener);
        auctionContract.on('AuctionEnded', endListener);

        // Return an unsubscribe function
        return () => {
            auctionContract.off('BidPlaced', bidListener);
            auctionContract.off('AuctionEnded', endListener);
        };
    }

    /**
     * Listens for events on the AuctionFactory contract.
     * @param {Object} callbacks An object with an onAuctionCreated callback.
     * @returns {Function} A function to unsubscribe from the events.
     */
    listenToFactoryEvents(callbacks) {
        const createdFilter = this.factoryContract.filters.AuctionCreated();

        this.factoryContract.on(createdFilter, (auctionAddress, beneficiary, itemName, itemDescription, minBidIncrement, duration, reservePrice, timestamp, event) => {
            if (callbacks.onAuctionCreated) {
                callbacks.onAuctionCreated({
                    auctionAddress,
                    beneficiary,
                    itemName,
                    itemDescription,
                    minBidIncrement: ethers.formatEther(minBidIncrement),
                    duration: Number(duration),
                    reservePrice: ethers.formatEther(reservePrice),
                    timestamp: Number(timestamp)
                });
            }
        });

        return () => {
            this.factoryContract.removeAllListeners();
        };
    }
}

export default new AuctionService();
