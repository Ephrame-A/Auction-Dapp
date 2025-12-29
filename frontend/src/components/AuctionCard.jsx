import React from 'react';
import './AuctionCard.css';

const AuctionCard = ({ auction, onSelect, isSelected }) => {
    const formatTimeLeft = (timestamp) => {
        const now = Date.now() / 1000;
        if (timestamp <= now) {
            return "Ended";
        }
        const remainingSeconds = Math.floor(timestamp - now);
        const days = Math.floor(remainingSeconds / (3600 * 24));
        const hours = Math.floor((remainingSeconds % (3600 * 24)) / 3600);
        const minutes = Math.floor((remainingSeconds % 3600) / 60);

        if (days > 0) return `${days}d ${hours}h`;
        if (hours > 0) return `${hours}h ${minutes}m`;
        return `${minutes}m`;
    };

    const getStatusBadge = () => {
        const now = Date.now() / 1000;
        if (auction.ended) return { text: 'Ended', class: 'ended' };
        if (auction.startTime > now) return { text: 'Upcoming', class: 'upcoming' };
        return { text: 'Active', class: 'active' };
    };

    // Descriptions are treated as plain text

    const status = getStatusBadge();

    return (
        <div 
            className={`auction-card ${isSelected ? 'selected' : ''}`}
            onClick={() => onSelect(auction)}
        >
            <div className="auction-card-header">
                <h3 className="auction-title">{auction.itemName}</h3>
                <span className={`status-badge ${status.class}`}>
                    {status.text}
                </span>
            </div>
            
            <div className="auction-card-body">
                <p className="auction-description">
                    {auction.itemDescription && auction.itemDescription.length > 100 ? `${auction.itemDescription.substring(0, 100)}...` : auction.itemDescription}
                </p>
                
                <div className="auction-stats">
                    <div className="stat">
                        <span className="stat-label">Current Bid:</span>
                        <span className="stat-value">{auction.highestBid} ETH</span>
                    </div>
                    
                    <div className="stat">
                        <span className="stat-label">Reserve:</span>
                        <span className="stat-value">{auction.reservePrice} ETH</span>
                    </div>
                    
                    <div className="stat">
                        <span className="stat-label">Time Left:</span>
                        <span className="stat-value">{formatTimeLeft(auction.endTime)}</span>
                    </div>
                </div>
            </div>
            
            <div className="auction-card-footer">
                <div className="bidder-info">
                    {auction.highestBidder !== '0x0000000000000000000000000000000000000000' ? (
                        <span className="bidder">
                            Bid by: {auction.highestBidder.substring(0, 6)}...{auction.highestBidder.substring(38)}
                        </span>
                    ) : (
                        <span className="no-bids">No bids yet</span>
                    )}
                </div>
            </div>
        </div>
    );
};

export default AuctionCard;
