// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

contract Auction {
    struct AuctionData {
        address beneficiary;
        address highestBidder;
        uint128 highestBid;        
        uint256 startTime;         
        uint256 endTime;           
        uint128 reservePrice;
        uint128 minBidIncrement;
        bool ended;
        bool reserveMet;
        bool paused;
        address commissionTaker;
        uint128 commissionRateBps;
    }
    
    AuctionData public auctionData;
    
    // Packed storage for strings (gas optimization)
    string public itemName;
    string public itemDescription;
    
    // Mappings for pending returns
    mapping(address => uint256) public pendingReturns;
    
    // Events for frontend integration
    event BidPlaced(address indexed bidder, uint256 amount, uint256 timestamp);
    event AuctionEnded(address indexed winner, uint256 amount, bool reserveMet);
    event AuctionEndFailed(string reason); // New event for specific failures
    event FundsWithdrawn(address indexed recipient, uint256 amount);
    event AuctionReopened(uint256 newEndTime);
    event AuctionCreated();

    // Custom errors for gas optimization
    error AuctionAlreadyEnded();
    error NotHighestBidder();
    error NotBeneficiaryOrTimeNotUp();
    error BidTooLow(uint256 requiredAmount);
    error AuctionNotEnded();
    error NoBidsPlaced();
    error BeneficiaryCannotBid();
    error BidBelowReserve();
    error BidBelowMinimumIncrement();
    error ContractPaused();
    error OnlyBeneficiaryCanEnd();
    error InvalidDuration();
    error InvalidReservePrice();
    error InvalidBidIncrement();
    error NoFundsToWithdraw();
    error TransferFailed();
    error CannotReopenWithBids();

    modifier whenAuctionActive() {
        if (auctionData.ended) revert AuctionAlreadyEnded();
        if (auctionData.paused) revert ContractPaused();
        _;
    }

    modifier onlyBeneficiary() {
        if (msg.sender != auctionData.beneficiary) revert OnlyBeneficiaryCanEnd();
        _;
    }

    modifier whenNotPaused() {
        if (auctionData.paused) revert ContractPaused();
        _;
    }

    constructor(
        address _beneficiary,
        string memory _itemName,
        string memory _itemDescription,
        uint256 _auctionDurationSeconds,
        uint256 _minBidIncrement,
        uint256 _reservePrice,
        address _commissionTaker,
        uint256 _commissionRateBps
    ) {
        if (_auctionDurationSeconds == 0) revert InvalidDuration();
        if (_reservePrice == 0) revert InvalidReservePrice();
        if (_minBidIncrement == 0) revert InvalidBidIncrement();

        auctionData.beneficiary = _beneficiary;
        auctionData.startTime = block.timestamp;
        auctionData.endTime = block.timestamp + _auctionDurationSeconds;
        auctionData.reservePrice = uint128(_reservePrice);
        auctionData.minBidIncrement = uint128(_minBidIncrement);
        auctionData.ended = false;
        auctionData.reserveMet = false;
        auctionData.highestBidder = address(0);
        auctionData.highestBid = 0;
        auctionData.paused = false;
        auctionData.commissionTaker = _commissionTaker;
        auctionData.commissionRateBps = uint128(_commissionRateBps);

        itemName = _itemName;
        itemDescription = _itemDescription;

        emit AuctionCreated();
    }

    function bid() external payable whenAuctionActive {
        // Enhanced price validation
        if (msg.sender == auctionData.beneficiary) revert BeneficiaryCannotBid();
        if (msg.value <= auctionData.highestBid) revert BidTooLow(auctionData.highestBid + auctionData.minBidIncrement);
        if (msg.value < auctionData.reservePrice) revert BidBelowReserve();

        // Check minimum bid increment
        uint256 minRequiredBid = auctionData.highestBid + auctionData.minBidIncrement;
        if (auctionData.highestBid > 0 && msg.value < minRequiredBid) revert BidBelowMinimumIncrement();

        // Accumulate all bids except the current highest bidder
        if (auctionData.highestBidder != address(0)) {
            // Instead of refunding immediately, accumulate in pendingReturns
            pendingReturns[auctionData.highestBidder] += auctionData.highestBid;
        }

        // Update auction state
        auctionData.highestBidder = msg.sender;
        auctionData.highestBid = uint128(msg.value);
        auctionData.reserveMet = msg.value >= auctionData.reservePrice;

        emit BidPlaced(msg.sender, msg.value, block.timestamp);
    }

    function endAuction() external whenNotPaused {
        if (block.timestamp < auctionData.endTime && msg.sender != auctionData.beneficiary) {
            revert NotBeneficiaryOrTimeNotUp();
        }
        if (auctionData.ended) {
            revert AuctionAlreadyEnded();
        }

        auctionData.ended = true;
        address highestBidder = auctionData.highestBidder;
        uint256 highestBid = auctionData.highestBid;

        // Check if there are any bids
        if (highestBid == 0 || highestBidder == address(0)) {
            // No bids placed, auction ends with no winner
            emit AuctionEnded(address(0), 0, false);
            return;
        }

        if (highestBid >= auctionData.reservePrice) {
            // Reserve met, process payment
            // commissionRateBps is expressed in basis points (parts per 10,000)
            uint256 commission = 0;
            if (auctionData.commissionTaker != address(0) && auctionData.commissionRateBps > 0) {
                commission = (highestBid * auctionData.commissionRateBps) / 10000;
            }

            uint256 beneficiaryAmount = highestBid - commission;

            // Transfer to commission taker if applicable
            if (commission > 0) {
                (bool successCommission, ) = payable(auctionData.commissionTaker).call{value: commission}("");
                if (!successCommission) {
                    // Don't lose funds: credit the commission to the commissionTaker's pendingReturns
                    pendingReturns[auctionData.commissionTaker] += commission;
                    emit AuctionEndFailed("Commission transfer failed; amount credited for withdrawal.");
                }
            }

            // Transfer to beneficiary
            (bool successBeneficiary, ) = payable(auctionData.beneficiary).call{value: beneficiaryAmount}("");
            if (!successBeneficiary) {
                // If beneficiary transfer fails, credit to their pendingReturns so they can withdraw
                pendingReturns[auctionData.beneficiary] += beneficiaryAmount;
                emit AuctionEndFailed("Beneficiary transfer failed; amount credited for withdrawal.");
            }

            // Winner's funds are sent to beneficiary (or credited), all other bidders can withdraw after auction ends
            emit AuctionEnded(highestBidder, highestBid, true);

        } else {
            // Reserve not met, refund highest bidder
            if (highestBidder != address(0)) {
                pendingReturns[highestBidder] += highestBid;
            }
            emit AuctionEnded(address(0), 0, false); // Explicitly show no winner
        }
    }

    function withdraw() external whenNotPaused {
        if (!auctionData.ended) revert AuctionNotEnded();
        
        uint256 amount = pendingReturns[msg.sender];
        if (amount == 0) revert NoFundsToWithdraw();

        pendingReturns[msg.sender] = 0;
        
        (bool success,) = msg.sender.call{value: amount}("");
        if (!success) revert TransferFailed();

        emit FundsWithdrawn(msg.sender, amount);
    }

    function reopenAuction(uint256 newDurationSeconds) external onlyBeneficiary {
        if (!auctionData.ended) revert AuctionNotEnded();
        if (auctionData.highestBidder != address(0)) revert CannotReopenWithBids();
        if (newDurationSeconds == 0) revert InvalidDuration();

        auctionData.ended = false;
        auctionData.startTime = block.timestamp;
        auctionData.endTime = block.timestamp + newDurationSeconds;
        auctionData.highestBid = 0;
        auctionData.highestBidder = address(0);
        auctionData.reserveMet = false;

        emit AuctionReopened(auctionData.endTime);
    }

    // View functions for frontend integration
    function getAuctionInfo() external view returns (
        address beneficiary,
        address highestBidder,
        uint256 highestBid,
        uint256 startTime,
        uint256 endTime,
        uint256 reservePrice,
        uint256 minBidIncrement,
        bool ended,
        bool reserveMet,
        string memory name,
        string memory description
    ) {
        return (
            auctionData.beneficiary,
            auctionData.highestBidder,
            auctionData.highestBid,
            auctionData.startTime,
            auctionData.endTime,
            auctionData.reservePrice,
            auctionData.minBidIncrement,
            auctionData.ended,
            auctionData.reserveMet,
            itemName,
            itemDescription
        );
    }

    function getTimeRemaining() external view returns (uint256) {
        if (auctionData.ended || block.timestamp >= auctionData.endTime) {
            return 0;
        }
        return auctionData.endTime - block.timestamp;
    }

    function isAuctionActive() external view returns (bool) {
        return !auctionData.ended && block.timestamp < auctionData.endTime;
    }

    

    // Fallback function to prevent accidental ETH sends
    receive() external payable {
        revert("Use bid() function to place bids");
    }
}