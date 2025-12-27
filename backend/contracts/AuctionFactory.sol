// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "./Auction.sol";

contract AuctionFactory {
    address public owner;
    uint256 public commissionRateBps; // Commission rate in basis points (1% = 100)

    // Array to store all created auctions
    address[] public auctions;
    
    // Mapping to track auction details for efficient querying
    mapping(address => AuctionInfo) public auctionInfo;
    
    // Mapping to track user's auctions
    mapping(address => address[]) public userAuctions;
    
    // Events for frontend integration
    event AuctionCreated(
        address indexed auctionAddress,
        address indexed beneficiary,
        string itemName,
        string itemDescription,
        uint256 minBidIncrement,
        uint256 auctionDurationSeconds,
        uint256 reservePrice,
        uint256 creationTime
    );
    
    event AuctionEnded(
        address indexed auctionAddress,
        address indexed winner,
        uint256 finalBid,
        bool reserveMet
    );

    struct AuctionInfo {
        address beneficiary;
        string itemName;
        string itemDescription;
        uint256 reservePrice;
        uint256 minBidIncrement;
        uint256 startTime;
        uint256 endTime;
        uint256 creationTime;
        bool exists;
    }

    // Custom errors
    error InvalidParameters();
    error AuctionNotFound();
    error DuplicateAuction();

    constructor(uint256 _commissionRateBps) {
        owner = msg.sender;
        commissionRateBps = _commissionRateBps;
    }

    function createAuction(
        string memory _itemName,
        string memory _itemDescription,
        uint256 _auctionDurationSeconds,
        uint256 _minBidIncrement,
        uint256 _reservePrice
    ) external returns (address newAuction) {
        // Validate parameters
        if (bytes(_itemName).length == 0 || 
            bytes(_itemDescription).length == 0 || 
            _auctionDurationSeconds == 0 || 
            _minBidIncrement == 0 || 
            _reservePrice == 0) {
            revert InvalidParameters();
        }

        // Deploy new auction contract
        Auction auction = new Auction(
            msg.sender,
            _itemName,
            _itemDescription,
            _auctionDurationSeconds,
            _minBidIncrement,
            _reservePrice,
            owner,
            commissionRateBps
        );

        address auctionAddress = address(auction);
        
        // Store auction information
        auctions.push(auctionAddress);
        
        auctionInfo[auctionAddress] = AuctionInfo({
            beneficiary: msg.sender,
            itemName: _itemName,
            itemDescription: _itemDescription,
            reservePrice: _reservePrice,
            minBidIncrement: _minBidIncrement,
            startTime: block.timestamp,
            endTime: block.timestamp + _auctionDurationSeconds,
            creationTime: block.timestamp,
            exists: true
        });

        // Track user's auctions
        userAuctions[msg.sender].push(auctionAddress);

        emit AuctionCreated(
            auctionAddress,
            msg.sender,
            _itemName,
            _itemDescription,
            _minBidIncrement,
            _auctionDurationSeconds,
            _reservePrice,
            block.timestamp
        );

        return auctionAddress;
    }

    // View functions for frontend integration
    function getAllAuctions() external view returns (address[] memory) {
        return auctions;
    }

    function getAuctionsByUser(address user) external view returns (address[] memory) {
        return userAuctions[user];
    }

    function getAuctionCount() external view returns (uint256) {
        return auctions.length;
    }

    function getAuctionInfo(address auctionAddress) external view returns (AuctionInfo memory) {
        if (!auctionInfo[auctionAddress].exists) {
            revert AuctionNotFound();
        }
        return auctionInfo[auctionAddress];
    }

    function getActiveAuctions() external view returns (address[] memory) {
        uint256 activeCount = 0;
        
        // First pass: count active auctions
        for (uint256 i = 0; i < auctions.length; i++) {
            if (auctionInfo[auctions[i]].exists) {
                Auction auction = Auction(payable(auctions[i]));
                if (auction.isAuctionActive()) {
                    activeCount++;
                }
            }
        }

        // Second pass: collect active auction addresses
        address[] memory activeAuctions = new address[](activeCount);
        uint256 currentIndex = 0;
        
        for (uint256 i = 0; i < auctions.length; i++) {
            if (auctionInfo[auctions[i]].exists) {
                Auction auction = Auction(payable(auctions[i]));
                if (auction.isAuctionActive()) {
                    activeAuctions[currentIndex] = auctions[i];
                    currentIndex++;
                }
            }
        }

        return activeAuctions;
    }

    function getEndedAuctions() external view returns (address[] memory) {
        uint256 endedCount = 0;
        
        // First pass: count ended auctions
        for (uint256 i = 0; i < auctions.length; i++) {
            if (auctionInfo[auctions[i]].exists) {
                Auction auction = Auction(payable(auctions[i]));
                if (!auction.isAuctionActive()) {
                    endedCount++;
                }
            }
        }

        // Second pass: collect ended auction addresses
        address[] memory endedAuctions = new address[](endedCount);
        uint256 currentIndex = 0;
        
        for (uint256 i = 0; i < auctions.length; i++) {
            if (auctionInfo[auctions[i]].exists) {
                Auction auction = Auction(payable(auctions[i]));
                if (!auction.isAuctionActive()) {
                    endedAuctions[currentIndex] = auctions[i];
                    currentIndex++;
                }
            }
        }

        return endedAuctions;
    }



    // Batch functions for efficient frontend queries
    function getMultipleAuctionInfo(address[] calldata auctionAddresses) 
        external 
        view 
        returns (AuctionInfo[] memory) 
    {
        AuctionInfo[] memory results = new AuctionInfo[](auctionAddresses.length);
        
        for (uint256 i = 0; i < auctionAddresses.length; i++) {
            if (auctionInfo[auctionAddresses[i]].exists) {
                results[i] = auctionInfo[auctionAddresses[i]];
            }
        }
        
        return results;
    }

    // Search functions
    function searchAuctionsByName(string memory searchTerm) external view returns (address[] memory) {
        uint256 matchCount = 0;
        
        // First pass: count matches
        for (uint256 i = 0; i < auctions.length; i++) {
            if (auctionInfo[auctions[i]].exists) {
                string memory itemName = auctionInfo[auctions[i]].itemName;
                if (containsString(itemName, searchTerm)) {
                    matchCount++;
                }
            }
        }

        // Second pass: collect matching addresses
        address[] memory matches = new address[](matchCount);
        uint256 currentIndex = 0;
        
        for (uint256 i = 0; i < auctions.length; i++) {
            if (auctionInfo[auctions[i]].exists) {
                string memory itemName = auctionInfo[auctions[i]].itemName;
                if (containsString(itemName, searchTerm)) {
                    matches[currentIndex] = auctions[i];
                    currentIndex++;
                }
            }
        }

        return matches;
    }

    // Helper function for string search
    function containsString(string memory source, string memory search) 
        internal 
        pure 
        returns (bool) 
    {
        bytes memory sourceBytes = bytes(source);
        bytes memory searchBytes = bytes(search);
        
        if (searchBytes.length > sourceBytes.length) {
            return false;
        }
        
        for (uint256 i = 0; i <= sourceBytes.length - searchBytes.length; i++) {
            bool found = true;
            for (uint256 j = 0; j < searchBytes.length; j++) {
                if (sourceBytes[i + j] != searchBytes[j]) {
                    found = false;
                    break;
                }
            }
            if (found) {
                return true;
            }
        }
        
        return false;
    }
}
