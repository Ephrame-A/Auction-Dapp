import React, { useState, useEffect, useCallback } from 'react';
import { ethers } from 'ethers';
import AuctionService from '../services/AuctionService';
import AuctionCard from './AuctionCard';
import WinnerModal from './WinnerModal';
import { getFriendlyErrorMessage } from '../utils/errorUtils';
import './EnhancedBidding.css';

// Utility to shorten Ethereum addresses
const getShortenedAddress = (address) => {
    if (!address || typeof address !== 'string') return '';
    return address.substring(0, 6) + '...' + address.substring(address.length - 4);
};

const EnhancedBidding = () => {
    // Wallet and contract states
    const [currentAccount, setCurrentAccount] = useState(null);
    const [provider, setProvider] = useState(null);
    const [networkConnected, setNetworkConnected] = useState(false);
    const [accountBalance, setAccountBalance] = useState('0');
    
    // Loading and error states
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState(null);
    
    // Auction listing states
    const [auctions, setAuctions] = useState([]);
    const [selectedAuction, setSelectedAuction] = useState(null);
    const [viewMode, setViewMode] = useState("list"); // "list", "create", "details"
    
    // Filter states
    const [filters, setFilters] = useState({
        status: 'all', // 'all', 'active', 'ended', 'upcoming'
        searchTerm: '',
    });
    
    // Winner modal states
    const [showWinnerModal, setShowWinnerModal] = useState(false);
    const [winnerInfo, setWinnerInfo] = useState(null);
    
    // Current auction details
    const [auctionDetails, setAuctionDetails] = useState(null);
    
    // Auction creation form
    const [newAuction, setNewAuction] = useState({
        itemName: "",
        itemDescription: "",
        duration: "",
        minBidIncrement: "",
        reservePrice: ""
    });

    // Load auctions from contracts
    const loadAuctions = useCallback(async () => {
        console.log('loadAuctions called, AuctionService.provider:', AuctionService.provider);
        if (!AuctionService.provider) {
            console.log('AuctionService.provider is null, skipping loadAuctions');
            return;
        }

        try {
            setIsLoading(true);
            let auctionData;

            switch (filters.status) {
                case 'active':
                    auctionData = await AuctionService.getActiveAuctions();
                    break;
                case 'ended':
                    auctionData = await AuctionService.getEndedAuctions();
                    break;
                case 'upcoming':
                    const allAuctions = await AuctionService.getAllAuctions();
                    auctionData = allAuctions.filter(auction => auction.startTime > Date.now() / 1000);
                    break;
                default:
                    auctionData = await AuctionService.getAllAuctions();
            }

            if (filters.searchTerm) {
                auctionData = auctionData.filter(auction => 
                    auction.itemName.toLowerCase().includes(filters.searchTerm.toLowerCase()) ||
                    auction.itemDescription.toLowerCase().includes(filters.searchTerm.toLowerCase())
                );
            }

            setAuctions(auctionData);
        } catch (error) {
            console.error('Error loading auctions:', error);
            setError(getFriendlyErrorMessage(error));
        } finally {
            setIsLoading(false);
        }
    }, [filters]);

    // Load auction details
    const loadAuctionDetails = useCallback(async (auctionAddress) => {
        if (!auctionAddress || !currentAccount) return null;

        try {
            setIsLoading(true);
            const details = await AuctionService.getAuctionDetails(auctionAddress);
            setAuctionDetails(details);
            return details;
        } catch (error) {
            console.error('Error loading auction details:', error);
            const friendlyError = getFriendlyErrorMessage(error);
            setError(friendlyError || "Failed to load auction details.");
            return null;
        } finally {
            setIsLoading(false);
        }
    }, [currentAccount]);

    // Check if connected to correct network
    const checkCorrectNetwork = async () => {
        if (!window.ethereum) return false;
        try {
            const chainId = await window.ethereum.request({ method: 'eth_chainId' });
            return chainId === '0x7a69' || chainId === '0x7A69';
        } catch (error) {
            console.error('Error checking network:', error);
            return false;
        }
    };

    // Switch to Hardhat network
    const switchToHardhatNetwork = async () => {
        if (!window.ethereum) {
            setError("Please install MetaMask to use this dApp.");
            return;
        }

        try {
            setIsLoading(true);
            setError(null);

            // Check if already on correct network
            if (await checkCorrectNetwork()) {
                console.log('Already on correct network');
                setNetworkConnected(true);
                if (currentAccount) {
                    await connectWallet();
                }
                return;
            }

            console.log('Switching to Hardhat network...');
            await window.ethereum.request({
                method: 'wallet_switchEthereumChain',
                params: [{ chainId: '0x7A69' }],
            });

            // After switching, reconnect if we have an account
            if (currentAccount) {
                await connectWallet();
            }

        } catch (switchError) {
            console.log('Network switch error:', switchError);
            if (switchError.code === 4902) {
                try {
                    console.log('Adding Hardhat network...');
                    await window.ethereum.request({
                        method: 'wallet_addEthereumChain',
                        params: [{
                            chainId: '0x7A69',
                            chainName: 'Hardhat Localhost',
                            nativeCurrency: { name: 'ETH', symbol: 'ETH', decimals: 18 },
                            rpcUrls: ['http://127.0.0.1:8545'],
                            blockExplorerUrls: []
                        }]
                    });

                    // After adding network, continue with connection
                    console.log('Network added, continuing with connection...');
                } catch (addError) {
                    console.error("Failed to add Hardhat network:", addError);
                    setError(getFriendlyErrorMessage(addError));
                }
            } else {
                console.error("Failed to switch network:", switchError);
                setError(getFriendlyErrorMessage(switchError));
            }
        } finally {
            setIsLoading(false);
        }
    };

    // Connect wallet
    const connectWallet = async () => {
        if (!window.ethereum) {
            setError("Please install MetaMask to use this dApp.");
            return;
        }

        try {
            console.log('Starting wallet connection...');
            setIsLoading(true);
            setError(null);

            // Check current network
            const currentChainId = await window.ethereum.request({ method: 'eth_chainId' });
            console.log('Current chain ID:', currentChainId);

            // Switch to Hardhat network if not already on it
            if (currentChainId !== '0x7a69' && currentChainId !== '0x7A69') {
                console.log('Switching to Hardhat network...');
                try {
                    await window.ethereum.request({
                        method: 'wallet_switchEthereumChain',
                        params: [{ chainId: '0x7A69' }],
                    });
                } catch (switchError) {
                    console.log('Network switch error:', switchError);
                    // If network doesn't exist, add it
                    if (switchError.code === 4902) {
                        try {
                            console.log('Adding Hardhat network...');
                            await window.ethereum.request({
                                method: 'wallet_addEthereumChain',
                                params: [{
                                    chainId: '0x7A69',
                                    chainName: 'Hardhat Localhost',
                                    nativeCurrency: { name: 'ETH', symbol: 'ETH', decimals: 18 },
                                    rpcUrls: ['http://127.0.0.1:8545'],
                                    blockExplorerUrls: []
                                }]
                            });
                        } catch (addError) {
                            console.error("Failed to add Hardhat network:", addError);
                            setError(getFriendlyErrorMessage(addError));
                            setIsLoading(false);
                            return;
                        }
                    } else {
                        console.error("Failed to switch network:", switchError);
                        setError(getFriendlyErrorMessage(switchError));
                        setIsLoading(false);
                        return;
                    }
                }
            }

            console.log('Creating provider and connecting...');
            // Create provider and get accounts
            const newProvider = new ethers.BrowserProvider(window.ethereum);
            console.log('Provider created:', newProvider);

            const accounts = await newProvider.send("eth_requestAccounts", []);
            console.log('Accounts received:', accounts);

            if (accounts.length === 0) {
                throw new Error('No accounts found. Please connect your wallet.');
            }

            const newAccount = accounts[0];
            console.log('Using account:', newAccount);

            const newSigner = await newProvider.getSigner();
            const signerAddress = await newSigner.getAddress();
            console.log('Signer address:', signerAddress);

            // Update state
            setProvider(newProvider);
            setCurrentAccount(newAccount);
            setNetworkConnected(true);

            // Check balance
            const balance = await checkAccountBalance(newAccount, newProvider);
            console.log(`Connected account balance: ${balance} ETH`);

            console.log('Initializing AuctionService...');
            await AuctionService.initialize(newProvider, newSigner, newAccount);
            
            console.log('Loading auctions...');
            await loadAuctions();
            
            console.log('Wallet connected successfully!');
        } catch (error) {
            console.error("Failed to connect wallet:", error);
            setError(getFriendlyErrorMessage(error));
        } finally {
            setIsLoading(false);
        }
    };

    // Handle auction selection
    const handleAuctionSelect = async (auction) => {
        setSelectedAuction(auction);
        setAuctionDetails(null); // Clear previous details
        setViewMode("details");
        await loadAuctionDetails(auction.contractAddress);
    };

    // Handle bidding
    const handleBid = async () => {
        if (!selectedAuction) {
            setError("No auction selected.");
            return;
        }

        // Validate connection and balance
        if (!(await validateConnection())) {
            return;
        }

        const bidAmountStr = prompt("Enter your bid amount in ETH:");
        if (!bidAmountStr) return;

        // Validate bid amount
        const bidAmount = parseFloat(bidAmountStr);
        if (isNaN(bidAmount) || bidAmount <= 0) {
            setError("Please enter a valid bid amount greater than 0.");
            return;
        }

        try {
            setIsLoading(true);
            setError(null);
            await AuctionService.placeBid(selectedAuction.contractAddress, bidAmountStr);

            // Reload data after successful bid
                const returned = await loadAuctionDetails(selectedAuction.contractAddress);
                await loadAuctions();

            // Update balance after successful bid
            if (currentAccount && provider) {
                const newBalance = await checkAccountBalance(currentAccount, provider);
                setAccountBalance(newBalance);
            }

            alert("Bid placed successfully!");
        } catch (error) {
            console.error("Error placing bid:", error);
            setError(getFriendlyErrorMessage(error));
        } finally {
            setIsLoading(false);
        }
    };

    // Handle auction creation
    const handleCreateAuction = async (e) => {
        e.preventDefault();
        
        // Validate connection and balance
        if (!(await validateConnection())) {
            return;
        }

        if (!newAuction.itemName || !newAuction.duration || !newAuction.minBidIncrement || !newAuction.reservePrice) {
            setError("Please fill in all required fields.");
            return;
        }

        try {
            setIsLoading(true);
            setError(null);
            // If user uploaded an image (data URL), embed it into the description so the contract/factory stores it
            let descriptionToSend = newAuction.itemDescription || '';
            if (newAuction.image && !descriptionToSend.includes('<img')) {
                // Small safety: append the img tag at the end of the description
                descriptionToSend = `${descriptionToSend}\n<img src="${newAuction.image}" alt="${newAuction.itemName || 'item'}"/>`;
            }

            const newAuctionAddress = await AuctionService.createAuction(
                newAuction.itemName,
                descriptionToSend,
                parseInt(newAuction.duration, 10),
                newAuction.minBidIncrement,
                newAuction.reservePrice
            );

            setNewAuction({ itemName: "", itemDescription: "", duration: "", minBidIncrement: "", reservePrice: "" });
            await loadAuctions();

            // Select and load the newly created auction so the user sees it immediately
            if (newAuctionAddress) {
                const created = { id: newAuctionAddress, contractAddress: newAuctionAddress };
                setSelectedAuction(created);
                await loadAuctionDetails(newAuctionAddress);
                setViewMode('details');
            } else {
                setViewMode("list");
            }

            // Update balance after successful auction creation
            if (currentAccount && provider) {
                const newBalance = await checkAccountBalance(currentAccount, provider);
                setAccountBalance(newBalance);
            }

            alert("Auction created successfully!");
        } catch (error) {
            console.error("Error creating auction:", error);
            setError(getFriendlyErrorMessage(error));
        } finally {
            setIsLoading(false);
        }
    };

    // Disconnect wallet
    const disconnectWallet = async () => {
        try {
            setIsLoading(true);
            setCurrentAccount(null);
            setProvider(null);
            setNetworkConnected(false);
            setAuctions([]);
            setSelectedAuction(null);
            setAuctionDetails(null);
            setViewMode("list");
            AuctionService.deinitialize();
            setError(null);
        } catch (error) {
            console.error('Error disconnecting wallet:', error);
            setError(getFriendlyErrorMessage(error));
        } finally {
            setIsLoading(false);
        }
    };

    // Check account balance
    const checkAccountBalance = async (account, provider) => {
        try {
            if (!account || !provider) {
                console.log('No account or provider available for balance check');
                setAccountBalance('0');
                return '0';
            }

            const balance = await provider.getBalance(account);
            const balanceInEth = ethers.formatEther(balance);
            console.log(`Account ${account} balance: ${balanceInEth} ETH`);
            setAccountBalance(balanceInEth);
            return balanceInEth;
        } catch (error) {
            console.error('Error checking balance:', error);
            setAccountBalance('0');
            return '0';
        }
    };

    // Validate connection and balance before transactions
    const validateConnection = async () => {
        if (!currentAccount || !provider) {
            setError('Please connect your wallet first.');
            return false;
        }

        // Check network
        const currentChainId = await window.ethereum.request({ method: 'eth_chainId' });
        if (currentChainId !== '0x7a69' && currentChainId !== '0x7A69') {
            setError('Please connect to the Hardhat Localhost network.');
            return false;
        }

        // Check balance
        const balance = await checkAccountBalance(currentAccount, provider);
        if (parseFloat(balance) === 0) {
            setError('Your account has 0 ETH balance. Please ensure you are using a funded account from the Hardhat node.');
            return false;
        }

        return true;
    };
    // Handle auction ending
    const handleEndAuction = async () => {
        if (!selectedAuction) return;

        // Validate connection and balance
        if (!(await validateConnection())) {
            return;
        }

        try {
            setIsLoading(true);
            setError(null);
            await AuctionService.endAuction(selectedAuction.contractAddress);
            // Reload both details and list
            const returned = await loadAuctionDetails(selectedAuction.contractAddress);
            await loadAuctions();

            // Update balance after successful auction ending
            if (currentAccount && provider && networkConnected) {
                const newBalance = await checkAccountBalance(currentAccount, provider);
                setAccountBalance(newBalance);
            }

            // 4. Show winner modal if reserve met (use up-to-date returned details)
            if (returned && returned.reserveMet && returned.highestBidder && returned.highestBidder !== ethers.ZeroAddress) {
                setWinnerInfo({ auction: returned, winner: returned.highestBidder });
                setShowWinnerModal(true);
            }
            alert("Auction ended successfully!");
        } catch (error) {
            // 2. Always use getFriendlyErrorMessage
            setError(getFriendlyErrorMessage(error));
        } finally {
            setIsLoading(false);
        }
    };

    // Enhanced withdraw handler that shows friendly errors and refreshes UI
    const handleWithdraw = async () => {
        if (!selectedAuction) return;

        // Ensure we have the latest auction details and that the auction has ended
        const details = await loadAuctionDetails(selectedAuction.contractAddress);
        if (!details) return; // error already set by loadAuctionDetails

        if (!details.auctionEnded) {
            setError('This action can only be performed after the auction has ended.');
            return;
        }

        try {
            setIsLoading(true);
            setError(null);
            await AuctionService.withdrawFunds(selectedAuction.contractAddress);
            // Refresh details and list
            await Promise.all([
                loadAuctionDetails(selectedAuction.contractAddress),
                loadAuctions()
            ]);
            // Update balance
            if (currentAccount && provider && networkConnected) {
                const newBalance = await checkAccountBalance(currentAccount, provider);
                setAccountBalance(newBalance);
            }
            alert('Withdrawal successful');
        } catch (error) {
            console.error('Error withdrawing funds:', error);
            setError(getFriendlyErrorMessage(error));
        } finally {
            setIsLoading(false);
        }
    };
    
    // Show winner announcement
    const showWinnerAnnouncement = useCallback(async (auction, winner, reserveMet) => {
        if (reserveMet && winner !== ethers.ZeroAddress) {
            setWinnerInfo({ auction, winner });
            setShowWinnerModal(true);
        } else if (!reserveMet) {
            setError("Auction ended but the reserve price was not met. The highest bidder has been refunded.");
        }
    }, []);

    // Initial load and filter changes
    useEffect(() => {
        if (currentAccount) {
            loadAuctions();
        }
    }, [currentAccount, filters, loadAuctions]);

    // Event listeners
    useEffect(() => {
        if (!AuctionService.factoryContract) return;

        const onAuctionCreated = (newAuctionAddress, itemName) => {
            console.log('New auction created, reloading...', newAuctionAddress, itemName);
            loadAuctions();
        };
        AuctionService.listenToFactoryEvents({ onAuctionCreated });

        return () => {
            if (AuctionService.factoryContract) {
                AuctionService.factoryContract.off('AuctionCreated', onAuctionCreated);
            }
        };
    }, [loadAuctions]);

    // Auction-specific event listeners
    useEffect(() => {
        if (!selectedAuction) return;

        const onBidPlaced = () => {
            console.log('Bid placed on selected auction, reloading details...');
            loadAuctionDetails(selectedAuction.contractAddress);
            loadAuctions(); // Also reload list to update highest bid
        };

        const onAuctionEnded = async (winner, amount, reserveMet) => {
            console.log('Selected auction ended.');
            // Reload details and list to get final state, and use returned fresh details for the winner modal
            const details = await loadAuctionDetails(selectedAuction.contractAddress);
            await loadAuctions();
            if (details) {
                // include contract address so the modal can initiate withdraw if needed
                details.contractAddress = selectedAuction.contractAddress;
                // attach withdraw handler
                details.onWithdraw = async () => {
                    try {
                        setIsLoading(true);
                        await AuctionService.withdrawFunds(details.contractAddress);
                        await loadAuctionDetails(details.contractAddress);
                        await loadAuctions();
                        alert('Withdrawal successful');
                    } catch (err) {
                        console.error('Withdrawal failed from modal:', err);
                        setError(getFriendlyErrorMessage(err));
                    } finally {
                        setIsLoading(false);
                    }
                };

                showWinnerAnnouncement(details, winner, reserveMet);
            } else {
                // Fallback to previous behavior if details couldn't be loaded
                const fallback = { ...selectedAuction, contractAddress: selectedAuction.contractAddress };
                fallback.onWithdraw = async () => { onClose(); };
                showWinnerAnnouncement(fallback, winner, reserveMet);
            }
        };

        const unsubscribe = AuctionService.listenToAuctionEvents(selectedAuction.contractAddress, {
            onBidPlaced,
            onAuctionEnded
        });

        return unsubscribe;
    }, [selectedAuction, loadAuctionDetails, loadAuctions, showWinnerAnnouncement]);

    // MetaMask account and network change listeners
    useEffect(() => {
        if (!window.ethereum) return;

        let isMounted = true;

        const handleAccountsChanged = async (accounts) => {
            console.log('Accounts changed:', accounts);

            try {
                if (accounts.length === 0) {
                    // User disconnected all accounts
                    console.log('User disconnected');
                    if (isMounted) {
                        setCurrentAccount(null);
                        setProvider(null);
                        setNetworkConnected(false);
                        setAuctions([]);
                        setSelectedAuction(null);
                        setAuctionDetails(null);
                        AuctionService.deinitialize();
                    }
                    return;
                }

                const newAccount = accounts[0];
                console.log('New account:', newAccount);

                if (newAccount !== currentAccount) {
                    console.log('Account changed, updating...');

                    // Small delay to ensure network state is stable
                    await new Promise(resolve => setTimeout(resolve, 100));

                    // Check network again after account change
                    const currentChainId = await window.ethereum.request({ method: 'eth_chainId' });
                    const isCorrectNetwork = currentChainId === '0x7a69' || currentChainId === '0x7A69';

                    if (!isCorrectNetwork) {
                        console.log('Wrong network after account change, disconnecting...');
                        if (isMounted) {
                            setCurrentAccount(null);
                            setProvider(null);
                            setNetworkConnected(false);
                            setAuctions([]);
                            setSelectedAuction(null);
                            setAuctionDetails(null);
                            AuctionService.deinitialize();
                            setError('Please connect to the Hardhat Localhost network.');
                        }
                        return;
                    }

                    // Create new provider and signer for the new account
                    const newProvider = new ethers.BrowserProvider(window.ethereum);
                    const newSigner = await newProvider.getSigner();

                    // Check balance for the new account
                    const balance = await checkAccountBalance(newAccount, newProvider);
                    console.log(`New account ${newAccount} balance: ${balance} ETH`);

                    if (isMounted) {
                        setCurrentAccount(newAccount);
                        setProvider(newProvider);
                        setNetworkConnected(true);

                        // Re-initialize AuctionService with new account
                        await AuctionService.initialize(newProvider, newSigner, newAccount);

                        // Clear current auction details to force reload
                        setAuctionDetails(null);
                        setSelectedAuction(null);
                        setViewMode("list");

                        // Reload auctions for new account
                        await loadAuctions();
                    }
                }
            } catch (error) {
                console.error('Error handling account change:', error);
                if (isMounted) {
                    setError(getFriendlyErrorMessage(error));
                }
            }
        };

        const handleChainChanged = async (chainId) => {
            console.log('Network changed to:', chainId);

            try {
                // Check if we're still on the correct network
                const isCorrect = chainId === '0x7a69' || chainId === '0x7A69';
                setNetworkConnected(isCorrect);

                if (!isCorrect) {
                    console.log('Network changed away from Hardhat, disconnecting...');
                    if (isMounted) {
                        setCurrentAccount(null);
                        setProvider(null);
                        setNetworkConnected(false);
                        setAuctions([]);
                        setSelectedAuction(null);
                        setAuctionDetails(null);
                        AuctionService.deinitialize();
                        setError('Please connect to the Hardhat Localhost network.');
                    }
                    return;
                }

                // If we're back on the correct network and have an account, reconnect
                if (currentAccount && isMounted) {
                    console.log('Back on correct network, reconnecting...');
                    const newProvider = new ethers.BrowserProvider(window.ethereum);
                    const newSigner = await newProvider.getSigner();

                    setProvider(newProvider);
                    await AuctionService.initialize(newProvider, newSigner, currentAccount);
                    await loadAuctions();
                }
            } catch (error) {
                console.error('Error handling network change:', error);
                if (isMounted) {
                    setError(getFriendlyErrorMessage(error));
                }
            }
        };

        // Set up listeners
        window.ethereum.on('accountsChanged', handleAccountsChanged);
        window.ethereum.on('chainChanged', handleChainChanged);

        // Cleanup function
        return () => {
            isMounted = false;
            if (window.ethereum) {
                window.ethereum.removeListener('accountsChanged', handleAccountsChanged);
                window.ethereum.removeListener('chainChanged', handleChainChanged);
            }
        };
    }, [currentAccount, loadAuctions]);

    // Check network status on mount
    useEffect(() => {
        const checkNetworkStatus = async () => {
            if (window.ethereum) {
                const isCorrect = await checkCorrectNetwork();
                setNetworkConnected(isCorrect);
            }
        };
        checkNetworkStatus();
    }, []);


    // Reload auction details when account changes
    useEffect(() => {
        if (currentAccount && selectedAuction && viewMode === 'details') {
            console.log('Account changed, reloading auction details...');
            loadAuctionDetails(selectedAuction.contractAddress);
        }
    }, [currentAccount, selectedAuction, viewMode, loadAuctionDetails]);

    // Update account balance when account changes
    useEffect(() => {
        const updateBalance = async () => {
            if (currentAccount && provider && networkConnected) {
                try {
                    const balance = await checkAccountBalance(currentAccount, provider);
                    setAccountBalance(balance);
                } catch (error) {
                    console.error('Error updating balance:', error);
                    setAccountBalance('0');
                }
            } else {
                setAccountBalance('0');
            }
        };
        updateBalance();
    }, [currentAccount, provider, networkConnected]);

    // Timer for auction details
    useEffect(() => {
        // Only run when we're viewing details and there is a known endTime/ended state.
        if (viewMode !== 'details' || !auctionDetails) return;

        // If auction already ended, ensure the UI shows that (but avoid forcing state every render)
        if (auctionDetails.auctionEnded) {
            setAuctionDetails(prev => {
                if (prev.timeLeft === "Auction Ended") return prev;
                return { ...prev, timeLeft: "Auction Ended" };
            });
            return;
        }

        // Use endTime and auctionEnded as effect dependencies so the interval isn't recreated
        const endTime = Number(auctionDetails.endTime);

        const timer = setInterval(() => {
            const now = Math.floor(Date.now() / 1000);
            const remaining = endTime - now;

            if (remaining > 0) {
                const days = Math.floor(remaining / (3600 * 24));
                const hours = Math.floor((remaining % (3600 * 24)) / 3600);
                const minutes = Math.floor((remaining % 3600) / 60);
                const seconds = remaining % 60;

                let parts = [];
                if (days > 0) parts.push(`${days}d`);
                if (hours > 0) parts.push(`${hours}h`);
                if (minutes > 0) parts.push(`${minutes}m`);
                parts.push(`${seconds}s`);

                const newTimeLeft = parts.join(' ');
                setAuctionDetails(prev => {
                    if (!prev) return prev;
                    if (prev.timeLeft === newTimeLeft) return prev; // avoid unnecessary state updates
                    return { ...prev, timeLeft: newTimeLeft };
                });
            } else {
                setAuctionDetails(prev => {
                    if (!prev) return prev;
                    if (prev.timeLeft === "Auction Ended" && prev.auctionEnded) return prev;
                    return { ...prev, timeLeft: "Auction Ended", auctionEnded: true };
                });
                clearInterval(timer);
            }
        }, 1000);

        return () => clearInterval(timer);
    }, [viewMode, auctionDetails?.endTime, auctionDetails?.auctionEnded]);

    // Reload auction details when account changes
    useEffect(() => {
        if (currentAccount && selectedAuction && viewMode === 'details') {
            console.log('Account changed, reloading auction details...');
            loadAuctionDetails(selectedAuction.contractAddress);
        }
    }, [currentAccount, selectedAuction, viewMode]);


    return (
        <div className="enhanced-bidding-container">
            <header className="app-header">
                <h1 className="app-title">Auction Platform</h1>
                <div className="header-actions">
                    {!currentAccount ? (
                        <div className="wallet-connection">
                            <button onClick={connectWallet} className="connect-button primary">
                                Connect Wallet
                            </button>
                        </div>
                    ) : (
                        <div className="account-info">
                            <div className="network-status">
                                <span className={`network-indicator ${networkConnected ? 'connected' : ''}`}></span>
                                {networkConnected ? 'Hardhat' : 'Wrong Network'}
                            </div>
                            <div className="account-details">
                                <span className="account-address">
                                    {getShortenedAddress(currentAccount)}
                                </span>
                                <span className="account-balance">
                                    {accountBalance} ETH
                                </span>
                            </div>
                            <button onClick={disconnectWallet} className="disconnect-button">
                                Disconnect
                            </button>
                        </div>
                    )}
                </div>
            </header>

            {isLoading && <div className="loading-overlay"><div className="loading-spinner"></div></div>}
            {error && (
                <div className="error-message">
                    {error}
                    <button onClick={() => setError(null)} className="error-close">×</button>
                </div>
            )}

            <nav className="view-navigation">
                <button className={`nav-button ${viewMode === 'list' ? 'active' : ''}`} onClick={() => setViewMode('list')}>
                    Auction List ({auctions.length})
                </button>
                <button className={`nav-button ${viewMode === 'create' ? 'active' : ''}`} onClick={() => setViewMode('create')}>
                    Create Auction
                </button>
                {selectedAuction && (
                    <button className={`nav-button ${viewMode === 'details' ? 'active' : ''}`} onClick={() => setViewMode('details')}>
                        Auction Details
                    </button>
                )}
            </nav>

            {viewMode === 'list' && (
                <div className="auction-list-container">
                    <div className="filters-section">
                        <div className="filter-group">
                            <label>Status:</label>
                            <select value={filters.status} onChange={(e) => setFilters(prev => ({ ...prev, status: e.target.value }))}>
                                <option value="all">All</option>
                                <option value="active">Active</option>
                                <option value="ended">Ended</option>
                            </select>
                        </div>
                        <div className="filter-group">
                            <label>Search:</label>
                            <input type="text" placeholder="Search by name..." value={filters.searchTerm} onChange={(e) => setFilters(prev => ({ ...prev, searchTerm: e.target.value }))} />
                        </div>
                    </div>
                    <div className="auctions-grid">
                        {auctions.length === 0 ? (
                            <p>No auctions found.</p>
                        ) : (
                            auctions
                                .filter(auction => {
                                    if (filters.status === 'active') return !auction.ended;
                                    if (filters.status === 'ended') return auction.ended;
                                    if (filters.status === 'upcoming') return auction.startTime > Date.now() / 1000;
                                    return true;
                                })
                                .map(auction => (
                                    <AuctionCard key={auction.id} auction={auction} onSelect={handleAuctionSelect} isSelected={selectedAuction?.id === auction.id} />
                                ))
                        )}
                    </div>
                </div>
            )}

            {viewMode === 'create' && (
                <div className="create-auction-container">
                    <h2>Create New Auction</h2>
                    <form onSubmit={handleCreateAuction} className="auction-form">
                        <div className="form-group">
                            <label>Item Name:</label>
                            <input type="text" value={newAuction.itemName} onChange={(e) => setNewAuction(prev => ({ ...prev, itemName: e.target.value }))} required />
                        </div>
                        <div className="form-group">
                            <label>Description:</label>
                            <textarea value={newAuction.itemDescription} onChange={(e) => setNewAuction(prev => ({ ...prev, itemDescription: e.target.value }))} />
                        </div>
                        <div className="form-row">
                            <div className="form-group">
                                <label>Duration (minutes):</label>
                                <input type="number" value={newAuction.duration} onChange={(e) => setNewAuction(prev => ({ ...prev, duration: e.target.value }))} required min="1" />
                            </div>
                            <div className="form-group">
                                <label>Min Bid Increment (ETH):</label>
                                <input type="text" value={newAuction.minBidIncrement} onChange={(e) => setNewAuction(prev => ({ ...prev, minBidIncrement: e.target.value }))} required pattern="[0-9]*[.]?[0-9]+" />
                            </div>
                            <div className="form-group">
                                <label>Reserve Price (ETH):</label>
                                <input type="text" value={newAuction.reservePrice} onChange={(e) => setNewAuction(prev => ({ ...prev, reservePrice: e.target.value }))} required pattern="[0-9]*[.]?[0-9]+" />
                            </div>
                        </div>
                        {/* Image upload removed - descriptions will be plain text */}
                        <button type="submit" className="create-button" disabled={!networkConnected || !currentAccount}>
                            Create Auction
                        </button>
                        {!networkConnected || !currentAccount ? (
                            <p className="helper-text">Connect your wallet to create an auction.</p>
                        ) : null}
                    </form>
                </div>
            )}

            {viewMode === 'details' && auctionDetails && (
                <div className="auction-details-container">
                    <div className="auction-header">
                        <h2>{auctionDetails.itemName}</h2>
                        <span className={`status-badge ${auctionDetails.auctionEnded ? 'ended' : 'active'}`}>
                            {auctionDetails.auctionEnded ? 'Ended' : 'Active'}
                        </span>
                    </div>
                    <div className="auction-info">
                        {(() => {
                            const desc = auctionDetails.itemDescription || '';
                            const imgMatch = desc.match(/<img[^>]*src=["']([^"']+)["'][^>]*>/i);
                            const img = imgMatch ? imgMatch[1] : null;
                            const cleaned = desc.replace(/<img[^>]*>/gi, '');

                            return (
                                <>
                                    {img && <div className="auction-image-preview"><img src={img} alt={auctionDetails.itemName} className="auction-image"/></div>}
                                    <p><strong>Description:</strong> {cleaned}</p>
                                    <p><strong>Time Remaining:</strong> {auctionDetails.timeLeft}</p>
                                    <p><strong>Highest Bid:</strong> {auctionDetails.highestBid} ETH</p>
                                    <p><strong>Highest Bidder:</strong> {auctionDetails.highestBidder.substring(0,6)}...{auctionDetails.highestBidder.substring(38)}</p>
                                    <p><strong>Reserve Price:</strong> {auctionDetails.reservePrice} ETH ({auctionDetails.reserveMet ? "Met" : "Not Met"})</p>
                                </>
                            );
                        })()}
                    </div>

                    {parseFloat(auctionDetails.pendingWithdrawal) > 0 && (
                        <div className="withdrawal-notice">
                            <p>You have {auctionDetails.pendingWithdrawal} ETH to withdraw.</p>
                            <button onClick={handleWithdraw} className="withdraw-button">Withdraw</button>
                        </div>
                    )}

                    <div className="action-buttons">
                        {!auctionDetails.auctionEnded && !auctionDetails.isBeneficiary && currentAccount && currentAccount.toLowerCase() !== auctionDetails.beneficiary?.toLowerCase() && (
                            <button onClick={handleBid} className="bid-button">Place Bid</button>
                        )}
                        {auctionDetails.isBeneficiary && !auctionDetails.auctionEnded && (
                            <button onClick={handleEndAuction} className="end-button">End Auction</button>
                        )}
                    </div>

                    {auctionDetails?.image && (
                        <div className="auction-image-container">
                            <img src={auctionDetails.image} alt="Auction Item" className="auction-image" />
                        </div>
                    )}
                </div>
            )}

            <WinnerModal
                isOpen={showWinnerModal}
                winner={winnerInfo?.winner}
                auction={winnerInfo?.auction}
                onClose={() => setShowWinnerModal(false)}
                isCurrentUserWinner={winnerInfo?.winner === currentAccount}
            />
        </div>
    );
};

export default EnhancedBidding;
